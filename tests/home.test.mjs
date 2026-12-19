// Forsiden "Nær mig": hilsen, hovedkort, også i sæson, vidste du, dagens opskrift og snart i sæson.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderHome, hilsen, antalLinje, dagensOpskrift } from '../src/ui/home.js';
import { homeList } from '../src/core/ranking.js';

const DEC = new Date(2026, 11, 18, 12); // fredag; slåen har sidste chance, enebær hele året
const JUL = new Date(2026, 6, 15, 12);  // hverken slåen eller ramsløg i sæson

const slaaen = {
  id: 'slaaen', navn: 'Slåen', latin: 'Prunus spinosa', kunKoebDyrk: false,
  dele: [{ del: 'bær', maaneder: [10, 11, 12] }],
  levesteder: ['skovbryn', 'krat'], kendetegnKort: 'blåsorte bær med hvid dug',
  foto: { fil: 'img/planter/slaaen.webp' },
};
const enebaer = {
  id: 'enebaer', navn: 'Enebær', latin: 'Juniperus communis', kunKoebDyrk: false,
  dele: [{ del: 'bær', maaneder: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] }],
  levesteder: ['heder'], kendetegnKort: 'blå bær, stikkende nåle',
  foto: { fil: 'img/planter/enebaer.webp' },
};
const ramsloeg = {
  id: 'ramsloeg', navn: 'Ramsløg', latin: 'Allium ursinum', kunKoebDyrk: false,
  dele: [{ del: 'blade', maaneder: [3, 4, 5] }],
  levesteder: ['løvskov'], kendetegnKort: 'blanke blade', foto: { fil: 'img/planter/ramsloeg.webp' },
};

const opskrift = (id, plante, del, ekstra = {}) => ({
  id, navn: `Opskrift ${id}`, plante, del, maengde: '200 g', traekketid: '1 måned', smag: 'Rund', koebDyrk: false, ...ekstra,
});
const OPSKRIFTER = [
  opskrift('slaaen-a', 'slaaen', 'bær'),
  opskrift('slaaen-b', 'slaaen', 'bær'),
  opskrift('slaaen-blomst', 'slaaen', 'blomst'), // del, planten ikke har: kan ikke laves
  opskrift('slaaen-koeb', 'slaaen', 'bær', { koebDyrk: true }),
  opskrift('enebaer-snaps', 'enebaer', 'bær'),
];

const FACTS = [
  { id: 'a', tekst: 'Fact A', kilde: { navn: 'Kilde A', url: 'https://eks.dk/a' } },
  { id: 'b', tekst: 'Fact B', kilde: null },
  { id: 'c', tekst: 'Fact C', kilde: { navn: 'Kilde C', url: 'https://eks.dk/c' } },
];

const POS = { lat: 56.17, lng: 9.55 };

function lavState(over = {}) {
  return {
    data: {
      plants: [slaaen, enebaer, ramsloeg],
      fund: { planter: { slaaen: [[56.171, 9.551, 202510], [56.18, 9.56, 202509], [57.5, 10, 202401]] } },
      recipes: OPSKRIFTER,
      songs: [],
      towns: [{ navn: 'Silkeborg', lat: 56.17, lng: 9.55 }],
      facts: FACTS,
    },
    pos: null,
    locStatus: 'ukendt',
    now: DEC,
    mine: [],
    factIndeks: 0,
    ...over,
  };
}

test('hilsen: ugedagen efter datoen', () => {
  assert.equal(hilsen(new Date(2026, 11, 19, 8)), 'God lørdag.');
  assert.equal(hilsen(new Date(2026, 11, 21, 22)), 'God mandag.');
  assert.equal(hilsen(new Date(2026, 11, 20, 0, 5)), 'God søndag.');
});

test('antalLinje: ental, flertal og ingen', () => {
  assert.equal(antalLinje(1), '<b>1 snaps</b> venter derude.');
  assert.equal(antalLinje(3), '<b>3 snapse</b> venter derude.');
  assert.match(antalLinje(0), /ingen snapse/);
});

test('Forsiden: topbjælke med by og dato, eller "Ude i naturen" uden placering', () => {
  const uden = renderHome(lavState());
  assert.ok(uden.includes('Ude i naturen · fredag 18. december'));
  assert.ok(uden.includes('Snapsejagt'));
  assert.ok(uden.includes('God fredag.'));
  assert.ok(uden.includes('<b>2 snapse</b> venter derude.'));
  const med = renderHome(lavState({ pos: POS, locStatus: 'ok' }));
  assert.ok(med.includes('Nær Silkeborg · fredag 18. december'));
});

test('Hovedkort: øverste plante med mærke, sidste udkald, Guid mig til nærmeste fund og antal fund', () => {
  const html = renderHome(lavState({ pos: POS, locStatus: 'ok' }));
  const helt = html.slice(html.indexOf('class="helt"'), html.indexOf('</article>'));
  assert.ok(helt.includes('Slåen'));
  assert.ok(helt.includes('Prunus spinosa · bær'));
  assert.ok(helt.includes('SIDSTE CHANCE'));
  assert.ok(helt.includes('href="#/guide/slaaen/0"'));
  assert.ok(helt.includes('Guid mig'));
  assert.ok(helt.includes('href="#/plante/slaaen"'));
  assert.ok(helt.includes('2 fund i nærheden'));
  assert.match(helt, /\d+ m mod nordøst/);
  assert.ok(helt.includes('data-action="log-fund" data-plante="slaaen"'));
  assert.ok(html.includes('sidste udkald'));
  // Hovedbilledet hentes med det samme; alt-teksten er plantenavnet.
  assert.match(helt, /<img class="helt-foto" src="img\/planter\/slaaen.webp" alt="Slåen"(?![^>]*loading="lazy")/);
});

test('Hovedkort: et eget fund, der er nærmest, guider til dit fund', () => {
  const mine = [{ id: 'a1', plante: 'slaaen', lat: 56.1701, lng: 9.5501, dato: '2026-12-18', note: '', kilde: 'egen' }];
  const html = renderHome(lavState({ pos: POS, locStatus: 'ok', mine }));
  assert.ok(html.includes('href="#/guide/mine/a1?tilbage=plante"'));
  assert.ok(html.includes('· dit fund'));
  assert.ok(html.includes('3 fund i nærheden'));
});

test('Hovedkort: uden placering ingen Guid mig, men Se planten og Log fund her', () => {
  const html = renderHome(lavState());
  assert.ok(!html.includes('Guid mig'));
  assert.ok(html.includes('href="#/plante/slaaen"'));
  assert.ok(html.includes('Se planten'));
  assert.ok(html.includes('data-action="log-fund" data-plante="slaaen"'));
  assert.ok(html.includes('data-action="log-fund" data-plante="enebaer"'));
});

test('Hovedkort: med placering men ingen fund i nærheden: ingen Guid mig', () => {
  const html = renderHome(lavState({ pos: { lat: 55, lng: 12 }, locStatus: 'ok' }));
  assert.ok(!html.includes('Guid mig'));
  assert.ok(html.includes('Ingen fund i nærheden'));
});

test('Også i sæson: de øvrige planter; skjult, når der kun er én', () => {
  const html = renderHome(lavState());
  assert.ok(html.includes('Også i sæson'));
  assert.ok(html.includes('href="#/plante/enebaer"'));
  assert.ok(html.includes('Hele året · heder'));
  assert.match(html, /<img[^>]*src="img\/planter\/enebaer.webp"[^>]*loading="lazy"/);
  const state = lavState();
  state.data.plants = [slaaen, ramsloeg];
  assert.ok(!renderHome(state).includes('Også i sæson'));
});

test('Vidste du: fact efter gemt indeks (med omløb), kildelink og Ny fact-knap', () => {
  const html = renderHome(lavState({ factIndeks: 2 }));
  assert.ok(html.includes('Fact C'));
  assert.ok(html.includes('href="https://eks.dk/c"'));
  assert.ok(html.includes('data-action="ny-fact"'));
  assert.ok(renderHome(lavState({ factIndeks: 4 })).includes('Fact B'));
  assert.ok(renderHome(lavState({ factIndeks: undefined })).includes('Fact A'));
  const tom = lavState();
  tom.data.facts = [];
  assert.ok(!renderHome(tom).includes('Vidste du?'));
});

test('dagensOpskrift: den øverste plantes opskrifter, fast pr. dag, kun det der kan laves nu', () => {
  const raekker = homeList([slaaen, enebaer], {}, null, DEC);
  const valgt = new Set();
  for (let d = 1; d <= 6; d++) {
    const dag = new Date(2026, 11, d, 12);
    const r = dagensOpskrift(OPSKRIFTER, [slaaen, enebaer], raekker, dag);
    assert.ok(['slaaen-a', 'slaaen-b'].includes(r.id), r.id);
    assert.equal(dagensOpskrift(OPSKRIFTER, [slaaen, enebaer], raekker, new Date(2026, 11, d, 20)).id, r.id);
    valgt.add(r.id);
  }
  assert.equal(valgt.size, 2, 'skifter fra dag til dag');
});

test('dagensOpskrift: næste plante, hvis den øverste ingen har; null uden noget i sæson', () => {
  const raekker = homeList([slaaen, enebaer], {}, null, DEC);
  const kunEnebaer = OPSKRIFTER.filter((r) => r.plante !== 'slaaen' || r.koebDyrk);
  assert.equal(dagensOpskrift(kunEnebaer, [slaaen, enebaer], raekker, DEC).id, 'enebaer-snaps');
  assert.equal(dagensOpskrift(OPSKRIFTER, [slaaen, enebaer], [], DEC), null);
});

test('Sæt over i dag: opskriftskort med plantens foto, smag, mængde og trækketid', () => {
  const html = renderHome(lavState());
  assert.ok(html.includes('Sæt over i dag'));
  assert.match(html, /href="#\/opskrift\/slaaen-[ab]"/);
  assert.ok(html.includes('200 g · 1 måned'));
  assert.ok(html.includes('Rund'));
  assert.ok(html.includes('href="#/opskrifter"'));
});

test('Snart i sæson: chips med foto, navn og måned', () => {
  const html = renderHome(lavState());
  assert.ok(html.includes('Snart i sæson'));
  assert.match(html, /href="#\/plante\/ramsloeg"[^>]*>\s*<img[^>]*loading="lazy"[^>]*>\s*Ramsløg <small>marts<\/small>/);
});

test('Tom sæson: venlig tekst, intet hovedkort, ingen opskrift, men snart i sæson', () => {
  const state = lavState({ now: JUL });
  state.data.plants = [slaaen, ramsloeg];
  const html = renderHome(state);
  assert.ok(html.includes('ingen snapse'));
  assert.ok(!html.includes('class="helt"'));
  assert.ok(!html.includes('Også i sæson'));
  assert.ok(!html.includes('Sæt over i dag'));
  assert.ok(html.includes('Snart i sæson'));
  assert.ok(html.includes('Slåen <small>oktober</small>'));
});

test('Forsiden: fjendtlige tekster fra data vises kun escapet', () => {
  const ond = `"><img src=x onerror=alert(1)>`;
  const plante = (id, maaneder) => ({
    id: `${id}${ond}`, navn: `${id}${ond}`, latin: ond, kunKoebDyrk: false,
    dele: [{ del: ond, maaneder }], levesteder: [ond], kendetegnKort: ond,
    foto: { fil: `x.webp" onerror="alert(2)` },
  });
  const a = plante('a', [10, 11, 12]);
  const b = plante('b', [12]);
  const c = plante('c', [1]);
  const state = lavState({ pos: POS, locStatus: 'ok' });
  state.data = {
    plants: [a, b, c],
    fund: { planter: { [a.id]: [[56.171, 9.551, 202510]] } },
    recipes: [{ ...opskrift(`r${ond}`, a.id, ond), navn: ond, smag: ond, maengde: ond, traekketid: ond }],
    songs: [],
    towns: [{ navn: ond, lat: 56.17, lng: 9.55 }],
    facts: [{ id: 'f', tekst: ond, kilde: { navn: ond, url: 'javascript:alert(3)' } }],
  };
  const html = renderHome(state);
  for (const stump of ['"><img', '<img src=x', '" onerror="', 'javascript:']) {
    assert.ok(!html.includes(stump), `rå stump i HTML: ${stump}`);
  }
  assert.ok(html.includes('&quot;&gt;&lt;img src=x onerror=alert(1)&gt;'));
  assert.ok(html.includes('Sæt over i dag'));
  assert.ok(html.includes('Snart i sæson'));
});

// Hovedkortet tager den øverste plante, så n + 1 planter giver n kort i "Også i sæson".
const medAntal = (n, over = {}) => {
  const state = lavState(over);
  state.data.plants = Array.from({ length: n + 1 }, (_, i) => ({ ...enebaer, id: `p${i}`, navn: `Plante ${i}` }));
  return renderHome(state);
};
const antalKort = (html) => html.split('class="lille-kort"').length - 1;

test('Også i sæson: op til fire kort vises uden knap', () => {
  for (const n of [1, 2, 3, 4]) {
    const html = medAntal(n);
    assert.equal(antalKort(html), n);
    assert.ok(!html.includes('data-action="vis-alle"'));
  }
});

test('Også i sæson: flere end fire foldes sammen bag "Vis alle" og kan foldes ud', () => {
  const foldet = medAntal(17);
  assert.equal(antalKort(foldet), 4);
  assert.match(foldet, /data-action="vis-alle" aria-expanded="false">Vis alle 17</);
  const ude = medAntal(17, { visAlle: true });
  assert.equal(antalKort(ude), 17);
  assert.match(ude, /data-action="vis-alle" aria-expanded="true">Vis færre</);
});
