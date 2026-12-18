// Snapseviser: oversigt med klassikerne først (kun link til teksten), derefter vores egne viser (til at synge fra).
import { escapeHtml as esc } from '../core/myFinds.js';
import { sikkerUrl } from './home.js';

function raekke(s) {
  return `
    <li>
      <a class="raekke vise-raekke" href="#/vise/${encodeURIComponent(s.id)}">
        <div class="raekke-tekst">
          <span class="raekke-navn">${esc(s.titel)}</span>
          <p class="raekke-linje">Melodi: ${esc(s.melodi)}</p>
        </div>
      </a>
    </li>`;
}

export function renderSongList(state) {
  const songs = state.data.songs ?? [];
  const sektion = (titel, type) => {
    const vist = songs.filter((s) => s.type === type);
    return vist.length ? `<h2 class="sektion-titel">${titel}</h2><ul class="raekker">${vist.map(raekke).join('')}</ul>` : '';
  };
  return `
    <main class="side viser">
      <h1 class="side-titel">Viser</h1>
      ${sektion('Klassikerne', 'klassiker')}
      ${sektion('Vores egne viser', 'ny')}
    </main>`;
}

// Vers: linjeskift bevares (CSS white-space: pre-line), luft mellem versene.
function vers(liste) {
  return `<div class="vers-liste">${liste.map((v) => `<p class="vers">${esc(v)}</p>`).join('')}</div>`;
}

function tekstLink(l) {
  const url = sikkerUrl(l?.url);
  if (!url) return '';
  return `<p><a class="knap" href="${esc(url)}" target="_blank" rel="noopener noreferrer">Find teksten</a>${l.navn ? ` <span class="vise-kilde">${esc(l.navn)}</span>` : ''}</p>`;
}

export function renderSong(state, id) {
  const { songs, plants, recipes } = state.data;
  const s = (songs ?? []).find((x) => x.id === id);
  if (!s) {
    return `
      <main class="side pladsholder">
        <h1 class="side-titel">Ukendt vise</h1>
        <p class="pladsholder-tekst">Den vise kender jeg ikke.</p>
        <a class="knap" href="#/viser">Til viserne</a>
      </main>`;
  }
  // En klassiker viser kun vers, hvis ejeren selv har indsat dem.
  const harVers = Array.isArray(s.vers) && s.vers.length && (s.type === 'ny' || s.versIndsatAfEjer === true);
  const plante = s.plante ? plants.find((p) => p.id === s.plante) : null;
  const opskrift = s.opskrift ? recipes.find((r) => r.id === s.opskrift) : null;
  const historie = (navn, tekst) => (tekst ? `<div class="felt"><dt>${navn}</dt><dd>${esc(tekst)}</dd></div>` : '');
  // Har opskriften eller planten en advarsel, peges der på den, før man smager.
  // Opskriftssiden viser både opskriftens og plantens Pas på, så den foretrækkes.
  const harPlantePasPaa = Boolean(plante?.pasPaa?.tekst);
  const pasPaaMaal = opskrift && (opskrift.advarsel?.tekst || harPlantePasPaa)
    ? { href: `#/opskrift/${encodeURIComponent(opskrift.id)}`, navn: opskrift.navn }
    : harPlantePasPaa ? { href: `#/plante/${encodeURIComponent(plante.id)}`, navn: plante.navn } : null;
  const pasPaa = pasPaaMaal
    ? `<p class="vise-pas-paa delt-advarsel">Læs »Pas på«, før du smager: <a href="${esc(pasPaaMaal.href)}">${esc(pasPaaMaal.navn)}</a></p>`
    : '';
  return `
    <main class="side vise">
      <a class="tilbage" href="#/viser">‹ Viser</a>
      <h1 class="plante-navn">${esc(s.titel)}</h1>
      <p class="vise-melodi">Melodi: ${esc(s.melodi)}</p>
      ${harVers ? vers(s.vers) : ''}
      ${s.type === 'klassiker'
        ? `<dl class="felter">${historie('Historie', s.historie)}${historie('Hvornår', s.hvornaar)}</dl>${tekstLink(s.tekstLink)}`
        : ''}
      ${pasPaa}
      ${plante || opskrift
        ? `<p class="vise-links">${opskrift ? `<a href="#/opskrift/${encodeURIComponent(opskrift.id)}">${esc(opskrift.navn)}</a>` : ''}${opskrift && plante ? ' · ' : ''}${plante ? `<a href="#/plante/${encodeURIComponent(plante.id)}">${esc(plante.navn)}</a>` : ''}</p>`
        : ''}
    </main>`;
}
