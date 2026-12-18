// Udtynding af fund og nærmeste fund. Browser- og Node-sikker (kun geo.js).
import { distanceM, bearingDeg, compass8 } from './geo.js';

const rund3 = (x) => Math.round(x * 1000) / 1000;

// Ét fund per gittercelle (nyeste vinder); koordinater afrundes til 3 decimaler.
export function thinFinds(obs, cellKm = 1) {
  const celler = new Map();
  for (const [lat, lng, yyyymm] of obs) {
    const dLat = cellKm / 111;
    const dLng = cellKm / (111 * Math.cos((lat * Math.PI) / 180));
    const nøgle = `${Math.floor(lat / dLat)}:${Math.floor(lng / dLng)}`;
    const gammel = celler.get(nøgle);
    if (!gammel || yyyymm > gammel[2]) celler.set(nøgle, [rund3(lat), rund3(lng), yyyymm]);
  }
  return [...celler.values()];
}

export function nearestFinds(finds, pos, limit = 5) {
  return finds
    .map(([lat, lng, yyyymm]) => {
      const punkt = { lat, lng };
      const bearing = bearingDeg(pos, punkt);
      return {
        lat,
        lng,
        yyyymm,
        distanceM: distanceM(pos, punkt),
        bearingDeg: bearing,
        retning: compass8(bearing),
      };
    })
    .sort((a, b) => a.distanceM - b.distanceM)
    .slice(0, limit);
}

const erPunkt = (lat, lng) => Number.isFinite(lat) && Number.isFinite(lng);

// Punkterne på kortet for én plante: registrerede fund fra fund.json og egne fund (også gemte delte).
// Opslaget bruger kun egne egenskaber, så et id som "constructor" ikke rammer arvede værdier,
// og poster uden gyldige koordinater springes over.
export function mapPoints(fundPlanter, mine, plantId) {
  const raa = fundPlanter && typeof fundPlanter === 'object' && Object.hasOwn(fundPlanter, plantId)
    ? fundPlanter[plantId]
    : [];
  const inat = (Array.isArray(raa) ? raa : [])
    .filter((p) => Array.isArray(p) && erPunkt(p[0], p[1]))
    .map(([lat, lng, yyyymm]) => ({ lat, lng, yyyymm }));
  const egne = (Array.isArray(mine) ? mine : [])
    .filter((f) => f && f.plante === plantId && erPunkt(f.lat, f.lng));
  return { inat, egne };
}
