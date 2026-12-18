import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateData } from '../src/core/validate.js';

const OPT = { minCounts: false, requiredIds: false };
const kilder = [{ navn: 'Naturbasen', url: 'https://naturbasen.dk/x' }];

function plant(id, over = {}) {
  return {
    id, navn: id, latin: `Latinus ${id}`, familie: 'Rosaceae', inatTaxonId: 1, kunKoebDyrk: false,
    dele: [{ del: 'bær', maaneder: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], brug: 'x' }],
    levesteder: ['skov'], jordOgLys: 'x', udbredelse: 'x', kendetegn: 'x', kendetegnKort: 'x',
    jaegertips: 'x', pasPaa: null,
    funFact: { tekst: 'x', kilde: { navn: 'n', url: 'https://x' } },
    foto: { fil: `img/planter/${id}.webp`, kildeUrl: 'https://x', forfatter: 'x', licens: 'CC BY-SA 4.0', licensUrl: 'https://x' },
    kilder, ...over,
  };
}
function recipe(id, over = {}) {
  return {
    id, navn: id, plante: 'p1', del: 'bær', maengde: 'x', alkohol: { type: 'vodka', procent: 40, maengde: '70 cl' },
    traekketid: 'x', sies: true, fortynding: 'x', smag: 'x', tip: 'x', koebDyrk: false,
    egen: true, kilde: null, advarsel: null, ...over,
  };
}
const song = (id, over = {}) => ({
  id, type: 'ny', titel: id, melodi: 'm', melodiNote: 'traditionel', vers: ['a', 'b'], plante: 'p1', opskrift: 'r1', ...over,
});
const klassiker = (id, over = {}) => ({
  id, type: 'klassiker', titel: id, melodi: 'm', historie: 'h', hvornaar: 'w',
  tekstLink: { navn: 'n', url: 'https://x' }, ...over,
});
function valid() {
  return {
    plants: [plant('p1'), plant('p2')],
    recipes: [recipe('r1')],
    facts: [{ id: 'f1', tekst: 'x', kilde: null }],
    songs: [song('s1'), klassiker('k1')],
  };
}
const run = (d, fe = () => true, o = OPT) => validateData(d, { fileExists: fe }, o);
function expectErr(d, id, opts = {}) {
  const errs = run(d, opts.fe, opts.o);
  assert.ok(errs.length > 0, 'forventede fejl');
  assert.ok(errs.some(e => e.includes(id)), `ingen fejl nævner ${id}: ${errs.join(' | ')}`);
}

test('gyldig fixtur giver []', () => assert.deepEqual(run(valid()), []));
test('uden fileExists springes filtjek over', () => {
  const d = valid();
  assert.deepEqual(validateData(d, {}, OPT), []);
  assert.deepEqual(validateData(d, undefined, OPT), []);
});

test('regel 1: manglende felt', () => {
  const d = valid(); delete d.plants[0].jaegertips; expectErr(d, 'p1');
});
test('regel 1: tomme dele/levesteder', () => {
  const d = valid(); d.plants[1].dele = []; expectErr(d, 'p2');
  const e = valid(); e.plants[0].levesteder = []; expectErr(e, 'p1');
});
test('regel 1: kilder uden url', () => {
  const d = valid(); d.plants[0].kilder = [{ navn: 'x' }]; expectErr(d, 'p1');
  const e = valid(); e.plants[0].kilder = []; expectErr(e, 'p1');
});
test('regel 1: inatTaxonId må være null, pasPaa må være null', () => {
  const d = valid(); d.plants[0].inatTaxonId = null; assert.deepEqual(run(d), []);
});
test('regel 2: pasPaa uden kilde-url', () => {
  const d = valid(); d.plants[0].pasPaa = { tekst: 'giftig', kilder: [] }; expectErr(d, 'p1');
  const e = valid(); e.plants[0].pasPaa = { tekst: 'giftig', kilder }; assert.deepEqual(run(e), []);
});
test('regel 3: rejnfan og Tanacetum vulgare forbudt', () => {
  const d = valid(); d.plants.push(plant('rejnfan')); expectErr(d, 'rejnfan');
  const e = valid(); e.plants[0].latin = 'Tanacetum vulgare'; expectErr(e, 'p1');
});
test('regel 4: Apiaceae skal være kunKoebDyrk og uden taxon', () => {
  const d = valid(); d.plants[0].familie = 'Apiaceae'; expectErr(d, 'p1');
  const e = valid(); Object.assign(e.plants[0], { familie: 'Apiaceae', kunKoebDyrk: true, inatTaxonId: 5 }); expectErr(e, 'p1');
  const f = valid(); Object.assign(f.plants[0], { familie: 'Apiaceae', kunKoebDyrk: true, inatTaxonId: null }); f.recipes[0].koebDyrk = true; assert.deepEqual(run(f), []);
});
test('regel 5: påkrævede id og kommen/kvan kunKoebDyrk', () => {
  const d = valid();
  const errs = validateData(d, {}, { minCounts: false });
  assert.ok(errs.some(e => e.includes('slaaen')));
  assert.ok(errs.some(e => e.includes('kvan')));
  const ids = ['slaaen', 'hyben', 'enebaer', 'gran', 'perikon', 'porse', 'mjoedurt', 'hyld', 'ramsloeg', 'havtorn', 'roen', 'tyttebaer', 'valnoed', 'birk', 'humle', 'kommen', 'kvan'];
  const full = valid();
  full.plants = ids.map(i => plant(i, ['kommen', 'kvan'].includes(i) ? { kunKoebDyrk: true, inatTaxonId: null } : {}));
  full.plants.find(p => p.id === 'ramsloeg').pasPaa = { tekst: 'Forveksles med liljekonval, høsttidløs og hvidløg', kilder };
  full.plants.push(plant('p1'));
  assert.deepEqual(validateData(full, {}, { minCounts: false }), []);
  const bad = structuredClone(full); bad.plants.find(p => p.id === 'kvan').kunKoebDyrk = false;
  assert.ok(validateData(bad, {}, { minCounts: false }).some(e => e.includes('kvan')));
});
test('regel 6: ramsløg-advarsel', () => {
  const d = valid(); d.plants.push(plant('ramsloeg', { pasPaa: { tekst: 'liljekonval og hvidløg', kilder } }));
  expectErr(d, 'ramsloeg');
  const e = valid(); e.plants.push(plant('ramsloeg')); expectErr(e, 'ramsloeg');
  const f = valid(); f.plants.push(plant('ramsloeg', { pasPaa: { tekst: 'liljekonval, høsttidløs, hvidløg', kilder } }));
  assert.deepEqual(run(f), []);
});
test('regel 7: malurt-opskrifter skal have advarsel med kilde', () => {
  const d = valid(); d.plants.push(plant('malurt')); d.recipes.push(recipe('m1', { plante: 'malurt' }));
  expectErr(d, 'm1');
  const e = valid(); e.plants.push(plant('malurt'));
  e.recipes.push(recipe('m1', { plante: 'malurt', advarsel: { tekst: 'sparsomt', kilder: [] } })); expectErr(e, 'm1');
  const f = valid(); f.plants.push(plant('malurt'));
  f.recipes.push(recipe('m1', { plante: 'malurt', advarsel: { tekst: 'sparsomt', kilder } })); assert.deepEqual(run(f), []);
});
test('regel 8: månedsdækning', () => {
  const d = valid();
  for (const p of d.plants) p.dele[0].maaneder = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
  const errs = run(d); assert.ok(errs.some(e => e.includes('12')), errs.join('|'));
  const e = valid(); e.plants[0].kunKoebDyrk = true; e.plants[0].inatTaxonId = null; e.plants[1].dele[0].maaneder = [1];
  e.recipes[0].koebDyrk = true;
  const errs2 = run(e); assert.ok(errs2.some(x => x.includes('Måned 2')), errs2.join('|'));
});
test('regel 9: opskrift kilde/egen', () => {
  expectErr({ ...valid(), recipes: [recipe('r1', { egen: false })] }, 'r1');
  expectErr({ ...valid(), recipes: [recipe('r1', { egen: true, kilde: { navn: 'Bog' } })] }, 'r1');
  expectErr({ ...valid(), recipes: [recipe('r1', { egen: false, kilde: { url: 'https://x' } })] }, 'r1');
  const ok = { ...valid(), recipes: [recipe('r1', { egen: false, kilde: { navn: 'Bog' } })] };
  assert.deepEqual(run(ok), []);
});
test('regel 9: plante og del skal findes, koebDyrk følger planten', () => {
  expectErr({ ...valid(), recipes: [recipe('r1', { plante: 'findesikke' })] }, 'r1');
  expectErr({ ...valid(), recipes: [recipe('r1', { del: 'rod' })] }, 'r1');
  const d = valid(); Object.assign(d.plants[0], { kunKoebDyrk: true, inatTaxonId: null });
  expectErr(d, 'r1');
  d.recipes[0].koebDyrk = true; assert.deepEqual(run(d), []);
});
test('regel 10: antal', () => {
  const errs = validateData(valid(), {}, { requiredIds: false });
  assert.ok(errs.some(e => /planter/.test(e)));
  assert.ok(errs.some(e => /opskrifter/.test(e)));
  assert.ok(errs.some(e => /facts/.test(e)));
  assert.ok(errs.some(e => /ny/.test(e)));
  assert.ok(errs.some(e => /klassiker/.test(e)));
});
test('regel 11: foto-fil og licens', () => {
  expectErr(valid(), 'p1', { fe: f => f !== 'img/planter/p1.webp' });
  for (const l of ['All rights reserved', 'CC BY-NC 4.0', 'CC BY-ND 4.0', undefined]) {
    const d = valid(); d.plants[0].foto.licens = l; expectErr(d, 'p1');
  }
  for (const l of ['CC0', 'CC BY 4.0', 'CC BY-SA 4.0']) {
    const d = valid(); d.plants[0].foto.licens = l; assert.deepEqual(run(d), []);
  }
  const d = valid(); d.plants[0].foto.licens = 'CC BY-NC 4.0';
  assert.ok(validateData(d, {}, OPT).length > 0, 'licens tjekkes uden fileExists');
});
test('regel 12: unikke id', () => {
  const d = valid(); d.plants.push(plant('p1')); expectErr(d, 'p1');
  const e = valid(); e.recipes.push(recipe('r1')); expectErr(e, 'r1');
  const f = valid(); f.facts.push({ id: 'f1', tekst: 'y', kilde: null }); expectErr(f, 'f1');
  const g = valid(); g.songs.push(song('s1')); expectErr(g, 's1');
});
test('regel 13: ny vise', () => {
  const mk = over => ({ ...valid(), songs: [song('s1', over)] });
  expectErr(mk({ melodi: '' }), 's1');
  expectErr(mk({ melodiNote: undefined }), 's1');
  expectErr(mk({ vers: ['kun et'] }), 's1');
  expectErr(mk({ plante: 'findesikke' }), 's1');
  expectErr(mk({ opskrift: 'findesikke' }), 's1');
  assert.deepEqual(run(mk({ plante: null, opskrift: null })), []);
});
test('regel 13: klassiker', () => {
  const mk = over => ({ ...valid(), songs: [klassiker('k1', over)] });
  expectErr(mk({ tekstLink: undefined }), 'k1');
  expectErr(mk({ tekstLink: { navn: 'x' } }), 'k1');
  expectErr(mk({ vers: ['a'] }), 'k1');
  expectErr(mk({ vers: ['a'], versIndsatAfEjer: false }), 'k1');
  assert.deepEqual(run(mk({ vers: ['a'], versIndsatAfEjer: true })), []);
  expectErr(mk({ type: 'ukendt' }), 'k1');
});

test('fix: forbudte planter findes uanset case/whitespace/synonym', () => {
  const a = valid(); a.plants.push(plant('Rejnfan')); expectErr(a, 'Rejnfan');
  const b = valid(); b.plants[0].navn = 'Almindelig Rejnfan'; expectErr(b, 'p1');
  for (const l of ['Tanacetum vulgare L.', 'tanacetum vulgare', '  Tanacetum   vulgare ', 'Chrysanthemum vulgare']) {
    const d = valid(); d.plants[0].latin = l; expectErr(d, 'p1');
  }
});
test('fix: Apiaceae-varianter og tom familie afvises', () => {
  for (const f of ['Apiaceae ', 'Umbelliferae', 'apiaceae', '']) {
    const d = valid(); d.plants[0].familie = f; expectErr(d, 'p1');
  }
});
test('fix: malurt og ramsløg findes via latin', () => {
  const m = valid(); m.plants[0].latin = 'Artemisia absinthium L.'; m.recipes[0].advarsel = null; expectErr(m, 'r1');
  const r = valid(); r.plants[0].latin = 'Allium ursinum'; expectErr(r, 'p1');
});
test('fix: tomme tekster afvises', () => {
  for (const k of ['navn', 'latin', 'familie', 'jordOgLys', 'udbredelse', 'kendetegn', 'kendetegnKort', 'jaegertips']) {
    const d = valid(); d.plants[0][k] = '  '; expectErr(d, 'p1');
  }
  const a = valid(); a.plants[0].pasPaa = { tekst: '', kilder }; expectErr(a, 'p1');
  const b = valid(); b.recipes[0].advarsel = { tekst: '', kilder }; expectErr(b, 'r1');
  const c = valid(); c.plants.push(plant('malurt')); c.recipes.push(recipe('m1', { plante: 'malurt', advarsel: { tekst: '', kilder } })); expectErr(c, 'm1');
});
