// Kompas: kurs fra hændelser, pilvinkel og tilstand. Ren logik uden browser-afhængighed.
export const DEKLINATION_DK = 4; // grader øst
export const KOMPAS_TIMEOUT_MS = 2000;
const MAKS_UNOEJAGTIGHED = 25;

const norm = (d) => ((d % 360) + 360) % 360;

// Kurs i grader fra sand nord, eller null hvis hændelsen ikke har en brugbar kurs.
export function headingFromEvent(e) {
  if (!e) return null;
  if (typeof e.webkitCompassHeading === 'number' && Number.isFinite(e.webkitCompassHeading)) {
    return norm(e.webkitCompassHeading + DEKLINATION_DK);
  }
  if (e.absolute === true && e.alpha != null && Number.isFinite(e.alpha)) {
    return norm(360 - e.alpha + DEKLINATION_DK);
  }
  return null;
}

export function arrowRotation(bearingDeg, headingDeg) {
  return norm(bearingDeg - headingDeg);
}

export function compassMode({ supported, permission, lastEventAgoMs, accuracy }) {
  if (permission === 'prompt') return 'spoerg';
  if (!supported || permission === 'denied') return 'nord-op';
  if (lastEventAgoMs == null || lastEventAgoMs > KOMPAS_TIMEOUT_MS) return 'nord-op';
  if (accuracy != null && (accuracy > MAKS_UNOEJAGTIGHED || accuracy < 0)) return 'nord-op';
  return 'kompas';
}
