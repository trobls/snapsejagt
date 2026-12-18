// Sæsonlogik: ren og browser-sikker. Alle datoer er lokale kalenderdatoer.

export const MAANED_NAVN = [
  null, 'januar', 'februar', 'marts', 'april', 'maj', 'juni',
  'juli', 'august', 'september', 'oktober', 'november', 'december',
];

export const MAANED_KORT = [
  null, 'jan.', 'feb.', 'mar.', 'apr.', 'maj', 'jun.',
  'jul.', 'aug.', 'sep.', 'okt.', 'nov.', 'dec.',
];

export const STATUS_LABEL = {
  NU: 'NU',
  SIDSTE_CHANCE: 'SIDSTE CHANCE',
  SNART: 'SNART',
  HELE_AARET: 'HELE ÅRET',
};

const SIDSTE_CHANCE_DAGE = 21;
const SNART_DAGE = 31;
const DAG_MS = 24 * 60 * 60 * 1000;

// Hele kalenderdage fra a til b (begge lokale midnat; afrunding tåler sommertid).
function dageMellem(a, b) {
  return Math.round((b - a) / DAG_MS);
}

function dagStart(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

// Sammenhængende løb af måneder som { start, laengde }; december og januar hænger sammen.
function loeb(maaneder) {
  const sat = new Set(maaneder);
  if (sat.size === 0) return [];
  // Start ved en måned, hvis forgænger ikke er med; så virker nytårsløb uden særtilfælde.
  const starter = [];
  for (let m = 1; m <= 12; m++) {
    if (sat.has(m) && !sat.has(m === 1 ? 12 : m - 1)) starter.push(m);
  }
  return starter.map((start) => {
    let laengde = 0;
    while (sat.has(((start - 1 + laengde) % 12) + 1)) laengde++;
    return { start, laengde };
  });
}

// Beskriver status og, for SNART, hvilken måned løbet starter i.
function analyser(maaneder, date) {
  const sat = new Set(maaneder);
  if (sat.size === 12) return { status: 'HELE_AARET', startMaaned: null };
  const dag = dagStart(date);
  const aar = dag.getFullYear();
  let snartMaaned = null;
  for (const { start, laengde } of loeb(maaneder)) {
    for (const y of [aar - 1, aar, aar + 1]) {
      const foerste = new Date(y, start - 1, 1);
      const sidste = new Date(y, start - 1 + laengde, 0); // sidste dag i løbets sidste måned
      if (dag >= foerste && dag <= sidste) {
        const tilbage = dageMellem(dag, sidste);
        return {
          status: tilbage <= SIDSTE_CHANCE_DAGE ? 'SIDSTE_CHANCE' : 'NU',
          startMaaned: null,
        };
      }
      const til = dageMellem(dag, foerste);
      if (til > 0 && til <= SNART_DAGE) snartMaaned = start;
    }
  }
  if (snartMaaned !== null) return { status: 'SNART', startMaaned: snartMaaned };
  return { status: 'UDE', startMaaned: null };
}

export function partStatus(maaneder, date) {
  return analyser(maaneder, date).status;
}

const PRIORITET = ['SIDSTE_CHANCE', 'NU', 'HELE_AARET', 'SNART', 'UDE'];

export function plantStatus(plant, date) {
  let bedst = { status: 'UDE', del: null, startMaaned: null };
  for (const del of plant.dele) {
    const { status, startMaaned } = analyser(del.maaneder, date);
    if (PRIORITET.indexOf(status) < PRIORITET.indexOf(bedst.status)) {
      bedst = { status, del: del.del, startMaaned };
    }
  }
  return bedst;
}
