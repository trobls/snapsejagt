// Visningerne for egne og delte fund er rene strengbyggere; her renderes de med fjendtlig note og navn.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderMyFinds } from '../src/ui/myFinds.js';
import { renderShared, IPHONE_TIP } from '../src/ui/shared.js';
import { renderPlant } from '../src/ui/plant.js';
import { renderHome } from '../src/ui/home.js';
import { buildShareUrl } from '../src/core/myFinds.js';

const NOTE = `"><img src=x onerror=alert(1)><script>alert(2)</script>'`;
const FRA = `"<b onmouseover=alert(3)>Ib`;
const NAVN = `"><svg onload=alert(4)>`;
// Ingen af de rå, farlige stumper fra input må stå i HTML'en. (Appens egne ikoner er <svg class="ikon" …>,
// så for svg ledes der efter den fjendtlige attribut.)
const RAA = ['"><img', '<img src=x', '<script', '<b onmouseover', '"<b', '"><svg onload', '<svg onload'];

const plant = {
  id: 'slaaen', navn: 'Slåen', latin: 'Prunus spinosa', kunKoebDyrk: false,
  dele: [{ del: 'bær', maaneder: [10, 11, 12], brug: 'x' }],
  levesteder: ['krat'], foto: { fil: 'img/planter/slaaen.webp' }, pasPaa: null, kilder: [],
};

function lavState() {
  return {
    data: { plants: [plant], fund: { planter: {} }, recipes: [], songs: [], towns: [], facts: [] },
    pos: { lat: 56.17, lng: 9.55 },
    livePos: null,
    locStatus: 'ok',
    now: new Date(2026, 11, 18, 12),
    navn: NAVN,
    lagerFejl: false,
    mine: [
      { id: 'a1', plante: 'slaaen', lat: 56.171, lng: 9.551, dato: '2026-12-18', note: NOTE, kilde: 'egen' },
      { id: 'b2', plante: 'slaaen', lat: 56.18, lng: 9.56, dato: '2026-12-01', note: NOTE, kilde: 'delt', fra: FRA },
    ],
  };
}

function ingenRaa(html) {
  for (const stump of RAA) assert.ok(!html.includes(stump), `rå stump i HTML: ${stump}`);
}

test('Mine fund: note, afsendernavn og eget navn escapes', () => {
  const html = renderMyFinds(lavState());
  ingenRaa(html);
  assert.ok(html.includes('&quot;&gt;&lt;img src=x onerror=alert(1)&gt;'));
  assert.ok(html.includes('delt af &quot;&lt;b onmouseover=alert(3)&gt;Ib'));
  assert.ok(html.includes('value="&quot;&gt;&lt;svg onload=alert(4)&gt;"'));
});

test('Plantesiden: "Dine fund" escaper note og navn', () => {
  const html = renderPlant(lavState(), 'slaaen');
  ingenRaa(html);
  assert.ok(html.includes('Dine fund'));
  assert.ok(html.includes('&lt;script&gt;alert(2)&lt;/script&gt;'));
});

test('Forsiden: eget fund vises som "dit fund"; fund af ukendte planter springes over', () => {
  const state = lavState();
  state.mine.push({ id: 'c3', plante: 'constructor', lat: 56.17, lng: 9.55, dato: '2026-12-18', note: '', kilde: 'egen' });
  const html = renderHome(state);
  assert.ok(html.includes('· dit fund'));
  ingenRaa(html);
});

test('Delt fund: fjendtlig note og fra i linket vises kun escapet, også i Guid mig-linket', () => {
  const state = lavState();
  const url = buildShareUrl('https://eks.dk/', state.mine[1], { medNote: true, fra: FRA });
  const html = renderShared(state, url.slice(url.indexOf('#')));
  ingenRaa(html);
  assert.ok(html.includes('&quot;&lt;b onmouseover=alert(3)&gt;Ib har delt et fund'));
  assert.ok(html.includes('&lt;script&gt;alert(2)&lt;/script&gt;'));
  const guide = /href="(#\/guide\/delt\?[^"]*)"/.exec(html)?.[1];
  assert.ok(guide);
  assert.ok(!/[<>"' ]/.test(guide), 'Guid mig-linket er URL-kodet hele vejen');
});

test('Delt fund: ugyldigt link giver teksten for ugyldigt link', () => {
  const html = renderShared(lavState(), '#/delt?p=ukendt&lat=1&lng=1&d=2026-01-01');
  assert.ok(html.includes('Det delte fund kunne ikke læses. Bed din ven om at sende det igen.'));
});

test('Plantesiden: Guid mig fra "Dine fund" fører tilbage til plantesiden', () => {
  const html = renderPlant(lavState(), 'slaaen');
  assert.ok(html.includes('href="#/guide/mine/a1?tilbage=plante"'));
});

test('Delt fund: "Vis på kort" peger på målet, bygget af de validerede tal; iPhone-tippet står der', () => {
  const state = lavState();
  const url = buildShareUrl('https://eks.dk/', state.mine[1], { medNote: true, fra: FRA });
  const html = renderShared(state, url.slice(url.indexOf('#')));
  assert.ok(html.includes('href="#/kort/slaaen?maal=56.18,9.56">Vis på kort</a>'));
  assert.ok(html.includes(IPHONE_TIP));
});
