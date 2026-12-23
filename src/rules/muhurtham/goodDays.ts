/**
 * goodDays.ts – the good-day filter of the owner's guidebook (Part 1): test every day of a date
 * range at the planned local time and place, keep the days that pass all checks – no Rikthai,
 * Ashtami, Navami or Amavasai thithi; no bad yogam; no Bhadrai or fixed karanam; no chandrashtamam
 * and a good tharabalam for everyone; a preferred weekday (optional); the time outside Rahu kalam and
 * Yamagandam – then put first the days with the most supports: Amirtha siddhi yogam, a star facing the
 * right way for the event, a good Gowri slot and a preferred horai. Tables in goodDays.json.
 *
 * People are given by birth star (0–26) and Moon rasi (0–11) only: nothing else is needed.
 */
import type { Ephemeris } from '../../engine/ephemeris';
import { computePanchangam, gowriGood, gowriRow, horaiLord, horaiPreferred } from '../../engine/panchangam';
import { resolveBirthTime } from '../../engine/time';
import { transitPosition } from '../../engine/transit';
import type { Place, Settings, TimeResolution } from '../../engine/types';
import t from './goodDays.json';

export interface Person {
  star: number;
  rasi: number;
}

export interface GoodDaysQuery {
  place: Place;
  /** First day, local civil date. */
  start: { year: number; month: number; day: number };
  days: number;
  hour: number;
  minute: number;
  people: Person[];
  /** Keep only Monday, Wednesday, Thursday and Friday. */
  preferredWeekdaysOnly: boolean;
  avoidYamagandam: boolean;
  /** Event id; some events prefer stars of one direction (nokku). */
  event?: string;
}

export type Fail =
  | 'thithi'
  | 'yogam'
  | 'karanam'
  | 'chandrashtamam'
  | 'tara'
  | 'weekday'
  | 'rahuKalam'
  | 'yamagandam'
  | 'time';
export type Support = 'amirtha' | 'nokku' | 'gowri' | 'horai';
export type Nokku = 'mel' | 'keezh' | 'sama';

export interface DayCheck {
  date: { year: number; month: number; day: number };
  time: TimeResolution | null;
  weekday: number;
  /** 1–30. */
  thithi: number;
  star: number;
  moonRasi: number;
  /** Tara (1–9) of the day for each person, in order. */
  taras: number[];
  supports: Support[];
  /** Gowri slot and horai lord at the planned time; null in polar regions. */
  gowri: string | null;
  horai: string | null;
  rahuKalam: { startJdUt: number; endJdUt: number } | null;
  fails: Fail[];
}

/** Tara balam: 1 Janma … 9 Parama Mitra, from the person's birth star to the day's star. */
export function taraOf(birthStar: number, dayStar: number): { count: number; tara: number } {
  const count = ((((dayStar - birthStar) % 27) + 27) % 27) + 1;
  return { count, tara: count % 9 === 0 ? 9 : count % 9 };
}

export const taraFails = (birthStar: number, dayStar: number) =>
  t.taraBad.includes(taraOf(birthStar, dayStar).tara);

export const nokkuOf = (star: number): Nokku =>
  (['mel', 'keezh', 'sama'] as const).find((n) => t.nokku[n].includes(star))!;
export const soolamOf = (weekday: number) => t.soolam[weekday];

export const isChandrashtamam = (person: Person, moonRasi: number) => moonRasi === (person.rasi + 7) % 12;

export const thithiAllowed = (thithi: number) => !t.thithiAvoid.includes(thithi);

const within = (jd: number, w: { startJdUt: number; endJdUt: number } | null) =>
  !!w && jd >= w.startJdUt && jd < w.endJdUt;

/** Civil date `n` days after a date (proleptic Gregorian, via UTC). */
export function addDays(d: { year: number; month: number; day: number }, n: number) {
  const x = new Date(Date.UTC(d.year, d.month - 1, d.day + n));
  return { year: x.getUTCFullYear(), month: x.getUTCMonth() + 1, day: x.getUTCDate() };
}

/**
 * The Gowri slot and horai lord at a moment. After sunset the night row applies; before sunrise the
 * moment belongs to the previous weekday.
 */
export function gowriAndHorai(
  jd: number,
  p: {
    sunriseJdUt: number | null;
    sunsetJdUt: number | null;
    nextSunriseJdUt: number | null;
    vaaram: number;
  },
): { gowri: string; horai: string } | null {
  const { sunriseJdUt: rise, sunsetJdUt: set, nextSunriseJdUt: next, vaaram } = p;
  if (rise === null || set === null || next === null || jd < rise) return null;
  const day = jd < set;
  const [from, to] = day ? [rise, set] : [set, next];
  const slot = Math.min(7, Math.floor(((jd - from) / (to - from)) * 8));
  return {
    gowri: gowriRow(vaaram, day ? 'day' : 'night')[slot],
    horai: horaiLord(vaaram, Math.floor((jd - rise) * 24)),
  };
}

export function checkDay(
  eph: Ephemeris,
  q: GoodDaysQuery,
  date: { year: number; month: number; day: number },
  settings: Settings,
): DayCheck {
  let time: TimeResolution;
  try {
    time = resolveBirthTime({
      gender: 'male',
      local: { ...date, hour: q.hour, minute: q.minute },
      place: q.place,
    });
  } catch {
    // The clock time did not exist that day (a daylight-saving gap).
    return {
      date,
      time: null,
      weekday: 0,
      thithi: 0,
      star: 0,
      moonRasi: 0,
      taras: [],
      supports: [],
      gowri: null,
      horai: null,
      rahuKalam: null,
      fails: ['time'],
    };
  }
  const p = computePanchangam(eph, time, q.place, settings);
  const moonRasi = transitPosition(eph, time.jdUt, 'Moon', settings).rasi;
  const thithi = p.thithi.index + 1;
  const star = p.nakshatram.index;
  const fails: Fail[] = [];
  if (!thithiAllowed(thithi)) fails.push('thithi');
  if (t.yogamAvoid.includes(p.yogam.index)) fails.push('yogam');
  if (t.karanamAvoid.includes(p.karanam.index)) fails.push('karanam');
  if (q.people.some((x) => isChandrashtamam(x, moonRasi))) fails.push('chandrashtamam');
  if (q.people.some((x) => taraFails(x.star, star))) fails.push('tara');
  if (q.preferredWeekdaysOnly && !t.preferredWeekdays.includes(p.civilWeekday)) fails.push('weekday');
  if (within(time.jdUt, p.rahuKalam)) fails.push('rahuKalam');
  if (q.avoidYamagandam && within(time.jdUt, p.yamagandam)) fails.push('yamagandam');
  const hour = gowriAndHorai(time.jdUt, p);
  const supports: Support[] = [];
  if (t.amirthaSiddhi[p.vaaram] === star) supports.push('amirtha');
  const facing = (t.eventNokku as Record<string, string>)[q.event ?? ''];
  if (facing && facing === nokkuOf(star)) supports.push('nokku');
  if (hour && gowriGood(hour.gowri)) supports.push('gowri');
  if (hour && horaiPreferred(hour.horai)) supports.push('horai');
  return {
    date,
    time,
    weekday: p.civilWeekday,
    thithi,
    star,
    moonRasi,
    taras: q.people.map((x) => taraOf(x.star, star).tara),
    supports,
    gowri: hour?.gowri ?? null,
    horai: hour?.horai ?? null,
    rahuKalam: p.rahuKalam,
    fails,
  };
}

/** Every day of the range, checked; `good` holds the passing days, most supports first, then by date. */
export function goodDays(
  eph: Ephemeris,
  q: GoodDaysQuery,
  settings: Settings,
): { all: DayCheck[]; good: DayCheck[] } {
  const n = Math.min(Math.max(1, q.days), t.maxDays);
  const all = Array.from({ length: n }, (_, i) => checkDay(eph, q, addDays(q.start, i), settings));
  const good = all
    .filter((d) => d.fails.length === 0)
    .sort((a, b) => b.supports.length - a.supports.length || a.time!.jdUt - b.time!.jdUt);
  return { all, good };
}
