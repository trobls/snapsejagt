// Wikimedia Commons (1280 px thumbnail) -> img/planter/{id}.webp (800 px bred, kvalitet 72). Henter kun manglende filer.
import { readFile, writeFile, mkdir, access } from 'node:fs/promises';
import { dirname } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';

const USER_AGENT = 'snapsejagt-data-script/1.0';
const ROD = new URL('../', import.meta.url);
const ALLOWED = new Set(['commons.wikimedia.org', 'upload.wikimedia.org', 'thumb.wikimedia.org']);
const PAUSE_MS = 2000;
const sov = (ms) => new Promise((r) => setTimeout(r, ms));

// Commons svarer 429, hvis vi spørger for tit. Vent det antal sekunder, Retry-After angiver (30 s, hvis
// headeren mangler, og højst 120 s), og prøv én gang igen.
const STANDARD_VENT_MS = 30000;
const MAKS_VENT_MS = 120000;
export async function hentMedGenforsøg(url, { hent = fetch, vent = sov } = {}) {
  const init = () => ({ headers: { 'User-Agent': USER_AGENT }, signal: AbortSignal.timeout(60000) });
  const res = await hent(url, init());
  if (res.status !== 429) return res;
  const sek = Number(res.headers?.get('retry-after'));
  await vent(Number.isFinite(sek) && sek > 0 ? Math.min(sek * 1000, MAKS_VENT_MS) : STANDARD_VENT_MS);
  return hent(url, init());
}

export function filTitel(kildeUrl) {
  const u = new URL(kildeUrl);
  if (!ALLOWED.has(u.hostname)) throw new Error(`Uventet vært: ${u.hostname}`);
  const m = /\/wiki\/(File:.+)$/.exec(u.pathname);
  if (!m) throw new Error(`Ikke en Commons-filside: ${kildeUrl}`);
  return decodeURIComponent(m[1]);
}

// Vi beder om en 1280 px thumbnail (en af Wikimedias standardstørrelser): originalerne kan fylde 25 MB, og vi skalerer alligevel ned til 800 px.
export function billedUrl(svar) {
  const ii = Object.values(svar?.query?.pages ?? {})[0]?.imageinfo?.[0];
  const url = ii?.thumburl ?? ii?.url;
  if (!url) return null;
  if (!ALLOWED.has(new URL(url).hostname)) throw new Error(`Uventet billedvært: ${url}`);
  return url;
}

async function hentBilledUrl(kildeUrl) {
  const titel = filTitel(kildeUrl);
  const api = `https://commons.wikimedia.org/w/api.php?action=query&titles=${encodeURIComponent(titel)}&prop=imageinfo&iiprop=url&iiurlwidth=1280&format=json`;
  const res = await hentMedGenforsøg(api);
  if (!res.ok) throw new Error(`API HTTP ${res.status}`);
  const url = billedUrl(await res.json());
  if (!url) throw new Error(`Ingen billed-URL for ${titel}`);
  return url;
}

const findes = (u) => access(u).then(() => true, () => false);

async function main() {
  let planter;
  try {
    planter = JSON.parse(await readFile(new URL('data/plants.json', ROD), 'utf8'));
  } catch (e) {
    console.error(`Kan ikke læse data/plants.json (${e.code ?? e.message}). Opret den først (opgave 7).`);
    process.exit(1);
  }
  const { default: sharp } = await import('sharp');
  let fejl = 0;
  for (const p of planter) {
    if (!p.foto?.fil || !p.foto?.kildeUrl) continue;
    const mål = new URL(p.foto.fil, ROD);
    if (await findes(mål)) continue;
    try {
      console.log(`Henter foto til ${p.id} …`);
      const res = await hentMedGenforsøg(await hentBilledUrl(p.foto.kildeUrl));
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const webp = await sharp(Buffer.from(await res.arrayBuffer()))
        .rotate()
        .resize({ width: 800, withoutEnlargement: true })
        .webp({ quality: 72 })
        .toBuffer();
      await mkdir(dirname(fileURLToPath(mål)), { recursive: true });
      await writeFile(mål, webp);
    } catch (e) {
      fejl++;
      console.error(`  ${p.id}: ${e.message}`);
    }
    // Også efter en fejl – ellers rammer de næste kald straks Commons' grænse.
    await sov(PAUSE_MS);
  }
  if (fejl) process.exit(1);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
