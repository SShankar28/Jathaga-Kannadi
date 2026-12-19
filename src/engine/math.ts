/**
 * math.ts – small angle and number helpers used everywhere in the engine.
 *
 * Inputs/outputs: plain numbers (degrees). No side effects.
 * Rule from the build spec: every angle is normalised with the single norm360() helper.
 */

/** Normalise any angle to the range [0, 360). */
export function norm360(deg: number): number {
  const r = deg % 360;
  return r < 0 ? r + 360 : r === 360 ? 0 : r;
}

/** Normalise an angle difference to the range [-180, 180). */
export function norm180(deg: number): number {
  return norm360(deg + 180) - 180;
}

/** Smallest separation between two longitudes, 0–180°. */
export function angularDistance(a: number, b: number): number {
  return Math.abs(norm180(a - b));
}

/** Degrees → { deg, min, sec } (all non-negative integers; sec rounded down). */
export function toDms(value: number): { deg: number; min: number; sec: number } {
  const totalSec = Math.floor(Math.abs(value) * 3600 + 1e-7);
  return {
    deg: Math.floor(totalSec / 3600),
    min: Math.floor((totalSec % 3600) / 60),
    sec: totalSec % 60,
  };
}

/** Format degrees as 23° 51′ 12″. */
export function formatDms(value: number): string {
  const { deg, min, sec } = toDms(value);
  return `${deg}° ${String(min).padStart(2, '0')}′ ${String(sec).padStart(2, '0')}″`;
}

/** Rasi index 0–11 (0 = Mesham) of a sidereal longitude. */
export function rasiOf(longitude: number): number {
  return Math.floor(norm360(longitude) / 30) % 12;
}

/** Count rasis from `from` to `to`, inclusive, as in Tamil astrology (same rasi = 1). */
export function countFrom(from: number, to: number): number {
  return ((((to - from) % 12) + 12) % 12) + 1;
}

/** The rasi that is the n-th (1-based) from `rasi`. */
export function nthRasiFrom(rasi: number, n: number): number {
  return (((rasi + n - 1) % 12) + 12) % 12;
}
