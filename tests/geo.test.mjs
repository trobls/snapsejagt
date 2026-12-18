import { test } from 'node:test';
import assert from 'node:assert/strict';
import { distanceM, bearingDeg, compass8, formatDistance, nearestTown } from '../src/core/geo.js';

test('distanceM: København til Aarhus er ca. 157 km', () => {
  const d = distanceM({ lat: 55.6761, lng: 12.5683 }, { lat: 56.1629, lng: 10.2039 });
  assert.ok(Math.abs(d - 157000) < 1000, `fik ${d}`);
});

test('distanceM: samme punkt er 0', () => {
  assert.equal(distanceM({ lat: 56, lng: 10 }, { lat: 56, lng: 10 }), 0);
});

test('bearingDeg: nord og øst', () => {
  assert.ok(Math.abs(bearingDeg({ lat: 56, lng: 10 }, { lat: 57, lng: 10 })) < 0.01);
  assert.ok(Math.abs(bearingDeg({ lat: 56, lng: 10 }, { lat: 56, lng: 11 }) - 89.6) < 0.5);
});

test('bearingDeg: altid i [0, 360)', () => {
  const b = bearingDeg({ lat: 56, lng: 10 }, { lat: 56, lng: 9 });
  assert.ok(b >= 0 && b < 360);
  assert.ok(Math.abs(b - 270.4) < 0.5);
  const s = bearingDeg({ lat: 57, lng: 10 }, { lat: 56, lng: 10 });
  assert.ok(Math.abs(s - 180) < 0.01);
});

test('compass8', () => {
  assert.equal(compass8(0), 'N');
  assert.equal(compass8(22.4), 'N');
  assert.equal(compass8(22.5), 'NØ');
  assert.equal(compass8(315), 'NV');
  assert.equal(compass8(359), 'N');
  assert.equal(compass8(180), 'S');
  assert.equal(compass8(90), 'Ø');
  assert.equal(compass8(225), 'SV');
  assert.equal(compass8(270), 'V');
  assert.equal(compass8(135), 'SØ');
  assert.equal(compass8(-45), 'NV');
  assert.equal(compass8(360), 'N');
});

test('formatDistance', () => {
  assert.equal(formatDistance(30), '30 m');
  assert.equal(formatDistance(612), '600 m');
  assert.equal(formatDistance(975), '1,0 km');
  assert.equal(formatDistance(1820), '1,8 km');
  assert.equal(formatDistance(12400), '12 km');
});

test('formatDistance: afrunding og grænser', () => {
  assert.equal(formatDistance(0), '0 m');
  assert.equal(formatDistance(94), '90 m');
  assert.equal(formatDistance(96), '100 m');
  assert.equal(formatDistance(130), '150 m');
  assert.equal(formatDistance(9960), '10 km');
  assert.equal(formatDistance(9940), '9,9 km');
  assert.equal(formatDistance(1000), '1,0 km');
});

const towns = [
  { navn: 'Silkeborg', lat: 56.17, lng: 9.55 },
  { navn: 'Aarhus', lat: 56.1629, lng: 10.2039 },
];

test('nearestTown finder nærmeste by', () => {
  const t = nearestTown({ lat: 56.17, lng: 9.55 }, towns);
  assert.equal(t.navn, 'Silkeborg');
  assert.equal(t.distanceM, 0);
});

test('nearestTown: Nordsøen giver null', () => {
  assert.equal(nearestTown({ lat: 55.0, lng: 3.0 }, towns), null);
});

test('nearestTown: respekterer maxKm og tom liste', () => {
  const pos = { lat: 56.17, lng: 9.7 }; // ca. 9 km fra Silkeborg
  assert.equal(nearestTown(pos, towns, 5), null);
  assert.equal(nearestTown(pos, towns, 25).navn, 'Silkeborg');
  assert.equal(nearestTown(pos, []), null);
});
