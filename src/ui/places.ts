/**
 * places.ts – loads the bundled GeoNames city list (public/places/places.json) on first use and
 * searches it locally. Nothing typed here is ever sent anywhere.
 */
import type { Place } from '../engine/types';

interface PlacesFile {
  zones: string[];
  admins: string[];
  rows: [string, string, number, string, number, number, number, number][];
}

export interface PlaceEntry extends Place {
  alternateNames: string[];
  population: number;
  /** Lower-cased, accent-free names used for matching. */
  keys: string[];
}

let loading: Promise<PlaceEntry[]> | null = null;

export function normalise(s: string): string {
  return s
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function loadPlaces(): Promise<PlaceEntry[]> {
  loading ??= fetch(`${import.meta.env.BASE_URL}places/places.json`)
    .then((r) => {
      if (!r.ok) throw new Error('places');
      return r.json() as Promise<PlacesFile>;
    })
    .then((f) =>
      f.rows.map(([name, alts, admin, cc, lat, lon, zone, pop]) => {
        const alternateNames = alts ? alts.split('|') : [];
        return {
          name,
          admin: f.admins[admin] || undefined,
          country: cc,
          latitude: lat,
          longitude: lon,
          timeZone: f.zones[zone],
          alternateNames,
          population: pop,
          keys: [name, ...alternateNames].map(normalise),
        };
      }),
    )
    .catch((e) => {
      loading = null;
      throw e;
    });
  return loading;
}

/** Best matches for a query: names starting with it first, then names containing it; bigger places first. */
export function searchPlaces(places: PlaceEntry[], query: string, limit = 12): PlaceEntry[] {
  const q = normalise(query);
  if (q.length < 2) return [];
  const starts: PlaceEntry[] = [];
  const contains: PlaceEntry[] = [];
  for (const p of places) {
    if (p.keys.some((k) => k.startsWith(q))) starts.push(p);
    else if (q.length >= 3 && p.keys.some((k) => k.includes(q))) contains.push(p);
    if (starts.length >= limit) break; // rows are sorted by population already
  }
  return [...starts, ...contains].slice(0, limit);
}

export function placeLabel(p: Place): string {
  return [p.name, p.admin, p.country].filter(Boolean).join(', ');
}
