// Opens a shared link. In a private link everything is in the part of the address after "#", which browsers never send to a server.
// A short link (/g/…) asks this site for the picture instead.
(async () => {
const sheet = new CSSStyleSheet(); const dress = (look, light) => sheet.replaceSync(Page.style(look, light) + '\n#made{position:fixed;left:max(14px,env(safe-area-inset-left));bottom:max(14px,env(safe-area-inset-bottom));min-height:44px;display:grid;place-items:center;padding:0 16px;border-radius:4px;background:#25282ee6;text-decoration:none}#lost{margin:0;position:fixed;inset:0;display:grid;place-content:center;justify-items:center;gap:18px;padding:24px;text-align:center;cursor:auto}#report{position:fixed;right:max(14px,env(safe-area-inset-right));top:max(14px,env(safe-area-inset-top));min-height:44px;padding:0 14px;border-radius:4px;background:#25282ee6;color:#f3f3ef;font-size:14px}dialog{box-sizing:border-box;width:min(440px,calc(100vw - 28px));max-height:calc(100dvh - 28px);overflow:auto;padding:24px;border:0;border-radius:10px;background:#16181c;color:#f3f3ef;font:16px/1.45 system-ui,sans-serif}dialog::backdrop{background:#000000b3}dialog h2{margin:0 0 6px;font-size:22px}dialog p{color:#c3c7cd;font-weight:400;cursor:auto;margin:0 0 12px}dialog label{display:flex;align-items:center;gap:10px;min-height:44px;cursor:pointer}dialog input[type=radio]{width:20px;height:20px;flex:none;margin:0;accent-color:#ffd60a}dialog input[type=text]{box-sizing:border-box;width:100%;min-height:46px;margin:0 0 16px;padding:0 12px;border:1.5px solid #6d747d;border-radius:4px;background:#08090b;color:#f3f3ef;font:inherit}dialog button{min-height:46px;padding:0 18px;border-radius:4px;background:#2b2f36;color:#f3f3ef;margin-right:8px}#report-send{background:#ffd60a;color:#0c0d0f}#report-said{margin:14px 0 0;color:#ffb4a8}#report-said:empty{display:none}'); dress({ ground: '#08090b', accent: '#ffd60a' }); document.adoptedStyleSheets = [sheet];
const home = location.pathname.startsWith('/g/') ? '/' : './';
const bytes = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const num = (v, lo, hi, otherwise) => Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : otherwise, text = (v, n) => typeof v === 'string' ? v.slice(0, n) : '';
addEventListener('hashchange', () => location.reload());
try {
  const short = /^\/g\/([\w-]+)$/.exec(location.pathname); let d, images, masks, voice = null;
  if (short) {
    const r = await fetch('/api/gifts/' + short[1]); if (!r.ok) throw new Error({ 404: 'gone', 410: 'hidden' }[r.status] || 'later'); const g = await r.json(); d = g.data; images = g.photos.map(bytes); masks = g.masks.map(m => m && bytes(m)); voice = g.voice && { bytes: bytes(g.voice), type: g.voiceType };
  } else {
    const [a, b, c] = location.hash.slice(1).split('.'); d = JSON.parse(new TextDecoder().decode(bytes(a))); images = [bytes(b)]; masks = [c ? bytes(c) : null]; d.p = [d];
    if (d.v !== 1 || d.z !== images[0].length) throw new Error('Incomplete or unknown link'); // some apps cut long links short
  }
  const E = makeEngine(), l = Array.isArray(d.l) ? d.l : [], old = { columns: l[0], color: E.INKS[l[1]]?.color, back: l[2], light: l[3], quiet: l[4], lettering: d.t }, look = E.clean({ ...old, ...(d.k && typeof d.k === 'object' ? d.k : {}) }); // `l` and `t` are from links made before every part could be designed
  dress(look, E.isPaper(look.ground)); document.querySelector('meta[name=theme-color]')?.setAttribute('content', look.ground);
  const font = E.LETTERING[look.lettering], closing = E.LETTERING[look.mfont < 0 ? look.lettering : look.mfont], aspect = num(d.a, .4, 2.5, 1), opening = text(d.o, 80), title = text(d.n, 80) || 'A picture for you', all = [d.w, d.c, d.m].join(' ');
  await Promise.all([[700, font], [600, closing]].map(([w, f]) => document.fonts.load(`${w} 64px ${f.font}`, all).catch(() => {})));
  const message = E.makeMessage(text(d.m, 120), look, aspect), words = E.makeWords(text(d.w, 1600), font.font, text(d.c, 60)), pair = (v, x) => Array.isArray(v) ? [num(v[0], 0, 1, x[0]), num(v[1], 0, 6, x[1])] : x;
  const urls = images.map(i => URL.createObjectURL(new Blob([i], { type: i[0] === 0xff ? 'image/jpeg' : 'image/webp' }))); document.title = title; // the browser looks at the picture itself, so the type is only a hint
  document.body.innerHTML = Page.markup({ title, message: text(d.m, 120), button: text(d.b, 24), opening: opening || (voice ? title : ''), photo: urls[0], song: voice && URL.createObjectURL(new Blob([voice.bytes], { type: voice.type })), once: true }) + `<a id="made" href="${home}">Make your own</a>`;
  await document.getElementById('photo').decode();
  const items = urls.map((src, i) => { const p = d.p?.[i] || {}; return { src, levels: pair(p.e, [0, 1]), focus: pair(p.f, [.5, .45]), face: num(p.r, .02, 2, .2), mask: look.apart && masks[i] ? URL.createObjectURL(new Blob([masks[i]])) : null }; });
  Page.play(E, { look, items, frame: E.compose(aspect, !!d.s, message, look.pad), message, words, start: 0 });
  if (short) reporting(short[1]);
} catch (e) { console.warn(e); document.body.innerHTML = `<div id="lost"><p>${e.message === 'gone' ? 'This picture is no longer here. Its link has ended or was deleted.' : e.message === 'hidden' ? 'This picture was reported and is hidden.' : e.message === 'later' ? 'This picture could not be loaded. Please try again in a minute.' : 'This link is incomplete. Ask for it to be sent again.'}</p><a id="made" href="${home}">Make your own</a></div>`; }

// Short links only: anyone who opens one can report it, and it is hidden from everyone at once.
function reporting(id) {
  document.body.insertAdjacentHTML('beforeend', `<button id="report">Report</button><dialog id="report-box" aria-labelledby="report-title"><h2 id="report-title">Report this picture</h2><p>It will be hidden from everyone straight away.</p>
<label><input type="radio" name="why" value="me"> It shows me or my child, and I did not agree</label><label><input type="radio" name="why" value="harm"> It is harmful, hateful or against the law</label><label><input type="radio" name="why" value="other"> Something else</label>
<label for="report-note">Anything to add?</label><input id="report-note" type="text" dir="auto" maxlength="300" autocomplete="off"><button id="report-send">Report and hide it</button><button id="report-close">Cancel</button><p id="report-said" role="status"></p></dialog>`);
  const get = i => document.getElementById(i), box = get('report-box'), say = t => { get('report-said').textContent = t; };
  get('report').onclick = () => { say(''); box.showModal(); }; get('report-close').onclick = () => box.close();
  get('report-send').onclick = async () => {
    const why = box.querySelector('[name=why]:checked')?.value; if (!why) { say('Choose a reason first.'); return; } get('report-send').disabled = true;
    try { const r = await fetch(`/api/gifts/${id}/report`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ why, note: get('report-note').value }) }); if (!r.ok && r.status !== 410) throw 0; location.reload(); }
    catch { say('That did not work. Please try again in a minute.'); get('report-send').disabled = false; }
  };
}
})();
