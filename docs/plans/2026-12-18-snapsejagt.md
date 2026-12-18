# Snapsejagt – byggeplan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Mål:** En installerbar, offline web-app (PWA), der viser hvilke vilde danske snapseplanter der er i sæson, hvor de generelt findes, og hvor de er set i nærheden (opdateret fra iNaturalist, hver gang appen åbnes med net). Den har ~60 snapseopskrifter, snapseviser, en privat logbog over egne fund og deling af fund som besked.

**Arkitektur:** Statisk app uden byggetrin. Ren logik (sæson, geografi, sortering, kompas, validering) ligger i små rene moduler under `src/core/`. De testes med Nodes indbyggede testløber. Visningerne ligger under `src/ui/` og renderer HTML-strenge ind i `#app` via en hash-router. Data ligger som JSON i `data/`. En service worker cacher alt til offline brug. Node-scripts under `scripts/` henter fund (iNaturalist), fotos (Wikimedia Commons) og byer (GeoNames). En ugentlig GitHub Action genererer `data/fund.json`.

**Teknik:** HTML, CSS og JavaScript (ES-moduler). `node:test` til tests (Node 26 er installeret). Leaflet 1.9 lægges lokalt i `vendor/`. `sharp` bruges kun som dev-afhængighed i fotoscriptet. Git-repository i `snapsejagt/`.

**Spec:** `snapsejagt/docs/design.md`. Læs den før første opgave.

## Globale krav

- Al kode ligger i `snapsejagt/`, og git-repositoriet er `snapsejagt/` selv. Intet fra forældremappen må ind i repositoriet.
- Ingen byggetrin i appen. Browseren indlæser `index.html` og `src/**/*.js` direkte som ES-moduler, og alle stier er relative (`./`), så appen virker under en GitHub Pages-understi.
- Farver: baggrund `#2b4034`, kort og flader `#3a5a42`, accent `#d9f27a`, sekundær accent `#f0cf6a`, tekst `#f1f5ec`. Appen er altid mørk.
- Skrift: stort tal i vægt 300 og brødtekst i 400/500. Kort har radius 16–18 px. Plantebilleder i lister er runde. Mærker er piller med kant. Fanebjælken svæver i bunden.
- Al UI-tekst er dansk, og teksten i tabellen "UI-tekster" nedenfor bruges ordret.
- Placeringen må aldrig sendes nogen steder hen. Ingen fetch-URL må indeholde brugerens koordinater. Undtagelserne er OSM-kortfliser, "Åbn i kort-app"-linket og "Del"-knappen for et eget fund, som brugeren alle selv aktiverer. Forespørgsler til iNaturalist indeholder kun Danmark (`place_id=8051`) og arts-id'er.
- Hele mappen, der udgives (alt undtagen `node_modules/`, `.superpowers/`, `docs/` og `tests/`), skal fylde højst 25 MB. Fotos er WebP med cirka 800 px bredde.
- Sikkerhedsreglerne i specens afsnit "Sikkerhed" håndhæves af `src/core/validate.js` (opgave 5) og testes mod de rigtige data.
- Opskrifter fra andre gengives med egne ord og har altid en kilde. Plante- og sikkerhedsfakta skal komme fra kilder, der er slået op (Naturbasen, lex.dk, Netnatur, Miljøstyrelsen og lignende), og ikke fra hukommelsen.
- Scripts, der kalder eksterne API'er, sender `User-Agent: snapsejagt-data-script/1.0` og intet personligt.

### UI-tekster (ordret)

| Sted | Tekst |
|---|---|
| Faner | `Nær mig` · `Mine fund` · `Opskrifter` · `Viser` · `Facts` |
| Viser | Sektionerne `Klassikerne` (først) og `Vores egne viser`, linjen `Melodi: {melodi}` og linket `Find teksten` (klassikere) |
| Vise-link | `Syng: {titel}` (ved opskrift og på planteside) |
| Forside, top | `{by} · {ugedag}`. Uden by inden for 25 km: `Ude i naturen · {ugedag}` |
| Forside, stort tal | `{n}.` og under det `snapse i sæson lige nu` |
| Række, linje 2 | `Kig i: {levested1}, {levested2}, {levested3}` |
| Række, linje 3 | `Set {afstand} {retning}`, fx `Set 1,8 km NV`. Er det nærmeste fund et eget fund: `Set {afstand} {retning} · dit fund`. Uden fund inden for 5 km: `Ingen fund i nærheden. Gå selv på jagt!` |
| Mærker | `NU` · `SIDSTE CHANCE` · `SNART` · `HELE ÅRET` |
| Snart-sektion | `Snart i sæson:` og så `{navn} ({månednavn})` adskilt af ` · ` |
| Fun fact | `Vidste du?` |
| Ingen placering | `Slå placering til, så kan jeg vise, hvor tæt du er på de nærmeste fund.` og knappen `Brug min placering` |
| Første åbning | `Pluk kun det, du er 100 % sikker på. Appen er en guide, ikke en garanti.` og knappen `Forstået – skål!` |
| Planteside, sektioner | `Sæson` · `Sådan finder du den selv` · `Her er den set` · `Pas på` |
| Planteside, felter | `Levesteder` · `Jord og lys` · `Udbredelse` · `Kendetegn` · `Jægertips` |
| Fund-linje | `{afstand} {retning} · fundet {mån.} {år}`, fx `1,8 km NV · fundet okt. 2025` |
| Ingen fund overhovedet | `Ingen registrerede fund endnu. Brug levestederne ovenfor og gå selv på jagt!` |
| Knapper | `Guid mig` · `Vis på kort` · `Åbn i kort-app` · `Log fund her` · `Del` · `Slet` · `Gem` |
| Mine fund | Overskrift `Mine fund`, undertekst `Gemmes kun på denne telefon`, tom tilstand `Ingen fund endnu. Tryk "Log fund her" på en plante, når du står ved den.`, feltet `Dit navn til delinger` (valgfrit) |
| Log fund | `Note (valgfri)` · bekræftelse `Gemt i mine fund!` · uden GPS: `Jeg kan ikke se, hvor du er. Slå placering til for at logge et fund.` |
| Planteside, egne fund | `Dine fund` (afsnit øverst i "Her er den set") |
| Del-tekst | `{plantenavn} – fundet {d}. {mån.} {år}{ – note}. Åbn i Snapsejagt: {link}` og afkrydsning `Del noten` (standard til) · ved kopi: `Link kopieret!` |
| Delt fund | `{navn} har delt et fund` / `En ven har delt et fund` · knappen `Gem i mine fund` · ugyldigt link: `Det delte fund kunne ikke læses. Bed din ven om at sende det igen.` |
| Guide | `Hold telefonen fladt og drej den i et 8-tal for at kalibrere` · `Du er der! Kig efter {kendetegnKort}` · `Giv adgang til kompas` |
| Kort uden net | `Kortet kræver net. Brug pilen eller fund-listen i mellemtiden.` |
| Opskrifter, filtre | `Kan laves nu` · `Alle` |
| Opskrift, kilde | `Egen opskrift` eller `Kilde: {navn}` (link til url, hvis den findes) |
| Køb/dyrk-mærke | `Køb eller dyrk selv` |

## Review-fokus

1. **Placering nægtet, langsom eller aldrig fundet.** Forsiden viser stadig alle planter i sæson, uden fund-linjer, og med beskeden "Ingen placering". `homeList(..., pos=null)` testes i opgave 4.
2. **Sæsoner hen over nytår** (fx `[11,12,1]`) og datoerne 31. dec./1. jan. og februar i skudår. Status skal være rigtig. Det testes i opgave 3.
3. **Fund-opdatering, der fejler eller giver ødelagt JSON.** Appen beholder de cachede fund og viser aldrig en tom skærm. `parseFinds` og fallback testes i opgave 9.
4. **Kompas utilgængeligt, tilladelse nægtet eller ingen hændelser inden for 2 sek.** Guiden går i nord-op-tilstand med kalibreringsteksten. `compassMode` testes i opgave 11.
5. **Brugeren er langt fra en by eller uden for Danmark.** Toppen viser `Ude i naturen · {ugedag}`, og fund-linjerne siger "Ingen fund i nærheden …". `nearestTown` med en 25 km-grænse testes i opgave 2.
6. **Ondsindede eller ødelagte delingslinks.** En note med HTML/script, en ukendt plante, koordinater uden for Danmark eller manglende felter. Noten vises altid som ren tekst (escapes), og ugyldige links afvises med teksten for ugyldigt link. `parseShareHash` og `escapeHtml` testes i opgave 13.
7. **iNaturalist svarer langsomt, med fejl eller med mange nye fund.** Opdateringen stopper efter højst 5 sider, venter ~1,1 sek mellem kald, ændrer intet ved fejl og blokerer aldrig visningen. Det testes i opgave 9.

---

## Filstruktur

```
snapsejagt/
  index.html                 app-skal, indlæser styles/app.css og src/app.js
  manifest.webmanifest
  sw.js                      service worker (precache + fund-opdatering)
  precache.json              genereret liste over filer til precache (opgave 14)
  icons/                     icon-192.png, icon-512.png, icon-maskable-512.png
  styles/app.css             designtokens og alle komponenter
  vendor/leaflet/            leaflet.js, leaflet.css, images/
  data/plants.json  recipes.json  facts.json  songs.json  towns.json  fund.json
  img/planter/{plantId}.webp
  src/
    app.js                   boot, router, globalt state
    core/geo.js              afstand, kurs, retning, formattering, nærmeste by
    core/season.js           sæsonstatus, månedsnavne
    core/finds.js            udtynding og nærmeste fund
    core/ranking.js          forsideliste og snart-liste
    core/compass.js          kurs fra hændelser, pilvinkel, tilstand
    core/facts.js            dagens fact
    core/mapsUrl.js          link til kort-app
    core/inat.js             iNaturalist: obsToCompact, URL til nye fund, fordeling på planter
    core/myFinds.js          egne fund: tilføj/ret/slet, delingslink, escapeHtml
    core/validate.js         data- og sikkerhedsvalidering
    data/load.js             indlæsning af JSON, parseFinds, refreshFinds (inkrementel)
    ui/nav.js  ui/home.js  ui/plant.js  ui/guide.js  ui/map.js
    ui/recipes.js  ui/songs.js  ui/facts.js  ui/firstRun.js  ui/location.js
    ui/myFinds.js  ui/shared.js
  scripts/
    serve.mjs                lokal statisk server (dev)
    fetch-finds.mjs          iNaturalist → data/fund.json
    fetch-photos.mjs         Wikimedia → img/planter/*.webp
    build-towns.mjs          GeoNames DK → data/towns.json
    build-precache.mjs       → precache.json
  tests/*.test.mjs
  .github/workflows/update-finds.yml
  package.json  .gitignore  README.md
```

## Dataformater (bruges af flere opgaver)

**plants.json:** et array af:
```json
{
  "id": "slaaen", "navn": "Slåen", "latin": "Prunus spinosa", "familie": "Rosaceae",
  "inatTaxonId": 54791, "kunKoebDyrk": false,
  "dele": [{ "del": "bær", "maaneder": [10, 11, 12], "brug": "Hele bær, gerne efter frost" }],
  "levesteder": ["tjørnehegn", "skovbryn", "sydvendte krat"],
  "jordOgLys": "…", "udbredelse": "…", "kendetegn": "…", "kendetegnKort": "mørkeblå bær med hvid dug",
  "jaegertips": "…",
  "pasPaa": null,
  "funFact": { "tekst": "…", "kilde": { "navn": "…", "url": "…" } },
  "foto": { "fil": "img/planter/slaaen.webp", "kildeUrl": "…", "forfatter": "…", "licens": "CC BY-SA 4.0", "licensUrl": "…" },
  "kilder": [{ "navn": "Naturbasen", "url": "https://…" }]
}
```
`pasPaa` er enten `null` eller `{ "tekst": "…", "kilder": [{ "navn", "url" }] }`. `maaneder` er tal fra 1 til 12. En del, der kan plukkes hele året, har alle 12 måneder. `inatTaxonId` er `null`, når `kunKoebDyrk` er `true`. Taxon-id'et ovenfor er kun et eksempel og skal slås op.

**recipes.json:** et array af:
```json
{
  "id": "slaaen-klassisk", "navn": "Slåensnaps", "plante": "slaaen", "del": "bær",
  "maengde": "250 g bær", "alkohol": { "type": "vodka", "procent": 40, "maengde": "70 cl" },
  "traekketid": "3 måneder", "sies": true, "fortynding": "…", "smag": "…", "tip": "…",
  "koebDyrk": false, "egen": true, "kilde": null, "advarsel": null
}
```
Præcis én af `egen: true` og `kilde: { "navn", "url"?, "forfatter"? }` skal være sat. `advarsel` er enten `null` eller `{ "tekst", "kilder": [...] }`.

**facts.json:** `[{ "id": "…", "tekst": "…", "kilde": { "navn", "url" } | null }]`

**songs.json:** et array, hvor hver vise er én af to typer:
```json
{ "id": "slaaenvisen", "type": "ny", "titel": "Slåenvisen", "melodi": "Skuldrene er høje", "melodiNote": "traditionel, fri af ophavsret",
  "vers": ["linje 1\nlinje 2\n…", "…"], "plante": "slaaen", "opskrift": "slaaen-klassisk" }
{ "id": "…", "type": "klassiker", "titel": "…", "melodi": "…", "historie": "…", "hvornaar": "…",
  "tekstLink": { "navn": "…", "url": "https://…" } }
```
`plante` og `opskrift` er valgfrie (`null`). En `klassiker` har aldrig feltet `vers`. Eksemplet på melodi ovenfor er kun en pladsholder: implementeren vælger melodier, der beviseligt er traditionelle eller hvis komponist døde for over 70 år siden, og noterer det i `melodiNote`.

**towns.json:** `[{ "navn": "Silkeborg", "lat": 56.17, "lng": 9.55 }]`. Indeholder danske byer med mindst 1000 indbyggere fra GeoNames (CC BY 4.0).

**fund.json:** `{ "generated": "2026-12-18T03:00:00Z", "planter": { "slaaen": [[56.168, 9.541, 202510], …] } }`. Hvert fund er `[lat, lng, ååååmm]`, og koordinaterne har 3 decimaler.

---

### Task 1: Projektopsætning, lokal server og app-skal

**Filer:**
- Opret: `package.json`, `.gitignore`, `index.html`, `styles/app.css`, `src/app.js` (stub), `scripts/serve.mjs`, `tests/serve.test.mjs`
- Rediger: `.claude/launch.json` (tilføj konfiguration)

**Grænseflader:**
- Producerer: `startServer({ root: string, port: number }) => Promise<http.Server>` i `scripts/serve.mjs`. Kørt direkte (`node scripts/serve.mjs 5180`) serverer den mappen `snapsejagt/` og bruger korrekte MIME-typer for `.html .js .mjs .css .json .webp .png .svg .webmanifest`.
- Producerer: CSS-variablerne `--bg`, `--surface`, `--accent`, `--accent-2`, `--text` og `--text-dim` i `styles/app.css`.

- [ ] **Trin 1: `git init` i `snapsejagt/`.** `.gitignore` skal indeholde `node_modules/` og `.superpowers/`. Opret `package.json` med `"type": "module"`, `"private": true` og scripts: `"test": "node --test tests/"` og `"serve": "node scripts/serve.mjs 5180"`.
- [ ] **Trin 2: Skriv den fejlende test** `tests/serve.test.mjs`. Start serveren på port 0, hent `/` og forvent status 200 og `content-type` med `text/html`. Hent `/manifest.webmanifest`, som ikke findes endnu, og forvent 404. Hent `/../package.json`, og forvent 403 eller 404, ikke filens indhold.
- [ ] **Trin 3: Kør `npm test`.** Forventet: FAIL (modulet findes ikke).
- [ ] **Trin 4: Implementér `scripts/serve.mjs`** med `node:http` og `node:fs`. Den må ikke servere stier uden for roden.
- [ ] **Trin 5: Kør `npm test`.** Forventet: PASS.
- [ ] **Trin 6: Skriv skallen.**
  - `index.html` har `lang="da"`, `<meta name="viewport" …>`, `<meta name="theme-color" content="#2b4034">`, `<div id="app">` og `<script type="module" src="./src/app.js">`.
  - `styles/app.css` har tokens og basistypografi i et system-font-stack (`-apple-system, "Inter", system-ui, sans-serif`).
  - `src/app.js` renderer midlertidigt "Snapsejagt".
- [ ] **Trin 7: Tilføj til `launch.json`** `{ "name": "snapsejagt", "runtimeExecutable": "node", "runtimeArgs": ["snapsejagt/scripts/serve.mjs", "5180"], "port": 5180 }`. Start med `preview_start {name:"snapsejagt"}` og bekræft, at siden vises med skovgrøn baggrund.
- [ ] **Trin 8: Commit** inklusive `docs/`: `git add -A && git commit -m "Projektopsætning, dev-server og app-skal"`.

### Task 2: Geografi (`src/core/geo.js`)

**Filer:** Opret `src/core/geo.js` og `tests/geo.test.mjs`.

**Grænseflader:**
- Producerer:
  - `distanceM(a: {lat,lng}, b: {lat,lng}) => number`, haversine med jordradius 6371008.8 m.
  - `bearingDeg(a, b) => number` i intervallet [0, 360).
  - `compass8(deg) => 'N'|'NØ'|'Ø'|'SØ'|'S'|'SV'|'V'|'NV'`.
  - `formatDistance(m) => string`.
  - `nearestTown(pos, towns, maxKm = 25) => {navn, distanceM} | null`.

- [ ] **Trin 1: Skriv fejlende tests:**
  ```js
  // distanceM: København (55.6761,12.5683) → Aarhus (56.1629,10.2039) ≈ 157 km (±1 km)
  // bearingDeg: (56,10)→(57,10) === 0 (±0.01); (56,10)→(56,11) ≈ 89.6 (±0.5)
  // compass8: 0→'N', 22.4→'N', 22.5→'NØ', 315→'NV', 359→'N', 180→'S'
  // formatDistance: 30→'30 m', 612→'600 m', 975→'1,0 km', 1820→'1,8 km', 12400→'12 km'
  // nearestTown: (56.17,9.55) med [Silkeborg 56.17/9.55, Aarhus] → navn 'Silkeborg'
  // nearestTown: (55.0, 3.0) (Nordsøen) → null   ← review-fokus 5
  ```
  Afrunding i `formatDistance`: under 1000 m til nærmeste 50 m, men under 100 m til nærmeste 10 m. Fra 1000 m og under 10 km én decimal med komma. Fra 10 km heltal.
- [ ] **Trin 2: Kør `node --test tests/geo.test.mjs`.** Forventet: FAIL.
- [ ] **Trin 3: Implementér `src/core/geo.js`.**
- [ ] **Trin 4: Kør testen.** Forventet: PASS.
- [ ] **Trin 5: Commit.** `"Geografi: afstand, kurs, retning og nærmeste by"`

### Task 3: Sæsonlogik (`src/core/season.js`)

**Filer:** Opret `src/core/season.js` og `tests/season.test.mjs`.

**Grænseflader:**
- Producerer:
  - `partStatus(maaneder: number[], date: Date) => 'NU'|'SIDSTE_CHANCE'|'SNART'|'HELE_AARET'|'UDE'`.
  - `plantStatus(plant, date) => { status, del: string|null, startMaaned: number|null }`. Den vælger den del med højest prioritet efter rækkefølgen `SIDSTE_CHANCE > NU > HELE_AARET > SNART > UDE`. `startMaaned` er sat, når status er `SNART`.
  - `MAANED_NAVN[1..12]` (`'januar'`…`'december'`) og `MAANED_KORT[1..12]` (`'jan.'`, `'feb.'`, `'mar.'`, `'apr.'`, `'maj'`, `'jun.'`, `'jul.'`, `'aug.'`, `'sep.'`, `'okt.'`, `'nov.'`, `'dec.'`).
  - `STATUS_LABEL = { NU:'NU', SIDSTE_CHANCE:'SIDSTE CHANCE', SNART:'SNART', HELE_AARET:'HELE ÅRET' }`.

Regler:
- Alle 12 måneder giver `HELE_AARET`.
- Månederne grupperes i sammenhængende løb, hvor december og januar hænger sammen.
- Ligger datoen i et løb, er status `SIDSTE_CHANCE`, hvis der er højst 21 dage til løbets slutning (sidste dag i løbets sidste måned), og ellers `NU`.
- Ellers er status `SNART`, hvis et løb starter inden for 31 dage, og ellers `UDE`.

- [ ] **Trin 1: Skriv fejlende tests:**
  ```js
  // [10,11,12] 2026-12-18 → SIDSTE_CHANCE ; 2026-11-15 → NU ; 2026-12-10 → SIDSTE_CHANCE (21 dage)
  // [10,11,12] 2026-12-09 → NU (22 dage) ; 2026-09-05 → SNART ; 2026-07-01 → UDE
  // [11,12,1] 2026-12-31 → NU ; 2027-01-01 → NU (30 dage tilbage)
  // [11,12,1] 2027-01-15 → SIDSTE_CHANCE (16 dage)       ← review-fokus 2 (nytår)
  // [2] 2028-02-08 (skudår, 29 dage) → SIDSTE_CHANCE ; 2028-02-07 → NU
  // [1..12] → HELE_AARET
  // plantStatus: dele [{blomst:[5,6]},{bær:[9,10]}] på 2026-06-20 → {status:'SIDSTE_CHANCE', del:'blomst'}
  // plantStatus: samme på 2026-08-10 → {status:'SNART', del:'bær', startMaaned:9}
  ```
- [ ] **Trin 2: Kør testen.** Forventet: FAIL.
- [ ] **Trin 3: Implementér.** Brug lokale datoer (`new Date(y, m-1, d)`) og ikke UTC.
- [ ] **Trin 4: Kør testen.** Forventet: PASS.
- [ ] **Trin 5: Commit.** `"Sæsonstatus med nytårsløb og sidste chance"`

### Task 4: Fund og forsidesortering (`finds.js`, `ranking.js`, `facts.js`)

**Filer:** Opret `src/core/finds.js`, `src/core/ranking.js`, `src/core/facts.js`, `tests/finds.test.mjs` og `tests/ranking.test.mjs`.

**Grænseflader:**
- Forbruger: `distanceM`, `bearingDeg` og `compass8` (opgave 2) og `plantStatus` (opgave 3).
- Producerer:
  - `thinFinds(obs: Array<[lat,lng,yyyymm]>, cellKm = 1) => Array<[lat,lng,yyyymm]>`. Gitteret har celler på `cellKm/111` grader i bredde og `cellKm/(111·cos(lat))` i længde. Det nyeste fund per celle beholdes. Koordinaterne afrundes til 3 decimaler.
  - `nearestFinds(finds, pos, limit = 5) => Array<{lat,lng,yyyymm,distanceM,bearingDeg,retning}>`, sorteret stigende efter afstand.
  - `homeList(plants, fundByPlant, pos|null, date, radiusM = 5000) => Array<{plant, status, nearest|null}>`.
  - `soonList(plants, date) => Array<{plant, startMaaned}>`.
  - `factOfTheDay(facts, date) => fact`.

Regler for `homeList`:
- Udelad planter med `kunKoebDyrk`.
- Medtag kun planter med status `SIDSTE_CHANCE`, `NU` eller `HELE_AARET`.
- Gruppér i den rækkefølge. Inden for en gruppe kommer planter med `nearest` (nærmeste fund inden for `radiusM`) først, sorteret efter afstand, og derefter resten alfabetisk med `localeCompare(…, 'da')`.
- Når `pos` er `null`, er `nearest` altid `null`, og listen er ellers den samme.

`soonList` indeholder planter med status `SNART`, uden `kunKoebDyrk`, sorteret efter dage til start.

`factOfTheDay` bruger indekset `dagIÅret % facts.length`.

- [ ] **Trin 1: Skriv fejlende tests** med en lille fixtur af 5 planter: én med `SIDSTE_CHANCE`, to med `NU`, hvor kun den ene har et fund inden for 5 km, én med `HELE_AARET` og én med `kunKoebDyrk`.
  ```js
  // homeList(...pos, 2026-12-18).map(r=>r.plant.id) → ['sc','nu-med-fund','nu-uden','hele']
  // nu-med-fund.nearest.retning → 'NV' ; nu-uden.nearest → null (fund 8 km væk > radius)
  // homeList(..., null, ...) → samme rækkefølge af id'er alfabetisk inden for grupper, alle nearest === null  ← review-fokus 1
  // kunKoebDyrk-planten er aldrig med, heller ikke i soonList
  // thinFinds: to fund 200 m fra hinanden (202301, 202405) → ét fund, yyyymm 202405
  // thinFinds: fund 3 km fra hinanden → begge bevares
  // factOfTheDay([a,b,c], 2026-01-01) → a ; 2026-01-02 → b
  ```
- [ ] **Trin 2: Kør testen.** Forventet: FAIL.
- [ ] **Trin 3: Implementér de tre moduler.**
- [ ] **Trin 4: Kør testen.** Forventet: PASS.
- [ ] **Trin 5: Commit.** `"Udtynding, nærmeste fund og forsidesortering"`

### Task 5: Data- og sikkerhedsvalidering (`src/core/validate.js`)

**Filer:** Opret `src/core/validate.js`, `tests/validate.test.mjs` (fixturer) og `tests/data.test.mjs` (rigtige data).

**Grænseflader:**
- Producerer: `validateData({plants, recipes, facts}, {fileExists?: (path)=>boolean}) => string[]`, en liste af fejlbeskeder på dansk, som er tom, når alt er i orden.

Regler (hver giver en fejlbesked):
1. Hver plante har alle felterne fra dataformatet, og `kilder` har mindst én post med `url`.
2. `pasPaa`, når den ikke er `null`, har `kilder` med mindst én `url`.
3. Planten `rejnfan` eller latin `Tanacetum vulgare` må ikke findes.
4. Planter med `familie: "Apiaceae"` skal have `kunKoebDyrk: true` og `inatTaxonId: null`.
5. Disse id'er skal findes: `slaaen`, `hyben`, `enebaer`, `gran`, `perikon`, `porse`, `mjoedurt`, `hyld`, `ramsloeg`, `havtorn`, `roen`, `tyttebaer`, `valnoed`, `birk`, `humle`, `kommen` og `kvan`. `kommen` og `kvan` skal have `kunKoebDyrk: true`.
6. `ramsloeg.pasPaa.tekst` skal indeholde "liljekonval", "høsttidløs" og "hvidløg".
7. Findes `malurt`, skal alle dens opskrifter have `advarsel` med kilde.
8. Hver måned fra 1 til 12 skal have mindst én plante uden `kunKoebDyrk`, hvor en del indeholder måneden.
9. Hver opskrift har præcis én af `egen: true` og `kilde.navn`. `plante` skal findes, og `del` skal være en af plantens dele. Peger opskriften på en plante med `kunKoebDyrk`, skal den have `koebDyrk: true`.
10. Antal: mindst 40 planter, mindst 60 opskrifter og mindst 40 facts.
11. `foto.fil` findes (via `fileExists`), og `licens` er en af `CC0`, `CC BY*` og `CC BY-SA*`.
12. Hvert id er unikt inden for sin fil.
13. Viser (`songs`): en vise af typen `ny` har `melodi`, `melodiNote` og mindst 2 `vers`, og `plante` og `opskrift` skal pege på eksisterende id'er, når de er sat. En `klassiker` har `tekstLink.url`. Den må kun have et `vers`-felt, hvis den også har `"versIndsatAfEjer": true`, fordi ejeren selv indsætter teksterne. Implementeren skriver aldrig `vers` på en klassiker. Der skal være mindst 10 viser af typen `ny` og mindst 8 af typen `klassiker`. `validateData` tager derfor `{plants, recipes, facts, songs}`.

- [ ] **Trin 1: Skriv fejlende fixtur-tests i `tests/validate.test.mjs`.** Én test per regel. Hver test bygger en gyldig minimal fixtur, bryder præcis den regel og forventer en fejl, der nævner det relevante id. Der er også én test, hvor en gyldig fixtur giver `[]`. I fixtur-testene slås tællereglen (10) og listen over påkrævede id'er (5) fra via `{ minCounts: false, requiredIds: false }`, så `validateData` får en tredje parameter `options`.
- [ ] **Trin 2: Kør testen.** Forventet: FAIL.
- [ ] **Trin 3: Implementér `validate.js`.**
- [ ] **Trin 4: Kør testen.** Forventet: PASS.
- [ ] **Trin 5: Skriv `tests/data.test.mjs`.** Den indlæser `data/*.json` og forventer, at `validateData(...)` med `fileExists` baseret på `fs.existsSync` returnerer `[]`. Testen fejler, indtil opgave 7–8 er færdige. Markér den med `{ todo: 'data mangler' }`, og fjern markeringen i opgave 8.
- [ ] **Trin 6: Commit.** `"Data- og sikkerhedsvalidering"`

### Task 6: Datascripts og ugentlig GitHub Action

**Filer:** Opret `scripts/fetch-finds.mjs`, `scripts/fetch-photos.mjs`, `scripts/build-towns.mjs`, `tests/scripts.test.mjs` og `.github/workflows/update-finds.yml`. Rediger `package.json` (devDependency `sharp`, scripts `data:finds`, `data:photos` og `data:towns`).

**Grænseflader:**
- Forbruger: `thinFinds` (opgave 4).
- Producerer:
  - `obsToCompact(apiResult) => [lat,lng,yyyymm] | null`. Den læser `geojson.coordinates` ([lng, lat]) og `observed_on` og returnerer `null` ved manglende koordinater eller dato, eller når `obscured` er `true`.
  - `buildFundJson(byPlant: Record<id, compact[]>, now: Date) => {generated, planter}`.
  - `parseGeonamesDK(tsv: string) => Array<{navn,lat,lng}>` (feature class `P`, population ≥ 1000).

Adfærd:
- `fetch-finds.mjs` læser `data/plants.json`. For hver plante med `inatTaxonId` henter den `https://api.inaturalist.org/v1/observations?taxon_id={id}&place_id={DK}&quality_grade=research&d1={i dag minus 10 år}&per_page=200&order_by=id&order=asc&id_above={sidste}` og paginerer, til resultatet er tomt. Den venter 1100 ms mellem kald, kører `obsToCompact` → `thinFinds` og skriver `data/fund.json`. Fejler et kald 3 gange, stopper scriptet med exit-kode 1 uden at overskrive filen.
- `{DK}` slås op én gang med `GET /v1/places/autocomplete?q=Denmark`. Vælg resultatet med `admin_level === 0` og indsæt id'et som konstant med en kommentar.
- `fetch-photos.mjs`: for hver plante downloades `foto.kildeUrl` (Wikimedia-filside → original via `https://commons.wikimedia.org/w/api.php?action=query&titles=File:…&prop=imageinfo&iiprop=url|extmetadata&format=json`). Billedet konverteres med `sharp` til WebP på 800 px bredde og kvalitet 72 og gemmes i `foto.fil`. Kun manglende filer hentes.
- `build-towns.mjs` downloader `https://download.geonames.org/export/dump/DK.zip`, pakker den ud med `node:zlib` eller fallback `tar -xf`, kører `parseGeonamesDK` og skriver `data/towns.json`.
- Workflow `update-finds.yml`: `schedule: cron '0 3 * * 1'` og `workflow_dispatch`. Trinene er checkout, setup-node 22, `node scripts/fetch-finds.mjs` og commit + push af `data/fund.json`, hvis den er ændret, med `permissions: contents: write`.

- [ ] **Trin 1: Skriv fejlende tests** for `obsToCompact`:
  - `{geojson:{coordinates:[9.5412,56.1678]}, observed_on:'2025-10-03', obscured:false}` → `[56.168, 9.541, 202510]`.
  - `obscured: true` → `null`. Manglende `geojson` → `null`.
  - `buildFundJson({a:[…]}, new Date('2026-12-18T03:00:00Z')).generated === '2026-12-18T03:00:00.000Z'`.
  - `parseGeonamesDK` på 3 TSV-linjer (én by over 1000, én under og ét `H`-feature) giver ét element.
- [ ] **Trin 2: Kør testen.** Forventet: FAIL.
- [ ] **Trin 3: Implementér de rene funktioner og scriptenes hovedløkker.** De rene funktioner eksporteres, og hovedløkken køres kun, når filen startes direkte (`import.meta.url === pathToFileURL(process.argv[1]).href`).
- [ ] **Trin 4: Kør testen.** Forventet: PASS.
- [ ] **Trin 5: Kør `npm run data:towns`.** Bekræft, at `data/towns.json` har over 100 byer, og at Silkeborg er med.
- [ ] **Trin 6: Commit.** `"Datascripts for fund, fotos og byer og ugentlig opdatering"`

### Task 7: Planter – indhold, kilder og fotos

**Filer:** Opret `data/plants.json` og `img/planter/*.webp`.

**Grænseflader:** Producerer `plants.json` i dataformatet ovenfor. Den bruges af alle visninger.

Indholdskrav:
- 40–45 planter, inklusive de påkrævede id'er fra opgave 5, regel 5. Id'erne skrives uden æøå: `aa` for å, `ae` for æ, `oe` for ø.
- Hvert faktum (levesteder, jord og lys, udbredelse, kendetegn, sæson, pasPaa) skal være slået op i mindst én kilde, der står i `kilder`. Brug websøgning. Hver `pasPaa` skal nævne den konkrete dobbeltgænger og hvordan man skelner dem.
- Apiaceae-planter (`kommen`, `kvan` og andre skærmplanter) har `kunKoebDyrk: true`, `inatTaxonId: null` og `pasPaa`, der forklarer, at vilde skærmplanter kan forveksles med skarntyde, og at appen derfor kun bruger købt eller dyrket.
- `rejnfan` må ikke være med. `malurt` er kun med, hvis en troværdig kilde til dosis findes (se opgave 8).
- `inatTaxonId` slås op via `https://api.inaturalist.org/v1/taxa?q={latin}&rank=species` (eller `genus` for slægter som gran), og det korrekte navn bekræftes.
- Fotos: vælg en fri licens (CC0, CC BY eller CC BY-SA) fra Wikimedia Commons, der tydeligt viser den del, der plukkes. Udfyld `foto` og kør `npm run data:photos`.
- `levesteder` er 2–4 korte udtryk i hverdagssprog. `kendetegnKort` er højst 40 tegn.
- Tonen i `jaegertips` og `funFact` er kæk og venlig, aldrig plat.

- [ ] **Trin 1: Skriv planterne.** Del arbejdet i forår/sommer og efterår/vinter, så alle måneder dækkes (regel 8).
- [ ] **Trin 2: Hent fotos** med `npm run data:photos`.
- [ ] **Trin 3: Kør `node --test tests/data.test.mjs`.** Midlertidigt er reglerne for opskrifter og facts endnu ikke opfyldt. Forventet: kun fejl, der nævner opskrifter eller facts.
- [ ] **Trin 4: Kør `npm run data:finds`.** Det tager flere minutter. Bekræft, at `data/fund.json` findes, at `slaaen` har over 10 fund, og at filen er under 5 MB.
- [ ] **Trin 5: Commit.** `"Planter med kilder, fotos og fund"`

### Task 8: Opskrifter, fun facts og viser – indhold

**Filer:** Opret `data/recipes.json`, `data/facts.json` og `data/songs.json`. Rediger `tests/data.test.mjs` (fjern `todo`).

Indholdskrav:
- Mindst 60 opskrifter, hvor hver plante uden `kunKoebDyrk` har mindst én.
- Opskrifter fra andre kilder (fx Netnatur, Kemifokus og bøger) skrives med egne ord med mængder og fremgangsmåde og får `kilde: {navn, url?, forfatter?}`. Ingen ordrette passager. Egne opskrifter bygger på almindelig praksis (vodka 40 %, fortynding med ren snaps) og får `egen: true`.
- `kommen` og `kvan` har opskrifter med `koebDyrk: true`.
- Hyldebær, røn og slåen: opskriften eller `tip` nævner håndteringsrådet fra plantens `pasPaa` eller kilder, fx at stilke fjernes, og at bærrene ikke spises rå i større mængder.
- `malurt`: tag kun planten med, hvis en troværdig kilde angiver en lille dosis. I så fald får hver malurtopskrift `advarsel` med kilde. Findes ingen kilde, fjernes `malurt` fra `plants.json`.
- Mindst 40 fun facts med kilde, hvor det er muligt, og en blanding af historie, kemi, natur og folkemedicin. De er korte (under 160 tegn) og kække.
- `data/songs.json`:
  - 10–15 **nye** snapseviser skrevet fra bunden til appen, gerne én per stor snaps (slåen, porse, perikon, hyld, enebær, gran osv.), i appens kække, venlige tone. De har 2–4 vers, og rim og stavelser skal passe til melodien.
  - Melodierne skal være traditionelle eller have en komponist, der døde for over 70 år siden. Det skal tjekkes og noteres i `melodiNote`.
  - Mindst 8 **klassiske** danske snapseviser med titel, melodi, historie (egne ord, 1–3 sætninger), hvornår den synges, og `tekstLink` til en side med teksten.
  - **Ingen versetekst fra eksisterende sange må gengives**, heller ikke enkelte linjer.

- [ ] **Trin 1: Skriv opskrifterne.**
- [ ] **Trin 2: Skriv facts og viser.**
- [ ] **Trin 3: Fjern `todo` i `tests/data.test.mjs`, og kør `npm test`.** Forventet: alle tests PASS.
- [ ] **Trin 4: Commit.** `"Opskrifter og fun facts"`

### Task 9: App-ramme, dataindlæsning, placering og forsiden

**Filer:** Opret `src/data/load.js`, `src/core/inat.js`, `src/ui/nav.js`, `src/ui/location.js`, `src/ui/home.js`, `src/ui/firstRun.js`, `tests/load.test.mjs` og `tests/inat.test.mjs`. Rediger `src/app.js`, `styles/app.css`, `scripts/serve.mjs` (lyt kun på `127.0.0.1`) og `scripts/fetch-finds.mjs` (importér `obsToCompact` fra `src/core/inat.js` i stedet for at have sin egen).

**Grænseflader:**
- Forbruger: `homeList`, `soonList`, `factOfTheDay`, `nearestTown`, `formatDistance`, `STATUS_LABEL` og `MAANED_NAVN`.
- Producerer:
  - `loadAll() => Promise<{plants, recipes, facts, songs, towns, fund}>`.
  - `parseFinds(text: string) => {generated, planter} | null`. Ugyldig JSON eller manglende `planter` giver `null`.
  - `src/core/inat.js` (ren, browser- og Node-sikker):
    - `INAT_PLACE_DK = 8051`.
    - `obsToCompact(obs) => [lat,lng,yyyymm] | null`, flyttet fra `scripts/fetch-finds.mjs` med samme adfærd. Afvis desuden `positional_accuracy > 1000` og måneder uden for 1–12.
    - `incrementalUrl(taxonIds: number[], sinceISO: string, idAbove = 0) => string`, der giver `https://api.inaturalist.org/v1/observations?taxon_id={ids kommasepareret}&place_id=8051&quality_grade=research&created_d1={sinceISO}&per_page=200&order_by=id&order=asc&id_above={idAbove}`. Ingen andre parametre, og aldrig koordinater.
    - `assignToPlants(results, plants) => Record<plantId, compact[]>`. En observation hører til den plante, hvis `inatTaxonId` er lig med `obs.taxon.id` eller findes i `obs.taxon.ancestor_ids` (så slægter som gran virker).
  - `mergeFinds(fund, nyePerPlante, nowISO) => fund`. Den føjer de nye fund til `fund.planter`, kører `thinFinds` per plante og sætter `fund.opdateret = nowISO`. `generated` bevares.
  - `refreshFinds(current, plants, { fetchImpl = fetch, sleep, now = new Date(), maxPages = 5 }) => Promise<fund>`. Når `navigator.onLine` (eller altid i test) gør den følgende:
    1. Den henter `./data/fund.json?refresh={ts}` og bruger den, hvis dens `generated` er nyere end `current.generated`.
    2. Den kalder `incrementalUrl` med `since = current.opdateret ?? current.generated` og paginerer med `id_above`, højst `maxPages` sider og 1100 ms mellem kald, og stopper ved en tom side.
    3. Den bruger `mergeFinds`.
    4. Den gemmer resultatet i Cache API (cachen `snapsejagt-data`, nøglen `./data/fund-lokal.json`).
    Ethvert fejlende trin efterlader resultatet fra trinene før uændret, og funktionen kaster aldrig. Den kaldes ved hver opstart efter første render og blokerer aldrig visningen.
  - `loadAll` læser fund fra `./data/fund-lokal.json` i `snapsejagt-data`-cachen, hvis den findes og er gyldig, og ellers fra `./data/fund.json`.
  - Router: hash-ruter `#/` (forside), `#/mine`, `#/delt?…`, `#/plante/{id}`, `#/guide/{id}/{fundIndex}`, `#/kort/{id}`, `#/opskrifter`, `#/opskrifter/{plantId}` (filtreret til planten), `#/opskrift/{id}`, `#/viser`, `#/vise/{id}` og `#/facts`. Ruter, hvis visning endnu ikke findes, viser en enkel pladsholder.
  - `state = { data, pos: {lat,lng}|null, locStatus: 'ukendt'|'venter'|'ok'|'naegtet'|'fejl', now: Date }`. `render()` kaldes ved ruteskift og ved ny placering.
  - `location.js`: `startLocation(onUpdate)` bruger `navigator.geolocation.watchPosition` med `{enableHighAccuracy: true, maximumAge: 30000, timeout: 15000}`.

- [ ] **Trin 1: Skriv fejlende tests** i `tests/load.test.mjs`:
  - `parseFinds('{')` → `null`. `parseFinds('{"generated":"x"}')` → `null`.
  - En gyldig streng giver et objekt.
  - `refreshFinds` med en mocket `fetchImpl`, der returnerer `'{'` for alt, giver `current` uændret (review-fokus 3).
  - `refreshFinds` med en mock, der giver 7 fulde sider: der laves højst 5 iNaturalist-kald (review-fokus 7).
  - `refreshFinds` med én side med 2 nye fund for `slaaen` og derefter en tom side: resultatet har fundene, og `opdateret` er sat.
  - I `tests/inat.test.mjs`: `incrementalUrl([1,2],'2026-12-01T00:00:00Z')` indeholder `taxon_id=1,2` og `place_id=8051` og hverken `lat` eller `lng`. `assignToPlants` matcher på `ancestor_ids`. `obsToCompact` afviser `positional_accuracy: 5000`.
- [ ] **Trin 2: Kør testen.** Forventet: FAIL.
- [ ] **Trin 3: Implementér `load.js`.**
- [ ] **Trin 4: Kør testen.** Forventet: PASS.
- [ ] **Trin 5: Implementér routeren, nav, location, firstRun og home.**
  - Forsiden følger skitsen i specen og UI-tekstbordet.
  - Hver række er et link til `#/plante/{id}` med et rundt foto på 44 px.
  - Mærket bruger accentkant for `NU`, gul for `SIDSTE CHANCE` og dæmpet for `HELE ÅRET`.
  - Når `locStatus` er `'naegtet'` eller `'fejl'`, vises beskeden "Ingen placering" med knappen øverst. Ved `'venter'` vises listen uden fund-linjer.
  - `firstRun` vises som et overlay, indtil `localStorage['snapsejagt.velkommen'] === '1'`.
  - Brug skitsen "Mørk, men let" i `.superpowers/brainstorm/*/content/stil-b3-let.html` som visuel reference med farverne fra `groen-nuance.html` ("Skovgrøn").
  - Testdato: `app.js` læser `?dato=ÅÅÅÅ-MM-DD` ind i `state.now`, men kun når `location.hostname` er `localhost` eller `127.0.0.1`. Ellers er `state.now` lig med `new Date()`.
- [ ] **Trin 6: Verificér i preview** (`preview_start {name:'snapsejagt'}`).
  - Forsiden viser tallet, rækkerne, snart-sektionen og fact.
  - Nægt placering via DevTools-emulering. `javascript_tool` kan overskrive `navigator.geolocation.watchPosition` til at kalde fejl-callback'en. Bekræft beskeden og at listen stadig vises.
  - Sæt en position i Silkeborg (56.17, 9.55), og bekræft topteksten `Silkeborg · …` og fund-linjer.
  - Tag et skærmbillede.
- [ ] **Trin 7: Commit.** `"App-ramme, placering og forside"`

### Task 10: Plantesiden og kortet

**Filer:** Opret `src/ui/plant.js`, `src/ui/map.js`, `src/core/mapsUrl.js`, `tests/mapsUrl.test.mjs` og `vendor/leaflet/*`. Rediger `src/app.js` og `styles/app.css`.

**Grænseflader:**
- Forbruger: `plantStatus`, `nearestFinds`, `formatDistance` og `MAANED_KORT`.
- Producerer: `mapsUrl({lat,lng}, userAgent: string) => string`. På iPhone, iPad og Mac er det `https://maps.apple.com/?daddr={lat},{lng}`, og ellers `https://www.google.com/maps/dir/?api=1&destination={lat},{lng}`.

- [ ] **Trin 1: Skriv fejlende tests** for `mapsUrl`: iPhone-UA → apple-URL, Android-UA → google-URL, og koordinaterne indsættes med punktum som decimaltegn.
- [ ] **Trin 2: Kør testen.** Forventet: FAIL.
- [ ] **Trin 3: Implementér `mapsUrl`.**
- [ ] **Trin 4: Kør testen.** Forventet: PASS.
- [ ] **Trin 5: Implementér `plant.js`** med sektionerne i denne rækkefølge:
  1. **Sæson:** stort foto, navn, latin og mærke. Sæsonbjælken har 12 celler med en række per del, hvor de aktive måneder er fyldt med accent og den aktuelle måned er markeret.
  2. **Sådan finder du den selv:** Levesteder, Jord og lys, Udbredelse, Kendetegn og Jægertips, og `Pas på`-boksen med gul kant og kilder som links, når `pasPaa` er sat.
  3. **Her er den set:** de 5 nærmeste fund med fund-linjeteksten og knapperne `Guid mig` (→ `#/guide/{id}/{i}`) og `Åbn i kort-app` (`mapsUrl`), knappen `Vis på kort` (→ `#/kort/{id}`), og teksten "Ingen fund overhovedet", når planten ingen fund har. Uden placering vises fundene uden afstand, og knappen `Guid mig` er skjult.

  Derefter følger opskriftsknapper (→ `#/opskrifter/{id}`), fun fact, fotokredit og licens samt kilder.

  `kunKoebDyrk`-planter viser mærket `Køb eller dyrk selv` i stedet for sektion 3.
- [ ] **Trin 6: Implementér `map.js`.**
  - Hent Leaflet 1.9.4 (`leaflet.js`, `leaflet.css` og `images/`) fra unpkg ind i `vendor/leaflet/`.
  - Kortet bruger OSM-fliser `https://tile.openstreetmap.org/{z}/{x}/{y}.png` med attribution `© OpenStreetMap`.
  - Brugerens position vises som en accentprik, og fund som små cirkler, der ved tryk viser fund-linjen og `Åbn i kort-app`.
  - Når `!navigator.onLine` vises teksten "Kort uden net" i stedet for kortet.
- [ ] **Trin 7: Verificér i preview.**
  - Åbn `#/plante/slaaen` med position Silkeborg, og kontrollér sektionsrækkefølgen og Pas på-boksen for `ramsloeg`.
  - Åbn kortet, og bekræft at markører vises.
  - Emulér offline med `javascript_tool` ved at sætte `Object.defineProperty(navigator,'onLine',{get:()=>false})` og gen-render. Bekræft teksten "Kort uden net".
  - Tag et skærmbillede.
- [ ] **Trin 8: Commit.** `"Planteside og kort"`

### Task 11: Guid mig (kompaspil)

**Filer:** Opret `src/core/compass.js`, `src/ui/guide.js` og `tests/compass.test.mjs`. Rediger `src/app.js` og `styles/app.css`.

**Grænseflader:**
- Producerer:
  - `DEKLINATION_DK = 4` (grader øst).
  - `headingFromEvent(e) => number | null`. Den bruger `e.webkitCompassHeading` (iOS, magnetisk) + `DEKLINATION_DK`. Ellers, hvis `e.absolute === true` og `e.alpha != null`, bruges `(360 - e.alpha + DEKLINATION_DK) % 360`. Ellers `null`.
  - `arrowRotation(bearingDeg, headingDeg) => number` i [0, 360), beregnet som `(bearing - heading + 360) % 360`.
  - `compassMode({ supported, permission: 'granted'|'denied'|'prompt'|'na', lastEventAgoMs, accuracy }) => 'kompas'|'nord-op'|'spoerg'`. Den giver `'spoerg'` ved `permission === 'prompt'`. Den giver `'nord-op'`, når kompas ikke er understøttet, tilladelsen er nægtet, `lastEventAgoMs > 2000` eller `accuracy` er over 25 eller under 0. Ellers `'kompas'`.

- [ ] **Trin 1: Skriv fejlende tests:**
  - `headingFromEvent({webkitCompassHeading: 350})` → 354.
  - `{absolute: true, alpha: 90}` → 274.
  - `{alpha: 90}` (ikke absolute) → `null`.
  - `arrowRotation(10, 350)` → 20.
  - `compassMode`: understøttet med tilladelse og hændelse for 100 ms siden → `'kompas'`. Nægtet → `'nord-op'`. Ingen hændelser i 3000 ms → `'nord-op'`. `prompt` → `'spoerg'` (review-fokus 4).
- [ ] **Trin 2: Kør testen.** Forventet: FAIL.
- [ ] **Trin 3: Implementér `compass.js`.**
- [ ] **Trin 4: Kør testen.** Forventet: PASS.
- [ ] **Trin 5: Implementér `guide.js`.** Ruten er `#/guide/{id}/{i}`, hvor `i` er et indeks i `nearestFinds(..., 5)`.
  - Skærmen viser plantenavnet, en stor pil (SVG) roteret med `arrowRotation` og afstanden med `formatDistance` i vægt 300 og stor størrelse.
  - Den lytter på `deviceorientationabsolute` og ellers `deviceorientation`.
  - På iOS vises knappen `Giv adgang til kompas`, der kalder `DeviceOrientationEvent.requestPermission()`, når tilstanden er `'spoerg'`.
  - I tilstanden `'nord-op'` roteres pilen med `bearingDeg`, der vises et lille "N" øverst, og kalibreringsteksten vises.
  - Under 30 m vises `Du er der! Kig efter {kendetegnKort}`.
  - Knapperne `Vis på kort` og `Åbn i kort-app` vises.
  - Lyttere og `watchPosition` fjernes, når man forlader ruten.
- [ ] **Trin 6: Verificér i preview.** Dispatch syntetiske `DeviceOrientationEvent` med `javascript_tool`, og bekræft at pilens `transform` ændres. Uden hændelser skal den skifte til nord-op med kalibreringsteksten efter cirka 2 sek. Tag et skærmbillede.
- [ ] **Trin 7: Commit.** `"Guid mig med kompaspil og nord-op-fallback"`

### Task 12: Opskrifter, viser og facts

**Filer:** Opret `src/ui/recipes.js`, `src/ui/songs.js` og `src/ui/facts.js`. Ruterne `#/viser` og `#/vise/{id}` tilføjes. Rediger `src/app.js` og `styles/app.css`.

**Grænseflader:** Forbruger `plantStatus` og ruterne fra opgave 9.

- [ ] **Trin 1: Implementér `recipes.js`.**
  - `#/opskrifter` viser filterpillerne `Kan laves nu`, som er standard, og `Alle`. "Kan laves nu" betyder, at opskriftens `plante.del` har status `NU`, `SIDSTE_CHANCE` eller `HELE_AARET`, eller at `koebDyrk` er `true`.
  - Listen viser navn, plante, trækketid og rundt foto.
  - `#/opskrifter/{plantId}` viser kun den plantes opskrifter.
  - `#/opskrift/{id}` viser alle felterne, `advarsel` som en Pas på-boks og kildelinjen (`Egen opskrift` / `Kilde: {navn}`).
- [ ] **Trin 2: Implementér `songs.js`.**
  - `#/viser` har to sektioner: først `Klassikerne`, derefter `Vores egne viser`.
  - `#/vise/{id}` for en ny vise viser titel og `Melodi: {melodi}` og versene i stor, læsevenlig skrift (vers adskilt af luft og linjeskift bevaret), så den kan synges fra telefonen ved bordet.
  - En klassiker viser melodi, historie, hvornår og linket `Find teksten`, der åbner i en ny fane. Har klassikeren `vers` (indsat af ejeren), vises versene som ved en ny vise.
  - Opskriftsiden og plantesiden (opgave 10) viser `Syng: {titel}` → `#/vise/{id}`, når en ny vise peger på opskriften eller planten.
- [ ] **Trin 3: Implementér `facts.js`.** Kortene vises i en lodret liste, og dagens fact står øverst med accentkant. Kilden vises som et link.
- [ ] **Trin 4: Verificér i preview.**
  - Skift filter, og antallet ændres.
  - Åbn en opskrift med kilde og en med `egen`.
  - Åbn `Viser`, en ny vise og en klassiker, og følg `Syng:`-linket fra en opskrift.
  - Tag skærmbilleder.
- [ ] **Trin 5: Commit.** `"Opskrifter, viser og facts"`

### Task 13: Mine fund og deling

**Filer:** Opret `src/core/myFinds.js`, `src/ui/myFinds.js`, `src/ui/shared.js` og `tests/myFinds.test.mjs`. Rediger `src/app.js`, `src/ui/nav.js`, `src/ui/home.js`, `src/ui/plant.js`, `src/ui/guide.js` og `styles/app.css`.

**Grænseflader:**
- Forbruger: `nearestFinds`, `homeList` (opgave 4), `mapsUrl` (opgave 10), `formatDistance`, `compass8` og `MAANED_KORT`.
- Producerer (`src/core/myFinds.js`, ren):
  - Ét fund er `{ id: string, plante: string, lat: number, lng: number, dato: 'ÅÅÅÅ-MM-DD', note: string, kilde: 'egen'|'delt', fra?: string }`. Koordinaterne har 5 decimaler.
  - `loadMyFinds(storage) => find[]` og `saveMyFinds(storage, finds)` bruger nøglen `snapsejagt.mineFund`. Ugyldig JSON giver `[]`.
  - `addFind(finds, {plante, pos, note, now, kilde?, fra?}) => find[]`. `id` er `Date.now().toString(36)` plus 4 tilfældige tegn.
  - `updateNote(finds, id, note)` og `removeFind(finds, id)`.
  - `ownAsFund(finds) => Record<plantId, compact[]>` i fund-formatet med `yyyymm` fra datoen, så de kan flettes ind i `fundByPlant`.
  - `buildShareUrl(baseUrl, find, { medNote, fra }) => string`. Resultatet er `{baseUrl}#/delt?p={plante}&lat={lat}&lng={lng}&d={dato}`, plus `&n={note}` og `&fra={navn}`, når de er sat. Værdierne URL-kodes.
  - `parseShareHash(hash, plants) => { plante, lat, lng, dato, note, fra } | null`. Den giver `null` ved ukendt plante, lat uden for 54,4–57,9, lng uden for 7,8–15,3, ugyldig dato eller manglende felter. Noten afkortes til 280 tegn.
  - `escapeHtml(s) => string` for `& < > " '`.
- `homeList` og plantesiden får egne fund flettet ind. Et nærmeste fund, der er eget, markeres `egen: true` og vises med teksten "dit fund". Fletningen sker i UI-laget: plant- og hjem-visningen kombinerer `fund.planter` og `ownAsFund` og husker, hvilke punkter der er egne. `homeList`'s signatur ændres ikke.

- [ ] **Trin 1: Skriv fejlende tests** i `tests/myFinds.test.mjs`:
  - `addFind`, `updateNote` og `removeFind` laver ny array og ændrer ikke input.
  - `loadMyFinds` med `'{'` giver `[]`.
  - `buildShareUrl` og derefter `parseShareHash` giver samme plante, koordinater, dato og note (rundtur), også med æøå og `&` i noten.
  - `parseShareHash` med `p=ukendt`, `lat=40` eller uden `d` giver `null` (review-fokus 6).
  - `escapeHtml('<img src=x onerror=alert(1)>')` indeholder hverken `<` eller `>`.
  - `ownAsFund` giver `[[lat,lng,202612]]` for et fund dateret 2026-12-18.
- [ ] **Trin 2: Kør testen.** Forventet: FAIL.
- [ ] **Trin 3: Implementér `myFinds.js`.**
- [ ] **Trin 4: Kør testen.** Forventet: PASS.
- [ ] **Trin 5: Implementér UI.**
  - `Log fund her` står på plantesiden (planter uden `kunKoebDyrk`) og som en lille knap på hver forsiderække. Den kræver `state.pos` og viser ellers teksten for manglende GPS. Den viser et lille ark med `Note (valgfri)` og `Gem` og derefter `Gemt i mine fund!`.
  - Fanen `Mine fund` (`#/mine`) viser undertekst, navnefelt og en liste med de nyeste først. Hvert fund viser plante, dato, afstand og retning, hvis der er en position, og noten, og knapperne `Guid mig`, `Åbn i kort-app`, `Del` og `Slet` (med `confirm`). Noten kan redigeres.
  - `Del` bruger `navigator.share({ text, url })`, når den findes, og ellers `navigator.clipboard.writeText` og så `Link kopieret!`. `baseUrl` er `location.origin + location.pathname`.
  - `#/delt?…` (`shared.js`) viser kortet "Delt fund" med `Gem i mine fund` (`kilde: 'delt'` med `fra`), `Guid mig` og `Åbn i kort-app`, eller teksten for ugyldigt link.
  - "Guid mig" for et eget eller delt fund bruger ruten `#/guide/mine/{findId}`, og `guide.js` slår punktet op i egne fund.
  - Al brugertekst (note og navn) indsættes med `escapeHtml`.
- [ ] **Trin 6: Verificér i preview.**
  - Sæt en position i Silkeborg, log et fund med noten `<b>test</b> & æøå`, og bekræft at den vises som tekst.
  - Bekræft at fundet står på forsiden som "dit fund" og på plantesiden under "Dine fund".
  - Overskriv `navigator.share` med `javascript_tool` for at fange URL'en, og åbn den URL. Bekræft kortet "Delt fund", og at "Gem i mine fund" virker.
  - Åbn `#/delt?p=ukendt&lat=1&lng=1&d=2026-01-01`, og bekræft teksten for ugyldigt link.
  - Tag skærmbilleder.
- [ ] **Trin 7: Commit.** `"Mine fund og deling som besked"`

### Task 14: PWA – manifest, ikoner og service worker

**Filer:** Opret `manifest.webmanifest`, `icons/*.png`, `sw.js`, `scripts/build-precache.mjs` og `tests/precache.test.mjs`. Rediger `index.html` (manifest-link, apple-touch-icon og SW-registrering i `src/app.js`) og `package.json` (script `precache`).

**Grænseflader:**
- Producerer: `listPrecache(rootDir) => string[]`, en sorteret liste af relative stier (`./…`). Den indeholder alle filer under `index.html`, `manifest.webmanifest`, `styles/`, `src/`, `data/`, `img/`, `icons/` og `vendor/` og udelader `sw.js`. Scriptet skriver `precache.json` som `{ "version": "{sha1 af alle filers indhold, 12 tegn}", "files": [...] }`.
- `sw.js`:
  - `install` henter `precache.json` og cacher alle filer i cachen `snapsejagt-{version}`.
  - `activate` sletter andre `snapsejagt-*`-caches.
  - `fetch` gør følgende:
    1. Forespørgsler til `data/fund.json?refresh=…` går netværk først. Ved succes og gyldig JSON gemmes svaret under nøglen `./data/fund.json`, og ved fejl returneres det cachede.
    2. Same-origin bruger cache først og falder tilbage til netværket.
    3. OSM-fliser og `api.inaturalist.org` går kun til netværket, uden cache.
  - `activate` må ikke slette cachen `snapsejagt-data`, fordi den rummer de lokalt opdaterede fund.

- [ ] **Trin 1: Skriv fejlende test.** `listPrecache` på en midlertidig mappe med `index.html`, `src/a.js`, `sw.js`, `node_modules/x.js` og `docs/d.md` giver `['./index.html','./src/a.js']`.
- [ ] **Trin 2: Kør testen.** Forventet: FAIL.
- [ ] **Trin 3: Implementér `build-precache.mjs`.**
- [ ] **Trin 4: Kør testen.** Forventet: PASS.
- [ ] **Trin 5: Skriv manifestet:**
  - `name: "Snapsejagt"`, `short_name: "Snapsejagt"`, `lang: "da"`, `start_url: "./"`, `scope: "./"`, `display: "standalone"` og `background_color` og `theme_color` `#2b4034`.
  - Ikonerne er 192, 512 og maskable 512: et enkelt limegrønt snapseglas med et blad på skovgrøn baggrund, tegnet som SVG og eksporteret til PNG med `sharp`.
- [ ] **Trin 6: Skriv `sw.js` og registrering.** Kør `npm run precache` og bekræft, at `precache.json` findes.
- [ ] **Trin 7: Verificér i preview.**
  - Genindlæs, og bekræft med `javascript_tool` at `navigator.serviceWorker.controller` ikke er `null`.
  - `caches.keys()` indeholder `snapsejagt-…`, og `(await caches.open(k)).keys()` har lige så mange poster som `precache.json.files`.
  - Stop dev-serveren med `preview_stop`, genindlæs fanen og bekræft, at forsiden stadig vises. Det er offline-testen.
  - Start serveren igen.
- [ ] **Trin 8: Commit.** `"Installerbar PWA med offline-cache"`

### Task 15: Vejledning, størrelsesbudget og slutkontrol

**Filer:** Opret `README.md` og `tests/budget.test.mjs`.

- [ ] **Trin 1: Skriv `tests/budget.test.mjs`.** Summen af filstørrelser for `listPrecache(root)` skal være under `25 * 1024 * 1024`.
- [ ] **Trin 2: Kør `npm test`.** Forventet: alle PASS. Fejler budgettet, sænkes WebP-kvaliteten i `fetch-photos.mjs`, og billederne genereres igen.
- [ ] **Trin 3: Skriv `README.md` på dansk:**
  1. Hvad appen er.
  2. Lokal kørsel (`npm install`, `npm run serve`).
  3. Opdatering af data (`npm run data:towns|data:photos|data:finds`, `npm run precache`, og at precache skal køres efter hver ændring).
  4. **Udgivelse på GitHub Pages trin for trin:** opret et nyt repository med kun `snapsejagt/`, push, slå Pages til fra `main` / root, og slå Actions skrive-rettigheder til for den ugentlige opdatering. Nævn tydeligt, at kun mappen `snapsejagt` skal pushes. Forklar også, at egne fund kun ligger på telefonen og forsvinder, hvis browserdata slettes.
  5. **Sådan indsætter du selv teksten til en klassisk vise:** i `data/songs.json` tilføjes `"vers": ["…", "…"]` og `"versIndsatAfEjer": true` til klassikeren, og bagefter køres `npm run precache`.
  6. Hvordan vennerne installerer den på iPhone (Del → Føj til hjemmeskærm) og Android (menu → Installer app).
  7. Kilder og licenser (iNaturalist-data, Wikimedia-fotos, GeoNames CC BY 4.0, OpenStreetMap og Leaflet).
- [ ] **Trin 4: Udvid workflowet.** Tilføj `node scripts/build-precache.mjs` efter `fetch-finds`, så den nye version af `fund.json` også ændrer SW-versionen.
- [ ] **Trin 5: Slutgennemgang i preview** med position Silkeborg og dato `2026-12-18`. Datoen sættes via `?dato=2026-12-18` (fra opgave 9).
  - Log et fund, del det, og åbn delingslinket.
  - Forside: hyben/slåen-agtige planter som `SIDSTE CHANCE` øverst.
  - Planteside, guide, kort, Mine fund, opskrifter, viser og facts.
  - Tag skærmbilleder af alle hovedskærme.
- [ ] **Trin 6: Commit.** `"Vejledning, størrelsesbudget og slutkontrol"`
