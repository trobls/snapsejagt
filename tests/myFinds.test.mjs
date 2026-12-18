import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  escapeHtml, loadMyFinds, saveMyFinds, loadName, saveName, addFind, updateNote, removeFind,
  ownAsFund, mergeOwnFinds, sortNewestFirst, buildShareUrl, parseShareHash, shareText, datoTekst, cleanText,
  MINE_FUND_KEY, NAVN_KEY,
} from '../src/core/myFinds.js';

const plants = [
  { id: 'slaaen', navn: 'Slåen', kunKoebDyrk: false },
  { id: 'kommen', navn: 'Kommen', kunKoebDyrk: true },
];
const now = new Date(2026, 11, 18, 14, 30);
const pos = { lat: 56.1700123456, lng: 9.5500987654 };

function hukommelse(start = {}) {
  const data = { ...start };
  return {
    data,
    getItem: (k) => (k in data ? data[k] : null),
    setItem: (k, v) => { data[k] = String(v); },
  };
}

const fejlLager = {
  getItem: () => { throw new Error('SecurityError'); },
  setItem: () => { throw new Error('QuotaExceededError'); },
};

test('escapeHtml: HTML-tegn og anførselstegn escapes, null og tal bliver tekst', () => {
  assert.equal(escapeHtml('<img src=x onerror="alert(1)">'), '&lt;img src=x onerror=&quot;alert(1)&quot;&gt;');
  assert.equal(escapeHtml("Tom & Jerry's"), 'Tom &amp; Jerry&#39;s');
  assert.equal(escapeHtml(null), '');
  assert.equal(escapeHtml(5), '5');
});

test('escapeHtml: en script-note indeholder hverken < eller >', () => {
  const s = escapeHtml('<img src=x onerror=alert(1)>');
  assert.ok(!s.includes('<'));
  assert.ok(!s.includes('>'));
});

test('addFind: ny array, fundets felter, 5 decimaler og id-format', () => {
  const før = [];
  const efter = addFind(før, { plante: 'slaaen', pos, note: '  bag laden  ', now });
  assert.notEqual(efter, før);
  assert.equal(før.length, 0);
  assert.equal(efter.length, 1);
  const f = efter[0];
  assert.equal(f.plante, 'slaaen');
  assert.equal(f.lat, 56.17001);
  assert.equal(f.lng, 9.5501);
  assert.equal(f.dato, '2026-12-18');
  assert.equal(f.note, 'bag laden');
  assert.equal(f.kilde, 'egen');
  assert.equal(f.fra, undefined);
  assert.match(f.id, /^[0-9a-z]+$/);
  assert.ok(f.id.length > 4);
});

test('addFind: delt fund med fra, note og navn afkortes og renses', () => {
  const lang = 'x'.repeat(400);
  const [f] = addFind([], { plante: 'slaaen', pos, note: `a\u0000b\nc${lang}`, now, kilde: 'delt', fra: `Ib\u202E${'y'.repeat(100)}` });
  assert.equal(f.kilde, 'delt');
  assert.equal(f.note.length, 280);
  assert.ok(f.note.startsWith('ab c'));
  assert.equal(f.fra.length, 40);
  assert.ok(!f.fra.includes('\u202E'));
});

test('addFind: to fund i træk får forskellige id', () => {
  const a = addFind([], { plante: 'slaaen', pos, note: '', now });
  const b = addFind(a, { plante: 'slaaen', pos, note: '', now });
  assert.notEqual(b[0].id, b[1].id);
});

test('updateNote og removeFind laver ny array og ændrer ikke input', () => {
  const liste = addFind(addFind([], { plante: 'slaaen', pos, note: 'en', now }), { plante: 'slaaen', pos, note: 'to', now });
  const kopi = structuredClone(liste);
  const [a, b] = liste;

  const rettet = updateNote(liste, a.id, '  ny <b>note</b> ');
  assert.notEqual(rettet, liste);
  assert.deepEqual(liste, kopi);
  assert.equal(rettet[0].note, 'ny <b>note</b>');
  assert.equal(rettet[1], b);

  const slettet = removeFind(liste, a.id);
  assert.notEqual(slettet, liste);
  assert.deepEqual(liste, kopi);
  assert.deepEqual(slettet.map((f) => f.id), [b.id]);
});

test('loadMyFinds: ugyldig JSON, intet gemt, fejlende lager og forkerte poster', () => {
  assert.deepEqual(loadMyFinds(hukommelse({ [MINE_FUND_KEY]: '{' })), []);
  assert.deepEqual(loadMyFinds(hukommelse()), []);
  assert.deepEqual(loadMyFinds(fejlLager), []);
  assert.deepEqual(loadMyFinds(null), []);
  assert.deepEqual(loadMyFinds(hukommelse({ [MINE_FUND_KEY]: '{"a":1}' })), []);
  const godt = addFind([], { plante: 'slaaen', pos, note: 'ok', now })[0];
  const lager = hukommelse({ [MINE_FUND_KEY]: JSON.stringify([godt, { id: 'x', plante: 'slaaen', lat: 'nej' }, null]) });
  assert.deepEqual(loadMyFinds(lager), [godt]);
});

test('saveMyFinds og loadMyFinds: rundtur, og false når lageret fejler', () => {
  const lager = hukommelse();
  const liste = addFind([], { plante: 'slaaen', pos, note: 'æøå', now });
  assert.equal(saveMyFinds(lager, liste), true);
  assert.ok(MINE_FUND_KEY in lager.data);
  assert.deepEqual(loadMyFinds(lager), liste);
  assert.equal(saveMyFinds(fejlLager, liste), false);
  assert.equal(saveMyFinds(null, liste), false);
});

test('loadName og saveName: renses, afkortes og tåler fejlende lager', () => {
  const lager = hukommelse();
  assert.equal(loadName(lager), '');
  assert.equal(saveName(lager, `  Mette\u0007 ${'z'.repeat(60)}`), true);
  assert.ok(NAVN_KEY in lager.data);
  assert.equal(loadName(lager).length, 40);
  assert.ok(loadName(lager).startsWith('Mette z'));
  assert.equal(loadName(fejlLager), '');
  assert.equal(saveName(fejlLager, 'x'), false);
});

test('ownAsFund: [[lat,lng,202612]] for et fund dateret 2026-12-18', () => {
  const liste = addFind([], { plante: 'slaaen', pos, note: '', now });
  assert.deepEqual({ ...ownAsFund(liste) }, { slaaen: [[56.17001, 9.5501, 202612]] });
  assert.deepEqual({ ...ownAsFund([]) }, {});
});

test('mergeOwnFinds: fletter egne fund ind uden at ændre input og husker, hvilke der er egne', () => {
  const officielle = { slaaen: [[56.2, 9.5, 202510]], hyld: [[56.0, 9.0, 202407]] };
  const kopi = structuredClone(officielle);
  const liste = addFind([], { plante: 'slaaen', pos, note: '', now });
  const { planter, erEgen } = mergeOwnFinds(officielle, liste);
  assert.deepEqual(officielle, kopi);
  assert.equal(planter.slaaen.length, 2);
  assert.deepEqual(planter.hyld, officielle.hyld);
  assert.equal(erEgen('slaaen', { lat: 56.17001, lng: 9.5501, yyyymm: 202612 }), true);
  assert.equal(erEgen('slaaen', { lat: 56.2, lng: 9.5, yyyymm: 202510 }), false);
  assert.equal(mergeOwnFinds(undefined, []).planter.slaaen, undefined);
});

test('buildShareUrl og parseShareHash: rundtur med æøå og & i noten', () => {
  const [f] = addFind([], { plante: 'slaaen', pos, note: 'Bag laden & æøå = ? #godt', now });
  const url = buildShareUrl('https://eks.dk/snapsejagt/', f, { medNote: true, fra: 'Søs & Bo' });
  assert.ok(url.startsWith('https://eks.dk/snapsejagt/#/delt?p=slaaen&lat=56.17001&lng=9.5501&d=2026-12-18&n='));
  const hash = url.slice(url.indexOf('#'));
  assert.deepEqual(parseShareHash(hash, plants), {
    plante: 'slaaen', lat: 56.17001, lng: 9.5501, dato: '2026-12-18', note: 'Bag laden & æøå = ? #godt', fra: 'Søs & Bo',
  });
});

test('buildShareUrl: uden note og uden navn kommer n og fra ikke med', () => {
  const [f] = addFind([], { plante: 'slaaen', pos, note: 'hemmelig', now });
  const url = buildShareUrl('https://eks.dk/', f, { medNote: false, fra: '' });
  assert.equal(url, 'https://eks.dk/#/delt?p=slaaen&lat=56.17001&lng=9.5501&d=2026-12-18');
  const parsed = parseShareHash(url.slice(url.indexOf('#')), plants);
  assert.equal(parsed.note, '');
  assert.equal(parsed.fra, '');
});

test('parseShareHash: ukendt plante, lat=40 eller uden d giver null', () => {
  assert.equal(parseShareHash('#/delt?p=ukendt&lat=56.1&lng=9.5&d=2026-01-01', plants), null);
  assert.equal(parseShareHash('#/delt?p=slaaen&lat=40&lng=9.5&d=2026-01-01', plants), null);
  assert.equal(parseShareHash('#/delt?p=slaaen&lat=56.1&lng=9.5', plants), null);
});

test('parseShareHash: afviser fjendtlige og ødelagte værdier', () => {
  const ok = (q) => parseShareHash(`#/delt?${q}`, plants);
  const basis = 'p=slaaen&lat=56.1&lng=9.5&d=2026-01-01';
  assert.ok(ok(basis));
  assert.equal(parseShareHash('', plants), null);
  assert.equal(parseShareHash('#/delt', plants), null);
  assert.equal(ok('p=slaaen&lat=56.1&lng=16&d=2026-01-01'), null);
  assert.equal(ok('p=slaaen&lat=56.1&lng=7.7&d=2026-01-01'), null);
  assert.equal(ok('p=slaaen&lat=58&lng=9.5&d=2026-01-01'), null);
  assert.equal(ok('p=slaaen&lat=56.1abc&lng=9.5&d=2026-01-01'), null);
  assert.equal(ok('p=slaaen&lat=Infinity&lng=9.5&d=2026-01-01'), null);
  assert.equal(ok('p=slaaen&lat=5.61e1&lng=9.5&d=2026-01-01'), null);
  assert.equal(ok('p=slaaen&lat=&lng=9.5&d=2026-01-01'), null);
  assert.equal(ok('p=slaaen&lat=56.1&lng=9.5&d=2026-02-30'), null);
  assert.equal(ok('p=slaaen&lat=56.1&lng=9.5&d=2026-1-01'), null);
  assert.equal(ok('p=slaaen&lat=56.1&lng=9.5&d=26-01-01x'), null);
  assert.equal(ok('p=kommen&lat=56.1&lng=9.5&d=2026-01-01'), null, 'køb/dyrk-planter har ingen fund');
  assert.equal(ok('p=__proto__&lat=56.1&lng=9.5&d=2026-01-01'), null);
  assert.equal(ok('p=toString&lat=56.1&lng=9.5&d=2026-01-01'), null);
  assert.equal(ok(`${basis}&n=${'a'.repeat(5000)}`), null, 'alt for lange links afvises');
  assert.equal(ok(`${basis}&n=%E0%A4%A`)?.plante, 'slaaen', 'ødelagt procent-kodning får ikke koden til at kaste');
});

test('parseShareHash: noten afkortes til 280 tegn, navnet til 40, og styretegn fjernes', () => {
  const note = encodeURIComponent(`<script>alert(1)</script>\u0000\u202E${'n'.repeat(400)}`);
  const fra = encodeURIComponent(`Ib\u0007${'f'.repeat(100)}`);
  const r = parseShareHash(`#/delt?p=slaaen&lat=56.1&lng=9.5&d=2026-01-01&n=${note}&fra=${fra}`, plants, now);
  assert.equal(r.note.length, 280);
  assert.ok(r.note.startsWith('<script>alert(1)</script>'), 'noten er ren tekst; escaping sker ved visning');
  assert.ok(!/[\u0000-\u001F\u202E]/.test(r.note));
  assert.equal(r.fra.length, 40);
  assert.ok(r.fra.startsWith('Ibf'));
});

test('buildShareUrl: det længst mulige gyldige link kan læses igen', () => {
  const [f] = addFind([], { plante: 'slaaen', pos, note: '🍒'.repeat(400), now });
  const url = buildShareUrl('https://eks.dk/snapsejagt/', f, { medNote: true, fra: '🍒'.repeat(60) });
  const r = parseShareHash(url.slice(url.indexOf('#')), plants);
  assert.equal(Array.from(r.note).length, 280);
  assert.equal(Array.from(r.fra).length, 40);
});

test('shareText: dansk dato, note med og uden', () => {
  const [f] = addFind([], { plante: 'slaaen', pos, note: 'bag laden.', now });
  assert.equal(shareText('Slåen', f, true), 'Slåen – fundet 18. dec. 2026 – bag laden. Åbn i Snapsejagt:');
  assert.equal(shareText('Slåen', f, false), 'Slåen – fundet 18. dec. 2026. Åbn i Snapsejagt:');
  assert.equal(shareText('Slåen', { ...f, note: '' }, true), 'Slåen – fundet 18. dec. 2026. Åbn i Snapsejagt:');
});

test('sortNewestFirst: nyeste dato først, ændrer ikke input', () => {
  const liste = [
    { id: 'a', dato: '2025-10-01' }, { id: 'c', dato: '2026-12-18' }, { id: 'b', dato: '2026-12-18' },
  ];
  assert.deepEqual(sortNewestFirst(liste).map((f) => f.id), ['c', 'b', 'a']);
  assert.deepEqual(liste.map((f) => f.id), ['a', 'c', 'b']);
});

test('datoTekst og cleanText', () => {
  assert.equal(datoTekst('2026-05-03'), '3. maj 2026');
  assert.equal(datoTekst('2025-10-21'), '21. okt. 2025');
  assert.equal(cleanText('  a\tb\r\nc\u0000d  ', 10), 'a b cd');
  assert.equal(cleanText('🍒🍒🍒', 2), '🍒🍒', 'afkortning deler ikke emoji i to');
  assert.equal(cleanText(null, 5), '');
});

test('plante-id som constructor/__proto__/toString får hverken load, ownAsFund eller mergeOwnFinds til at kaste', () => {
  const ond = ['constructor', '__proto__', 'toString', 'hasOwnProperty'].map((plante, i) => ({
    id: `ond${i}`, plante, lat: 56.1, lng: 9.5, dato: '2026-12-18', note: '', kilde: 'egen',
  }));
  const lager = hukommelse({ [MINE_FUND_KEY]: JSON.stringify(ond) });
  // __proto__, toString og hasOwnProperty falder allerede ved plante-id-tegnsættet; constructor går igennem.
  assert.deepEqual(loadMyFinds(lager).map((f) => f.plante), ['constructor']);
  // ownAsFund og mergeOwnFinds tåler dem alle, også uden om loadMyFinds.
  const liste = ond;
  const fund = ownAsFund(liste);
  assert.deepEqual(fund.__proto__, [[56.1, 9.5, 202612]]);
  assert.deepEqual(fund.hasOwnProperty, [[56.1, 9.5, 202612]]);
  assert.deepEqual(fund.constructor, [[56.1, 9.5, 202612]]);
  assert.deepEqual(fund.toString, [[56.1, 9.5, 202612]]);
  const { planter, erEgen } = mergeOwnFinds({ slaaen: [[56.2, 9.5, 202510]] }, liste);
  assert.deepEqual(planter.constructor, [[56.1, 9.5, 202612]]);
  assert.deepEqual(planter.slaaen, [[56.2, 9.5, 202510]]);
  assert.equal(erEgen('constructor', { lat: 56.1, lng: 9.5, yyyymm: 202612 }), true);
  assert.equal(planter.hyld, undefined);
});

test('loadMyFinds: kræver pænt id og plante-id og dropper dubletter (første vinder)', () => {
  const godt = { id: 'abc123', plante: 'slaaen', lat: 56.1, lng: 9.5, dato: '2026-12-18', note: 'første', kilde: 'egen' };
  const lager = hukommelse({ [MINE_FUND_KEY]: JSON.stringify([
    godt,
    { ...godt, note: 'dublet' },
    { ...godt, id: 'x"><img>' },
    { ...godt, id: 'ABC' },
    { ...godt, id: 'ok2', plante: 'Slåen <b>' },
  ]) });
  assert.deepEqual(loadMyFinds(lager), [godt]);
});

test('parseShareHash: dato mere end ca. et døgn efter nu afvises', () => {
  const nu = new Date(2026, 11, 18, 14, 0);
  const q = (d) => parseShareHash(`#/delt?p=slaaen&lat=56.1&lng=9.5&d=${d}`, plants, nu);
  assert.ok(q('2026-12-18'));
  assert.ok(q('2026-12-19'), 'i morgen tåles (tidszoner)');
  assert.equal(q('2026-12-21'), null);
  assert.equal(q('2099-01-01'), null);
  assert.ok(q('2001-05-01'));
});

test('cleanText: ZWJ bevares, så emoji-sekvenser ikke splittes; andre nul-bredde-tegn fjernes', () => {
  const familie = '👨\u200D👩\u200D👧';
  assert.equal(cleanText(familie, 10), familie);
  assert.equal(cleanText('a\u200Bb\u200Cc\u200Ed\u202Ee', 10), 'abcde');
});
