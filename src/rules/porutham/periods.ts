/**
 * periods.ts – what is running for one person around the wedding (owner's porutham guidebook, Part 6,
 * step 8): is the dasa or bhukti linked with marriage, is Guru helping, is Sani pressing, and is a
 * major dasa about to end. Information only: none of it changes the answer.
 */
import type { Ephemeris } from '../../engine/ephemeris';
import { countFrom, nthRasiFrom } from '../../engine/math';
import { transitPosition } from '../../engine/transit';
import type { Chart, DasaPeriod, GrahaId } from '../../engine/types';
import { ChartView } from '../chartView';
import { housesRuled } from '../judge/lordship';

const MARRIAGE_HOUSES = [2, 7, 11];
const SOON_DAYS = 183;

export interface Periods {
  /** Null without a birth time, when neither Venus nor Guru runs. */
  dasaSupports: boolean | null;
  guruSupports: boolean;
  sani: 'ashtama' | 'ezharai' | null;
  dasaEndsSoon: boolean;
}

export function periodsAt(chart: Chart, eph: Ephemeris, jd: number): Periods {
  const known = chart.input.timeSource !== 'unknown';
  const v = new ChartView(chart);
  const running = (list: DasaPeriod[] | undefined) => list?.find((d) => d.startJdUt <= jd && jd < d.endJdUt);
  const dasa = running(chart.vimshottari.mahadasas);
  const bhukti = running(dasa?.children);
  const linked = (lord: GrahaId) =>
    lord === 'Venus' ||
    lord === 'Jupiter' ||
    (known &&
      (MARRIAGE_HOUSES.includes(v.house(lord)) ||
        housesRuled(chart.lagna.rasi, lord).some((h) => MARRIAGE_HOUSES.includes(h))));
  const lords = [dasa?.lord, bhukti?.lord].filter((l): l is GrahaId => !!l);
  const supports = lords.some(linked);

  const moon = chart.planets.find((p) => p.id === 'Moon')!.rasi;
  const guru = transitPosition(eph, jd, 'Jupiter', chart.settings).rasi;
  const targets = [moon, ...(known ? [chart.lagna.rasi, nthRasiFrom(chart.lagna.rasi, 7)] : [])];
  // Guru sits in a rasi and aspects the 5th, 7th and 9th from it.
  const guruSupports = targets.some((t) => [1, 5, 7, 9].includes(countFrom(guru, t)));
  const saniHouse = countFrom(moon, transitPosition(eph, jd, 'Saturn', chart.settings).rasi);
  return {
    dasaSupports: supports ? true : known ? false : null,
    guruSupports,
    sani: saniHouse === 8 ? 'ashtama' : [12, 1, 2].includes(saniHouse) ? 'ezharai' : null,
    dasaEndsSoon: !!dasa && dasa.endJdUt - jd < SOON_DAYS,
  };
}
