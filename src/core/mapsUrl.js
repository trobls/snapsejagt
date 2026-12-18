// Link, der åbner et fund i telefonens egen kortapp med rutevejledning.
// Kun fundets koordinater kommer i linket, aldrig brugerens position.

// iPadOS viser sig som "Macintosh" i Safari, så Mac dækker også nyere iPads.
const APPLE = /iPhone|iPad|iPod|Macintosh/i;

export function mapsUrl({ lat, lng }, userAgent) {
  // String(tal) bruger altid punktum som decimaltegn, uanset sprog.
  const punkt = `${Number(lat)},${Number(lng)}`;
  return APPLE.test(String(userAgent ?? ''))
    ? `https://maps.apple.com/?daddr=${punkt}`
    : `https://www.google.com/maps/dir/?api=1&destination=${punkt}`;
}
