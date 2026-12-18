import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { renderSongList, renderSong } from '../src/ui/songs.js';

const songs = JSON.parse(readFileSync(new URL('../data/songs.json', import.meta.url), 'utf8'));

test('Viser-fanen: Klassikerne står før vores egne viser', () => {
  const html = renderSongList({ data: { songs } });
  const klassikere = html.indexOf('Klassikerne');
  const egne = html.indexOf('Vores egne viser');
  assert.ok(klassikere !== -1 && egne !== -1, 'begge overskrifter vises');
  assert.ok(klassikere < egne, 'Klassikerne skal stå først');
  // Hver klassiker står over den første af vores egne viser.
  const foersteNy = Math.min(...songs.filter((s) => s.type === 'ny').map((s) => html.indexOf(`#/vise/${s.id}"`)));
  for (const s of songs.filter((x) => x.type === 'klassiker')) {
    const i = html.indexOf(`#/vise/${s.id}"`);
    assert.ok(i !== -1 && i < egne && i < foersteNy, `klassikeren "${s.id}" skal stå før vores egne viser`);
  }
});

test('Visesiden (perikon): henviser til »Pas på« på opskriften, før man smager', () => {
  const l = (f) => JSON.parse(readFileSync(new URL(`../data/${f}.json`, import.meta.url), 'utf8'));
  const data = { songs, plants: l('plants'), recipes: l('recipes') };
  const vise = songs.find((s) => s.id === 'perikonvisen');
  const opskrift = data.recipes.find((r) => r.id === vise.opskrift);
  const html = renderSong({ data }, vise.id);
  const m = html.match(/<p class="vise-pas-paa[^"]*">Læs »Pas på«, før du smager: <a href="([^"]+)">([^<]+)<\/a><\/p>/);
  assert.ok(m, 'Pas på-linjen vises');
  assert.equal(m[1], `#/opskrift/${encodeURIComponent(opskrift.id)}`);
  assert.equal(m[2], opskrift.navn);
  assert.ok(html.indexOf('vise-pas-paa') < html.indexOf('class="vise-links"'), 'linjen står før links');
});

test('Visesiden: ingen Pas på-linje uden advarsel; kun plantens Pas på giver link til planten', () => {
  const s = { id: 'v', type: 'ny', titel: 'V', melodi: 'M', vers: ['a', 'b'], plante: 'p<1', opskrift: 'r1' };
  const recipes = [{ id: 'r1', navn: 'R' }];
  const uden = renderSong({ data: { songs: [s], plants: [{ id: 'p<1', navn: 'P' }], recipes } }, 'v');
  assert.ok(!uden.includes('vise-pas-paa'));
  const kunPlante = renderSong({ data: { songs: [{ ...s, opskrift: null }], plants: [{ id: 'p<1', navn: 'P', pasPaa: { tekst: 'giftig' } }], recipes } }, 'v');
  assert.ok(kunPlante.includes('Læs »Pas på«, før du smager: <a href="#/plante/p%3C1">P</a>'));
});

test('Vores egne viser: alle vers i en vise har lige mange linjer', () => {
  for (const s of songs.filter((x) => x.type === 'ny')) {
    const linjer = s.vers.map((v) => v.split('\n').length);
    assert.ok(linjer.every((n) => n === linjer[0]), `"${s.id}" har vers med forskelligt antal linjer: ${linjer.join(', ')}`);
  }
});
