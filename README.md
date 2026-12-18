# Snapsejagt

Snapsejagt er en lille app til dig og vennerne, der går på jagt efter vilde planter til hjemmelavet snaps. Den viser, hvad der er i sæson lige nu, hvor planterne typisk vokser, og hvor de er set i nærheden. Den har opskrifter, snapseviser, fun facts og en privat logbog over dine egne fund.

Appen er en installerbar PWA, der virker offline. Den er lavet i almindelig HTML, CSS og JavaScript (ES-moduler) uden byggetrin.

## Ansvarsfraskrivelse

Snapsejagt er lavet for sjov, til venner, og er ikke en officiel bestemmelsesnøgle. Pluk og spis kun planter, du er 100 % sikker på – flere af de vilde planter har giftige forvekslingsmuligheder. Oplysninger om planter, sæson, voksesteder og fund kan være upræcise eller forældede, og fund fra iNaturalist er andres registreringer uden garanti for, at planten stadig står der. Læs altid "Pas på", og spørg en læge, hvis du er gravid, ammer eller tager medicin. Respektér naturen og adgangsreglerne, og pluk kun til eget brug. Nyd snapsen med måde, og kør aldrig efter at have drukket. Brug af appen sker på eget ansvar.

## 1. Kør den lokalt

```
npm install
npm run serve
```

Åbn derefter http://localhost:5180. Test den med `npm test`.

Du kan låse datoen med `?dato=2026-12-18` i adressen, fx til at se, hvordan forsiden ser ud midt i december. Det virker kun på localhost og 127.0.0.1.

## 2. Opdater data

| Kommando | Hvad den gør |
|---|---|
| `npm run data:towns` | Henter danske byer fra GeoNames til `data/towns.json` |
| `npm run data:photos` | Henter plantefotos fra Wikimedia Commons til `img/planter/` (WebP) |
| `npm run data:finds` | Henter fund fra iNaturalist til `data/fund.json` |
| `npm run precache` | Bygger `precache.json` og stempler en ny version ind i `sw.js` |

**Efter hver ændring af appens filer skal du køre `npm run precache`.** Det er den, der får vennernes telefoner til at hente den nye version. `npm test` fejler, hvis du glemmer det.

Fundene (`data/fund.json`) er bevidst holdt uden for versionen. Den ugentlige opdatering skal ikke tvinge alle telefoner til at hente hele appen igen (ca. 3,4 MB). De friske fund når i stedet telefonerne gennem opdateringen i appen: hver gang appen åbnes med net, henter den nye fund fra iNaturalist.

Den sender kun arts-id'er og "Danmark" (`place_id=8051`). Din position forlader aldrig telefonen.

### Udgivelsestjekliste

1. Ret det, du vil ændre.
2. `npm run precache`
3. `npm test`
4. `git add -A` og `git commit -m "…"`.
5. `git pull --rebase` (den ugentlige opdatering committer `data/fund.json` på GitHub, så dit lokale repository kan være bagud, og et almindeligt push bliver afvist).
6. `git push`
7. Telefonerne henter den nye version, næste gang appen åbnes med net. På en computer skal du genindlæse siden to gange.

## 3. Din egen logbog (Mine fund)

Mine fund ligger kun på din telefon. Slettes browserdata, er de væk. Der er ingen backup og ingen synkronisering.

Du kan dele et enkelt fund med en ven som en besked. Det foregår som et link, der åbnes gennem telefonens delemenu. Linket indeholder fundets plante, sted og evt. note. Du vælger selv, om noten skal med. Din ven kan gemme fundet i sine egne fund.

På iPhone åbner et link fra Beskeder i Safari, og Safari gemmer fund for sig, adskilt fra appen på hjemmeskærmen. Et delt fund, din ven gemmer fra linket, ligger derfor i Safari.

Deler du et fund videre, som en ven har delt med dig, står vennens navn stadig på.

## 4. Udgiv på GitHub Pages

Mappen er allerede et selvstændigt git-repository, så du skal bare have den op på GitHub.

1. Opret et tomt repository på GitHub (uden README, licens eller .gitignore).
2. Tilføj det som remote og push til `main`:
   ```
   git remote add origin https://github.com/DITNAVN/snapsejagt.git
   git push -u origin main
   ```
3. Gå til **Settings → Pages**. Vælg **Deploy from a branch**, branch `main` og mappen `/ (root)`.
4. Kun hvis den ugentlige opdatering fejler med en rettighedsfejl: gå til **Settings → Actions → General → Workflow permissions** og vælg **Read and write permissions**. Workflowet beder selv om skriverettigheder, så som regel er det ikke nødvendigt.
5. Efter et par minutter ligger appen på `https://DITNAVN.github.io/snapsejagt/`. Alle stier i appen er relative, så den virker under understien.

Den ugentlige GitHub Action henter nye fund og committer `data/fund.json`.

## 5. Sæt teksten til en klassisk vise ind selv

Klassikerne ligger kun som link til en tekst, fordi teksten kan være ophavsretsbeskyttet. Vil du have en vise med i appen, skal du selv sætte den ind. Det er dit ansvar, at du må.

1. Åbn `data/songs.json` og find klassikeren.
2. Tilføj to felter:
   ```json
   "vers": ["første vers", "andet vers"],
   "versIndsatAfEjer": true
   ```
   Brug `\n` til linjeskift inden for et vers.
3. Kør `npm run precache` og derefter `npm test`.

Uden `"versIndsatAfEjer": true` afviser testen, at en klassiker har vers.

## 6. Installer på telefonen

**iPhone:** Åbn siden i Safari. Tryk på **Del** og derefter **Føj til hjemmeskærm**.

**Android:** Åbn siden i Chrome. Tryk på menuen og derefter **Installer app**.

Første gang skal telefonen have net, så appen kan hente sig selv. Bagefter virker den også uden dækning. Kortet kræver dog net.

## 7. Kilder og licenser

- **Fund:** [iNaturalist](https://www.inaturalist.org). Kun research-grade observationer. Hver observation har sin egen Creative Commons-licens.
- **Plantefotos:** [Wikimedia Commons](https://commons.wikimedia.org). Forfatter og licens står ved hvert foto i appen.
- **Byer:** [GeoNames](https://www.geonames.org), CC BY 4.0.
- **Kort:** © [OpenStreetMap](https://www.openstreetmap.org/copyright)-bidragsydere (ODbL).
- **Kortbibliotek:** [Leaflet](https://leafletjs.com), BSD-2-Clause.
- **Plantefakta og opskrifter:** kilderne står i appen ved hver plante og opskrift.

Pluk kun det, du er 100 % sikker på. Appen er en guide, ikke en garanti.
