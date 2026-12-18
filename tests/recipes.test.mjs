import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { renderRecipe } from '../src/ui/recipes.js';
import { canMakeNow } from '../src/core/recipes.js';
import { renderSong } from '../src/ui/songs.js';

const plants = [
  { id: 'a', dele: [{ del: 'bær', maaneder: [10, 11] }, { del: 'blad', maaneder: [1,2,3,4,5,6,7,8,9,10,11,12] }] },
];
const d = (s) => new Date(`${s}T12:00:00`);

test('canMakeNow: del i sæson, uden for sæson, hele året', () => {
  assert.equal(canMakeNow({ plante: 'a', del: 'bær' }, plants, d('2026-10-10')), true);
  assert.equal(canMakeNow({ plante: 'a', del: 'bær' }, plants, d('2026-10-30')), true); // sidste chance
  assert.equal(canMakeNow({ plante: 'a', del: 'bær' }, plants, d('2026-06-15')), false);
  assert.equal(canMakeNow({ plante: 'a', del: 'blad' }, plants, d('2026-06-15')), true);
});

test('canMakeNow: koebDyrk er altid med; ukendt plante eller del er ikke', () => {
  assert.equal(canMakeNow({ plante: 'a', del: 'bær', koebDyrk: true }, plants, d('2026-06-15')), true);
  assert.equal(canMakeNow({ plante: 'x', del: 'bær' }, plants, d('2026-10-10')), false);
  assert.equal(canMakeNow({ plante: 'a', del: 'rod' }, plants, d('2026-10-10')), false);
});

test('canMakeNow på rigtige data giver forskelligt antal sommer og vinter', () => {
  const l = (f) => JSON.parse(readFileSync(new URL(`../data/${f}.json`, import.meta.url), 'utf8'));
  const [r, p] = [l('recipes'), l('plants')];
  const n = (s) => r.filter((x) => canMakeNow(x, p, d(s))).length;
  assert.notEqual(n('2026-06-15'), n('2026-12-18'));
});

const rigtigeData = () => {
  const l = (f) => JSON.parse(readFileSync(new URL(`../data/${f}.json`, import.meta.url), 'utf8'));
  return { plants: l('plants'), recipes: l('recipes'), songs: l('songs') };
};

test('Opskriftssiden viser plantens "Pas på" med kildelinks (perikon)', () => {
  const data = rigtigeData();
  const plant = data.plants.find((p) => p.id === 'perikon');
  const opskrift = data.recipes.find((r) => r.plante === 'perikon');
  assert.ok(plant.pasPaa?.kilder?.length, 'perikon har pasPaa med kilder');
  const html = renderRecipe({ data, now: d('2026-12-18') }, opskrift.id);
  assert.ok(html.includes(`Pas på når du plukker ${plant.navn}`));
  assert.ok(html.includes(`id="pas-paa-plante-${opskrift.id}"`));
  for (const k of plant.pasPaa.kilder) {
    assert.ok(html.includes(`href="${k.url}"`), `kildelink mangler: ${k.url}`);
  }
});

test('Visesiden: en klassiker uden versIndsatAfEjer viser ingen vers, med flaget gør den', () => {
  const klassiker = {
    id: 'k', type: 'klassiker', titel: 'K', melodi: 'M', vers: ['Første vers', 'Andet vers'],
    historie: 'h', hvornaar: 'nu', tekstLink: { url: 'https://example.com/k', navn: 'Eks' },
  };
  const state = (s) => ({ data: { songs: [s], plants: [], recipes: [] } });
  const uden = renderSong(state(klassiker), 'k');
  assert.ok(!uden.includes('class="vers"'));
  assert.ok(!uden.includes('Første vers'));
  const med = renderSong(state({ ...klassiker, versIndsatAfEjer: true }), 'k');
  assert.ok(med.includes('<p class="vers">Første vers</p>'));
});
