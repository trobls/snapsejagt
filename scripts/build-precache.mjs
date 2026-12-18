// Skriver precache.json (alle filer, service workeren cacher til offline brug) og stempler
// versionen ind i sw.js. Kør `npm run precache` før hver udgivelse.
//
// Browseren ser kun efter en ny service worker ved at sammenligne sw.js byte for byte. Derfor
// skrives versionen også ind i sw.js: ændres en app-fil, ændres sw.js, og vennernes telefoner
// henter den nye version, næste gang appen åbnes med net. sw.js selv tæller også med i versionen
// (uden VERSION-linjen), så en ny sw.js altid får sin egen cache og aldrig rører den aktive.
//
// data/fund.json er med i fillisten, men ikke i versionen. Den ugentlige GitHub Action skriver
// fund.json om uden at bygge precache.json igen, og en ny version ville få hver telefon til at
// hente hele appen (~4 MB) hver uge. Nye fund kommer i stedet med fund-opdateringen i sw.js
// (data/fund.json?refresh=…), som gemmer den friske fund.json i cachen.
//
// Filer, som git ignorerer (.gitignore), kommer ikke med (findes git ikke, bruges mappen som den er).
// En lokal fil, der aldrig bliver udgivet, ville ellers give 404 på GitHub Pages, og så fejler
// installationen. Nye filer, der endnu ikke er git add'et (fx et nyt foto), kommer med, så de er
// cachet, når de bliver committet.
import { readdir, readFile, stat, writeFile } from 'node:fs/promises';
import { extname, join, relative } from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const FILER = ['index.html', 'manifest.webmanifest'];
const MAPPER = ['styles', 'src', 'data', 'img', 'icons', 'vendor'];
const UDEN_FOR_VERSION = new Set(['./data/fund.json']);
const BINAERE = new Set(['.png', '.webp', '.jpg', '.jpeg', '.gif', '.ico']);
const VERSION_LINJE = /^const VERSION = '[^']*';$/m;

const somSti = (rod) => (rod instanceof URL ? fileURLToPath(rod) : rod);

async function findes(sti) {
  try {
    return (await stat(sti)).isFile();
  } catch {
    return false;
  }
}

async function filerIMappe(rod, mappe) {
  let poster;
  try {
    poster = await readdir(join(rod, mappe), { withFileTypes: true, recursive: true });
  } catch {
    return [];
  }
  return poster
    .filter((p) => p.isFile())
    .map((p) => relative(rod, join(p.parentPath, p.name)).replaceAll('\\', '/'))
    // Skjulte filer (.DS_Store o.l.) skal ikke med.
    .filter((rel) => !rel.split('/').some((del) => del.startsWith('.')));
}

// Alle app-filer i mappen. buildPrecache skærer dem ned til dem, git ikke ignorerer.
export async function listPrecache(rootDir) {
  const rod = somSti(rootDir);
  const filer = [];
  for (const f of FILER) if (await findes(join(rod, f))) filer.push(f);
  for (const m of MAPPER) filer.push(...(await filerIMappe(rod, m)));
  return filer.map((f) => `./${f}`).sort();
}

// Filerne, git udgiver: sporede plus nye, ikke-ignorerede filer (git ls-files -co --exclude-standard),
// eller null, hvis git ikke kan svare.
export function gitTracked(rootDir) {
  try {
    const ud = execFileSync('git', ['ls-files', '-co', '--exclude-standard', '-z'], { cwd: somSti(rootDir), encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
    return new Set(ud.split('\0').filter(Boolean).map((f) => `./${f}`));
  } catch {
    return null;
  }
}

// Tekstfiler hashes med LF, så en Windows-klon med CRLF får samme version.
async function indhold(sti) {
  const buf = await readFile(sti);
  return BINAERE.has(extname(sti).toLowerCase()) ? buf : buf.toString('utf8').replaceAll('\r\n', '\n');
}

export async function precacheVersion(rootDir, files) {
  const rod = somSti(rootDir);
  const hash = createHash('sha1');
  for (const f of files) {
    if (UDEN_FOR_VERSION.has(f)) continue;
    hash.update(f).update('\0').update(await indhold(join(rod, f))).update('\0');
  }
  const sw = join(rod, 'sw.js');
  if (await findes(sw)) hash.update('./sw.js\0').update(stampVersion(await indhold(sw), ''));
  return hash.digest('hex').slice(0, 12);
}

export function stampVersion(swText, version) {
  if (!VERSION_LINJE.test(swText)) throw new Error("sw.js mangler linjen const VERSION = '…';");
  return swText.replace(VERSION_LINJE, `const VERSION = '${version}';`);
}

// tracked: et Set af './…'-stier eller null (alle filer i mappen). skipped: app-filer, som git
// ignorerer, og som derfor ikke kommer med.
export async function buildPrecache(rootDir, { tracked = gitTracked(rootDir) } = {}) {
  const alle = await listPrecache(rootDir);
  const files = tracked ? alle.filter((f) => tracked.has(f)) : alle;
  const skipped = alle.filter((f) => !files.includes(f));
  return { version: await precacheVersion(rootDir, files), files, skipped };
}

async function main() {
  const rod = fileURLToPath(new URL('../', import.meta.url));
  const { version, files, skipped } = await buildPrecache(rod);
  await writeFile(join(rod, 'precache.json'), JSON.stringify({ version, files }, null, 2) + '\n');
  const swSti = join(rod, 'sw.js');
  await writeFile(swSti, stampVersion(await readFile(swSti, 'utf8'), version));
  const bytes = (await Promise.all(files.map((f) => readFile(join(rod, f))))).reduce((s, b) => s + b.length, 0);
  console.log(`precache.json: ${files.length} filer, ${(bytes / 1024 / 1024).toFixed(2)} MB, version ${version}`);
  if (skipped.length) {
    console.warn(`Ikke med, fordi git ignorerer dem (ret .gitignore og kør igen, hvis de skal med):\n  ${skipped.join('\n  ')}`);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
