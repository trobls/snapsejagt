// Forsiden "Nær mig": hvad er i sæson, hvor man selv kan kigge, og hvor planten er set i nærheden.
import { homeList, soonList } from '../core/ranking.js';
import { factOfTheDay } from '../core/facts.js';
import { nearestTown, formatDistance } from '../core/geo.js';
import { STATUS_LABEL, MAANED_NAVN } from '../core/season.js';
import { escapeHtml as esc, mergeOwnFinds } from '../core/myFinds.js';

const UGEDAGE = ['søndag', 'mandag', 'tirsdag', 'onsdag', 'torsdag', 'fredag', 'lørdag'];
export const MAERKE_KLASSE = {
  NU: 'maerke--nu',
  SIDSTE_CHANCE: 'maerke--sidste',
  HELE_AARET: 'maerke--hele',
  SNART: 'maerke--snart',
};

// Links fra data bruges kun, hvis de er http(s).
export const sikkerUrl = (url) => (typeof url === 'string' && /^https?:\/\//i.test(url) ? url : null);

function topTekst(pos, towns, now) {
  const by = pos ? nearestTown(pos, towns) : null;
  return `${by ? by.navn : 'Ude i naturen'} · ${UGEDAGE[now.getDay()]}`;
}

function fundLinje(nearest) {
  if (!nearest) return '<p class="raekke-linje raekke-linje--ingen">Ingen fund i nærheden. Gå selv på jagt!</p>';
  const egen = nearest.egen ? ' · dit fund' : '';
  return `<p class="raekke-linje raekke-linje--fund">Set ${esc(formatDistance(nearest.distanceM))} ${esc(nearest.retning)}${egen}</p>`;
}

// "Log fund her" står uden for række-linket, så et tryk ikke åbner plantesiden.
function raekke({ plant, status, nearest }, visFund) {
  const levesteder = (plant.levesteder ?? []).slice(0, 3);
  return `
    <li>
      <a class="raekke" href="#/plante/${encodeURIComponent(plant.id)}">
        <img class="raekke-foto" src="${esc(plant.foto?.fil ?? '')}" alt="" width="44" height="44" loading="lazy" decoding="async">
        <div class="raekke-tekst">
          <div class="raekke-top">
            <span class="raekke-navn">${esc(plant.navn)}</span>
            <span class="maerke ${MAERKE_KLASSE[status.status] ?? ''}">${esc(STATUS_LABEL[status.status])}</span>
          </div>
          ${levesteder.length ? `<p class="raekke-linje">Kig i: ${esc(levesteder.join(', '))}</p>` : ''}
          ${visFund ? fundLinje(nearest) : ''}
        </div>
      </a>
      <button type="button" class="knap knap--lille raekke-log" data-action="log-fund" data-plante="${esc(plant.id)}">Log fund her</button>
    </li>`;
}

// "Snart i sæson" skal altid have indhold, også midt om vinteren, hvor intet starter den næste måned.
// Er listen tom, kigger vi en måned frem ad gangen, til der er planter, hvis sæson starter.
function snartPlanter(plants, now) {
  for (let k = 0; k < 12; k++) {
    const dato = k === 0 ? now : new Date(now.getFullYear(), now.getMonth() + k, Math.min(now.getDate(), 28), 12);
    const snart = soonList(plants, dato);
    if (snart.length) return snart;
  }
  return [];
}

function snartSektion(plants, now) {
  const snart = snartPlanter(plants, now);
  if (!snart.length) return '';
  const navne = snart
    .map(({ plant, startMaaned }) =>
      `<a href="#/plante/${encodeURIComponent(plant.id)}">${esc(plant.navn)} (${esc(MAANED_NAVN[startMaaned])})</a>`)
    .join(' · ');
  return `<p class="snart"><span class="snart-titel">Snart i sæson:</span> ${navne}</p>`;
}

// "Vidste du?"-boksen for en fact { tekst, kilde: { navn, url } | null }. Bruges også på plantesiden.
export function factBoks(fact) {
  const url = sikkerUrl(fact.kilde?.url);
  const kilde = fact.kilde?.navn
    ? url
      ? ` <a class="fact-kilde" href="${esc(url)}" target="_blank" rel="noopener noreferrer">Kilde: ${esc(fact.kilde.navn)}</a>`
      : ` <span class="fact-kilde">Kilde: ${esc(fact.kilde.navn)}</span>`
    : '';
  return `<aside class="fact"><span class="fact-titel">Vidste du?</span> ${esc(fact.tekst)}${kilde}</aside>`;
}

function factKort(facts, now) {
  if (!facts?.length) return '';
  return factBoks(factOfTheDay(facts, now));
}

function placeringsBesked() {
  return `
    <section class="besked">
      <p>Slå placering til, så kan jeg vise, hvor tæt du er på de nærmeste fund.</p>
      <button type="button" class="knap" data-action="brug-placering">Brug min placering</button>
    </section>`;
}

export function renderHome(state) {
  const { data, locStatus, now } = state;
  const pos = locStatus === 'ok' ? state.pos : null;
  // Egne fund flettes ind her i visningen; et nærmeste fund, der er eget, markeres egen: true.
  // Fund af planter, appen ikke (længere) kender, springes over.
  const kendte = new Set(data.plants.map((p) => p.id));
  const mine = (state.mine ?? []).filter((f) => kendte.has(f.plante));
  const { planter, erEgen } = mergeOwnFinds(data.fund?.planter, mine);
  const rækker = homeList(data.plants, planter, pos, now).map((r) => (
    r.nearest && erEgen(r.plant.id, r.nearest) ? { ...r, nearest: { ...r.nearest, egen: true } } : r));
  const ingenPlacering = locStatus === 'naegtet' || locStatus === 'fejl';
  return `
    <main class="side forside">
      <header class="forside-top">
        <p class="sted">${esc(topTekst(pos, data.towns, now))}</p>
        <h1 class="stort-tal">${rækker.length}<span class="prik">.</span></h1>
        <p class="stort-tal-under">snapse i sæson lige nu</p>
      </header>
      ${ingenPlacering ? placeringsBesked() : ''}
      <ul class="raekker">${rækker.map((r) => raekke(r, Boolean(pos))).join('')}</ul>
      ${snartSektion(data.plants, now)}
      ${factKort(data.facts, now)}
    </main>`;
}
