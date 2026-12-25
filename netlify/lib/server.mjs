// The small server part: short links and words from friends. Everything else in the app works without it.
// `handle` answers one web request. `store` is any place that keeps text under a name: Netlify Blobs online, a folder on your own computer.
//   store: { get(name), set(name, text), delete(name), list(beginning) }
const MB = 1e6, DAY = 864e5, LINES = 60;
const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' } });
const no = (status, error) => json({ error }, status);
const code = n => Buffer.from(crypto.getRandomValues(new Uint8Array(n))).toString('base64url');
const hash = async s => Buffer.from(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(s)))).toString('hex');
const text = (v, n) => typeof v === 'string' ? v.normalize('NFC').replace(/[\p{Cc}\p{Zl}\p{Zp}]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, n) : '';
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const dayOf = t => new Date(t).toISOString().slice(0, 10);

// Only real pictures and sounds are kept, recognised by how the file begins, never by what the sender calls them.
function kind(b64, most) {
  if (typeof b64 !== 'string' || b64.length > most * 1.34 || !/^[A-Za-z0-9+/]+={0,2}$/.test(b64)) return null;
  const b = Buffer.from(b64.slice(0, 24), 'base64'), at = (i, s) => b.toString('latin1', i, i + s.length) === s;
  if (b[0] === 0xff && b[1] === 0xd8) return 'image/jpeg'; if (at(0, 'RIFF') && at(8, 'WEBP')) return 'image/webp'; if (at(1, 'PNG')) return 'image/png';
  if (at(4, 'ftyp')) return 'audio/mp4'; if (b.readUInt32BE(0) === 0x1a45dfa3) return 'audio/webm'; if (at(0, 'OggS')) return 'audio/ogg'; return null;
}
const isImage = (v, most) => /^image/.test(kind(v, most) || '');

async function body(request) { // at most 5.5 MB, counted while reading
  const parts = []; let size = 0; if (!request.body) return null;
  for await (const p of request.body) { size += p.length; if (size > 5.5 * MB) return 'large'; parts.push(p); }
  try { const d = JSON.parse(Buffer.concat(parts).toString('utf8')); return d && typeof d === 'object' && !Array.isArray(d) ? d : null; } catch { return null; }
}
async function read(store, name, now) { const t = await store.get(name); if (!t) return null; const d = JSON.parse(t); return d.expires > now ? d : null; }
const allowed = async (request, doc) => !!doc && await hash(request.headers.get('x-key') || '') === doc.key;
async function remove(store, type, id, expires) { // a gift or a group, with everything that belongs to it
  for (const name of [...await store.list(`line/${id}/`), `${type}/${id}`, `preview/${id}`, `report/${id}`]) await store.delete(name);
  if (expires) await store.delete(`expire/${dayOf(expires)}/${type}/${id}`);
}

export async function handle(request, store, now = Date.now()) {
  try {
    const url = new URL(request.url), [area, what, id, more, line] = url.pathname.split('/').filter(Boolean), method = request.method;
    if (area === 'g' && method === 'GET') { const gift = await read(store, `gift/${good(what)}`, now); return page(gift && !await store.get(`report/${what}`) ? gift : null, what, url.origin); }
    if (area !== 'api') return no(404, 'Not found');
    if (what === 'status') return json({ ok: 1 });
    if (id && !good(id)) return no(404, 'Not found');

    if (what === 'gifts' && !id && method === 'POST') {
      const d = await body(request); if (d === 'large') return no(413, 'This picture is too large for a short link.'); if (!d) return no(400, 'Nothing arrived.');
      const { data, photos, masks = [], voice = null, preview } = d;
      if (!data || typeof data !== 'object' || JSON.stringify(data).length > 12000 || !Array.isArray(photos) || !photos.length || photos.length > 6 || !Array.isArray(masks) || masks.length > 6) return no(400, 'That did not look like a picture made here.');
      if (!photos.every(p => isImage(p, 2 * MB)) || !masks.every(m => m === null || isImage(m, .2 * MB)) || kind(preview, .6 * MB) !== 'image/jpeg' || voice !== null && !/^audio/.test(kind(voice, 2 * MB) || '')) return no(400, 'That did not look like a picture made here.');
      const name = code(12), key = code(24), days = [30, 90, 365].includes(d.days) ? d.days : 30, expires = now + days * DAY;
      await store.set(`expire/${dayOf(expires)}/gift/${name}`, '1'); await store.set(`preview/${name}`, preview);
      await store.set(`gift/${name}`, JSON.stringify({ expires, key: await hash(key), data, photos, masks, voice, voiceType: voice && kind(voice, 2 * MB) }));
      return json({ id: name, key, expires }, 201);
    }
    if (what === 'gifts' && id) {
      const gift = await read(store, `gift/${id}`, now); if (!gift) return no(404, 'This picture is no longer here.');
      if (method === 'DELETE' && !more) { if (!await allowed(request, gift)) return no(403, 'Only the person who made this link can delete it.'); await remove(store, 'gift', id, gift.expires); return json({ ok: 1 }); }
      // One report hides a picture from everyone at once. Whoever runs the site can show it again by deleting the entry report/ID.
      if (await store.get(`report/${id}`)) return no(410, 'This picture was reported and is hidden.');
      if (method === 'POST' && more === 'report') {
        const d = await body(request), why = ['me', 'harm', 'other'].includes(d?.why) ? d.why : ''; if (!why) return no(400, 'Choose a reason first.');
        await store.set(`report/${id}`, JSON.stringify({ why, note: text(d.note, 300), at: new Date(now).toISOString() })); console.log('Reported', id, why); return json({ ok: 1 }, 201);
      }
      if (method === 'GET' && more === 'preview.jpg') { const p = await store.get(`preview/${id}`); return p ? new Response(Buffer.from(p, 'base64'), { headers: { 'content-type': 'image/jpeg', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'x-robots-tag': 'noindex' } }) : no(404, 'Not found'); }
      if (method === 'GET' && !more) { const { key, ...rest } = gift; return json(rest); }
    }

    if (what === 'groups' && !id && method === 'POST') {
      const d = await body(request); if (!d || d === 'large') return no(400, 'Nothing arrived.');
      const name = code(12), key = code(24), expires = now + 30 * DAY;
      await store.set(`expire/${dayOf(expires)}/group/${name}`, '1'); await store.set(`group/${name}`, JSON.stringify({ expires, key: await hash(key), for: text(d.for, 40) }));
      return json({ id: name, key, expires }, 201);
    }
    if (what === 'groups' && id) {
      const group = await read(store, `group/${id}`, now); if (!group) return no(404, 'This invitation has ended.');
      if (method === 'GET' && !more) return json({ for: group.for });
      if (method === 'POST' && more === 'lines') {
        const d = await body(request), words = text(d?.text, 60), by = text(d?.by, 30); if (!words) return no(400, 'Write a few words first.');
        if ((await store.list(`line/${id}/`)).length >= LINES) return no(409, 'This picture already has all the words it can hold.');
        await store.set(`line/${id}/${String(now).padStart(14, '0')}-${code(6)}`, JSON.stringify({ text: words, by })); return json({ ok: 1 }, 201);
      }
      if (!await allowed(request, group)) return no(403, 'Only the person who sent the invitation can do that.');
      if (method === 'GET' && more === 'lines') { const names = (await store.list(`line/${id}/`)).sort(), all = await Promise.all(names.map(n => store.get(n))); return json({ for: group.for, lines: names.map((n, i) => all[i] && { id: n.split('/')[2], ...JSON.parse(all[i]) }).filter(Boolean) }); }
      if (method === 'DELETE' && more === 'lines' && good(line)) { await store.delete(`line/${id}/${line}`); return json({ ok: 1 }); }
      if (method === 'DELETE' && !more) { await remove(store, 'group', id, group.expires); return json({ ok: 1 }); }
    }
    return no(404, 'Not found');
  } catch (e) { console.error(e); return no(500, 'Something went wrong. Please try again.'); }
}
const good = s => /^[\w-]{8,40}$/.test(s || '') ? s : '';

// Runs once a day: removes what has passed its date.
export async function cleanup(store, now = Date.now()) {
  let n = 0; for (const name of await store.list('expire/')) { const [, day, type, id] = name.split('/'); if (day < dayOf(now) && good(id)) { await remove(store, type, id); await store.delete(name); n++; } } return n;
}

// The page behind a short link. Chat apps read its first lines to show the picture in the message.
function page(gift, id, origin) {
  const title = esc(text(gift?.data?.o, 80) || 'A picture for you'), about = 'Tap to open. The words fly in and become a picture.', image = `${origin}/api/gifts/${id}/preview.jpg`;
  return new Response(`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${gift ? title : 'This picture is no longer here'}</title>
<meta name="robots" content="noindex">
<meta name="theme-color" content="#08090b">
${gift ? `<meta name="description" content="${about}">
<meta property="og:type" content="website">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${about}">
<meta property="og:url" content="${esc(origin)}/g/${id}">
<meta property="og:image" content="${esc(image)}">
<meta property="og:image:type" content="image/jpeg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
` : ''}<link rel="icon" href="data:,">
<link rel="stylesheet" href="/css/fonts.css">
</head>
<body>
<noscript>This page needs JavaScript.</noscript>
<script src="/js/engine.js"></script>
<script src="/js/page.js"></script>
<script src="/js/view.js"></script>
</body>
</html>
`, { status: gift ? 200 : 404, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'x-frame-options': 'DENY', 'referrer-policy': 'no-referrer', 'x-robots-tag': 'noindex', 'content-security-policy': "default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' data: blob:; media-src blob:; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'" } });
}
