#!/usr/bin/env node
// 本機靜態伺服器（預覽 dist、冒煙測試用）。只綁 127.0.0.1。
//   node site/cli/serve.mjs <dir> [--port 3241] [--base /prefix/]
import http from 'node:http';
import path from 'node:path';
import { stat, readFile } from 'node:fs/promises';

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp',
  '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml; charset=utf-8',
  '.woff2': 'font/woff2', '.mp4': 'video/mp4', '.wasm': 'application/wasm', '.csv': 'text/csv; charset=utf-8',
};

export function createServer(root, { base = '/' } = {}) {
  root = path.resolve(root);
  const prefix = base.endsWith('/') ? base : `${base}/`;
  return http.createServer(async (req, res) => {
    try {
      let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      if (!p.startsWith(prefix)) { res.writeHead(404); res.end('not under base'); return; }
      p = '/' + p.slice(prefix.length);
      let file = path.join(root, p);
      if (!file.startsWith(root)) { res.writeHead(403); res.end(); return; }
      let st = await stat(file).catch(() => null);
      if (st?.isDirectory()) {
        if (!p.endsWith('/')) { res.writeHead(301, { Location: `${prefix}${p.slice(1)}/` }); res.end(); return; }
        file = path.join(file, 'index.html');
        st = await stat(file).catch(() => null);
      }
      if (!st) {
        const nf = await readFile(path.join(root, '404.html')).catch(() => null);
        res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(nf || 'Not found');
        return;
      }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
      res.end(await readFile(file));
    } catch (e) {
      res.writeHead(500); res.end(String(e));
    }
  });
}

/** 在 [from, to] 找第一個能綁的埠 */
export async function listenFirstFree(server, from = 3241, to = 3249, host = '127.0.0.1') {
  for (let port = from; port <= to; port++) {
    const ok = await new Promise((resolve) => {
      server.once('error', () => resolve(false));
      server.listen(port, host, () => resolve(true));
    });
    if (ok) return port;
  }
  throw new Error(`127.0.0.1:${from}-${to} 都被佔用`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2);
  const dir = args.find((a) => !a.startsWith('--')) || 'dist';
  const get = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
  const port = Number(get('--port', 0));
  const base = get('--base', '/');
  const server = createServer(dir, { base });
  const p = port ? await new Promise((r) => server.listen(port, '127.0.0.1', () => r(port))) : await listenFirstFree(server);
  console.log(`serving ${dir} at http://127.0.0.1:${p}${base}  (pid ${process.pid})`);
}
