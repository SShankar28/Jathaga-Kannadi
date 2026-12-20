/**
 * build-places.ts – builds the bundled city list from GeoNames (CC-BY 4.0).
 *
 * Run: npm run build:places   (downloads ~10 MB once into scripts/.cache, then writes public/places/places.json)
 *
 * Two outputs:
 *  1. places.json – loaded whole on first use (instant search, also inside names): every place in
 *     `cities15000` (population ≥ 15,000, worldwide) plus every place in `cities1000` in Tamil Nadu,
 *     Puducherry, Kerala, Karnataka, Andhra Pradesh, Sri Lanka, Malaysia and Singapore.
 *  2. x/<shard>.json – the extended world list, split by the first two letters of each name's
 *     spelling-tolerant key (src/ui/placeKey.ts), so the app downloads only the slice it needs: every
 *     place in `cities500` (population ≥ 500, worldwide) and every populated place in the full
 *     GeoNames files for India, Sri Lanka, Malaysia and Singapore (villages and localities included;
 *     abandoned, historical and destroyed places left out). Indian, Sri Lankan and Malaysian places
 *     carry their district too, because many villages share a name. Shared tables in x/meta.json.
 * Fields per place: name, alternate names (Tamil-script names + ASCII spelling), state/region,
 * country code, latitude, longitude, IANA timezone id, population (for ranking search results).
 *
 * The app loads this file only when the place search is first used, and searches it locally:
 * no place name ever leaves the user's device.
 * Source: https://download.geonames.org/export/dump/ (readme.txt describes the columns).
 */
import { mkdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync, unzipSync, strFromU8 } from 'fflate';
import { looseKey, shardOf } from '../src/ui/placeKey';

const here = dirname(fileURLToPath(import.meta.url));
const CACHE = join(here, '.cache');
const OUT = join(here, '..', 'public', 'places', 'places.json');
const XDIR = join(here, '..', 'public', 'places', 'x');
const FULL_COUNTRIES = ['IN', 'LK', 'MY', 'SG'];
const DISTRICT_COUNTRIES = new Set(['IN', 'LK', 'MY']);
const SKIP_FEATURES = new Set(['PPLQ', 'PPLH', 'PPLW']);
const BASE = 'https://download.geonames.org/export/dump/';

const REGION_COUNTRIES = new Set(['LK', 'MY', 'SG']);
const REGION_ADMIN1 =
  /^(Tamil Nadu|Puducherry|Pondicherry|Union Territory of Puducherry|Kerala|Karnataka|Andhra Pradesh)$/i;
const TAMIL_SCRIPT = /[\u0B80-\u0BFF]/;

async function cached(file: string): Promise<Uint8Array> {
  const path = join(CACHE, file);
  try {
    await stat(path);
    return new Uint8Array(await readFile(path));
  } catch {
    console.log(`Downloading ${BASE}${file} …`);
    const res = await fetch(BASE + file);
    if (!res.ok) throw new Error(`Download failed: ${file} (${res.status})`);
    const bytes = new Uint8Array(await res.arrayBuffer());
    await mkdir(CACHE, { recursive: true });
    await writeFile(path, bytes);
    return bytes;
  }
}

async function zippedText(file: string): Promise<string> {
  const files = unzipSync(await cached(file));
  const txt = Object.keys(files).find((n) => n.endsWith('.txt') && !/readme/i.test(n));
  if (!txt) throw new Error(`No .txt inside ${file}`);
  return strFromU8(files[txt]);
}

interface Row {
  id: string;
  name: string;
  alts: string;
  admin: string;
  cc: string;
  lat: number;
  lon: number;
  tz: string;
  pop: number;
}

function parseCities(
  text: string,
  admin1: Map<string, string>,
  admin2?: Map<string, string>,
  populatedOnly = false,
): Row[] {
  const rows: Row[] = [];
  for (const line of text.split('\n')) {
    if (!line) continue;
    const c = line.split('\t');
    const [id, name, ascii, alternates, lat, lon] = c;
    const cc = c[8];
    const tz = c[17];
    if (!tz) continue;
    if (populatedOnly && c[6] !== 'P') continue;
    if (SKIP_FEATURES.has(c[7])) continue;
    const state = admin1.get(`${cc}.${c[10]}`) ?? '';
    const district =
      admin2 && DISTRICT_COUNTRIES.has(cc) ? (admin2.get(`${cc}.${c[10]}.${c[11]}`) ?? '') : '';
    const admin = district && district !== name && district !== state ? `${district}, ${state}` : state;
    const altSet = new Set<string>();
    if (ascii && ascii !== name) altSet.add(ascii);
    for (const a of (alternates ?? '').split(',')) if (TAMIL_SCRIPT.test(a)) altSet.add(a.trim());
    rows.push({
      id,
      name,
      alts: [...altSet].join('|'),
      admin,
      cc,
      lat: Number(lat),
      lon: Number(lon),
      tz,
      pop: Number(c[14]) || 0,
    });
  }
  return rows;
}

async function main() {
  const admin1 = new Map<string, string>();
  for (const line of strFromU8(await cached('admin1CodesASCII.txt')).split('\n')) {
    const [code, name] = line.split('\t');
    if (code) admin1.set(code, name);
  }

  const big = parseCities(await zippedText('cities15000.zip'), admin1);
  const small = parseCities(await zippedText('cities1000.zip'), admin1).filter(
    (r) => REGION_COUNTRIES.has(r.cc) || (r.cc === 'IN' && REGION_ADMIN1.test(r.admin)),
  );

  const byId = new Map<string, Row>();
  for (const r of [...big, ...small]) byId.set(r.id, r);
  const rows = [...byId.values()].sort((a, b) => b.pop - a.pop);

  const zones = [...new Set(rows.map((r) => r.tz))].sort();
  const admins = [...new Set(rows.map((r) => r.admin))].sort();
  const zoneIdx = new Map(zones.map((z, i) => [z, i]));
  const adminIdx = new Map(admins.map((a, i) => [a, i]));

  const out = {
    v: 1,
    attribution:
      'Place data © GeoNames (https://www.geonames.org), licensed CC-BY 4.0. Modified: filtered and compacted.',
    fields: [
      'name',
      'alternateNames',
      'adminIndex',
      'countryCode',
      'latitude',
      'longitude',
      'zoneIndex',
      'population',
    ],
    zones,
    admins,
    rows: rows.map((r) => [
      r.name,
      r.alts,
      adminIdx.get(r.admin)!,
      r.cc,
      Math.round(r.lat * 1e4) / 1e4,
      Math.round(r.lon * 1e4) / 1e4,
      zoneIdx.get(r.tz)!,
      r.pop,
    ]),
  };
  const json = JSON.stringify(out);
  await mkdir(dirname(OUT), { recursive: true });
  await writeFile(OUT, json);
  const gz = gzipSync(new TextEncoder().encode(json), { level: 9 }).length;
  const tamil = rows.filter((r) => TAMIL_SCRIPT.test(r.alts)).length;
  console.log(
    `Wrote ${rows.length} places (${tamil} with Tamil names), ${(json.length / 1e6).toFixed(2)} MB raw, ${(gz / 1e6).toFixed(2)} MB gzipped → ${OUT}`,
  );
  if (gz > 1.5e6)
    console.warn('Warning: over the 1.5 MB gzipped target – consider splitting by first letter.');

  // ----- Extended list, sharded ---------------------------------------------------------------
  const admin2 = new Map<string, string>();
  for (const line of strFromU8(await cached('admin2Codes.txt')).split('\n')) {
    const [code, name] = line.split('\t');
    if (code) admin2.set(code, name);
  }
  const ext = new Map<string, Row>();
  for (const r of parseCities(await zippedText('cities500.zip'), admin1, admin2)) ext.set(r.id, r);
  for (const cc of FULL_COUNTRIES)
    for (const r of parseCities(await zippedText(`${cc}.zip`), admin1, admin2, true)) ext.set(r.id, r);
  for (const id of byId.keys()) ext.delete(id); // already in places.json
  const extRows = [...ext.values()].sort((a, b) => b.pop - a.pop || a.name.localeCompare(b.name));
  const xZones = [...new Set(extRows.map((r) => r.tz))].sort();
  const xAdmins = [...new Set(extRows.map((r) => r.admin))].sort();
  const xZoneIdx = new Map(xZones.map((z, i) => [z, i]));
  const xAdminIdx = new Map(xAdmins.map((a, i) => [a, i]));
  const shards = new Map<string, unknown[][]>();
  for (const r of extRows) {
    const names = [r.name, ...(r.alts ? r.alts.split('|') : [])];
    const ids = new Set(names.map((n) => shardOf(looseKey(n))).filter((x): x is string => x !== null));
    const row = [
      r.name,
      r.alts,
      xAdminIdx.get(r.admin)!,
      r.cc,
      Math.round(r.lat * 1e3) / 1e3,
      Math.round(r.lon * 1e3) / 1e3,
      xZoneIdx.get(r.tz)!,
      r.pop,
    ];
    for (const id of ids) {
      if (!shards.has(id)) shards.set(id, []);
      shards.get(id)!.push(row);
    }
  }
  await rm(XDIR, { recursive: true, force: true });
  await mkdir(XDIR, { recursive: true });
  await writeFile(
    join(XDIR, 'meta.json'),
    JSON.stringify({
      v: 1,
      attribution: out.attribution,
      fields: out.fields,
      zones: xZones,
      admins: xAdmins,
      shards: [...shards.keys()].sort(),
    }),
  );
  let total = 0;
  let largest = 0;
  for (const [id, rows] of shards) {
    const text = JSON.stringify(rows);
    total += text.length;
    largest = Math.max(largest, gzipSync(new TextEncoder().encode(text), { level: 6 }).length);
    await writeFile(join(XDIR, `${id}.json`), text);
  }
  console.log(
    `Extended list: ${extRows.length} places in ${shards.size} shards, ${(total / 1e6).toFixed(1)} MB raw, largest shard ${(largest / 1e6).toFixed(2)} MB gzipped → ${XDIR}`,
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
