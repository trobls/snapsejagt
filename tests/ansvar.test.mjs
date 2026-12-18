import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderFirstRun, ANSVARSFRASKRIVELSE } from '../src/ui/firstRun.js';

test('velkomsten viser ansvarsfraskrivelsen', () => {
  assert.match(ANSVARSFRASKRIVELSE, /eget ansvar/);
  assert.ok(renderFirstRun().includes(ANSVARSFRASKRIVELSE));
  assert.match(renderFirstRun(), /<input type="checkbox" id="velkomst-vis-ikke">\s*Vis ikke igen/);
  assert.doesNotMatch(ANSVARSFRASKRIVELSE, /[<>&"']/);
});
