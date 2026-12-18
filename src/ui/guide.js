// "Guid mig": en stor pil mod et fund. Kompasset læser telefonens retning; uden kompas peger pilen
// med nord op. Positionen kommer fra appens egen placeringsovervågning og forlader aldrig telefonen.
import { nearestFinds } from '../core/finds.js';
import { distanceM, bearingDeg, formatDistance } from '../core/geo.js';
import { headingFromEvent, arrowRotation, compassMode, KOMPAS_TIMEOUT_MS } from '../core/compass.js';
import { escapeHtml as esc, parseShareHash, shareQuery, datoTekst, mapTargetQuery } from '../core/myFinds.js';
import { fundTekst, aabnIKortApp } from './plant.js';

const ANTAL_FUND = 5;
const DER_M = 30;
const KALIBRERING = 'Hold telefonen fladt og drej den i et 8-tal for at kalibrere';
const GIV_ADGANG = 'Giv adgang til kompas';

// Den åbne skærm: { key, stop, setPos, vent } eller null.
let aktiv = null;

// Kun en gyldig placering: efter et afslag må et gammelt fix ikke blive ved at styre pilen.
const livePos = (state) => (state.locStatus === 'ok' ? state.livePos ?? state.pos : null);

function besked(titel, tekst, linkHref, linkTekst) {
  return `
    <h1 class="side-titel">${esc(titel)}</h1>
    <p class="pladsholder-tekst">${esc(tekst)}</p>
    <a class="knap" href="${esc(linkHref)}">${esc(linkTekst)}</a>`;
}

export function renderGuide() {
  return '<main class="side guide-side"><div id="guide"></div></main>';
}

const UGYLDIG_DELT = 'Det delte fund kunne ikke læses. Bed din ven om at sende det igen.';

// Ruterne: 'guide' (plantefund nr. i), 'guide-mine' (eget fund) og 'guide-delt' (delt link i querystrengen).
const noegle = (route) => `${route.name}|${route.params.id ?? ''}|${route.params.fundIndex ?? ''}|${route.params.findId ?? ''}|${route.query ?? ''}`;

const deltFund = (state, route) => parseShareHash(`?${route.query ?? ''}`, state.data.plants);

const egetFund = (state, route) => (state.mine ?? []).find((f) => f.id === route.params.findId);
// Guid mig fra "Dine fund" på plantesiden (?tilbage=plante) fører tilbage til plantesiden.
const fraPlanteside = (route) => new URLSearchParams(route.query ?? '').get('tilbage') === 'plante';

// Hvor tilbage-linket fører hen (også mens der ventes på placering).
function tilbageFor(state, route) {
  if (route.name === 'guide-mine') {
    const fund = egetFund(state, route);
    return fund && fraPlanteside(route) ? `#/plante/${encodeURIComponent(fund.plante)}` : '#/mine';
  }
  if (route.name === 'guide-delt') {
    const delt = deltFund(state, route);
    return delt ? `#/delt?${shareQuery(delt, { medNote: true, fra: delt.fra })}` : '#/mine';
  }
  return `#/plante/${encodeURIComponent(route.params.id)}`;
}

// Et eget fund (også et gemt delt) eller et delt link: et fast punkt.
function punktMaal(state, route) {
  const egen = route.name === 'guide-mine';
  const fund = egen ? egetFund(state, route) : deltFund(state, route);
  if (!fund) {
    return egen
      ? { fejl: besked('Mine fund', 'Det fund findes ikke længere. Gå tilbage og vælg et andet.', '#/mine', '‹ Mine fund') }
      : { fejl: besked('Delt fund', UGYLDIG_DELT, '#/', 'Til forsiden') };
  }
  const plant = state.data.plants.find((p) => p.id === fund.plante);
  if (!plant) return { fejl: besked('Ukendt plante', 'Den plante kender jeg ikke.', '#/mine', '‹ Mine fund') };
  const hvem = egen && fund.kilde === 'egen' ? 'Dit fund' : `Delt af ${fund.fra || 'en ven'}`;
  let tilbageTekst = 'Delt fund';
  if (egen) tilbageTekst = fraPlanteside(route) ? plant.navn : 'Mine fund';
  return {
    plant,
    target: { lat: fund.lat, lng: fund.lng },
    label: `${hvem} · fundet ${datoTekst(fund.dato)}`,
    tilbage: tilbageFor(state, route),
    tilbageTekst,
  };
}

// Finder målet én gang ved indgangen, med samme udvælgelse som plantesiden bruger til sine "Guid mig"-links.
function findMaal(state, route) {
  if (route.name !== 'guide') return punktMaal(state, route);
  const { params } = route;
  const plant = state.data.plants.find((p) => p.id === params.id);
  if (!plant) return { fejl: besked('Ukendt plante', 'Den plante kender jeg ikke.', '#/', 'Til forsiden') };
  const tilbage = `#/plante/${encodeURIComponent(plant.id)}`;
  const alle = state.data.fund?.planter?.[plant.id] ?? [];
  const fund = nearestFinds(alle, state.pos, ANTAL_FUND)[Number(params.fundIndex)];
  if (!fund) {
    return { fejl: besked(plant.navn, 'Det fund findes ikke længere. Gå tilbage og vælg et andet.', tilbage, `‹ ${plant.navn}`) };
  }
  return { plant, target: { lat: fund.lat, lng: fund.lng }, label: fundTekst({ yyyymm: fund.yyyymm }), tilbage };
}

export function guideIsMounted(route) {
  return Boolean(aktiv && aktiv.key === noegle(route) && document.getElementById('guide')?.isConnected);
}

export function mountGuide(state, route) {
  unmountGuide();
  const container = document.getElementById('guide');
  if (!container) return;
  const post = { key: noegle(route), venter: true, stop: () => {}, setPos: () => {} };
  aktiv = post;
  post.forsog = (st) => {
    const pos = st.locStatus === 'ok' ? st.pos : null;
    if (!pos) {
      const opgivet = st.locStatus === 'naegtet' || st.locStatus === 'fejl';
      container.innerHTML = `
        <a class="tilbage" href="${esc(tilbageFor(st, route))}">‹ Tilbage</a>
        <p class="besked">${opgivet
    ? 'Jeg kan ikke se, hvor du er. Slå placering til for at få guidning.'
    : 'Venter på din placering …'}</p>`;
      return;
    }
    // Målet findes én gang og ligger fast, mens skærmen er åben.
    post.venter = false;
    const maal = findMaal(st, route);
    if (maal.fejl) {
      container.innerHTML = maal.fejl;
      return;
    }
    const view = renderGuideView(container, maal);
    post.stop = view.stop;
    post.setPos = view.setPos;
    view.setPos(livePos(st));
  };
  post.forsog(state);
}

// Kaldes ved nye placeringer og ved gen-render: opdaterer kun pil og tal.
export function updateGuide(state) {
  if (!aktiv) return;
  if (aktiv.venter) aktiv.forsog(state);
  else aktiv.setPos(livePos(state));
}

export function unmountGuide() {
  if (!aktiv) return;
  aktiv.stop();
  aktiv = null;
}

// Selve kompasskærmen for et mål. Tager et punkt, så andre ruter (egne fund) kan genbruge den.
// "Vis på kort" åbner plantens kort centreret på målet.
export function renderGuideView(container, { plant, target, label, tilbage, tilbageTekst, kortHref }) {
  const kort = kortHref ?? `#/kort/${encodeURIComponent(plant.id)}?${mapTargetQuery(target)}`;
  container.innerHTML = `
    <a class="tilbage" href="${esc(tilbage ?? `#/plante/${encodeURIComponent(plant.id)}`)}">‹ ${esc(tilbageTekst ?? plant.navn)}</a>
    <h1 class="side-titel">${esc(plant.navn)}</h1>
    ${label ? `<p class="guide-label">${esc(label)}</p>` : ''}
    <div class="guide-pil-boks">
      <span class="guide-nord" hidden>N</span>
      <svg class="guide-pil" viewBox="0 0 100 100" role="img" aria-label="Pil mod fundet">
        <path d="M50 6 L82 62 L50 50 L18 62 Z" fill="currentColor"/>
        <path d="M50 50 L50 92" stroke="currentColor" stroke-width="8" stroke-linecap="round"/>
      </svg>
    </div>
    <p class="guide-afstand" aria-live="off">–</p>
    <p class="guide-der" hidden>Du er der! Kig efter ${esc(plant.kendetegnKort ?? 'planten')}</p>
    <p class="guide-kalibrering" hidden>${esc(KALIBRERING)}</p>
    <button type="button" class="knap knap--fyldt guide-adgang" hidden>${esc(GIV_ADGANG)}</button>
    <div class="knap-raekke guide-knapper">
      <a class="knap" href="${esc(kort)}">Vis på kort</a>
      ${aabnIKortApp(target, 'knap')}
    </div>`;

  const pil = container.querySelector('.guide-pil');
  const nord = container.querySelector('.guide-nord');
  const afstandEl = container.querySelector('.guide-afstand');
  const derEl = container.querySelector('.guide-der');
  const kalEl = container.querySelector('.guide-kalibrering');
  const adgangEl = container.querySelector('.guide-adgang');

  const DOE = globalThis.DeviceOrientationEvent;
  const harSensor = typeof DOE !== 'undefined';
  const kraeverTilladelse = harSensor && typeof DOE.requestPermission === 'function';
  let permission = kraeverTilladelse ? 'prompt' : 'na';
  let pos = null;
  let heading = null;
  let accuracy = null;
  // Kompasset får 2 sek. til at melde sig, før skærmen går i nord-op (ellers blinker nord-op ved indgangen).
  let sidsteHaendelse = permission === 'prompt' ? null : performance.now();
  let vist = null; // den "udrullede" pilvinkel, så pilen aldrig snurrer hele vejen rundt
  let frame = 0;

  const tilstand = () => compassMode({
    supported: harSensor,
    permission,
    lastEventAgoMs: sidsteHaendelse == null ? Infinity : performance.now() - sidsteHaendelse,
    accuracy,
  });

  function tegn() {
    frame = 0;
    const mode = tilstand();
    nord.hidden = mode !== 'nord-op';
    kalEl.hidden = mode !== 'nord-op';
    adgangEl.hidden = mode !== 'spoerg';
    if (!pos) {
      afstandEl.textContent = '–';
      derEl.hidden = true;
      return;
    }
    const afstand = distanceM(pos, target);
    const bearing = bearingDeg(pos, target);
    afstandEl.textContent = formatDistance(afstand);
    derEl.hidden = afstand >= DER_M;
    const vinkel = mode === 'kompas' ? arrowRotation(bearing, heading) : bearing;
    if (vist == null) {
      vist = vinkel;
    } else {
      const diff = ((vinkel - (vist % 360) + 540) % 360) - 180;
      vist += diff;
    }
    pil.style.transform = `rotate(${vist}deg)`;
    pil.dataset.vinkel = String(Math.round(vinkel));
    pil.dataset.tilstand = mode;
  }

  const planlaeg = () => { if (!frame) frame = requestAnimationFrame(tegn); };

  function paHaendelse(e) {
    const h = headingFromEvent(e);
    if (h == null) return;
    heading = h;
    accuracy = typeof e.webkitCompassAccuracy === 'number' ? e.webkitCompassAccuracy : null;
    sidsteHaendelse = performance.now();
    planlaeg();
  }

  const lyttere = [];
  const lyt = (navn) => { window.addEventListener(navn, paHaendelse); lyttere.push(navn); };
  if (harSensor) {
    if ('ondeviceorientationabsolute' in window) lyt('deviceorientationabsolute');
    lyt('deviceorientation');
  }

  adgangEl.addEventListener('click', async () => {
    try {
      permission = (await DOE.requestPermission()) === 'granted' ? 'granted' : 'denied';
    } catch {
      permission = 'denied';
    }
    // Kompasset får igen 2 sek. til at melde sig, så skærmen ikke blinker nord-op lige efter "Tillad".
    if (permission === 'granted') sidsteHaendelse = performance.now();
    planlaeg();
  });

  // Uden hændelser skifter skærmen til nord-op efter ca. 2 sek.; kontrollen kører også uden nye hændelser.
  const ur = setInterval(planlaeg, KOMPAS_TIMEOUT_MS / 4);
  planlaeg();

  return {
    setPos(p) {
      pos = p ?? null;
      planlaeg();
    },
    stop() {
      for (const navn of lyttere) window.removeEventListener(navn, paHaendelse);
      clearInterval(ur);
      if (frame) cancelAnimationFrame(frame);
    },
  };
}
