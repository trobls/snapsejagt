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
  [/^facts$/, 'facts', []],
];

const FANER = [
  { id: 'naer', tekst: 'Nær mig', href: '#/' },
  { id: 'mine', tekst: 'Mine fund', href: '#/mine' },
  { id: 'opskrifter', tekst: 'Opskrifter', href: '#/opskrifter' },
  { id: 'viser', tekst: 'Viser', href: '#/viser' },
  { id: 'facts', tekst: 'Facts', href: '#/facts' },
];

const FANE_FOR_RUTE = {
  forside: 'naer', plante: 'naer', guide: 'naer', kort: 'naer',
  mine: 'mine', delt: 'mine', 'guide-mine': 'mine', 'guide-delt': 'mine',
  opskrifter: 'opskrifter', opskrift: 'opskrifter',
  viser: 'viser', vise: 'viser',
  facts: 'facts',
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
    return `<a class="fane${er ? ' er-aktiv' : ''}" href="${f.href}"${er ? ' aria-current="page"' : ''}>${f.tekst}</a>`;
  }).join('');
  return `<nav class="fanebjaelke" aria-label="Faner">${faner}</nav>`;
}
