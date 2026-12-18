// Ruter og fanebjælken: Facts er ikke længere en fane; gamle #/facts-links lander på forsiden.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseRoute, renderNav } from '../src/ui/nav.js';

test('parseRoute: #/facts findes ikke længere og giver forsiden', () => {
  assert.equal(parseRoute('#/facts').name, 'forside');
  assert.equal(parseRoute('#/facts/').name, 'forside');
});

test('parseRoute: de fire faners ruter virker stadig', () => {
  assert.equal(parseRoute('#/').name, 'forside');
  assert.equal(parseRoute('#/mine').name, 'mine');
  assert.equal(parseRoute('#/opskrifter').name, 'opskrifter');
  assert.equal(parseRoute('#/viser').name, 'viser');
});

test('renderNav: fire faner med ikoner, uden Facts', () => {
  const html = renderNav(parseRoute('#/'));
  const faner = [...html.matchAll(/<a class="fane[^"]*" href="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(faner, ['#/', '#/mine', '#/opskrifter', '#/viser']);
  for (const tekst of ['Nær mig', 'Mine fund', 'Opskrifter', 'Viser']) assert.ok(html.includes(tekst), tekst);
  assert.ok(!html.includes('Facts'));
  assert.ok(!html.includes('#/facts'));
  assert.equal((html.match(/<svg [^>]*aria-hidden="true"/g) ?? []).length, 4);
  assert.ok(html.includes('aria-label="Faner"'));
});

test('renderNav: den aktive fane har aria-current, også på undersider', () => {
  const aktiv = (hash) => /<a class="fane er-aktiv" href="([^"]+)" aria-current="page"/.exec(renderNav(parseRoute(hash)))?.[1];
  assert.equal(aktiv('#/'), '#/');
  assert.equal(aktiv('#/plante/slaaen'), '#/');
  assert.equal(aktiv('#/facts'), '#/');
  assert.equal(aktiv('#/delt?p=x'), '#/mine');
  assert.equal(aktiv('#/opskrift/slaaen-snaps'), '#/opskrifter');
  assert.equal(aktiv('#/vise/x'), '#/viser');
  assert.equal((renderNav(parseRoute('#/mine')).match(/aria-current/g) ?? []).length, 1);
});
