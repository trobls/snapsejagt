// Opskrifter: ren logik uden DOM, så både forsiden og opskriftssiderne kan bruge den.
import { partStatus } from './season.js';

const KAN_LAVES = new Set(['NU', 'SIDSTE_CHANCE', 'HELE_AARET']);

// "Kan laves nu": den del af planten, opskriften bruger, er i sæson, eller ingredienten kan købes/dyrkes.
export function canMakeNow(recipe, plants, date) {
  if (recipe.koebDyrk) return true;
  const del = plants.find((p) => p.id === recipe.plante)?.dele?.find((d) => d.del === recipe.del);
  return Boolean(del) && KAN_LAVES.has(partStatus(del.maaneder, date));
}
