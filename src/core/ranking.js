// Forsideliste (i sæson, med nærmeste fund) og snart-liste.
import { plantStatus } from './season.js';
import { nearestFinds } from './finds.js';

const GRUPPER = ['SIDSTE_CHANCE', 'NU', 'HELE_AARET'];
const DAG_MS = 24 * 60 * 60 * 1000;
const dansk = (a, b) => a.localeCompare(b, 'da');

export function homeList(plants, fundByPlant, pos, date, radiusM = 5000) {
  const rækker = [];
  for (const plant of plants) {
    if (plant.kunKoebDyrk) continue;
    const status = plantStatus(plant, date);
    if (!GRUPPER.includes(status.status)) continue;
    let nearest = null;
    if (pos) {
      const [n] = nearestFinds(fundByPlant?.[plant.id] ?? [], pos, 1);
      if (n && n.distanceM <= radiusM) nearest = n;
    }
    rækker.push({ plant, status, nearest });
  }
  return rækker.sort((a, b) => {
    const g = GRUPPER.indexOf(a.status.status) - GRUPPER.indexOf(b.status.status);
    if (g) return g;
    if (a.nearest && b.nearest) return a.nearest.distanceM - b.nearest.distanceM;
    if (a.nearest) return -1;
    if (b.nearest) return 1;
    return dansk(a.plant.navn, b.plant.navn);
  });
}

function dageTilStart(date, maaned) {
  const idag = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  let start = new Date(date.getFullYear(), maaned - 1, 1);
  if (start < idag) start = new Date(date.getFullYear() + 1, maaned - 1, 1);
  return Math.round((start - idag) / DAG_MS);
}

export function soonList(plants, date) {
  const rækker = [];
  for (const plant of plants) {
    if (plant.kunKoebDyrk) continue;
    const { status, startMaaned } = plantStatus(plant, date);
    if (status === 'SNART') rækker.push({ plant, startMaaned, dage: dageTilStart(date, startMaaned) });
  }
  return rækker
    .sort((a, b) => a.dage - b.dage || dansk(a.plant.navn, b.plant.navn))
    .map(({ plant, startMaaned }) => ({ plant, startMaaned }));
}
