// Indlæsning af data og inkrementel opdatering af fund fra iNaturalist.
// Sender aldrig brugerens position: kun arts-id'er og Danmark (se core/inat.js).
import { thinFinds } from '../core/finds.js';
import { incrementalUrl, assignToPlants } from '../core/inat.js';

const CACHE_NAVN = 'snapsejagt-data';
const LOKAL_NOEGLE = './data/fund-lokal.json';
const PAUSE_MS = 1100;
const OVERLAP_MS = 7 * 24 * 60 * 60 * 1000;
const TOMME_FUND = () => ({ generated: null, planter: {} });

const standardPause = (ms) => new Promise((r) => setTimeout(r, ms));
const standardCache = () => (typeof caches !== 'undefined' ? caches : null);
const standardFetch = (...a) => fetch(...a);

export function parseFinds(text) {
  try {
    const f = JSON.parse(text);
    if (!f || typeof f !== 'object' || !f.planter || typeof f.planter !== 'object' || Array.isArray(f.planter)) return null;
    return f;
  } catch {
    return null;
  }
}

async function hentTekst(fetchImpl, url) {
  const res = await fetchImpl(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.text();
}

async function hentJson(fetchImpl, url) {
  return JSON.parse(await hentTekst(fetchImpl, url));
}

async function laesLokaleFund(cacheStorage) {
  if (!cacheStorage) return null;
  try {
    const res = await (await cacheStorage.open(CACHE_NAVN)).match(LOKAL_NOEGLE);
    return res ? parseFinds(await res.text()) : null;
  } catch {
    return null;
  }
}

async function gemLokaleFund(cacheStorage, fund) {
  if (!cacheStorage) return;
  const cache = await cacheStorage.open(CACHE_NAVN);
  await cache.put(
    LOKAL_NOEGLE,
    new Response(JSON.stringify(fund), { headers: { 'content-type': 'application/json; charset=utf-8' } }),
  );
}

const nyere = (a, b) => {
  const ta = Date.parse(a);
  const tb = Date.parse(b);
  return Number.isFinite(ta) && (!Number.isFinite(tb) || ta > tb);
};

async function laesIndbyggedeFund(fetchImpl) {
  try {
    return parseFinds(await hentTekst(fetchImpl, './data/fund.json'));
  } catch {
    return null;
  }
}

// De lokale fund bygger på den fund.json, der var nyest, da de blev gemt (generated), plus nye fund
// fra iNaturalist (opdateret). Er den indbyggede fund.json siden blevet nyere, vinder den.
async function laesFund(fetchImpl, cacheStorage) {
  const [lokal, indbygget] = await Promise.all([laesLokaleFund(cacheStorage), laesIndbyggedeFund(fetchImpl)]);
  if (lokal && indbygget) return nyere(indbygget.generated, lokal.generated) ? indbygget : lokal;
  // Uden fund virker forsiden stadig; den viser bare ingen fund-linjer.
  return lokal ?? indbygget ?? TOMME_FUND();
}

export async function loadAll({ fetchImpl = standardFetch, cacheStorage = standardCache() } = {}) {
  const [plants, recipes, facts, songs, towns, fund] = await Promise.all([
    hentJson(fetchImpl, './data/plants.json'),
    hentJson(fetchImpl, './data/recipes.json'),
    hentJson(fetchImpl, './data/facts.json'),
    hentJson(fetchImpl, './data/songs.json'),
    hentJson(fetchImpl, './data/towns.json'),
    laesFund(fetchImpl, cacheStorage),
  ]);
  return { plants, recipes, facts, songs, towns, fund };
}

export function mergeFinds(fund, nyePerPlante, nowISO) {
  const planter = { ...fund.planter };
  for (const [id, nye] of Object.entries(nyePerPlante)) {
    if (!nye?.length) continue;
    planter[id] = thinFinds([...(planter[id] ?? []), ...nye]);
  }
  return { ...fund, planter, opdateret: nowISO };
}

// Henter nye fund side for side. Kaster ved enhver fejl, så halve resultater aldrig bruges.
// fuldført er false, når maxPages blev nået, før en tom side viste sig.
async function hentNyeObservationer(taxonIds, since, { fetchImpl, sleep, maxPages }) {
  const alle = [];
  let idAbove = 0;
  for (let side = 0; side < maxPages; side++) {
    if (side > 0) await sleep(PAUSE_MS);
    const svar = await hentJson(fetchImpl, incrementalUrl(taxonIds, since, idAbove));
    if (!Array.isArray(svar?.results)) throw new Error('Uventet svar fra iNaturalist');
    // Kun id'er over id_above tæller; ellers kunne en API, der ignorerer id_above, give en uendelig løkke.
    const nye = svar.results.filter((r) => Number.isFinite(r?.id) && r.id > idAbove);
    if (nye.length === 0) return { obs: alle, fuldført: true };
    alle.push(...nye);
    idAbove = Math.max(...nye.map((r) => r.id));
  }
  return { obs: alle, fuldført: false };
}

// Blev bladringen afbrudt, fortsætter næste opdatering fra den sidst hentede observation
// i stedet for fra nu, så de resterende nye fund ikke springes over.
function opdateretTil(obs, fuldført, now) {
  if (fuldført) return now.toISOString();
  const sidste = Date.parse(obs[obs.length - 1]?.created_at);
  return Number.isFinite(sidste) && sidste < now.getTime() ? new Date(sidste).toISOString() : now.toISOString();
}

export async function refreshFinds(
  current,
  plants,
  { fetchImpl = standardFetch, sleep = standardPause, now = new Date(), maxPages = 5, cacheStorage = standardCache() } = {},
) {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return current;
  let resultat = current;

  // 1. En nyere fund.json fra serveren (den ugentlige kørsel) erstatter den, vi har.
  try {
    const server = parseFinds(await hentTekst(fetchImpl, `./data/fund.json?refresh=${now.getTime()}`));
    if (server && nyere(server.generated, resultat?.generated)) resultat = server;
  } catch {
    // Behold det, vi har.
  }

  // 2 og 3. Nye fund fra iNaturalist siden sidste opdatering, flettet ind. Et fund bliver først
  // research grade dage efter, det er oprettet, så vi kigger OVERLAP_MS længere tilbage.
  // Fund, der hentes igen, lander i samme gittercelle og fylder derfor ikke ekstra (thinFinds).
  try {
    const sidst = Date.parse(resultat?.opdateret ?? resultat?.generated);
    const taxonIds = [...new Set(plants.map((p) => p.inatTaxonId).filter((id) => id != null))];
    if (resultat && Number.isFinite(sidst) && taxonIds.length) {
      const since = new Date(sidst - OVERLAP_MS).toISOString();
      const { obs, fuldført } = await hentNyeObservationer(taxonIds, since, { fetchImpl, sleep, maxPages });
      resultat = mergeFinds(resultat, assignToPlants(obs, plants), opdateretTil(obs, fuldført, now));
    }
  } catch {
    // Behold resultatet fra trin 1.
  }

  // 4. Gem lokalt, så næste opstart (også uden net) har de nye fund.
  if (resultat !== current) {
    try {
      await gemLokaleFund(cacheStorage, resultat);
    } catch {
      // Cachen er en bonus; fundene bruges stadig i denne session.
    }
  }
  return resultat;
}

// Pakker en opdatering ind, så den aldrig kører to gange samtidig og højst starter én gang per
// minMs (målt fra forrige start). Kaldet giver løftet, eller null, når det blev sprunget over.
export function throttledRefresh(koer, { minMs, nu = () => Date.now() }) {
  let sidst = -Infinity;
  let igang = null;
  return () => {
    if (igang || nu() - sidst < minMs) return null;
    sidst = nu();
    igang = Promise.resolve()
      .then(koer)
      .catch(() => {})
      .finally(() => { igang = null; });
    return igang;
  };
}
