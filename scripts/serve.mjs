import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
};

export function startServer({ root, port }) {
  const base = path.resolve(root);
  const server = http.createServer(async (req, res) => {
    const send = (status, body, type = 'text/plain; charset=utf-8') => {
      res.writeHead(status, { 'content-type': type, 'cache-control': 'no-store' });
      res.end(body);
    };
    try {
      // URL parsing normalises "/.." away, so inspect the raw path first.
      const rawPath = decodeURIComponent(req.url.split(/[?#]/)[0]);
      if (rawPath.split(/[\\/]/).includes('..')) return send(403, 'Forbidden');
      let rel = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
      if (rel.includes('\0')) return send(400, 'Bad request');
      if (rel.endsWith('/')) rel += 'index.html';
      const file = path.resolve(base, '.' + rel);
      if (file !== base && !file.startsWith(base + path.sep)) return send(403, 'Forbidden');
      const data = await fs.readFile(file);
      send(200, data, MIME[path.extname(file).toLowerCase()] || 'application/octet-stream');
    } catch (e) {
      if (e instanceof URIError) return send(400, 'Bad request');
      send(404, 'Not found');
    }
  });
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    // Kun på denne maskine: dev-serveren skal ikke kunne nås fra netværket.
    server.listen(port, '127.0.0.1', () => resolve(server));
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const port = Number(process.argv[2]) || 5180;
  await startServer({ root, port });
  console.log(`Snapsejagt: http://127.0.0.1:${port}/`);
}
