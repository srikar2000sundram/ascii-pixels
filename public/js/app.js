// The page itself: choosing a photo, playing the letters, a few adjustments, and the downloads.
(() => {
const $ = id => document.getElementById(id), Engine = makeEngine(), Exports = makeExports(Engine, makeEngine.toString());
const calm = matchMedia('(prefers-reduced-motion: reduce)'), stage = $('stage');
const view = Engine.create(stage);
if (!view) { stage.hidden = true; $('replay').hidden = true; $('broken').hidden = false; document.querySelectorAll('button,input').forEach(b => { b.disabled = true; }); return; }

const SHAPES = [['Original', 0], ['Square', 1], ['4:5', 4 / 5], ['Story', 9 / 16], ['Wide', 16 / 9]];
const font = () => Engine.LETTERING[look.lettering].font, messageFont = () => Engine.LETTERING[look.mfont < 0 ? look.lettering : look.mfont].font;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), look = { ...Engine.START };
// each photo: { source, name, zoom, centre, focus, face, mask, levels }. `cur` is the one on screen; `held` keeps it there while it is being adjusted
let items = [], cur = 0, held = false, plan = Engine.plan(1, look), example = true, words = null, message = null, messageKey = '', frame = null, box = [0, 0, 1, 1], note = null, ratio = 1, sharp = 1, slow = 16;
let clock = 0, began = calm.matches ? -99 : 0, last = 0, dirty = true, busy = null;
const say = (text, action) => { const p = $('said'); p.textContent = text; if (action) p.append(Object.assign(document.createElement('button'), { textContent: action[0], onclick: action[1] })); };
const replay = () => { held = false; plan = Engine.plan(Math.max(1, items.length), look); began = clock; dirty = true; if (player) playSong(); };

// ---------------------------------------------------------------- framing
const wanted = () => SHAPES[look.shape][1] || clamp(items[0].source.width / items[0].source.height, .4, 2.5);
function arrange() { // the message is drawn for this shape and colour, and the picture makes room for it
  const text = $('message').value, key = [text, wanted(), look.color, look.ground, look.lettering, look.mfont, look.msize, look.mplace, look.mcolor].join('|');
  if (key !== messageKey) { messageKey = key; message = Engine.makeMessage(text, look, wanted()); view.setMessage(message); }
  frame = Engine.compose(wanted(), !look.shape, message, look.pad);
}
function crop(item = items[cur]) { // the part of the photo that fills the wanted shape
  const { source, zoom, centre } = item, own = source.width / source.height, want = frame.picture, w = Math.min(1, want / own) / zoom, h = Math.min(1, own / want) / zoom;
  return [clamp(centre[0] - w / 2, 0, 1 - w), clamp(centre[1] - h / 2, 0, 1 - h), w, h];
}
const movable = () => { const c = crop(); return c[2] < .995 || c[3] < .995; };
function layout() { // the canvas fills its whole side of the page; the picture sits in the middle, with room around it for letters to arrive
  if (!items.length) return; arrange(); const W = stage.clientWidth, H = stage.clientHeight, a = frame.aspect, edge = Math.min(28, W * .04), foot = 78, w = Math.max(40, Math.min(W - edge * 2, (H - edge - foot) * a)), h = w / a;
  ratio = Math.min(devicePixelRatio || 1, 2, 2600 / Math.max(W, H)) * sharp;
  const cw = Math.max(2, Math.round(W * ratio)), ch = Math.max(2, Math.round(H * ratio)); if (stage.width !== cw || stage.height !== ch) { stage.width = cw; stage.height = ch; }
  ({ box, note } = Engine.fit(frame, ...[(W - w) / 2, edge + (H - edge - foot - h) / 2, w, h].map(v => v * ratio)));
  const m = movable(); stage.classList.toggle('moves', m); stage.style.touchAction = m ? 'none' : 'pan-y';
  if (m) stage.tabIndex = 0; else stage.removeAttribute('tabindex');
  stage.setAttribute('aria-label', `${items[cur].name || 'The example picture'}, built from ${words ? 'your words' : 'letters'}. Click the part that matters most to keep it brightest.${m ? ' Drag it, or use the arrow keys, to move the photo.' : ''}`);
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
  if (!busy && items.length) {
    clock += dt; follow(dt); const still = calm.matches && clock - began > plan.done + 2 && !mouse.on && trail.every(t => t[2] < .01);
    if (!still || dirty) { 
      dirty = false; const m = part === 'first' ? plan.waiting : held ? { i: cur, show: cur === items.length - 1 ? 1 : 0 } : plan.live(clock - began); if (m.i !== cur) { cur = m.i; pick(); }
      const item = items[cur]; item.crop = crop(); view.show(item, { look, box, note, ...m, time: calm.matches ? 0 : clock, trail });
    }
    if (ms < 90) { slow += (ms - slow) * .03; if (slow > 30 && sharp > .5) { sharp -= .2; slow = 16; layout(); } } // slower devices: fewer pixels, same movement
  }
  requestAnimationFrame(tick);
}

// ---------------------------------------------------------------- several photos
const hold = () => { if (items.length > 1) held = true; dirty = true; };
function pick() { // the controls follow the photo on screen
  const i = items[cur]; $('zoom').value = i.zoom * 100; $('reach').value = i.face * 100; [...$('thumbs').children].forEach((b, n) => b.setAttribute('aria-pressed', n === cur)); layout();
}
function strip() {
  const many = items.length > 1; $('photos').hidden = example; $('more-remove').hidden = !many; $('more-add').hidden = items.length >= 6; $('thumbs').replaceChildren(...many ? items.map((item, n) => {
    const b = document.createElement('button'), c = Object.assign(document.createElement('canvas'), { width: 98, height: 98 }), s = item.source, k = Math.min(s.width, s.height); c.getContext('2d').drawImage(s, (s.width - k) / 2, (s.height - k) * .3, k, k, 0, 0, 98, 98);
    b.append(c); b.setAttribute('aria-label', `Photo ${n + 1} of ${items.length}`); b.onclick = () => { cur = n; hold(); pick(); }; return b;
  }) : []); pick();
}
$('more-add').onclick = () => $('more').click();
$('more').onchange = e => { open([...e.target.files], true); e.target.value = ''; };
$('more-remove').onclick = () => { if (busy) return; items.splice(cur, 1); cur = Math.min(cur, items.length - 1); strip(); replay(); };

// ---------------------------------------------------------------- finding the person, on this device
let finder = null;
const load = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.append(s); });
async function findPeople() { // for every photo that has not been looked at yet; returns how many have a person in them
  await (finder ||= load('vendor/person.js').catch(e => { finder = null; throw e; }));
  for (const item of [...items]) if (item.mask === undefined) {
    await new Promise(r => setTimeout(r, 30)); const v = await window.findPerson(item.source); let sum = 0; const c = Object.assign(document.createElement('canvas'), { width: 256, height: 256 }), x = c.getContext('2d'), d = x.createImageData(256, 256);
    v.forEach((a, i) => { sum += a; d.data[i * 4] = d.data[i * 4 + 1] = d.data[i * 4 + 2] = a * 255; d.data[i * 4 + 3] = 255; }); x.putImageData(d, 0, 0); item.mask = sum / 65536 > .015 ? c : null;
  }
  return items.filter(i => i.mask).length;
}
async function stand() {
  const on = $('apart').checked; if (!on) { set('apart', 0); return; }
  say('Finding the person…'); $('apart').disabled = true;
  try { const n = await findPeople(); set('apart', n ? look.apart || .75 : 0); say(n ? '' : 'No person was found in this photo.'); }
  catch (e) { console.error(e); set('apart', 0); say('That did not load. Check your connection and try again.'); }
  finally { $('apart').disabled = false; }
}
$('apart').onchange = stand;

// ---------------------------------------------------------------- controls
function pill(where, name, checked, text, chips, choose) {
  const label = document.createElement('label'), input = Object.assign(document.createElement('input'), { type: 'radio', name, checked });
  input.onchange = choose; label.append(input);
  if (chips) { const s = Object.assign(document.createElement('span'), { className: 'chips' }); for (const c of chips) { const i = document.createElement('i'); i.style.background = c; s.append(i); } label.append(s); }
  label.append(text); $(where).append(label);
}
// ---------------------------------------------------------------- design: every part of the picture has its own controls, described in index.html
// data-field is a slider, data-choice a row of choices, data-colour a row of colours. Each one names a field of Engine.FIELDS or a colour.
let part = 'letters', inkChosen = false, past = [], lastField = '', lastTime = 0, settling = 0; const controls = {}, cased = t => look.caps ? t.toLocaleUpperCase() : t;
const MOVES = ['start', 'from', 'swirl', 'speed', 'hold'], WORDS = ['lettering', 'caps'];
function sync() { for (const [k, f] of Object.entries(controls)) f(look[k]); $('caps').checked = !!look.caps; $('apart').checked = look.apart > 0; $('apart-more').hidden = !look.apart; $('fly').hidden = !!look.start; $('undo').disabled = !past.length; gate(); }
function remember(field, sliding) { // one step back for each change; sliding counts as one
  const now = performance.now(); if (!sliding || field !== lastField || now - lastTime > 900) { past.push(JSON.stringify(look)); if (past.length > 60) past.shift(); } lastField = field; lastTime = now;
}
async function apply(fields) { // shows what changed, right away
  sync(); layout(); const has = list => fields.some(f => list.includes(f));
  if (fields.some(f => WORDS.includes(f) || f === 'mfont')) { shownMessage = null; await write(); await close(true); }
  else if (fields.includes('shape')) replay();
  else if (has(MOVES)) { clearTimeout(settling); settling = setTimeout(replay, 200); }
  else if (fields.some(f => /^m(size|place|color)$/.test(f)) && !calm.matches) { held = false; began = Math.min(began, clock - plan.done - 2); }
}
function set(field, value, sliding) { if (busy || look[field] === value) { sync(); return; } remember(field, sliding); look[field] = value; if (field === 'color') inkChosen = true; apply([field]); }
function adopt(next) { const changed = Object.keys(next).filter(k => next[k] !== look[k]); Object.assign(look, next); if (changed.length) apply(changed); else sync(); }
$('undo').onclick = () => { if (busy || !past.length) return; lastField = ''; adopt(JSON.parse(past.pop())); };
$('reset').onclick = () => { if (busy) return; remember('reset'); lastField = ''; inkChosen = false; adopt({ ...Engine.START }); };
const MOODS = [['#08090b', null, null], ['#08090b', '#ffcf78', '#ffffff'], ['#14213d', null, '#ffd60a'], ['#14213d', '#ffe9b8', '#ffd60a'], ['#35101f', '#ffd9c2', '#ffffff'], ['#f4ecdc', null, null], ['#f4ecdc', '#7a1f2b', '#7a1f2b'], ['#ffffff', '#16181c', '#d3341f'], ['#0b2b26', '#c9f2d8', '#ffffff'], ['#1c1033', null, '#e5c8ff']]; // background, letters, message: chosen to be readable together
$('surprise').onclick = () => {
  if (busy) return; remember('surprise'); lastField = ''; inkChosen = true; const any = n => Math.floor(Math.random() * n), others = MOODS.filter(m => m[0] !== look.ground || m[1] !== look.color), [ground, color, mcolor] = others[any(others.length)];
  adopt({ ...look, ground, color, mcolor, lettering: any(4), mfont: any(3) ? -1 : any(4), start: any(4) ? 0 : 1, from: any(5), swirl: .4 + any(12) / 10, weight: .4 + any(4) / 10, glow: any(4) * .6 + .2, columns: 110 + any(8) * 10 });
};
for (const input of document.querySelectorAll('[data-field]')) {
  const f = input.dataset.field, [lo, hi] = Engine.FIELDS[f], light = f === 'light', to = v => light ? 50 - Math.log2(v / Engine.START.light) * 38 : (v - lo) / (hi - lo) * 100, back = p => light ? clamp(Engine.START.light * 2 ** ((50 - p) / 38), lo, hi) : f === 'columns' ? Math.round((lo + (hi - lo) * p / 100) / 5) * 5 : lo + (hi - lo) * p / 100;
  Object.assign(input, { min: 0, max: 100, step: 1 }); input.oninput = () => set(f, f === 'apart' ? Math.max(.05, back(+input.value)) : back(+input.value), true); controls[f] = v => { if (document.activeElement !== input || Math.abs(to(v) - input.value) > 3) input.value = to(v); };
}
for (const box of document.querySelectorAll('[data-choice]')) {
  const f = box.dataset.choice, lo = Engine.FIELDS[f][0]; box.id = 'c-' + f; box.dataset.options.split('|').forEach((name, i) => pill(box.id, f, false, name, null, () => set(f, i + lo))); controls[f] = v => { box.querySelectorAll('input')[v - lo].checked = true; };
}
for (const box of document.querySelectorAll('[data-colour]')) {
  const f = box.dataset.colour, options = box.dataset.options.split('|').map(o => o[0] === '#' ? [o.slice(0, 7), o.slice(8)] : [null, o]); box.id = 'c-' + f;
  for (const [value, name] of options) pill(box.id, f, false, name, value ? [value] : name === 'Photo' ? Engine.INKS[0].chips : null, () => set(f, value));
  const own = Object.assign(document.createElement('input'), { type: 'color' }), label = document.createElement('label'), shown = document.createElement('span'); label.className = 'own'; shown.textContent = 'Your own'; label.append(own, shown); box.append(label); own.oninput = () => set(f, own.value, true);
  controls[f] = v => { const n = options.findIndex(o => o[0] === v); box.querySelectorAll('input[type=radio]').forEach((r, i) => { r.checked = i === n; }); label.classList.toggle('on', n < 0); own.value = v || '#ffffff'; };
}
function choosePart(name) { const was = part; part = name; for (const p of document.querySelectorAll('[data-part]')) p.hidden = p.dataset.part !== name; for (const r of document.getElementsByName('part')) r.checked = r.value === name; gate(); dirty = true; if (was === 'first' && name !== 'first') replay(); }
for (const p of document.querySelectorAll('[data-part]')) { pill('parts', 'part', false, p.dataset.name, null, () => choosePart(p.dataset.part)); $('parts').lastChild.firstChild.value = p.dataset.part; }
function choosePage(name) { for (const id of ['make', 'design']) $(id).hidden = id !== name; for (const r of document.getElementsByName('view')) r.checked = r.value === name; if (name === 'make' && part === 'first') choosePart('letters'); }
for (const r of document.getElementsByName('view')) r.onchange = () => choosePage(r.value);
function gate() { // the first screen, shown over the picture while it is being designed
  const text = $('site-opening').value.trim(), g = $('gate'); g.hidden = part !== 'first' || !text; stage.parentElement.style.background = look.ground; g.style.color = Engine.isPaper(look.ground) ? '#16181c' : '#f3f3ef'; g.firstChild.textContent = text; const b = g.lastChild; b.textContent = $('site-button').value.trim() || 'Open'; b.style.background = look.accent; b.style.color = Engine.isPaper(look.accent) ? '#0c0d0f' : '#ffffff';
}
for (const id of ['site-opening', 'site-button']) $(id).oninput = gate;
$('caps').onchange = e => set('caps', e.target.checked ? 1 : 0);
$('zoom').value = 100;
$('zoom').oninput = e => { const c = crop(), i = items[cur]; hold(); i.centre = [c[0] + c[2] / 2, c[1] + c[3] / 2]; i.zoom = e.target.value / 100; layout(); };
$('replay').onclick = replay;

// ---------------------------------------------------------------- words: what the photo is built from; empty means keyboard characters
let typing = 0, written = '||0';
const allWords = () => { let all = $('words').value.replace(/\s+/g, ' ').trim(); for (const l of friendly()) { const next = `${all} ${l.text}${l.by ? ' ' + l.by : ''}`.trim(); if (next.length > 1600) break; all = next; } return all; };
async function write() {
  clearTimeout(typing); const text = cased(allWords()), centre = cased($('centre').value.replace(/\s+/g, ' ').trim()), now = [text, centre, look.lettering].join('|'); if (now === written) return; written = now;
  $('centre-row').hidden = !text; $('reach-row').hidden = !text || !centre;
  try { await document.fonts.load(`700 64px ${font()}`, text + centre); } catch {}
  if (now !== written) return; // something newer was typed while the font loaded
  words = Engine.makeWords(text, font(), centre); view.setWords(words); layout(); if (!calm.matches) replay();
}
for (const id of ['words', 'centre']) { const e = $(id); e.oninput = () => { clearTimeout(typing); typing = setTimeout(write, 600); }; e.onchange = write; e.onkeydown = k => { if (k.key === 'Enter' && !k.isComposing) e.blur(); }; }
$('reach').oninput = e => { hold(); items[cur].face = e.target.value / 100; };

// ---------------------------------------------------------------- who it is for, and what for: fills in the fields, but never writes over something the visitor typed
const OCCASIONS = [
  ['Just because', n => [n, '', '', n ? `${n}, this is for you` : 'Someone made this for you']],
  ['Birthday', n => [n ? `Happy birthday ${n}` : 'Happy birthday', n, n ? `Happy birthday, ${n}` : 'Happy birthday', n ? `${n}, this is for you` : 'This is for you']],
  ['Anniversary', n => [n ? `Happy anniversary ${n}` : 'Happy anniversary', n, n ? `Happy anniversary, ${n}` : 'Happy anniversary', n ? `${n}, this is for you` : 'This is for you']],
  ['Graduation', n => ['Congratulations You did it', n, n ? `Congratulations, ${n}` : 'Congratulations', n ? `${n}, you did it` : 'You did it']],
  ['Thank you', n => ['Thank you', n, n ? `Thank you, ${n}` : 'Thank you', n ? `${n}, this is for you` : 'This is for you']],
  ['In memory', n => ['Always in our hearts', n, n ? `${n}, always in our hearts` : 'Always in our hearts', n ? `In loving memory of ${n}` : 'In loving memory'], 1]];
let occasion = 0, naming = 0; const filled = { words: '', centre: '', message: '', 'site-opening': $('site-opening').defaultValue, 'site-title': $('site-title').defaultValue };
function fill() {
  clearTimeout(naming); const n = $('to').value.replace(/\s+/g, ' ').trim(), [, texts, ink = 0] = OCCASIONS[occasion], [w, c, m, o] = texts(n);
  for (const [id, v] of Object.entries({ words: w, centre: c, message: m, 'site-opening': o, 'site-title': n ? `For ${n}` : 'My picture' })) { const e = $(id); if (!e.value || e.value === filled[id]) e.value = v; filled[id] = v; }
  if (!inkChosen) { look.color = Engine.INKS[ink].color; sync(); layout(); }
  gate(); write().then(() => close(true));
}
OCCASIONS.forEach(([name], i) => pill('occasions', 'occasion', !i, name, null, () => { occasion = i; fill(); }));
$('to').oninput = () => { clearTimeout(naming); naming = setTimeout(fill, 500); }; $('to').onchange = fill; $('to').onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) $('to').blur(); };

// ---------------------------------------------------------------- the closing message
let closing = 0, shownMessage = '';
async function close(quietly) {
  clearTimeout(closing); const text = $('message').value; if (text === shownMessage) return; shownMessage = text;
  try { await document.fonts.load(`600 58px ${messageFont()}`, text); } catch {}
  messageKey = ''; if (quietly !== true && !calm.matches) began = Math.min(began, clock - plan.done - .2); layout(); // show it now, without waiting for the words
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
function useSound(m, name) {
  music = m; $('song-name').textContent = name; $('song-at').max = Math.max(0, Math.floor(m.buffer.duration) - 5); $('song-at').value = 0; $('song-time').textContent = '0:00';
  for (const id of ['song-from', 'song-at', 'song-fine']) $(id).hidden = !!m.once; $('song').hidden = false; $('sounds').hidden = true; say(''); playSong(); if (!calm.matches) replay();
}
// a recorded voice message, up to a minute, played once
let recorder = null;
$('voice-add').onclick = async () => {
  if (recorder) { recorder.stop(); return; } if (busy) return; let stream; $('voice-add').disabled = true;
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch { say('The microphone is not available. Allow it in your browser and try again.'); return; } finally { $('voice-add').disabled = false; }
  const parts = [], from = performance.now(), show = () => { $('voice-add').textContent = `Stop (${clockText((performance.now() - from) / 1000)})`; if (performance.now() - from > 60000) recorder?.stop(); }, timer = setInterval(show, 250);
  recorder = new MediaRecorder(stream); recorder.ondataavailable = e => { if (e.data.size) parts.push(e.data); }; $('song-add').disabled = true;
  recorder.onstop = async () => {
    clearInterval(timer); stream.getTracks().forEach(t => t.stop()); const file = new File(parts, 'voice', { type: recorder.mimeType }); recorder = null; $('voice-add').textContent = 'Record your voice'; $('song-add').disabled = false;
    try { audio ||= new AudioContext(); useSound({ buffer: await audio.decodeAudioData(await file.arrayBuffer()), start: 0, file, once: true }, 'Your voice message'); } catch { say('That recording did not work. Please try again.'); }
  };
  recorder.start(); show(); say('Recording. Say your message, then tap Stop.');
};
async function addSong(file) {
  if (!file || busy) return; $('song-add').disabled = true; say('Opening the song…');
  try {
    if (file.size > 80e6 || await lengthOf(file) > 900) { say('That song is too long. Choose one under 15 minutes.'); return; } // a whole song is held in memory
    audio ||= new AudioContext(); const buffer = await audio.decodeAudioData(await file.arrayBuffer()); stopSong();
    useSound({ buffer, start: 0, file }, file.name);
  } catch { say('That song could not be opened. Try an MP3, M4A or WAV file.'); }
  finally { $('song-add').disabled = false; }
}
$('song-add').onclick = () => $('song-file').click();
$('song-file').onchange = e => { addSong(e.target.files[0]); e.target.value = ''; };
$('song-play').onclick = () => { if (player) stopSong(); else playSong(); };
$('song-remove').onclick = () => { stopSong(); music = null; $('song').hidden = true; $('sounds').hidden = false; $('song-add').focus(); };
$('song-at').oninput = e => { music.start = +e.target.value; $('song-time').textContent = clockText(music.start); e.target.setAttribute('aria-valuetext', clockText(music.start)); clearTimeout(seeking); seeking = setTimeout(() => { if (music && !busy) playSong(); }, 250); };

// ---------------------------------------------------------------- photo
function use(image, name, add) { // takes the place of the photo on screen, or joins the others
  const w = image.naturalWidth, h = image.naturalHeight, k = Math.min(1, (add ? 1920 : 2560) / Math.max(w, h), view.limit / Math.max(w, h));
  const c = Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(w * k)), height: Math.max(1, Math.round(h * k)) }), x = c.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingQuality = 'high'; x.drawImage(image, 0, 0, c.width, c.height);
  const f = Engine.findFocus(c), item = { source: c, name, zoom: 1, centre: [.5, .5], focus: f.slice(0, 2), face: f[2] }; example = !name; if (add) { items.push(item); cur = items.length - 1; } else items[cur] = item;
}
async function open(files, add = false) {
  files = [files].flat().filter(Boolean); if (!files.length || busy) return;
  if (/^audio\//.test(files[0].type)) { addSong(files[0]); return; }
  let trouble = '', n = 0;
  for (const file of files) {
    if (file.type && !file.type.startsWith('image/')) { trouble = 'That is not a picture. Choose a JPG, PNG or WebP photo.'; continue; }
    const more = !example && (add || n > 0); if (more && items.length >= 6) { trouble = 'Six photos is the most one picture can hold.'; break; }
    const url = URL.createObjectURL(file), image = new Image(); image.src = url;
    try { await image.decode(); if (!image.naturalWidth) throw 0; use(image, file.name || 'Your photo', more); n++; }
    catch { trouble = /hei[cf]/i.test(file.type + file.name) ? 'This browser cannot open HEIC photos. Save it as JPG and try again.' : 'That photo could not be opened. Try a JPG, PNG or WebP file.'; }
    finally { URL.revokeObjectURL(url); }
  }
  if (n) { $('choose').textContent = 'Change photo'; strip(); if (calm.matches) hold(); else replay(); if (stage.getBoundingClientRect().top < 0) scrollTo({ top: 0 }); if ($('apart').checked) await stand(); }
  if (trouble || n) say(trouble);
}
$('choose').onclick = () => $('file').click();
$('file').onchange = e => { open(e.target.files[0]); e.target.value = ''; };
addEventListener('paste', e => { const f = [...e.clipboardData?.files || []][0]; if (f) open(f); });
let over = 0; const files = e => e.dataTransfer?.types.includes('Files');
addEventListener('dragenter', e => { if (files(e)) { e.preventDefault(); over++; $('drop').hidden = false; } });
addEventListener('dragover', e => { if (files(e)) e.preventDefault(); });
addEventListener('dragleave', e => { if (files(e) && --over <= 0) { over = 0; $('drop').hidden = true; } });
addEventListener('drop', e => { if (files(e)) { e.preventDefault(); over = 0; $('drop').hidden = true; open([...e.dataTransfer.files]); } });

// ---------------------------------------------------------------- pointer: part the letters, or move a cropped photo
let grab = null, press = null;
const spot = e => { const r = stage.getBoundingClientRect(); return [(e.clientX - r.left) * ratio, (e.clientY - r.top) * ratio]; };
const move = (dx, dy) => { const c = crop(); hold(); items[cur].centre = [clamp(c[0] + c[2] / 2 + dx * c[2], c[2] / 2, 1 - c[2] / 2), clamp(c[1] + c[3] / 2 + dy * c[3], c[3] / 2, 1 - c[3] / 2)]; dirty = true; };
stage.addEventListener('pointerdown', e => { press = spot(e); if (movable()) { grab = spot(e); stage.setPointerCapture(e.pointerId); mouse.on = false; } });
stage.addEventListener('pointermove', e => { const s = spot(e); if (grab) { move((grab[0] - s[0]) / box[2], (grab[1] - s[1]) / box[3]); grab = s; return; } [mouse.x, mouse.y] = s; mouse.on = true; });
stage.addEventListener('pointerup', e => { // a click without a drag picks the part that matters most
  const s = spot(e), u = (s[0] - box[0]) / box[2], v = (s[1] - box[1]) / box[3], c = crop();
  if (press && Math.hypot(s[0] - press[0], s[1] - press[1]) < 6 * ratio && u >= 0 && u <= 1 && v >= 0 && v <= 1) { hold(); items[cur].focus = [c[0] + u * c[2], c[1] + v * c[3]]; }
  else if (press && part !== 'first' && Math.hypot(s[0] - press[0], s[1] - press[1]) < 6 * ratio) { choosePage('design'); choosePart(note && s[0] > note[0] && s[0] < note[0] + note[2] && s[1] > note[1] && s[1] < note[1] + note[3] ? 'message' : 'ground'); } press = null;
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
const scene = () => ({ look: { ...look }, items: items.map(i => ({ ...i, crop: crop(i) })), at: held ? cur : items.length - 1, frame, message: $('message').value.trim() }), locks = ['get-photo', 'get-site', 'choose', 'replay', 'undo', 'reset', 'surprise', 'words', 'centre', 'message', 'get-poster', 'get-link', 'song-add', 'voice-add', 'more-add', 'more-remove', 'apart', 'friends-open', 'song-play', 'song-remove', 'song-at'];
async function job(run) { // downloads are drawn on a surface of their own, made only when needed
  if (busy) return; if (recorder) { say('Stop the recording first.'); return; } busy = new AbortController(); stopSong(); await write(); await close(); // include anything typed a moment ago
  locks.forEach(i => { $(i).disabled = true; }); let lab = null;
  try { lab = Engine.create(document.createElement('canvas')); lab.setWords(words); lab.setMessage(message); const now = scene(); lab.canvas.width = lab.canvas.height = 64; for (const i of now.items) lab.show(i, { look: now.look }); await run(lab, now, busy.signal); }
  catch (e) { if (e.name === 'AbortError') say('Video stopped.'); else { console.error(e); say(e.message || 'That did not work. Please try again.'); } }
  finally { lab?.gl.getExtension('WEBGL_lose_context')?.loseContext(); busy = null; dirty = true; locks.forEach(i => { $(i).disabled = false; }); $('undo').disabled = !past.length; $('get-video').textContent = 'Video'; }
}
$('get-photo').onclick = () => job(async (lab, now) => { say('Making the photo…'); deliver(await Exports.photo(lab, now), 'ascii-pixels.png', 'Photo saved to your downloads.'); });
$('get-video').onclick = () => {
  if (busy) { busy.abort(); return; }
  if (recorder) { say('Stop the recording first.'); return; } say(`Making a ${Math.round(Engine.plan(items.length, look, music?.once ? music.buffer.duration + 1.2 : 0).total)} second video. Keep this page open.`); $('get-video').textContent = 'Stop';
  job(async (lab, now, signal) => { let shown = -1; const { blob, ext } = await Exports.video(lab, now, music, p => { const n = Math.floor(p * 100); if (n !== shown) { shown = n; $('get-video').textContent = `Stop (${n}%)`; } }, signal); deliver(blob, 'ascii-pixels.' + ext, 'Video saved to your downloads.'); });
};
$('get-poster').onclick = () => job(async (lab, now) => {
  say('Making the poster…'); if (message) lab.setMessage(Engine.makeMessage($('message').value, look, wanted(), Math.min(5, lab.limit / message.w)));
  const make = long => Exports.poster(lab, now, long, p => say(`Making the poster… ${Math.round(p * 100)}%`)); let blob; // phones have less room, so they get A3
  try { blob = await make(touch.matches ? 4961 : 7016); } catch (e) { console.warn(e); blob = await make(3508); }
  deliver(blob, 'ascii-pixels-poster.jpg', 'Poster saved to your downloads.');
});
const card = () => ({ words: cased(allWords()), centre: cased($('centre').value.trim()), button: $('site-button').value.trim(), aspect: wanted(), own: !look.shape, title: $('site-title').value.trim() === 'My picture' ? '' : $('site-title').value.trim(), opening: $('site-opening').value.trim() });
async function hand(url, done) { // phones open their share sheet; computers copy
  if (touch.matches && navigator.share) { say(done[0], ['Share', () => navigator.share({ url }).catch(() => {})]); return; }
  const open = ['Open it', () => window.open(url, '_blank', 'noopener')]; try { await navigator.clipboard.writeText(url); say(done[1], open); } catch { say('Link ready. Open it and copy the address.', open); }
}
const longLink = () => job(async (lab, now) => { const about = `${music ? ' Sound is not included.' : ''}${items.length > 1 ? ' It shows one photo.' : ''}`; await hand(await Exports.link(now, card()), ['Link ready.' + about, 'Link copied. It is long, because the picture is inside it.' + about]); });
$('get-link').onclick = () => {
  if (location.protocol === 'file:') { say('Links work once this app is online, because the link opens there.'); return; }
  if (server) { showMine(); $('share').showModal(); } else longLink();
};

// ---------------------------------------------------------------- the small server part, where the site has one: short links and words from friends
let server = false, days = 30, group = null, lines = [], asking = 0;
const keep = (name, value) => { try { if (value === undefined) return JSON.parse(localStorage.getItem(name)); localStorage.setItem(name, JSON.stringify(value)); } catch {} return null; }; // private windows may refuse to store anything
async function api(path, { method = 'GET', key, data } = {}) {
  let r; try { r = await fetch('api/' + path, { method, headers: { ...(key && { 'x-key': key }), ...(data && { 'content-type': 'application/json' }) }, body: data && JSON.stringify(data) }); } catch { throw new Error('There is no connection. Please try again.'); }
  const d = await r.json().catch(() => null); if (!r.ok || !d) throw Object.assign(new Error(d?.error || (r.status === 429 ? 'That was a lot at once. Wait a minute and try again.' : 'That did not work. Please try again.')), { status: r.status }); return d;
}
if (location.protocol !== 'file:') api('status').then(d => { server = d.ok === 1; $('friends-open').hidden = $('unless').hidden = !server; }, () => {});
const twice = (button, ask, run) => { const text = button.textContent; let sure = false; button.onclick = () => { if (sure) { run(); return; } sure = true; button.textContent = ask; setTimeout(() => { sure = false; button.textContent = text; }, 4000); }; }; // a second tap confirms
const el = (tag, props, ...inside) => { const e = Object.assign(document.createElement(tag), props); e.append(...inside); return e; };

[['30 days', 30], ['90 days', 90], ['1 year', 365]].forEach(([name, n], i) => pill('days', 'days', !i, name, null, () => { days = n; }));
function showMine() { // the keys that can delete these links are kept in this browser only
  const mine = (keep('ascii-pixels-links') || []).filter(l => l.expires > Date.now()); $('mine').hidden = !mine.length;
  $('mine-list').replaceChildren(...mine.map(l => {
    const gone = () => { keep('ascii-pixels-links', (keep('ascii-pixels-links') || []).filter(x => x.id !== l.id)); showMine(); }, bin = el('button', { textContent: 'Delete' });
    twice(bin, 'Tap to confirm', async () => { try { await api('gifts/' + l.id, { method: 'DELETE', key: l.key }); gone(); } catch (e) { if (e.status === 404) gone(); else bin.textContent = 'Try again'; } });
    return el('li', {}, el('span', { dir: 'auto' }, l.name, el('small', { textContent: 'Until ' + new Date(l.expires).toLocaleDateString() })), el('button', { textContent: 'Open', onclick: () => window.open('g/' + l.id, '_blank', 'noopener') }), bin);
  }));
}
$('share-short').onclick = () => { $('share').close(); job(async (lab, now) => {
  say('Making the short link…'); const about = card(), g = await Exports.gift(lab, now, about, music), made = await api('gifts', { method: 'POST', data: { ...g, days } });
  keep('ascii-pixels-links', [{ ...made, name: about.title || 'My picture' }, ...(keep('ascii-pixels-links') || [])].slice(0, 50)); const note = music && !music.once ? ' The song is not included.' : '';
  await hand(new URL('g/' + made.id, location.href).href, ['Short link ready.' + note, 'Short link copied.' + note]);
}); };
$('share-long').onclick = () => { $('share').close(); longLink(); };

const friendly = () => group && $('friends-use').checked ? lines : [];
const tell = t => { $('friends-said').textContent = t; };
function showFriends() {
  $('friends-make').hidden = !!group; $('friends-on').hidden = !group; if (!group) return;
  $('friends-link').value = new URL('join.html#' + group.id, location.href).href; $('friends-count').textContent = lines.length ? `${lines.length} ${lines.length === 1 ? 'line' : 'lines'} so far` : 'No words yet. They appear here as friends add them.';
  $('friends-list').replaceChildren(...lines.map(l => el('li', {}, el('span', { dir: 'auto' }, l.text, ...(l.by ? [el('small', { textContent: l.by })] : [])), el('button', { textContent: 'Remove', onclick: async () => { try { await api(`groups/${group.id}/lines/${l.id}`, { method: 'DELETE', key: group.key }); await ask(); } catch (e) { tell(e.message); } } }))));
}
const dropGroup = () => { group = null; lines = []; keep('ascii-pixels-friends', null); showFriends(); write(); };
async function ask() { // looks for new words while the window is open
  clearTimeout(asking); if (!group) return;
  try { lines = (await api(`groups/${group.id}/lines`, { key: group.key })).lines; tell(''); showFriends(); write(); } catch (e) { if (e.status === 404) { dropGroup(); tell('The last invitation has ended.'); return; } tell(e.message); }
  if ($('friends').open) asking = setTimeout(ask, 10000);
}
$('friends-open').onclick = () => { group ||= keep('ascii-pixels-friends'); tell(''); showFriends(); $('friends').showModal(); ask(); };
$('friends-make').onclick = async () => { $('friends-make').disabled = true; try { group = await api('groups', { method: 'POST', data: { for: $('to').value.trim() } }); keep('ascii-pixels-friends', group); showFriends(); ask(); } catch (e) { tell(e.message); } finally { $('friends-make').disabled = false; } };
$('friends-copy').onclick = async () => { const url = $('friends-link').value; if (touch.matches && navigator.share) { navigator.share({ url }).catch(() => {}); return; } try { await navigator.clipboard.writeText(url); tell('Link copied.'); } catch { $('friends-link').select(); tell('Copy the selected link.'); } };
$('friends-use').checked = true; $('friends-use').onchange = () => write();
twice($('friends-end'), 'Tap again to delete everything', async () => { try { await api('groups/' + group.id, { method: 'DELETE', key: group.key }); dropGroup(); } catch (e) { tell(e.message); } });
for (const id of ['share', 'friends']) { $(id + '-close').onclick = () => $(id).close(); $(id).addEventListener('click', e => { if (e.target === $(id)) $(id).close(); }); }
$('get-site').onclick = () => $('site').showModal();
$('site-close').onclick = () => $('site').close();
$('site').addEventListener('click', e => { if (e.target === $('site')) $('site').close(); });
$('site-get').onclick = () => { $('site').close(); job(async (lab, now) => { say('Making the website…'); deliver(await Exports.site(words, message, music, now, $('site-title').value.trim() || 'My picture', $('site-opening').value.trim(), $('site-button').value.trim()), 'index.html', 'Website saved to your downloads as index.html.'); }); };

// ---------------------------------------------------------------- start
choosePage('make'); choosePart(part); sync();
stage.addEventListener('webglcontextlost', e => e.preventDefault()); stage.addEventListener('webglcontextrestored', () => location.reload());
new ResizeObserver(() => { if (items.length) layout(); }).observe(stage);
const picture = new Image(); picture.src = window.SAMPLE;
picture.decode().then(() => { if (!items.length) { use(picture, ''); layout(); if (!calm.matches) replay(); } requestAnimationFrame(tick); });
})();
