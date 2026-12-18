import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer } from '../scripts/serve.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let server, port;

before(async () => {
  server = await startServer({ root, port: 0 });
  port = server.address().port;
});
after(() => new Promise((r) => server.close(r)));

// Raw request, so that "/../" is not normalised away by a client.
function raw(p) {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port, path: p, method: 'GET' }, (res) => {
      let body = '';
      res.on('data', (c) => (body += c));
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body }));
    });
    req.on('error', reject);
    req.end();
  });
}

test('/ serverer index.html som text/html', async () => {
  const r = await raw('/');
  assert.equal(r.status, 200);
  assert.match(r.headers['content-type'], /text\/html/);
});

test('css serveres som text/css', async () => {
  const r = await raw('/styles/app.css');
  assert.equal(r.status, 200);
  assert.match(r.headers['content-type'], /text\/css/);
});

test('ukendt fil giver 404', async () => {
  const r = await raw('/findes-ikke.txt');
  assert.equal(r.status, 404);
});

test('sti uden for roden giver 403 eller 404 og aldrig filindhold', async () => {
  for (const p of ['/../package.json', '/%2e%2e/package.json', '/..%2fpackage.json']) {
    const r = await raw(p);
    assert.ok([403, 404].includes(r.status), `${p} gav ${r.status}`);
  }
});
