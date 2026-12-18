// Ren geografi: afstand, kurs, retning, formattering og nærmeste by.
const R = 6371008.8;
const rad = (d) => (d * Math.PI) / 180;
const deg = (r) => (r * 180) / Math.PI;

export function distanceM(a, b) {
  const p1 = rad(a.lat);
  const p2 = rad(b.lat);
  const dp = p2 - p1;
  const dl = rad(b.lng - a.lng);
  const h = Math.sin(dp / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function bearingDeg(a, b) {
  const p1 = rad(a.lat);
  const p2 = rad(b.lat);
  const dl = rad(b.lng - a.lng);
  const y = Math.sin(dl) * Math.cos(p2);
  const x = Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl);
  const d = deg(Math.atan2(y, x));
  return ((d % 360) + 360) % 360;
}

const RETNINGER = ['N', 'NØ', 'Ø', 'SØ', 'S', 'SV', 'V', 'NV'];

export function compass8(degrees) {
  const d = ((degrees % 360) + 360) % 360;
  return RETNINGER[Math.floor((d + 22.5) / 45) % 8];
}

function km(m) {
  const k = Math.round(m / 100) / 10;
  return k >= 10 ? `${Math.round(k)} km` : `${k.toFixed(1).replace('.', ',')} km`;
}

export function formatDistance(m) {
  if (m < 1000) {
    const r = m < 100 ? Math.round(m / 10) * 10 : Math.round(m / 50) * 50;
    if (r < 1000) return `${r} m`;
    return km(r);
  }
  return km(m);
}

export function nearestTown(pos, towns, maxKm = 25) {
  let best = null;
  for (const t of towns) {
    const d = distanceM(pos, t);
    if (!best || d < best.distanceM) best = { navn: t.navn, distanceM: d };
  }
  return best && best.distanceM <= maxKm * 1000 ? best : null;
}
