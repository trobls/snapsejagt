import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stat } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { listPrecache, gitTracked } from '../scripts/build-precache.mjs';

const rod = fileURLToPath(new URL('..', import.meta.url));

// Måler precache-listen (sw.js og precache.json er ikke med; de fylder ubetydeligt).
test('størrelsesbudget: de udgivne app-filer fylder under 25 MiB', async () => {
  const tracked = gitTracked(rod);
  const filer = (await listPrecache(rod)).filter((f) => !tracked || tracked.has(f));
  assert.ok(filer.length > 0);
  let sum = 0;
  for (const f of filer) sum += (await stat(join(rod, f))).size;
  assert.ok(sum < 25 * 1024 * 1024, `app-filerne fylder ${(sum / 1024 / 1024).toFixed(1)} MiB`);
});
