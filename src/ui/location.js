// Placering fra telefonen. Positionen bliver på telefonen og sendes aldrig nogen steder hen.

const VALG = { enableHighAccuracy: true, maximumAge: 30000, timeout: 15000 };

// Kalder onUpdate med { status: 'venter' }, { status: 'ok', pos } eller { status: 'naegtet' | 'fejl', code }.
// Returnerer en funktion, der stopper overvågningen.
export function startLocation(onUpdate, geo = globalThis.navigator?.geolocation) {
  if (!geo?.watchPosition) {
    onUpdate({ status: 'fejl', code: null });
    return () => {};
  }
  onUpdate({ status: 'venter' });
  const id = geo.watchPosition(
    (p) => onUpdate({ status: 'ok', pos: { lat: p.coords.latitude, lng: p.coords.longitude } }),
    (e) => onUpdate({ status: e?.code === 1 ? 'naegtet' : 'fejl', code: e?.code ?? null }),
    VALG,
  );
  return () => geo.clearWatch?.(id);
}
