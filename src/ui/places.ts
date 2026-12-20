/**
 * places.ts – place search over the bundled GeoNames lists, entirely on the device.
 *
 *  - places.json (~36,000 bigger places) is loaded whole on first use and searched instantly, by the
 *    start of a name or (from 3 letters) anywhere inside it.
 *  - x/<shard>.json (~780,000 more places: every place of 500+ people worldwide, and every village and
 *    locality GeoNames lists in India, Sri Lanka, Malaysia and Singapore) is split by the first two
 *    letters of each name's spelling-tolerant key; only the slice for what the user typed is fetched.
 *    These are static files of this site: the request names a slice ("ka"), never the text typed.
 * Matching uses looseKey (placeKey.ts), so Karaikudi finds Karaikkudi and Tiruvarur finds Thiruvarur.
 */
import type { Place } from '../engine/types';
import { looseKey, normalise, shardOf } from './placeKey';

export { normalise };

type Row = [string, string, number, string, number, number, number, number];

interface PlacesFile {
  zones: string[];
  admins: string[];
  rows: Row[];
}

interface ShardMeta {
  zones: string[];
  admins: string[];
  shards: string[];
}

export interface PlaceEntry extends Place {
  alternateNames: string[];
  population: number;
  /** Lower-cased, accent-free names, for "contains" matching. */
  keys: string[];
  /** Spelling-tolerant keys, for "starts with" matching. */
  loose: string[];
}

const base = `${import.meta.env.BASE_URL}places/`;

function toEntry(r: Row, zones: string[], admins: string[]): PlaceEntry {
  const [name, alts, admin, cc, lat, lon, zone, pop] = r;
  const alternateNames = alts ? alts.split('|') : [];
  const names = [name, ...alternateNames];
  return {
    name,
    admin: admins[admin] || undefined,
    country: cc,
    latitude: lat,
    longitude: lon,
    timeZone: zones[zone],
    alternateNames,
    population: pop,
    keys: names.map(normalise),
    loose: names.map(looseKey),
  };
}

async function getJson<T>(path: string): Promise<T> {
  const r = await fetch(base + path);
  if (!r.ok) throw new Error('places');
  return (await r.json()) as T;
}

let loading: Promise<PlaceEntry[]> | null = null;

export function loadPlaces(): Promise<PlaceEntry[]> {
  loading ??= getJson<PlacesFile>('places.json')
    .then((f) => f.rows.map((r) => toEntry(r, f.zones, f.admins)))
    .catch((e) => {
      loading = null;
      throw e;
    });
  return loading;
}

let meta: Promise<ShardMeta> | null = null;
const shards = new Map<string, Promise<PlaceEntry[]>>();

/** The extended-list slice for a query (null when the query is too short or no slice exists). */
export async function loadShard(query: string): Promise<PlaceEntry[] | null> {
  const id = shardOf(looseKey(query));
  if (!id) return null;
  meta ??= getJson<ShardMeta>('x/meta.json').catch((e) => {
    meta = null;
    throw e;
  });
  const m = await meta;
  if (!m.shards.includes(id)) return [];
  if (!shards.has(id))
    shards.set(
      id,
      getJson<Row[]>(`x/${id}.json`)
        .then((rows) => rows.map((r) => toEntry(r, m.zones, m.admins)))
        .catch((e) => {
          shards.delete(id);
          throw e;
        }),
    );
  return shards.get(id)!;
}

/**
 * Best matches: names starting with the query (spelling-tolerant) first, then – from 3 letters –
 * names containing it; bigger places first (rows are sorted by population). `more` is the extended
 * slice, searched by start of name only and listed after the main list's matches.
 */
export function searchPlaces(
  places: PlaceEntry[],
  query: string,
  limit = 12,
  more: PlaceEntry[] = [],
): PlaceEntry[] {
  const q = normalise(query);
  const lq = looseKey(query);
  if (q.length < 2 || lq.length < 2) return [];
  const starts: PlaceEntry[] = [];
  const contains: PlaceEntry[] = [];
  for (const p of places) {
    if (p.loose.some((k) => k.startsWith(lq))) starts.push(p);
    else if (q.length >= 3 && p.keys.some((k) => k.includes(q))) contains.push(p);
    if (starts.length >= limit * 4) break;
  }
  const extra: PlaceEntry[] = [];
  if (lq.length >= 3)
    for (const p of more) {
      if (p.loose.some((k) => k.startsWith(lq))) extra.push(p);
      if (extra.length >= limit * 4) break;
    }
  // A name that matches exactly (e.g. a village) comes before longer names that only start the same way.
  const all = [...starts, ...extra, ...contains];
  const exact = all.filter((p) => p.loose.includes(lq));
  // GeoNames sometimes lists one place twice (or in both lists): keep the first of any two with the
  // same name within about 5 km.
  const out: PlaceEntry[] = [];
  for (const p of new Set([...exact, ...all])) {
    const dup = out.some(
      (o) =>
        o.loose[0] === p.loose[0] &&
        Math.abs(o.latitude - p.latitude) < 0.05 &&
        Math.abs(o.longitude - p.longitude) < 0.05,
    );
    if (!dup) out.push(p);
    if (out.length >= limit) break;
  }
  return out;
}

export function placeLabel(p: Place): string {
  return [p.name, p.admin, p.country].filter(Boolean).join(', ');
}
