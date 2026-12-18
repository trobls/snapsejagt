// Service worker: hele appen til offline brug, plus fund-opdateringen.
// Klassisk script (ikke ES-modul), så den virker i alle browsere, der kan installere appen.
//
// VERSION skrives af `npm run precache` (scripts/build-precache.mjs). En ny version ændrer sw.js,
// så browseren installerer den nye service worker og cacher filerne fra precache.json forfra.
const VERSION = '18174a9ccb75';
const PREFIX = 'snapsejagt-';
const CACHE = PREFIX + VERSION;
// Lokalt opdaterede fund (src/data/load.js). Skal overleve nye versioner.
const DATA_CACHE = 'snapsejagt-data';

// Gamle versioner af appens egen cache. Aldrig datacachen og aldrig andre apps' caches.
function cachesToDelete(keys, current) {
  return keys.filter((k) => k.startsWith(PREFIX) && k !== current && k !== DATA_CACHE);
}

// 'opdater': fund-opdateringen går netværk først. 'cache': appens egne filer, cache først.
// 'net': alt fra andre værter (iNaturalist, OSM-kortfliser) går kun til netværket og caches aldrig.
function fetchStrategy(url, scope) {
  const s = new URL(scope);
  if (url.origin !== s.origin) return 'net';
  if (url.pathname === new URL('data/fund.json', s).pathname && url.searchParams.has('refresh')) return 'opdater';
  return 'cache';
}

function gyldigeFund(tekst) {
  try {
    const f = JSON.parse(tekst);
    return Boolean(f && typeof f.planter === 'object' && f.planter !== null && !Array.isArray(f.planter));
  } catch {
    return false;
  }
}

const fundNoegle = () => new URL('data/fund.json', self.registration.scope).href;

// Hele precachen eller intet: fejler én fil, fejler installationen, og den gamle version bliver.
// cache: 'reload' går uden om browserens HTTP-cache, så filerne er dem, der ligger på serveren nu.
async function installer() {
  const res = await fetch('./precache.json', { cache: 'reload' });
  if (!res.ok) throw new Error(`precache.json: HTTP ${res.status}`);
  const { version, files } = await res.json();
  // En precache.json fra en anden udgivelse (fx halvt opdateret CDN): prøv igen senere.
  if (version !== VERSION) throw new Error(`precache.json har version ${version}, sw.js har ${VERSION}`);
  // Kun en cache, denne installation selv har lavet, må slettes ved fejl. Fandtes den, er det
  // den aktive versions cache, og den skal blive, så appen stadig virker offline.
  const fandtes = await caches.has(CACHE);
  try {
    const cache = await caches.open(CACHE);
    await cache.addAll(files.map((f) => new Request(f, { cache: 'reload' })));
  } catch (e) {
    if (!fandtes) await caches.delete(CACHE);
    throw e;
  }
  // Den nye version tager over med det samme, så vennerne får den, næste gang appen åbnes.
  await self.skipWaiting();
}

async function aktiver() {
  await Promise.all(cachesToDelete(await caches.keys(), CACHE).map((k) => caches.delete(k)));
  await self.clients.claim();
}

// Netværk først. En gyldig fund.json gemmes som den cachede fund.json, så næste opstart uden net
// også har den. Ved fejl (uden net, HTTP-fejl, ødelagt JSON) svares med den cachede.
async function opdaterFund(request) {
  const cache = await caches.open(CACHE);
  try {
    const res = await fetch(request);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const tekst = await res.text();
    if (!gyldigeFund(tekst)) throw new Error('Ugyldig fund.json');
    const svar = () => new Response(tekst, { headers: { 'content-type': 'application/json; charset=utf-8' } });
    await cache.put(fundNoegle(), svar());
    return svar();
  } catch {
    return (await cache.match(fundNoegle())) ?? Response.error();
  }
}

// Cache først, ellers netværket. En sidenavigation (fx ./ eller ./?dato=…) får index.html.
async function fraCache(request) {
  const cache = await caches.open(CACHE);
  const navigation = request.mode === 'navigate';
  const fundet = (await cache.match(request, { ignoreSearch: navigation }))
    ?? (navigation ? await cache.match(new URL('index.html', self.registration.scope).href) : undefined);
  return fundet ?? fetch(request);
}

self.addEventListener('install', (e) => e.waitUntil(installer()));
self.addEventListener('activate', (e) => e.waitUntil(aktiver()));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const strategi = fetchStrategy(new URL(e.request.url), self.registration.scope);
  // 'net': browseren klarer forespørgslen selv, uden om service workeren.
  if (strategi === 'opdater') e.respondWith(opdaterFund(e.request));
  else if (strategi === 'cache') e.respondWith(fraCache(e.request));
});
