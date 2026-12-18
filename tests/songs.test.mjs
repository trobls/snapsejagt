import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { renderSongList } from '../src/ui/songs.js';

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

test('Vores egne viser: alle vers i en vise har lige mange linjer', () => {
  for (const s of songs.filter((x) => x.type === 'ny')) {
    const linjer = s.vers.map((v) => v.split('\n').length);
    assert.ok(linjer.every((n) => n === linjer[0]), `"${s.id}" har vers med forskelligt antal linjer: ${linjer.join(', ')}`);
  }
});
