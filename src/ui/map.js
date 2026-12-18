// "Vis på kort": plantens registrerede fund, dine egne fund og din position på et OpenStreetMap-kort (Leaflet).
// Kommer man fra Guid mig eller et delt fund, står målet i adressen (#/kort/{plante}?maal=lat,lng);
// kortet centrerer på det og markerer det med en ring.
// Leaflet hentes først, når kortet åbnes, så forsiden forbliver let. Over nettet hentes kun
// OSM-kortfliser, og kun når brugeren selv åbner kortet. Positionen sendes aldrig som tal.
import { nearestFinds, mapPoints } from '../core/finds.js';
import { escapeHtml as esc, datoTekst, parseMapTarget } from '../core/myFinds.js';
import { fundTekst, aabnIKortApp, ukendtPlante } from './plant.js';

const FLISER = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const DANMARK = [[54.55, 8.07], [57.75, 12.69]];
const NAER_ZOOM = 13;
const MAAL_ZOOM = 16;
const MAKS_ZOOM = 19;
// Farverne følger appens palet: din prik er --accent, egne fund --accent-2 (gul), registrerede fund --text.
const FARVE_DIG = '#d9f27a';
const FARVE_EGEN = '#f0cf6a';
const FARVE_FUND = '#f1f5ec';
const FARVE_BG = '#2b4034';
const UDEN_NET = 'Kortet kræver net. Brug pilen eller fund-listen i mellemtiden.';

let leafletLoefte = null;
// Det monterede kort: { noegle, map, container, prik, pos }.
let aktiv = null;

const erOffline = () => globalThis.navigator?.onLine === false;
const noegle = (id, query) => `${id}|${query ?? ''}`;
const findPlante = (state, id) => state.data.plants.find((p) => p.id === id);

function hentLeaflet() {
  if (window.L) return Promise.resolve(window.L);
  if (!document.getElementById('leaflet-css')) {
    document.head.insertAdjacentHTML('beforeend', '<link id="leaflet-css" rel="stylesheet" href="./vendor/leaflet/leaflet.css">');
  }
  leafletLoefte ??= new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = './vendor/leaflet/leaflet.js';
    s.onload = () => (window.L ? resolve(window.L) : reject(new Error('Leaflet mangler')));
    s.onerror = () => {
      // Næste forsøg må gerne prøve igen.
      leafletLoefte = null;
      s.remove();
      reject(new Error('Leaflet kunne ikke hentes'));
    };
    document.head.append(s);
  });
  return leafletLoefte;
}

const brugerPos = (state) => (state.locStatus === 'ok' ? state.pos : null);

function popupIndhold(fund, pos) {
  const f = pos ? nearestFinds([[fund.lat, fund.lng, fund.yyyymm]], pos, 1)[0] : fund;
  return `<p class="kort-popup-linje">${esc(fundTekst(f))}</p>${aabnIKortApp(fund)}`;
}

// "Dit fund · 18. dec. 2026" eller "Delt af Ib · 18. dec. 2026". Navnet kommer fra et link og escapes.
function egetPopup(f) {
  const hvem = f.kilde === 'delt' ? `Delt af ${f.fra || 'en ven'}` : 'Dit fund';
  return `<p class="kort-popup-linje">${esc(`${hvem} · ${datoTekst(f.dato)}`)}</p>${aabnIKortApp(f)}`;
}

function maalPopup(maal) {
  return `<p class="kort-popup-linje">Fundet, du kom fra</p>${aabnIKortApp(maal)}`;
}

function udenNet() {
  return `<p class="besked kort-uden-net">${esc(UDEN_NET)}</p>`;
}

function underTekst(inat, egne) {
  if (!inat.length && !egne.length) return 'Ingen registrerede fund endnu.';
  const dele = [];
  if (inat.length) dele.push(`${inat.length} registrerede fund`);
  if (egne.length) dele.push(`${egne.length} ${egne.length === 1 ? 'eget fund' : 'egne fund'} i gult`);
  return `${dele.join(' · ')} · tryk på et fund for at se mere`;
}

// query er kortets querystreng (fx 'maal=56.17,9.55'); den valideres af parseMapTarget og står aldrig rå i HTML.
export function renderMap(state, id, query = '') {
  const plant = findPlante(state, id);
  if (!plant) return ukendtPlante();
  const { inat, egne } = mapPoints(state.data.fund?.planter, state.mine, plant.id);
  const maal = parseMapTarget(query);
  return `
    <main class="side kort-side">
      <a class="tilbage" href="#/plante/${encodeURIComponent(plant.id)}">‹ ${esc(plant.navn)}</a>
      <h1 class="side-titel">${esc(plant.navn)} på kortet</h1>
      ${erOffline() ? udenNet() : `
        <p class="kort-under">${esc(underTekst(inat, egne))}</p>
        ${maal ? '<p class="kort-under kort-maal">Fundet, du kom fra, er markeret med en ring.</p>' : ''}
        <div class="kort" id="kort" role="region" aria-label="Kort over fund"></div>`}
    </main>`;
}

// Er kortet for planten (og samme mål) allerede tegnet og stadig på siden? Så skal det kun opdateres.
export function mapIsMounted(id, query = '') {
  return Boolean(aktiv && aktiv.noegle === noegle(id, query) && aktiv.container.isConnected && !erOffline());
}

export async function mountMap(state, id, query = '') {
  unmountMap();
  const container = document.getElementById('kort');
  const plant = findPlante(state, id);
  if (!container || !plant) return;
  let L;
  try {
    L = await hentLeaflet();
  } catch {
    if (container.isConnected) container.outerHTML = udenNet();
    return;
  }
  // Brugeren kan have forladt siden, mens Leaflet blev hentet.
  if (!container.isConnected || aktiv) return;

  const map = L.map(container, { preferCanvas: true, zoomControl: true, attributionControl: true });
  map.attributionControl.setPrefix(false);
  L.tileLayer(FLISER, {
    maxZoom: MAKS_ZOOM,
    attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a>',
  }).addTo(map);

  const { inat, egne } = mapPoints(state.data.fund?.planter, state.mine, plant.id);
  const maal = parseMapTarget(query);
  aktiv = { noegle: noegle(id, query), map, container, prik: null, pos: null };
  for (const f of inat) {
    L.circleMarker([f.lat, f.lng], {
      radius: 6, color: FARVE_BG, weight: 1.5, fillColor: FARVE_FUND, fillOpacity: 0.9,
    })
      .bindPopup(() => popupIndhold(f, aktiv?.pos ?? null), { className: 'kort-popup' })
      .addTo(map);
  }
  // Egne fund tegnes oven på de registrerede.
  for (const f of egne) {
    L.circleMarker([f.lat, f.lng], {
      radius: 8, color: FARVE_BG, weight: 2, fillColor: FARVE_EGEN, fillOpacity: 1,
    })
      .bindPopup(() => egetPopup(f), { className: 'kort-popup' })
      .addTo(map);
  }
  if (maal) {
    // Et delt fund, der ikke er gemt, har ingen prik endnu; så får målet sin egen.
    const harPrik = [...inat, ...egne].some((f) => f.lat === maal.lat && f.lng === maal.lng);
    if (!harPrik) {
      L.circleMarker([maal.lat, maal.lng], {
        radius: 7, color: FARVE_BG, weight: 2, fillColor: FARVE_FUND, fillOpacity: 1,
      })
        .bindPopup(() => maalPopup(maal), { className: 'kort-popup' })
        .addTo(map);
    }
    // Ringen er ikke klikbar, så prikken under den stadig kan trykkes på.
    L.circleMarker([maal.lat, maal.lng], { radius: 16, color: FARVE_BG, weight: 6, fill: false, interactive: false }).addTo(map);
    L.circleMarker([maal.lat, maal.lng], { radius: 16, color: FARVE_FUND, weight: 3, fill: false, interactive: false }).addTo(map);
  }

  const alle = [...inat, ...egne];
  const pos = brugerPos(state);
  if (maal) {
    map.setView([maal.lat, maal.lng], MAAL_ZOOM);
  } else if (pos && alle.length) {
    const naermeste = nearestFinds(alle.map((f) => [f.lat, f.lng, f.yyyymm]), pos, 5);
    map.fitBounds(L.latLngBounds([[pos.lat, pos.lng], ...naermeste.map((f) => [f.lat, f.lng])]), { padding: [32, 32], maxZoom: 15 });
  } else if (pos) {
    map.setView([pos.lat, pos.lng], NAER_ZOOM);
  } else if (alle.length) {
    map.fitBounds(L.latLngBounds(alle.map((f) => [f.lat, f.lng])), { padding: [24, 24], maxZoom: 15 });
  } else {
    map.fitBounds(DANMARK);
  }
  updateMap(state);
}

// Flytter din prik, når placeringen ændrer sig. Udsnittet bliver, hvor brugeren har lagt det.
export function updateMap(state) {
  if (!aktiv || !window.L) return;
  const pos = brugerPos(state);
  aktiv.pos = pos;
  if (!pos) {
    aktiv.prik?.remove();
    aktiv.prik = null;
    return;
  }
  if (aktiv.prik) {
    aktiv.prik.setLatLng([pos.lat, pos.lng]);
  } else {
    aktiv.prik = window.L.circleMarker([pos.lat, pos.lng], {
      radius: 8, color: FARVE_BG, weight: 3, fillColor: FARVE_DIG, fillOpacity: 1, interactive: false,
    }).addTo(aktiv.map);
  }
}

export function unmountMap() {
  if (!aktiv) return;
  aktiv.map.remove();
  aktiv = null;
}
