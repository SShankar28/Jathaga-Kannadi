/**
 * muhurtham.test.ts – the wedding date checks of the porutham guidebook (Part 8), one rule at a
 * time, then a full search, and the star match lookup (Part 11).
 */
import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from '../../src/engine/settings';
import type { GrahaId } from '../../src/engine/types';
import { lookupMatches, rasisOf } from '../../src/rules/porutham/lookup';
import {
  beneficPlaced,
  lagnaBarred,
  lagnamFaults,
  lagnaUsable,
  moonSuits,
  panchangamFits,
  taraGoodFor,
  weddingDays,
  type WeddingPerson,
} from '../../src/rules/porutham/muhurtham';
import { getEphemeris } from './helpers';

const couple: WeddingPerson[] = [
  { star: 16, rasi: 7, lagna: 8 },
  { star: 12, rasi: 5, lagna: 8 },
];
const good = {
  sunRasi: 10,
  weekday: 4,
  thithi: 5,
  star: 3,
  pada: 2,
  yogam: 3,
  karanam: 0,
  includeSunday: false,
};

describe('wedding panchangam checks', () => {
  it('passes a clean moment and fails each rule on its own', () => {
    expect(panchangamFits(good)).toBe(true);
    for (const bad of [
      { sunRasi: 3 }, // Aadi
      { sunRasi: 5 }, // Purattasi
      { sunRasi: 8 }, // Margazhi
      { weekday: 2 }, // Tuesday
      { weekday: 0 }, // Sunday not included
      { thithi: 8 }, // Ashtami
      { thithi: 16 }, // theipirai Prathamai
      { thithi: 26 }, // Theipirai Ekadasi: from here to Amavasai is avoided
      { weekday: 6 }, // Saturday not included
      { star: 0 },
      { star: 9, pada: 1 }, // first padam of Magam
      { star: 26, pada: 4 }, // last padam of Revathi
      { yogam: 16 }, // Vyatipata
      { karanam: 6 }, // Vishti
    ])
      expect(panchangamFits({ ...good, ...bad }), JSON.stringify(bad)).toBe(false);
    expect(panchangamFits({ ...good, weekday: 0, includeSunday: true })).toBe(true);
    expect(panchangamFits({ ...good, weekday: 6, includeSaturday: true })).toBe(true);
    expect(panchangamFits({ ...good, thithi: 17 })).toBe(true); // early Theipirai
  });

  it('never chandrashtamam or the 6th and 12th, nor a birth star of either', () => {
    // Moon rasis counted from Viruchigam and Kanni.
    expect(moonSuits(couple, 3, 1)).toBe(true);
    expect(moonSuits(couple, 3, 2)).toBe(false); // 8th from Viruchigam
    expect(moonSuits(couple, 3, 0)).toBe(false); // 6th from Viruchigam and 8th from Kanni
    expect(moonSuits(couple, 16, 1)).toBe(false);
  });

  it('tharabalam avoids remainders 3, 5 and 7', () => {
    expect([1, 2, 3, 4, 5, 6, 7, 8].map((s) => taraGoodFor(0, s))).toEqual([
      true,
      false,
      true,
      false,
      true,
      false,
      true,
      true,
    ]);
  });
});

describe('muhurtha lagnam', () => {
  const sky = (over: Partial<Record<GrahaId, number>> = {}): Record<GrahaId, number> => ({
    Sun: 2,
    Moon: 1,
    Mars: 2,
    Mercury: 2,
    Jupiter: 0,
    Venus: 2,
    Saturn: 10,
    Rahu: 10,
    Ketu: 4,
    ...over,
  });
  it('is barred when 8th from either person', () => {
    expect(lagnaBarred(2, couple)).toBe(true); // 8th from Viruchigam
    expect(lagnaBarred(0, couple)).toBe(true); // 8th from Kanni
    expect(lagnaBarred(3, couple)).toBe(true); // 8th from the Dhanusu lagnams
    expect(lagnaBarred(1, couple)).toBe(false);
  });
  it('uses only recommended and middling lagnams', () => {
    expect([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].filter(lagnaUsable)).toEqual([1, 2, 3, 4, 5, 6, 8, 10]);
  });
  it('names each condition that is not met', () => {
    expect(lagnamFaults(0, sky())).toEqual([]);
    expect(lagnamFaults(0, sky({ Mercury: 6 }))).toEqual(['seventh']);
    expect(lagnamFaults(0, sky({ Mars: 7 }))).toEqual(['eighth']);
    expect(lagnamFaults(0, sky({ Venus: 5 }))).toEqual(['venusSixth']);
    expect(lagnamFaults(0, sky({ Mars: 0 }))).toEqual(['lagnaMalefic']);
    expect(lagnamFaults(0, sky({ Mars: 1, Saturn: 11 }))).toEqual(['lagnaMalefic', 'moon']);
    expect(beneficPlaced(0, sky())).toBe(true);
    expect(beneficPlaced(0, sky({ Jupiter: 2, Venus: 2 }))).toBe(false);
    expect(lagnamFaults(0, sky({ Moon: 2 }))).toEqual(['moon']); // joined with Sun and Mars
  });
});

describe('date search', () => {
  it('finds only days that pass, with times inside the day', async () => {
    const eph = await getEphemeris();
    const days = weddingDays(
      eph,
      {
        place: { name: 'Chennai', latitude: 13.0878, longitude: 80.2785, timeZone: 'Asia/Kolkata' },
        start: { year: 2027, month: 1, day: 1 },
        days: 365,
        includeSunday: true,
        people: couple,
      },
      DEFAULT_SETTINGS,
    );
    expect(days.length).toBeGreaterThan(0);
    for (const d of days) {
      expect([2, 6]).not.toContain(d.weekday);
      expect([2, 3, 5, 7, 10, 11, 13, 17, 18, 20, 22, 25]).toContain(d.thithi);
      expect(d.theipirai).toBe(d.thithi > 15);
      for (const w of d.windows) {
        expect(w.endJdUt).toBeGreaterThan(w.startJdUt);
        expect(w.faults.length).toBeLessThanOrEqual(1);
      }
    }
  });
});

describe('star match lookup', () => {
  it('lists what the full scoring gives, and the stars that fail rajju', () => {
    const aswini = lookupMatches({ star: 0, rasi: 0 }, 'bride');
    // Only Visakam in Viruchigam reaches 7½, now that a Rakshasam groom is middle for Devam.
    expect(aswini.best.map((x) => [x.star, x.rasi])).toEqual([[15, 7]]);
    expect(aswini.good.length).toBeGreaterThan(0);
    expect(aswini.avoid.map((a) => a.star)).toEqual([8, 9, 17, 18, 26]);
    expect(aswini.avoid.filter((a) => a.vedhai).map((a) => a.star)).toEqual([17]);
  });
  it('lists the same number of matches for brides and for grooms', () => {
    for (const side of ['bride', 'groom'] as const) {
      let n = 0;
      for (let star = 0; star < 27; star++)
        for (const rasi of rasisOf(star)) {
          const x = lookupMatches({ star, rasi }, side);
          n += x.best.length + x.good.length;
        }
      // Computed from the book's rules; the copy of the book in hand carries no lookup tables.
      expect(n).toBe(379);
    }
  });
});
