/**
 * muhurtham.ts – wedding dates and times for one couple (owner's porutham guidebook, Part 8). Each
 * day is scanned from sunrise to sunset: the panchangam (month, thithi, weekday, star, yogam,
 * karanam, Guru and Sukran visible), the fit for both (tharabalam, chandrabalam, their own birth
 * star) and the muhurtha lagnam (a recommended or middling one, not the 8th from either, 7th empty,
 * 8th and lagnam free of malefics, Sukran not in the 6th, Chandran well placed, outside Rahu kalam,
 * Yamagandam, Kuligai). Guru or Sukran well placed and a good Gowri slot or horai are preferred.
 * Settings: muhurtham.json (reviewStatus: pending).
 */
import type { Ephemeris } from '../../engine/ephemeris';
import { computeLagna } from '../../engine/lagna';
import { countFrom, nthRasiFrom, rasiOf } from '../../engine/math';
import { nakshatraOf } from '../../engine/nakshatra';
import {
  computePanchangam,
  goodGowriOrHorai,
  halfThithiIndex,
  karanamFromHalfThithi,
  thithiIndex,
  yogamIndex,
} from '../../engine/panchangam';
import { isCombust } from '../../engine/planets';
import { jdOfLocalMidnight, resolveBirthTime } from '../../engine/time';
import { transitPosition } from '../../engine/transit';
import type { GrahaId, Place, Settings, TimeResolution } from '../../engine/types';
import m from './muhurtham.json';

export interface WeddingPerson {
  star: number;
  rasi: number;
  /** Birth lagnam, when the birth time is known. */
  lagna: number | null;
}

export interface MuhurthamQuery {
  place: Place;
  start: { year: number; month: number; day: number };
  days: number;
  people: WeddingPerson[];
  includeSunday: boolean;
  includeSaturday?: boolean;
}

export interface MuhurthamWindow {
  startJdUt: number;
  endJdUt: number;
  lagna: number;
  /** A lagnam the book recommends most. */
  best: boolean;
  faults: LagnaFault[];
  /** Guru or Sukran in a kendram or trikonam from the muhurtha lagnam. */
  benefic: boolean;
  /** A good Gowri slot or a preferred horai. */
  favourable: boolean;
}

export interface MuhurthamDay {
  date: { year: number; month: number; day: number };
  time: TimeResolution;
  weekday: number;
  thithi: number;
  star: number;
  windows: MuhurthamWindow[];
  /** True when the day is kept although tharabalam does not suit one of the two. */
  taraWeak: boolean;
  /** A day of the waning half: acceptable, listed after the waxing ones. */
  theipirai: boolean;
}

const STEP = () => m.stepMinutes / 1440;

export function taraGoodFor(birthStar: number, dayStar: number): boolean {
  const count = ((((dayStar - birthStar) % 27) + 27) % 27) + 1;
  return !m.taraBad.includes(count % 9);
}

function weekdayAllowed(weekday: number, q: { includeSunday: boolean; includeSaturday?: boolean }): boolean {
  return (
    m.weekdays.includes(weekday) ||
    (q.includeSunday && weekday === m.sunday) ||
    (!!q.includeSaturday && weekday === m.saturday)
  );
}

/** Month, weekday, thithi, star with padam, yogam and karanam at one moment. */
export function panchangamFits(p: {
  sunRasi: number;
  weekday: number;
  thithi: number;
  star: number;
  pada: number;
  yogam: number;
  karanam: number;
  includeSunday: boolean;
  includeSaturday?: boolean;
}): boolean {
  return (
    !m.avoidMonths.includes(p.sunRasi) &&
    weekdayAllowed(p.weekday, p) &&
    (m.thithi.includes(p.thithi) || m.theipiraiThithi.includes(p.thithi - 15)) &&
    m.stars.includes(p.star) &&
    (m.avoidPada as Record<string, number>)[String(p.star)] !== p.pada &&
    !m.avoidYogam.includes(p.yogam) &&
    m.karanam.includes(p.karanam)
  );
}

/** Chandrabalam and the birth star, for both. */
export function moonSuits(people: WeddingPerson[], star: number, moonRasi: number): boolean {
  return people.every((x) => x.star !== star && !m.avoidMoonFromJanma.includes(countFrom(x.rasi, moonRasi)));
}

export type LagnaFault = 'seventh' | 'eighth' | 'lagnaMalefic' | 'venusSixth' | 'moon';

/** A lagnam the book recommends, or calls middling. */
export const lagnaUsable = (lagna: number) =>
  m.lagnam.best.includes(lagna) || m.lagnam.middling.includes(lagna);

export function beneficPlaced(lagna: number, rasi: Record<GrahaId, number>): boolean {
  return (m.lagnam.benefics as GrahaId[]).some((id) =>
    m.lagnam.beneficHouses.includes(countFrom(lagna, rasi[id])),
  );
}

/** A lagnam that is the 8th from either person's janma rasi or lagnam is never used. */
export function lagnaBarred(lagna: number, people: WeddingPerson[]): boolean {
  const eighth = (from: number) => nthRasiFrom(from, m.lagnam.notFromJanma);
  return people.some((p) => lagna === eighth(p.rasi) || (p.lagna !== null && lagna === eighth(p.lagna)));
}

/** Which of the lagnam conditions are not met, from the lagnam and every graha at that moment. */
export function lagnamFaults(lagna: number, rasi: Record<GrahaId, number>): LagnaFault[] {
  const l = m.lagnam;
  const malefics = l.eighthMustBeFreeOf as GrahaId[];
  const out: LagnaFault[] = [];
  if ((Object.keys(rasi) as GrahaId[]).some((id) => countFrom(lagna, rasi[id]) === 7)) out.push('seventh');
  if (malefics.some((id) => countFrom(lagna, rasi[id]) === 8)) out.push('eighth');
  // A malefic in the lagnam, or malefics on both sides of it.
  const inHouse = (h: number) => malefics.some((id) => countFrom(lagna, rasi[id]) === h);
  if (inHouse(1) || (inHouse(2) && inHouse(12))) out.push('lagnaMalefic');
  if (countFrom(lagna, rasi.Venus) === l.venusNotIn) out.push('venusSixth');
  if (
    l.avoidMoonHouses.includes(countFrom(lagna, rasi.Moon)) ||
    malefics.some((id) => rasi[id] === rasi.Moon)
  )
    out.push('moon');
  return out;
}

const GRAHAS: GrahaId[] = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu'];

function scanDay(
  eph: Ephemeris,
  q: MuhurthamQuery,
  date: { year: number; month: number; day: number },
  settings: Settings,
): MuhurthamDay | null {
  const { latitude, longitude } = q.place;
  const time = resolveBirthTime({ gender: 'male', local: { ...date, hour: 12, minute: 0 }, place: q.place });
  const weekday = new Date(Date.UTC(date.year, date.month - 1, date.day)).getUTCDay();
  const midnight = jdOfLocalMidnight(date, time);
  const sunrise = eph.sunRiseSet(midnight, 'rise', latitude, longitude, settings.sunriseMode);
  if (sunrise === null) return null;
  const sunset = eph.sunRiseSet(sunrise, 'set', latitude, longitude, settings.sunriseMode);
  if (sunset === null) return null;
  const noonSun = transitPosition(eph, time.jdUt, 'Sun', settings);
  // Cheap checks that hold for the whole day.
  if (m.avoidMonths.includes(noonSun.rasi)) return null;
  if (!weekdayAllowed(weekday, q)) return null;
  const combust = (id: 'Jupiter' | 'Venus') => {
    const now = transitPosition(eph, time.jdUt, id, settings);
    return isCombust(id, now.longitude, noonSun.longitude, now.retrograde);
  };
  if (combust('Jupiter') || combust('Venus')) return null;

  const panchangam = computePanchangam(eph, time, q.place, settings);
  const blocked = [panchangam.rahuKalam, panchangam.yamagandam, panchangam.kuligai];
  const at = (jd: number, id: GrahaId) => transitPosition(eph, jd, id, settings);

  const windows: MuhurthamWindow[] = [];
  let first: { thithi: number; star: number } | null = null;
  let taraWeak = false;
  for (let jd = sunrise; jd < sunset; jd += STEP()) {
    if (blocked.some((w) => w && jd >= w.startJdUt && jd < w.endJdUt)) continue;
    const moon = at(jd, 'Moon').longitude;
    const sun = at(jd, 'Sun').longitude;
    const nak = nakshatraOf(moon);
    const thithi = thithiIndex(moon, sun) + 1;
    const fits = panchangamFits({
      sunRasi: rasiOf(sun),
      weekday,
      thithi,
      star: nak.index,
      pada: nak.pada,
      yogam: yogamIndex(moon, sun),
      karanam: karanamFromHalfThithi(halfThithiIndex(moon, sun)),
      includeSunday: q.includeSunday,
      includeSaturday: q.includeSaturday,
    });
    if (!fits || !moonSuits(q.people, nak.index, rasiOf(moon))) continue;
    const lagna = computeLagna(eph, jd, latitude, longitude, settings.ayanamsa).rasi;
    if (!lagnaUsable(lagna) || lagnaBarred(lagna, q.people)) continue;
    const rasi = Object.fromEntries(GRAHAS.map((id) => [id, at(jd, id).rasi])) as Record<GrahaId, number>;
    const faults = lagnamFaults(lagna, rasi);
    if (faults.length > m.faultsAllowed) continue;
    first ??= { thithi, star: nak.index };
    taraWeak ||= q.people.some((p) => !taraGoodFor(p.star, nak.index));
    const benefic = beneficPlaced(lagna, rasi);
    const favourable = goodGowriOrHorai(jd, sunrise, sunset, weekday);
    const last = windows.at(-1);
    const same =
      last &&
      last.lagna === lagna &&
      last.faults.join() === faults.join() &&
      last.benefic === benefic &&
      last.favourable === favourable;
    if (same && jd - last.endJdUt < STEP() / 2) last.endJdUt = jd + STEP();
    else
      windows.push({
        startJdUt: jd,
        endJdUt: jd + STEP(),
        lagna,
        best: m.lagnam.best.includes(lagna),
        faults,
        benefic,
        favourable,
      });
  }
  if (!first) return null;
  // Show only the cleanest times of the day; then, where the day has them, those with Guru or Sukran
  // well placed and a favourable Gowri slot or horai.
  const fewest = Math.min(...windows.map((w) => w.faults.length));
  let shown = windows.filter((w) => w.faults.length === fewest);
  for (const prefer of ['benefic', 'favourable'] as const)
    if (shown.some((w) => w[prefer])) shown = shown.filter((w) => w[prefer]);
  return { date, time, weekday, ...first, windows: shown, taraWeak, theipirai: first.thithi > 15 };
}

/**
 * Every day of the range with a usable time. Days that suit both by tharabalam come first (the book
 * puts the 8th-Moon rule above it, so the others stay listed, marked), and Valarpirai before
 * Theipirai.
 */
export function weddingDays(eph: Ephemeris, q: MuhurthamQuery, settings: Settings): MuhurthamDay[] {
  const found: MuhurthamDay[] = [];
  for (let i = 0; i < q.days; i++) {
    const x = new Date(Date.UTC(q.start.year, q.start.month - 1, q.start.day + i));
    const day = scanDay(
      eph,
      q,
      { year: x.getUTCFullYear(), month: x.getUTCMonth() + 1, day: x.getUTCDate() },
      settings,
    );
    if (day) found.push(day);
  }
  const rank = (d: MuhurthamDay) => Number(d.taraWeak) * 2 + Number(d.theipirai);
  return found.sort((a, b) => rank(a) - rank(b));
}
