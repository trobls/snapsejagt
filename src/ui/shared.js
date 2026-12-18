// "Delt fund": et fund, en ven har sendt som link (#/delt?…). Alt i linket er fjendtligt:
// det valideres af parseShareHash, og note og navn vises kun som escapet tekst.
// At åbne linket sender intet nogen steder hen.
import {
  escapeHtml as esc, parseShareHash, shareQuery, addFind, datoTekst, mapTargetQuery,
} from '../core/myFinds.js';
import { aabnIKortApp, afstandRetning } from './plant.js';
import { gemMineFund, LAGER_FEJL } from './myFinds.js';

const UGYLDIG = 'Det delte fund kunne ikke læses. Bed din ven om at sende det igen.';
const GEMT = 'Gemt i mine fund!';
export const IPHONE_TIP = 'På iPhone åbner links fra Beskeder i Safari, og Safari gemmer fund for sig, '
  + 'adskilt fra appen på hjemmeskærmen. Gem fundet her, så ligger det i Safari.';

// Tippet giver kun mening i browseren; i den installerede app er man allerede det rigtige sted.
function erInstalleret() {
  try {
    return globalThis.navigator?.standalone === true
      || globalThis.matchMedia?.('(display-mode: standalone)')?.matches === true;
  } catch {
    return false;
  }
}

// Det delte fund, der står på skærmen, så en ny placering kun opdaterer afstanden.
let vist = null;

const brugerPos = (state) => (state.locStatus === 'ok' ? state.pos : null);

const erSamme = (a, b) => a.plante === b.plante && a.lat === b.lat && a.lng === b.lng && a.dato === b.dato;
const erGemt = (state, delt) => (state.mine ?? []).some((f) => erSamme(f, delt));

function ugyldigt() {
  return `
    <main class="side delt-side">
      <h1 class="side-titel">Delt fund</h1>
      <p class="besked delt-ugyldig">${esc(UGYLDIG)}</p>
      <a class="knap" href="#/">Til forsiden</a>
    </main>`;
}

export function renderShared(state, hash) {
  const delt = parseShareHash(hash, state.data.plants);
  vist = delt ? { hash, delt } : null;
  if (!delt) return ugyldigt();
  const plant = state.data.plants.find((p) => p.id === delt.plante);
  const pos = brugerPos(state);
  const hvem = delt.fra ? `${delt.fra} har delt et fund` : 'En ven har delt et fund';
  // Guid mig-linket bygges af de validerede værdier, aldrig af den rå hash.
  const guide = `#/guide/delt?${shareQuery(delt, { medNote: true, fra: delt.fra })}`;
  const kort = `#/kort/${encodeURIComponent(plant.id)}?${mapTargetQuery(delt)}`;
  const gem = erGemt(state, delt)
    ? `<span class="delt-gemt" role="status">${esc(GEMT)}</span>`
    : '<button type="button" class="knap knap--lille knap--fyldt" data-action="gem-delt">Gem i mine fund</button>';
  return `
    <main class="side delt-side">
      <h1 class="side-titel">Delt fund</h1>
      <section class="delt-kort">
        <p class="delt-fra">${esc(hvem)}</p>
        <div class="mf-top">
          <img class="raekke-foto" src="${esc(plant.foto?.fil ?? '')}" alt="" width="44" height="44" decoding="async">
          <div class="mf-tekst">
            <a class="mf-navn" href="#/plante/${esc(encodeURIComponent(plant.id))}">${esc(plant.navn)}</a>
            <p class="mf-dato">Fundet ${esc(datoTekst(delt.dato))}</p>
            <p class="mf-afstand">${pos ? esc(afstandRetning(pos, delt)) : ''}</p>
          </div>
        </div>
        ${delt.note ? `<p class="delt-note">${esc(delt.note)}</p>` : ''}
        ${state.lagerFejl ? `<p class="delt-advarsel">${esc(LAGER_FEJL)}</p>` : ''}
        <div class="fund-knapper">
          ${gem}
          <a class="knap knap--lille" href="${esc(guide)}">Guid mig</a>
          <a class="knap knap--lille" href="${esc(kort)}">Vis på kort</a>
          ${aabnIKortApp(delt)}
        </div>
        ${erInstalleret() ? '' : `<p class="delt-tip">${esc(IPHONE_TIP)}</p>`}
      </section>
    </main>`;
}

export function deltErVist(hash) {
  return Boolean(vist && vist.hash === hash && document.querySelector('#app .delt-side'));
}

export function updateShared(state) {
  const el = document.querySelector('#app .delt-kort .mf-afstand');
  if (!el || !vist) return;
  const pos = brugerPos(state);
  el.textContent = pos ? afstandRetning(pos, vist.delt) : '';
}

export function haandterDelt(knap, ctx) {
  if (knap.dataset.action !== 'gem-delt') return false;
  const { state } = ctx;
  // Læses igen fra adresselinjen og valideres; intet tages fra DOM'en.
  const delt = parseShareHash(location.hash, state.data.plants);
  if (!delt) return true;
  if (!erGemt(state, delt)) {
    const [aar, md, dag] = delt.dato.split('-').map(Number);
    gemMineFund(state, addFind(state.mine, {
      plante: delt.plante,
      pos: { lat: delt.lat, lng: delt.lng },
      note: delt.note,
      now: new Date(aar, md - 1, dag, 12),
      kilde: 'delt',
      fra: delt.fra,
    }));
  }
  ctx.tegnForfra();
  return true;
}
