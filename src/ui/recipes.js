// Opskrifter: liste med filter, liste for én plante og den enkelte opskrift.
import { partStatus, MAANED_NAVN } from '../core/season.js';
import { escapeHtml as esc } from '../core/myFinds.js';
import { sikkerUrl } from './home.js';
import { pasPaaBoks } from './plant.js';

const KAN_LAVES = new Set(['NU', 'SIDSTE_CHANCE', 'HELE_AARET']);

// "Kan laves nu": den del af planten, opskriften bruger, er i sæson, eller ingredienten kan købes/dyrkes.
export function canMakeNow(recipe, plants, date) {
  if (recipe.koebDyrk) return true;
  const del = plants.find((p) => p.id === recipe.plante)?.dele?.find((d) => d.del === recipe.del);
  return Boolean(del) && KAN_LAVES.has(partStatus(del.maaneder, date));
}

const koebMaerke = '<span class="maerke maerke--koeb">Køb eller dyrk selv</span>';

function raekke(r, plant) {
  return `
    <li>
      <a class="raekke" href="#/opskrift/${encodeURIComponent(r.id)}">
        <img class="raekke-foto" src="${esc(plant?.foto?.fil ?? '')}" alt="" width="44" height="44" loading="lazy" decoding="async">
        <div class="raekke-tekst">
          <div class="raekke-top"><span class="raekke-navn">${esc(r.navn)}</span></div>
          <p class="raekke-linje">${esc(plant?.navn ?? '')} · ${esc(r.traekketid ?? '')}</p>
          ${r.koebDyrk ? `<p class="raekke-linje">${koebMaerke}</p>` : ''}
        </div>
      </a>
    </li>`;
}

function liste(opskrifter, plants) {
  return `<ul class="raekker">${opskrifter.map((r) => raekke(r, plants.find((p) => p.id === r.plante))).join('')}</ul>`;
}

export function renderRecipeList(state, query = '') {
  const { recipes, plants } = state.data;
  const alle = new URLSearchParams(query).get('filter') === 'alle';
  const nu = recipes.filter((r) => canMakeNow(r, plants, state.now));
  const vist = alle ? recipes : nu;
  const pille = (tekst, href, aktiv, antal) =>
    `<a class="pille${aktiv ? ' er-aktiv' : ''}" href="${href}"${aktiv ? ' aria-current="true"' : ''}>${tekst} <span class="pille-antal">${antal}</span></a>`;
  return `
    <main class="side opskrifter">
      <h1 class="side-titel">Opskrifter</h1>
      <div class="pille-raekke" role="group" aria-label="Filter">
        ${pille('Kan laves nu', '#/opskrifter', !alle, nu.length)}
        ${pille('Alle', '#/opskrifter?filter=alle', alle, recipes.length)}
      </div>
      ${liste(vist, plants)}
    </main>`;
}

export function renderPlantRecipes(state, plantId) {
  const { recipes, plants } = state.data;
  const plant = plants.find((p) => p.id === plantId);
  const vist = recipes.filter((r) => r.plante === plantId);
  if (!plant || !vist.length) return ukendt('Opskrifter', 'Jeg kender ingen opskrifter til den plante.');
  return `
    <main class="side opskrifter">
      <a class="tilbage" href="#/plante/${encodeURIComponent(plant.id)}">‹ ${esc(plant.navn)}</a>
      <h1 class="side-titel">Opskrifter: ${esc(plant.navn)}</h1>
      ${liste(vist, plants)}
    </main>`;
}

function ukendt(titel, tekst) {
  return `
    <main class="side pladsholder">
      <h1 class="side-titel">${esc(titel)}</h1>
      <p class="pladsholder-tekst">${esc(tekst)}</p>
      <a class="knap" href="#/opskrifter">Til opskrifterne</a>
    </main>`;
}

function kildeLinje(r) {
  if (r.egen || !r.kilde) return '<p class="opskrift-kilde">Egen opskrift</p>';
  const url = sikkerUrl(r.kilde.url);
  const navn = esc(r.kilde.navn ?? '');
  const tekst = url ? `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${navn}</a>` : navn;
  return `<p class="opskrift-kilde">Kilde: ${tekst}</p>`;
}

// Fremgangsmåden ligger i tip og begynder ofte med "Sådan:".
function tipSektion(tip) {
  if (!tip) return '';
  const m = /^\s*Sådan:\s*([\s\S]*)$/.exec(tip);
  return m
    ? `<h2 class="sektion-titel">Sådan</h2><p class="opskrift-tip">${esc(m[1])}</p>`
    : `<h2 class="sektion-titel">Tip</h2><p class="opskrift-tip">${esc(tip)}</p>`;
}

export function renderRecipe(state, id) {
  const { recipes, plants, songs } = state.data;
  const r = recipes.find((x) => x.id === id);
  if (!r) return ukendt('Ukendt opskrift', 'Den opskrift kender jeg ikke.');
  const plant = plants.find((p) => p.id === r.plante);
  const alk = r.alkohol;
  const felter = [
    ['Plantedel', r.del],
    ['Mængde', r.maengde],
    ['Alkohol', alk ? `${alk.maengde} ${alk.type}, ${alk.procent} %` : ''],
    ['Trækketid', r.traekketid],
    ['Sies', r.sies ? 'Ja' : r.sies === false ? 'Nej' : ''],
    ['Fortynding', r.fortynding],
    ['Smag', r.smag],
  ].filter(([, t]) => t);
  const vise = (songs ?? []).find((s) => s.type === 'ny' && s.opskrift === r.id);
  const id2 = encodeURIComponent(r.id);
  return `
    <main class="side opskrift">
      <a class="tilbage" href="#/opskrifter">‹ Opskrifter</a>
      <h1 class="plante-navn">${esc(r.navn)}</h1>
      ${r.koebDyrk ? `<p>${koebMaerke}</p>` : ''}
      ${plant ? `<p class="opskrift-plante"><a href="#/plante/${encodeURIComponent(plant.id)}">${esc(plant.navn)}</a> · ${esc(plant.latin)}</p>` : ''}
      <dl class="felter">
        ${felter.map(([n, t]) => `<div class="felt"><dt>${n}</dt><dd>${esc(t)}</dd></div>`).join('')}
      </dl>
      ${tipSektion(r.tip)}
      ${pasPaaBoks(r.advarsel, 'Pas på', `pas-paa-opskrift-${id2}`)}
      ${plant ? pasPaaBoks(plant.pasPaa, `Pas på når du plukker ${plant.navn}`, `pas-paa-plante-${id2}`) : ''}
      ${vise ? `<p class="vise-link"><a href="#/vise/${encodeURIComponent(vise.id)}">Syng: ${esc(vise.titel)}</a></p>` : ''}
      ${kildeLinje(r)}
    </main>`;
}
