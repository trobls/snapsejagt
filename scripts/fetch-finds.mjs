// iNaturalist -> data/fund.json. Henter kun fund for hele Danmark; sender aldrig brugerens position.
import { readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { thinFinds } from '../src/core/finds.js';
import { INAT_API, INAT_FELTER, INAT_PLACE_DK, obsToCompact } from '../src/core/inat.js';

const USER_AGENT = 'snapsejagt-data-script/1.0';
const DELAY_MS = 1100;
const MAX_FORSOEG = 3;
const ROD = new URL('../', import.meta.url);

export function buildFundJson(byPlant, now) {
  return { generated: now.toISOString(), planter: byPlant };
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function hentJson(url) {
  let fejl;
  for (let i = 1; i <= MAX_FORSOEG; i++) {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' } });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } catch (e) {
      fejl = e;
      if (i < MAX_FORSOEG) await sleep(DELAY_MS * i);
    }
  }
  throw new Error(`Kald fejlede ${MAX_FORSOEG} gange (${url}): ${fejl.message}`);
}

// Bladrer med id_above, til en side er tom. Kommer der ingen nye id'er (fx fordi API'et
// ignorerer id_above), stopper løkken i stedet for at hente den samme side igen og igen.
// behandl laver hver side om, så snart den er hentet (fx til kompakte fund); de rå
// observationer holdes kun, mens siden behandles.
export async function hentAlleSider(hentSide, behandl = (rækker) => rækker) {
  const alle = [];
  let sidste = 0;
  for (;;) {
    const nye = (await hentSide(sidste)).filter((r) => r.id > sidste);
    if (nye.length === 0) break;
    sidste = Math.max(...nye.map((r) => r.id));
    alle.push(...behandl(nye));
  }
  return alle;
}

// Research-fund i Danmark af en art (og dens underarter) observeret siden d1. Kun arts-id og Danmark.
export function fundUrl(taxonId, d1, idAbove) {
  return `${INAT_API}/observations?taxon_id=${taxonId}&place_id=${INAT_PLACE_DK}&quality_grade=research` +
    `&d1=${d1}&per_page=200&order_by=id&order=asc&id_above=${idAbove}&fields=${INAT_FELTER}`;
}

// Planterne grupperet efter iNaturalist-taxon, så hvert taxon hentes én gang (rose og hyben deler Rosa).
export function planterPerTaxon(planter) {
  const grupper = new Map();
  for (const p of planter) {
    if (!p.inatTaxonId) continue;
    if (!grupper.has(p.inatTaxonId)) grupper.set(p.inatTaxonId, []);
    grupper.get(p.inatTaxonId).push(p.id);
  }
  return grupper;
}

async function hentTaxon(taxonId, d1) {
  const kompakte = await hentAlleSider(async (idAbove) => {
    const svar = await hentJson(fundUrl(taxonId, d1, idAbove));
    await sleep(DELAY_MS);
    return svar.results ?? [];
  }, (rækker) => rækker.map(obsToCompact).filter(Boolean));
  return thinFinds(kompakte);
}

async function main() {
  const plantsUrl = new URL('data/plants.json', ROD);
  let planter;
  try {
    planter = JSON.parse(await readFile(plantsUrl, 'utf8'));
  } catch (e) {
    console.error(`Kan ikke læse data/plants.json (${e.code ?? e.message}). Opret den først (opgave 7).`);
    process.exit(1);
  }
  const nu = new Date();
  const d1 = new Date(nu);
  d1.setUTCFullYear(d1.getUTCFullYear() - 10);
  const dato = d1.toISOString().slice(0, 10);

  const byPlant = {};
  try {
    for (const [taxonId, ids] of planterPerTaxon(planter)) {
      console.log(`Henter ${ids.join(' og ')} (${taxonId}) …`);
      const fund = await hentTaxon(taxonId, dato);
      for (const id of ids) byPlant[id] = fund;
      console.log(`  ${fund.length} fund efter udtynding`);
    }
  } catch (e) {
    console.error(e.message);
    console.error('fund.json er ikke overskrevet.');
    process.exit(1);
  }
  await writeFile(new URL('data/fund.json', ROD), JSON.stringify(buildFundJson(byPlant, nu)) + '\n');
  console.log('Skrev data/fund.json');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
