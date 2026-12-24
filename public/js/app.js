// The page itself: choosing a photo, playing the letters, a few adjustments, and the downloads.
(() => {
const $ = id => document.getElementById(id), Engine = makeEngine(), Exports = makeExports(Engine, makeEngine.toString());
const calm = matchMedia('(prefers-reduced-motion: reduce)'), stage = $('stage');
const view = Engine.create(stage);
if (!view) { stage.hidden = true; $('replay').hidden = true; $('broken').hidden = false; document.querySelectorAll('button,input').forEach(b => { b.disabled = true; }); return; }

const SHAPES = [['Original', 0], ['Square', 1], ['4:5', 4 / 5], ['Story', 9 / 16], ['Wide', 16 / 9]];
let lettering = 0, face = .2; const font = () => Engine.LETTERING[lettering].font;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), look = { ...Engine.START };
let source = null, fileName = '', shape = 0, zoom = 1, centre = [.5, .5], focus = [.5, .45], words = null, message = null, messageKey = '', frame = null, box = [0, 0, 1, 1], note = null, ratio = 1, sharp = 1, slow = 16;
let clock = 0, began = calm.matches ? -99 : 0, last = 0, dirty = true, busy = null;
const say = (text, action) => { const p = $('said'); p.textContent = text; if (action) p.append(Object.assign(document.createElement('button'), { textContent: action[0], onclick: action[1] })); };
const replay = () => { began = clock; dirty = true; if (player) playSong(); };

// ---------------------------------------------------------------- framing
const wanted = () => shape || clamp(source.width / source.height, .4, 2.5);
function arrange() { // the message is drawn for this shape and colour, and the picture makes room for it
  const text = $('message').value, color = Engine.INKS[look.ink].color || '#f3f3ef', key = [text, wanted(), color, lettering].join('|');
  if (key !== messageKey) { messageKey = key; message = Engine.makeMessage(text, font(), wanted(), color); view.setMessage(message); }
  frame = Engine.compose(wanted(), !shape, message);
}
function crop() { // the part of the photo that fills the wanted shape
  const own = source.width / source.height, want = frame.picture, w = Math.min(1, want / own) / zoom, h = Math.min(1, own / want) / zoom;
  return [clamp(centre[0] - w / 2, 0, 1 - w), clamp(centre[1] - h / 2, 0, 1 - h), w, h];
}
const movable = () => { const c = crop(); return c[2] < .995 || c[3] < .995; };
function layout() { // the canvas fills its whole side of the page; the picture sits in the middle, with room around it for letters to arrive
  arrange(); const W = stage.clientWidth, H = stage.clientHeight, a = frame.aspect, edge = Math.min(28, W * .04), foot = 78, w = Math.max(40, Math.min(W - edge * 2, (H - edge - foot) * a)), h = w / a;
  ratio = Math.min(devicePixelRatio || 1, 2, 2600 / Math.max(W, H)) * sharp;
  const cw = Math.max(2, Math.round(W * ratio)), ch = Math.max(2, Math.round(H * ratio)); if (stage.width !== cw || stage.height !== ch) { stage.width = cw; stage.height = ch; }
  ({ box, note } = Engine.fit(frame, ...[(W - w) / 2, edge + (H - edge - foot - h) / 2, w, h].map(v => v * ratio)));
  const m = movable(); stage.classList.toggle('moves', m); stage.style.touchAction = m ? 'none' : 'pan-y';
  if (m) stage.tabIndex = 0; else stage.removeAttribute('tabindex');
  stage.setAttribute('aria-label', `${fileName || 'The example picture'}, built from ${words ? 'your words' : 'letters'}. Click the part that matters most to keep it brightest.${m ? ' Drag it, or use the arrow keys, to move the photo.' : ''}`);
  dirty = true;
}

// ---------------------------------------------------------------- drawing
const trail = Array.from({ length: Engine.TRAIL }, () => [0, 0, 0]), mouse = { x: 0, y: 0, on: false }; let dropped = 0;
function follow(dt) { // letters part along the pointer's path and close again behind it
  for (const t of trail) t[2] *= Math.exp(-dt * 2.6);
  if (!mouse.on) return;
  if (Math.hypot(mouse.x - trail[0][0], mouse.y - trail[0][1]) > 24 * ratio && clock - dropped > .03) { trail.unshift(trail.pop()); trail[0][2] = 0; dropped = clock; }
  trail[0][0] = mouse.x; trail[0][1] = mouse.y; trail[0][2] = Math.min(1, trail[0][2] + dt * 8);
}
function tick(now) {
  const ms = now - last, dt = Math.min(.05, ms / 1000); last = now;
  if (!busy && source) {
    clock += dt; follow(dt); const still = calm.matches && clock - began > Engine.ARRIVED + 2 && !mouse.on && trail.every(t => t[2] < .01);
    if (!still || dirty) { dirty = false; view.render({ look, crop: crop(), focus, face, box, note, intro: clock - began, show: Engine.reveal(clock - began), time: calm.matches ? 0 : clock, trail }); }
    if (ms < 90) { slow += (ms - slow) * .03; if (slow > 30 && sharp > .5) { sharp -= .2; slow = 16; layout(); } } // slower devices: fewer pixels, same movement
  }
  requestAnimationFrame(tick);
}

// ---------------------------------------------------------------- controls
function pill(where, name, checked, text, chips, choose) {
  const label = document.createElement('label'), input = Object.assign(document.createElement('input'), { type: 'radio', name, checked });
  input.onchange = choose; label.append(input);
  if (chips) { const s = Object.assign(document.createElement('span'), { className: 'chips' }); for (const c of chips) { const i = document.createElement('i'); i.style.background = c; s.append(i); } label.append(s); }
  label.append(text); $(where).append(label);
}
Engine.INKS.forEach((k, i) => pill('inks', 'ink', !i, k.name, k.chips, () => { look.ink = i; layout(); }));
SHAPES.forEach(([name, value], i) => pill('shapes', 'shape', !i, name, null, () => { shape = value; layout(); replay(); }));
$('columns').value = look.columns; $('back').value = look.back * 100; $('light').value = 50; $('quiet').value = look.quiet * 100; $('zoom').value = 100;
$('columns').oninput = e => { look.columns = +e.target.value; dirty = true; };
$('back').oninput = e => { look.back = e.target.value / 100; dirty = true; };
$('light').oninput = e => { look.light = Engine.START.light * 2 ** ((50 - e.target.value) / 38); dirty = true; };
$('quiet').oninput = e => { look.quiet = e.target.value / 100; dirty = true; };
$('zoom').oninput = e => { const c = crop(); centre = [c[0] + c[2] / 2, c[1] + c[3] / 2]; zoom = e.target.value / 100; layout(); };
$('replay').onclick = replay;

// ---------------------------------------------------------------- words: what the photo is built from; empty means keyboard characters
let typing = 0, written = '||0';
async function write() {
  clearTimeout(typing); const text = $('words').value.replace(/\s+/g, ' ').trim(), centre = $('centre').value.replace(/\s+/g, ' ').trim(), now = [text, centre, lettering].join('|'); if (now === written) return; written = now;
  $('centre-row').hidden = !text; $('reach-row').hidden = !text || !centre;
  try { await document.fonts.load(`700 64px ${font()}`, text + centre); } catch {}
  if (now !== written) return; // something newer was typed while the font loaded
  words = Engine.makeWords(text, font(), centre); view.setWords(words); layout(); if (!calm.matches) replay();
}
for (const id of ['words', 'centre']) { const e = $(id); e.oninput = () => { clearTimeout(typing); typing = setTimeout(write, 600); }; e.onchange = write; e.onkeydown = k => { if (k.key === 'Enter' && !k.isComposing) e.blur(); }; }
$('reach').oninput = e => { face = e.target.value / 100; dirty = true; };
Engine.LETTERING.forEach((l, i) => pill('lettering', 'lettering', !i, l.name, null, async () => { lettering = i; shownMessage = null; await write(); close(); }));

// ---------------------------------------------------------------- the closing message
let closing = 0, shownMessage = '';
async function close() {
  clearTimeout(closing); const text = $('message').value; if (text === shownMessage) return; shownMessage = text;
  try { await document.fonts.load(`600 58px ${font()}`, text); } catch {}
  messageKey = ''; if (!calm.matches) began = Math.min(began, clock - Engine.ARRIVED - .2); layout(); // show it now, without waiting for the words
}
$('message').oninput = () => { clearTimeout(closing); closing = setTimeout(close, 500); };
$('message').onchange = close; $('message').onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) $('message').blur(); };

// ---------------------------------------------------------------- music
let audio = null, music = null, player = null, seeking = 0;
const clockText = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
function stopSong() { if (player) { player.onended = null; player.stop(); player.disconnect(); player = null; } $('song-play').textContent = 'Play'; }
function playSong() {
  stopSong(); if (!music) return; audio.resume(); player = audio.createBufferSource(); player.buffer = music.buffer; player.connect(audio.destination);
  player.onended = stopSong; player.start(0, music.start); $('song-play').textContent = 'Stop';
}
const lengthOf = file => new Promise(ok => { const a = new Audio(), url = URL.createObjectURL(file), done = v => { URL.revokeObjectURL(url); ok(v); }; a.preload = 'metadata'; a.onloadedmetadata = () => done(a.duration); a.onerror = () => done(0); setTimeout(done, 5000, 0); a.src = url; });
async function addSong(file) {
  if (!file || busy) return; $('song-add').disabled = true; say('Opening the song…');
  try {
    if (file.size > 80e6 || await lengthOf(file) > 900) { say('That song is too long. Choose one under 15 minutes.'); return; } // a whole song is held in memory
    audio ||= new AudioContext(); const buffer = await audio.decodeAudioData(await file.arrayBuffer()); stopSong();
    music = { buffer, start: 0, file }; $('song-name').textContent = file.name; $('song-at').max = Math.max(0, Math.floor(buffer.duration) - 5); $('song-at').value = 0; $('song-time').textContent = '0:00';
    $('song').hidden = false; $('song-add').hidden = true; say(''); playSong(); if (!calm.matches) replay();
  } catch { say('That song could not be opened. Try an MP3, M4A or WAV file.'); }
  finally { $('song-add').disabled = false; }
}
$('song-add').onclick = () => $('song-file').click();
$('song-file').onchange = e => { addSong(e.target.files[0]); e.target.value = ''; };
$('song-play').onclick = () => { if (player) stopSong(); else playSong(); };
$('song-remove').onclick = () => { stopSong(); music = null; $('song').hidden = true; $('song-add').hidden = false; $('song-add').focus(); };
$('song-at').oninput = e => { music.start = +e.target.value; $('song-time').textContent = clockText(music.start); e.target.setAttribute('aria-valuetext', clockText(music.start)); clearTimeout(seeking); seeking = setTimeout(() => { if (music && !busy) playSong(); }, 250); };

// ---------------------------------------------------------------- photo
function use(image, name) {
  const w = image.naturalWidth, h = image.naturalHeight, k = Math.min(1, 2560 / Math.max(w, h), view.limit / Math.max(w, h));
  const c = Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(w * k)), height: Math.max(1, Math.round(h * k)) }), x = c.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingQuality = 'high'; x.drawImage(image, 0, 0, c.width, c.height);
  source = c; fileName = name; zoom = 1; $('zoom').value = 100; centre = [.5, .5]; const f = Engine.findFocus(c); focus = f.slice(0, 2); face = f[2]; $('reach').value = face * 100; view.setPhoto(c); layout(); if (!calm.matches) replay();
}
async function open(file) {
  if (!file || busy) return;
  if (/^audio\//.test(file.type)) { addSong(file); return; }
  if (file.type && !file.type.startsWith('image/')) { say('That is not a picture. Choose a JPG, PNG or WebP photo.'); return; }
  const url = URL.createObjectURL(file), image = new Image(); image.src = url;
  try { await image.decode(); if (!image.naturalWidth) throw 0; use(image, file.name); $('choose').textContent = 'Change photo'; say(''); if (stage.getBoundingClientRect().top < 0) scrollTo({ top: 0 }); }
  catch { say(/hei[cf]/i.test(file.type + file.name) ? 'This browser cannot open HEIC photos. Save it as JPG and try again.' : 'That photo could not be opened. Try a JPG, PNG or WebP file.'); }
  finally { URL.revokeObjectURL(url); }
}
$('choose').onclick = () => $('file').click();
$('file').onchange = e => { open(e.target.files[0]); e.target.value = ''; };
addEventListener('paste', e => { const f = [...e.clipboardData?.files || []][0]; if (f) open(f); });
let over = 0; const files = e => e.dataTransfer?.types.includes('Files');
addEventListener('dragenter', e => { if (files(e)) { e.preventDefault(); over++; $('drop').hidden = false; } });
addEventListener('dragover', e => { if (files(e)) e.preventDefault(); });
addEventListener('dragleave', e => { if (files(e) && --over <= 0) { over = 0; $('drop').hidden = true; } });
addEventListener('drop', e => { if (files(e)) { e.preventDefault(); over = 0; $('drop').hidden = true; open(e.dataTransfer.files[0]); } });

// ---------------------------------------------------------------- pointer: part the letters, or move a cropped photo
let grab = null, press = null;
const spot = e => { const r = stage.getBoundingClientRect(); return [(e.clientX - r.left) * ratio, (e.clientY - r.top) * ratio]; };
const move = (dx, dy) => { const c = crop(); centre = [clamp(c[0] + c[2] / 2 + dx * c[2], c[2] / 2, 1 - c[2] / 2), clamp(c[1] + c[3] / 2 + dy * c[3], c[3] / 2, 1 - c[3] / 2)]; dirty = true; };
stage.addEventListener('pointerdown', e => { press = spot(e); if (movable()) { grab = spot(e); stage.setPointerCapture(e.pointerId); mouse.on = false; } });
stage.addEventListener('pointermove', e => { const s = spot(e); if (grab) { move((grab[0] - s[0]) / box[2], (grab[1] - s[1]) / box[3]); grab = s; return; } [mouse.x, mouse.y] = s; mouse.on = true; });
stage.addEventListener('pointerup', e => { // a click without a drag picks the part that matters most
  const s = spot(e), u = (s[0] - box[0]) / box[2], v = (s[1] - box[1]) / box[3], c = crop();
  if (press && Math.hypot(s[0] - press[0], s[1] - press[1]) < 6 * ratio && u >= 0 && u <= 1 && v >= 0 && v <= 1) { focus = [c[0] + u * c[2], c[1] + v * c[3]]; dirty = true; } press = null;
});
for (const n of ['pointerup', 'pointercancel', 'pointerleave']) stage.addEventListener(n, e => { grab = null; if (n !== 'pointerup' || e.pointerType === 'touch') mouse.on = false; });
stage.addEventListener('keydown', e => { const d = { ArrowLeft: [-.05, 0], ArrowRight: [.05, 0], ArrowUp: [0, -.05], ArrowDown: [0, .05] }[e.key]; if (d && movable()) { e.preventDefault(); move(...d); } });

// ---------------------------------------------------------------- downloads
const touch = matchMedia('(hover: none)');
function deliver(blob, name, done) {
  const file = new File([blob], name, { type: blob.type }), save = () => { const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); };
  // phones can put pictures and videos straight into Photos, but only from the share sheet and only after a fresh tap
  if (touch.matches && !blob.type.includes('html') && navigator.canShare?.({ files: [file] })) say('Ready.', ['Save or share', async () => { try { await navigator.share({ files: [file] }); say(''); } catch (e) { if (e.name !== 'AbortError') { save(); say(done); } } }]);
  else { save(); say(done); }
}
const scene = () => ({ look: { ...look }, crop: crop(), focus: [...focus], face, frame, message: $('message').value.trim() }), locks = ['get-photo', 'get-site', 'choose', 'replay', 'words', 'centre', 'message', 'get-poster', 'get-link', 'song-add', 'song-play', 'song-remove', 'song-at'];
async function job(run) { // downloads are drawn on a surface of their own, made only when needed
  if (busy) return; busy = new AbortController(); stopSong(); await write(); await close(); // include anything typed a moment ago
  locks.forEach(i => { $(i).disabled = true; }); let lab = null;
  try { lab = Engine.create(document.createElement('canvas')); lab.setPhoto(source); lab.setWords(words); lab.setMessage(message); await run(lab, busy.signal); }
  catch (e) { if (e.name === 'AbortError') say('Video stopped.'); else { console.error(e); say(e.message || 'That did not work. Please try again.'); } }
  finally { lab?.gl.getExtension('WEBGL_lose_context')?.loseContext(); busy = null; dirty = true; locks.forEach(i => { $(i).disabled = false; }); $('get-video').textContent = 'Video'; }
}
$('get-photo').onclick = () => job(async lab => { say('Making the photo…'); deliver(await Exports.photo(lab, scene()), 'ascii-pixels.png', 'Photo saved to your downloads.'); });
$('get-video').onclick = () => {
  if (busy) { busy.abort(); return; }
  say(`Making a ${Engine.LOOP} second video. Keep this page open.`); $('get-video').textContent = 'Stop';
  job(async (lab, signal) => { let shown = -1; const { blob, ext } = await Exports.video(lab, scene(), music, p => { const n = Math.floor(p * 100); if (n !== shown) { shown = n; $('get-video').textContent = `Stop (${n}%)`; } }, signal); deliver(blob, 'ascii-pixels.' + ext, 'Video saved to your downloads.'); });
};
$('get-poster').onclick = () => job(async lab => {
  say('Making the poster…'); const color = Engine.INKS[look.ink].color || '#f3f3ef'; if (message) lab.setMessage(Engine.makeMessage($('message').value, font(), wanted(), color, Math.min(5, lab.limit / message.w)));
  const make = long => Exports.poster(lab, scene(), long, p => say(`Making the poster… ${Math.round(p * 100)}%`)); let blob; // phones have less room, so they get A3
  try { blob = await make(touch.matches ? 4961 : 7016); } catch (e) { console.warn(e); blob = await make(3508); }
  deliver(blob, 'ascii-pixels-poster.jpg', 'Poster saved to your downloads.');
});
$('get-link').onclick = () => {
  if (location.protocol === 'file:') { say('Links work once this app is online, because the link opens there.'); return; }
  job(async () => {
    const url = await Exports.link(source, scene(), view.levels(), { words: $('words').value.trim(), centre: $('centre').value.trim(), lettering, aspect: wanted(), own: !shape, title: '', opening: $('site-opening').value.trim() }), open = ['Open it', () => window.open(url, '_blank', 'noopener')], about = music ? ' Music is not included.' : '';
    if (touch.matches && navigator.share) { say('Link ready.' + about, ['Share', () => navigator.share({ url }).catch(() => {})]); return; }
    try { await navigator.clipboard.writeText(url); say('Link copied. It is long, because the picture is inside it.' + about, open); } catch { say('Link ready. Open it and copy the address.' + about, open); }
  });
};
$('get-site').onclick = () => $('site').showModal();
$('site-close').onclick = () => $('site').close();
$('site').addEventListener('click', e => { if (e.target === $('site')) $('site').close(); });
$('site-get').onclick = () => { $('site').close(); job(async () => { say('Making the website…'); deliver(await Exports.site(source, words, message, music, scene(), view.levels(), $('site-title').value.trim() || 'My picture', $('site-opening').value.trim()), 'index.html', 'Website saved to your downloads as index.html.'); }); };

// ---------------------------------------------------------------- start
stage.addEventListener('webglcontextlost', e => e.preventDefault()); stage.addEventListener('webglcontextrestored', () => location.reload());
new ResizeObserver(() => { if (source) layout(); }).observe(stage);
const example = new Image(); example.src = window.SAMPLE;
example.decode().then(() => { if (!source) use(example, ''); requestAnimationFrame(tick); });
})();
