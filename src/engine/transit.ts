/**
 * transit.ts – where the planets are on a given day (gochara) and when they change sign.
 *
 * Inputs: Julian Day (UT), settings (ayanamsa, node type). Outputs: sidereal longitude, rasi and
 * retrograde flag for the nine grahas; exact sign-change moments found by stepping through time and
 * bisecting each change to about a minute. Retrograde re-entries come out as separate changes.
 * Pure functions over the Ephemeris interface – no clock; the caller passes "today".
 */
import type { Ephemeris } from './ephemeris';
import { norm360, rasiOf } from './math';
import type { GrahaId, Settings } from './types';

export interface TransitPosition {
  id: GrahaId;
  longitude: number;
  rasi: number;
  retrograde: boolean;
}

export interface SignChange {
  id: GrahaId;
  /** Moment of the change, JD (UT). */
  jdUt: number;
  from: number;
  to: number;
  /** True when the planet moves against its usual direction (a retrograde return). */
  backwards: boolean;
}

type Opts = Pick<Settings, 'ayanamsa' | 'nodeType'>;

export const TRANSIT_GRAHAS: GrahaId[] = [
  'Sun',
  'Moon',
  'Mars',
  'Mercury',
  'Jupiter',
  'Venus',
  'Saturn',
  'Rahu',
  'Ketu',
];

/** Sidereal longitude and speed of a graha (Ketu = Rahu + 180°). */
function lonSpeed(eph: Ephemeris, jd: number, id: GrahaId, s: Opts): { lon: number; speed: number } {
  const p = eph.body(jd, id === 'Ketu' ? 'Rahu' : id, s.ayanamsa, s.nodeType);
  return { lon: id === 'Ketu' ? norm360(p.siderealLongitude + 180) : p.siderealLongitude, speed: p.speed };
}

export function transitPosition(eph: Ephemeris, jd: number, id: GrahaId, s: Opts): TransitPosition {
  const { lon, speed } = lonSpeed(eph, jd, id, s);
  return { id, longitude: lon, rasi: rasiOf(lon), retrograde: speed < 0 };
}

export function transitPositions(eph: Ephemeris, jd: number, s: Opts): TransitPosition[] {
  return TRANSIT_GRAHAS.map((id) => transitPosition(eph, jd, id, s));
}

/** Step size safely below the shortest stay in a sign (retrograde loops included). */
const STEP_DAYS: Record<GrahaId, number> = {
  Sun: 2,
  Moon: 0.25,
  Mars: 2,
  Mercury: 1,
  Venus: 1,
  Jupiter: 4,
  Saturn: 5,
  Rahu: 5,
  Ketu: 5,
};

/** Every sign change of `id` between two moments, in time order. */
export function signChanges(
  eph: Ephemeris,
  id: GrahaId,
  startJd: number,
  endJd: number,
  s: Opts,
): SignChange[] {
  const rasiAt = (jd: number) => rasiOf(lonSpeed(eph, jd, id, s).lon);
  const out: SignChange[] = [];
  const step = STEP_DAYS[id];
  let a = startJd;
  let ra = rasiAt(a);
  while (a < endJd) {
    const b = Math.min(a + step, endJd);
    const rb = rasiAt(b);
    if (rb !== ra) {
      // Bisect to about a minute.
      let lo = a;
      let hi = b;
      while (hi - lo > 1 / 1440) {
        const mid = (lo + hi) / 2;
        if (rasiAt(mid) === ra) lo = mid;
        else hi = mid;
      }
      const to = rasiAt(hi);
      // Rahu and Ketu normally move backwards through the signs.
      const normal = id === 'Rahu' || id === 'Ketu' ? 11 : 1;
      out.push({ id, jdUt: hi, from: ra, to, backwards: (to - ra + 12) % 12 !== normal });
      ra = to;
      a = hi;
      continue;
    }
    a = b;
  }
  return out;
}
