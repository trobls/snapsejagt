// Plantesidens direkte links til opskrifterne.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { renderPlant } from '../src/ui/plant.js';

const laes = (navn) => JSON.parse(readFileSync(new URL(`../data/${navn}.json`, import.meta.url), 'utf8'));
const data = { plants: laes('plants'), recipes: laes('recipes'), songs: laes('songs'), fund: { planter: {} } };
const state = (over = {}) => ({ data: { ...data, ...over }, pos: null, locStatus: 'ukendt', now: new Date(2026, 11, 18, 12), mine: [] });

test('hver plante linker direkte til alle sine opskrifter, før "Sådan finder du den selv"', () => {
  for (const plant of data.plants) {
    const html = renderPlant(state(), plant.id);
    const egne = data.recipes.filter((r) => r.plante === plant.id);
    assert.ok(egne.length > 0, plant.id);
    for (const r of egne) {
      const sted = html.indexOf(`class="dagens" href="#/opskrift/${encodeURIComponent(r.id)}"`);
      assert.ok(sted > 0 && sted < html.indexOf('id="sektion-find-selv"'), `${plant.id}: ${r.id}`);
    }
    assert.equal(html.split('href="#/opskrift/').length - 1, egne.length, plant.id);
  }
});

test('uden opskrifter og vise er sektionen væk, og fjendtlig tekst escapes', () => {
  assert.ok(!renderPlant(state({ recipes: [], songs: [] }), 'slaaen').includes('sektion-opskrifter'));
  const ond = '"><img src=x onerror=alert(1)>';
  const html = renderPlant(state({ recipes: [{ id: ond, plante: 'slaaen', navn: ond, smag: ond, maengde: ond, traekketid: ond }] }), 'slaaen');
  assert.ok(!html.includes('<img src=x'));
});
