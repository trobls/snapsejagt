import { test } from 'node:test';
import assert from 'node:assert/strict';
import { thinFinds, nearestFinds } from '../src/core/finds.js';
import { factOfTheDay } from '../src/core/facts.js';

test('thinFinds: to fund 200 m fra hinanden giver ét, det nyeste', () => {
  const r = thinFinds([[56.1680, 9.5410, 202301], [56.1690, 9.5420, 202405]]);
  assert.equal(r.length, 1);
  assert.equal(r[0][2], 202405);
});

test('thinFinds: fund 3 km fra hinanden bevares begge', () => {
  const r = thinFinds([[56.168, 9.541, 202301], [56.195, 9.541, 202405]]);
  assert.equal(r.length, 2);
});

test('thinFinds: koordinater afrundes til 3 decimaler', () => {
  const r = thinFinds([[56.16849, 9.54151, 202301]]);
  assert.deepEqual(r, [[56.168, 9.542, 202301]]);
});

test('thinFinds: tom liste', () => {
  assert.deepEqual(thinFinds([]), []);
});

test('nearestFinds: sorteret efter afstand, begrænset af limit, med retning', () => {
  const pos = { lat: 56.0, lng: 9.0 };
  const finds = [[56.0, 9.1, 202501], [56.01, 8.985, 202510], [56.05, 9.0, 202401]];
  const r = nearestFinds(finds, pos, 2);
  assert.equal(r.length, 2);
  assert.equal(r[0].retning, 'NV');
  assert.equal(r[0].yyyymm, 202510);
  assert.ok(r[0].distanceM < r[1].distanceM);
  assert.equal(typeof r[0].bearingDeg, 'number');
  assert.equal(r[0].lat, 56.01);
});

test('nearestFinds: standard limit 5 og tomt input', () => {
  const pos = { lat: 56, lng: 9 };
  const finds = Array.from({ length: 8 }, (_, i) => [56 + i * 0.01, 9, 202501]);
  assert.equal(nearestFinds(finds, pos).length, 5);
  assert.deepEqual(nearestFinds([], pos), []);
});

test('factOfTheDay: dag 0 er første, derefter fremad og med rundt', () => {
  const f = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
  assert.equal(factOfTheDay(f, new Date(2026, 0, 1)).id, 'a');
  assert.equal(factOfTheDay(f, new Date(2026, 0, 2)).id, 'b');
  assert.equal(factOfTheDay(f, new Date(2026, 0, 4)).id, 'a');
});
