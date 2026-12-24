// The renderer: words fly in from everywhere, each letter finds its own place, and together they are the photo.
// Everything lives in one function on purpose: the "website" download copies this function's own source
// into the saved page, so it must not use anything defined outside itself.
//
// Units: the short side of the picture is always 1080 u, so the same settings look the same at any size.
window.makeEngine = function makeEngine() {
'use strict';
const LOOP = 13, ARRIVED = 5.6, LEAVE = 1.9, OPEN = 1.1; // seconds: one video, all letters landed, time they need to leave, and how long the video shows the finished picture first
const TRAIL = 8, GROUND = '#08090b', SPREAD = 12; // SPREAD: how far, in atlas pixels, a stroke can swell or thin
const INKS = [
  { name: 'Photo', color: null, chips: ['#e0432f', '#2f9be0', '#f2c230'] },
  { name: 'White', color: '#ffffff', chips: ['#ffffff'] },
  { name: 'Gold', color: '#ffcf78', chips: ['#ffcf78'] },
  { name: 'Green', color: '#5dffa0', chips: ['#5dffa0'] }];
const SYSTEM = '"Segoe UI","Nirmala UI",system-ui,sans-serif';
const LETTERING = [['Plain', 'Archivo'], ['Handwritten', 'Caveat'], ['Typewriter', '"Courier Prime"'], ['Classic', '"Playfair Display"']].map(([name, own]) => ({ name, font: own + ',' + SYSTEM })); // other scripts use the device's own fonts
// Everything a visitor can design: lowest, highest, usual value. `clean` turns anything it is given into a safe design.
const FIELDS = {
  lettering: [0, 3, 0], caps: [0, 1, 0], columns: [60, 240, 150], weight: [0, 1, .5], glow: [0, 3, 1], light: [.3, 2.5, .9], quiet: [0, 1, .4], // letters: lettering, capitals, how many, thickness, shimmer, brightness, how soft the edges of the picture are
  apart: [0, 1, 0], behind: [1, 4, 2.3], back: [0, 1, .3], // how far a found person stands out, size of the words behind, the photo underneath
  start: [0, 1, 0], from: [0, 4, 0], swirl: [0, 1.6, 1], speed: [.5, 2, 1], hold: [1, 12, 4.4], drift: [0, 4, 1], // movement: 0 words fly in, 1 the camera pulls back from one word; from all sides, left, right, above, below
  mfont: [-1, 3, -1], msize: [.6, 1.7, 1], mplace: [0, 2, 0], // the message: -1 the same lettering; 0 below the picture, 1 on its lower part, 2 in its middle
  shape: [0, 4, 0], pad: [0, .3, 0] };
const WHOLE = ['lettering', 'caps', 'start', 'from', 'mfont', 'mplace', 'shape'], COLORS = { color: null, far: null, ground: GROUND, mcolor: null, accent: '#ffd60a' }; // letters, letters behind the person, background, message, button
const clean = (d = {}) => {
  const out = {}; for (const [k, [lo, hi, usual]] of Object.entries(FIELDS)) { const v = d?.[k]; out[k] = Number.isFinite(v) ? Math.min(hi, Math.max(lo, WHOLE.includes(k) ? Math.round(v) : v)) : usual; }
  for (const [k, usual] of Object.entries(COLORS)) { const v = d?.[k]; out[k] = typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : usual; } return out;
};
const START = clean(), isPaper = c => { const [r, g, b] = hex(c); return r * .299 + g * .587 + b * .114 > .5; }; // on a light background, dark parts of the photo make the strokes, as ink does

const GLSL = `#version 300 es
precision highp float; precision highp int;
#define TAU 6.28318530718
uniform sampler2D uPic, uGlyphs, uMask; // uMask: white where the person is
uniform float uApart, uAll, uZoom; uniform vec2 uPin; // strength of everything; camera: how close, and the point that stays still
uniform vec4 uCrop;                    // part of the photo in use: offset, size
uniform vec2 uDim, uFrame, uOrigin, uLev, uFocus; // picture size, canvas size, picture position and the part that matters most, all in u; black point and gain
uniform float uLight, uTexel, uTime, uIntro, uOut, uBack, uQuiet, uFine, uSwell, uCrisp, uPaper, uGlow, uDrift, uSwirl, uFrom; uniform vec4 uInk, uFar; uniform vec3 uGround; // uTexel: photo pixels in one u
uniform vec3 uTrail[${TRAIL}];
float sat(float x){ return clamp(x, 0., 1.); }
float lum(vec3 c){ return dot(c, vec3(.299, .587, .114)); }
uint mixbits(uint x){ x ^= x >> 16u; x *= 0x7feb352du; x ^= x >> 15u; x *= 0x846ca68bu; x ^= x >> 16u; return x; }
float hash(float i, int n){ return float(mixbits(uint(i) * 1597334677u ^ mixbits(uint(n) * 7919u + 3812015801u)) & 0xffffffu) / 16777215.; }
vec3 pic(vec2 p, float size){
  vec2 at = uCrop.xy + clamp(p / uDim, .001, .999) * uCrop.zw; vec3 c = textureLod(uPic, at, log2(max(size * uTexel, 1.))).rgb;
  if (uCrisp > 0.) c += (lum(c) - lum(textureLod(uPic, at, log2(max(70. * uTexel, 1.))).rgb)) * uCrisp; // words cannot follow the shapes, so eyes and mouths get more contrast
  c = pow(clamp((c - uLev.x) * uLev.y, 0., 1.), vec3(uLight));
  if (uPaper > .5) c = 1. - c; // on paper everything is worked out as a negative, and onto() turns it back
  vec2 d = (p - uFocus) / (uDim * vec2(.42, .46)); c *= 1. - uQuiet * smoothstep(.35, 1.7, length(d)); // the rest of the picture speaks more softly
  float who = uApart > 0. ? smoothstep(.2, .8, textureLod(uMask, at, 0.).r) : 1.; c *= mix(1. - uApart, 1., who);
  vec3 own = clamp(mix(vec3(lum(c)), c, 1.25), 0., 1.); float l = lum(c) * 1.05 + .02;
  return mix(uFar.a > .5 ? uFar.rgb * l : own, uInk.a > .5 ? uInk.rgb * l : own, who);
}
vec3 onto(vec3 c){ c = clamp(c, 0., 1.); return uPaper > .5 ? (1. - c) * uGround : 1. - (1. - c) * (1. - uGround); } // dark parts melt into the background's own colour
vec4 place(vec2 s){ s = uPin + (s - uPin) * uZoom; return vec4(s.x / uFrame.x * 2. - 1., 1. - s.y / uFrame.y * 2., 0., 1.); }
`;

const LETTERS = [`
layout(location = 0) in vec4 aHome;  // where this letter belongs: centre, size
layout(location = 1) in vec4 aGlyph; // its piece of the atlas: corner, size
layout(location = 2) in vec4 aWord;  // its word: centre, number, and which letter of the word this is
out vec2 vUV, vHome; out float vGlow, vAlpha, vAway;
void main(){
  vec2 quad = vec2(gl_VertexID & 1, gl_VertexID >> 1) - .5; float w = aWord.z; vUV = aGlyph.xy + (quad + .5) * aGlyph.zw; vHome = aHome.xy + quad * aHome.zw;
  float h = hash(w, 0), wait = distance(aWord.xy, uFocus) / length(uDim) * 2.7 + pow(h, .8) * 1.5 + min(aWord.w, 12.) * .007; // the part that matters gathers first; letters trail behind the head of their word

  // k: 0 is far away, 1 is home. A long glide that settles softly.
  float k = sat((uIntro - wait) / 1.9); k = 1. - pow(1. - k, 2.3);
  float go = sat((uOut - hash(w, 1) * .7 - min(aWord.w, 12.) * .006) / 1.05); k *= 1. - go * go; float away = 1. - k;

  // whole words travel together, in six streams that sweep round the subject; each stream carries one side of the picture
  vec2 there = uOrigin + aWord.xy, mid = uOrigin + uFocus, from = aWord.xy - uFocus; float small = min(uFrame.x, uFrame.y), near = pow(hash(w, 6), 11.);
  float side = uFrom > 0. ? 0. : floor((atan(from.y, from.x + .01) / TAU + .5 + (hash(w, 2) - .5) * .12) * 6.), a = uFrom > 0. ? (uFrom < 1.5 ? 3.1416 : uFrom < 2.5 ? 0. : uFrom < 3.5 ? -1.5708 : 1.5708) + (hash(w, 2) - .5) * .9 : (side + .5) / 6. * TAU + 1.1, r = hash(w, 3) - .5, r2 = hash(w, 4) - .5;
  vec2 dir = vec2(cos(a), sin(a)), mouth = uFrame * .5 + dir * (length(uFrame) * .5 + 160. + 420. * hash(w, 5)) + vec2(-dir.y, dir.x) * r * small * .34;
  float b = a - 1.25; vec2 turnAt = mid + vec2(cos(b), sin(b)) * small * (.62 + r2 * .34) + vec2(-sin(b), cos(b)) * r * 260.; turnAt = mix((mouth + there) * .5, turnAt, uSwirl);
  float idle = step(.972, h); if (idle > .5) mouth = vec2(hash(w, 8), hash(w, 9)) * uFrame; // a few words are already drifting on the page
  vec2 c = away * away * mouth + 2. * away * k * turnAt + k * k * there, run = 2. * away * (turnAt - mouth) + 2. * k * (there - turnAt);
  float size = 1. + smoothstep(0., .5, away) * (.45 + 4.6 * near + idle * 1.4), turn = atan(run.y, abs(run.x) + 1.) * .75 * smoothstep(0., .45, away);
  float glow = 1.0 * exp(-pow((k - .97) * 26., 2.)) * step(.001, away);
  vec2 o = (aHome.xy - aWord.xy + quad * aHome.zw) * size; float cs = cos(turn), sn = sin(turn); vec2 s = c + mat2(cs, sn, -sn, cs) * o;

  // once home they never sit quite still: a small drift, and a slow band of light
  float t = TAU * uTime / ${LOOP}.;
  s += vec2(sin(t * 2. + aHome.y * .012), cos(t + aHome.x * .010)) * .9 * uDrift * k / max(uZoom, 1.);
  glow += pow(.5 + .5 * sin(dot(aHome.xy, vec2(.0042, .0026)) - t), 14.) * .4 * uGlow * k;

  // the pointer parts them
  for (int i = 0; i < ${TRAIL}; i++) { vec2 d = c + (aHome.xy - aWord.xy) * size - uTrail[i].xy; float R = 105., f = uTrail[i].z * exp(-dot(d, d) / (R * R)); s += normalize(d + .001) * f * R * .6; glow += f * .35; }

  vGlow = glow; vAway = smoothstep(0., .3, away); float seen = smoothstep(0., .10, k);
  vAlpha = mix(seen, .34, idle * (1. - smoothstep(0., .25, k))) * mix(1., .38, smoothstep(.15, .6, near) * vAway) * uAll;
  gl_Position = place(s);
}`, `
uniform float uWeight; in vec2 vUV, vHome; in float vGlow, vAlpha, vAway; out vec4 o;
void main(){
  vec3 c = pic(vHome, uFine); float l = lum(c), d = mix(texture(uGlyphs, vUV).r, textureLod(uGlyphs, vUV, 1.).r, smoothstep(2., 6., uZoom)), aa = clamp(fwidth(d) * .7, mix(.02, .008, smoothstep(2., 6., uZoom)), .3);
  // the atlas holds the distance to the stroke's edge, so strokes swell where light falls and thin out in shadow
  float edge = mix(mix(.57, uSwell, smoothstep(.04, .72, l)), .53, vAway); edge = mix(edge, .5, smoothstep(3., 9., uZoom)) - uWeight; float a = smoothstep(edge - aa, edge + aa, d) * vAlpha;
  c /= mix(1., max(max(c.r, max(c.g, c.b)), .15), .30 + uCrisp * .35 + .2 * vAway);     // letters cover only part of the paper, so lift their colour
  c = c * (1.06 + vGlow) + vec3(1., .85, .6) * vGlow * .05;
  o = vec4(onto(c) * a, a);
}`];

// the photo itself, faint, fades in underneath once the letters have landed
const BACK = [`out vec2 vP; void main(){ vP = vec2(gl_VertexID & 1, gl_VertexID >> 1) * uDim; gl_Position = place(uOrigin + vP); }`, `
in vec2 vP; out vec4 o;
void main(){ float a = smoothstep(3.2, ${ARRIVED + .6}, uIntro) * (1. - smoothstep(0., .9, uOut)) * uAll; o = vec4(onto(pic(vP, 1.)) * uBack * a, a * uBack); }`];

// the closing message, uncovered from its first letter to its last
const MESSAGE = [`uniform vec4 uBox; out vec2 vP; void main(){ vP = vec2(gl_VertexID & 1, gl_VertexID >> 1); gl_Position = place(uBox.xy + vP * uBox.zw); }`, `
uniform sampler2D uText; uniform float uShow, uFade, uFlip; in vec2 vP; out vec4 o;
void main(){ float x = mix(vP.x, 1. - vP.x, uFlip), p = uShow * 1.3; o = texture(uText, vP) * (1. - smoothstep(p - .3, p, x)) * uFade; }`];

const hex = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16) / 255);
const random = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const surface = (w, h) => { const c = Object.assign(document.createElement('canvas'), { width: w, height: h }); return [c, c.getContext('2d', { willReadFrequently: true })]; };

// ---------------------------------------------------------------- someone's own words, in any script
// Each word is drawn once as a whole, so joined scripts stay joined, and then cut between its letters.
const split = s => window.Intl?.Segmenter ? [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(s)].map(p => p.segment) : [...s];
const isRtl = s => /[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFC]/.test(s), tidy = s => { s = s.normalize('NFC').replace(/\s+/g, ' ').trim(); return s.replace(/[\p{C}\p{Z}]/gu, '') ? s : ''; };
// `centre` is optional: other words for the part that matters most, such as a name on the face
function makeWords(text, font, centre = '') {
  text = tidy(text); centre = tidy(centre); if (!text) return null;
  const EM = 64, WIDE = 2048, PAD = SPREAD + 2, tokens = [];
  for (const [part, inner] of [[text, false], [centre, true]]) if (part) for (const word of part.split(' ')) { const g = split(word); for (let i = 0; i < g.length; i += 16) tokens.push({ g: g.slice(i, i + 16), end: i + 16 >= g.length, inner }); }
  const [, m] = surface(1, 1); m.font = `700 ${EM}px ${font}`; const box = m.measureText(text + centre), up = Math.max(EM * .5, box.actualBoundingBoxAscent), down = Math.max(0, box.actualBoundingBoxDescent), tall = Math.ceil(up + down + PAD * 2);
  let x = 0, row = 0;
  for (const t of tokens) {
    t.s = t.g.join(''); t.rtl = isRtl(t.s); m.direction = t.rtl ? 'rtl' : 'ltr'; const w = Math.max(1, m.measureText(t.s).width), cuts = t.g.map((_, i) => m.measureText(t.g.slice(0, i + 1).join('')).width / w); cuts[cuts.length - 1] = 1;
    t.w = Math.min(w, WIDE - PAD * 2); t.cuts = [0, ...cuts.map((c, i) => Math.max(c, i ? cuts[i - 1] : 0))];
    if (x + t.w + PAD * 2 > WIDE) { x = 0; row++; } t.x = x + PAD; t.y = row * tall; x += Math.ceil(t.w) + PAD * 2;
  }
  const [canvas, c] = surface(WIDE, (row + 1) * tall); c.font = m.font; c.fillStyle = '#fff'; c.textAlign = 'left';
  for (const t of tokens) { c.direction = t.rtl ? 'rtl' : 'ltr'; c.textAlign = 'left'; c.fillText(t.s, t.x, t.y + PAD + up, t.w); }
  return { image: canvas, tall, body: up + down, gap: EM * .3, parts: [[text, false], [centre, true]].filter(p => p[0]).map(([s, inner]) => ({ rtl: isRtl(s), tokens: tokens.filter(t => t.inner === inner).map(t => ({ x: t.x, y: t.y, w: t.w, cuts: t.cuts, rtl: t.rtl, end: t.end })) })) };
}

// ---------------------------------------------------------------- the closing message, set in a few even lines
// Sizes are for a frame whose short side is 1080. `aspect` is the shape asked for.
function makeMessage(text, look, aspect, scale = 2) {
  text = tidy(text); if (!text) return null;
  const font = LETTERING[look.mfont < 0 ? look.lettering : look.mfont].font, paper = isPaper(look.ground), color = look.mcolor || look.color || (paper ? '#16181c' : '#f3f3ef'), place = look.mplace;
  const rtl = isRtl(text), widest = 1080 * Math.max(1, aspect) * .88, [, m] = surface(1, 1); m.direction = rtl ? 'rtl' : 'ltr'; let size, lines;
  const wrap = max => {
    const out = ['']; const add = (s, gap) => { const last = out[out.length - 1], next = last ? last + gap + s : s; if (!last || m.measureText(next).width <= max) out[out.length - 1] = next; else out.push(s); };
    for (const w of text.split(' ')) if (m.measureText(w).width <= max) add(w, ' '); else split(w).forEach((g, i) => add(g, i ? '' : ' ')); return out;
  };
  for (size of [58, 50, 42, 34, 26].map(v => v * look.msize)) { m.font = `600 ${size}px ${font}`; lines = wrap(widest); if (lines.length <= 3) break; }
  let lo = 0, hi = widest; for (let i = 0; i < 9; i++) { const mid = (lo + hi) / 2; if (wrap(mid).length > lines.length) lo = mid; else hi = mid; } lines = wrap(hi); // even out the lines
  const step = size * 1.32, w = Math.ceil(Math.max(...lines.map(l => m.measureText(l).width)) + size), h = Math.ceil(step * lines.length + size * .3), [canvas, c] = surface(Math.round(w * scale), Math.round(h * scale));
  c.scale(scale, scale); c.font = m.font; c.fillStyle = color; c.textAlign = 'center'; c.textBaseline = 'middle'; c.direction = m.direction; if (place) { c.shadowColor = look.ground; c.shadowBlur = size * .42 * scale; }
  for (let n = place ? 7 : 1; n--;) lines.forEach((l, i) => c.fillText(l, w / 2, step * (i + .5) + size * .18)); // over the picture it gets a soft edge, so it can be read
  return { image: canvas, w, h, block: place ? 0 : h + 74, rtl, place };
}
// Where the picture and the message go. A chosen shape keeps its size and the picture gives up room; with `own`, room is added below instead.
function compose(aspect, own, message, pad = 0) {
  const W = 1080 * Math.max(1, aspect), H = W / aspect, s = message ? message.block : 0, frame = own ? H + s : H, pic = frame - s;
  return { aspect: W / frame, picture: W / pic, share: pic / frame, pad, message: message ? [(W - message.w) / 2 / W, (message.place === 1 ? pic * (1 - pad / 2) - message.h - 40 : message.place ? (pic - message.h) / 2 : pic + (s - message.h) / 2) / frame, message.w / W, message.h / frame] : null };
}
const fit = (f, x, y, w, h) => ({ box: [x + w * f.pad / 2, y + h * f.share * f.pad / 2, w * (1 - f.pad), h * f.share * (1 - f.pad)], note: f.message && [x + f.message[0] * w, y + f.message[1] * h, f.message[2] * w, f.message[3] * h] });

// ---------------------------------------------------------------- without words: the keyboard's own characters, chosen by shape
const CHARS = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)); let alphabet = null;
function sheet() {
  if (alphabet) return alphabet;
  const cw = 48, ch = 80, [c, x] = surface(cw * 16, ch * 6);
  x.fillStyle = '#fff'; x.textAlign = 'center'; x.font = 'bold 76px Consolas, Menlo, "DejaVu Sans Mono", "Roboto Mono", "Courier New", monospace';
  const wide = Math.min(1.12, 47 / x.measureText('M').width);
  CHARS.forEach((s, i) => { x.save(); x.beginPath(); x.rect(i % 16 * cw, Math.floor(i / 16) * ch, cw, ch); x.clip(); x.translate((i % 16 + .5) * cw, Math.floor(i / 16) * ch + 61); x.scale(wide, 1); x.fillText(s, 0, 0); x.restore(); });
  const d = x.getImageData(0, 0, c.width, c.height).data;
  const shapes = CHARS.map((_, i) => { // how much ink each letter has in a grid of 3 by 4
    const v = new Float32Array(12);
    for (let b = 0; b < 12; b++) { let sum = 0; for (let yy = 0; yy < 20; yy++) for (let xx = 0; xx < 16; xx++) sum += d[((Math.floor(i / 16) * ch + Math.floor(b / 3) * 20 + yy) * c.width + i % 16 * cw + b % 3 * 16 + xx) * 4 + 3]; v[b] = sum / 81600; }
    return { v, mean: v.reduce((a, b) => a + b) / 12 };
  });
  const top = Math.max(...shapes.map(s => s.mean));
  [...shapes].sort((a, b) => a.mean - b.mean).forEach((s, i) => { s.weight = s.mean / top * .55 + i / (shapes.length - 1) * .45; });
  return alphabet = { image: c, shapes };
}

// turns drawn letters into distances from the nearest stroke edge (exact, two passes; half-covered pixels place the edge between pixels, so it stays smooth close up)
function distances(image) {
  const w = image.naturalWidth || image.width, h = image.naturalHeight || image.height, [, x] = surface(w, h); x.drawImage(image, 0, 0);
  const src = x.getImageData(0, 0, w, h).data, n = Math.max(w, h), f = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1), INF = 1e12;
  const line = (g, at, step, len) => {
    let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF; for (let q = 0; q < len; q++) f[q] = g[at + q * step];
    for (let q = 1; q < len; q++) { let s; do { const r = v[k]; s = (f[q] - f[r] + q * q - r * r) / (q - r) / 2; } while (s <= z[k] && --k > -1); k++; v[k] = q; z[k] = s; z[k + 1] = INF; }
    for (let q = 0, i = 0; q < len; q++) { while (z[i + 1] < q) i++; const r = v[i]; g[at + q * step] = f[r] + (q - r) * (q - r); }
  };
  const far = inside => { const g = new Float64Array(w * h); for (let i = 0; i < g.length; i++) { const a = src[i * 4 + 3] / 255, v = inside ? .5 - a : a - .5; g[i] = v <= -.5 ? 0 : v >= .5 ? INF : Math.max(0, v) ** 2; } for (let i = 0; i < w; i++) line(g, i, w, h); for (let j = 0; j < h; j++) line(g, j * w, 1, w); return g; };
  const toInk = far(true), toPaper = far(false), out = new Uint8Array(w * h);
  for (let i = 0; i < out.length; i++) out[i] = Math.max(0, Math.min(255, 127.5 + (Math.sqrt(toPaper[i]) - Math.sqrt(toInk[i])) / SPREAD * 127.5));
  return { data: out, w, h };
}

// ---------------------------------------------------------------- one drawing surface
function create(canvas) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' });
  if (!gl) return null;
  const tex = (min, mag) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, min], [gl.TEXTURE_MAG_FILTER, mag], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; };
  const program = ([vs, fs]) => {
    const p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const s = gl.createShader(type); gl.shaderSource(s, GLSL + src); gl.compileShader(s); gl.attachShader(p, s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s)); }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p));
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0;
    for (let i = 0; i < n; i++) { const name = gl.getActiveUniform(p, i).name; u[name.replace('[0]', '')] = gl.getUniformLocation(p, name); }
    return { p, u };
  };
  const letters = program(LETTERS), back = program(BACK), closing = program(MESSAGE), textTex = tex(gl.LINEAR_MIPMAP_LINEAR, gl.LINEAR), photoTex = tex(gl.LINEAR_MIPMAP_LINEAR, gl.LINEAR), maskTex = tex(gl.LINEAR, gl.LINEAR), glyphTex = tex(gl.LINEAR_MIPMAP_LINEAR, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, 3);
  const none = gl.createVertexArray(), vao = gl.createVertexArray(), buffer = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 48, i * 16); gl.vertexAttribDivisor(i, 1); }
  let photo = null, small = null, levels = [0, 1], photoId = 0, words = null, wordsId = 0, message = null, atlas = null, key = '', count = 0, mask = null, shown = null, hero = null;

  function setAtlas(image) {
    const f = distances(image); atlas = { w: f.w, h: f.h }; gl.bindTexture(gl.TEXTURE_2D, glyphTex); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, f.w, f.h, 0, gl.RED, gl.UNSIGNED_BYTE, f.data); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.generateMipmap(gl.TEXTURE_2D);
  }
  function setWords(w) { if (w === words && atlas) return; words = w; wordsId++; setAtlas(w ? w.image : sheet().image); } // from makeWords, or null for keyboard characters

  function setMessage(m) { // from makeMessage, or null
    if (m === message) return; message = m; if (!m) return;
    gl.bindTexture(gl.TEXTURE_2D, textTex); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, m.image); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.generateMipmap(gl.TEXTURE_2D);
  }
  function setPhoto(source, known) { // a canvas or image, already the right way up; `known` keeps levels measured earlier
    photo = { w: source.naturalWidth || source.width, h: source.naturalHeight || source.height }; photoId++;
    gl.bindTexture(gl.TEXTURE_2D, photoTex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source); gl.generateMipmap(gl.TEXTURE_2D);
    const k = Math.min(1, 1280 / Math.max(photo.w, photo.h)), [c, x] = surface(Math.max(1, Math.round(photo.w * k)), Math.max(1, Math.round(photo.h * k))); small = c; x.imageSmoothingQuality = 'high'; x.drawImage(source, 0, 0, c.width, c.height);
    // stretch dull photos so the darkest and brightest parts use the whole range
    const d = x.getImageData(0, 0, c.width, c.height).data, bins = new Uint32Array(256); let total = 0;
    for (let i = 0; i < d.length; i += 28) { bins[Math.round(d[i] * .299 + d[i + 1] * .587 + d[i + 2] * .114)]++; total++; }
    const at = share => { let sum = 0; for (let i = 0; i < 256; i++) { sum += bins[i]; if (sum >= total * share) return i / 255; } return 1; };
    const lo = Math.min(.3, at(.01)), hi = Math.max(at(.99), lo + .4); levels = known || [lo, 1 / (hi - lo)];
  }

  function setMask(image) { // a picture that is white where the person is, or null
    if (!image) { mask = null; return; } const [c, x] = surface(256, 256); x.drawImage(image, 0, 0, 256, 256); const d = x.getImageData(0, 0, 256, 256).data; mask = new Uint8Array(65536); for (let i = 0; i < 65536; i++) mask[i] = d[i * 4];
    gl.bindTexture(gl.TEXTURE_2D, maskTex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); photoId++;
  }

  // where every letter belongs, twelve numbers each: home and size, piece of the atlas, word
  function lay(crop, dim, look, focus, face) {
    const apart = !!(mask && look.apart), person = (x, y) => mask[Math.min(255, Math.max(0, Math.floor((crop[1] + y / dim[1] * crop[3]) * 256))) * 256 + Math.min(255, Math.max(0, Math.floor((crop[0] + x / dim[0] * crop[2]) * 256)))] / 255;
    const k = [photoId, wordsId, crop.join(), dim.join(), look.columns, look.light, look.behind, isPaper(look.ground), apart, ...focus, words?.parts[1] ? face : 0].join('|'); if (k === key) return; key = k;
    const out = [], paper = isPaper(look.ground), lev = n => { const v = Math.pow(Math.min(1, Math.max(0, (n / 255 - levels[0]) * levels[1])), look.light); return paper ? 1 - v : v; }, grey = (a, n) => a[n] * .299 + a[n + 1] * .587 + a[n + 2] * .114, wide = 1080 / look.columns;
    const patch = (W, H) => { const [, x] = surface(W, H); x.imageSmoothingQuality = 'high'; x.drawImage(small, crop[0] * small.width, crop[1] * small.height, crop[2] * small.width, crop[3] * small.height, 0, 0, W, H); return x; };
    let best = -1e9; hero = null; const offer = (word, worth, fx, fy) => { worth -= Math.hypot(word.x - fx, word.y - fy) / 420; if (worth > best) { best = worth; hero = word; } }; // the word the camera starts on: bright, near the part that matters most
    const before = (x, y) => person(x, y) > .5, behind = (x, y, w, h) => person(x, y) < .4 && [[-1, 0], [1, 0], [0, -1], [0, 1]].reduce((n, [i, j]) => n + person(x + i * w * .5, y + j * h * .4), 0) < 1.2;
    if (words) {
      const { rtl, tokens } = words.parts[0], inner = words.parts[1], D = dim[0], W = 160, H = Math.max(1, Math.round(W * dim[1] / D)), d = patch(W, H).getImageData(0, 0, W, H).data; let id = 0;
      const light = (x, y) => lev(grey(d, (Math.min(H - 1, Math.floor(y / dim[1] * H)) * W + Math.min(W - 1, Math.floor(x / D * W))) * 4));
      const fx = (focus[0] - crop[0]) / crop[2] * D, fy = (focus[1] - crop[1]) / crop[3] * dim[1], fr = face / crop[2] * D, own = inner && (inner.rtl === rtl ? inner.tokens : [...inner.tokens].reverse());
      const lines = (high, keep, main) => { // covers the picture with lines of text of one height; `keep` decides which letters stay
        const rows = Math.max(1, Math.round(dim[1] / high)), pitch = dim[1] / rows, s = pitch * .98 / words.body, rnd = random(main ? 11 : 5), long = tokens.reduce((n, t) => n + t.w + (t.end ? words.gap : 0), 0) * s;
        // Text runs from `from` in its reading direction. With `whole`, it stops before a word that would pass `to`. Returns where it stopped.
        const fill = (list, y, from, to, whole) => {
          for (let x = from, n = 0; ; n++) {
            const t = list[n % list.length], w = t.w * s; if (x >= to || whole && x + w > to && !(n === 0 && w < (to - from) * 1.35)) return x;
            const left = rtl ? D - x - w : x, mid = left + w / 2; id++; x += w + (t.end ? words.gap * s : 0); if (left > D || left + w < 0) continue;
            if (main && left >= 0 && left + w <= D && keep(mid, y, w, pitch)) offer({ x: mid, y, w, h: pitch }, light(mid, y) + (list === own ? .8 : 0) + Math.min(8, t.cuts.length - 1) * .06, fx, fy);
            for (let i = 1; i < t.cuts.length; i++) {
              const a = t.rtl ? 1 - t.cuts[i] : t.cuts[i - 1], b = t.rtl ? 1 - t.cuts[i - 1] : t.cuts[i], cx = left + (a + b) / 2 * w; if (b - a < 1e-4 || cx < 0 || cx > D || light(cx, y) < .012 || !keep(cx, y, (b - a) * w, pitch)) continue;
              out.push(cx, y, (b - a) * w, words.tall * s, (t.x + a * t.w) / atlas.w, t.y / atlas.h, (b - a) * t.w / atlas.w, words.tall / atlas.h, mid, y, id, i - 1);
            }
          }
        };
        for (let r = 0; r < rows; r++) { // every line starts somewhere else in the text, so no columns form
          const y = (r + .5) * pitch, v = (y - fy) / (fr * 1.3); let x = -rnd() * long;
          if (main && inner && Math.abs(v) < 1) { const half = fr * Math.sqrt(1 - v * v), c = rtl ? D - fx : fx; if (c + half > 0) { x = fill(tokens, y, x, c - half, true); x = fill(own, y, x, c + half, true); } }
          fill(tokens, y, x, D, false);
        }
      };
      if (apart) lines(wide / .60 * look.behind, behind, false); lines(wide / .60, apart ? before : () => true, true);
    } else {
      const cells = (size, keep, main) => {
        const cols = Math.max(1, Math.round(dim[0] / size)), rows = Math.max(1, Math.round(dim[1] / (size / .62))), W = cols * 3, H = rows * 4, x = patch(W, H), d = x.getImageData(0, 0, W, H).data, cw = dim[0] / cols, ch = dim[1] / rows;
        const [mid, m2] = surface(Math.max(2, Math.round(cols / 9)), Math.max(2, Math.round(rows / 6))); m2.imageSmoothingQuality = 'high'; m2.drawImage(x.canvas, 0, 0, mid.width, mid.height); x.drawImage(mid, 0, 0, W, H);
        const around = x.getImageData(0, 0, W, H).data, { shapes } = sheet(), v = new Float32Array(12); // each patch is compared with its surroundings, so faces keep their features
        for (let r = 0; r < rows; r++) for (let q = 0; q < cols; q++) {
          const cx = (q + .5) * cw, cy = (r + .5) * ch; if (!keep(cx, cy, cw, ch)) continue; let mean = 0, best = 0, least = 1e9, seed = (q * 73856093 ^ r * 19349663) >>> 0;
          for (let i = 0; i < 12; i++) { const n = ((r * 4 + Math.floor(i / 3)) * W + q * 3 + i % 3) * 4, l = lev(grey(d, n)); v[i] = Math.min(1, Math.max(0, l + (l - lev(grey(around, n))) * .6)); mean += v[i] / 12; }
          if (mean < .03) continue;
          for (let g = 0; g < shapes.length; g++) {
            const s = shapes[g], w = s.weight - mean; let m = w * w * 9; if (m > least) continue;
            for (let i = 0; i < 12; i++) { const f = (s.v[i] - s.mean) * .6 - (v[i] - mean) * 1.5; m += f * f; }
            seed = Math.imul(seed, 1664525) + 1013904223 >>> 0; m += seed / 4294967296 * .09; if (m < least) { least = m; best = g; }
          }
          if (!best) continue; const n = q + r * 3, five = Math.floor(n / 5) * 5; // they travel in short runs of five
          if (main && q > 1 && q < cols - 2) offer({ x: cx, y: cy, w: cw * 5, h: ch }, mean, (focus[0] - crop[0]) / crop[2] * dim[0], (focus[1] - crop[1]) / crop[3] * dim[1]);
          out.push(cx, cy, cw, ch, (best % 16 + .02) / 16, (Math.floor(best / 16) + .06) / 6, .96 / 16, .87 / 6, (five - r * 3 + 2.5) * cw, cy, r * 400 + five / 5 + (main ? 0 : 200000), n - five);
        }
      };
      if (apart) cells(wide * look.behind, behind, false); cells(wide, apart ? before : () => true, true);
    }
    count = out.length / 12; gl.bindBuffer(gl.ARRAY_BUFFER, buffer); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(out), gl.STATIC_DRAW);
  }

  // look: a design from `clean`   crop: [x, y, w, h] in 0..1 of the photo   box: where the picture sits on the canvas, in pixels
  // focus: the part of the photo that matters most, in 0..1; face: how far it reaches, as a share of the photo's width   intro: seconds since the words set off   out: seconds since they began to leave
  // trail: [x, y, strength] in canvas pixels   note: where the message goes, in pixels; show: how much is uncovered; fade: its strength
  // close: 1 with the camera on a single word, 0 on the whole picture; all: strength of the letters
  function render({ look, crop = [0, 0, 1, 1], focus = [.5, .45], face = .2, box, intro = 99, out = 0, time = 0, trail = [], note = null, show = 1, fade = 1, close = 0, all = 1 }) {
    if (!photo || gl.isContextLost()) return; if (!atlas) setWords(null);
    const W = canvas.width, H = canvas.height, [bx, by, bw, bh] = box || [0, 0, W, H], k = 1080 / Math.min(bw, bh), dim = [bw, bh].map(v => Math.round(v * k)); lay(crop, dim, look, focus, face);
    const far = hero ? Math.max(1, Math.min(.74 * W * k / hero.w, .36 * H * k / hero.h)) : 1, zoom = Math.exp(Math.log(far) * close), pin = far > 1 ? [bx * k + hero.x, by * k + hero.y].map((v, i) => (far * v - (i ? H : W) * k / 2) / (far - 1)) : [0, 0];
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, maskTex); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, glyphTex); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, photoTex);
    const paper = isPaper(look.ground), ink = c => c ? [...hex(c).map(v => paper ? 1 - v : v), 1] : [1, 1, 1, 0], dots = new Float32Array(TRAIL * 3); trail.slice(0, TRAIL).forEach((t, i) => dots.set([t[0] * k, t[1] * k, t[2] / zoom ** 2], i * 3));
    gl.viewport(0, 0, W, H); gl.clearColor(...hex(look.ground), 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    for (const { p, u } of [back, letters]) {
      gl.useProgram(p); gl.uniform1i(u.uPic, 0); gl.uniform1i(u.uGlyphs, 1); gl.uniform1i(u.uMask, 2); gl.uniform1f(u.uApart, mask ? look.apart : 0); gl.uniform1f(u.uAll, all); gl.uniform1f(u.uZoom, zoom); gl.uniform2f(u.uPin, ...pin);
      gl.uniform4f(u.uCrop, ...crop); gl.uniform2f(u.uDim, ...dim); gl.uniform2f(u.uFrame, W * k, H * k); gl.uniform2f(u.uOrigin, bx * k, by * k); gl.uniform2f(u.uLev, ...levels);
      gl.uniform2f(u.uFocus, ...[0, 1].map(i => Math.min(.95, Math.max(.05, (focus[i] - crop[i]) / crop[i + 2])) * dim[i])); gl.uniform1f(u.uQuiet, look.quiet); gl.uniform1f(u.uSwell, words ? .44 : .36); gl.uniform1f(u.uWeight, (look.weight - .5) * .22 + (words && look.lettering === 3 ? .035 : 0)); /* the classic lettering has very thin lines */ gl.uniform1f(u.uCrisp, words ? .55 : 0); gl.uniform1f(u.uFine, 1080 / look.columns * .5);
      gl.uniform1f(u.uLight, look.light); gl.uniform1f(u.uTexel, crop[2] * photo.w / dim[0]); gl.uniform1f(u.uTime, time); gl.uniform1f(u.uIntro, intro); gl.uniform1f(u.uOut, out); gl.uniform1f(u.uBack, Math.min(1, look.back * (words ? 1.4 : 1)) / Math.sqrt(zoom));
      gl.uniform4f(u.uInk, ...ink(look.color)); gl.uniform4f(u.uFar, ...ink(look.far || look.color)); gl.uniform3f(u.uGround, ...hex(look.ground).map((v, i) => paper ? v : Math.max(0, v - hex(GROUND)[i]))); /* the usual background adds nothing, so blacks stay deep */ gl.uniform1f(u.uPaper, paper ? 1 : 0); gl.uniform1f(u.uGlow, look.glow); gl.uniform1f(u.uDrift, look.drift); gl.uniform1f(u.uSwirl, look.swirl); gl.uniform1f(u.uFrom, look.from); gl.uniform3fv(u.uTrail, dots);
      if (p === back.p) { if (look.back > 0) { gl.bindVertexArray(none); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); } } else { gl.bindVertexArray(vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count); }
    }
    if (message && note && show > 0 && fade > 0) {
      const { p, u } = closing; gl.useProgram(p); gl.bindTexture(gl.TEXTURE_2D, textTex); gl.uniform1i(u.uText, 0); gl.uniform2f(u.uFrame, W, H); gl.uniform1f(u.uZoom, 1); gl.uniform2f(u.uPin, 0, 0); gl.uniform4f(u.uBox, ...note);
      gl.uniform1f(u.uShow, show); gl.uniform1f(u.uFade, fade); gl.uniform1f(u.uFlip, message.rtl ? 1 : 0); gl.bindVertexArray(none); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
  }
  // one photo of a set: { source, levels, mask, crop, focus, face }
  function show(item, options) {
    if (shown?.source !== item.source) { setPhoto(item.source, item.levels); item.levels ||= levels; setMask(item.mask); } else if (shown.mask !== item.mask) { setMask(item.mask); photoId++; }
    shown = { source: item.source, mask: item.mask }; render({ ...options, crop: item.crop, focus: item.focus, face: item.face });
  }
  return { canvas, gl, setWords, setMessage, show, limit: gl.getParameter(gl.MAX_TEXTURE_SIZE), };
}

// A guess at the part of a photo that matters most: skin first, then detail, with a lean towards the middle. A click can correct it.
function findFocus(source) {
  const w = 72, h = Math.max(8, Math.round(w * source.height / source.width)), [, x] = surface(w, h); x.imageSmoothingQuality = 'high'; x.drawImage(source, 0, 0, w, h);
  const d = x.getImageData(0, 0, w, h).data, skin = new Float32Array(w * h), busy = new Float32Array(w * h), lum = i => d[i * 4] * .299 + d[i * 4 + 1] * .587 + d[i * 4 + 2] * .114; let much = 0;
  for (let y = 1; y < h - 1; y++) for (let q = 1; q < w - 1; q++) {
    const i = y * w + q, R = d[i * 4], G = d[i * 4 + 1], B = d[i * 4 + 2], cb = 128 - .169 * R - .331 * G + .5 * B, cr = 128 + .5 * R - .419 * G - .081 * B;
    if (cb > 90 && cb < 126 && cr > 134 && cr < 168 && R > 45) { skin[i] = 1; much++; } busy[i] = Math.min(1, (Math.abs(lum(i + 1) - lum(i - 1)) + Math.abs(lum(i + w) - lum(i - w))) / 110);
  }
  const people = much > w * h * .015 && much < w * h * .6, r = Math.round(w * .09), best = [.5, .45, -1]; // the best round patch, not an average, so two things do not pull it into the gap between them
  for (let y = 2; y < h - 2; y += 2) for (let q = 2; q < w - 2; q += 2) {
    let s = 0, n = 0; for (let j = -r; j <= r; j += 2) for (let i = -r; i <= r; i += 2) { const a = q + i, b = y + j; if (i * i + j * j > r * r || a < 0 || b < 0 || a >= w || b >= h) continue; const m = b * w + a; s += people ? skin[m] * (.6 + busy[m]) : busy[m]; n++; }
    const u = q / w, v = y / h, lean = Math.exp(-((u - .5) ** 2) * 3.2 - ((v - .4) ** 2) * 2.6); s = s / Math.max(n, 20) * lean; if (s > best[2]) best.splice(0, 3, u, v, s);
  }
  let reach = .16; // walk outwards from there until the skin ends
  if (people) for (let q = 3; q <= w * .3; q++) { let n = 0; for (let i = 0; i < 24; i++) { const a = Math.round(best[0] * w + Math.cos(i / 12 * Math.PI) * q), b = Math.round(best[1] * h + Math.sin(i / 12 * Math.PI) * q * 1.3); if (a >= 0 && b >= 0 && a < w && b < h) n += skin[b * w + a]; } reach = q / w; if (n < 9) break; }
  return [best[0], best[1], Math.min(.3, Math.max(.07, reach * 1.1))];
}

// the message appears once the last letter has landed
const reveal = intro => Math.min(1, Math.max(0, (intro - ARRIVED - .2) / 1.4));
const smooth = v => { v = Math.min(1, Math.max(0, v)); return v * v * (3 - 2 * v); };
// What happens when, for a set of `count` photos. Every answer says which photo (`i`) and how to draw it.
// `least`: the video lasts at least this long, so a voice message is not cut off.
function plan(count, look, least = 0) {
  const { start, speed } = look, arrive = ARRIVED / speed, leave = LEAVE / speed, STEP = arrive + 1.4 + leave; // one photo of a set: it arrives, stays a moment and leaves
  const live = s => { // seconds since the start; the last photo stays
    const i = Math.min(count - 1, Math.max(0, Math.floor(s / STEP))), t = s - i * STEP, last = i === count - 1;
    return { i, intro: start ? 99 : t * speed, out: last ? 0 : Math.max(0, t - STEP + leave) * speed, close: start ? 1 - smooth((t * speed - 1.1) / 4.3) : 0, all: start ? smooth(t / .6) : 1, show: last ? reveal(t - arrive + ARRIVED) : 0, fade: 1 };
  };
  // The video opens on the finished picture, so its preview image shows something, then builds it again. It ends where it began, so it loops.
  const head = OPEN + leave, total = Math.max(least, head + (count - 1) * STEP + arrive + look.hold), dive = start && count === 1, film = t => {
    const time = t / total * LOOP * Math.max(1, Math.round(total / LOOP));
    if (t < head) return { i: count - 1, intro: 99, out: dive ? 0 : Math.max(0, t - OPEN) * speed, close: dive ? smooth((t - OPEN) / leave) : 0, all: 1, show: 1, fade: 1 - Math.min(1, Math.max(0, (t - OPEN) / .5)), time };
    const m = live(t - head); return { ...m, all: dive ? 1 : m.all, time };
  };
  return { live, film, total, step: STEP, done: (count - 1) * STEP + arrive, waiting: { i: 0, intro: 0, show: 0 } };
}
return { INKS, LETTERING, FIELDS, START, clean, isPaper, LOOP, ARRIVED, TRAIL, GROUND, create, plan, reveal, makeWords, makeMessage, compose, fit, findFocus };
};
