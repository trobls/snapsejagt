// Opstart, router og globalt state.
import { loadAll, refreshFinds, throttledRefresh } from './data/load.js';
import { distanceM } from './core/geo.js';
import { escapeHtml as esc } from './core/myFinds.js';
import { parseRoute, renderNav } from './ui/nav.js';
import { startLocation } from './ui/location.js';
import { renderHome, naesteFact } from './ui/home.js';
import { renderPlant } from './ui/plant.js';
import { renderGuide, mountGuide, updateGuide, guideIsMounted, unmountGuide } from './ui/guide.js';
import { renderMap, mountMap, updateMap, mapIsMounted, unmountMap } from './ui/map.js';
import { renderRecipeList, renderPlantRecipes, renderRecipe } from './ui/recipes.js';
import { renderSongList, renderSong } from './ui/songs.js';
import { harSetVelkomst, markerVelkomst, renderFirstRun } from './ui/firstRun.js';
import {
  hentMineFund, renderMyFinds, mineErVist, updateMyFinds, haandterMineFund, haandterInput, lukArk,
} from './ui/myFinds.js';
import { renderShared, deltErVist, updateShared, haandterDelt } from './ui/shared.js';

const app = document.getElementById('app');
// Små skridt (GPS-støj) giver ingen ny render.
const MIN_FLYT_M = 25;
// Nye fund hentes ved opstart og igen, når appen kommer frem, dog højst hvert 10. minut.
const OPDATER_MIN_MS = 10 * 60 * 1000;

// ?dato=ÅÅÅÅ-MM-DD styrer datoen under udvikling, men kun lokalt.
function testDato() {
  if (!['localhost', '127.0.0.1'].includes(location.hostname)) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(new URLSearchParams(location.search).get('dato') ?? '');
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12);
  return Number.isNaN(d.getTime()) ? null : d;
}

const fastDato = testDato();

const state = {
  data: null,
  pos: null,
  locStatus: 'ukendt',
  // Seneste fix uden GPS-støjfilter; kun Guid mig bruger den.
  livePos: null,
  now: fastDato ?? new Date(),
  // Egne fund og navnet til delinger; kun på telefonen (localStorage).
  mine: [],
  navn: '',
  lagerFejl: false,
  // Den fact, forsiden viser; sættes tilfældigt ved opstart og tælles op af "Ny fact".
  factIndeks: 0,
  visAlle: false, // "Også i sæson" foldet ud
};

const GUIDE_RUTER = new Set(['guide', 'guide-mine', 'guide-delt']);

const TITLER = {
  guide: 'Guid mig',
  opskrifter: 'Opskrifter',
  opskrift: 'Opskrift',
  viser: 'Viser',
  vise: 'Vise',
};

function pladsholder(route) {
  const titel = TITLER[route.name] ?? 'Snapsejagt';
  return `
    <main class="side pladsholder">
      <h1 class="side-titel">${esc(titel)}</h1>
      <p class="pladsholder-tekst">Den her side er på vej. Kig forbi igen snart.</p>
      <a class="knap" href="#/">Til forsiden</a>
    </main>`;
}

let route = parseRoute(location.hash);

function visning() {
  if (route.name === 'forside') return renderHome(state);
  if (route.name === 'plante') return renderPlant(state, route.params.id);
  if (route.name === 'kort') return renderMap(state, route.params.id, route.query);
  if (GUIDE_RUTER.has(route.name)) return renderGuide();
  if (route.name === 'mine') return renderMyFinds(state);
  if (route.name === 'delt') return renderShared(state, location.hash);
  if (route.name === 'opskrifter') {
    return route.params.plantId ? renderPlantRecipes(state, route.params.plantId) : renderRecipeList(state, route.query);
  }
  if (route.name === 'opskrift') return renderRecipe(state, route.params.id);
  if (route.name === 'viser') return renderSongList(state);
  if (route.name === 'vise') return renderSong(state, route.params.id);
  return pladsholder(route);
}

// forfra: tegn siden helt om (efter en handling). Ellers opdaterer åbne sider med felter
// (Mine fund, Delt fund) kun afstandene, så en halvskrevet note ikke forsvinder.
function render({ forfra = false } = {}) {
  // Placering og net kan melde sig, før data er indlæst; boot() renderer, når de er klar.
  if (!state.data) return;
  state.now = fastDato ?? new Date();
  // Et kort, der allerede er tegnet, opdateres i stedet for at blive bygget forfra.
  if (route.name === 'kort' && mapIsMounted(route.params.id, route.query)) {
    updateMap(state);
    return;
  }
  // Guid mig opdaterer kun pil og tal, når den allerede er åben.
  if (GUIDE_RUTER.has(route.name) && guideIsMounted(route)) {
    updateGuide(state);
    return;
  }
  if (!forfra && route.name === 'mine' && mineErVist()) {
    updateMyFinds(state);
    return;
  }
  if (!forfra && route.name === 'delt' && deltErVist(location.hash)) {
    updateShared(state);
    return;
  }
  unmountMap();
  unmountGuide();
  app.innerHTML = visning() + renderNav(route);
  if (route.name === 'kort') mountMap(state, route.params.id, route.query);
  if (GUIDE_RUTER.has(route.name)) mountGuide(state, route);
}

// Velkomsten ligger uden for #app, så den ikke tegnes om (og blinker), når forsiden opdateres.
let velkomstLukket = false;

function visVelkomst() {
  if (harSetVelkomst() || velkomstLukket || document.querySelector('.velkomst')) return;
  document.body.insertAdjacentHTML('beforeend', renderFirstRun());
  document.querySelector('.velkomst [data-action="velkomst-ok"]')?.focus();
}

let stopPlacering = () => {};

function begyndPlacering() {
  stopPlacering();
  stopPlacering = startLocation(({ status, pos }) => {
    if (status === 'ok') {
      state.livePos = pos;
      updateGuide(state);
      const flyttet = !state.pos || distanceM(state.pos, pos) >= MIN_FLYT_M;
      if (state.locStatus === 'ok' && !flyttet) return;
      state.pos = pos;
    } else if (status === 'fejl' && state.locStatus === 'ok') {
      // En timeout efter et fix: behold den sidste position.
      return;
    } else if (status === 'naegtet') {
      state.pos = null;
    }
    state.locStatus = status;
    render();
  });
}

// Fokus følger med: ud på det første nye kort, og tilbage til knappen, når listen foldes sammen.
function skiftVisAlle() {
  const foer = app.querySelectorAll('.gitter .lille-link').length;
  state.visAlle = !state.visAlle;
  render();
  if (state.visAlle) {
    app.querySelectorAll('.gitter .lille-link')[foer]?.focus({ preventScroll: true });
  } else {
    const knap = app.querySelector('[data-action="vis-alle"]');
    knap?.focus({ preventScroll: true });
    knap?.scrollIntoView({ block: 'center' });
  }
}

const handlingCtx = { state, tegnForfra: () => render({ forfra: true }) };

document.addEventListener('click', (e) => {
  const knap = e.target.closest('[data-action]');
  if (!knap) return;
  if (state.data && (haandterMineFund(knap, handlingCtx) || haandterDelt(knap, handlingCtx))) return;
  if (knap.dataset.action === 'ny-fact' && state.data) naesteFact(state);
  if (knap.dataset.action === 'vis-alle' && state.data) skiftVisAlle();
  if (knap.dataset.action === 'brug-placering') {
    lukArk();
    begyndPlacering();
  }
  if (knap.dataset.action === 'velkomst-ok') {
    if (document.getElementById('velkomst-vis-ikke')?.checked) markerVelkomst();
    velkomstLukket = true;
    document.querySelector('.velkomst')?.remove();
    begyndPlacering();
  }
});

// Kortet skifter mellem kort og "Kort uden net", når nettet kommer og går. Andre sider tegnes
// ikke om, så en halvskrevet note eller et navn ikke forsvinder.
const netSkift = () => { if (route.name === 'kort') render(); };
window.addEventListener('online', netSkift);
window.addEventListener('offline', netSkift);

document.addEventListener('input', (e) => haandterInput(e, state));

window.addEventListener('hashchange', () => {
  route = parseRoute(location.hash);
  lukArk();
  render({ forfra: true });
  window.scrollTo(0, 0);
});

async function boot() {
  visVelkomst();
  hentMineFund(state);
  try {
    state.data = await loadAll();
  } catch {
    app.innerHTML = `
      <main class="side pladsholder">
        <h1 class="side-titel">Hov!</h1>
        <p class="pladsholder-tekst">Appens data kunne ikke indlæses. Prøv at genindlæse siden.</p>
      </main>`;
    return;
  }
  state.factIndeks = Math.floor(Math.random() * (state.data.facts?.length || 1));
  render();
  // Første gang venter placeringen, til velkomsten er læst, så de to ikke dukker op oven i hinanden.
  if (harSetVelkomst() || velkomstLukket) begyndPlacering();
  opdaterFund();
}

// Nye fund hentes i baggrunden og blokerer aldrig visningen. Aldrig to opdateringer på én gang.
const opdaterFund = throttledRefresh(async () => {
  const fund = await refreshFinds(state.data.fund, state.data.plants);
  if (fund !== state.data.fund) {
    state.data.fund = fund;
    render();
  }
}, { minMs: OPDATER_MIN_MS });

// En app, der har ligget i baggrunden, henter nye fund, når den kommer frem igen.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && state.data) opdaterFund();
});

boot();

// Service workeren gør appen installerbar og offline. Den registreres først efter load, så
// precachen ikke konkurrerer med første visning, og en fejl her stopper aldrig appen.
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js', { scope: './', updateViaCache: 'none' }).catch(() => {});
  });
}
