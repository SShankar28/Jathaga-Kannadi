/**
 * panchangam.ts – the birth panchangam, Thirukanitha (astronomical) method.
 *
 * Inputs: Ephemeris, the birth TimeResolution, place, settings.
 * Output: Panchangam (types.ts) – vaaram, thithi, nakshatram, yogam, karanam with end times,
 * Tamil month/date/year, ayanam, ruthu, sunrise/sunset, nazhigai, Rahu kalam, Yamagandam, Kuligai.
 *
 * Definitions (sidereal longitudes; the ayanamsa cancels out in Moon − Sun):
 *  - Thithi    = floor(norm360(Moon − Sun) / 12°)            → 0–29 (0–14 Valarpirai, 15–29 Theipirai)
 *  - Nakshatram = floor(Moon / 13°20′)                        → 0–26
 *  - Yogam     = floor(norm360(Sun + Moon) / 13°20′)          → 0–26
 *  - Karanam   = half-thithi (6°) → 60 per lunar month; half 1 Kimstughna, 2–57 the 7 movable karanams
 *               in a cycle, 58 Shakuni, 59 Chatushpada, 60 Naga.
 *  - Vaaram: the Hindu day runs from local sunrise to the next sunrise.
 *  - Tamil month = the Sun's sidereal rasi (Mesham → Chithirai). Day 1 rule is a setting (default:
 *    sankramanam before local sunset → that civil day is day 1). Pending astrologer confirmation.
 * Vakya panchangam (Phase 4) will implement the same `Panchangam` shape with a different method.
 */
import tables from '../data/panchangamTables.json';
import tamilYears from '../data/tamilYears.json';
import type { Ephemeris } from './ephemeris';
import { computeLagna } from './lagna';
import { norm180, norm360, rasiOf } from './math';
import { NAKSHATRA_SPAN, nakshatraLord, nakshatraOf } from './nakshatra';
import { addDays, daysBetween, jdOfLocalMidnight, localDateTimeOf, weekdayOf } from './time';
import type { ElementWithEnd, Panchangam, Place, Settings, TimeResolution } from './types';

type CivilDate = { year: number; month: number; day: number };

// ---------------------------------------------------------------------------
// Pure index functions (unit-tested directly)
// ---------------------------------------------------------------------------

export function thithiIndex(moon: number, sun: number): number {
  return Math.min(29, Math.floor(norm360(moon - sun) / 12));
}

export function yogamIndex(moon: number, sun: number): number {
  return Math.min(26, Math.floor((norm360(sun + moon) * 27) / 360));
}

/** Half-thithi number 0–59. */
export function halfThithiIndex(moon: number, sun: number): number {
  return Math.min(59, Math.floor(norm360(moon - sun) / 6));
}

/** Karanam index (glossary karanam.N, see panchangamTables.json) for a half-thithi 0–59. */
export function karanamFromHalfThithi(half: number): number {
  if (half === 0) return 10; // Kimstughna
  if (half <= 56) return (half - 1) % 7; // Bava … Vishti
  return half - 50; // 57 → 7 Shakuni, 58 → 8 Chatushpada, 59 → 9 Naga
}

/** Tamil 60-year cycle index for the Tamil year that contains a civil date in Tamil month `tamilMonth`. */
export function tamilYearIndex(civil: CivilDate, tamilMonth: number): number {
  // Months Margazhi (8) … Panguni (11) that fall in January–April belong to the year that began the previous April.
  const startYear = tamilMonth >= 8 && civil.month <= 4 ? civil.year - 1 : civil.year;
  const n = (startYear - tamilYears.prabhavaGregorianYear) % tamilYears.cycleLength;
  return (n + tamilYears.cycleLength) % tamilYears.cycleLength;
}

// ---------------------------------------------------------------------------
// Gowri panchangam and horai
// ---------------------------------------------------------------------------

/** The 8 Gowri slot names of a weekday (0 = Sunday), by day or by night. */
export function gowriRow(weekday: number, part: 'day' | 'night'): string[] {
  return tables.gowri[part][weekday];
}
export const gowriGood = (name: string) => tables.gowri.good.includes(name);

/** Lord of the n-th horai after sunrise (0 = the first) on a weekday. */
export function horaiLord(weekday: number, n: number): string {
  const { order, weekdayLords } = tables.horai;
  return order[(order.indexOf(weekdayLords[weekday]) + n) % order.length];
}
export const horaiPreferred = (lord: string) => tables.horai.preferred.includes(lord);

/** A daytime moment in a good Gowri slot or a preferred horai. */
export function goodGowriOrHorai(jd: number, sunrise: number, sunset: number, weekday: number): boolean {
  const slot = Math.min(7, Math.floor(((jd - sunrise) / (sunset - sunrise)) * 8));
  const hora = Math.floor((jd - sunrise) * 24);
  return gowriGood(gowriRow(weekday, 'day')[slot]) || horaiPreferred(horaiLord(weekday, hora));
}

// ---------------------------------------------------------------------------
// Root finding: when does a steadily increasing angle reach a target?
// ---------------------------------------------------------------------------

const ONE_SECOND = 1 / 86400;

/**
 * Find the moment `angle(jd)` passes `target`, searching forward or backward from `jdStart`.
 * The angle must be increasing over time (true for Moon, Sun, Moon − Sun, Sun + Moon).
 */
export function findCrossing(
  angle: (jd: number) => number,
  target: number,
  jdStart: number,
  direction: 'forward' | 'backward',
  stepDays: number,
  maxDays: number,
): number | null {
  const signed = (jd: number) => norm180(angle(jd) - target);
  let prev = jdStart;
  let prevD = signed(prev);
  for (let travelled = 0; travelled < maxDays; travelled += stepDays) {
    const cur = direction === 'forward' ? prev + stepDays : prev - stepDays;
    const curD = signed(cur);
    const crossed = direction === 'forward' ? prevD < 0 && curD >= 0 : prevD >= 0 && curD < 0;
    // |jump| < 90 guards against the ±180° wrap-around being mistaken for a crossing.
    if (crossed && Math.abs(curD - prevD) < 90) {
      let lo = direction === 'forward' ? prev : cur; // angle below target
      let hi = direction === 'forward' ? cur : prev; // angle at/above target
      while (hi - lo > ONE_SECOND) {
        const mid = (lo + hi) / 2;
        if (signed(mid) < 0) lo = mid;
        else hi = mid;
      }
      return hi;
    }
    prev = cur;
    prevD = curD;
  }
  return null;
}

// ---------------------------------------------------------------------------
// Sunrise and the Hindu day
// ---------------------------------------------------------------------------

interface HinduDay {
  sunrise: number | null;
  sunset: number | null;
  nextSunrise: number | null;
}

/** The sunrise at or before birth that starts the Hindu day, plus that day's sunset and the next sunrise. */
export function hinduDayOf(eph: Ephemeris, jdBirth: number, place: Place, settings: Settings): HinduDay {
  const rise = (jd: number) =>
    eph.sunRiseSet(jd, 'rise', place.latitude, place.longitude, settings.sunriseMode);
  let sunrise = rise(jdBirth - 1.1);
  if (sunrise === null || sunrise > jdBirth) return { sunrise: null, sunset: null, nextSunrise: null };
  let nextSunrise: number | null = null;
  for (let i = 0; i < 4; i++) {
    const n = rise(sunrise + 1e-4);
    if (n !== null && n <= jdBirth) {
      sunrise = n;
      continue;
    }
    nextSunrise = n;
    break;
  }
  const sunset = eph.sunRiseSet(sunrise, 'set', place.latitude, place.longitude, settings.sunriseMode);
  return { sunrise, sunset, nextSunrise };
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

export function computePanchangam(
  eph: Ephemeris,
  time: TimeResolution,
  place: Place,
  settings: Settings,
): Panchangam {
  const jd = time.jdUt;
  const { ayanamsa, nodeType } = settings;
  const sunAt = (t: number) => eph.body(t, 'Sun', ayanamsa, nodeType).siderealLongitude;
  const moonAt = (t: number) => eph.body(t, 'Moon', ayanamsa, nodeType).siderealLongitude;
  const sun = sunAt(jd);
  const moon = moonAt(jd);
  const notes: string[] = [];

  // --- Thithi, nakshatram, yogam, karanam -------------------------------------------------
  const elongation = (t: number) => norm360(moonAt(t) - sunAt(t));
  const sumAngle = (t: number) => norm360(moonAt(t) + sunAt(t));
  const STEP = 0.25; // days; each of these angles moves less than 4.5° in 6 hours
  const endOf = (f: (t: number) => number, target: number) =>
    findCrossing(f, norm360(target), jd, 'forward', STEP, 3);

  const th = thithiIndex(moon, sun);
  const thithi: Panchangam['thithi'] = {
    index: th,
    endsJdUt: endOf(elongation, (th + 1) * 12),
    elapsed: (norm360(moon - sun) - th * 12) / 12,
    paksham: th < 15 ? 'valarpirai' : 'theipirai',
  };

  const nak = nakshatraOf(moon);
  const nakshatram: Panchangam['nakshatram'] = {
    index: nak.index,
    endsJdUt: endOf(moonAt, (nak.index + 1) * NAKSHATRA_SPAN),
    elapsed: nak.fraction,
    pada: nak.pada,
    lord: nakshatraLord(nak.index),
  };

  const yo = yogamIndex(moon, sun);
  const yogam: ElementWithEnd = {
    index: yo,
    endsJdUt: endOf(sumAngle, (yo + 1) * NAKSHATRA_SPAN),
    elapsed: (norm360(sun + moon) - yo * NAKSHATRA_SPAN) / NAKSHATRA_SPAN,
  };

  const half = halfThithiIndex(moon, sun);
  const karanam: ElementWithEnd = {
    index: karanamFromHalfThithi(half),
    endsJdUt: endOf(elongation, (half + 1) * 6),
    elapsed: (norm360(moon - sun) - half * 6) / 6,
  };

  // --- Sunrise, vaaram, nazhigai -----------------------------------------------------------
  const birthLocal = localDateTimeOf(jd, time);
  const birthDate: CivilDate = { year: birthLocal.year, month: birthLocal.month, day: birthLocal.day };
  const civilWeekday = weekdayOf(birthDate.year, birthDate.month, birthDate.day);
  const day = hinduDayOf(eph, jd, place, settings);

  let hinduDate = birthDate;
  if (day.sunrise !== null) {
    const sr = localDateTimeOf(day.sunrise, time);
    hinduDate = { year: sr.year, month: sr.month, day: sr.day };
  } else {
    notes.push('panchangam.note.noSunrise');
  }
  const vaaram = weekdayOf(hinduDate.year, hinduDate.month, hinduDate.day);
  const beforeSunrise = daysBetween(hinduDate, birthDate) > 0;

  let nazhigai: Panchangam['nazhigai'] = null;
  if (day.sunrise !== null) {
    const n = (jd - day.sunrise) * 60; // 1 day = 60 nazhigai
    nazhigai = { nazhigai: Math.floor(n), vinadi: Math.floor((n - Math.floor(n)) * 60) };
  }

  // --- Rahu kalam, Yamagandam, Kuligai -----------------------------------------------------
  const kalam = (parts: number[]) => {
    if (day.sunrise === null || day.sunset === null || day.sunset <= day.sunrise) return null;
    const part = (day.sunset - day.sunrise) / 8;
    const p = parts[vaaram];
    return { startJdUt: day.sunrise + (p - 1) * part, endJdUt: day.sunrise + p * part };
  };

  // --- Mandhi ------------------------------------------------------------------------------
  let mandhi: number | null = null;
  if (day.sunrise !== null && day.sunset !== null && day.nextSunrise !== null) {
    const byDay = jd < day.sunset;
    const [from, to] = byDay ? [day.sunrise, day.sunset] : [day.sunset, day.nextSunrise];
    const p = byDay ? tables.kuligaiPart[vaaram] : tables.mandhiNightPart[vaaram];
    const start = from + ((p - 1) * (to - from)) / 8;
    mandhi = computeLagna(eph, start, place.latitude, place.longitude, ayanamsa).longitude;
  }

  // --- Tamil month, date, year -------------------------------------------------------------
  const tamil = tamilMonthAndDate(eph, jd, hinduDate, time, place, settings, sunAt);
  const sunRasi = rasiOf(sun);

  return {
    method: settings.panchangamMethod,
    civilWeekday,
    vaaram,
    beforeSunrise,
    sunriseJdUt: day.sunrise,
    sunsetJdUt: day.sunset,
    nextSunriseJdUt: day.nextSunrise,
    thithi,
    nakshatram,
    yogam,
    karanam,
    tamilMonth: tamil.month,
    tamilDate: tamil.date,
    tamilYear: tamilYearIndex(hinduDate, tamil.month),
    ayanam: [9, 10, 11, 0, 1, 2].includes(sunRasi) ? 'uttarayanam' : 'dakshinayanam',
    ruthu: tables.ruthuByTamilMonth[tamil.month],
    nazhigai,
    rahuKalam: kalam(tables.rahuKalamPart),
    yamagandam: kalam(tables.yamagandamPart),
    kuligai: kalam(tables.kuligaiPart),
    mandhi,
    notes,
  };
}

/** Tamil month (0 = Chithirai) and date (1-based) for the Hindu day of birth. */
function tamilMonthAndDate(
  eph: Ephemeris,
  jd: number,
  hinduDate: CivilDate,
  time: TimeResolution,
  place: Place,
  settings: Settings,
  sunAt: (t: number) => number,
): { month: number; date: number } {
  const ingressInto = (sign: number, searchFrom: number) =>
    findCrossing(sunAt, sign * 30, searchFrom, 'backward', 1, 40);

  // Civil date counted as day 1 for a sankramanam (Sun entering a rasi) at `ingress`.
  const dayOne = (ingress: number): CivilDate => {
    const l = localDateTimeOf(ingress, time);
    const ld: CivilDate = { year: l.year, month: l.month, day: l.day };
    if (settings.tamilMonthDayOneRule === 'beforeMidnight') return ld;
    const sunrise = eph.sunRiseSet(
      jdOfLocalMidnight(ld, time),
      'rise',
      place.latitude,
      place.longitude,
      settings.sunriseMode,
    );
    const sunset =
      sunrise === null
        ? null
        : eph.sunRiseSet(sunrise, 'set', place.latitude, place.longitude, settings.sunriseMode);
    if (sunset === null) return ld; // polar regions: fall back to the civil day
    return ingress < sunset ? ld : addDays(ld, 1);
  };

  let sign = rasiOf(sunAt(jd));
  let ingress = ingressInto(sign, jd);
  if (ingress === null) return { month: sign, date: 1 };
  let first = dayOne(ingress);
  if (daysBetween(first, hinduDate) < 0) {
    // The Sun has entered the new rasi, but its day 1 has not started yet: still the previous month.
    sign = (sign + 11) % 12;
    const prevIngress = ingressInto(sign, ingress - 1);
    if (prevIngress === null) return { month: sign, date: 30 };
    ingress = prevIngress;
    first = dayOne(ingress);
  }
  return { month: sign, date: daysBetween(first, hinduDate) + 1 };
}
