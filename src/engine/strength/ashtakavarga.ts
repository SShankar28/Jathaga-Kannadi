/**
 * ashtakavarga.ts – Bhinnashtakavarga (BAV) for the 7 planets and the Sarvashtakavarga (SAV)
 * (build spec §5.7). From each contributor (7 planets + lagna), the benefic places listed in
 * src/data/ashtakavarga.json (counted from the contributor, itself = 1) each get one bindu.
 * Rasi-based (uses the Parashari chart). No reductions (Trikona / Ekadhipatya shodhana) are applied.
 * Source: BPHS, Ashtakavarga chapter.
 */
import data from '../../data/ashtakavarga.json';
import { countFrom } from '../math';
import type { GrahaId } from '../types';

export type AvPlanet = Exclude<GrahaId, 'Rahu' | 'Ketu'>;
export const AV_PLANETS: AvPlanet[] = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn'];
type Contributor = AvPlanet | 'Lagna';
const PLACES = data.places as Record<AvPlanet, Record<Contributor, number[]>>;

export interface Ashtakavarga {
  /** bav[planet][rasi] = bindus (0–8) in that rasi (0 = Mesham). */
  bav: Record<AvPlanet, number[]>;
  /** sav[rasi] = total bindus of all seven BAVs. */
  sav: number[];
}

/** `rasis` gives the rasi (0–11) of each planet and of the lagna. */
export function computeAshtakavarga(rasis: Record<Contributor, number>): Ashtakavarga {
  const bav = {} as Record<AvPlanet, number[]>;
  for (const planet of AV_PLANETS) {
    const row = Array<number>(12).fill(0);
    for (const [contributor, places] of Object.entries(PLACES[planet]) as [Contributor, number[]][])
      for (let rasi = 0; rasi < 12; rasi++)
        if (places.includes(countFrom(rasis[contributor], rasi))) row[rasi]++;
    bav[planet] = row;
  }
  const sav = Array.from({ length: 12 }, (_, r) => AV_PLANETS.reduce((s, p) => s + bav[p][r], 0));
  return { bav, sav };
}
