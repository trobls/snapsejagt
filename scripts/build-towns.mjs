// GeoNames DK.zip -> data/towns.json (byer med mindst 1000 indbyggere, CC BY 4.0).
// Bynavnet er det danske navn fra GeoNames' alternatenames ('da'), fx "København" i stedet for "Copenhagen".
import { writeFile, mkdtemp, readFile, rm } from 'node:fs/promises';
import { inflateRawSync } from 'node:zlib';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const ZIP_URL = 'https://download.geonames.org/export/dump/DK.zip';
const ALT_ZIP_URL = 'https://download.geonames.org/export/dump/alternatenames/DK.zip';
const USER_AGENT = 'snapsejagt-data-script/1.0';
const ROD = new URL('../', import.meta.url);

// alternatenames: id, geonameid, sprog, navn, foretrukket, kort, dagligtale, historisk, fra, til.
// Vælger det foretrukne danske navn, ellers det første danske navn, der ikke er historisk,
// kort/dagligt eller navnet på en kommune eller et sogn.
export function parseDanskeNavne(tsv) {
  const foretrukne = new Map();
  const øvrige = new Map();
  for (const linje of tsv.split(/\r?\n/)) {
    const k = linje.split('\t');
    if (k.length < 8 || k[2] !== 'da') continue;
    const [, gid, , navn, pref, kort, koll, hist] = k;
    const n = navn.trim();
    if (!n || hist === '1' || koll === '1' || kort === '1' || / (Kommune|Sogn)$/.test(n)) continue;
    if (pref === '1') { if (!foretrukne.has(gid)) foretrukne.set(gid, n); }
    else if (!øvrige.has(gid)) øvrige.set(gid, n);
  }
  return new Map([...øvrige, ...foretrukne]);
}

export function parseGeonamesDK(tsv, danskeNavne = new Map()) {
  const rund4 = (x) => Math.round(x * 10000) / 10000;
  const byer = [];
  for (const linje of tsv.split(/\r?\n/)) {
    const k = linje.split('\t');
    if (k.length < 15 || k[6] !== 'P') continue;
    const pop = Number(k[14]);
    const lat = Number(k[4]);
    const lng = Number(k[5]);
    if (!(pop >= 1000) || !Number.isFinite(lat) || !Number.isFinite(lng)) continue;
    byer.push({ navn: danskeNavne.get(k[0]) ?? k[1], lat: rund4(lat), lng: rund4(lng) });
  }
  return byer.sort((a, b) => a.navn.localeCompare(b.navn, 'da'));
}

// Minimal zip-læser: finder en post i central directory og udpakker den med inflateRaw.
export function readZipEntry(buf, filnavn) {
  let eocd = -1;
  for (let i = buf.length - 22; i >= 0; i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error('Ugyldig zip: ingen end-of-central-directory');
  const antal = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  for (let n = 0; n < antal; n++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error('Ugyldig zip: central directory');
    const metode = buf.readUInt16LE(p + 10);
    const csize = buf.readUInt32LE(p + 20);
    const nameLen = buf.readUInt16LE(p + 28);
    const extraLen = buf.readUInt16LE(p + 30);
    const commentLen = buf.readUInt16LE(p + 32);
    const lokal = buf.readUInt32LE(p + 42);
    const navn = buf.toString('utf8', p + 46, p + 46 + nameLen);
    if (navn === filnavn) {
      const dataStart = lokal + 30 + buf.readUInt16LE(lokal + 26) + buf.readUInt16LE(lokal + 28);
      const data = buf.subarray(dataStart, dataStart + csize);
      if (metode === 0) return data;
      if (metode === 8) return inflateRawSync(data);
      throw new Error(`Ukendt komprimeringsmetode ${metode}`);
    }
    p += 46 + nameLen + extraLen + commentLen;
  }
  throw new Error(`${filnavn} ikke fundet i zip`);
}

// Henter en zip og returnerer DK.txt som tekst (begge GeoNames-zipper har en post med det navn).
async function hentDkTxt(url, tmp) {
  const res = await fetch(url, { headers: { 'User-Agent': USER_AGENT } });
  if (!res.ok) throw new Error(`Download fejlede: HTTP ${res.status} (${url})`);
  const zip = Buffer.from(await res.arrayBuffer());
  try {
    return readZipEntry(zip, 'DK.txt').toString('utf8');
  } catch (e) {
    console.warn(`Node-udpakning fejlede (${e.message}); prøver tar -xf`);
    const mappe = await mkdtemp(join(tmp, 'zip-'));
    const zipFil = join(mappe, 'DK.zip');
    await writeFile(zipFil, zip);
    execFileSync('tar', ['-xf', zipFil, '-C', mappe, 'DK.txt']);
    return readFile(join(mappe, 'DK.txt'), 'utf8');
  }
}

async function main() {
  const tmp = await mkdtemp(join(tmpdir(), 'snapsejagt-dk-'));
  try {
    const tekst = await hentDkTxt(ZIP_URL, tmp);
    const danskeNavne = parseDanskeNavne(await hentDkTxt(ALT_ZIP_URL, tmp));
    const byer = parseGeonamesDK(tekst, danskeNavne);
    await writeFile(new URL('data/towns.json', ROD), JSON.stringify(byer) + '\n');
    console.log(`Skrev data/towns.json med ${byer.length} byer`);
  } finally {
    await rm(tmp, { recursive: true, force: true });
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
