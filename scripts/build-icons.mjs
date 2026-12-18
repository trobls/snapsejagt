// Tegner appens ikon (et limegrønt snapseglas med et blad på skovgrøn baggrund) som SVG og
// eksporterer det til PNG med sharp: icons/icon-192.png, icon-512.png, icon-maskable-512.png,
// apple-touch-icon.png (180) og icons/icon.svg (favicon). Kør: npm run icons
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const SKOV = '#2b4034';
const LIME = '#d9f27a';
const MAPPE = new URL('../icons/', import.meta.url);

// Motivet er tegnet i et 512×512-felt med centrum i (256, 256).
const MOTIV = `
  <g transform="translate(282 214) rotate(-58)">
    <path d="M0 0 C40 -50 112 -50 156 0 C112 50 40 50 0 0 Z"
      fill="${LIME}" stroke="${SKOV}" stroke-width="12" stroke-linejoin="round"/>
    <path d="M14 0 Q80 -6 138 0" fill="none" stroke="${SKOV}" stroke-width="7" stroke-linecap="round"/>
  </g>
  <path d="M170 168 H342 L310 330 Q304 356 278 356 H234 Q208 356 202 330 Z" fill="${LIME}" stroke="${SKOV}" stroke-width="10" stroke-linejoin="round"/>
  <path d="M190 196 H322" stroke="${SKOV}" stroke-width="10" stroke-linecap="round" opacity="0.55"/>
  <path d="M206 222 L222 316" stroke="${SKOV}" stroke-width="12" stroke-linecap="round" opacity="0.35"/>
  <rect x="245" y="352" width="22" height="58" fill="${LIME}"/>
  <rect x="190" y="402" width="132" height="24" rx="12" fill="${LIME}"/>`;

// skala < 1 holder motivet inden for den sikre zone (cirkel med 40 % radius) i det maskerbare ikon.
function svg(skala) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <rect width="512" height="512" fill="${SKOV}"/>
  <g transform="translate(256 262) scale(${skala}) translate(-256 -262)">${MOTIV}
  </g>
</svg>
`;
}

const png = (kilde, str, navn) => sharp(Buffer.from(kilde)).resize(str, str).png().toFile(fileURLToPath(new URL(navn, MAPPE)));

await mkdir(MAPPE, { recursive: true });
const almindelig = svg(1);
const maskerbar = svg(0.78);
await writeFile(new URL('icon.svg', MAPPE), almindelig);
await png(almindelig, 192, 'icon-192.png');
await png(almindelig, 512, 'icon-512.png');
await png(maskerbar, 512, 'icon-maskable-512.png');
await png(almindelig, 180, 'apple-touch-icon.png');
console.log('Skrev icons/icon.svg, icon-192.png, icon-512.png, icon-maskable-512.png og apple-touch-icon.png');
