// Kortet: mål fra adressen, hvilke punkter der tegnes, og siden for et ukendt plante-id.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseMapTarget, mapTargetQuery, shareFra } from '../src/core/myFinds.js';
import { mapPoints } from '../src/core/finds.js';
import { renderMap } from '../src/ui/map.js';

test('parseMapTarget: to tal i Danmark giver målet (afrundet til 5 decimaler)', () => {
  assert.deepEqual(parseMapTarget('maal=56.17,9.55'), { lat: 56.17, lng: 9.55 });
  assert.deepEqual(parseMapTarget('?maal=55.72,12.513'), { lat: 55.72, lng: 12.513 });
  assert.deepEqual(parseMapTarget('maal=56.1234567,9.5'), { lat: 56.12346, lng: 9.5 });
  assert.deepEqual(parseMapTarget('maal=56.17%2C9.55'), { lat: 56.17, lng: 9.55 });
});

test('parseMapTarget: fjendtligt eller ødelagt input giver null', () => {
  const daarlige = [
    undefined, null, '', 'maal=', 'maal=56.17', 'maal=56.17,9.55,1', 'maal=1,1', 'maal=9.55,56.17',
    'maal=56.17,9.55<script>', 'maal=<img src=x>,9.5', 'maal=NaN,9.5', 'maal=Infinity,9.5', 'maal=5.617e1,9.55',
    'maal= 56.17,9.55', 'maal=56.17,+9.55', 'maal=0x38,9.5', 'p=slaaen&lat=56.17&lng=9.55',
    `maal=56.17,9.55&x=${'a'.repeat(300)}`, 'maal=-56.17,9.55', 'maal=58.5,9.55', 'maal=56.17,16',
  ];
  for (const q of daarlige) assert.equal(parseMapTarget(q), null, String(q));
});

test('mapTargetQuery: kun endelige tal, og den kan læses igen', () => {
  assert.equal(mapTargetQuery({ lat: 56.17123, lng: 9.55 }), 'maal=56.17123,9.55');
  assert.deepEqual(parseMapTarget(mapTargetQuery({ lat: 56.171234, lng: 9.55 })), { lat: 56.17123, lng: 9.55 });
  assert.equal(mapTargetQuery({ lat: NaN, lng: 9.5 }), '');
  assert.equal(mapTargetQuery(null), '');
});

test('mapPoints: registrerede og egne fund for planten, hver for sig', () => {
  const planter = { slaaen: [[56.1, 9.5, 202510], [56.2, 9.6, 202409]], rose: [[55, 12, 202501]] };
  const mine = [
    { id: 'a', plante: 'slaaen', lat: 56.17, lng: 9.55, dato: '2026-12-18', note: '', kilde: 'egen' },
    { id: 'b', plante: 'rose', lat: 55.1, lng: 12.1, dato: '2026-12-18', note: '', kilde: 'egen' },
    { id: 'c', plante: 'slaaen', lat: 56.3, lng: 9.7, dato: '2026-11-01', note: '', kilde: 'delt', fra: 'Ib' },
  ];
  const { inat, egne } = mapPoints(planter, mine, 'slaaen');
  assert.deepEqual(inat, [{ lat: 56.1, lng: 9.5, yyyymm: 202510 }, { lat: 56.2, lng: 9.6, yyyymm: 202409 }]);
  assert.deepEqual(egne.map((f) => f.id), ['a', 'c']);
});

test('mapPoints: prototype-nøgler, ugyldige poster og manglende data giver ingen punkter', () => {
  const planter = { slaaen: [[56.1, 9.5, 202510], null, ['x', 9.5, 1], [NaN, 9, 1], 'streng'] };
  for (const id of ['constructor', '__proto__', 'toString', 'hasOwnProperty']) {
    assert.deepEqual(mapPoints(planter, [], id), { inat: [], egne: [] }, id);
  }
  assert.deepEqual(mapPoints(planter, [], 'slaaen').inat, [{ lat: 56.1, lng: 9.5, yyyymm: 202510 }]);
  assert.deepEqual(mapPoints(null, null, 'slaaen'), { inat: [], egne: [] });
  assert.deepEqual(mapPoints('slaaen', undefined, '0'), { inat: [], egne: [] });
  assert.deepEqual(mapPoints({ slaaen: 'ikke en liste' }, [], 'slaaen').inat, []);
  const mine = [null, 7, { plante: 'slaaen', lat: 'x', lng: 9 }, { plante: 'slaaen', lat: 56, lng: Infinity }];
  assert.deepEqual(mapPoints({}, mine, 'slaaen').egne, []);
});

test('shareFra: et gemt delt fund beholder afsenderen; egne fund får dit navn', () => {
  assert.equal(shareFra({ kilde: 'delt', fra: 'Ib' }, 'Mette'), 'Ib');
  assert.equal(shareFra({ kilde: 'delt' }, 'Mette'), '');
  assert.equal(shareFra({ kilde: 'egen' }, 'Mette'), 'Mette');
});

const plant = { id: 'slaaen', navn: 'Slåen', latin: 'Prunus spinosa', dele: [], foto: { fil: 'x.webp' } };
const lavState = () => ({
  data: { plants: [plant], fund: { planter: { slaaen: [[56.1, 9.5, 202510]] } } },
  mine: [{ id: 'a', plante: 'slaaen', lat: 56.17, lng: 9.55, dato: '2026-12-18', note: '', kilde: 'egen' }],
  pos: null,
  locStatus: 'ukendt',
});

test('renderMap: ukendt plante-id (også prototype-nøgler) giver plantesidens "Ukendt plante" og intet kort', () => {
  for (const id of ['ukendt', 'constructor', '__proto__', 'toString']) {
    const html = renderMap(lavState(), id);
    assert.ok(html.includes('Ukendt plante'), id);
    assert.ok(!html.includes('id="kort"'), id);
  }
});

test('renderMap: tæller egne fund, og målet nævnes kun, når det er gyldigt', () => {
  const html = renderMap(lavState(), 'slaaen');
  assert.ok(html.includes('1 registrerede fund · 1 eget fund i gult'));
  assert.ok(html.includes('id="kort"'));
  assert.ok(!html.includes('kort-maal'));
  assert.ok(renderMap(lavState(), 'slaaen', 'maal=56.17,9.55').includes('kort-maal'));
  const fjendtlig = renderMap(lavState(), 'slaaen', 'maal=56.17,9.55"><script>alert(1)</script>');
  assert.ok(!fjendtlig.includes('<script'));
  assert.ok(!fjendtlig.includes('kort-maal'));
});
