/**
 * ashtottari.ts – Ashtottari dasa (108-year cycle), build spec §5.6, Phase 4.
 *
 * Method (BPHS ch. 47; pending review, DECISIONS D2):
 *  - Eight lords in order with years: Sun 6, Moon 15, Mars 8, Mercury 17, Saturn 10, Jupiter 19,
 *    Rahu 12, Venus 21 (no Ketu).
 *  - Nakshatras counted from Ardra are given to the lords in turn, 4-3-4-3-3-3-4-3: Sun Ardra–Ayilyam,
 *    Moon Makam–Uthiram, Mars Hastham–Visakam, Mercury Anusham–Moolam, Saturn Pooradam–Thiruvonam
 *    (Abhijit lies inside this span), Jupiter Avittam–Poorattathi, Rahu Uthirattathi–Bharani,
 *    Venus Karthigai–Mirugasirisham. Each lord's stars form one continuous stretch of the zodiac.
 *  - Balance at birth = unelapsed share of the Moon's position within its lord's whole stretch × years.
 *  - Antardasas start with the mahadasa lord, each MD years × AD years / 108.
 * Applicability (shown, not decided): Rahu in a kendra or trikona from the lagna lord but not in the
 * lagna; or a Krishna-paksha day birth / Shukla-paksha night birth. Both are quoted from BPHS.
 */
import { NAKSHATRA_SPAN, nakshatraOf } from '../nakshatra';
import { countFrom } from '../math';
import type { Chart, GrahaId } from '../types';
import { rotate, splitPeriod, type NamedPeriod } from './periods';

export const ASHTOTTARI: { lord: GrahaId; years: number; stars: number }[] = [
  { lord: 'Sun', years: 6, stars: 4 },
  { lord: 'Moon', years: 15, stars: 3 },
  { lord: 'Mars', years: 8, stars: 4 },
  { lord: 'Mercury', years: 17, stars: 3 },
  { lord: 'Saturn', years: 10, stars: 3 },
  { lord: 'Jupiter', years: 19, stars: 3 },
  { lord: 'Rahu', years: 12, stars: 4 },
  { lord: 'Venus', years: 21, stars: 3 },
];
const ARDRA = 5;

/** The Ashtottari lord of a nakshatra and where that nakshatra sits in the lord's stretch. */
export function ashtottariLordOf(nakshatraIndex: number): { index: number; position: number } {
  let offset = (nakshatraIndex - ARDRA + 27) % 27;
  for (let i = 0; i < ASHTOTTARI.length; i++) {
    if (offset < ASHTOTTARI[i].stars) return { index: i, position: offset };
    offset -= ASHTOTTARI[i].stars;
  }
  throw new Error('unreachable');
}

export interface AshtottariDasa {
  birthLord: GrahaId;
  balanceYears: number;
  yearDays: number;
  mahadasas: NamedPeriod[];
}

export function computeAshtottari(
  moonLongitude: number,
  birthJdUt: number,
  yearDays: number,
): AshtottariDasa {
  const nak = nakshatraOf(moonLongitude);
  const { index, position } = ashtottariLordOf(nak.index);
  const first = ASHTOTTARI[index];
  const elapsedShare = ((position + nak.fraction) * NAKSHATRA_SPAN) / (first.stars * NAKSHATRA_SPAN);
  const order = rotate(ASHTOTTARI, index);
  let cursor = birthJdUt - elapsedShare * first.years * yearDays;
  const end = birthJdUt + 120 * yearDays;
  const mahadasas: NamedPeriod[] = [];
  for (let i = 0; cursor < end; i++) {
    const l = order[i % 8];
    const stop = cursor + l.years * yearDays;
    const subs = rotate(ASHTOTTARI, ASHTOTTARI.indexOf(l)).map((s) => ({ key: s.lord, weight: s.years }));
    mahadasas.push({
      key: l.lord,
      startJdUt: cursor,
      endJdUt: stop,
      children: splitPeriod(cursor, stop, subs),
    });
    cursor = stop;
  }
  return { birthLord: first.lord, balanceYears: (1 - elapsedShare) * first.years, yearDays, mahadasas };
}

export interface AshtottariApplicability {
  /** Rahu in a kendra or trikona from the lagna lord, and not in the lagna. */
  rahuFromLagnaLord: boolean;
  rahuHouseFromLagnaLord: number;
  rahuInLagna: boolean;
  /** Krishna paksha and born by day, or Shukla paksha and born at night. */
  pakshaDayNight: boolean;
  paksham: 'valarpirai' | 'theipirai';
  dayBirth: boolean | null;
}

export function ashtottariApplies(chart: Chart): AshtottariApplicability {
  const rasi = (id: GrahaId) => chart.planets.find((p) => p.id === id)!.rasi;
  const lagnaLord = chart.lagna.rasiLord;
  const h = countFrom(rasi(lagnaLord), rasi('Rahu'));
  const rahuInLagna = rasi('Rahu') === chart.lagna.rasi;
  const p = chart.panchangam;
  const dayBirth =
    p.sunriseJdUt === null || p.sunsetJdUt === null
      ? null
      : chart.time.jdUt >= p.sunriseJdUt && chart.time.jdUt < p.sunsetJdUt;
  const krishna = p.thithi.paksham === 'theipirai';
  return {
    rahuFromLagnaLord: [1, 4, 5, 7, 9, 10].includes(h) && !rahuInLagna,
    rahuHouseFromLagnaLord: h,
    rahuInLagna,
    pakshaDayNight: dayBirth !== null && (krishna ? dayBirth : !dayBirth),
    paksham: p.thithi.paksham,
    dayBirth,
  };
}
