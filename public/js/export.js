// The downloads: a picture, a poster, a looping video and a website, and the two kinds of link. All made on this device.
window.makeExports = function (Engine, makeEngineSource) {
const FPS = 30, RATE = 48000;
const blobOf = (canvas, type, q) => new Promise((ok, no) => canvas.toBlob(b => b ? ok(b) : no(new Error('The picture was too large for this device.')), type, q));
const pause = ms => new Promise(r => setTimeout(r, ms));
// size in pixels for a shape, given the short side and the longest side allowed; even numbers, as video needs
const measure = (aspect, short, long) => {
  const s = Math.min(short, long * Math.min(aspect, 1 / aspect)), even = v => Math.max(2, Math.round(v / 2) * 2);
  return aspect >= 1 ? [even(s * aspect), even(s)] : [even(s), even(s / aspect)];
};

const place = (lab, scene) => ({ ...scene, ...Engine.fit(scene.frame, 0, 0, lab.canvas.width, lab.canvas.height) });

async function photo(lab, scene) {
  [lab.canvas.width, lab.canvas.height] = measure(scene.frame.aspect, 2160, Math.min(3840, lab.limit)); scene = place(lab, scene);
  lab.show(scene.items[scene.at], { ...scene, time: 5 }); return blobOf(lab.canvas, 'image/png');
}

// ---------------------------------------------------------------- music: { buffer, start, file }
async function clip(music, seconds, fadeOut) { // a piece of the song from the chosen place, softened at both ends; a voice message plays once
  const c = new OfflineAudioContext(2, Math.ceil(seconds * RATE), RATE), s = c.createBufferSource(), g = c.createGain(); s.buffer = music.buffer; s.loop = !music.once; s.connect(g).connect(c.destination);
  g.gain.setValueAtTime(0, 0); g.gain.linearRampToValueAtTime(1, .25); g.gain.setValueAtTime(1, seconds - fadeOut); g.gain.linearRampToValueAtTime(0, seconds); s.start(0, music.start); return c.startRendering();
}
async function audioCodec(names) {
  if (!window.AudioEncoder || !window.Mp4Muxer) return null;
  for (const [codec, kind] of [['mp4a.40.2', 'aac'], ['opus', 'opus']]) if (names.includes(kind)) { const config = { codec, sampleRate: RATE, numberOfChannels: 2, bitrate: 160000 }; try { if ((await AudioEncoder.isConfigSupported(config)).supported) return { config, kind }; } catch {} }
  return null;
}
async function encodeAudio(buffer, config, muxer) {
  let failed = null; const enc = new AudioEncoder({ output: (chunk, meta) => muxer.addAudioChunk(chunk, meta), error: e => { failed = e; } }), left = buffer.getChannelData(0), right = buffer.getChannelData(1), N = 4800;
  try {
    enc.configure(config);
    for (let i = 0; i < left.length && !failed; i += N) { const n = Math.min(N, left.length - i), data = new Float32Array(n * 2); data.set(left.subarray(i, i + n)); data.set(right.subarray(i, i + n), n); const d = new AudioData({ format: 'f32-planar', sampleRate: RATE, numberOfFrames: n, numberOfChannels: 2, timestamp: Math.round(i / RATE * 1e6), data }); enc.encode(d); d.close(); }
    await enc.flush(); if (failed) throw failed;
  } finally { if (enc.state !== 'closed') enc.close(); }
}
const asUrl = blob => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => no(r.error); r.readAsDataURL(blob); });
async function siteMusic(music) { // up to a minute and a half, made small; if this browser cannot do that, the song as it came
  const a = await audioCodec(['aac']);
  if (a) try {
    const seconds = Math.min(90, music.once ? music.buffer.duration : Math.max(13, music.buffer.duration - music.start)), muxer = new Mp4Muxer.Muxer({ target: new Mp4Muxer.ArrayBufferTarget(), audio: { codec: a.kind, numberOfChannels: 2, sampleRate: RATE }, fastStart: 'in-memory' });
    await encodeAudio(await clip(music, seconds, music.once ? .3 : 3), a.config, muxer); muxer.finalize(); return { src: await asUrl(new Blob([muxer.target.buffer], { type: 'audio/mp4' })), start: 0 };
  } catch (e) { console.warn('Using the song as it came:', e); }
  if (music.file.size > 15e6) throw new Error('This song is too large for a website in this browser. Choose a smaller MP3 file.');
  return { src: await asUrl(music.file), start: music.start };
}

// ---------------------------------------------------------------- video
async function codec(width, height) {
  if (!window.VideoEncoder || !window.Mp4Muxer) return null;
  for (const name of ['avc1.640028', 'avc1.4d0028', 'avc1.42e028']) for (const hardwareAcceleration of ['no-preference', 'prefer-software']) {
    const config = { codec: name, width, height, bitrate: 16e6, framerate: FPS, hardwareAcceleration, avc: { format: 'avc' } };
    try { if ((await VideoEncoder.isConfigSupported(config)).supported) return config; } catch {}
  }
  return null;
}

async function video(lab, scene, music, progress, signal) {
  const [w, h] = measure(scene.frame.aspect, 1080, 1920); lab.canvas.width = w; lab.canvas.height = h; scene = place(lab, scene);
  const plan = Engine.plan(scene.items.length, scene.look, music?.once ? music.buffer.duration + 1.2 : 0), sound = music && await clip(music, plan.total, 1.2);
  const config = await codec(w, h);
  if (config) try { return await encode(lab, scene, plan, sound, config, progress, signal); } catch (e) { if (signal.aborted) throw e; console.warn('Falling back to live recording:', e); }
  return record(lab, scene, plan, sound, progress, signal);
}

// frame by frame: no dropped frames, and it ends on the picture it began with, so it loops
async function encode(lab, scene, plan, sound, config, progress, signal) {
  const a = sound && await audioCodec(['aac', 'opus']); if (sound && !a) throw new Error('No sound encoder');
  const muxer = new Mp4Muxer.Muxer({ target: new Mp4Muxer.ArrayBufferTarget(), ...(a && { audio: { codec: a.kind, numberOfChannels: 2, sampleRate: RATE } }), video: { codec: 'avc', width: config.width, height: config.height, frameRate: FPS }, fastStart: 'in-memory' });
  let failed = null; const enc = new VideoEncoder({ output: (chunk, meta) => muxer.addVideoChunk(chunk, meta), error: e => { failed = e; } });
  try {
    if (a) await encodeAudio(sound, a.config, muxer);
    enc.configure(config); const total = Math.round(plan.total * FPS);
    for (let i = 0; i < total; i++) {
      if (signal.aborted) throw new DOMException('Stopped', 'AbortError'); if (failed) throw failed;
      const m = plan.film(i / FPS); lab.show(scene.items[m.i], { ...scene, ...m });
      const frame = new VideoFrame(lab.canvas, { timestamp: Math.round(i * 1e6 / FPS), duration: Math.round(1e6 / FPS) });
      enc.encode(frame, { keyFrame: i % 60 === 0 }); frame.close(); progress((i + 1) / total);
      if (i % 3 === 0) await pause(0);
      while (enc.encodeQueueSize > 4 && !failed) await new Promise(r => { const t = setTimeout(r, 200); enc.addEventListener('dequeue', () => { clearTimeout(t); r(); }, { once: true }); });
    }
    await enc.flush(); if (failed) throw failed; muxer.finalize();
    return { blob: new Blob([muxer.target.buffer], { type: 'video/mp4' }), ext: 'mp4' };
  } finally { if (enc.state !== 'closed') enc.close(); }
}

// older browsers: play one loop and record it as it goes
async function record(lab, scene, plan, sound, progress, signal) {
  if (!window.MediaRecorder || !lab.canvas.captureStream) throw new Error('This browser cannot make videos. The photo and website downloads still work.');
  const type = (sound ? ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'] : ['video/mp4;codecs=avc1.640028', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm']).find(t => MediaRecorder.isTypeSupported(t));
  const draw = t => { const m = plan.film(t); lab.show(scene.items[m.i], { ...scene, ...m }); }; draw(0);
  const stream = lab.canvas.captureStream(FPS); let ctx = null, player = null;
  if (sound) { ctx = new AudioContext(); await ctx.resume(); player = ctx.createBufferSource(); player.buffer = sound; const out = ctx.createMediaStreamDestination(); player.connect(out); stream.addTrack(out.stream.getAudioTracks()[0]); }
  const rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 16e6 }), parts = [];
  rec.ondataavailable = e => { if (e.data.size) parts.push(e.data); };
  const done = new Promise((ok, no) => { rec.onstop = ok; rec.onerror = e => no(e.error || new Error('Recording failed.')); }); rec.start(500); player?.start();
  const from = performance.now();
  for (;;) { const t = (performance.now() - from) / 1000 / plan.total; if (t >= 1 || signal.aborted) break; draw(t * plan.total); progress(t); await pause(1000 / FPS - 4); }
  rec.stop(); await done; stream.getTracks().forEach(t => t.stop()); ctx?.close(); if (signal.aborted) throw new DOMException('Stopped', 'AbortError');
  const ext = type.includes('mp4') ? 'mp4' : 'webm'; return { blob: new Blob(parts, { type: type.split(';')[0] }), ext };
}

// ---------------------------------------------------------------- a picture large enough to print, drawn in tiles: up to A2 at 300 dots an inch
async function poster(lab, scene, long, progress) {
  const [w, h] = measure(scene.frame.aspect, long / Math.SQRT2, long), T = Math.min(2048, lab.limit), c = Object.assign(document.createElement('canvas'), { width: w, height: h }), g = c.getContext('2d', { alpha: false }); lab.canvas.width = lab.canvas.height = T;
  for (let y = 0; y < h; y += T) for (let x = 0; x < w; x += T) { lab.show(scene.items[scene.at], { ...scene, ...Engine.fit(scene.frame, -x, -y, w, h), time: 5 }); g.drawImage(lab.canvas, x, y); progress(Math.min(1, (y * w + x * T) / (w * h))); await pause(0); }
  const jpeg = await blobOf(c, 'image/jpeg', .94), head = new Uint8Array(await jpeg.slice(0, 20).arrayBuffer()); c.width = c.height = 0;
  if (String.fromCharCode(...head.slice(6, 10)) !== 'JFIF') return jpeg;
  head.set([1, 1, 44, 1, 44], 13); return new Blob([head, jpeg.slice(20)], { type: 'image/jpeg' }); // say 300 dots an inch, so print shops see the real size
}

function cut(source, [x, y, w, h], long) { // the part of the photo in use, no longer than needed
  const W = source.width * w, H = source.height * h, k = Math.min(1, long / Math.max(W, H)), c = Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(W * k)), height: Math.max(1, Math.round(H * k)) }), g = c.getContext('2d');
  g.imageSmoothingQuality = 'high'; g.drawImage(source, x * source.width, y * source.height, W, H, 0, 0, c.width, c.height); return c;
}
const within = ({ crop: [x, y, w, h], focus, face }) => ({ focus: [(focus[0] - x) / w, (focus[1] - y) / h].map(v => Math.min(1, Math.max(0, v))), face: face / w });

// One file that needs nothing else: the cropped photo, the words as they were drawn here (so no fonts are needed), the song, the settings and the renderer's own source.
async function site(words, message, music, scene, title, opening, button) {
  const sound = music && await siteMusic(music), png = m => m && { ...m, image: m.image.toDataURL('image/png') };
  const photos = scene.items.map(i => cut(i.source, i.crop, scene.items.length > 1 ? 1280 : 1600).toDataURL('image/jpeg', .88)), items = scene.items.map((i, n) => ({ ...within(i), levels: i.levels, src: n ? photos[n] : null, mask: i.mask && scene.look.apart ? cut(i.mask, i.crop, 256).toDataURL('image/png') : null }));
  const data = JSON.stringify({ look: scene.look, frame: scene.frame, items, start: sound ? sound.start : 0, words: png(words), message: png(message) }).replace(/</g, '\\u003c');
  return new Blob([`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${Page.esc(title)}</title>
<meta name="theme-color" content="${scene.look.ground}">
<style>
${Page.style(scene.look, Engine.isPaper(scene.look.ground))}
</style>
</head>
<body>
${Page.markup({ title, message: scene.message, opening, button, photo: photos[0], song: sound?.src, once: music?.once })}
<script>
const makeEngine = ${makeEngineSource};
(${Page.play})(makeEngine(), ${data});
</script>
</body>
</html>
`], { type: 'text/html' });
}

// A link that holds a small copy of the photo and all the words after its "#", so nothing has to be stored anywhere.
const code = bytes => { let s = ''; for (const b of bytes) s += String.fromCharCode(b); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const tidy = v => Math.round(v * 1000) / 1000;
const describe = ({ look, message }, { words, centre, aspect, own, title, opening, button }) => ({ v: 1, w: words, c: centre, m: message, o: opening, n: title, b: button, a: tidy(aspect), s: own ? 1 : 0, k: Object.fromEntries(Object.entries(look).filter(([k, v]) => v !== Engine.START[k]).map(([k, v]) => [k, typeof v === 'number' ? tidy(v) : v])) }); // k: only what differs from the usual design
const spot = item => { const { focus, face } = within(item); return { e: item.levels.map(tidy), f: focus.map(tidy), r: tidy(face) }; };
async function link(scene, about) {
  const { look } = scene, item = scene.items[scene.at], { source } = item; let image = null, mask = null;
  for (const [long, q] of [[440, .6], [400, .5], [360, .45], [320, .4], [260, .35], [200, .3]]) { const c = cut(source, item.crop, long); image = await blobOf(c, 'image/webp', q); if (image.type !== 'image/webp') image = await blobOf(c, 'image/jpeg', q); if (image.size < 7000) break; }
  if (item.mask && look.apart) mask = await blobOf(cut(item.mask, item.crop, 110), 'image/webp', .4);
  const d = { ...describe(scene, about), ...spot(item), z: image.size };
  return new URL('view.html', location.href).href.split('#')[0] + '#' + code(new TextEncoder().encode(JSON.stringify(d))) + '.' + code(new Uint8Array(await image.arrayBuffer())) + (mask ? '.' + code(new Uint8Array(await mask.arrayBuffer())) : '');
}

// Everything a short link needs. This one is stored on the site's server, so it can hold several photos, a voice message and a picture for chat apps.
async function gift(lab, scene, about, music) {
  const long = scene.items.length > 1 ? 1000 : 1400, base64 = async blob => (await asUrl(blob)).split(',')[1], photos = [], masks = [];
  for (const i of scene.items) { const c = cut(i.source, i.crop, long); let b = await blobOf(c, 'image/webp', .8); if (b.type !== 'image/webp') b = await blobOf(c, 'image/jpeg', .8); photos.push(await base64(b)); masks.push(i.mask && scene.look.apart ? await base64(await blobOf(cut(i.mask, i.crop, 256), 'image/png')) : null); }
  const voice = music?.once ? (await siteMusic(music)).src.split(',')[1] : null, W = lab.canvas.width = 1200, H = lab.canvas.height = 630, w = Math.min(W - 40, (H - 40) * scene.frame.aspect), h = w / scene.frame.aspect;
  lab.show(scene.items[scene.at], { ...scene, look: { ...scene.look, columns: Math.min(110, scene.look.columns) }, ...Engine.fit(scene.frame, (W - w) / 2, (H - h) / 2, w, h), time: 5 });
  return { data: { ...describe(scene, about), p: scene.items.map(spot) }, photos, masks, voice, preview: await base64(await blobOf(lab.canvas, 'image/jpeg', .82)) };
}
return { photo, poster, video, site, link, gift };
};
