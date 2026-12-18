// Egne fund: gemmes kun på telefonen (localStorage) og deles kun, når brugeren selv trykker "Del".
// Ren logik; lageret gives med som parameter, så det kan testes og tåle privat browsing.
import { MAANED_KORT } from './season.js';

export const MINE_FUND_KEY = 'snapsejagt.mineFund';
export const NAVN_KEY = 'snapsejagt.navn';
export const MAKS_NOTE = 280;
export const MAKS_NAVN = 40;
// Det længste gyldige link (280 emoji i noten og 40 i navnet, 12 tegn hver URL-kodet) er
// under 4000 tegn; alt længere er ødelagt eller ondsindet.
const MAKS_LINK = 4500;

// Danmarks ramme for delte fund.
const LAT_MIN = 54.4;
const LAT_MAX = 57.9;
const LNG_MIN = 7.8;
const LNG_MAX = 15.3;

const ERSTAT = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (c) => ERSTAT[c]);
}

// Linjeskift og tabulatorer bliver mellemrum; andre styretegn, nul-bredde-tegn og
// retningsskift (som kan vende teksten om) fjernes. ZWJ (U+200D) bliver, så emoji-sekvenser holder. Afkortes efter tegn, ikke UTF-16-enheder.
const MELLEMRUM = /[\t\n\v\f\r\u2028\u2029]+/g;
const STYRETEGN = /[\u0000-\u001F\u007F-\u009F\u200B\u200C\u200E\u200F\u202A-\u202E\u2060-\u2069\uFEFF]/g;

export function cleanText(value, max) {
  const s = String(value ?? '').replace(MELLEMRUM, ' ').replace(STYRETEGN, '').trim();
  return Array.from(s).slice(0, max).join('').trim();
}

const rund5 = (x) => Math.round(x * 1e5) / 1e5;
const DATO = /^(\d{4})-(\d{2})-(\d{2})$/;

const DAG_MS = 24 * 60 * 60 * 1000;

// En rigtig kalenderdag; med senest sat må datoen højst ligge et døgn efter (tidszoner).
function gyldigDato(s, senest = null) {
  const m = DATO.exec(String(s ?? ''));
  if (!m) return false;
  const [aar, md, dag] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const d = new Date(Date.UTC(aar, md - 1, dag));
  if (d.getUTCFullYear() !== aar || d.getUTCMonth() !== md - 1 || d.getUTCDate() !== dag) return false;
  return !senest || new Date(aar, md - 1, dag).getTime() <= senest.getTime() + DAG_MS;
}

const pad = (n) => String(n).padStart(2, '0');
const datoAf = (now) => `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;

// '2026-12-18' -> '18. dec. 2026'
export function datoTekst(dato) {
  const m = DATO.exec(String(dato ?? ''));
  if (!m) return '';
  return `${Number(m[3])}. ${MAANED_KORT[Number(m[2])]} ${m[1]}`;
}

const ID = /^[0-9a-z]{1,40}$/;
const PLANTE_ID = /^[a-z0-9-]{1,64}$/;

function erFund(f) {
  return Boolean(f) && typeof f === 'object'
    && typeof f.id === 'string' && ID.test(f.id)
    && typeof f.plante === 'string' && PLANTE_ID.test(f.plante)
    && Number.isFinite(f.lat) && Number.isFinite(f.lng)
    && gyldigDato(f.dato)
    && typeof f.note === 'string'
    && (f.kilde === 'egen' || f.kilde === 'delt')
    && (f.fra === undefined || typeof f.fra === 'string');
}

// localStorage kan kaste (privat browsing, fuldt lager); så er der bare ingen fund.
export function loadMyFinds(storage) {
  try {
    const liste = JSON.parse(storage?.getItem(MINE_FUND_KEY) ?? '[]');
    if (!Array.isArray(liste)) return [];
    const set = new Set();
    // Ugyldige poster og gentagne id'er (første vinder) springes over.
    return liste.filter((f) => erFund(f) && !set.has(f.id) && set.add(f.id));
  } catch {
    return [];
  }
}

// Giver false, hvis lageret ikke kunne skrives.
export function saveMyFinds(storage, finds) {
  try {
    storage.setItem(MINE_FUND_KEY, JSON.stringify(finds));
    return true;
  } catch {
    return false;
  }
}

export function loadName(storage) {
  try {
    return cleanText(storage?.getItem(NAVN_KEY) ?? '', MAKS_NAVN);
  } catch {
    return '';
  }
}

export function saveName(storage, name) {
  try {
    storage.setItem(NAVN_KEY, cleanText(name, MAKS_NAVN));
    return true;
  } catch {
    return false;
  }
}

function nytId() {
  const tegn = 'abcdefghijklmnopqrstuvwxyz0123456789';
  let hale = '';
  for (let i = 0; i < 4; i++) hale += tegn[Math.floor(Math.random() * tegn.length)];
  return Date.now().toString(36) + hale;
}

export function addFind(finds, { plante, pos, note, now, kilde = 'egen', fra }) {
  let id = nytId();
  while (finds.some((f) => f.id === id)) id = nytId();
  const fund = {
    id,
    plante,
    lat: rund5(pos.lat),
    lng: rund5(pos.lng),
    dato: datoAf(now),
    note: cleanText(note, MAKS_NOTE),
    kilde: kilde === 'delt' ? 'delt' : 'egen',
  };
  const navn = cleanText(fra, MAKS_NAVN);
  if (navn) fund.fra = navn;
  return [...finds, fund];
}

export function updateNote(finds, id, note) {
  return finds.map((f) => (f.id === id ? { ...f, note: cleanText(note, MAKS_NOTE) } : f));
}

export function removeFind(finds, id) {
  return finds.filter((f) => f.id !== id);
}

// Nyeste først (dato, og ved samme dato det senest loggede).
const nyesteFoerst = (a, b) => (a.dato < b.dato ? 1 : a.dato > b.dato ? -1 : a.id < b.id ? 1 : a.id > b.id ? -1 : 0);
export const sortNewestFirst = (finds) => [...finds].sort(nyesteFoerst);

const yyyymm = (dato) => Number(dato.slice(0, 4)) * 100 + Number(dato.slice(5, 7));

// Egne fund i fund.json-formatet: { plantId: [[lat, lng, ååååmm], …] }. Objektet har ingen
// prototype, så et plante-id som "constructor" eller "__proto__" ikke rammer arvede egenskaber.
export function ownAsFund(finds) {
  const ud = Object.create(null);
  for (const f of finds) (ud[f.plante] ??= []).push([f.lat, f.lng, yyyymm(f.dato)]);
  return ud;
}

// Fletter egne fund ind i fund.planter og husker, hvilke punkter der er egne.
export function mergeOwnFinds(fundByPlant, finds) {
  const egne = ownAsFund(finds);
  const planter = Object.assign(Object.create(null), fundByPlant ?? {});
  const noegler = new Set();
  for (const [plante, punkter] of Object.entries(egne)) {
    planter[plante] = [...(planter[plante] ?? []), ...punkter];
    for (const [lat, lng, ym] of punkter) noegler.add(`${plante}|${lat}|${lng}|${ym}`);
  }
  const erEgen = (plante, f) => noegler.has(`${plante}|${f.lat}|${f.lng}|${f.yyyymm}`);
  return { planter, erEgen };
}

// Querystrengen for et delt fund: p, lat, lng, d og evt. n (note) og fra (navn).
export function shareQuery(find, { medNote = true, fra = '' } = {}) {
  const dele = [
    ['p', find.plante],
    ['lat', String(find.lat)],
    ['lng', String(find.lng)],
    ['d', find.dato],
  ];
  const note = medNote ? cleanText(find.note, MAKS_NOTE) : '';
  if (note) dele.push(['n', note]);
  const navn = cleanText(fra, MAKS_NAVN);
  if (navn) dele.push(['fra', navn]);
  return dele.map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&');
}

export function buildShareUrl(baseUrl, find, opts) {
  return `${baseUrl}#/delt?${shareQuery(find, opts)}`;
}

// Teksten foran linket: "Slåen – fundet 18. dec. 2026 – note. Åbn i Snapsejagt:".
export function shareText(plantNavn, find, medNote) {
  const note = medNote ? cleanText(find.note, MAKS_NOTE).replace(/\.+$/, '') : '';
  return `${plantNavn} – fundet ${datoTekst(find.dato)}${note ? ` – ${note}` : ''}. Åbn i Snapsejagt:`;
}

const TAL = /^-?\d{1,3}(\.\d{1,10})?$/;

function koordinat(s, min, max) {
  if (!TAL.test(s ?? '')) return null;
  const x = Number(s);
  return x >= min && x <= max ? rund5(x) : null;
}

// Læser et delt fund fra '#/delt?p=…&lat=…&lng=…&d=…[&n=…][&fra=…]'. Alt i linket er fjendtligt:
// ukendte planter, koordinater uden for Danmark, ugyldige datoer (også mere end et døgn ude i
// fremtiden) og for lange links giver null.
// Note og navn er ren tekst og skal escapes ved visning.
export function parseShareHash(hash, plants, now = new Date()) {
  const s = String(hash ?? '');
  if (s.length > MAKS_LINK) return null;
  const q = s.indexOf('?');
  if (q === -1) return null;
  const params = new URLSearchParams(s.slice(q + 1));
  const plante = params.get('p');
  const plant = (plants ?? []).find((p) => p.id === plante);
  if (!plant || plant.kunKoebDyrk) return null;
  const lat = koordinat(params.get('lat'), LAT_MIN, LAT_MAX);
  const lng = koordinat(params.get('lng'), LNG_MIN, LNG_MAX);
  if (lat == null || lng == null) return null;
  const dato = params.get('d');
  if (!gyldigDato(dato, now)) return null;
  return {
    plante: plant.id,
    lat,
    lng,
    dato,
    note: cleanText(params.get('n'), MAKS_NOTE),
    fra: cleanText(params.get('fra'), MAKS_NAVN),
  };
}

// Et gemt delt fund deles videre med den oprindelige afsenders navn (eller uden navn);
// kun egne fund får brugerens eget navn på.
export function shareFra(find, navn) {
  return find?.kilde === 'delt' ? find.fra ?? '' : navn;
}

// Målet på kortet, '#/kort/{plante}?maal=56.17123,9.55123', når man kommer fra Guid mig eller et delt fund.
export function mapTargetQuery(punkt) {
  const { lat, lng } = punkt ?? {};
  return Number.isFinite(lat) && Number.isFinite(lng) ? `maal=${rund5(lat)},${rund5(lng)}` : '';
}

// Læser målet fra kortets querystreng. Lige så fjendtlig som et delt link: præcis to tal inden for
// Danmarks ramme, ellers null. Den rå tekst bruges aldrig direkte.
export function parseMapTarget(query) {
  const s = String(query ?? '').replace(/^\?/, '');
  if (s.length > 200) return null;
  const dele = (new URLSearchParams(s).get('maal') ?? '').split(',');
  if (dele.length !== 2) return null;
  const lat = koordinat(dele[0], LAT_MIN, LAT_MAX);
  const lng = koordinat(dele[1], LNG_MIN, LNG_MAX);
  return lat == null || lng == null ? null : { lat, lng };
}
