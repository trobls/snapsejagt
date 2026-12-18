// "Mine fund": egne fund på telefonen, arket "Log fund her" og deling som besked.
// En position forlader kun telefonen, når brugeren selv trykker "Del" på et af sine fund,
// og så er det fundets position, aldrig den aktuelle.
import {
  escapeHtml as esc, loadMyFinds, saveMyFinds, loadName, saveName, addFind, updateNote, removeFind,
  buildShareUrl, shareText, shareFra, datoTekst, cleanText, sortNewestFirst, MAKS_NOTE, MAKS_NAVN,
} from '../core/myFinds.js';
import { aabnIKortApp, afstandRetning } from './plant.js';

const UDEN_GPS = 'Jeg kan ikke se, hvor du er. Slå placering til for at logge et fund.';
const GEMT = 'Gemt i mine fund!';
const TOM = 'Ingen fund endnu. Tryk "Log fund her" på en plante, når du står ved den.';
export const LAGER_FEJL = 'Telefonen tillader ikke, at appen gemmer noget (måske privat browsing). '
  + 'Fund, du logger nu, forsvinder, når du lukker appen.';

// localStorage kan kaste allerede ved opslaget (fx når cookies er slået fra).
export function lager() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

export function hentMineFund(state) {
  const l = lager();
  state.mine = loadMyFinds(l);
  state.navn = loadName(l);
}

// Gemmer i state med det samme, så fundet kan bruges resten af besøget, også hvis lageret fejler.
export function gemMineFund(state, finds) {
  state.mine = finds;
  state.lagerFejl = !saveMyFinds(lager(), finds);
  return !state.lagerFejl;
}

const brugerPos = (state) => (state.locStatus === 'ok' ? state.pos : null);

// --- Arket "Log fund her" (ligger uden for #app, så en ny placering ikke sletter en halvskrevet note) ---

let lukTimer = 0;

export function lukArk() {
  clearTimeout(lukTimer);
  document.querySelector('.ark')?.remove();
}

function visArk(indhold) {
  lukArk();
  document.body.insertAdjacentHTML('beforeend', `
    <div class="ark" role="dialog" aria-modal="true" aria-labelledby="ark-titel">
      <div class="ark-kort">${indhold}</div>
    </div>`);
  const ark = document.querySelector('.ark');
  ark.addEventListener('click', (e) => { if (e.target === ark) lukArk(); });
  ark.addEventListener('keydown', (e) => { if (e.key === 'Escape') lukArk(); });
  return ark;
}

function visLogArk(state, plantId) {
  const plant = state.data.plants.find((p) => p.id === plantId && !p.kunKoebDyrk);
  if (!plant) return;
  if (!brugerPos(state)) {
    const ark = visArk(`
      <h2 class="ark-titel" id="ark-titel">${esc(plant.navn)}</h2>
      <p class="ark-tekst">${esc(UDEN_GPS)}</p>
      <div class="knap-raekke">
        <button type="button" class="knap knap--fyldt" data-action="brug-placering">Brug min placering</button>
        <button type="button" class="knap" data-action="ark-luk">Luk</button>
      </div>`);
    ark.querySelector('button')?.focus();
    return;
  }
  const ark = visArk(`
    <p class="ark-maerke">Log fund her</p>
    <h2 class="ark-titel" id="ark-titel">${esc(plant.navn)}</h2>
    <label class="felt-label" for="ark-note">Note (valgfri)</label>
    <textarea class="felt-input" id="ark-note" rows="3" maxlength="${MAKS_NOTE}"></textarea>
    <div class="knap-raekke">
      <button type="button" class="knap knap--fyldt" data-action="ark-gem" data-plante="${esc(plant.id)}">Gem</button>
      <button type="button" class="knap" data-action="ark-luk">Annullér</button>
    </div>`);
  ark.querySelector('textarea')?.focus();
}

function gemFraArk(knap, ctx) {
  const { state } = ctx;
  const ark = knap.closest('.ark');
  // Den friskeste placering bruges: fundet er der, hvor brugeren står lige nu.
  const pos = state.locStatus === 'ok' ? state.livePos ?? state.pos : null;
  if (!ark) return;
  if (!pos) {
    // Placeringen er forsvundet, mens arket var åbent: noten bliver stående, og beskeden vises i arket.
    let fejl = ark.querySelector('.ark-fejl');
    if (!fejl) {
      fejl = document.createElement('p');
      fejl.className = 'ark-tekst ark-fejl';
      fejl.setAttribute('role', 'alert');
      ark.querySelector('.knap-raekke')?.before(fejl);
    }
    fejl.textContent = UDEN_GPS;
    return;
  }
  const note = ark.querySelector('#ark-note')?.value ?? '';
  const ok = gemMineFund(state, addFind(state.mine, { plante: knap.dataset.plante, pos, note, now: new Date() }));
  ark.querySelector('.ark-kort').innerHTML = ok
    ? `<p class="ark-ok" id="ark-titel" role="status">${esc(GEMT)}</p>`
    : `<p class="ark-ok" id="ark-titel" role="status">${esc(GEMT)}</p>
       <p class="ark-tekst">${esc(LAGER_FEJL)}</p>
       <button type="button" class="knap" data-action="ark-luk">Luk</button>`;
  if (ok) lukTimer = setTimeout(lukArk, 1600);
  ctx.tegnForfra();
}

// --- Del som besked ---

function visLinkFelt(statusEl, url) {
  statusEl.textContent = '';
  const felt = document.createElement('input');
  felt.className = 'felt-input del-link';
  felt.readOnly = true;
  felt.value = url;
  felt.setAttribute('aria-label', 'Link til fundet');
  statusEl.append(felt);
  felt.focus();
  felt.select();
}

async function delFund(state, find, kort) {
  const plant = state.data.plants.find((p) => p.id === find.plante);
  const medNote = kort.querySelector('[data-felt="del-note"]')?.checked ?? true;
  // Et gemt delt fund beholder den oprindelige afsender; kun egne fund får dit navn på.
  const url = buildShareUrl(location.origin + location.pathname, find, { medNote, fra: shareFra(find, state.navn) });
  const tekst = shareText(plant?.navn ?? find.plante, find, medNote);
  const statusEl = kort.querySelector('.del-status');
  if (statusEl) statusEl.textContent = '';
  if (typeof navigator.share === 'function') {
    try {
      await navigator.share({ text: tekst, url });
      return;
    } catch (e) {
      if (e?.name === 'AbortError') return;
    }
  }
  if (typeof navigator.clipboard?.writeText === 'function') {
    try {
      await navigator.clipboard.writeText(`${tekst} ${url}`);
      if (statusEl) statusEl.textContent = 'Link kopieret!';
      return;
    } catch {
      // Videre til feltet herunder.
    }
  }
  if (statusEl) visLinkFelt(statusEl, url);
}

// --- Siden "Mine fund" ---

function fundKort(state, f, pos) {
  const plant = state.data.plants.find((p) => p.id === f.plante);
  const id = esc(f.id);
  const noteId = `note-${id}`;
  const navn = plant
    ? `<a class="mf-navn" href="#/plante/${esc(encodeURIComponent(plant.id))}">${esc(plant.navn)}</a>`
    : `<span class="mf-navn">${esc(f.plante)}</span>`;
  const fra = f.kilde === 'delt' ? ` · delt af ${esc(f.fra || 'en ven')}` : '';
  return `
    <li class="mf" data-id="${id}">
      <div class="mf-top">
        ${plant ? `<img class="raekke-foto" src="${esc(plant.foto?.fil ?? '')}" alt="" width="44" height="44" loading="lazy" decoding="async">` : ''}
        <div class="mf-tekst">
          ${navn}
          <p class="mf-dato">Fundet ${esc(datoTekst(f.dato))}${fra}</p>
          <p class="mf-afstand" data-id="${id}">${pos ? esc(afstandRetning(pos, f)) : ''}</p>
        </div>
      </div>
      <label class="felt-label" for="${noteId}">Note (valgfri)</label>
      <textarea class="felt-input mf-note" id="${noteId}" rows="2" maxlength="${MAKS_NOTE}">${esc(f.note)}</textarea>
      <div class="mf-note-raekke">
        <button type="button" class="knap knap--lille" data-action="gem-note" data-id="${id}">Gem</button>
        <span class="mf-status" role="status"></span>
      </div>
      <label class="mf-delnote"><input type="checkbox" data-felt="del-note" checked> Del noten</label>
      <div class="fund-knapper">
        <a class="knap knap--lille" href="#/guide/mine/${esc(encodeURIComponent(f.id))}">Guid mig</a>
        ${aabnIKortApp(f)}
        <button type="button" class="knap knap--lille knap--fyldt" data-action="del-fund" data-id="${id}">Del</button>
        <button type="button" class="knap knap--lille" data-action="slet-fund" data-id="${id}">Slet</button>
      </div>
      <div class="del-status" role="status"></div>
    </li>`;
}

export function renderMyFinds(state) {
  const liste = sortNewestFirst(state.mine ?? []);
  const pos = brugerPos(state);
  return `
    <main class="side mine-side">
      <h1 class="side-titel">Mine fund</h1>
      <p class="side-under">Gemmes kun på denne telefon</p>
      ${state.lagerFejl ? `<p class="besked lager-fejl">${esc(LAGER_FEJL)}</p>` : ''}
      <div class="mine-navn">
        <label class="felt-label" for="mine-navn">Dit navn til delinger</label>
        <input class="felt-input" id="mine-navn" data-felt="navn" maxlength="${MAKS_NAVN}" autocomplete="nickname"
          placeholder="Valgfrit" value="${esc(state.navn ?? '')}">
      </div>
      ${liste.length
    ? `<ul class="mf-liste">${liste.map((f) => fundKort(state, f, pos)).join('')}</ul>`
    : `<p class="ingen-fund">${esc(TOM)}</p>`}
    </main>`;
}

export const mineErVist = () => Boolean(document.querySelector('#app .mine-side'));

// Ved ny placering opdateres kun afstandene, så noter og navn, man er ved at skrive, bliver stående.
export function updateMyFinds(state) {
  const pos = brugerPos(state);
  for (const el of document.querySelectorAll('#app .mf-afstand')) {
    const f = state.mine.find((x) => x.id === el.dataset.id);
    el.textContent = pos && f ? afstandRetning(pos, f) : '';
  }
}

// Klik med data-action. Giver true, når klikket hørte til her.
export function haandterMineFund(knap, ctx) {
  const { state } = ctx;
  const handling = knap.dataset.action;
  if (handling === 'log-fund') {
    visLogArk(state, knap.dataset.plante);
    return true;
  }
  if (handling === 'ark-luk') {
    lukArk();
    return true;
  }
  if (handling === 'ark-gem') {
    gemFraArk(knap, ctx);
    return true;
  }
  const kort = knap.closest('.mf');
  const find = state.mine.find((f) => f.id === knap.dataset.id);
  if (!['gem-note', 'slet-fund', 'del-fund'].includes(handling)) return false;
  if (!kort || !find) return true;
  if (handling === 'gem-note') {
    const note = kort.querySelector('.mf-note')?.value ?? '';
    const ok = gemMineFund(state, updateNote(state.mine, find.id, note));
    const status = kort.querySelector('.mf-status');
    const rettet = state.mine.find((f) => f.id === find.id);
    kort.querySelector('.mf-note').value = rettet.note;
    if (status) status.textContent = ok ? 'Gemt' : 'Kunne ikke gemmes på telefonen';
  } else if (handling === 'slet-fund') {
    const plant = state.data.plants.find((p) => p.id === find.plante);
    if (!confirm(`Slet dit fund af ${plant?.navn ?? find.plante} fra ${datoTekst(find.dato)}?`)) return true;
    gemMineFund(state, removeFind(state.mine, find.id));
    ctx.tegnForfra();
  } else {
    delFund(state, find, kort);
  }
  return true;
}

// Navnet til delinger gemmes, mens der skrives.
export function haandterInput(e, state) {
  if (e.target?.dataset?.felt !== 'navn') return;
  state.navn = cleanText(e.target.value, MAKS_NAVN);
  if (!saveName(lager(), e.target.value)) state.lagerFejl = true;
}
