/**
 * vimshottari.ts – Vimshottari dasa: mahadasa → bhukti → antharam.
 *
 * Inputs: Moon's sidereal longitude at birth, birth Julian Day (UT), dasa year length in days.
 * Output: VimshottariDasa (types.ts), covering at least birth + 120 years.
 *
 * Method (BPHS ch. 46):
 *  - Lords in order with years: Ketu 7, Venus 20, Sun 6, Moon 10, Mars 7, Rahu 18, Jupiter 16,
 *    Saturn 19, Mercury 17 (total 120).
 *  - The first mahadasa belongs to the lord of the Moon's nakshatra.
 *  - Balance at birth = (unelapsed fraction of that nakshatra) × the lord's years.
 *    So the first mahadasa "started" before birth, at birth − elapsed fraction × years.
 *  - Bhukti of lord B inside mahadasa of lord M: M years × B years / 120, starting with M itself.
 *  - Antharam: the same proportion applied inside each bhukti, starting with the bhukti lord.
 * Year length: 365.2425 days by default (setting; owner's methodology document, see DECISIONS.md).
 */
import { VIMSHOTTARI_ORDER, VIMSHOTTARI_YEARS, nakshatraOf } from '../nakshatra';
import type { DasaPeriod, GrahaId, VimshottariDasa } from '../types';

const TOTAL_YEARS = 120;

/** Lords in Vimshottari order, starting from `first`. */
export function lordsFrom(first: GrahaId): GrahaId[] {
  const i = VIMSHOTTARI_ORDER.indexOf(first);
  return [...VIMSHOTTARI_ORDER.slice(i), ...VIMSHOTTARI_ORDER.slice(0, i)];
}

/** Split a period of `parentLord` into its 9 sub-periods (bhuktis or antharams). */
export function subPeriods(parentLord: GrahaId, startJdUt: number, endJdUt: number): DasaPeriod[] {
  const length = endJdUt - startJdUt;
  let cursor = startJdUt;
  return lordsFrom(parentLord).map((lord) => {
    const span = (length * VIMSHOTTARI_YEARS[lord]) / TOTAL_YEARS;
    const period: DasaPeriod = { lord, startJdUt: cursor, endJdUt: cursor + span };
    cursor += span;
    return period;
  });
}

/** Balance of the first mahadasa at birth, in years. */
export function vimshottariBalance(moonLongitude: number): {
  lord: GrahaId;
  balanceYears: number;
  elapsedYears: number;
} {
  const nak = nakshatraOf(moonLongitude);
  const lord = VIMSHOTTARI_ORDER[nak.index % 9];
  const years = VIMSHOTTARI_YEARS[lord];
  const fraction = nak.fraction;
  return { lord, balanceYears: (1 - fraction) * years, elapsedYears: fraction * years };
}

export function computeVimshottari(
  moonLongitude: number,
  birthJdUt: number,
  yearDays: number,
): VimshottariDasa {
  const { lord, balanceYears, elapsedYears } = vimshottariBalance(moonLongitude);
  const endOfCoverage = birthJdUt + TOTAL_YEARS * yearDays;
  let cursor = birthJdUt - elapsedYears * yearDays;
  const mahadasas: DasaPeriod[] = [];
  const order = lordsFrom(lord);
  for (let i = 0; cursor < endOfCoverage; i++) {
    const mLord = order[i % 9];
    const end = cursor + VIMSHOTTARI_YEARS[mLord] * yearDays;
    const bhuktis = subPeriods(mLord, cursor, end).map((b) => ({
      ...b,
      children: subPeriods(b.lord, b.startJdUt, b.endJdUt),
    }));
    mahadasas.push({ lord: mLord, startJdUt: cursor, endJdUt: end, children: bhuktis });
    cursor = end;
  }
  return { birthLord: lord, balanceYears, yearDays, mahadasas };
}

/** The mahadasa, bhukti and antharam running at `jdUt` (e.g. today, from an injected clock). */
export function runningPeriods(dasa: VimshottariDasa, jdUt: number): DasaPeriod[] {
  const path: DasaPeriod[] = [];
  let level: DasaPeriod[] | undefined = dasa.mahadasas;
  while (level) {
    const found: DasaPeriod | undefined = level.find((p) => jdUt >= p.startJdUt && jdUt < p.endJdUt);
    if (!found) break;
    path.push(found);
    level = found.children;
  }
  return path;
}
