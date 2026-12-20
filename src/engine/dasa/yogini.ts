/**
 * yogini.ts – Yogini dasa (36-year cycle), build spec §5.6, Phase 4.
 *
 * Method (as given in the classical texts and used by JHora; pending review, DECISIONS D1):
 *  - Eight yoginis in order with lords and years: Mangala (Moon) 1, Pingala (Sun) 2, Dhanya (Jupiter) 3,
 *    Bhramari (Mars) 4, Bhadrika (Mercury) 5, Ulka (Saturn) 6, Siddha (Venus) 7, Sankata (Rahu) 8.
 *  - First yogini: (birth nakshatra number + 3) mod 8, counting Aswini as 1; a remainder of 0 is Sankata.
 *  - Balance at birth = unelapsed fraction of the birth nakshatra × that yogini's years.
 *  - Antardasas start with the mahadasa's own yogini, each MD years × AD years / 36.
 * The cycle repeats until 120 years after birth are covered.
 */
import { nakshatraOf } from '../nakshatra';
import type { GrahaId } from '../types';
import { rotate, splitPeriod, type NamedPeriod } from './periods';

export const YOGINIS: { key: string; lord: GrahaId; years: number }[] = [
  { key: 'mangala', lord: 'Moon', years: 1 },
  { key: 'pingala', lord: 'Sun', years: 2 },
  { key: 'dhanya', lord: 'Jupiter', years: 3 },
  { key: 'bhramari', lord: 'Mars', years: 4 },
  { key: 'bhadrika', lord: 'Mercury', years: 5 },
  { key: 'ulka', lord: 'Saturn', years: 6 },
  { key: 'siddha', lord: 'Venus', years: 7 },
  { key: 'sankata', lord: 'Rahu', years: 8 },
];
const CYCLE = 36;

/** Index (0 = Mangala) of the yogini running at birth for a 0-based nakshatra index. */
export function firstYogini(nakshatraIndex: number): number {
  return (nakshatraIndex + 3) % 8;
}

export interface YoginiDasa {
  birthKey: string;
  balanceYears: number;
  yearDays: number;
  mahadasas: NamedPeriod[];
}

export function computeYogini(moonLongitude: number, birthJdUt: number, yearDays: number): YoginiDasa {
  const nak = nakshatraOf(moonLongitude);
  const first = firstYogini(nak.index);
  const order = rotate(YOGINIS, first);
  const firstYears = order[0].years;
  let cursor = birthJdUt - nak.fraction * firstYears * yearDays;
  const end = birthJdUt + 120 * yearDays;
  const mahadasas: NamedPeriod[] = [];
  for (let i = 0; cursor < end; i++) {
    const y = order[i % 8];
    const stop = cursor + y.years * yearDays;
    const subs = rotate(YOGINIS, YOGINIS.indexOf(y)).map((s) => ({ key: s.key, weight: s.years }));
    mahadasas.push({
      key: y.key,
      startJdUt: cursor,
      endJdUt: stop,
      children: splitPeriod(cursor, stop, subs),
    });
    cursor = stop;
  }
  return { birthKey: order[0].key, balanceYears: (1 - nak.fraction) * firstYears, yearDays, mahadasas };
}

export const YOGINI_CYCLE_YEARS = CYCLE;
