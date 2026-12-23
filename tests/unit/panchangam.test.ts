import { describe, expect, it } from 'vitest';
import { computeChart } from '../../src/engine/chart';
import {
  findCrossing,
  halfThithiIndex,
  karanamFromHalfThithi,
  tamilYearIndex,
  thithiIndex,
  yogamIndex,
} from '../../src/engine/panchangam';
import { DEFAULT_SETTINGS } from '../../src/engine/settings';
import type { BirthInput } from '../../src/engine/types';
import { getEphemeris } from './helpers';

describe('thithi, yogam, karanam index rules', () => {
  it('thithi edges', () => {
    expect(thithiIndex(100, 100)).toBe(0); // new moon instant → Prathamai begins
    expect(thithiIndex(111.999, 100)).toBe(0);
    expect(thithiIndex(112, 100)).toBe(1);
    expect(thithiIndex(279.9, 100)).toBe(14); // Pournami
    expect(thithiIndex(280, 100)).toBe(15); // Theipirai Prathamai
    expect(thithiIndex(99.99, 100)).toBe(29); // Amavasai
  });
  it('yogam edges', () => {
    expect(yogamIndex(0, 0)).toBe(0); // Vishkambha
    expect(yogamIndex(200, 159.999)).toBe(26); // sum 359.999 → Vaidhriti
    expect(yogamIndex(10, 3.3334)).toBe(1);
  });
  it('karanam sequence over a lunar month', () => {
    expect(karanamFromHalfThithi(0)).toBe(10); // Kimstughna
    expect(karanamFromHalfThithi(1)).toBe(0); // Bava
    expect(karanamFromHalfThithi(7)).toBe(6); // Vishti
    expect(karanamFromHalfThithi(8)).toBe(0); // Bava again
    expect(karanamFromHalfThithi(56)).toBe(6); // Vishti
    expect(karanamFromHalfThithi(57)).toBe(7); // Shakuni
    expect(karanamFromHalfThithi(58)).toBe(8); // Chatushpada
    expect(karanamFromHalfThithi(59)).toBe(9); // Naga
    // Bava occurs 8 times, Kimstughna once
    const all = Array.from({ length: 60 }, (_, i) => karanamFromHalfThithi(i));
    expect(all.filter((k) => k === 0)).toHaveLength(8);
    expect(all.filter((k) => k === 10)).toHaveLength(1);
    expect(halfThithiIndex(10, 0)).toBe(1);
  });
  it('Tamil 60-year cycle', () => {
    expect(tamilYearIndex({ year: 1987, month: 4, day: 14 }, 0)).toBe(0); // Prabhava
    expect(tamilYearIndex({ year: 2024, month: 5, day: 1 }, 1)).toBe(37); // Krodhi
    expect(tamilYearIndex({ year: 2025, month: 1, day: 20 }, 9)).toBe(37); // Thai 2025 still Krodhi
    expect(tamilYearIndex({ year: 2025, month: 4, day: 20 }, 0)).toBe(38); // Visuvasu
    expect(tamilYearIndex({ year: 2024, month: 12, day: 20 }, 8)).toBe(37); // Margazhi in December
    expect(tamilYearIndex({ year: 2025, month: 4, day: 5 }, 11)).toBe(37); // Panguni in April
    expect(tamilYearIndex({ year: 1926, month: 6, day: 1 }, 2)).toBe(59); // Akshaya
  });
  it('findCrossing locates a target on a steadily increasing angle', () => {
    const angle = (jd: number) => (jd * 13) % 360; // 13°/day
    const t = findCrossing(angle, 100, 0, 'forward', 0.25, 30)!;
    expect(t).toBeCloseTo(100 / 13, 4);
    const back = findCrossing(angle, 26, 5, 'backward', 0.25, 30)!;
    expect(back).toBeCloseTo(2, 4);
    // across 360 → 0
    expect(findCrossing(angle, 0, 27, 'forward', 0.25, 30)!).toBeCloseTo(360 / 13, 4);
  });
});

const chennai = { name: 'Chennai', latitude: 13.0878, longitude: 80.2785, timeZone: 'Asia/Kolkata' };
const birth = (day: number, hour: number, minute: number): BirthInput => ({
  gender: 'male',
  local: { year: 2024, month: 1, day, hour, minute },
  place: chennai,
});

describe('vaaram uses sunrise to sunrise', async () => {
  const eph = await getEphemeris();
  // 2024-01-15 was a Monday; Chennai sunrise ≈ 06:3x.
  it('birth at 05:00 Monday (before sunrise) → vaaram Sunday', () => {
    const p = computeChart(birth(15, 5, 0), DEFAULT_SETTINGS, eph).panchangam;
    expect(p.civilWeekday).toBe(1);
    expect(p.vaaram).toBe(0);
    expect(p.beforeSunrise).toBe(true);
  });
  it('birth at 08:00 Monday (after sunrise) → vaaram Monday', () => {
    const p = computeChart(birth(15, 8, 0), DEFAULT_SETTINGS, eph).panchangam;
    expect(p.vaaram).toBe(1);
    expect(p.beforeSunrise).toBe(false);
    expect(p.nazhigai!.nazhigai).toBe(3); // ~1h25m after sunrise = 3 nazhigai 30+ vinadi
  });
  it('birth just before midnight stays on the same vaaram', () => {
    const p = computeChart(birth(15, 23, 50), DEFAULT_SETTINGS, eph).panchangam;
    expect(p.vaaram).toBe(1);
  });
  it('Thai 1 (Pongal) 2024 fell on 15 January; Tamil year Sobakrith', () => {
    const p = computeChart(birth(15, 12, 0), DEFAULT_SETTINGS, eph).panchangam;
    expect(p.tamilMonth).toBe(9); // Thai
    expect(p.tamilDate).toBe(1);
    expect(p.tamilYear).toBe(36); // Sobakrith
    expect(p.ayanam).toBe('uttarayanam');
    const dayBefore = computeChart(birth(14, 12, 0), DEFAULT_SETTINGS, eph).panchangam;
    expect(dayBefore.tamilMonth).toBe(8); // Margazhi (its day count is checked in the golden charts)
  });
  it('Rahu kalam on a Monday is the 2nd eighth of the day', () => {
    const p = computeChart(birth(15, 12, 0), DEFAULT_SETTINGS, eph).panchangam;
    const day = p.sunsetJdUt! - p.sunriseJdUt!;
    expect(p.rahuKalam!.startJdUt - p.sunriseJdUt!).toBeCloseTo(day / 8, 9);
  });
  it('Mandhi is the lagnam at the start of Sani’s part, by day and by night', () => {
    // Monday: the 6th eighth of daytime; Monday night: the 2nd eighth of the night.
    const day = computeChart(birth(15, 12, 0), DEFAULT_SETTINGS, eph).panchangam;
    const night = computeChart(birth(15, 23, 0), DEFAULT_SETTINGS, eph).panchangam;
    const lagnaAt = (hour: number, minute: number, d = 15) =>
      computeChart(birth(d, hour, minute), DEFAULT_SETTINGS, eph).lagna.longitude;
    const clock = (jd: number) => {
      const minutes = Math.round(((jd + 0.5 + 5.5 / 24) % 1) * 1440);
      return [Math.floor(minutes / 60), minutes % 60] as const;
    };
    const from = (rise: number, set: number, part: number) => rise + ((part - 1) * (set - rise)) / 8;
    expect(day.mandhi).toBeCloseTo(lagnaAt(...clock(from(day.sunriseJdUt!, day.sunsetJdUt!, 6))), 0);
    expect(night.mandhi).toBeCloseTo(
      lagnaAt(...clock(from(night.sunsetJdUt!, night.nextSunriseJdUt!, 2))),
      0,
    );
  });
  it('element end times are after birth and inside the elements', () => {
    const c = computeChart(birth(15, 12, 0), DEFAULT_SETTINGS, eph);
    const p = c.panchangam;
    for (const e of [p.thithi, p.nakshatram, p.yogam, p.karanam]) {
      expect(e.endsJdUt).not.toBeNull();
      expect(e.endsJdUt!).toBeGreaterThan(c.time.jdUt);
      expect(e.endsJdUt! - c.time.jdUt).toBeLessThan(1.3);
      expect(e.elapsed).toBeGreaterThanOrEqual(0);
      expect(e.elapsed).toBeLessThan(1);
    }
  });
});
