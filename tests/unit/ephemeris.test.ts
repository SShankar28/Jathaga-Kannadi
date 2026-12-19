import { describe, expect, it } from 'vitest';
import { AYANAMSA } from '../../src/engine/ayanamsa';
import { computeChart } from '../../src/engine/chart';
import { norm180, norm360 } from '../../src/engine/math';
import { DEFAULT_SETTINGS } from '../../src/engine/settings';
import { jdFromUtc } from '../../src/engine/time';
import { getEphemeris } from './helpers';

const J2000 = 2451545.0;

describe('Swiss Ephemeris wrapper', async () => {
  const eph = await getEphemeris();
  it('Sun at J2000.0 (tropical) = 280.3689° – Swiss Ephemeris documentation example', () => {
    const sun = eph.body(J2000, 'Sun', AYANAMSA.lahiri, 'mean');
    expect(sun.tropicalLongitude).toBeCloseTo(280.3689, 3);
    expect(sun.source).toBe('swissEphemeris');
  });
  it('Lahiri ayanamsa at J2000.0 ≈ 23° 51′', () => {
    const a = eph.ayanamsaValue(J2000, AYANAMSA.lahiri);
    expect(a).toBeGreaterThan(23.85);
    expect(a).toBeLessThan(23.86);
    expect(eph.ayanamsaName(AYANAMSA.lahiri)).toBe('Lahiri');
  });
  it('sidereal = tropical − ayanamsa (to 0.0001″)', () => {
    for (const body of ['Sun', 'Moon', 'Mars', 'Saturn', 'Rahu'] as const) {
      for (const mode of [AYANAMSA.lahiri, AYANAMSA.krishnamurti, AYANAMSA.raman]) {
        const p = eph.body(J2000 + 1234.5, body, mode, 'mean');
        const ay = eph.ayanamsaValue(J2000 + 1234.5, mode);
        expect(Math.abs(norm180(p.siderealLongitude - norm360(p.tropicalLongitude - ay)))).toBeLessThan(1e-7);
      }
    }
  });
  it('mean and true node differ by under 2°', () => {
    const mean = eph.body(J2000, 'Rahu', AYANAMSA.lahiri, 'mean').siderealLongitude;
    const tru = eph.body(J2000, 'Rahu', AYANAMSA.lahiri, 'true').siderealLongitude;
    expect(Math.abs(norm180(mean - tru))).toBeGreaterThan(0);
    expect(Math.abs(norm180(mean - tru))).toBeLessThan(2);
  });
  it('falls back to Moshier outside the bundled 1800–2400 files', () => {
    expect(eph.body(jdFromUtc(1700, 1, 1), 'Moon', AYANAMSA.lahiri, 'mean').source).toBe('moshier');
  });
  it('Ketu is exactly opposite Rahu and both are retrograde by default', () => {
    const c = computeChart(
      {
        gender: 'male',
        local: { year: 1990, month: 3, day: 14, hour: 6, minute: 35 },
        place: { name: 'Chennai', latitude: 13.0878, longitude: 80.2785, timeZone: 'Asia/Kolkata' },
      },
      DEFAULT_SETTINGS,
      eph,
    );
    const rahu = c.planets.find((p) => p.id === 'Rahu')!;
    const ketu = c.planets.find((p) => p.id === 'Ketu')!;
    expect(norm360(ketu.longitude - rahu.longitude)).toBeCloseTo(180, 9);
    expect(rahu.retrograde && ketu.retrograde).toBe(true);
    expect(c.planets.find((p) => p.id === 'Sun')!.retrograde).toBe(false);
    expect(c.ayanamsa.value).toBeCloseTo(23.72, 1);
  });
});
