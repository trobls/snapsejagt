// Plantesiden i prioriteret rækkefølge: sæson, links til opskrifterne, sådan finder du den selv,
// og her er den set.
import { plantStatus, STATUS_LABEL, MAANED_KORT } from '../core/season.js';
import { nearestFinds } from '../core/finds.js';
import { formatDistance, distanceM, bearingDeg, compass8 } from '../core/geo.js';
import { mapsUrl } from '../core/mapsUrl.js';
import { escapeHtml as esc, datoTekst, sortNewestFirst } from '../core/myFinds.js';
import { MAERKE_KLASSE, sikkerUrl, factBoks, opskriftKort } from './home.js';

const ANTAL_FUND = 5;
const MAANED_BOGSTAV = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];

const brugerAgent = () => globalThis.navigator?.userAgent ?? '';

function link(url, tekst, klasse = '') {
  const href = sikkerUrl(url);
  const k = klasse ? ` class="${klasse}"` : '';
  return href
    ? `<a${k} href="${esc(href)}" target="_blank" rel="noopener noreferrer">${esc(tekst)}</a>`
    : `<span${k}>${esc(tekst)}</span>`;
}

function fundDato(yyyymm) {
  const md = MAANED_KORT[yyyymm % 100];
  const aar = Math.floor(yyyymm / 100);
  return md ? `${md} ${aar}` : String(aar);
}

// "1,8 km NV · fundet okt. 2025", eller uden placering "Fundet okt. 2025". Bruges også på kortet.
export function fundTekst(fund) {
  if (fund.distanceM == null) return `Fundet ${fundDato(fund.yyyymm)}`;
  return `${formatDistance(fund.distanceM)} ${fund.retning} · fundet ${fundDato(fund.yyyymm)}`;
}

// "1,8 km NV" fra brugerens position til et punkt.
export function afstandRetning(pos, punkt) {
  return `${formatDistance(distanceM(pos, punkt))} ${compass8(bearingDeg(pos, punkt))}`;
}

// Et eget fund: "1,8 km NV · fundet 18. dec. 2026", eller uden placering "Fundet 18. dec. 2026".
export function egetFundTekst(fund, pos) {
  const dato = datoTekst(fund.dato);
  return pos ? `${afstandRetning(pos, fund)} · fundet ${dato}` : `Fundet ${dato}`;
}

export function aabnIKortApp(fund, klasse = 'knap knap--lille') {
  return `<a class="${klasse}" href="${esc(mapsUrl(fund, brugerAgent()))}" target="_blank" rel="noopener noreferrer">Åbn i kort-app</a>`;
}

function saesonBjaelke(plant, now) {
  const denne = now.getMonth() + 1;
  const hoved = MAANED_BOGSTAV.map((b, i) =>
    `<span class="bjaelke-md${i + 1 === denne ? ' er-nu' : ''}" aria-hidden="true">${b}</span>`).join('');
  const raekker = (plant.dele ?? []).map((del) => {
    const aktive = new Set(del.maaneder);
    const navne = [...aktive].sort((a, b) => a - b).map((m) => MAANED_KORT[m]).join(', ');
    const celler = MAANED_BOGSTAV.map((_, i) => {
      const m = i + 1;
      const klasser = ['bjaelke-celle', aktive.has(m) ? 'er-aktiv' : '', m === denne ? 'er-nu' : ''].filter(Boolean).join(' ');
      return `<span class="${klasser}"></span>`;
    }).join('');
    return `
      <div class="bjaelke-raekke">
        <span class="bjaelke-del">${esc(del.del)}</span>
        <span class="bjaelke-celler" role="img" aria-label="${esc(`${del.del}: ${navne}`)}">${celler}</span>
      </div>
      ${del.brug ? `<p class="bjaelke-brug">${esc(del.brug)}</p>` : ''}`;
  }).join('');
  return `
    <div class="bjaelke">
      <div class="bjaelke-raekke bjaelke-raekke--hoved"><span class="bjaelke-del"></span><span class="bjaelke-celler">${hoved}</span></div>
      ${raekker}
    </div>`;
}

function saesonSektion(plant, now) {
  const { status } = plantStatus(plant, now);
  const maerke = STATUS_LABEL[status]
    ? `<span class="maerke ${MAERKE_KLASSE[status] ?? ''}">${esc(STATUS_LABEL[status])}</span>`
    : '';
  return `
    <section class="plante-sektion plante-saeson" aria-labelledby="sektion-saeson">
      <img class="plante-foto" src="${esc(plant.foto?.fil ?? '')}" alt="${esc(plant.navn)}" width="800" height="600" decoding="async">
      <div class="plante-hoved">
        <h1 class="plante-navn">${esc(plant.navn)}</h1>
        ${maerke}
      </div>
      <p class="plante-latin">${esc(plant.latin)}</p>
      <h2 class="sektion-titel" id="sektion-saeson">Sæson</h2>
      ${saesonBjaelke(plant, now)}
    </section>`;
}

function kildeListe(kilder, klasse) {
  const punkter = (kilder ?? []).filter((k) => k?.navn).map((k) => `<li>${link(k.url, k.navn)}</li>`).join('');
  return punkter ? `<ul class="${klasse}">${punkter}</ul>` : '';
}

// Titel og id kan sættes, så flere bokse kan stå på samme side (opskriftssiden).
export function pasPaaBoks(pasPaa, titel = 'Pas på', id = 'pas-paa-titel') {
  if (!pasPaa?.tekst) return '';
  return `
    <aside class="pas-paa" aria-labelledby="${esc(id)}">
      <h3 class="pas-paa-titel" id="${esc(id)}">${esc(titel)}</h3>
      <p>${esc(pasPaa.tekst)}</p>
      ${kildeListe(pasPaa.kilder, 'pas-paa-kilder')}
    </aside>`;
}

function findSelvSektion(plant) {
  const felter = [
    ['Levesteder', (plant.levesteder ?? []).join(', ')],
    ['Jord og lys', plant.jordOgLys],
    ['Udbredelse', plant.udbredelse],
    ['Kendetegn', plant.kendetegn],
    ['Jægertips', plant.jaegertips],
  ].filter(([, tekst]) => tekst);
  return `
    <section class="plante-sektion" aria-labelledby="sektion-find-selv">
      <h2 class="sektion-titel" id="sektion-find-selv">Sådan finder du den selv</h2>
      <dl class="felter">
        ${felter.map(([navn, tekst]) => `<div class="felt"><dt>${navn}</dt><dd>${esc(tekst)}</dd></div>`).join('')}
      </dl>
      ${pasPaaBoks(plant.pasPaa)}
    </section>`;
}

// Med placering: de 5 nærmeste (indekset i listen er det, "Guid mig" bruger). Uden: de 5 nyeste.
function udvalgteFund(alle, pos) {
  if (pos) return nearestFinds(alle, pos, ANTAL_FUND);
  return [...alle]
    .sort((a, b) => b[2] - a[2])
    .slice(0, ANTAL_FUND)
    .map(([lat, lng, yyyymm]) => ({ lat, lng, yyyymm }));
}

// "Dine fund" øverst i "Her er den set": egne (og gemte delte) fund af planten, nyeste først.
function dineFund(mine, pos) {
  if (!mine.length) return '';
  const punkter = mine.map((f) => `
    <li class="fund fund--egen">
      <p class="fund-linje">${esc(egetFundTekst(f, pos))}${f.kilde === 'delt' ? ` · delt af ${esc(f.fra || 'en ven')}` : ''}</p>
      ${f.note ? `<p class="fund-note">${esc(f.note)}</p>` : ''}
      <div class="fund-knapper">
        ${pos ? `<a class="knap knap--lille" href="#/guide/mine/${esc(encodeURIComponent(f.id))}?tilbage=plante">Guid mig</a>` : ''}
        ${aabnIKortApp(f)}
      </div>
    </li>`).join('');
  return `
    <h3 class="under-titel">Dine fund</h3>
    <ul class="fund-liste">${punkter}</ul>`;
}

function setSektion(plant, alle, mine, pos) {
  const id = encodeURIComponent(plant.id);
  let indhold;
  if (!alle.length) {
    indhold = '<p class="ingen-fund">Ingen registrerede fund endnu. Brug levestederne ovenfor og gå selv på jagt!</p>';
  } else {
    const punkter = udvalgteFund(alle, pos).map((f, i) => `
      <li class="fund">
        <p class="fund-linje">${esc(fundTekst(f))}</p>
        <div class="fund-knapper">
          ${pos ? `<a class="knap knap--lille" href="#/guide/${id}/${i}">Guid mig</a>` : ''}
          ${aabnIKortApp(f)}
        </div>
      </li>`).join('');
    indhold = `
      <ul class="fund-liste">${punkter}</ul>
      <a class="knap" href="#/kort/${id}">Vis på kort</a>`;
  }
  return `
    <section class="plante-sektion" aria-labelledby="sektion-set">
      <h2 class="sektion-titel" id="sektion-set">Her er den set</h2>
      <button type="button" class="knap knap--fyldt log-knap" data-action="log-fund" data-plante="${esc(plant.id)}">Log fund her</button>
      ${dineFund(mine, pos)}
      ${mine.length ? '<h3 class="under-titel">Registrerede fund</h3>' : ''}
      ${indhold}
    </section>`;
}

function koebDyrkSektion() {
  return `
    <section class="plante-sektion">
      <span class="maerke maerke--koeb">Køb eller dyrk selv</span>
    </section>`;
}

function opskrifterOgVise(plant, data) {
  const opskrifter = (data.recipes ?? []).filter((r) => r.plante === plant.id);
  const vise = (data.songs ?? []).find((s) => s.type === 'ny' && s.plante === plant.id);
  if (!opskrifter.length && !vise) return '';
  const titel = opskrifter.length ? `Opskrifter med ${plant.navn.toLocaleLowerCase('da')}` : 'Vise';
  return `
    <section class="plante-sektion" aria-labelledby="sektion-opskrifter">
      <h2 class="sektion-titel" id="sektion-opskrifter">${esc(titel)}</h2>
      ${opskrifter.length ? `<div class="opskrift-kort">${opskrifter.map((r) => opskriftKort(r)).join('')}</div>` : ''}
      ${vise ? `<p class="vise-link"><a href="#/vise/${encodeURIComponent(vise.id)}">Syng: ${esc(vise.titel)}</a></p>` : ''}
    </section>`;
}

function fotoKredit(foto) {
  if (!foto?.forfatter && !foto?.licens) return '';
  const dele = [];
  if (foto.forfatter) dele.push(`Foto: ${link(foto.kildeUrl, foto.forfatter)}`);
  if (foto.licens) dele.push(link(foto.licensUrl, foto.licens));
  return `<p class="fotokredit">${dele.join(' · ')}</p>`;
}

function kilder(plant) {
  const liste = kildeListe(plant.kilder, 'kilde-liste');
  return liste ? `<section class="plante-kilder"><h2 class="sektion-titel">Kilder</h2>${liste}</section>` : '';
}

// Bruges også af kortet, så et ukendt id giver samme side begge steder.
export function ukendtPlante() {
  return `
    <main class="side pladsholder">
      <h1 class="side-titel">Ukendt plante</h1>
      <p class="pladsholder-tekst">Den plante kender jeg ikke.</p>
      <a class="knap" href="#/">Til forsiden</a>
    </main>`;
}

export function renderPlant(state, id) {
  const { data, locStatus, now } = state;
  const plant = data.plants.find((p) => p.id === id);
  if (!plant) return ukendtPlante();
  const pos = locStatus === 'ok' ? state.pos : null;
  const alle = data.fund?.planter?.[plant.id] ?? [];
  const mine = sortNewestFirst((state.mine ?? []).filter((f) => f.plante === plant.id));
  return `
    <main class="side plante">
      ${saesonSektion(plant, now)}
      ${opskrifterOgVise(plant, data)}
      ${findSelvSektion(plant)}
      ${plant.kunKoebDyrk ? koebDyrkSektion() : setSektion(plant, alle, mine, pos)}
      ${plant.funFact?.tekst ? factBoks(plant.funFact) : ''}
      ${fotoKredit(plant.foto)}
      ${kilder(plant)}
    </main>`;
}
