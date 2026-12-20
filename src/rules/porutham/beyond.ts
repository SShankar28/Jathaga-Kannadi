/**
 * beyond.ts – matching beyond the star porutham (owner's methodology document, "Beyond the star
 * match" and part 22): chart overlays (one person's planets in the other's houses), timing fit (do
 * the two Ezharai Sani periods overlap?), style fit (Moon elements) and what each partner may like
 * (from the Venus and Moon elements). Sevvai dosha samyam is in PoruthamReport's SevvaiNote.
 *
 * Simplification (pending astrologer review): part 22 also reads each person's lagna and 7th house;
 * this version uses the Venus and Moon elements only.
 */
import type { Ephemeris } from '../../engine/ephemeris';
import { angularDistance } from '../../engine/math';
import type { Chart, PlanetId } from '../../engine/types';
import { saturnPeriods } from '../gochara/gochara';

export type Element = 'fire' | 'earth' | 'air' | 'water';
const ELEMENTS: Element[] = ['fire', 'earth', 'air', 'water'];

/** Mesham fire, Rishabam earth, Mithunam air, Kadagam water, and so on round the zodiac. */
export const elementOf = (rasi: number): Element => ELEMENTS[rasi % 4];

export type Overlay = 'naturalFit' | 'homeComfort' | 'intense' | 'chemistry';

const pos = (c: Chart, id: PlanetId) => c.planets.find((p) => p.id === id)!;
/** The house a planet of one chart falls in, counted from the other chart's lagna (whole signs). */
const houseIn = (rasi: number, other: Chart) => ((rasi - other.lagna.rasi + 12) % 12) + 1;
const lagnaKnown = (c: Chart) => c.input.timeSource !== 'unknown';

/** The overlay themes found in either direction, in a fixed order. */
export function overlays(a: Chart, b: Chart): Overlay[] {
  const found = new Set<Overlay>();
  for (const [x, y] of [
    [a, b],
    [b, a],
  ] as const) {
    if (lagnaKnown(y)) {
      if (
        (['Sun', 'Moon', 'Venus', 'Jupiter'] as PlanetId[]).some((id) =>
          [1, 7].includes(houseIn(pos(x, id).rasi, y)),
        )
      )
        found.add('naturalFit');
      const moonHouse = houseIn(pos(x, 'Moon').rasi, y);
      if (moonHouse === 4) found.add('homeComfort');
      if (moonHouse === 8) found.add('intense');
    }
    const mars = pos(x, 'Mars').longitude;
    if (
      angularDistance(mars, pos(y, 'Mars').longitude) < 5 ||
      angularDistance(mars, pos(y, 'Venus').longitude) < 5
    )
      found.add('chemistry');
  }
  return (['naturalFit', 'homeComfort', 'intense', 'chemistry'] as Overlay[]).filter((o) => found.has(o));
}

/** Style fit from the two Moon elements: the same element, or a sorted pair key such as "fire-air". */
export function styleFit(a: Chart, b: Chart): { same: Element } | { pair: string } {
  const [x, y] = [elementOf(pos(a, 'Moon').rasi), elementOf(pos(b, 'Moon').rasi)];
  if (x === y) return { same: x };
  const [p, q] = [x, y].sort((m, n) => ELEMENTS.indexOf(m) - ELEMENTS.indexOf(n));
  return { pair: `${p}-${q}` };
}

/** Stretches from `nowJd` on when both people are in Ezharai Sani at the same time. */
export function saturnOverlap(a: Chart, b: Chart, eph: Ephemeris, nowJd: number): [number, number][] {
  const ez = (c: Chart) => saturnPeriods(c, eph).filter((p) => p.kind === 'ezharai' && p.endJdUt > nowJd);
  const out: [number, number][] = [];
  for (const p of ez(a))
    for (const q of ez(b)) {
      const start = Math.max(p.startJdUt, q.startJdUt, nowJd);
      const end = Math.min(p.endJdUt, q.endJdUt);
      if (end > start) out.push([start, end]);
    }
  return out.sort((m, n) => m[0] - n[0]);
}

/** What a person may like in love (Venus element) and need emotionally (Moon element). */
export function partnerLikes(c: Chart): { venus: Element; moon: Element } {
  return { venus: elementOf(pos(c, 'Venus').rasi), moon: elementOf(pos(c, 'Moon').rasi) };
}
