/**
 * birthTimeWarnings.test.ts – warnings from the owner's methodology document: lagna within 4° of a
 * sign edge, Moon within 1° of a nakshatra edge, and (birth time unknown) the Moon changing rasi or
 * star during the birth day.
 */
import { describe, expect, it } from 'vitest';
import { computeChart } from '../../src/engine/chart';
import { NAKSHATRA_SPAN } from '../../src/engine/nakshatra';
import { DEFAULT_SETTINGS } from '../../src/engine/settings';
import type { BirthInput } from '../../src/engine/types';
import { getEphemeris } from './helpers';

const chennai = { name: 'Chennai', latitude: 13.0878, longitude: 80.2785, timeZone: 'Asia/Kolkata' };
const at = (day: number, hour: number, minute: number, extra: Partial<BirthInput> = {}): BirthInput => ({
  gender: 'male',
  local: { year: 1990, month: 3, day, hour, minute },
  place: chennai,
  ...extra,
});

describe('birth-time warnings', () => {
  it('flags the lagna and Moon edges exactly when they are within 4° and 1°', async () => {
    const eph = await getEphemeris();
    for (const [h, m] of [
      [6, 35],
      [9, 10],
      [14, 0],
      [21, 45],
    ]) {
      const c = computeChart(at(14, h, m), DEFAULT_SETTINGS, eph);
      const d = c.lagna.degreeInRasi;
      expect(c.sensitivity.lagnaNearEdge).toBe(d < 4 || d > 26);
      const moonIn = c.planets.find((p) => p.id === 'Moon')!.longitude % NAKSHATRA_SPAN;
      expect(c.sensitivity.moonNearStarEdge).toBe(moonIn < 1 || moonIn > NAKSHATRA_SPAN - 1);
      // With a known time, the whole-day Moon check is not made.
      expect(c.sensitivity.moonRasiChangesThatDay).toBe(false);
    }
  });

  it('time unknown: says when the Moon changes rasi on the birth day (14-03-1990: Kanni → Thulam)', async () => {
    const eph = await getEphemeris();
    const c = computeChart(at(14, 12, 0, { timeSource: 'unknown' }), DEFAULT_SETTINGS, eph);
    expect(c.sensitivity.moonRasiChangesThatDay).toBe(true);
    expect(c.sensitivity.moonStarChangesThatDay).toBe(true);
  });

  it('time unknown: no warning on a day the Moon stays in one star', async () => {
    const eph = await getEphemeris();
    // Find a day in March 1990 where the Moon stays in one nakshatra from 00:00 to 24:00.
    let found = false;
    for (let day = 1; day <= 28 && !found; day++) {
      const c = computeChart(at(day, 12, 0, { timeSource: 'unknown' }), DEFAULT_SETTINGS, eph);
      const start = computeChart(at(day, 0, 0), DEFAULT_SETTINGS, eph).planets.find((p) => p.id === 'Moon')!;
      const end = computeChart(at(day, 23, 59), DEFAULT_SETTINGS, eph).planets.find((p) => p.id === 'Moon')!;
      if (start.nakshatra === end.nakshatra) {
        expect(c.sensitivity.moonStarChangesThatDay).toBe(false);
        found = true;
      }
    }
    expect(found).toBe(true);
  });
});
