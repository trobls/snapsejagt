import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mapsUrl } from '../src/core/mapsUrl.js';

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';
const IPAD = 'Mozilla/5.0 (iPad; CPU OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1';
const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15';
const ANDROID = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';
const WINDOWS = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const punkt = { lat: 56.168, lng: 9.541 };

test('mapsUrl: iPhone giver Apple Kort', () => {
  assert.equal(mapsUrl(punkt, IPHONE), 'https://maps.apple.com/?daddr=56.168,9.541');
});

test('mapsUrl: iPad og Mac giver også Apple Kort', () => {
  assert.equal(mapsUrl(punkt, IPAD), 'https://maps.apple.com/?daddr=56.168,9.541');
  assert.equal(mapsUrl(punkt, MAC), 'https://maps.apple.com/?daddr=56.168,9.541');
});

test('mapsUrl: Android giver Google Maps', () => {
  assert.equal(mapsUrl(punkt, ANDROID), 'https://www.google.com/maps/dir/?api=1&destination=56.168,9.541');
});

test('mapsUrl: andre og manglende user agents giver Google Maps', () => {
  assert.equal(mapsUrl(punkt, WINDOWS), 'https://www.google.com/maps/dir/?api=1&destination=56.168,9.541');
  assert.equal(mapsUrl(punkt, ''), 'https://www.google.com/maps/dir/?api=1&destination=56.168,9.541');
  assert.equal(mapsUrl(punkt, undefined), 'https://www.google.com/maps/dir/?api=1&destination=56.168,9.541');
});

test('mapsUrl: punktum som decimaltegn, også med negative tal og heltal', () => {
  assert.equal(mapsUrl({ lat: 55.5, lng: -0.25 }, ANDROID), 'https://www.google.com/maps/dir/?api=1&destination=55.5,-0.25');
  assert.equal(mapsUrl({ lat: 56, lng: 10 }, IPHONE), 'https://maps.apple.com/?daddr=56,10');
  assert.doesNotMatch(mapsUrl(punkt, IPHONE), /\d,\d{3},/);
});
