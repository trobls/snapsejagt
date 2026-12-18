import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildFundJson, hentAlleSider, fundUrl, planterPerTaxon } from '../scripts/fetch-finds.mjs';
import { obsToCompact } from '../src/core/inat.js';
import { parseGeonamesDK, parseDanskeNavne } from '../scripts/build-towns.mjs';
import { hentMedGenforsøg, billedUrl } from '../scripts/fetch-photos.mjs';

test('obsToCompact: gyldigt fund', () => {
  const r = { geojson: { coordinates: [9.5412, 56.1678] }, observed_on: '2025-10-03', obscured: false };
  assert.deepEqual(obsToCompact(r), [56.168, 9.541, 202510]);
});

test('obsToCompact: obscured, manglende geojson og manglende dato giver null', () => {
  const base = { geojson: { coordinates: [9.5, 56.1] }, observed_on: '2025-10-03' };
  assert.equal(obsToCompact({ ...base, obscured: true }), null);
  assert.equal(obsToCompact({ observed_on: '2025-10-03' }), null);
  assert.equal(obsToCompact({ geojson: base.geojson }), null);
  assert.equal(obsToCompact(null), null);
});

test('obsToCompact: unøjagtig position (over 1000 m) giver null, 1000 m og ukendt er ok', () => {
  const base = { geojson: { coordinates: [9.5412, 56.1678] }, observed_on: '2025-10-03' };
  assert.equal(obsToCompact({ ...base, positional_accuracy: 1001 }), null);
  assert.equal(obsToCompact({ ...base, positional_accuracy: 25000 }), null);
  assert.deepEqual(obsToCompact({ ...base, positional_accuracy: 1000 }), [56.168, 9.541, 202510]);
  assert.deepEqual(obsToCompact({ ...base, positional_accuracy: null }), [56.168, 9.541, 202510]);
});

test('obsToCompact: måned uden for 1..12 giver null', () => {
  const base = { geojson: { coordinates: [9.5, 56.1] } };
  assert.equal(obsToCompact({ ...base, observed_on: '2025-00-03' }), null);
  assert.equal(obsToCompact({ ...base, observed_on: '2025-13-03' }), null);
  assert.deepEqual(obsToCompact({ ...base, observed_on: '2025-12-31' }), [56.1, 9.5, 202512]);
  assert.deepEqual(obsToCompact({ ...base, observed_on: '2025-01-01' }), [56.1, 9.5, 202501]);
});

test('hentAlleSider: bladrer med id_above, til en side er tom', async () => {
  const sider = { 0: [{ id: 1 }, { id: 2 }], 2: [{ id: 5 }], 5: [] };
  const kald = [];
  const alle = await hentAlleSider(async (idAbove) => { kald.push(idAbove); return sider[idAbove]; });
  assert.deepEqual(alle.map((r) => r.id), [1, 2, 5]);
  assert.deepEqual(kald, [0, 2, 5]);
});

test('hentAlleSider: stopper, hvis API\'et ignorerer id_above (samme side igen)', async () => {
  let kald = 0;
  const alle = await hentAlleSider(async () => {
    kald++;
    if (kald > 5) throw new Error('uendelig løkke');
    return [{ id: 1 }, { id: 2 }];
  });
  assert.deepEqual(alle.map((r) => r.id), [1, 2]);
  assert.equal(kald, 2);
});

test('hentAlleSider: stopper, når en sides største id ikke er over id_above', async () => {
  const alle = await hentAlleSider(async (idAbove) => (idAbove === 0 ? [{ id: 10 }] : [{ id: 3 }, { id: 10 }]));
  assert.deepEqual(alle.map((r) => r.id), [10]);
});

test('hentAlleSider: hver side behandles, så snart den er hentet; id_above følger de rå id\'er', async () => {
  const sider = { 0: [{ id: 1, ok: true }, { id: 2, ok: false }], 2: [{ id: 5, ok: true }], 5: [] };
  const behandlet = [];
  const alle = await hentAlleSider(async (idAbove) => sider[idAbove], (rækker) => {
    behandlet.push(rækker.map((r) => r.id));
    return rækker.filter((r) => r.ok).map((r) => [r.id]);
  });
  assert.deepEqual(alle, [[1], [5]]);
  assert.deepEqual(behandlet, [[1, 2], [5]]);
});

test('fundUrl: v2 med feltliste, kun arts-id og Danmark', () => {
  assert.equal(
    fundUrl(53438, '2016-12-18', 0),
    'https://api.inaturalist.org/v2/observations?taxon_id=53438&place_id=8051&quality_grade=research' +
      '&d1=2016-12-18&per_page=200&order_by=id&order=asc&id_above=0' +
      '&fields=id,created_at,observed_on,geojson,positional_accuracy,obscured,taxon.id,taxon.ancestor_ids',
  );
});

test('planterPerTaxon: hvert taxon én gang, med alle planter der deler det', () => {
  const g = planterPerTaxon([
    { id: 'rose', inatTaxonId: 53438 },
    { id: 'slaaen', inatTaxonId: 55811 },
    { id: 'hyben', inatTaxonId: 53438 },
    { id: 'kommen', inatTaxonId: null },
  ]);
  assert.deepEqual([...g], [[53438, ['rose', 'hyben']], [55811, ['slaaen']]]);
});

test('workflow: opdager ændringer med git status --porcelain (også en ny, usporet fund.json)', () => {
  const yml = readFileSync(new URL('../.github/workflows/update-finds.yml', import.meta.url), 'utf8');
  assert.match(yml, /git status --porcelain -- data\/fund\.json/);
  assert.doesNotMatch(yml, /git diff --quiet/);
});

test('buildFundJson: generated er ISO og planter videregives', () => {
  const f = buildFundJson({ a: [[56.1, 9.5, 202510]] }, new Date('2026-12-18T03:00:00Z'));
  assert.equal(f.generated, '2026-12-18T03:00:00.000Z');
  assert.deepEqual(f.planter, { a: [[56.1, 9.5, 202510]] });
});

test('parseGeonamesDK: kun P med mindst 1000 indbyggere', () => {
  const rad = (navn, cls, pop, lat, lng) =>
    ['1', navn, navn, '', lat, lng, cls, 'PPL', 'DK', '', '', '', '', '', pop, '', '', 'Europe/Copenhagen', '2020-01-01'].join('\t');
  const tsv = [
    rad('Silkeborg', 'P', '37000', '56.16970', '9.54510'),
    rad('Lillebyen', 'P', '500', '55.0', '10.0'),
    rad('Bakken', 'H', '5000', '55.5', '10.5'),
  ].join('\n');
  assert.deepEqual(parseGeonamesDK(tsv), [{ navn: 'Silkeborg', lat: 56.1697, lng: 9.5451 }]);
});

test('parseDanskeNavne: foretrukket dansk navn, ellers første brugbare danske navn', () => {
  const rad = (gid, lang, navn, pref = '', kort = '', koll = '', hist = '') =>
    ['9', gid, lang, navn, pref, kort, koll, hist, '', ''].join('\t');
  const tsv = [
    rad('100', 'en', 'Copenhagen'),
    rad('100', 'da', 'København'),
    rad('200', 'da', 'Århus', '', '', '', '1'),
    rad('200', 'da', 'Aarhus', '1'),
    rad('300', 'da', 'Glostrup Kommune'),
    rad('400', 'da', 'Højer Sogn'),
    rad('400', 'da', 'Højer'),
    rad('500', 'da', 'Smørum', '', '1', '1'),
    rad('600', 'da', 'Tåstrup'),
    rad('600', 'da', 'Taastrup', '1'),
  ].join('\n');
  const m = parseDanskeNavne(tsv);
  assert.equal(m.get('100'), 'København');
  assert.equal(m.get('200'), 'Aarhus');
  assert.equal(m.has('300'), false);
  assert.equal(m.get('400'), 'Højer');
  assert.equal(m.has('500'), false);
  assert.equal(m.get('600'), 'Taastrup');
});

test('parseGeonamesDK: bruger det danske navn, når det findes', () => {
  const rad = (gid, navn, pop, lat, lng) =>
    [gid, navn, navn, '', lat, lng, 'P', 'PPL', 'DK', '', '', '', '', '', pop, '', '', 'Europe/Copenhagen', '2020-01-01'].join('\t');
  const tsv = [rad('100', 'Copenhagen', '1153615', '55.67594', '12.56553'), rad('7', 'Silkeborg', '37000', '56.1697', '9.5451')].join('\n');
  const r = parseGeonamesDK(tsv, new Map([['100', 'København']]));
  assert.deepEqual(r.map((b) => b.navn), ['København', 'Silkeborg']);
});

test('hentMedGenforsøg: venter og prøver én gang igen ved HTTP 429', async () => {
  const svar = [{ ok: false, status: 429, headers: new Headers({ 'retry-after': '7' }) }, { ok: true, status: 200 }];
  const kald = [];
  const ventet = [];
  const res = await hentMedGenforsøg('https://commons.wikimedia.org/x', {
    hent: async (url) => { kald.push(url); return svar.shift(); },
    vent: async (ms) => { ventet.push(ms); },
  });
  assert.equal(res.status, 200);
  assert.equal(kald.length, 2);
  assert.deepEqual(ventet, [7000]);
});

test('hentMedGenforsøg: giver op efter andet 429 og venter 30 s, når Retry-After mangler', async () => {
  const ventet = [];
  const res = await hentMedGenforsøg('https://commons.wikimedia.org/x', {
    hent: async () => ({ ok: false, status: 429, headers: new Headers() }),
    vent: async (ms) => { ventet.push(ms); },
  });
  assert.equal(res.status, 429);
  assert.deepEqual(ventet, [30000]);
});

test('billedUrl: foretrækker Commons-thumbnail frem for originalen', () => {
  const svar = (ii) => ({ query: { pages: { 1: { imageinfo: [ii] } } } });
  const orig = 'https://upload.wikimedia.org/wikipedia/commons/4/47/x.jpg';
  const thumb = 'https://upload.wikimedia.org/wikipedia/commons/thumb/4/47/x.jpg/1280px-x.jpg';
  assert.equal(billedUrl(svar({ url: orig, thumburl: thumb })), thumb);
  const nyThumb = 'https://thumb.wikimedia.org/wikipedia/commons/thumb/4/47/x.jpg/1280px-x.jpg';
  assert.equal(billedUrl(svar({ url: orig, thumburl: nyThumb })), nyThumb);
  assert.equal(billedUrl(svar({ url: orig })), orig);
  assert.equal(billedUrl(svar({})), null);
  assert.throws(() => billedUrl(svar({ url: 'https://example.com/x.jpg' })), /Uventet billedvært/);
});

test('hentMedGenforsøg: venter højst 120 s, selv om Retry-After er længere', async () => {
  const svar = [{ ok: false, status: 429, headers: new Headers({ 'retry-after': '3600' }) }, { ok: true, status: 200 }];
  const ventet = [];
  const res = await hentMedGenforsøg('https://commons.wikimedia.org/x', {
    hent: async () => svar.shift(),
    vent: async (ms) => { ventet.push(ms); },
  });
  assert.equal(res.status, 200);
  assert.deepEqual(ventet, [120000]);
});
