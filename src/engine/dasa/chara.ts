/**
 * chara.ts – Jaimini Chara dasa, K.N. Rao's method (build spec §5.6, §14 item 9), Phase 4.
 *
 * Method (K.N. Rao, "Predicting through Jaimini's Chara Dasha"; pending review, DECISIONS D3–D5):
 *  - Dasas are of signs and begin at birth with the lagna sign (no balance).
 *  - Direction: forward through the zodiac if the 9th house from the lagna is in Mesham, Rishabam,
 *    Mithunam, Thulam, Viruchigam or Dhanusu (the savya, "odd-footed" group); otherwise backward.
 *  - Years of a sign: count from the sign to its lord – forward for a savya sign, backward for the
 *    others – and subtract one; a lord in its own sign gives 12. One year more if the lord is
 *    exalted, one less if debilitated (kept within 0–12; a sign with 0 years is passed over).
 *  - Viruchigam (Mars, Ketu) and Kumbham (Saturn, Rahu) have two lords. The one used: if only one
 *    is in the sign, the other; if both are in it, 12 years; otherwise the one with more planets
 *    with it, then the exalted one, then the one further advanced in its sign.
 *  - Second cycle: each sign gets 12 minus its first-cycle years, in the same order.
 *  - Antardasas: 12 equal parts in the same direction, starting from the sign after the dasa sign;
 *    the dasa sign's own antardasa comes last.
 */
import { rasiLord } from '../nakshatra';
import type { Chart, GrahaId, PlanetPosition } from '../types';
import { splitPeriod, type NamedPeriod } from './periods';

const SAVYA = [0, 1, 2, 6, 7, 8];
export const isSavya = (rasi: number) => SAVYA.includes(rasi);

/** Signs counted inclusively from `from` to `to`, forward or backward (same sign = 1). */
function countDir(from: number, to: number, forward: boolean): number {
  return (forward ? (to - from + 12) % 12 : (from - to + 12) % 12) + 1;
}

export interface CharaYears {
  rasi: number;
  lord: GrahaId;
  years: number;
  /** Why the years came out this way: count, and any exaltation / debilitation adjustment. */
  count: number;
  adjust: number;
  bothLordsIn?: boolean;
}

function lordFor(rasi: number, chart: Chart): { lord: GrahaId; bothIn: boolean } {
  const pos = (id: GrahaId) => chart.planets.find((p) => p.id === id)! as PlanetPosition;
  const pair: [GrahaId, GrahaId] | null =
    rasi === 7 ? ['Mars', 'Ketu'] : rasi === 10 ? ['Saturn', 'Rahu'] : null;
  if (!pair) return { lord: rasiLord(rasi), bothIn: false };
  const [a, b] = pair.map(pos);
  const aIn = a.rasi === rasi;
  const bIn = b.rasi === rasi;
  if (aIn && bIn) return { lord: a.id as GrahaId, bothIn: true };
  if (aIn !== bIn) return { lord: (aIn ? b.id : a.id) as GrahaId, bothIn: false };
  const company = (p: PlanetPosition) =>
    chart.planets.filter(
      (q) =>
        q.id !== p.id &&
        q.rasi === p.rasi &&
        ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu'].includes(q.id),
    ).length;
  if (company(a) !== company(b))
    return { lord: (company(a) > company(b) ? a.id : b.id) as GrahaId, bothIn: false };
  const ex = (p: PlanetPosition) => (p.dignity === 'exalted' ? 1 : 0);
  if (ex(a) !== ex(b)) return { lord: (ex(a) > ex(b) ? a.id : b.id) as GrahaId, bothIn: false };
  return { lord: (a.degreeInRasi >= b.degreeInRasi ? a.id : b.id) as GrahaId, bothIn: false };
}

export function charaYears(rasi: number, chart: Chart): CharaYears {
  const { lord, bothIn } = lordFor(rasi, chart);
  if (bothIn) return { rasi, lord, years: 12, count: 1, adjust: 0, bothLordsIn: true };
  const p = chart.planets.find((q) => q.id === lord)!;
  const count = countDir(rasi, p.rasi, isSavya(rasi));
  const base = count === 1 ? 12 : count - 1;
  const adjust = p.dignity === 'exalted' ? 1 : p.dignity === 'debilitated' ? -1 : 0;
  return { rasi, lord, years: Math.max(0, Math.min(12, base + adjust)), count, adjust };
}

export interface CharaDasa {
  forward: boolean;
  /** First-cycle years of every sign in dasa order. */
  years: CharaYears[];
  yearDays: number;
  mahadasas: NamedPeriod[];
}

export function computeChara(chart: Chart, yearDays: number): CharaDasa {
  const lagna = chart.lagna.rasi;
  const forward = isSavya((lagna + 8) % 12);
  const signs = Array.from({ length: 12 }, (_, i) => (forward ? lagna + i : lagna - i + 12) % 12);
  const years = signs.map((r) => charaYears(r, chart));
  const end = chart.time.jdUt + 120 * yearDays;
  const mahadasas: NamedPeriod[] = [];
  let cursor = chart.time.jdUt;
  for (let cycle = 0; cursor < end && cycle < 4; cycle++) {
    for (const y of years) {
      if (cursor >= end) break;
      const n = cycle % 2 === 0 ? y.years : 12 - y.years;
      if (n <= 0) continue;
      const stop = cursor + n * yearDays;
      const subs = Array.from({ length: 12 }, (_, i) => {
        const k = i + 1;
        return { key: String((forward ? y.rasi + k : y.rasi - k + 24) % 12), weight: 1 };
      });
      mahadasas.push({
        key: String(y.rasi),
        startJdUt: cursor,
        endJdUt: stop,
        children: splitPeriod(cursor, stop, subs),
      });
      cursor = stop;
    }
  }
  return { forward, years, yearDays, mahadasas };
}
