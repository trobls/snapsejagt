import { test } from 'node:test';
import assert from 'node:assert/strict';
import { homeList, soonList } from '../src/core/ranking.js';

const del = (maaneder) => [{ del: 'bær', maaneder, brug: 'x' }];
const plants = [
  { id: 'hele', navn: 'Hele', kunKoebDyrk: false, dele: del([1,2,3,4,5,6,7,8,9,10,11,12]) },
  { id: 'nu-uden', navn: 'Nuuden', kunKoebDyrk: false, dele: del([10,11,12,1,2]) },
  { id: 'koeb', navn: 'Koeb', kunKoebDyrk: true, dele: del([1,2,3,4,5,6,7,8,9,10,11,12]) },
  { id: 'sc', navn: 'Sc', kunKoebDyrk: false, dele: del([10,11,12]) },
  { id: 'nu-med-fund', navn: 'Nufund', kunKoebDyrk: false, dele: del([10,11,12,1,2]) },
];
const pos = { lat: 56.0, lng: 9.0 };
const fund = {
  'nu-med-fund': [[56.01, 8.985, 202510]],
  'nu-uden': [[56.07, 9.0, 202510]], // ca. 8 km væk
  sc: [[57.5, 10, 202501]],
};
const date = new Date(2026, 11, 18);
const ids = (l) => l.map((r) => r.plant.id);

test('homeList med placering: grupper og fund først', () => {
  const l = homeList(plants, fund, pos, date);
  assert.deepEqual(ids(l), ['sc', 'nu-med-fund', 'nu-uden', 'hele']);
  const mf = l.find((r) => r.plant.id === 'nu-med-fund');
  assert.equal(mf.nearest.retning, 'NV');
  assert.equal(mf.status.status, 'NU');
  assert.equal(l.find((r) => r.plant.id === 'nu-uden').nearest, null);
});

test('homeList uden placering: samme grupper, alfabetisk, nearest null', () => {
  const l = homeList(plants, fund, null, date);
  assert.deepEqual(ids(l), ['sc', 'nu-med-fund', 'nu-uden', 'hele']);
  assert.ok(l.every((r) => r.nearest === null));
});

test('homeList: plante uden fund i fundByPlant klares', () => {
  const l = homeList(plants, {}, pos, date);
  assert.ok(l.every((r) => r.nearest === null));
});

test('homeList: nærmeste fund først inden for gruppe', () => {
  const ps = [
    { id: 'a', navn: 'A', kunKoebDyrk: false, dele: del([10, 11, 12, 1, 2]) },
    { id: 'b', navn: 'B', kunKoebDyrk: false, dele: del([10, 11, 12, 1, 2]) },
    { id: 'c', navn: 'C', kunKoebDyrk: false, dele: del([10, 11, 12, 1, 2]) },
  ];
  const f = { a: [[56.03, 9.0, 202501]], b: [[56.01, 9.0, 202501]] };
  assert.deepEqual(ids(homeList(ps, f, pos, date)), ['b', 'a', 'c']);
});

test('soonList: kun SNART, aldrig køb/dyrk, sorteret efter dage til start', () => {
  const ps = [
    { id: 'jan', navn: 'Cc', kunKoebDyrk: false, dele: del([1]) },
    { id: 'koeb', navn: 'K', kunKoebDyrk: true, dele: del([1]) },
    { id: 'nu', navn: 'Nu', kunKoebDyrk: false, dele: del([12]) },
    { id: 'jan2', navn: 'Bbb', kunKoebDyrk: false, dele: del([1, 2]) },
  ];
  const l = soonList(ps, date);
  assert.deepEqual(l.map((r) => r.plant.id), ['jan2', 'jan']);
  assert.equal(l[0].startMaaned, 1);
  assert.deepEqual(soonList(plants, date), []);
});
