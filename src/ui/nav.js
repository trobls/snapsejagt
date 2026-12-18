// Hash-ruter og den svævende fanebjælke.

const RUTER = [
  [/^$/, 'forside', []],
  [/^mine$/, 'mine', []],
  [/^delt$/, 'delt', []],
  [/^plante\/([^/]+)$/, 'plante', ['id']],
  // Egne og delte fund før plantefund, så "mine" og "delt" aldrig læses som plante-id.
  [/^guide\/mine\/([^/]+)$/, 'guide-mine', ['findId']],
  [/^guide\/delt$/, 'guide-delt', []],
  [/^guide\/([^/]+)\/(\d+)$/, 'guide', ['id', 'fundIndex']],
  [/^kort\/([^/]+)$/, 'kort', ['id']],
  [/^opskrifter$/, 'opskrifter', []],
  [/^opskrifter\/([^/]+)$/, 'opskrifter', ['plantId']],
  [/^opskrift\/([^/]+)$/, 'opskrift', ['id']],
  [/^viser$/, 'viser', []],
  [/^vise\/([^/]+)$/, 'vise', ['id']],
];

// Ikonerne er streger i currentColor, så de følger fanens farve (lime, når den er aktiv).
const IKON = {
  naer: '<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>',
  mine: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
  opskrifter: '<path d="M10 2h4M10.5 2v4.5L8 10v10a2 2 0 0 0 2 2h4a2 2 0 0 0 2-2V10l-2.5-3.5V2M8 14h8"/>',
  viser: '<path d="M9 18V5l11-2v13"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>',
};

const FANER = [
  { id: 'naer', tekst: 'Nær mig', href: '#/' },
  { id: 'mine', tekst: 'Mine fund', href: '#/mine' },
  { id: 'opskrifter', tekst: 'Opskrifter', href: '#/opskrifter' },
  { id: 'viser', tekst: 'Viser', href: '#/viser' },
];

const FANE_FOR_RUTE = {
  forside: 'naer', plante: 'naer', guide: 'naer', kort: 'naer',
  mine: 'mine', delt: 'mine', 'guide-mine': 'mine', 'guide-delt': 'mine',
  opskrifter: 'opskrifter', opskrift: 'opskrifter',
  viser: 'viser', vise: 'viser',
};

function afkod(s) {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
}

// '#/plante/slaaen' -> { name: 'plante', params: { id: 'slaaen' }, query: '' }. Ukendte ruter giver forsiden.
export function parseRoute(hash) {
  const raa = String(hash ?? '').replace(/^#/, '');
  const q = raa.indexOf('?');
  const sti = (q === -1 ? raa : raa.slice(0, q)).replace(/^\/+|\/+$/g, '');
  const query = q === -1 ? '' : raa.slice(q + 1);
  for (const [mønster, name, navne] of RUTER) {
    const m = mønster.exec(sti);
    if (!m) continue;
    const params = {};
    navne.forEach((n, i) => { params[n] = afkod(m[i + 1]); });
    return { name, params, query };
  }
  return { name: 'forside', params: {}, query: '' };
}

export function renderNav(route) {
  const aktiv = FANE_FOR_RUTE[route.name];
  const faner = FANER.map((f) => {
    const er = f.id === aktiv;
    const ikon = `<svg class="fane-ikon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${IKON[f.id]}</svg>`;
    return `<a class="fane${er ? ' er-aktiv' : ''}" href="${f.href}"${er ? ' aria-current="page"' : ''}>${ikon}<span>${f.tekst}</span></a>`;
  }).join('');
  // Rammen fylder bunden (med safe-area), men lader klik gå igennem uden for pillen.
  return `<div class="fanebjaelke-ramme"><nav class="fanebjaelke" aria-label="Faner">${faner}</nav></div>`;
}
