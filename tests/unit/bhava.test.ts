import { describe, expect, it } from 'vitest';
import { computeBhavaChart } from '../../src/engine/bhava';
import { computeChart } from '../../src/engine/chart';
import { angularDistance, norm360 } from '../../src/engine/math';
import { DEFAULT_SETTINGS } from '../../src/engine/settings';
import type { BirthInput } from '../../src/engine/types';
import { getEphemeris } from './helpers';

const births: BirthInput[] = [
  {
    gender: 'female',
    local: { year: 1990, month: 3, day: 14, hour: 6, minute: 35 },
    place: { name: 'Chennai', latitude: 13.0878, longitude: 80.2785, timeZone: 'Asia/Kolkata' },
  },
  {
    gender: 'male',
    local: { year: 1987, month: 8, day: 20, hour: 21, minute: 15 },
    place: { name: 'Madurai', latitude: 9.9252, longitude: 78.1198, timeZone: 'Asia/Kolkata' },
  },
  {
    gender: 'male',
    local: { year: 2001, month: 1, day: 5, hour: 12, minute: 0 },
    place: { name: 'Polar', latitude: 70, longitude: 19, timeZone: 'Europe/Oslo' },
  },
];

describe('Sripati bhava chart', () => {
  it.each(births.map((b) => [b.place.name, b] as const))(
    '%s: madhya 1 = lagna, quadrants trisected, sandhi = midpoints',
    async (_n, input) => {
      const eph = await getEphemeris();
      const chart = computeChart(input, DEFAULT_SETTINGS, eph);
      const bh = computeBhavaChart(chart, eph);
      expect(angularDistance(bh.madhya[0], chart.lagna.longitude)).toBeLessThan(1e-6);
      for (let q = 0; q < 4; q++) {
        const a = bh.madhya[q * 3];
        const span = norm360(bh.madhya[(q * 3 + 3) % 12] - a);
        expect(norm360(bh.madhya[q * 3 + 1] - a)).toBeCloseTo(span / 3, 6);
        expect(norm360(bh.madhya[q * 3 + 2] - a)).toBeCloseTo((2 * span) / 3, 6);
      }
      for (let i = 0; i < 12; i++) {
        const prev = bh.madhya[(i + 11) % 12];
        expect(angularDistance(bh.sandhi[i], prev)).toBeCloseTo(
          angularDistance(bh.sandhi[i], bh.madhya[i]),
          6,
        );
      }
      // Every planet lies between the sandhis of its bhava.
      for (const p of bh.planets) {
        const lon = chart.planets.find((x) => x.id === p.id)!.longitude;
        const start = bh.sandhi[p.bhava - 1];
        const end = bh.sandhi[p.bhava % 12];
        expect(norm360(lon - start)).toBeLessThan(norm360(end - start));
      }
    },
  );
});
