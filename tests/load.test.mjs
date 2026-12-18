import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseFinds, mergeFinds, refreshFinds, loadAll, throttledRefresh } from '../src/data/load.js';

const svar = (body, ok = true) => ({ ok, status: ok ? 200 : 500, text: async () => body });
const ingenPause = async () => {};
const erInat = (url) => String(url).startsWith('https://api.inaturalist.org/');

const plants = [
  { id: 'slaaen', inatTaxonId: 55811 },
  { id: 'gran', inatTaxonId: 63573 },
  { id: 'kommen', inatTaxonId: null },
];

const current = () => ({
  generated: '2026-12-01T03:00:00Z',
  planter: { slaaen: [[56.0, 9.0, 202410]], gran: [] },
});

function falskCache() {
  const gemt = new Map();
  return {
    gemt,
    async open(navn) {
      return {
        async put(key, res) { gemt.set(`${navn}|${key}`, await res.text()); },
        async match(key) {
          const t = gemt.get(`${navn}|${key}`);
          return t === undefined ? undefined : new Response(t);
        },
      };
    },
  };
}

function obs(id, taxonId, lat = 56.17, lng = 9.55) {
  return { id, geojson: { coordinates: [lng, lat] }, observed_on: '2026-12-10', taxon: { id: taxonId, ancestor_ids: [taxonId] } };
}

test('parseFinds: ugyldig JSON og manglende planter giver null', () => {
  assert.equal(parseFinds('{'), null);
  assert.equal(parseFinds('{"generated":"x"}'), null);
  assert.equal(parseFinds('null'), null);
  assert.equal(parseFinds('{"generated":"x","planter":[]}'), null);
});

test('parseFinds: gyldig streng giver objektet', () => {
  const f = parseFinds('{"generated":"2026-12-18T03:00:00Z","planter":{"slaaen":[[56.1,9.5,202510]]}}');
  assert.deepEqual(f, { generated: '2026-12-18T03:00:00Z', planter: { slaaen: [[56.1, 9.5, 202510]] } });
});

test('mergeFinds: føjer til, udtynder, sætter opdateret og bevarer generated', () => {
  const f = current();
  const r = mergeFinds(f, { slaaen: [[56.0001, 9.0001, 202612], [55.5, 10.0, 202611]] }, '2026-12-18T10:00:00Z');
  assert.equal(r.generated, '2026-12-01T03:00:00Z');
  assert.equal(r.opdateret, '2026-12-18T10:00:00Z');
  // Samme gittercelle: nyeste vinder. Ny celle: kommer med.
  assert.deepEqual(r.planter.slaaen.sort(), [[55.5, 10, 202611], [56, 9, 202612]]);
  assert.deepEqual(f.planter.slaaen, [[56.0, 9.0, 202410]], 'input ændres ikke');
});

test('refreshFinds: ødelagt JSON overalt giver current uændret (review-fokus 3)', async () => {
  const c = current();
  const cache = falskCache();
  const r = await refreshFinds(c, plants, { fetchImpl: async () => svar('{'), sleep: ingenPause, cacheStorage: cache });
  assert.equal(r, c);
  assert.deepEqual(r, current());
  assert.equal(cache.gemt.size, 0);
});

test('refreshFinds: netværksfejl kastes aldrig videre', async () => {
  const c = current();
  const r = await refreshFinds(c, plants, {
    fetchImpl: async () => { throw new TypeError('Failed to fetch'); },
    sleep: ingenPause,
    cacheStorage: null,
  });
  assert.equal(r, c);
});

test('refreshFinds: højst 5 iNaturalist-kald, selv om der er 7 fulde sider (review-fokus 7)', async () => {
  const inatKald = [];
  const pauser = [];
  const fetchImpl = async (url) => {
    if (!erInat(url)) return svar('{');
    inatKald.push(url);
    const idAbove = Number(new URL(url).searchParams.get('id_above'));
    const side = Math.floor(idAbove / 200);
    if (side >= 7) return svar(JSON.stringify({ results: [] }));
    const results = Array.from({ length: 200 }, (_, i) => obs(idAbove + i + 1, 55811, 55 + i / 100, 9 + side / 10));
    return svar(JSON.stringify({ results }));
  };
  const r = await refreshFinds(current(), plants, { fetchImpl, sleep: async (ms) => pauser.push(ms), cacheStorage: null });
  assert.equal(inatKald.length, 5);
  assert.deepEqual(pauser, [1100, 1100, 1100, 1100]);
  assert.ok(r.planter.slaaen.length > 1);
  assert.ok(r.opdateret);
});

test('refreshFinds: afbrudt bladring fortsætter næste gang fra den sidst hentede observation', async () => {
  const fetchImpl = async (url) => {
    if (!erInat(url)) return svar('{');
    const idAbove = Number(new URL(url).searchParams.get('id_above'));
    const results = Array.from({ length: 200 }, (_, i) => ({
      ...obs(idAbove + i + 1, 55811),
      created_at: idAbove === 200 ? '2026-12-05T12:00:00+01:00' : '2026-12-04T09:00:00+01:00',
    }));
    return svar(JSON.stringify({ results }));
  };
  const now = new Date('2026-12-18T10:00:00Z');
  const r = await refreshFinds(current(), plants, { fetchImpl, sleep: ingenPause, now, maxPages: 2, cacheStorage: null });
  assert.equal(r.opdateret, '2026-12-05T11:00:00.000Z');
});

test('refreshFinds: én side med 2 nye slåen-fund og så en tom side', async () => {
  const inatKald = [];
  const fetchImpl = async (url) => {
    if (!erInat(url)) return svar('ikke json');
    inatKald.push(url);
    const idAbove = Number(new URL(url).searchParams.get('id_above'));
    const results = idAbove === 0 ? [obs(101, 55811, 56.17, 9.55), obs(102, 55811, 56.3, 9.8)] : [];
    return svar(JSON.stringify({ results }));
  };
  const cache = falskCache();
  const now = new Date('2026-12-18T10:00:00Z');
  const r = await refreshFinds(current(), plants, { fetchImpl, sleep: ingenPause, now, cacheStorage: cache });
  assert.equal(inatKald.length, 2);
  // 7 dages overlap: research grade kommer først dage efter, at fundet er oprettet.
  assert.match(inatKald[0], /created_d1=2026-11-24T03:00:00.000Z&/);
  assert.match(inatKald[1], /id_above=102/);
  for (const u of inatKald) assert.doesNotMatch(u, /lat|lng/);
  assert.equal(r.opdateret, '2026-12-18T10:00:00.000Z');
  assert.equal(r.generated, '2026-12-01T03:00:00Z');
  assert.deepEqual(r.planter.slaaen.sort(), [[56, 9, 202410], [56.17, 9.55, 202612], [56.3, 9.8, 202612]]);
  // Gemt i Cache API under snapsejagt-data / ./data/fund-lokal.json
  assert.deepEqual(JSON.parse(cache.gemt.get('snapsejagt-data|./data/fund-lokal.json')), r);
});

test('refreshFinds: bruger since = opdateret minus 7 dage, når opdateret findes', async () => {
  const kald = [];
  const fetchImpl = async (url) => {
    if (!erInat(url)) return svar('{');
    kald.push(url);
    return svar(JSON.stringify({ results: [] }));
  };
  const c = { ...current(), opdateret: '2026-12-17T08:00:00.000Z' };
  await refreshFinds(c, plants, { fetchImpl, sleep: ingenPause, cacheStorage: null });
  assert.match(kald[0], /created_d1=2026-12-10T08:00:00.000Z&/);
});

test('refreshFinds: et overlappende fund hentet igen ændrer ikke antallet af fund', async () => {
  // Fundet fra december er allerede flettet ind; overlappet på 7 dage henter det igen.
  const c = { ...current(), opdateret: '2026-12-15T08:00:00.000Z', planter: { slaaen: [[56.17, 9.55, 202612]], gran: [] } };
  const fetchImpl = async (url) => {
    if (!erInat(url)) return svar('{');
    const idAbove = Number(new URL(url).searchParams.get('id_above'));
    return svar(JSON.stringify({ results: idAbove === 0 ? [obs(7, 55811, 56.17, 9.55)] : [] }));
  };
  const now = new Date('2026-12-18T10:00:00Z');
  const r = await refreshFinds(c, plants, { fetchImpl, sleep: ingenPause, now, cacheStorage: null });
  assert.deepEqual(r.planter.slaaen, [[56.17, 9.55, 202612]]);
  assert.equal(r.opdateret, '2026-12-18T10:00:00.000Z');
});

test('refreshFinds: nyere fund.json fra serveren bruges, og en iNat-fejl bagefter beholder den', async () => {
  const ny = { generated: '2026-12-15T03:00:00Z', planter: { slaaen: [[57, 10, 202612]] } };
  const urls = [];
  const fetchImpl = async (url) => {
    urls.push(String(url));
    if (erInat(url)) return svar('fejl', false);
    return svar(JSON.stringify(ny));
  };
  const now = new Date('2026-12-18T10:00:00Z');
  const r = await refreshFinds(current(), plants, { fetchImpl, sleep: ingenPause, now, cacheStorage: null });
  assert.deepEqual(r, ny);
  assert.equal(urls[0], `./data/fund.json?refresh=${now.getTime()}`);
  assert.match(urls[1], /created_d1=2026-12-08T03:00:00.000Z&/, 'since kommer fra den nye fund.json (minus 7 dage)');
});

test('refreshFinds: en ældre fund.json fra serveren ignoreres', async () => {
  const gammel = { generated: '2026-11-01T03:00:00Z', planter: { slaaen: [] } };
  const fetchImpl = async (url) => (erInat(url) ? svar('{') : svar(JSON.stringify(gammel)));
  const c = current();
  assert.equal(await refreshFinds(c, plants, { fetchImpl, sleep: ingenPause, cacheStorage: null }), c);
});

test('refreshFinds: en fejl midt i bladringen kasserer de halve sider', async () => {
  const fetchImpl = async (url) => {
    if (!erInat(url)) return svar('{');
    const idAbove = Number(new URL(url).searchParams.get('id_above'));
    if (idAbove === 0) return svar(JSON.stringify({ results: [obs(1, 55811)] }));
    return svar('{');
  };
  const c = current();
  assert.equal(await refreshFinds(c, plants, { fetchImpl, sleep: ingenPause, cacheStorage: null }), c);
});

test('loadAll: læser fund fra cachen, når den er gyldig og fund.json ikke kan læses', async () => {
  const cache = falskCache();
  const lokal = { generated: '2026-12-01T03:00:00Z', opdateret: '2026-12-17T00:00:00Z', planter: { slaaen: [] } };
  await (await cache.open('snapsejagt-data')).put('./data/fund-lokal.json', new Response(JSON.stringify(lokal)));
  const d = await loadAll({ fetchImpl: async () => svar('[]'), cacheStorage: cache });
  assert.deepEqual(d.fund, lokal);
  assert.deepEqual(d.plants, []);
  const udenNet = await loadAll({
    fetchImpl: async (u) => (u === './data/fund.json' ? Promise.reject(new TypeError('Failed to fetch')) : svar('[]')),
    cacheStorage: cache,
  });
  assert.deepEqual(udenNet.fund, lokal);
});

test('loadAll: en nyere indbygget fund.json slår de lokale fund', async () => {
  // Fx efter en app-opdatering med en ny ugentlig fund.json: den lokale kopi bygger på en ældre.
  const cache = falskCache();
  const lokal = { generated: '2026-12-01T03:00:00Z', opdateret: '2026-12-17T00:00:00Z', planter: { slaaen: [] } };
  await (await cache.open('snapsejagt-data')).put('./data/fund-lokal.json', new Response(JSON.stringify(lokal)));
  const bundlet = { generated: '2026-12-08T03:00:00Z', planter: { slaaen: [[56, 9, 202512]] } };
  const d = await loadAll({ fetchImpl: async (u) => svar(u === './data/fund.json' ? JSON.stringify(bundlet) : '[]'), cacheStorage: cache });
  assert.deepEqual(d.fund, bundlet);
});

test('loadAll: de lokale fund bruges, når de bygger på samme eller en nyere fund.json', async () => {
  const cache = falskCache();
  const lokal = { generated: '2026-12-08T03:00:00Z', opdateret: '2026-12-17T00:00:00Z', planter: { slaaen: [[56, 9, 202612]] } };
  await (await cache.open('snapsejagt-data')).put('./data/fund-lokal.json', new Response(JSON.stringify(lokal)));
  for (const generated of ['2026-12-08T03:00:00Z', '2026-12-01T03:00:00Z']) {
    const bundlet = { generated, planter: { slaaen: [] } };
    const d = await loadAll({ fetchImpl: async (u) => svar(u === './data/fund.json' ? JSON.stringify(bundlet) : '[]'), cacheStorage: cache });
    assert.deepEqual(d.fund, lokal, `indbygget generated ${generated}`);
  }
});

test('loadAll: ugyldig cache giver fund.json, og ødelagt fund.json giver tomme fund', async () => {
  const cache = falskCache();
  await (await cache.open('snapsejagt-data')).put('./data/fund-lokal.json', new Response('{'));
  const fund = { generated: '2026-12-18T03:00:00Z', planter: { slaaen: [[56, 9, 202510]] } };
  const d = await loadAll({ fetchImpl: async (u) => svar(u === './data/fund.json' ? JSON.stringify(fund) : '[]'), cacheStorage: cache });
  assert.deepEqual(d.fund, fund);
  const tom = await loadAll({ fetchImpl: async (u) => svar(u === './data/fund.json' ? '{' : '[]'), cacheStorage: null });
  assert.deepEqual(tom.fund, { generated: null, planter: {} });
});

test('throttledRefresh: aldrig to på én gang og højst én start per 10 minutter', async () => {
  const tik = () => new Promise((r) => setImmediate(r));
  let tid = 0;
  let koersler = 0;
  let slip;
  const opdater = throttledRefresh(() => {
    koersler++;
    return new Promise((r) => { slip = r; });
  }, { minMs: 10 * 60 * 1000, nu: () => tid });
  const foerste = opdater();
  assert.ok(foerste);
  await tik();
  tid = 11 * 60 * 1000;
  assert.equal(opdater(), null, 'kører allerede');
  slip();
  await foerste;
  assert.equal(koersler, 1);
  const anden = opdater();
  assert.ok(anden, 'over 10 min. siden forrige start');
  await tik();
  slip();
  await anden;
  tid += 9 * 60 * 1000;
  assert.equal(opdater(), null, 'under 10 min. siden forrige start');
  assert.equal(koersler, 2);
});

test('throttledRefresh: en fejl slipper låsen og afvises ikke videre', async () => {
  let tid = 0;
  const opdater = throttledRefresh(() => { throw new Error('net'); }, { minMs: 1000, nu: () => tid });
  await opdater();
  tid = 1000;
  assert.ok(opdater());
});
