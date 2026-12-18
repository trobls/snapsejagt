import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import vm from 'node:vm';
import { execFileSync } from 'node:child_process';
import { listPrecache, precacheVersion, stampVersion, buildPrecache } from '../scripts/build-precache.mjs';

async function tempRod(filer) {
  const rod = await mkdtemp(join(tmpdir(), 'snapsejagt-precache-'));
  for (const [sti, indhold] of Object.entries(filer)) {
    await mkdir(join(rod, sti, '..'), { recursive: true });
    await writeFile(join(rod, sti), indhold);
  }
  return rod;
}

test('listPrecache: kun app-filer, sorteret, uden sw.js, node_modules og docs', async () => {
  const rod = await tempRod({
    'index.html': '<!doctype html>',
    'src/a.js': 'export {}',
    'sw.js': '//',
    'node_modules/x.js': '//',
    'docs/d.md': '#',
  });
  try {
    assert.deepEqual(await listPrecache(rod), ['./index.html', './src/a.js']);
  } finally {
    await rm(rod, { recursive: true, force: true });
  }
});

test('listPrecache: alle de udgivne mapper, også undermapper, men ingen skjulte filer eller precache.json', async () => {
  const rod = await tempRod({
    'index.html': 'x',
    'manifest.webmanifest': '{}',
    'precache.json': '{}',
    'package.json': '{}',
    'styles/app.css': 'x',
    'src/ui/b.js': 'x',
    'data/fund.json': '{}',
    'img/planter/a.webp': 'x',
    'icons/icon-192.png': 'x',
    'vendor/leaflet/images/m.png': 'x',
    'vendor/.DS_Store': 'x',
    'scripts/s.mjs': 'x',
    'tests/t.mjs': 'x',
    '.superpowers/p.md': 'x',
  });
  try {
    assert.deepEqual(await listPrecache(rod), [
      './data/fund.json',
      './icons/icon-192.png',
      './img/planter/a.webp',
      './index.html',
      './manifest.webmanifest',
      './src/ui/b.js',
      './styles/app.css',
      './vendor/leaflet/images/m.png',
    ]);
  } finally {
    await rm(rod, { recursive: true, force: true });
  }
});

test('precacheVersion: 12 hex-tegn, ændres af app-filer, men ikke af data/fund.json', async () => {
  const rod = await tempRod({ 'index.html': 'a', 'data/fund.json': '{"generated":"1"}' });
  try {
    const filer = await listPrecache(rod);
    const v1 = await precacheVersion(rod, filer);
    assert.match(v1, /^[0-9a-f]{12}$/);
    await writeFile(join(rod, 'data/fund.json'), '{"generated":"2"}');
    assert.equal(await precacheVersion(rod, filer), v1);
    await writeFile(join(rod, 'index.html'), 'b');
    assert.notEqual(await precacheVersion(rod, filer), v1);
  } finally {
    await rm(rod, { recursive: true, force: true });
  }
});

test('stampVersion: skifter kun VERSION-linjen i sw.js og fejler uden den', () => {
  const sw = "// x\nconst VERSION = 'dev';\nconst Y = 1;\n";
  assert.equal(stampVersion(sw, 'abc123def456'), "// x\nconst VERSION = 'abc123def456';\nconst Y = 1;\n");
  assert.throws(() => stampVersion('const Y = 1;', 'abc'));
});

// sw.js er et klassisk script (ikke et modul), så funktionerne hentes ved at køre filen i en sandkasse.
async function swFunktioner() {
  const kode = await readFile(new URL('../sw.js', import.meta.url), 'utf8');
  const ctx = { self: { addEventListener() {} }, URL };
  vm.runInNewContext(kode, ctx);
  return ctx;
}

test('sw.js cachesToDelete: sletter gamle versioner, men aldrig snapsejagt-data eller fremmede caches', async () => {
  const { cachesToDelete } = await swFunktioner();
  const keys = ['snapsejagt-aaa111bbb222', 'snapsejagt-data', 'snapsejagt-ccc333ddd444', 'andet-app'];
  assert.deepEqual([...cachesToDelete(keys, 'snapsejagt-ccc333ddd444')], ['snapsejagt-aaa111bbb222']);
});

test('sw.js fetchStrategy: fund-opdatering, same-origin og fremmede værter', async () => {
  const { fetchStrategy } = await swFunktioner();
  const scope = 'https://ven.github.io/snapsejagt/';
  const s = (url) => fetchStrategy(new URL(url), scope);
  assert.equal(s('https://ven.github.io/snapsejagt/data/fund.json?refresh=123'), 'opdater');
  assert.equal(s('https://ven.github.io/snapsejagt/data/fund.json'), 'cache');
  assert.equal(s('https://ven.github.io/snapsejagt/src/app.js'), 'cache');
  assert.equal(s('https://ven.github.io/snapsejagt/'), 'cache');
  assert.equal(s('https://api.inaturalist.org/v1/observations?taxon_id=1'), 'net');
  assert.equal(s('https://tile.openstreetmap.org/13/4300/2500.png'), 'net');
  assert.equal(s('https://commons.wikimedia.org/x.jpg'), 'net');
});

test('sw.js gyldigeFund: kun JSON med et planter-objekt', async () => {
  const { gyldigeFund } = await swFunktioner();
  assert.equal(gyldigeFund('{"generated":"x","planter":{}}'), true);
  assert.equal(gyldigeFund('{"planter":[]}'), false);
  assert.equal(gyldigeFund('{"generated":"x"}'), false);
  assert.equal(gyldigeFund('<html>'), false);
  assert.equal(gyldigeFund('null'), false);
});

test('precacheVersion: sw.js tæller med, men VERSION-linjen gør ikke (genstempling er stabil)', async () => {
  const sw = "const VERSION = 'dev';\nconst A = 1;\n";
  const rod = await tempRod({ 'index.html': 'a', 'sw.js': sw });
  try {
    const filer = await listPrecache(rod);
    const v1 = await precacheVersion(rod, filer);
    await writeFile(join(rod, 'sw.js'), stampVersion(sw, v1));
    assert.equal(await precacheVersion(rod, filer), v1, 'Genstempling må ikke ændre versionen');
    await writeFile(join(rod, 'sw.js'), stampVersion(sw, v1).replace('A = 1', 'A = 2'));
    assert.notEqual(await precacheVersion(rod, filer), v1, 'En ændring i sw.js skal give en ny version');
  } finally {
    await rm(rod, { recursive: true, force: true });
  }
});

test('precacheVersion: CRLF og LF giver samme version for tekstfiler, men ikke for billeder', async () => {
  const lf = await tempRod({ 'index.html': 'a\nb\n', 'sw.js': "const VERSION = 'x';\nz\n", 'img/p.webp': 'q\nr' });
  const crlf = await tempRod({ 'index.html': 'a\r\nb\r\n', 'sw.js': "const VERSION = 'y';\r\nz\r\n", 'img/p.webp': 'q\nr' });
  const crlfBillede = await tempRod({ 'index.html': 'a\nb\n', 'sw.js': "const VERSION = 'x';\nz\n", 'img/p.webp': 'q\r\nr' });
  try {
    const v = async (rod) => precacheVersion(rod, await listPrecache(rod));
    assert.equal(await v(crlf), await v(lf));
    assert.notEqual(await v(crlfBillede), await v(lf));
  } finally {
    for (const rod of [lf, crlf, crlfBillede]) await rm(rod, { recursive: true, force: true });
  }
});

function harGit() {
  try {
    execFileSync('git', ['--version'], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

test('buildPrecache: sporede og nye filer kommer med, ignorerede udelades og nævnes', { skip: !harGit() && 'git mangler' }, async () => {
  const rod = await tempRod({
    'index.html': 'a', 'src/a.js': 'x', 'img/nyt-foto.webp': 'z', 'src/lokal.js': 'y', '.gitignore': 'src/lokal.js\n',
  });
  try {
    const git = (...a) => execFileSync('git', a, { cwd: rod, stdio: 'ignore' });
    git('init', '-q');
    git('add', 'index.html', 'src/a.js');
    // img/nyt-foto.webp er ny og endnu ikke git add'et; src/lokal.js er ignoreret.
    const { files, skipped, version } = await buildPrecache(rod);
    assert.deepEqual(files, ['./img/nyt-foto.webp', './index.html', './src/a.js']);
    assert.deepEqual(skipped, ['./src/lokal.js']);
    assert.equal(version, await precacheVersion(rod, files));
  } finally {
    await rm(rod, { recursive: true, force: true });
  }
});

test('buildPrecache: uden git bruges alle filer i mappen', async () => {
  const rod = await tempRod({ 'index.html': 'a', 'src/a.js': 'x' });
  try {
    const { files, skipped } = await buildPrecache(rod, { tracked: null });
    assert.deepEqual(files, ['./index.html', './src/a.js']);
    assert.deepEqual(skipped, []);
  } finally {
    await rm(rod, { recursive: true, force: true });
  }
});

// Kører sw.js' installer() med falske fetch/caches. cacheFindes: om versionens cache fandtes før.
async function koerInstaller({ precacheVersion: pv, addAllFejler = false, cacheFindes = false }) {
  const kode = await readFile(new URL('../sw.js', import.meta.url), 'utf8');
  const log = { addAll: 0, slettet: [], skipWaiting: 0 };
  const ctx = {
    URL,
    Request: class { constructor(url) { this.url = url; } },
    self: { addEventListener() {}, skipWaiting: async () => { log.skipWaiting++; } },
    fetch: async () => ({ ok: true, json: async () => ({ version: pv, files: ['./index.html'] }) }),
    caches: {
      has: async () => cacheFindes,
      open: async () => ({ addAll: async () => { log.addAll++; if (addAllFejler) throw new Error('404'); } }),
      delete: async (k) => { log.slettet.push(k); return true; },
    },
  };
  vm.runInNewContext(kode, ctx);
  const version = vm.runInContext('VERSION', ctx);
  const cache = vm.runInContext('CACHE', ctx);
  let fejl = null;
  try {
    await ctx.installer();
  } catch (e) {
    fejl = e;
  }
  return { log, fejl, version, cache };
}

test('sw.js installer: afviser en precache.json med en anden version end sw.js', async () => {
  const { log, fejl } = await koerInstaller({ precacheVersion: 'forkert12345' });
  assert.ok(fejl);
  assert.equal(log.addAll, 0);
  assert.equal(log.skipWaiting, 0);
});

test('sw.js installer: succes cacher og tager over', async () => {
  const kode = await readFile(new URL('../sw.js', import.meta.url), 'utf8');
  const version = /const VERSION = '([^']*)'/.exec(kode)[1];
  const { log, fejl } = await koerInstaller({ precacheVersion: version });
  assert.equal(fejl, null);
  assert.equal(log.addAll, 1);
  assert.equal(log.skipWaiting, 1);
});

test('sw.js installer: fejl sletter kun en cache, der ikke fandtes før', async () => {
  const kode = await readFile(new URL('../sw.js', import.meta.url), 'utf8');
  const version = /const VERSION = '([^']*)'/.exec(kode)[1];
  const ny = await koerInstaller({ precacheVersion: version, addAllFejler: true, cacheFindes: false });
  assert.ok(ny.fejl);
  assert.deepEqual(ny.log.slettet, [ny.cache]);
  const aktiv = await koerInstaller({ precacheVersion: version, addAllFejler: true, cacheFindes: true });
  assert.ok(aktiv.fejl);
  assert.deepEqual(aktiv.log.slettet, [], 'Den aktive versions cache må ikke slettes');
});

test('precache.json passer til repoet og til sw.js', async () => {
  const rod = new URL('../', import.meta.url);
  const precache = JSON.parse(await readFile(new URL('precache.json', rod), 'utf8'));
  const { files: filer, version } = await buildPrecache(rod);
  assert.deepEqual(precache.files, filer, 'Kør npm run precache');
  assert.equal(precache.version, version, 'Kør npm run precache');
  const sw = await readFile(new URL('sw.js', rod), 'utf8');
  assert.ok(sw.includes(`const VERSION = '${precache.version}';`), 'sw.js har ikke samme version som precache.json');
});
