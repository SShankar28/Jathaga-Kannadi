/**
 * divisional.ts – divisional (varga) charts: D1 (Rasi) and D9 (Navamsa) from Phase 1, and the other
 * Shodasavarga charts from Phase 4 (vargaRasi below, standard Parashari formulas, BPHS ch. 6).
 *
 * Navamsa rule (BPHS ch. 6): each rasi is split into 9 parts of 3°20′. Counting starts
 *  - from the rasi itself for movable (chara) rasis,
 *  - from the 9th rasi from it for fixed (sthira) rasis,
 *  - from the 5th rasi from it for dual (ubhaya) rasis.
 * Equivalent shortcut: navamsa rasi = floor(longitude / 3°20′) mod 12. Both forms are implemented and
 * a unit test checks they agree for every navamsa.
 * (The build prompt words the movable case as "from Mesham"; that is only true for Mesham itself –
 * the rule above is the standard one and matches the shortcut. See DECISIONS.md.)
 */
import { norm360, nthRasiFrom, rasiOf } from './math';
import { rasiModality } from './nakshatra';
import type { ChartSquares, LagnaPosition, PlanetPosition } from './types';

export const NAVAMSA_SPAN = 30 / 9; // 3°20′

/** Navamsa rasi (0–11) of a sidereal longitude, using the traditional counting rule. */
export function navamsaRasi(longitude: number): number {
  const lon = norm360(longitude);
  const rasi = rasiOf(lon);
  const part = Math.min(8, Math.floor(((lon - rasi * 30) * 9) / 30)); // 0–8 (multiply, not divide by 3.333…)
  const modality = rasiModality(rasi);
  const startRasi =
    modality === 'movable' ? rasi : modality === 'fixed' ? nthRasiFrom(rasi, 9) : nthRasiFrom(rasi, 5);
  return (startRasi + part) % 12;
}

/** The same result using the continuous shortcut formula. */
export function navamsaRasiShortcut(longitude: number): number {
  return Math.floor((norm360(longitude) * 108) / 360) % 12;
}

// ---------------------------------------------------------------------------
// Phase 4: the other divisional charts (BPHS ch. 6, Parashari; pending review – DECISIONS W1–W3)
// ---------------------------------------------------------------------------

export const VARGAS = [1, 2, 3, 4, 7, 9, 10, 12, 16, 20, 24, 27, 30, 40, 45, 60] as const;
export type Varga = (typeof VARGAS)[number];

const isOdd = (rasi: number) => rasi % 2 === 0; // Mesham (0) is the 1st, an odd sign
const MESHAM = 0;
const KADAGAM = 3;
const SIMMAM = 4;
const THULAM = 6;
const DHANUSU = 8;

/** Starting sign by modality: [movable, fixed, dual]. */
function byModality(rasi: number, starts: [number, number, number]): number {
  const m = rasiModality(rasi);
  return m === 'movable' ? starts[0] : m === 'fixed' ? starts[1] : starts[2];
}

/**
 * Rasi (0–11) of a sidereal longitude in the given divisional chart.
 *  D2 Hora: odd sign 0–15° Simmam, 15–30° Kadagam; even sign the reverse.
 *  D3 Drekkana: the sign, the 5th, the 9th.            D4 Chaturthamsa: the sign, 4th, 7th, 10th.
 *  D7 Saptamsa: odd from the sign, even from the 7th.  D9 Navamsa: see navamsaRasi.
 *  D10 Dasamsa: odd from the sign, even from the 9th.  D12 Dwadasamsa: from the sign.
 *  D16 Shodasamsa: movable from Mesham, fixed from Simmam, dual from Dhanusu.
 *  D20 Vimsamsa: movable from Mesham, fixed from Dhanusu, dual from Simmam.
 *  D24 Chaturvimsamsa: odd from Simmam, even from Kadagam.
 *  D27 Bhamsa: fire signs from Mesham, earth from Kadagam, air from Thulam, water from Magaram
 *      (the same as counting 27 parts per sign continuously round the zodiac).
 *  D30 Trimsamsa (unequal): odd 0–5 Mesham (Mars), 5–10 Kumbam (Saturn), 10–18 Dhanusu (Jupiter),
 *      18–25 Mithunam (Mercury), 25–30 Thulam (Venus); even 0–5 Rishabam (Venus), 5–12 Kanni (Mercury),
 *      12–20 Meenam (Jupiter), 20–25 Magaram (Saturn), 25–30 Viruchigam (Mars).
 *  D40 Khavedamsa: odd from Mesham, even from Thulam.
 *  D45 Akshavedamsa: movable from Mesham, fixed from Simmam, dual from Dhanusu.
 *  D60 Shashtiamsa: from the sign itself.
 */
export function vargaRasi(division: Varga, longitude: number): number {
  const lon = norm360(longitude);
  const rasi = rasiOf(lon);
  const deg = lon - rasi * 30;
  const part = Math.min(division - 1, Math.floor((deg * division) / 30));
  const from = (start: number) => (start + part) % 12;
  switch (division) {
    case 1:
      return rasi;
    case 2:
      return deg < 15 === isOdd(rasi) ? SIMMAM : KADAGAM;
    case 3:
      return (rasi + part * 4) % 12;
    case 4:
      return (rasi + part * 3) % 12;
    case 7:
      return from(isOdd(rasi) ? rasi : rasi + 6);
    case 9:
      return navamsaRasi(lon);
    case 10:
      return from(isOdd(rasi) ? rasi : rasi + 8);
    case 12:
      return from(rasi);
    case 16:
      return from(byModality(rasi, [MESHAM, SIMMAM, DHANUSU]));
    case 20:
      return from(byModality(rasi, [MESHAM, DHANUSU, SIMMAM]));
    case 24:
      return from(isOdd(rasi) ? SIMMAM : KADAGAM);
    case 27:
      return from([MESHAM, KADAGAM, THULAM, 9][rasi % 4]);
    case 30:
      return trimsamsa(rasi, deg);
    case 40:
      return from(isOdd(rasi) ? MESHAM : THULAM);
    case 45:
      return from(byModality(rasi, [MESHAM, SIMMAM, DHANUSU]));
    case 60:
      return from(rasi);
  }
}

function trimsamsa(rasi: number, deg: number): number {
  const odd: [number, number][] = [
    [5, 0],
    [10, 10],
    [18, 8],
    [25, 2],
    [30, 6],
  ];
  const even: [number, number][] = [
    [5, 1],
    [12, 5],
    [20, 11],
    [25, 9],
    [30, 7],
  ];
  return (isOdd(rasi) ? odd : even).find(([end]) => deg < end)![1];
}

/** Squares of a divisional chart (lagna and planets placed by vargaRasi). */
export function vargaChartSquares(
  division: Varga,
  lagna: LagnaPosition,
  planets: PlanetPosition[],
): ChartSquares {
  const occupants = Array.from({ length: 12 }, () => [] as PlanetPosition['id'][]);
  for (const p of planets) occupants[vargaRasi(division, p.longitude)].push(p.id);
  return { lagnaRasi: vargaRasi(division, lagna.longitude), occupants };
}
