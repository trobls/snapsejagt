// iNaturalist: kompakte fund, URL til nye fund og fordeling på planter. Ren, browser- og Node-sikker.
// Forespørgsler indeholder kun Danmark og arts-id'er, aldrig brugerens position.

// iNaturalist place_id for Danmark (admin_level 0), slået op via /v1/places/autocomplete?q=Denmark
export const INAT_PLACE_DK = 8051;

// v2 med en feltliste: kun det, appen bruger (ca. 0,4 KB per fund mod ca. 54 KB i v1).
export const INAT_API = 'https://api.inaturalist.org/v2';
export const INAT_FELTER = 'id,created_at,observed_on,geojson,positional_accuracy,obscured,taxon.id,taxon.ancestor_ids';
// Fund med en usikkerhed over 1 km hjælper ikke nogen med at finde planten.
const MAKS_USIKKERHED_M = 1000;

// En v2-observation (geojson.coordinates er [lng, lat], observed_on er 'ÅÅÅÅ-MM-DD') -> [lat, lng, ååååmm].
// Slørede fund, fund uden sted eller dato og fund med over 1 km usikkerhed afvises.
export function obsToCompact(obs) {
  const coords = obs?.geojson?.coordinates;
  const dato = obs?.observed_on;
  if (obs?.obscured === true || !Array.isArray(coords) || !dato) return null;
  if (obs.positional_accuracy != null && !(obs.positional_accuracy <= MAKS_USIKKERHED_M)) return null;
  const [lng, lat] = coords;
  const m = /^(\d{4})-(\d{2})/.exec(dato);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || !m) return null;
  const måned = Number(m[2]);
  if (måned < 1 || måned > 12) return null;
  const rund = (x) => Math.round(x * 1000) / 1000;
  return [rund(lat), rund(lng), Number(m[1] + m[2])];
}

// Nye research-fund i Danmark oprettet siden sinceISO, bladret med id_above.
export function incrementalUrl(taxonIds, sinceISO, idAbove = 0) {
  return (
    `${INAT_API}/observations?taxon_id=${taxonIds.join(',')}&place_id=${INAT_PLACE_DK}` +
    `&quality_grade=research&created_d1=${sinceISO}&per_page=200&order_by=id&order=asc&id_above=${idAbove}` +
    `&fields=${INAT_FELTER}`
  );
}

// En observation hører til en plante, hvis plantens taxon er arten selv eller en af dens forfædre
// (slægter og sektioner som gran og Rosa). Den kan derfor tælle for flere planter (hyben og rose).
export function assignToPlants(results, plants) {
  const perPlante = {};
  for (const obs of results ?? []) {
    const taxon = obs?.taxon;
    if (!taxon) continue;
    const compact = obsToCompact(obs);
    if (!compact) continue;
    const ids = new Set([taxon.id, ...(Array.isArray(taxon.ancestor_ids) ? taxon.ancestor_ids : [])]);
    for (const plant of plants) {
      if (plant.inatTaxonId == null || !ids.has(plant.inatTaxonId)) continue;
      (perPlante[plant.id] ??= []).push(compact);
    }
  }
  return perPlante;
}
