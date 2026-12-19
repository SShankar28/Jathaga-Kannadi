/**
 * lagna.ts – the ascendant (lagnam) and whole-sign houses.
 *
 * Inputs: Ephemeris, Julian Day (UT), birth latitude/longitude, ayanamsa.
 * Output: the sidereal lagna as a ZodiacPoint, and the Rasi/Navamsa chart squares.
 * Rasi chart houses are whole-sign: the rasi holding the lagna is house 1 (Tamil tradition).
 * Sripati bhava cusps and Placidus (KP) cusps are Phase 3.
 */
import type { Ephemeris } from './ephemeris';
import { zodiacPoint } from './planets';
import type { AyanamsaMode, ChartSquares, LagnaPosition, PlanetPosition } from './types';

export function computeLagna(
  eph: Ephemeris,
  jdUt: number,
  latitude: number,
  longitude: number,
  ayanamsa: AyanamsaMode,
): LagnaPosition {
  return zodiacPoint(eph.ascendant(jdUt, latitude, longitude, ayanamsa));
}

/** Place planets into the 12 rasis of the Rasi chart (D1). */
export function rasiChartSquares(lagna: LagnaPosition, planets: PlanetPosition[]): ChartSquares {
  const occupants = Array.from({ length: 12 }, () => [] as PlanetPosition['id'][]);
  for (const p of planets) occupants[p.rasi].push(p.id);
  return { lagnaRasi: lagna.rasi, occupants };
}

/** Place planets into the 12 rasis of the Navamsa chart (D9). */
export function navamsaChartSquares(lagna: LagnaPosition, planets: PlanetPosition[]): ChartSquares {
  const occupants = Array.from({ length: 12 }, () => [] as PlanetPosition['id'][]);
  for (const p of planets) occupants[p.navamsaRasi].push(p.id);
  return { lagnaRasi: lagna.navamsaRasi, occupants };
}
