/**
 * vargas.test.ts – the Phase 4 divisional charts (BPHS ch. 6): hand-worked placements for a point early
 * in an odd sign and late in an even sign, the Trimsamsa boundaries, and shortcut forms that must agree.
 */
import { describe, expect, it } from 'vitest';
import { computeChart } from '../../src/engine/chart';
import { navamsaRasi, vargaRasi, VARGAS, type Varga } from '../../src/engine/divisional';
import { DEFAULT_SETTINGS } from '../../src/engine/settings';
import { vargaLagnaShiftMinutes } from '../../src/engine/vargaSensitivity';
import { getEphemeris } from './helpers';

describe('divisional charts', () => {
  it('Mesham 0°30′ (odd, movable, fire)', () => {
    const want: Record<number, number> = {
      1: 0,
      2: 4,
      3: 0,
      4: 0,
      7: 0,
      9: 0,
      10: 0,
      12: 0,
      16: 0,
      20: 0,
      24: 4,
      27: 0,
      30: 0,
      40: 0,
      45: 0,
      60: 1,
    };
    for (const d of VARGAS) expect(vargaRasi(d, 0.5), `D${d}`).toBe(want[d]);
  });

  it('Rishabam 29°54′ (even, fixed, earth)', () => {
    const want: Record<number, number> = {
      1: 1, // Rishabam
      2: 4, // even sign, second half → Simmam
      3: 9, // 9th from Rishabam → Magaram
      4: 10, // 10th from Rishabam → Kumbam
      7: 1, // even: from the 7th (Viruchigam), 7th part → Rishabam
      9: 5, // fixed: from the 9th (Magaram), 9th part → Kanni
      10: 6, // even: from the 9th (Magaram), 10th part → Thulam
      12: 0, // from Rishabam, 12th part → Mesham
      16: 7, // fixed: from Simmam, 16th part → Viruchigam
      20: 3, // fixed: from Dhanusu, 20th part → Kadagam
      24: 2, // even: from Kadagam, 24th part → Mithunam
      27: 5, // earth: from Kadagam, 27th part → Kanni
      30: 7, // even 25–30° → Viruchigam (Mars)
      40: 9, // even: from Thulam, 40th part → Magaram
      45: 0, // fixed: from Simmam, 45th part → Mesham
      60: 0, // from Rishabam, 60th part → Mesham
    };
    for (const d of VARGAS) expect(vargaRasi(d, 59.9), `D${d}`).toBe(want[d]);
  });

  it('Trimsamsa boundaries in odd and even signs', () => {
    const odd = [0, 4.9, 5, 9.9, 10, 17.9, 18, 24.9, 25, 29.9].map((x) => vargaRasi(30, 120 + x)); // Simmam (odd)
    expect(odd).toEqual([0, 0, 10, 10, 8, 8, 2, 2, 6, 6]);
    const even = [0, 4.9, 5, 11.9, 12, 19.9, 20, 24.9, 25, 29.9].map((x) => vargaRasi(30, 150 + x)); // Kanni
    expect(even).toEqual([1, 1, 5, 5, 11, 11, 9, 9, 7, 7]);
  });

  it('D9 matches the navamsa, and D27 matches counting 27 parts per sign round the zodiac', () => {
    for (let lon = 0.01; lon < 360; lon += 0.37) {
      expect(vargaRasi(9, lon)).toBe(navamsaRasi(lon));
      expect(vargaRasi(27, lon)).toBe(Math.floor((lon * 27) / 30) % 12);
    }
  });

  it('every division gives a sign 0–11 and, for D2–D12 equal parts, distinct signs within a sign', () => {
    for (const d of VARGAS) {
      for (let lon = 0; lon < 360; lon += 0.29) {
        const r = vargaRasi(d as Varga, lon);
        expect(r).toBeGreaterThanOrEqual(0);
        expect(r).toBeLessThan(12);
      }
    }
    for (const d of [3, 4, 7, 9, 10, 12] as Varga[])
      for (let sign = 0; sign < 12; sign++) {
        const seen = new Set(
          Array.from({ length: d }, (_, i) => vargaRasi(d, sign * 30 + ((i + 0.5) * 30) / d)),
        );
        expect(seen.size).toBe(d);
      }
  });
});

describe('divisional lagna and birth-time error', () => {
  it('Chennai: the D60 lagna moves within 2 minutes, the D1 lagna not within 5', async () => {
    const eph = await getEphemeris();
    const c = computeChart(
      {
        gender: 'female',
        local: { year: 1990, month: 3, day: 14, hour: 6, minute: 35 },
        place: { name: 'Chennai', latitude: 13.0878, longitude: 80.2785, timeZone: 'Asia/Kolkata' },
      },
      DEFAULT_SETTINGS,
      eph,
    );
    expect(vargaLagnaShiftMinutes(eph, c, 60, 5)).toBeLessThanOrEqual(2);
    expect(vargaLagnaShiftMinutes(eph, c, 1, 5)).toBeNull();
  });
});
