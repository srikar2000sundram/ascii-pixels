// The page people receive, whether as a saved index.html or through a link: a first screen to tap, then the words fly in.
// `play` is copied into the saved website as source, so it must not use anything defined outside itself.
window.Page = (() => {
const esc = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
const dark = c => parseInt(c.slice(1, 3), 16) * .299 + parseInt(c.slice(3, 5), 16) * .587 + parseInt(c.slice(5), 16) * .114 < 128;
const style = ({ ground: bg, accent }, light) => `html,body{height:100%;margin:0;background:${bg};overflow:hidden}
canvas{position:fixed;inset:0;width:100%;height:100%;touch-action:none}
img{position:fixed;inset:0;margin:auto;max-width:100%;max-height:100%}
button,a,p{font:600 16px/1.3 system-ui,sans-serif;color:${light ? '#16181c' : '#f3f3ef'};border:0;cursor:pointer;-webkit-tap-highlight-color:transparent}
#open{position:fixed;inset:0;width:100%;padding:24px;background:none;display:grid;align-content:center;justify-items:center;gap:32px;transition:opacity .6s}
#open b{font-size:clamp(28px,6vw,58px);line-height:1.15;letter-spacing:-.02em;max-width:16em;text-wrap:balance;overflow-wrap:anywhere;text-shadow:0 0 24px ${bg},0 0 8px ${bg}}
#sound,#made{color:#f3f3ef}
#open span{background:${accent};color:${dark(accent) ? '#ffffff' : '#0c0d0f'};border-radius:4px;padding:15px 34px;font-size:18px}
#open.gone{opacity:0;pointer-events:none}
#sound{position:fixed;right:max(14px,env(safe-area-inset-right));bottom:max(14px,env(safe-area-inset-bottom));min-height:44px;padding:0 16px;border-radius:4px;background:#25282ee6}
:focus-visible{outline:3px solid #6fb3ff;outline-offset:-6px}
[hidden]{display:none!important}`;
const markup = ({ title, message, button = 'Open', opening, photo, song, once }) => `<canvas id="stage" role="img" aria-label="${esc(title)}${message ? '. ' + esc(message) : ''}" hidden></canvas>
<img id="photo" alt="${esc(title)}" src="${photo}">
${opening ? `<button id="open" hidden><b dir="auto">${esc(opening)}</b><span dir="auto">${esc(button || 'Open')}</span></button>\n` : ''}${song ? `<audio id="song"${once ? '' : ' loop'} preload="auto" src="${song}"></audio>\n<button id="sound" hidden>Sound on</button>\n` : ''}`;

async function play(E, S) {
  const get = id => document.getElementById(id), stage = get('stage'), photo = get('photo'), plain = () => { stage.hidden = true; photo.hidden = false; };
  try {
    const load = async src => { const i = new Image(); i.src = src; await i.decode(); return i; }; await photo.decode(); const view = E.create(stage); if (!view) return; // no WebGL: the plain photo stays
    const ready = async m => { if (!m || typeof m.image !== 'string') return m; return { ...m, image: await load(m.image) }; };
    const items = await Promise.all(S.items.map(async (i, n) => ({ ...i, crop: [0, 0, 1, 1], source: n ? await load(i.src) : photo, mask: typeof i.mask === 'string' ? await load(i.mask) : i.mask }))), plan = E.plan(items.length, S.look); view.setWords(await ready(S.words)); view.setMessage(await ready(S.message)); stage.hidden = false; photo.hidden = true;
    const gate = get('open'), song = get('song'), sound = get('sound'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches, trail = Array.from({ length: E.TRAIL }, () => [0, 0, 0]), mouse = { x: 0, y: 0, on: false };
    let waiting = !!gate, place, ratio = 1, sharp = 1, slow = 16, last = 0, clock = 0, began = calm ? -99 : .4, dropped = 0;
    const fit = () => {
      const W = innerWidth, H = innerHeight, m = Math.min(W, H) * .03, w = Math.min(W - m * 2, (H - m * 2) * S.frame.aspect), h = w / S.frame.aspect;
      ratio = Math.min(devicePixelRatio || 1, 2, 2600 / Math.max(W, H)) * sharp; stage.width = Math.max(2, Math.round(W * ratio)); stage.height = Math.max(2, Math.round(H * ratio));
      place = E.fit(S.frame, ...[(W - w) / 2, (H - h) / 2, w, h].map(v => v * ratio));
    };
    addEventListener('resize', fit); fit();
    // browsers only allow sound after a tap: opening the page is that tap, or else the first one anywhere
    const music = async on => { if (!song) return; if (on) try { if (!song.currentTime) song.currentTime = S.start; await song.play(); } catch {} else song.pause(); sound.hidden = waiting; sound.textContent = song.paused ? 'Sound on' : 'Sound off'; }; if (song) song.onended = () => { sound.textContent = 'Sound on'; };
    if (sound) sound.onclick = () => music(song.paused);
    if (gate) { gate.hidden = false; gate.focus({ preventScroll: true }); gate.onclick = () => { if (!waiting) return; waiting = false; began = calm ? -99 : clock + .3; gate.classList.add('gone'); setTimeout(() => { gate.hidden = true; }, 700); music(true); }; }
    else if (song) { sound.hidden = false; stage.addEventListener('click', () => music(true), { once: true }); }
    // moving over the letters parts them; a click or tap sends them out to gather again
    stage.addEventListener('pointermove', e => { mouse.x = e.clientX * ratio; mouse.y = e.clientY * ratio; mouse.on = true; }); stage.addEventListener('pointerleave', () => { mouse.on = false; });
    stage.addEventListener('pointerup', e => { if (e.pointerType === 'touch') mouse.on = false; });
    stage.addEventListener('click', () => { if (!waiting && clock - began > plan.done) began = clock; });
    stage.addEventListener('webglcontextlost', plain);
    (function frame(now) {
      const ms = now - last, dt = Math.min(.05, Math.max(0, ms / 1000)); last = now; clock += dt;
      if (ms < 90) slow += (ms - slow) * .03; if (slow > 30 && sharp > .5) { sharp -= .2; slow = 16; fit(); }
      for (const t of trail) t[2] *= Math.exp(-dt * 2.6);
      if (mouse.on) {
        if (Math.hypot(mouse.x - trail[0][0], mouse.y - trail[0][1]) > 24 * ratio && clock - dropped > .03) { trail.unshift(trail.pop()); trail[0][2] = 0; dropped = clock; }
        trail[0][0] = mouse.x; trail[0][1] = mouse.y; trail[0][2] = Math.min(1, trail[0][2] + dt * 8);
      }
      const m = waiting ? plan.waiting : plan.live(clock - began); view.show(items[m.i], { look: S.look, ...place, ...m, time: calm ? 0 : clock, trail }); requestAnimationFrame(frame);
    })(performance.now());
  } catch (e) { console.error(e); plain(); if (get('open')) get('open').hidden = true; }
}
return { esc, style, markup, play };
})();
