// Facts: dagens fact øverst med accentkant, derefter resten i en lodret liste.
import { factOfTheDay } from '../core/facts.js';
import { escapeHtml as esc } from '../core/myFinds.js';
import { sikkerUrl } from './home.js';

function kort(fact, idag) {
  const url = sikkerUrl(fact.kilde?.url);
  const kilde = fact.kilde?.navn
    ? url
      ? `<a class="fact-kilde" href="${esc(url)}" target="_blank" rel="noopener noreferrer">Kilde: ${esc(fact.kilde.navn)}</a>`
      : `<span class="fact-kilde">Kilde: ${esc(fact.kilde.navn)}</span>`
    : '';
  return `
    <li class="fact-kort${idag ? ' fact-kort--idag' : ''}">
      ${idag ? '<span class="fact-titel">Dagens fact</span>' : ''}
      <p>${esc(fact.tekst)}</p>
      ${kilde}
    </li>`;
}

export function renderFacts(state) {
  const facts = state.data.facts ?? [];
  if (!facts.length) return '<main class="side facts"><h1 class="side-titel">Facts</h1></main>';
  const idag = factOfTheDay(facts, state.now);
  return `
    <main class="side facts">
      <h1 class="side-titel">Facts</h1>
      <ul class="fact-liste">
        ${kort(idag, true)}
        ${facts.filter((f) => f !== idag).map((f) => kort(f, false)).join('')}
      </ul>
    </main>`;
}
