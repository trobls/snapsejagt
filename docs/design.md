# Snapsejagt – design

*18. december 2026*

## Hvad og hvorfor

En app til telefonen, der ud fra hvor du står fortæller, hvilke vilde danske planter og urter der vokser i nærheden og er i sæson til hjemmelavet snaps. Til hver plante er der et foto, en beskrivelse af hvor den gror, og opskrifter. Appen bruges af ejeren og vennerne ude i naturen, ofte uden mobildækning. Den skal virke offline, være indbydende og have personlighed: en kæk "snapsejæger"-tone og fun facts.

## Mål

- Åbn appen i naturen og se hurtigt, i denne rækkefølge: hvad der er i sæson nu, hvor man generelt finder det (så man selv kan gå på jagt), og hvor det er blevet set i nærheden.
- Alt virker uden net: planter, fotos, opskrifter, fun facts og afstand og retning til kendte fund.
- Nem at dele med venner via et link og "Føj til hjemmeskærm".
- Omkring 60 snapseopskrifter fordelt på cirka 45 danske vilde planter.
- Appen føles levende og sjov, ikke som en opslagsbog.

## Ikke-mål

- Ingen app i App Store eller Google Play.
- Ingen brugerkonti, ingen login og ingen backend-server.
- Kun Danmark.
- Ingen artsgenkendelse ud fra kameraet.
- Ingen kort uden net. Kortet vises kun med net, og uden net bruges afstand og retning.
- Ingen funktion til at holde styr på egne snapse ("min snapsedagbog"). Den kan komme senere. (Egne *fund* af planter er med, se "Mine fund".)
- Ingen fælles venneliste og ingen server. Deling sker kun som besked, som brugeren selv sender.

## Hvad der ville være en fiasko

- At appen viser en tom eller ubrugelig skærm uden net.
- At nogen plukker en giftig dobbeltgænger, fordi appen ikke advarede tydeligt.
- At opskrifter fra andre står i appen uden kilde, eller er skrevet direkte af.
- At den ser generisk eller tung ud.

## Begrænsninger

- **GPS og service worker kræver HTTPS.** Appen skal derfor ligge på en rigtig adresse. Det bliver GitHub Pages, som er gratis og kræver ejerens egen GitHub-konto. Det sidste skridt med at lægge appen online foretager ejeren selv, med en vejledning.
- **Placeringen forlader aldrig telefonen**, medmindre brugeren selv vælger at dele et af sine egne fund (se "Mine fund"). Når fund opdateres med net, spørges der kun om hele Danmark. Der sendes ingen koordinater med.
- **Hele pakken skal fylde højst cirka 25 MB**, så den kan gemmes offline på telefonen. Fotos komprimeres til cirka 800 px i bredden som WebP.
- Appen ligger i sin egen mappe, `snapsejagt/`, adskilt fra andre projekter i forældremappen.

## Fremgangsmåder vi overvejede

| | Fremgangsmåde | Fordele og ulemper |
|---|---|---|
| **A (valgt)** | Installerbar web-app (PWA) med alle data indbygget og service worker | Virker offline, bruger GPS og deles med et link. Kræver hosting. |
| B | Rigtig app (App Store/Play) | Mest "rigtig app", men meget arbejde, betaling til Apple og godkendelse. Overkill for en vennekreds. |
| C | Én HTML-fil, der sendes rundt | Kræver ingen hosting, men GPS blokeres ofte i lokale filer, og den er bøvlet at dele. |

Ejeren valgte A.

## Udseende (besluttet af ejeren)

Skitserne ligger i `.superpowers/brainstorm/`. Endeligt valg: layoutet fra "B3 · Mørk og skarp", i den lette udgave ("Mørk, men let"), med en lysere grøn:

- **Baggrund:** skovgrøn `#2b4034`.
- **Kort og flader:** mosgrøn `#3a5a42`.
- **Accent:** limegrøn `#d9f27a`. Bruges sparsomt til mærker, tynde streger og den aktive fane.
- **Sekundær accent:** snapsegul `#f0cf6a`, fx til "SIDSTE CHANCE".
- **Tekst:** råhvid `#f1f5ec`. Sekundær tekst er den samme med lavere opacitet.
- **Skrift:** let og luftig. Stort tal i tynd vægt (300) og brødtekst i 400/500. Ingen tunge sorte blokke.
- **Former:** runde plantebilleder i listen, afrundede kort (cirka 16–18 px), mærker som piller med kant og en svævende fanebjælke i bunden.
- **Tone:** kæk og venlig ("Skål!", "3 snapse i krattet"), aldrig plat.

Appen er altid mørk. Ejeren valgte den mørke udgave frem for at følge telefonens lys/mørk-indstilling.

## Skærme

**Prioritet (besluttet af ejeren), både på forsiden og på plantesiden:**
1. **Hvad er i sæson nu.**
2. **Hvor planten generelt findes**, så man selv kan gå på jagt, også hvor ingen har registreret den.
3. **Hvor den er blevet set** (registrerede fund), som en bonus.

En plante uden fund i nærheden er altså lige så meget med som en med fund.

**1. Nær mig (forside)**
```
Silkeborg · fredag
5.  snapse i sæson lige nu
─────────────────────────────
● Hyben     SIDSTE CHANCE
  Kig i: klitter, diger, hegn
  Set 600 m herfra
● Slåen     NU
  Kig i: tjørnehegn, skovbryn, sydvendte krat
  Set 1,8 km NV
● Enebær    HELE ÅRET
  Kig i: hede, klitplantage, tør sandjord
  Ingen fund i nærheden. Gå selv på jagt!
─────────────────────────────
Snart i sæson: Granskud (maj) · Perikon (juni) …
Vidste du? …
```
- Viser **alle planter, der er i sæson nu**. Sortering: SIDSTE CHANCE først, så NU, så HELE ÅRET. Inden for hver gruppe kommer planter med et fund tæt på før de andre.
- Hver række har tre linjer i prioriteret rækkefølge: sæsonmærke, **"Kig i:"** med de typiske levesteder, og det nærmeste fund med afstand og retning. Uden fund i nærheden (standard: 5 km): "Ingen fund i nærheden. Gå selv på jagt!"
- Det store tal er antallet af planter i sæson nu. Det afhænger ikke af fund.
- Afstand og kompasretning regnes ud på telefonen.
- Mærker: **NU** (i sæson), **SIDSTE CHANCE** (de sidste cirka 3 uger af sæsonen), **SNART** (sæsonen starter inden for cirka en måned) og **HELE ÅRET**.
- "Snart i sæson" vises altid, så appen har indhold om vinteren.
- Stednavnet ("Silkeborg") findes offline ud fra en indbygget liste over danske byer. Bruges den nærmeste by, er det godt nok.
- Uden GPS-tilladelse eller uden fix: vis alle planter i sæson nu uden afstande og bed venligt om lov til at bruge placeringen.

**2. Planteside**
Sektionerne kommer i prioriteret rækkefølge:

*a) Sæson*
- Stort foto, dansk navn, latinsk navn og sæsonmærke.
- En lille sæsonbjælke over årets 12 måneder, der viser hvornår hver del plukkes (fx blomst maj–jun og bær sep–okt), og hvilken del der bruges.

*b) Sådan finder du den selv*
- **Levesteder** i hverdagssprog, fx "tjørnehegn, skovbryn, sydvendte krat".
- **Jord og lys**, fx "kalkrig jord, sol til halvskygge".
- **Udbredelse i Danmark**, fx "almindelig i hele landet" eller "mest i Vest- og Nordjylland".
- **Kendetegn**: hvordan man genkender den, gerne med en detalje der kan ses på afstand, fx "de mørkeblå bær lyser op i de bladløse hegn".
- **Jægertips**: hvor og hvornår du har bedst held, fx "følg markskel og gamle diger".
- **"Pas på"-boks**, hvis planten har giftige dobbeltgængere eller skal doseres forsigtigt. Den skal være tydelig.

*c) Her er den set*
- De nærmeste fund: en liste med afstand og kompasretning som tekst, fx "1,8 km NV · fundet okt. 2025". Det virker altid.
- **Guid mig** (besluttet af ejeren): tryk på et fund og få en guide-skærm med en stor pil, der drejer med telefonen og peger mod fundet, og afstanden der tæller ned undervejs. Den virker uden net, fordi den kun bruger GPS og telefonens kompas.
  - På iPhone kræver kompasset, at brugeren giver lov. Knappen beder om det første gang.
  - Pilen peger mod geografisk nord. Kompassets magnetiske nord korrigeres med en fast misvisning for Danmark (cirka 3–5° øst), og det er godt nok på disse afstande.
  - Er der intet kompas, eller er det ikke kalibreret, falder skærmen tilbage til en pil med nord opad og teksten "Hold telefonen fladt og drej den i et 8-tal for at kalibrere".
  - Under cirka 30 m skifter skærmen til "Du er der! Kig efter [kendetegn]".
  - Skærmen har også en knap "Vis på kort".
- **Vis på kort** (besluttet af ejeren): med net vises fundene og din position på et kort i appen (Leaflet og OpenStreetMap). Ved hvert fund er der også en knap **"Åbn i kort-app"**, der åbner punktet i telefonens egen kortapp (Google Maps eller Apple Kort). Den kan give rutevejledning og virker offline, hvis brugeren har gemt området i kortappen.
- Knapper til plantens opskrifter.
- En fun fact om planten.
- Fotokredit og licens nederst.

**3. Opskrifter**
- Liste over alle snapse med filtre: "kan laves nu" (ingrediensen er i sæson) og "alle".
- Hver opskrift har navn, plante og del, mængde plante, alkohol (type og %), trækketid, om den skal sies, fortyndingsforslag, smagsnote og et tip.
- Kilde: "Egen opskrift" eller navn, link og forfatter på kilden.

**4. Viser (tilføjet efter ejerens ønske)**
- Fanerne er: Nær mig · Mine fund · Opskrifter · Viser · Facts.
- **Nye snapseviser** (cirka 10–15), skrevet til appen i dens kække tone og sunget på gamle, traditionelle melodier, der er fri af ophavsret. Gerne én per stor snaps (fx slåen, porse og perikon). Hele teksten står i appen og virker offline.
- **Klassiske danske snapseviser**: titel, melodi, kort historie, og hvornår den synges, plus et link til, hvor teksten kan findes. Selve teksten til eksisterende sange gengives ikke i appen.
- Viserne er også flettet ind, hvor det giver mening: en opskrift med en tilhørende vise viser "Syng: {titel}", og plantesiden linker til plantens vise.

**5. Mine fund og deling (tilføjet efter ejerens ønske)**
- **"Log fund her"** på plantesiden og forsiden gemmer planten, din GPS-position lige nu, datoen og en valgfri note (fx "bag den røde lade, bedst i oktober").
- Fundene gemmes **kun på telefonen** og virker uden net. Siden viser teksten "Gemmes kun på denne telefon".
- Egne fund vises sammen med de øvrige fund: forsiden siger fx "Set 400 m NV · dit fund", og plantesiden har afsnittet "Dine fund" øverst under "Her er den set". "Guid mig", kortet og "Åbn i kort-app" virker også for egne fund.
- **Fanen "Mine fund"** viser alle egne fund, nyeste først. Hvert fund kan redigeres (note), slettes og deles.
- **Del som besked:** knappen "Del" åbner telefonens deleark (eller kopierer, hvis telefonen ikke har et). Det, der deles, er en kort tekst og et link til appen med planten, positionen, datoen og noten (som brugeren kan slå fra), fx "Slåen – fundet 18. dec. Åbn i Snapsejagt: …". Intet deles, før brugeren selv trykker.
- **Modtage et delt fund:** linket åbner appen (eller web-appen i browseren, hvis vennen ikke har installeret den) med kortet "{navn} har delt et fund", eller "En ven har delt et fund", hvis afsenderen ikke har skrevet sit navn. Kortet viser plante, afstand, retning og note, og knapperne "Gem i mine fund", "Guid mig" og "Åbn i kort-app". Ugyldige links (ukendt plante, position uden for Danmark) afvises venligt.
- Afsenderens navn er valgfrit og gemmes på telefonen ("Dit navn til delinger").
- Sletter man browserdata, forsvinder egne fund. Det er et kendt kompromis, fordi der ikke er nogen server.

**6. Fun facts**
- Alle facts samlet, så man kan bladre. Forsiden viser én, der skifter hver dag.

## Data

Alt ligger som JSON-filer i appen.

- **Planter (cirka 45):** id, dansk navn, latinsk navn, iNaturalist-taxon-id, levesteder (kort liste til forsiden), jord og lys, udbredelse i Danmark, jægertips, sæson (måneder per del, fx blomst maj–jun og bær sep–okt), del der bruges, kendetegn, dobbeltgængere og advarsel, fun fact, foto og fotokredit.
- **Opskrifter (cirka 60, gerne flere):** se felterne ovenfor, plus `kilde` (navn og URL) eller `egen: true`.
- **Fun facts:** tekst og eventuelt kilde.
- **Viser:** nye viser (titel, melodi, vers, eventuelt tilknyttet plante eller opskrift) og klassikere (titel, melodi, historie, link til tekst og ingen versetekst).
- **Fund:** iNaturalist-observationer i Danmark for hver plante. Kun forskningskvalitet ("research grade"), helst fra de seneste cirka 10 år. Gemmes kompakt: koordinater med 3 decimaler (cirka 100 m) og år/måned.
- **Fotos:** fra Wikimedia Commons eller iNaturalist med fri licens (CC0, CC BY eller CC BY-SA). Billederne downloades og komprimeres, og kredit og licens gemmes.

**Opdatering (ejeren ønsker: hver gang appen åbnes med net):**
- **Grundlisten:** en GitHub Action kører hver uge, henter alle fund for hele Danmark med høflig hastighed (cirka 1 forespørgsel i sekundet) og lægger én kompakt `fund.json` på appens egen adresse. Den følger med appen, så en ny bruger har alle fund fra start, også offline.
- **Hver gang appen åbnes med net:** telefonen spørger iNaturalist direkte om *nye* fund i Danmark for appens planter siden sidste opdatering (én forespørgsel med alle arterne, sjældent mere end et par sider, højst 5 sider per åbning med cirka 1 sekund imellem). De nye fund flettes ind i de gemte fund, udtyndes og gemmes på telefonen. Forespørgslen indeholder kun "Danmark" og arterne, aldrig brugerens position.
- Er appens egen `fund.json` nyere end den gemte, hentes den også.
- Uden net, eller hvis noget fejler, bruges de gemte fund uændret.

**Udtynding (bygherrens valg):** Hver plante får højst ét fund per cirka 1 × 1 km felt, og det nyeste fund beholdes. Det holder datafilen lille og ændrer ikke afstandene mærkbart.

## Opskrifter og kilder (besluttet af ejeren)

- Appen må gerne indeholde andres opskrifter, så længe kilden altid står ved dem: navn og, hvor det findes, et link.
- Opskrifterne gengives med **egne ord**: mængder, trækketid og fremgangsmåde skrives om, og teksten kopieres ikke ordret. Det respekterer ophavsretten og er stadig fair over for kilden. Mangler en vigtig detalje, linker vi til originalen.
- Egne opskrifter bygger på almindelig praksis og mærkes "Egen opskrift".

## Sikkerhed

- Hver plante med en giftig dobbeltgænger (fx skarntyde mod kørvel eller vild gulerod) får en "Pas på"-boks med de vigtigste kendetegn til at skelne dem.
- Planter med giftige stoffer i større mængder (fx malurt og rejnfan) får en lille dosis og en tydelig advarsel.
- Første gang appen åbnes, vises en kort, venlig besked: "Pluk kun det, du er 100 % sikker på. Appen er en guide, ikke en garanti." Den vises kun én gang.
- Fakta om planter, sæsoner og giftighed skal tjekkes mod troværdige kilder (fx Naturbasen, Den Store Danske/lex.dk og Netnatur) og må ikke skrives ud fra hukommelsen alene.

**Ingen menneskelig korrektur (besluttet af ejeren) – derfor den forsigtige linje:**
- Hver advarsel og hver dosis har en kilde, der står i data og vises i appen.
- **Vilde skærmplanter med giftige dobbeltgængere er ikke med som noget man plukker** (fx kvan, bukkar, vild kommen, skvalderkål, vild kørvel og vild gulerod). De vises ikke på "Nær mig" og har ingen fund. Hvor de er klassiske snapse (fx kommen og kvan), kommer opskriften kun med i en udgave med **købt eller dyrket** ingrediens, mærket "Køb eller dyrk selv".
- **Rejnfan udelades helt.**
- **Ramsløg** er med, men får en tydelig "Pas på" over for liljekonval og høsttidløs, som begge er giftige. Lugtetesten skal fremgå (knus et blad: ramsløg lugter tydeligt af hvidløg), og der skal være en kilde. *(Bygherrens valg: ejeren kan bede om at få den fjernet.)*
- **Malurt** kommer kun med i en lille dosis med kilde og en tydelig advarsel. Kan der ikke findes en troværdig kilde til dosis, udelades den.
- Bær og frugter med giftige forvekslinger eller giftige kerner (fx røn, slåen og hyld) får kendetegn og håndteringsråd med kilde, fx "rå hyldebær kan give maveonde, og stilkene skal fjernes".

## Teknik (bygherrens valg, som ejeren har overladt)

- Ren HTML, CSS og JavaScript med ES-moduler og uden byggetrin i selve appen. Det er nemt at hoste på GitHub Pages.
- En service worker gemmer appen, data og fotos til offline brug. Et web-manifest gør den installerbar med ikon og navn.
- Et lille hjælpescript (Node eller PowerShell), der køres manuelt, henter fund og fotos og laver JSON-filerne og de komprimerede billeder.
- En vejledning (README) til at lægge appen på GitHub Pages og dele linket.
- **Eget GitHub-repository (bygherrens valg):** Kun `snapsejagt/` udgives, som sit eget repository. Intet fra forældremappen må komme med.

## Overladt til bygherren

- Præcis filstruktur og opdeling i moduler.
- Ikon og app-navn i detaljer. Arbejdstitlen er "Snapsejagt".
- Animationer og overgange (diskrete).
- Præcis hvilke ~40–45 planter og ~60 opskrifter, så længe sæsonerne dækker hele året, sikkerhedsreglerne ovenfor overholdes, og de klassiske er med: slåen, hyben, enebær, gran, perikon, porse, mjødurt, hyld, ramsløg, havtorn, røn, tyttebær, valnød, birk og humle. Kommen og kvan kommer kun med i udgaven "Køb eller dyrk selv".
- Hvordan byer og stednavne slås op offline.
