// Data- og sikkerhedsvalidering. Ren og browser-sikker: ingen Node-importer.

const PLANT_KEYS = ['id', 'navn', 'latin', 'familie', 'inatTaxonId', 'kunKoebDyrk', 'dele', 'levesteder',
  'jordOgLys', 'udbredelse', 'kendetegn', 'kendetegnKort', 'jaegertips', 'pasPaa', 'funFact', 'foto', 'kilder'];
const REQUIRED_IDS = ['slaaen', 'hyben', 'enebaer', 'gran', 'perikon', 'porse', 'mjoedurt', 'hyld', 'ramsloeg',
  'havtorn', 'roen', 'tyttebaer', 'valnoed', 'birk', 'humle', 'kommen', 'kvan'];
const MIN = { planter: 40, opskrifter: 60, facts: 40, ny: 10, klassiker: 8 };

const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const nonEmpty = v => typeof v === 'string' && v.trim() !== '';
const norm = v => (typeof v === 'string' ? v.trim().toLowerCase().replace(/\s+/g, ' ') : '');
const hasUrlSource = list => Array.isArray(list) && list.some(k => isObj(k) && nonEmpty(k.url));
const licensOk = l => typeof l === 'string' && (l === 'CC0' || (/^CC BY(?![-\w])/.test(l) || /^CC BY-SA/.test(l)));

function checkUnique(list, label, errors) {
  const seen = new Set();
  for (const item of list) {
    const id = item?.id;
    if (!nonEmpty(id)) { errors.push(`${label}: en post mangler id.`); continue; }
    if (seen.has(id)) errors.push(`${label}: id "${id}" findes mere end én gang.`);
    seen.add(id);
  }
}

function checkPlants(plants, fileExists, errors) {
  for (const p of plants) {
    const id = p?.id ?? '(uden id)';
    if (!isObj(p)) { errors.push(`Plante "${id}": er ikke et objekt.`); continue; }
    for (const k of PLANT_KEYS) {
      if (!(k in p) || p[k] === undefined || (p[k] === null && !['inatTaxonId', 'pasPaa'].includes(k))) {
        errors.push(`Plante "${id}": feltet "${k}" mangler.`);
      }
    }
    for (const k of ['dele', 'levesteder']) {
      if (k in p && (!Array.isArray(p[k]) || p[k].length === 0)) errors.push(`Plante "${id}": "${k}" må ikke være tom.`);
    }
    if (!hasUrlSource(p.kilder)) errors.push(`Plante "${id}": "kilder" skal have mindst én post med url.`);
    for (const k of ['navn', 'latin', 'familie', 'jordOgLys', 'udbredelse', 'kendetegn', 'kendetegnKort', 'jaegertips']) {
      if (k in p && !nonEmpty(p[k])) errors.push(`Plante "${id}": "${k}" må ikke være tom.`);
    }
    if (p.pasPaa != null && !(isObj(p.pasPaa) && nonEmpty(p.pasPaa.tekst) && hasUrlSource(p.pasPaa.kilder))) {
      errors.push(`Plante "${id}": "pasPaa" skal have tekst og kilder med mindst én url.`);
    }
    const latinN = norm(p.latin);
    if (norm(p.id).includes('rejnfan') || norm(p.navn).includes('rejnfan') ||
      latinN.startsWith('tanacetum vulgare') || latinN.startsWith('chrysanthemum vulgare')) {
      errors.push(`Plante "${id}": rejnfan (Tanacetum vulgare) må ikke være med, da den er giftig.`);
    }
    if (['apiaceae', 'umbelliferae'].includes(norm(p.familie)) && (p.kunKoebDyrk !== true || p.inatTaxonId !== null)) {
      errors.push(`Plante "${id}": skærmplanter (Apiaceae) skal have kunKoebDyrk: true og inatTaxonId: null.`);
    }
    if (p.kunKoebDyrk === true && p.inatTaxonId != null) {
      errors.push(`Plante "${id}": inatTaxonId skal være null, når kunKoebDyrk er true.`);
    }
    const foto = p.foto;
    if (isObj(foto)) {
      if (!licensOk(foto.licens)) {
        errors.push(`Plante "${id}": fotoets licens "${foto.licens}" er ikke tilladt (kun CC0, CC BY* og CC BY-SA*).`);
      }
      if (typeof fileExists === 'function' && !(nonEmpty(foto.fil) && fileExists(foto.fil))) {
        errors.push(`Plante "${id}": fotofilen "${foto.fil}" findes ikke.`);
      }
    }
  }
}

function checkRequiredPlants(byId, errors) {
  for (const id of REQUIRED_IDS) {
    if (!byId.has(id)) errors.push(`Plante "${id}" mangler, men er påkrævet.`);
  }
  for (const id of ['kommen', 'kvan']) {
    const p = byId.get(id);
    if (p && p.kunKoebDyrk !== true) errors.push(`Plante "${id}": skal have kunKoebDyrk: true.`);
  }
}

function checkRamsloeg(byId, errors) {
  for (const p of byId.values()) {
    if (p.id !== 'ramsloeg' && !norm(p.latin).startsWith('allium ursinum')) continue;
    const tekst = norm(p.pasPaa?.tekst);
    for (const ord of ['liljekonval', 'høsttidløs', 'hvidløg']) {
      if (!tekst.includes(ord)) errors.push(`Plante "${p.id}": "pasPaa.tekst" skal nævne "${ord}".`);
    }
  }
}

function checkMonths(plants, errors) {
  for (let m = 1; m <= 12; m++) {
    const dækket = plants.some(p => p?.kunKoebDyrk !== true && Array.isArray(p?.dele) &&
      p.dele.some(d => Array.isArray(d?.maaneder) && d.maaneder.includes(m)));
    if (!dækket) errors.push(`Måned ${m} er ikke dækket af nogen plante, der kan plukkes (uden kunKoebDyrk).`);
  }
}

function checkRecipes(recipes, byId, errors) {
  for (const r of recipes) {
    const id = r?.id ?? '(uden id)';
    const harKilde = isObj(r.kilde) && nonEmpty(r.kilde.navn);
    if ((r.egen === true) === harKilde) {
      errors.push(`Opskrift "${id}": præcis én af "egen: true" og "kilde.navn" skal være sat.`);
    }
    const p = byId.get(r.plante);
    if (!p) {
      errors.push(`Opskrift "${id}": planten "${r.plante}" findes ikke.`);
    } else {
      if (!Array.isArray(p.dele) || !p.dele.some(d => d?.del === r.del)) {
        errors.push(`Opskrift "${id}": delen "${r.del}" er ikke en af plantens dele (${r.plante}).`);
      }
      if (p.kunKoebDyrk === true && r.koebDyrk !== true) {
        errors.push(`Opskrift "${id}": planten "${r.plante}" er kun til køb/dyrkning, så koebDyrk skal være true.`);
      }
    }
    if ((r.plante === 'malurt' || norm(p?.latin).startsWith('artemisia absinthium')) && !(isObj(r.advarsel) && nonEmpty(r.advarsel.tekst) && hasUrlSource(r.advarsel.kilder))) {
      errors.push(`Opskrift "${id}": malurt-opskrifter skal have en advarsel med kilde.`);
    }
    if (r.advarsel != null && !(nonEmpty(r.advarsel.tekst) && hasUrlSource(r.advarsel.kilder))) {
      errors.push(`Opskrift "${id}": "advarsel" skal have tekst og kilder med mindst én url.`);
    }
  }
}

function checkSongs(songs, plantIds, recipeIds, errors) {
  for (const s of songs) {
    const id = s?.id ?? '(uden id)';
    if (s.type === 'ny') {
      if (!nonEmpty(s.melodi)) errors.push(`Vise "${id}": "melodi" mangler.`);
      if (!nonEmpty(s.melodiNote)) errors.push(`Vise "${id}": "melodiNote" mangler.`);
      if (!Array.isArray(s.vers) || s.vers.length < 2) errors.push(`Vise "${id}": skal have mindst 2 vers.`);
      if (s.plante != null && !plantIds.has(s.plante)) errors.push(`Vise "${id}": planten "${s.plante}" findes ikke.`);
      if (s.opskrift != null && !recipeIds.has(s.opskrift)) errors.push(`Vise "${id}": opskriften "${s.opskrift}" findes ikke.`);
    } else if (s.type === 'klassiker') {
      if (!nonEmpty(s.tekstLink?.url)) errors.push(`Vise "${id}": klassikeren skal have "tekstLink.url".`);
      if ('vers' in s && s.versIndsatAfEjer !== true) {
        errors.push(`Vise "${id}": klassikere må kun have "vers", hvis "versIndsatAfEjer" er true.`);
      }
    } else {
      errors.push(`Vise "${id}": ukendt type "${s.type}".`);
    }
  }
}

function checkCounts({ plants, recipes, facts, songs }, errors) {
  const n = t => songs.filter(s => s?.type === t).length;
  const rules = [
    ['planter', plants.length], ['opskrifter', recipes.length], ['facts', facts.length],
    ['ny', n('ny')], ['klassiker', n('klassiker')],
  ];
  const labels = { planter: 'planter', opskrifter: 'opskrifter', facts: 'facts', ny: 'viser af typen "ny"', klassiker: 'viser af typen "klassiker"' };
  for (const [k, antal] of rules) {
    if (antal < MIN[k]) errors.push(`For få ${labels[k]}: ${antal}, mindst ${MIN[k]} kræves.`);
  }
}

/**
 * @returns {string[]} danske fejlbeskeder; tom liste når alt er i orden.
 */
export function validateData({ plants = [], recipes = [], facts = [], songs = [] } = {},
  { fileExists } = {}, options = {}) {
  const { minCounts = true, requiredIds = true } = options;
  const errors = [];
  const byId = new Map(plants.filter(p => isObj(p)).map(p => [p.id, p]));
  const recipeIds = new Set(recipes.map(r => r?.id));

  checkPlants(plants, fileExists, errors);
  if (requiredIds) checkRequiredPlants(byId, errors);
  checkRamsloeg(byId, errors);
  checkMonths(plants, errors);
  checkRecipes(recipes, byId, errors);
  checkSongs(songs, new Set(byId.keys()), recipeIds, errors);
  if (minCounts) checkCounts({ plants, recipes, facts, songs }, errors);
  checkUnique(plants, 'Planter', errors);
  checkUnique(recipes, 'Opskrifter', errors);
  checkUnique(facts, 'Facts', errors);
  checkUnique(songs, 'Viser', errors);
  return errors;
}
