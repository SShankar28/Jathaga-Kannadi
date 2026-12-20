/**
 * goodDays.test.ts – the good-day filter: tara balam counting, chandrashtamam, thithi list, and a
 * real 60-day run in Chennai where every kept day is re-checked and every check fires somewhere.
 */
import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from '../../src/engine/settings';
import {
  addDays,
  goodDays,
  isChandrashtamam,
  taraFails,
  taraOf,
  thithiAllowed,
} from '../../src/rules/muhurtham/goodDays';
import { getEphemeris } from './helpers';

const CHENNAI = { name: 'Chennai', latitude: 13.0878, longitude: 80.2785, timeZone: 'Asia/Kolkata' };

describe('rules', () => {
  it('tara balam counts from the birth star, 10th and 19th allowed, birth star itself not', () => {
    expect(taraOf(0, 0)).toEqual({ count: 1, tara: 1 });
    expect(taraOf(0, 1).tara).toBe(2); // Sampat
    expect(taraOf(0, 8).tara).toBe(9); // Parama Mitra
    expect(taraOf(26, 0)).toEqual({ count: 2, tara: 2 });
    expect(taraFails(0, 0)).toBe(true); // own star
    expect(taraFails(0, 9)).toBe(false); // 10th (anujanma)
    expect(taraFails(0, 18)).toBe(false); // 19th
    expect(taraFails(0, 2)).toBe(true); // 3rd Vipat
    expect(taraFails(0, 4)).toBe(true); // 5th Pratyak
    expect(taraFails(0, 6)).toBe(true); // 7th Naidhana
    expect(taraFails(0, 3)).toBe(false); // 4th Kshema
  });
  it('chandrashtamam is the Moon in the 8th sign from the natal Moon', () => {
    expect(isChandrashtamam({ star: 0, rasi: 0 }, 7)).toBe(true);
    expect(isChandrashtamam({ star: 0, rasi: 11 }, 6)).toBe(true);
    expect(isChandrashtamam({ star: 0, rasi: 0 }, 6)).toBe(false);
  });
  it('thithi 2–13 of the waxing half, without 4, 8 and 9', () => {
    for (const n of [2, 3, 5, 6, 7, 10, 11, 12, 13]) expect(thithiAllowed(n)).toBe(true);
    for (const n of [1, 4, 8, 9, 14, 15, 16, 20, 30]) expect(thithiAllowed(n)).toBe(false);
  });
  it('adds days across month and year ends', () => {
    expect(addDays({ year: 2026, month: 12, day: 30 }, 3)).toEqual({ year: 2027, month: 1, day: 2 });
  });
});

describe('a real run', () => {
  it('keeps only days that pass every check, bonus stars first; every check fires somewhere', async () => {
    const eph = await getEphemeris();
    const q = {
      place: CHENNAI,
      start: { year: 2027, month: 1, day: 1 },
      days: 60,
      hour: 10,
      minute: 0,
      people: [{ star: 3, rasi: 1 }],
      preferredWeekdaysOnly: true,
      avoidYamagandam: false,
    };
    const { all, good } = goodDays(eph, q, DEFAULT_SETTINGS);
    expect(all).toHaveLength(60);
    expect(good.length).toBeGreaterThan(0);
    for (const d of good) {
      expect(thithiAllowed(d.thithi)).toBe(true);
      expect(taraFails(3, d.star)).toBe(false);
      expect(isChandrashtamam({ star: 3, rasi: 1 }, d.moonRasi)).toBe(false);
      expect([1, 3, 4, 5]).toContain(d.weekday);
    }
    const firstPlain = good.findIndex((d) => !d.bonus);
    if (firstPlain >= 0) expect(good.slice(firstPlain).every((d) => !d.bonus)).toBe(true);
    const fired = new Set(all.flatMap((d) => d.fails));
    for (const f of ['thithi', 'chandrashtamam', 'tara', 'weekday'])
      expect(fired.has(f as never), f).toBe(true);
  });
  it('a time inside Rahu kalam fails that check', async () => {
    const eph = await getEphemeris();
    // 2027-01-04 is a Monday: Rahu kalam is the 2nd eighth of daytime, about 7:30–9:00 in Chennai.
    const { all } = goodDays(
      eph,
      {
        place: CHENNAI,
        start: { year: 2027, month: 1, day: 4 },
        days: 1,
        hour: 8,
        minute: 15,
        people: [],
        preferredWeekdaysOnly: false,
        avoidYamagandam: false,
      },
      DEFAULT_SETTINGS,
    );
    expect(all[0].weekday).toBe(1);
    expect(all[0].fails).toContain('rahuKalam');
  });
});

describe('star to rasi', () => {
  it('lists the one or two rasis a star spans', async () => {
    const { rasisOfStar } = await import('../../src/ui/pages/GoodDays');
    expect(rasisOfStar(0)).toEqual([0]); // Aswini: Mesham
    expect(rasisOfStar(2)).toEqual([0, 1]); // Karthigai: Mesham / Rishabam
    expect(rasisOfStar(26)).toEqual([11]); // Revathi: Meenam
  });
});
