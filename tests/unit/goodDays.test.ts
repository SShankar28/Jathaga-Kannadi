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
  nokkuOf,
  taraFails,
  taraOf,
  thithiAllowed,
} from '../../src/rules/muhurtham/goodDays';
import tables from '../../src/data/panchangamTables.json';
import { gowriRow, horaiLord } from '../../src/engine/panchangam';
import { getEphemeris } from './helpers';

const CHENNAI = { name: 'Chennai', latitude: 13.0878, longitude: 80.2785, timeZone: 'Asia/Kolkata' };

describe('rules', () => {
  it('tara balam counts from the birth star; janma (1st, 10th, 19th), 3rd, 5th and 7th fail', () => {
    expect(taraOf(0, 0)).toEqual({ count: 1, tara: 1 });
    expect(taraOf(0, 1).tara).toBe(2); // Sampat
    expect(taraOf(0, 8).tara).toBe(9); // Parama Mitra
    expect(taraOf(26, 0)).toEqual({ count: 2, tara: 2 });
    expect(taraFails(0, 0)).toBe(true); // own star
    expect(taraFails(0, 9)).toBe(true); // 10th: janma again
    expect(taraFails(0, 18)).toBe(true); // 19th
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
  it('avoids Rikthai, Ashtami, Navami and Amavasai thithis in both halves', () => {
    for (const n of [1, 2, 3, 5, 6, 7, 10, 11, 12, 13, 15, 16, 20, 28]) expect(thithiAllowed(n)).toBe(true);
    for (const n of [4, 8, 9, 14, 19, 23, 24, 29, 30]) expect(thithiAllowed(n)).toBe(false);
  });
  it('star directions cover all 27 stars once, as the book lists them', () => {
    expect(Array.from({ length: 27 }, (_, i) => nokkuOf(i)).filter((n) => n === 'mel')).toHaveLength(9);
    expect([nokkuOf(3), nokkuOf(1), nokkuOf(0)]).toEqual(['mel', 'keezh', 'sama']);
  });
  it('the Visham slot of every Gowri day row is the Rahu kalam part', () => {
    for (let day = 0; day < 7; day++)
      expect(gowriRow(day, 'day').indexOf('visham') + 1).toBe(tables.rahuKalamPart[day]);
  });
  it('the first horai belongs to the weekday lord, then Sukran, Budhan, Chandran…', () => {
    expect([0, 1, 2, 3].map((n) => horaiLord(0, n))).toEqual(['Sun', 'Venus', 'Mercury', 'Moon']);
    expect(horaiLord(4, 0)).toBe('Jupiter');
    expect(horaiLord(1, 24)).toBe(horaiLord(2, 0)); // 24 horai later it is the next day’s lord
  });
  it('adds days across month and year ends', () => {
    expect(addDays({ year: 2026, month: 12, day: 30 }, 3)).toEqual({ year: 2027, month: 1, day: 2 });
  });
});

describe('a real run', () => {
  it('keeps only days that pass every check, most supports first; every check fires somewhere', async () => {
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
    const supports = good.map((d) => d.supports.length);
    expect(supports).toEqual([...supports].sort((a, b) => b - a));
    const fired = new Set(all.flatMap((d) => d.fails));
    for (const f of ['thithi', 'yogam', 'karanam', 'chandrashtamam', 'tara', 'weekday'])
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
