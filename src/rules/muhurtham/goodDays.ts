/**
 * goodDays.ts – the good-day (muhurtham) filter from the owner's methodology document: test every
 * day of a date range at the planned local time and place, keep the days that pass all checks –
 * waxing thithi 2–13 without 4, 8, 9; no chandrashtamam for anyone; tara balam for each person;
 * a preferred weekday (optional); the time outside Rahu kalam (and optionally Yamagandam) – then
 * put the days with an especially auspicious star first. Tables in goodDays.json (pending review).
 *
 * People are given by birth star (0–26) and Moon rasi (0–11) only: nothing else is needed.
 */
import type { Ephemeris } from '../../engine/ephemeris';
import { computePanchangam } from '../../engine/panchangam';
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
}

export type Fail = 'thithi' | 'chandrashtamam' | 'tara' | 'weekday' | 'rahuKalam' | 'yamagandam' | 'time';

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
  bonus: boolean;
  rahuKalam: { startJdUt: number; endJdUt: number } | null;
  fails: Fail[];
}

/** Tara balam: 1 Janma … 9 Parama Mitra, from the person's birth star to the day's star. */
export function taraOf(birthStar: number, dayStar: number): { count: number; tara: number } {
  const count = ((((dayStar - birthStar) % 27) + 27) % 27) + 1;
  return { count, tara: count % 9 === 0 ? 9 : count % 9 };
}

export function taraFails(birthStar: number, dayStar: number): boolean {
  const { count, tara } = taraOf(birthStar, dayStar);
  return count === 1 || t.taraBad.includes(tara);
}

export const isChandrashtamam = (person: Person, moonRasi: number) => moonRasi === (person.rasi + 7) % 12;

export const thithiAllowed = (thithi: number) => t.thithiAllowed.includes(thithi);

const within = (jd: number, w: { startJdUt: number; endJdUt: number } | null) =>
  !!w && jd >= w.startJdUt && jd < w.endJdUt;

/** Civil date `n` days after a date (proleptic Gregorian, via UTC). */
export function addDays(d: { year: number; month: number; day: number }, n: number) {
  const x = new Date(Date.UTC(d.year, d.month - 1, d.day + n));
  return { year: x.getUTCFullYear(), month: x.getUTCMonth() + 1, day: x.getUTCDate() };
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
      bonus: false,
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
  if (q.people.some((x) => isChandrashtamam(x, moonRasi))) fails.push('chandrashtamam');
  if (q.people.some((x) => taraFails(x.star, star))) fails.push('tara');
  if (q.preferredWeekdaysOnly && !t.preferredWeekdays.includes(p.civilWeekday)) fails.push('weekday');
  if (within(time.jdUt, p.rahuKalam)) fails.push('rahuKalam');
  if (q.avoidYamagandam && within(time.jdUt, p.yamagandam)) fails.push('yamagandam');
  return {
    date,
    time,
    weekday: p.civilWeekday,
    thithi,
    star,
    moonRasi,
    taras: q.people.map((x) => taraOf(x.star, star).tara),
    bonus: t.bonusStars.includes(star),
    rahuKalam: p.rahuKalam,
    fails,
  };
}

/** Every day of the range, checked; `good` holds the passing days, bonus stars first, then by date. */
export function goodDays(
  eph: Ephemeris,
  q: GoodDaysQuery,
  settings: Settings,
): { all: DayCheck[]; good: DayCheck[] } {
  const n = Math.min(Math.max(1, q.days), t.maxDays);
  const all = Array.from({ length: n }, (_, i) => checkDay(eph, q, addDays(q.start, i), settings));
  const good = all
    .filter((d) => d.fails.length === 0)
    .sort((a, b) => Number(b.bonus) - Number(a.bonus) || a.time!.jdUt - b.time!.jdUt);
  return { all, good };
}
