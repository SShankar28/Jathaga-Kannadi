/**
 * divisional.ts – divisional (varga) charts. Phase 1: D1 (Rasi) and D9 (Navamsa).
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
