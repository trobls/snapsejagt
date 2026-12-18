import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateData } from '../src/core/validate.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const load = name => JSON.parse(fs.readFileSync(path.join(root, 'data', name), 'utf8'));

test('de rigtige data består validering', () => {
  const data = {
    plants: load('plants.json'), recipes: load('recipes.json'),
    facts: load('facts.json'), songs: load('songs.json'),
  };
  const errors = validateData(data, { fileExists: p => fs.existsSync(path.join(root, p)) });
  assert.deepEqual(errors, []);
});
