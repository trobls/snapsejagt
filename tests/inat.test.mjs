import { test } from 'node:test';
import assert from 'node:assert/strict';
import { INAT_PLACE_DK, obsToCompact, incrementalUrl, assignToPlants } from '../src/core/inat.js';

test('INAT_PLACE_DK er Danmark (8051)', () => {
  assert.equal(INAT_PLACE_DK, 8051);
});

test('incrementalUrl: kun arts-id\'er, Danmark og tidspunkt, aldrig koordinater', () => {
  const url = incrementalUrl([1, 2], '2026-12-01T00:00:00Z');
  assert.match(url, /taxon_id=1,2(&|$)/);
  assert.match(url, /place_id=8051(&|$)/);
  assert.doesNotMatch(url, /lat|lng/);
  assert.equal(
    url,
    'https://api.inaturalist.org/v2/observations?taxon_id=1,2&place_id=8051&quality_grade=research' +
      '&created_d1=2026-12-01T00:00:00Z&per_page=200&order_by=id&order=asc&id_above=0' +
      '&fields=id,created_at,observed_on,geojson,positional_accuracy,obscured,taxon.id,taxon.ancestor_ids',
  );
});

test('incrementalUrl: id_above kommer med', () => {
  assert.match(incrementalUrl([7], '2026-12-01T00:00:00Z', 4711), /&id_above=4711&/);
});

const obs = (id, taxonId, ancestors, lng = 9.5412, lat = 56.1678) => ({
  id,
  geojson: { coordinates: [lng, lat] },
  observed_on: '2026-12-10',
  taxon: { id: taxonId, ancestor_ids: ancestors },
});

test('assignToPlants: matcher på taxon.id og på ancestor_ids (slægter som gran)', () => {
  const plants = [
    { id: 'slaaen', inatTaxonId: 55811 },
    { id: 'gran', inatTaxonId: 63573 },
    { id: 'kommen', inatTaxonId: null },
  ];
  const r = assignToPlants([obs(1, 55811, [1, 2]), obs(2, 99999, [1, 63573, 99999])], plants);
  assert.deepEqual(r, { slaaen: [[56.168, 9.541, 202612]], gran: [[56.168, 9.541, 202612]] });
});

test('assignToPlants: én observation kan tælle for flere planter (hyben og rose deler Rosa)', () => {
  const plants = [
    { id: 'rose', inatTaxonId: 53438 },
    { id: 'hyben', inatTaxonId: 53438 },
  ];
  const r = assignToPlants([obs(1, 123, [53438, 123])], plants);
  assert.deepEqual(Object.keys(r).sort(), ['hyben', 'rose']);
});

test('assignToPlants: ubrugelige observationer og manglende taxon springes over', () => {
  const plants = [{ id: 'slaaen', inatTaxonId: 55811 }];
  const r = assignToPlants(
    [{ ...obs(1, 55811, []), obscured: true }, { ...obs(2, 55811, []), taxon: undefined }, null],
    plants,
  );
  assert.deepEqual(r, {});
});

test('obsToCompact: afviser positional_accuracy 5000 og måned uden for 1..12', () => {
  const base = { geojson: { coordinates: [9.5412, 56.1678] }, observed_on: '2025-10-03' };
  assert.equal(obsToCompact({ ...base, positional_accuracy: 5000 }), null);
  assert.equal(obsToCompact({ ...base, observed_on: '2025-13-01' }), null);
  assert.deepEqual(obsToCompact(base), [56.168, 9.541, 202510]);
});

// Et rigtigt v2-svar (2 fund, hentet 2026-12-18 med kun arts-id'er og place_id=8051), let forkortet.
const V2_SVAR = {
  total_results: 22, page: 1, per_page: 2,
  results: [
    {
      uuid: 'fe9c815f-8960-4fdb-a54d-e2be37b78e6a', id: 412171797, created_at: '2026-11-01T14:23:54+01:00',
      observed_on: '2026-11-01', geojson: { coordinates: [10.717925, 56.5167583333], type: 'Point' },
      positional_accuracy: 4, obscured: false,
      taxon: { id: 167993, ancestor_ids: [48460, 47126, 211194, 47125, 47124, 47132, 47148, 415343, 922173, 53438, 1607579, 1511488, 167993] },
    },
    {
      uuid: '333f0ade-56dc-45f1-8f52-c3b36643ab7d', id: 618940, created_at: '2014-04-11T11:29:46+02:00',
      observed_on: '2014-04-11', geojson: { coordinates: [12.512698, 55.71969], type: 'Point' },
      positional_accuracy: null, obscured: false,
      taxon: { id: 55811, ancestor_ids: [48460, 47126, 211194, 47125, 47124, 47132, 47148, 922110, 922113, 47351, 886531, 1205922, 55811] },
    },
  ],
};

test('v2-svar: obsToCompact læser [lng, lat] og observed_on', () => {
  assert.deepEqual(obsToCompact(V2_SVAR.results[0]), [56.517, 10.718, 202611]);
  assert.deepEqual(obsToCompact(V2_SVAR.results[1]), [55.72, 12.513, 201404]);
});

test('v2-svar: assignToPlants fordeler på slåen og på alle planter med Rosa', () => {
  const plants = [
    { id: 'slaaen', inatTaxonId: 55811 },
    { id: 'rose', inatTaxonId: 53438 },
    { id: 'hyben', inatTaxonId: 53438 },
  ];
  assert.deepEqual(assignToPlants(V2_SVAR.results, plants), {
    rose: [[56.517, 10.718, 202611]],
    hyben: [[56.517, 10.718, 202611]],
    slaaen: [[55.72, 12.513, 201404]],
  });
});

test('v2-svar: afvisningsreglerne gælder stadig (usikkerhed, sløret, måned)', () => {
  const [o] = V2_SVAR.results;
  assert.equal(obsToCompact({ ...o, positional_accuracy: 1001 }), null);
  assert.equal(obsToCompact({ ...o, obscured: true }), null);
  assert.equal(obsToCompact({ ...o, observed_on: '2026-00-01' }), null);
  assert.equal(obsToCompact({ ...o, geojson: null }), null);
});
