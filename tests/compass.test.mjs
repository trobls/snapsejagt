import { test } from 'node:test';
import assert from 'node:assert/strict';
import { headingFromEvent, arrowRotation, compassMode, DEKLINATION_DK } from '../src/core/compass.js';

test('deklination er 4 grader øst', () => assert.equal(DEKLINATION_DK, 4));

test('headingFromEvent: iOS, absolut alpha og ugyldige hændelser', () => {
  assert.equal(headingFromEvent({ webkitCompassHeading: 350 }), 354);
  assert.equal(headingFromEvent({ webkitCompassHeading: 358 }), 2);
  assert.equal(headingFromEvent({ absolute: true, alpha: 90 }), 274);
  assert.equal(headingFromEvent({ absolute: true, alpha: 0 }), 4);
  assert.equal(headingFromEvent({ alpha: 90 }), null);
  assert.equal(headingFromEvent({ absolute: true, alpha: null }), null);
  assert.equal(headingFromEvent({}), null);
});

test('arrowRotation ligger i [0, 360)', () => {
  assert.equal(arrowRotation(10, 350), 20);
  assert.equal(arrowRotation(350, 10), 340);
  assert.equal(arrowRotation(90, 90), 0);
});

test('compassMode', () => {
  const ok = { supported: true, permission: 'granted', lastEventAgoMs: 100, accuracy: 10 };
  assert.equal(compassMode(ok), 'kompas');
  assert.equal(compassMode({ ...ok, permission: 'na', accuracy: undefined }), 'kompas');
  assert.equal(compassMode({ ...ok, permission: 'denied' }), 'nord-op');
  assert.equal(compassMode({ ...ok, lastEventAgoMs: 3000 }), 'nord-op');
  assert.equal(compassMode({ ...ok, lastEventAgoMs: null }), 'nord-op');
  assert.equal(compassMode({ ...ok, supported: false }), 'nord-op');
  assert.equal(compassMode({ ...ok, accuracy: 30 }), 'nord-op');
  assert.equal(compassMode({ ...ok, accuracy: -1 }), 'nord-op');
  assert.equal(compassMode({ ...ok, permission: 'prompt', lastEventAgoMs: null }), 'spoerg');
});
