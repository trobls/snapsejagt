// Forsiden "Nær mig": hilsen, dagens plante som stort kort, de øvrige i sæson, en fact,
// dagens opskrift og hvad der snart er i sæson.
import { homeList, soonList } from '../core/ranking.js';
import { nearestFinds } from '../core/finds.js';
import { nearestTown, formatDistance, distanceM } from '../core/geo.js';
import { STATUS_LABEL, MAANED_NAVN } from '../core/season.js';
import { escapeHtml as esc, mergeOwnFinds } from '../core/myFinds.js';
import { canMakeNow } from '../core/recipes.js';
import { ANSVARSFRASKRIVELSE } from './firstRun.js';

const UGEDAGE = ['søndag', 'mandag', 'tirsdag', 'onsdag', 'torsdag', 'fredag', 'lørdag'];
const DAG_MS = 24 * 60 * 60 * 1000;
// Samme radius som forsidelisten bruger til "nærmeste fund".
const NAER_M = 5000;
// Guid mig vælger blandt de 5 nærmeste registrerede fund (som plantesiden).
const GUIDE_FUND = 5;

export const MAERKE_KLASSE = {
  NU: 'maerke--nu',
  SIDSTE_CHANCE: 'maerke--sidste',
  HELE_AARET: 'maerke--hele',
  SNART: 'maerke--snart',
};

// Status som almindelig tekst på de små kort.
const STATUS_TEKST = { NU: 'I sæson', SIDSTE_CHANCE: 'Sidste chance', HELE_AARET: 'Hele året' };

const RETNING_ORD = {
  N: 'nord', NØ: 'nordøst', Ø: 'øst', SØ: 'sydøst', S: 'syd', SV: 'sydvest', V: 'vest', NV: 'nordvest',
};

// Links fra data bruges kun, hvis de er http(s).
export const sikkerUrl = (url) => (typeof url === 'string' && /^https?:\/\//i.test(url) ? url : null);

// Små stregikoner; aria-hidden, da teksten ved siden af siger det samme.
const ikon = (indhold, klasse = '') =>
  `<svg class="ikon${klasse ? ` ${klasse}` : ''}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${indhold}</svg>`;
const IKON = {
  sted: '<path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
  pil: '<path d="M12 19V5M6 11l6-6 6 6"/>',
  sigte: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>',
  kompas: '<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>',
  log: '<path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><path d="M12 7v5M9.5 9.5h5"/>',
  paere: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.4 1 1.1 1 1.8V16h5v-.3c0-.7.4-1.4 1-1.8A6 6 0 0 0 12 3z"/>',
  ny: '<path d="M20 12a8 8 0 1 1-2.3-5.7M20 4v4h-4"/>',
  chevron: '<path d="M9 6l6 6-6 6"/>',
};

const planteHref = (plant) => `#/plante/${encodeURIComponent(plant.id)}`;
// Kun egne egenskaber, så et id som "constructor" ikke rammer arvede værdier.
const egenListe = (obj, noegle) =>
  (obj && typeof obj === 'object' && Object.hasOwn(obj, noegle) && Array.isArray(obj[noegle]) ? obj[noegle] : []);

// "God lørdag." – hilsenen følger ugedagen.
export function hilsen(now) {
  return `God ${UGEDAGE[now.getDay()]}.`;
}

// Antallet i sæson, med ental og flertal. Indeholder kun tal, så den kan stå direkte i HTML.
export function antalLinje(antal) {
  if (!antal) return 'Lige nu er der <b>ingen snapse</b> i sæson.';
  return `<b>${antal} ${antal === 1 ? 'snaps' : 'snapse'}</b> venter derude.`;
}

function stedTekst(pos, towns, now) {
  const by = pos ? nearestTown(pos, towns) : null;
  const dato = `${UGEDAGE[now.getDay()]} ${now.getDate()}. ${MAANED_NAVN[now.getMonth() + 1]}`;
  return `${by ? `Nær ${by.navn}` : 'Ude i naturen'} · ${dato}`;
}

// Kort linje om dagens plante, bygget af dens egne data.
function undertekst(top) {
  if (!top) return 'Men flere er på vej. Se, hvad der snart er i sæson, længere nede.';
  const { plant, status } = top;
  if (status.status === 'SIDSTE_CHANCE') return `${plant.navn} er snart forbi – det er sidste udkald.`;
  if (plant.kendetegnKort) return `Kig efter ${plant.kendetegnKort}.`;
  const steder = (plant.levesteder ?? []).slice(0, 2);
  return steder.length ? `Kig i ${steder.join(' og ')}.` : '';
}

// Dagens opskrift: den øverste plante i sæson, der har en opskrift, som kan laves nu.
// Har planten flere, skifter valget fra dag til dag (fast hele dagen).
export function dagensOpskrift(recipes, plants, raekker, now) {
  const dag = Math.round(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / DAG_MS);
  for (const { plant } of raekker) {
    const mulige = (recipes ?? []).filter((r) => r.plante === plant.id && !r.koebDyrk && canMakeNow(r, plants, now));
    if (mulige.length) return mulige[dag % mulige.length];
  }
  return null;
}

// Guid mig til det nærmeste fund: et eget fund via dets id, ellers plantesidens nummerering.
function guideHref(state, plant, nearest, pos) {
  if (nearest.egen) {
    const fund = (state.mine ?? []).find((f) => f.plante === plant.id && f.lat === nearest.lat && f.lng === nearest.lng);
    return fund ? `#/guide/mine/${encodeURIComponent(fund.id)}?tilbage=plante` : null;
  }
  const registrerede = nearestFinds(egenListe(state.data.fund?.planter, plant.id), pos, GUIDE_FUND);
  const i = registrerede.findIndex((f) => f.lat === nearest.lat && f.lng === nearest.lng);
  return i === -1 ? null : `#/guide/${encodeURIComponent(plant.id)}/${i}`;
}

function antalINaerheden(punkter, pos) {
  return punkter.filter(([lat, lng]) => distanceM(pos, { lat, lng }) <= NAER_M).length;
}

function heltInfo(raekke, pos, antal) {
  const { plant, nearest } = raekke;
  if (!pos) {
    const steder = (plant.levesteder ?? []).slice(0, 2);
    return steder.length ? `<span>${ikon(IKON.sted)}Kig i: ${esc(steder.join(', '))}</span>` : '';
  }
  if (!nearest) return `<span>${ikon(IKON.sigte)}Ingen fund i nærheden – gå selv på jagt</span>`;
  const retning = RETNING_ORD[nearest.retning] ?? nearest.retning;
  const drej = Math.round(nearest.bearingDeg ?? 0);
  const pil = ikon(`<g transform="rotate(${drej} 12 12)">${IKON.pil}</g>`);
  return `
    <span>${pil}${esc(formatDistance(nearest.distanceM))} mod ${esc(retning)}${nearest.egen ? ' · dit fund' : ''}</span>
    <span>${ikon(IKON.sigte)}${antal} fund i nærheden</span>`;
}

function heltKort(state, raekke, pos, punkter) {
  const { plant, status, nearest } = raekke;
  const guide = pos && nearest ? guideHref(state, plant, nearest, pos) : null;
  const knapper = guide
    ? `<a class="helt-knap helt-knap--fyldt" href="${esc(guide)}">${ikon(IKON.kompas)}Guid mig</a>
       <a class="helt-knap helt-knap--glas" href="${planteHref(plant)}">Se planten</a>`
    : `<a class="helt-knap helt-knap--fyldt" href="${planteHref(plant)}">Se planten</a>`;
  const antal = pos ? antalINaerheden(punkter, pos) : 0;
  return `
    <article class="helt">
      <img class="helt-foto" src="${esc(plant.foto?.fil ?? '')}" alt="${esc(plant.navn)}" width="800" height="600" decoding="async" fetchpriority="high">
      <button type="button" class="helt-log" data-action="log-fund" data-plante="${esc(plant.id)}">${ikon(IKON.log)}Log fund her</button>
      <div class="helt-indhold">
        <span class="maerke ${MAERKE_KLASSE[status.status] ?? ''}">${esc(STATUS_LABEL[status.status])}</span>
        <h2 class="helt-navn">${esc(plant.navn)}</h2>
        <p class="helt-latin">${esc(plant.latin)}${status.del ? ` · ${esc(status.del)}` : ''}</p>
        <p class="helt-info">${heltInfo(raekke, pos, antal)}</p>
        <div class="helt-knapper">${knapper}</div>
      </div>
    </article>`;
}

function lilleFund(nearest) {
  if (!nearest) return '<span class="lille-fund lille-fund--ingen">Ingen fund i nærheden</span>';
  return `<span class="lille-fund">Set ${esc(formatDistance(nearest.distanceM))} ${esc(nearest.retning)}${nearest.egen ? ' · dit fund' : ''}</span>`;
}

// "Log fund her" står uden for kortets link, så et tryk ikke åbner plantesiden.
function lilleKort({ plant, status, nearest }, visFund) {
  const sted = (plant.levesteder ?? [])[0];
  const tekst = [STATUS_TEKST[status.status], sted].filter(Boolean).join(' · ');
  return `
    <li class="lille-kort">
      <a class="lille-link" href="${planteHref(plant)}">
        <img class="lille-foto" src="${esc(plant.foto?.fil ?? '')}" alt="" width="400" height="300" loading="lazy" decoding="async">
        <span class="lille-tekst">
          <span class="lille-navn">${esc(plant.navn)}</span>
          <span class="lille-linje">${esc(tekst)}</span>
          ${visFund ? lilleFund(nearest) : ''}
        </span>
      </a>
      <button type="button" class="lille-log" data-action="log-fund" data-plante="${esc(plant.id)}" aria-label="${esc(`Log fund af ${plant.navn} her`)}">${ikon(IKON.log)}</button>
    </li>`;
}

// Alt holdes på skærmens bredde i to kolonner. Er der mange (op mod 17 om sommeren), vises de
// vigtigste først, og resten foldes ud med "Vis alle".
const ANTAL_FOLDET = 4;

function ogsaaISaeson(raekker, visFund, visAlle) {
  if (!raekker.length) return '';
  const kanFoldes = raekker.length > ANTAL_FOLDET;
  const viste = kanFoldes && !visAlle ? raekker.slice(0, ANTAL_FOLDET) : raekker;
  const knap = kanFoldes
    ? `<button type="button" class="knap vis-alle" data-action="vis-alle" aria-expanded="${Boolean(visAlle)}">${visAlle ? 'Vis færre' : `Vis alle ${raekker.length}`}</button>`
    : '';
  return `
    <section class="sektion" aria-labelledby="sektion-ogsaa">
      <div class="sektion-top"><h2 id="sektion-ogsaa">Også i sæson</h2></div>
      <ul class="gitter">${viste.map((r) => lilleKort(r, visFund)).join('')}</ul>
      ${knap}
    </section>`;
}

// Kildelinjen til en fact { tekst, kilde: { navn, url } | null }.
function factKilde(fact) {
  if (!fact.kilde?.navn) return '';
  const url = sikkerUrl(fact.kilde.url);
  return url
    ? `Kilde: <a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(fact.kilde.navn)}</a>`
    : `Kilde: ${esc(fact.kilde.navn)}`;
}

// "Vidste du?"-boksen på plantesiden (plantens egen fact).
export function factBoks(fact) {
  const url = sikkerUrl(fact.kilde?.url);
  const kilde = fact.kilde?.navn
    ? url
      ? ` <a class="fact-kilde" href="${esc(url)}" target="_blank" rel="noopener noreferrer">Kilde: ${esc(fact.kilde.navn)}</a>`
      : ` <span class="fact-kilde">Kilde: ${esc(fact.kilde.navn)}</span>`
    : '';
  return `<aside class="fact"><span class="fact-titel">Vidste du?</span> ${esc(fact.tekst)}${kilde}</aside>`;
}

// Den valgte fact; indekset tælles op af "Ny fact" og løber rundt.
function valgtFact(facts, indeks) {
  const i = Number.isFinite(indeks) ? Math.trunc(indeks) : 0;
  return facts[((i % facts.length) + facts.length) % facts.length];
}

function vidsteDu(facts, indeks) {
  if (!facts?.length) return '';
  const fact = valgtFact(facts, indeks);
  return `
    <section class="sektion">
      <div class="vidste">
        <h2 class="vidste-maerke">${ikon(IKON.paere)}Vidste du?</h2>
        <p class="vidste-tekst" aria-live="polite">${esc(fact.tekst)}</p>
        <div class="vidste-bund">
          <span class="vidste-kilde">${factKilde(fact)}</span>
          <button type="button" class="vidste-ny" data-action="ny-fact">${ikon(IKON.ny)}Ny fact</button>
        </div>
      </div>
    </section>`;
}

let factTimer = null;

// "Ny fact": skifter kun teksten i boksen (ingen ny render), med en kort fade,
// medmindre telefonen beder om mindre bevægelse. Indekset gemmes i state, så en
// positionsopdatering ikke hopper tilbage til den forrige fact.
export function naesteFact(state) {
  const facts = state.data?.facts ?? [];
  if (!facts.length) return;
  state.factIndeks = (Number.isFinite(state.factIndeks) ? state.factIndeks : 0) + 1;
  const boks = document.querySelector('#app .vidste');
  if (!boks) return;
  const vis = () => {
    const fact = valgtFact(facts, state.factIndeks);
    boks.querySelector('.vidste-tekst').textContent = fact.tekst;
    boks.querySelector('.vidste-kilde').innerHTML = factKilde(fact);
    boks.classList.remove('skifter');
  };
  clearTimeout(factTimer);
  if (globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches) {
    vis();
    return;
  }
  boks.classList.add('skifter');
  factTimer = setTimeout(vis, 180);
}

// Et kort, der fører direkte til opskriften. Bruges på forsiden (med foto) og på plantesiden (uden).
export function opskriftKort(opskrift, foto = null) {
  const meta = [opskrift.maengde, opskrift.traekketid].filter(Boolean).join(' · ');
  return `
      <a class="dagens" href="#/opskrift/${encodeURIComponent(opskrift.id)}">
        ${foto ? `<img class="dagens-foto" src="${esc(foto)}" alt="" width="74" height="74" loading="lazy" decoding="async">` : ''}
        <span class="dagens-tekst">
          <span class="dagens-navn">${esc(opskrift.navn)}</span>
          ${opskrift.smag ? `<span class="dagens-smag">${esc(opskrift.smag)}</span>` : ''}
          ${meta ? `<span class="dagens-meta">${esc(meta)}</span>` : ''}
        </span>
        ${ikon(IKON.chevron, 'dagens-pil')}
      </a>`;
}

function saetOver(opskrift, plants) {
  if (!opskrift) return '';
  const plant = plants.find((p) => p.id === opskrift.plante);
  return `
    <section class="sektion" aria-labelledby="sektion-saet-over">
      <div class="sektion-top"><h2 id="sektion-saet-over">Sæt over i dag</h2><a href="#/opskrifter">Alle opskrifter</a></div>${opskriftKort(opskrift, plant?.foto?.fil)}
    </section>`;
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
  const chips = snart.map(({ plant, startMaaned }) => `
    <a class="chip" href="${planteHref(plant)}">
      <img src="${esc(plant.foto?.fil ?? '')}" alt="" width="26" height="26" loading="lazy" decoding="async">
      ${esc(plant.navn)} <small>${esc(MAANED_NAVN[startMaaned])}</small>
    </a>`).join('');
  return `
    <section class="sektion" aria-labelledby="sektion-snart">
      <div class="sektion-top"><h2 id="sektion-snart">Snart i sæson</h2></div>
      <div class="chips">${chips}</div>
    </section>`;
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
  const raekker = homeList(data.plants, planter, pos, now).map((r) => (
    r.nearest && erEgen(r.plant.id, r.nearest) ? { ...r, nearest: { ...r.nearest, egen: true } } : r));
  const [top, ...resten] = raekker;
  const ingenPlacering = locStatus === 'naegtet' || locStatus === 'fejl';
  const under = undertekst(top);
  return `
    <main class="side forside">
      <header class="forside-top">
        <p class="sted">${ikon(IKON.sted)}${esc(stedTekst(pos, data.towns ?? [], now))}</p>
        <span class="logo">Snapsejagt</span>
      </header>
      <h1 class="hilsen">${esc(hilsen(now))}<br>${antalLinje(raekker.length)}</h1>
      ${under ? `<p class="hilsen-under">${esc(under)}</p>` : ''}
      ${top ? heltKort(state, top, pos, planter[top.plant.id] ?? []) : ''}
      ${ingenPlacering ? placeringsBesked() : ''}
      ${ogsaaISaeson(resten, Boolean(pos), state.visAlle)}
      ${vidsteDu(data.facts, state.factIndeks)}
      ${saetOver(dagensOpskrift(data.recipes, data.plants, raekker, now), data.plants)}
      ${snartSektion(data.plants, now)}
      <details class="ansvar">
        <summary>Ansvarsfraskrivelse</summary>
        <p>${ANSVARSFRASKRIVELSE}</p>
      </details>
    </main>`;
}
