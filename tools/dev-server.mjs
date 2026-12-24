// Runs the whole app on your own computer, short links and friends' words included: node tools/dev-server.mjs
// It needs nothing installed. What it stores goes in the folder .data, which you can delete at any time.
import http from 'node:http';
import { readFile, writeFile, unlink, readdir, mkdir } from 'node:fs/promises';
import { join, extname, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { handle } from '../netlify/lib/server.mjs';
const root = fileURLToPath(new URL('../public', import.meta.url)), data = process.env.DATA || fileURLToPath(new URL('../.data', import.meta.url)), port = Number(process.env.PORT ?? 8080);
await mkdir(data, { recursive: true }); const file = name => join(data, encodeURIComponent(name));
const store = { get: name => readFile(file(name), 'utf8').catch(() => null), set: (name, value) => writeFile(file(name), value), delete: name => unlink(file(name)).catch(() => {}), list: async start => (await readdir(data)).map(decodeURIComponent).filter(n => n.startsWith(start)) };
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.txt': 'text/plain' };
const server = http.createServer(async (q, r) => {
  const url = new URL(q.url, `http://${q.headers.host || 'localhost'}`);
  if (/^\/(api|g)\//.test(url.pathname)) {
    const a = await handle(new Request(url, { method: q.method, headers: q.headers, ...(/POST|PUT/.test(q.method) && { body: q, duplex: 'half' }) }), store);
    r.writeHead(a.status, Object.fromEntries(a.headers)); r.end(Buffer.from(await a.arrayBuffer())); return;
  }
  try { const path = normalize(join(root, decodeURIComponent(url.pathname.endsWith('/') ? url.pathname + 'index.html' : url.pathname))); if (!path.startsWith(root + sep)) throw 0; const d = await readFile(path); r.writeHead(200, { 'content-type': types[extname(path)] || 'application/octet-stream', 'cache-control': 'no-store' }); r.end(d); }
  catch { r.writeHead(404, { 'content-type': 'text/plain' }); r.end('Not found'); }
}).listen(port, '127.0.0.1', () => console.log(`Open http://localhost:${server.address().port}`));
