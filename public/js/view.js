// Opens a shared link. Everything is in the part of the address after "#", which browsers never send to a server.
(async () => {
const sheet = new CSSStyleSheet(); sheet.replaceSync(Page.style + '\n#made{position:fixed;left:max(14px,env(safe-area-inset-left));bottom:max(14px,env(safe-area-inset-bottom));min-height:44px;display:grid;place-items:center;padding:0 16px;border-radius:4px;background:#25282ee6;text-decoration:none}#lost{margin:0;position:fixed;inset:0;display:grid;place-content:center;justify-items:center;gap:18px;padding:24px;text-align:center;cursor:auto}'); document.adoptedStyleSheets = [sheet];
const bytes = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const num = (v, lo, hi, otherwise) => Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : otherwise, text = (v, n) => typeof v === 'string' ? v.slice(0, n) : '';
addEventListener('hashchange', () => location.reload());
try {
  const [a, b] = location.hash.slice(1).split('.'), d = JSON.parse(new TextDecoder().decode(bytes(a))), image = bytes(b), type = image[0] === 0xff ? 'image/jpeg' : 'image/webp';
  if (d.v !== 1 || d.z !== image.length) throw new Error('Incomplete or unknown link'); // some apps cut long links short
  const E = makeEngine(), list = Array.isArray(d.l) ? d.l : [], S0 = E.START, look = { columns: num(list[0], 60, 240, S0.columns), ink: Math.round(num(list[1], 0, E.INKS.length - 1, 0)), back: num(list[2], 0, 1, S0.back), light: num(list[3], .3, 2.5, S0.light), quiet: num(list[4], 0, 1, S0.quiet) };
  const font = E.LETTERING[Math.round(num(d.t, 0, E.LETTERING.length - 1, 0))], aspect = num(d.a, .4, 2.5, 1), opening = text(d.o, 80), title = text(d.n, 80) || 'A picture for you', all = [d.w, d.c, d.m].join(' ');
  await Promise.all([600, 700].map(w => document.fonts.load(`${w} 64px ${font.font}`, all).catch(() => {})));
  const message = E.makeMessage(text(d.m, 120), font.font, aspect, E.INKS[look.ink].color || '#f3f3ef'), words = E.makeWords(text(d.w, 160), font.font, text(d.c, 60)), pair = (v, x) => Array.isArray(v) ? [num(v[0], 0, 1, x[0]), num(v[1], 0, 6, x[1])] : x;
  const photo = URL.createObjectURL(new Blob([image], { type })); document.title = title;
  document.body.innerHTML = Page.markup({ title, message: text(d.m, 120), opening, photo }) + '<a id="made" href="./">Make your own</a>';
  await document.getElementById('photo').decode();
  Page.play(E, { look, levels: pair(d.e, [0, 1]), focus: pair(d.f, [.5, .45]), face: num(d.r, .02, 2, .2), frame: E.compose(aspect, !!d.s, message), message, words, start: 0 });
} catch (e) { console.warn(e); document.body.innerHTML = '<div id="lost"><p>This link is incomplete. Ask for it to be sent again.</p><a id="made" href="./">Make your own</a></div>'; }
})();
