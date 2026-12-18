import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  partStatus, plantStatus, MAANED_NAVN, MAANED_KORT, STATUS_LABEL,
} from '../src/core/season.js';

const d = (y, m, dag) => new Date(y, m - 1, dag);

test('løb [10,11,12]', () => {
  const m = [10, 11, 12];
  assert.equal(partStatus(m, d(2026, 12, 18)), 'SIDSTE_CHANCE');
  assert.equal(partStatus(m, d(2026, 11, 15)), 'NU');
  assert.equal(partStatus(m, d(2026, 12, 10)), 'SIDSTE_CHANCE'); // 21 dage
  assert.equal(partStatus(m, d(2026, 12, 9)), 'NU'); // 22 dage
  assert.equal(partStatus(m, d(2026, 9, 5)), 'SNART');
  assert.equal(partStatus(m, d(2026, 7, 1)), 'UDE');
});

test('løb over nytår [11,12,1]', () => {
  const m = [11, 12, 1];
  assert.equal(partStatus(m, d(2026, 12, 31)), 'NU');
  assert.equal(partStatus(m, d(2027, 1, 1)), 'NU'); // 30 dage tilbage
  assert.equal(partStatus(m, d(2027, 1, 15)), 'SIDSTE_CHANCE'); // 16 dage
  assert.equal(partStatus(m, d(2026, 10, 5)), 'SNART');
  assert.equal(partStatus(m, d(2026, 6, 1)), 'UDE');
});

test('skudår, løb [2]', () => {
  assert.equal(partStatus([2], d(2028, 2, 8)), 'SIDSTE_CHANCE');
  assert.equal(partStatus([2], d(2028, 2, 7)), 'NU');
  assert.equal(partStatus([2], d(2027, 2, 7)), 'SIDSTE_CHANCE'); // 21 dage, ikke skudår
  assert.equal(partStatus([2], d(2027, 2, 6)), 'NU');
});

test('SNART-grænsen på 31 dage', () => {
  assert.equal(partStatus([10, 11, 12], d(2026, 9, 5)), 'SNART'); // 26 dage
  assert.equal(partStatus([9, 10], d(2026, 8, 10)), 'SNART'); // 22 dage
  assert.equal(partStatus([9, 10], d(2026, 8, 1)), 'SNART'); // 31 dage
  assert.equal(partStatus([9, 10], d(2026, 7, 31)), 'UDE'); // 32 dage
});

test('SNART over nytår', () => {
  assert.equal(partStatus([1, 2], d(2026, 12, 15)), 'SNART');
});

test('alle 12 måneder giver HELE_AARET', () => {
  const alle = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
  assert.equal(partStatus(alle, d(2026, 12, 31)), 'HELE_AARET');
  assert.equal(partStatus(alle, d(2027, 1, 1)), 'HELE_AARET');
});

test('usorteret input og tomt input', () => {
  assert.equal(partStatus([12, 10, 11], d(2026, 11, 15)), 'NU');
  assert.equal(partStatus([], d(2026, 11, 15)), 'UDE');
});

const plant = {
  dele: [
    { del: 'blomst', maaneder: [5, 6], brug: '' },
    { del: 'bær', maaneder: [9, 10], brug: '' },
  ],
};

test('plantStatus vælger del med højest prioritet', () => {
  assert.deepEqual(plantStatus(plant, d(2026, 6, 20)), {
    status: 'SIDSTE_CHANCE', del: 'blomst', startMaaned: null,
  });
  assert.deepEqual(plantStatus(plant, d(2026, 8, 10)), {
    status: 'SNART', del: 'bær', startMaaned: 9,
  });
  assert.deepEqual(plantStatus(plant, d(2026, 5, 10)), {
    status: 'NU', del: 'blomst', startMaaned: null,
  });
  assert.deepEqual(plantStatus(plant, d(2026, 2, 10)), {
    status: 'UDE', del: null, startMaaned: null,
  });
});

test('plantStatus: SIDSTE_CHANCE slår NU, HELE_AARET slår SNART', () => {
  const p = {
    dele: [
      { del: 'rod', maaneder: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], brug: '' },
      { del: 'blad', maaneder: [7], brug: '' },
    ],
  };
  assert.equal(plantStatus(p, d(2026, 6, 20)).status, 'HELE_AARET');
  assert.equal(plantStatus(p, d(2026, 6, 20)).del, 'rod');
  const q = {
    dele: [
      { del: 'a', maaneder: [6, 7], brug: '' },
      { del: 'b', maaneder: [6], brug: '' },
    ],
  };
  assert.equal(plantStatus(q, d(2026, 6, 20)).del, 'b'); // SIDSTE_CHANCE
});

test('plantStatus: startMaaned for SNART over nytår', () => {
  const p = { dele: [{ del: 'bær', maaneder: [1, 2], brug: '' }] };
  assert.deepEqual(plantStatus(p, d(2026, 12, 15)), {
    status: 'SNART', del: 'bær', startMaaned: 1,
  });
});

test('navne og labels', () => {
  assert.equal(MAANED_NAVN[1], 'januar');
  assert.equal(MAANED_NAVN[12], 'december');
  assert.equal(MAANED_KORT[5], 'maj');
  assert.equal(MAANED_KORT[10], 'okt.');
  assert.equal(MAANED_KORT.length, 13);
  assert.deepEqual(STATUS_LABEL, {
    NU: 'NU', SIDSTE_CHANCE: 'SIDSTE CHANCE', SNART: 'SNART', HELE_AARET: 'HELE ÅRET',
  });
});
