/**
 * matchBeyond.test.ts – matching beyond the star porutham: overlays, style fit, Ezharai Sani
 * overlap and what a partner may like. Each overlay has a firing and a non-firing case.
 */
import { describe, expect, it } from 'vitest';
import { computeChart } from '../../src/engine/chart';
import { DEFAULT_SETTINGS } from '../../src/engine/settings';
import type { Chart, PlanetId } from '../../src/engine/types';
import { elementOf, overlays, partnerLikes, saturnOverlap, styleFit } from '../../src/rules/porutham/beyond';
import { getEphemeris } from './helpers';

const IDS: PlanetId[] = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn'];

/** A bare chart: lagna sign and planet longitudes (default: every planet at 15° of Kadagam). */
function fake(lagna: number, lons: Partial<Record<PlanetId, number>> = {}, unknownTime = false): Chart {
  return {
    lagna: { rasi: lagna },
    input: { timeSource: unknownTime ? 'unknown' : 'certificate' },
    planets: IDS.map((id) => {
      const longitude = lons[id] ?? 105;
      return { id, longitude, rasi: Math.floor(longitude / 30) };
    }),
  } as unknown as Chart;
}

describe('chart overlays', () => {
  it('natural fit: Venus of one on the other lagna; not when nothing falls on 1 or 7', () => {
    // b's lagna is Mesham (0). a's planets all in Kadagam = b's 4th → home comfort, not natural fit.
    const a = fake(5, { Venus: 5 }); // Venus in Mesham = b's 1st
    const b = fake(0, { Sun: 200, Moon: 200, Venus: 200, Jupiter: 200, Mars: 300 });
    expect(overlays(a, b)).toContain('naturalFit');
    expect(overlays(fake(5), b)).not.toContain('naturalFit');
  });

  it('home comfort and intensity from where the Moon falls', () => {
    const b = fake(0, { Sun: 200, Moon: 200, Venus: 200, Jupiter: 200, Mars: 300 });
    expect(overlays(fake(5, { Moon: 95 }), b)).toContain('homeComfort'); // Kadagam = 4th
    expect(overlays(fake(5, { Moon: 215 }), b)).toContain('intense'); // Viruchigam = 8th
    expect(overlays(fake(5, { Moon: 65 }), b)).not.toContain('intense');
  });

  it('chemistry: Mars within 5° of the other Mars or Venus', () => {
    const a = fake(5, { Mars: 100 });
    expect(overlays(a, fake(0, { Venus: 103, Mars: 300 }))).toContain('chemistry');
    expect(overlays(a, fake(0, { Venus: 110, Mars: 300 }))).not.toContain('chemistry');
  });

  it('time unknown: no lagna-based overlays for that person, chemistry still read', () => {
    const a = fake(5, { Venus: 5, Mars: 100 });
    const b = fake(0, { Venus: 102, Mars: 300 }, true);
    const o = overlays(a, b);
    expect(o).not.toContain('naturalFit');
    expect(o).toContain('chemistry');
  });
});

describe('style fit and likes', () => {
  it('elements go fire, earth, air, water round the signs', () => {
    expect([0, 1, 2, 3, 4, 11].map(elementOf)).toEqual(['fire', 'earth', 'air', 'water', 'fire', 'water']);
  });

  it('same element, or a sorted pair', () => {
    expect(styleFit(fake(0, { Moon: 5 }), fake(0, { Moon: 125 }))).toEqual({ same: 'fire' });
    expect(styleFit(fake(0, { Moon: 95 }), fake(0, { Moon: 65 }))).toEqual({ pair: 'air-water' });
  });

  it('likes come from the Venus element, needs from the Moon element', () => {
    expect(partnerLikes(fake(0, { Venus: 35, Moon: 95 }))).toEqual({ venus: 'earth', moon: 'water' });
  });
});

describe('Ezharai Sani overlap', () => {
  it('two people born the same day overlap; the stretch never starts before today', async () => {
    const eph = await getEphemeris();
    const place = { name: 'Chennai', latitude: 13.0878, longitude: 80.2785, timeZone: 'Asia/Kolkata' };
    const input = {
      gender: 'male' as const,
      local: { year: 1990, month: 3, day: 14, hour: 6, minute: 35 },
      place,
    };
    const a = computeChart(input, DEFAULT_SETTINGS, eph);
    const b = computeChart({ ...input, gender: 'female' }, DEFAULT_SETTINGS, eph);
    const now = a.time.jdUt + 365.25 * 30;
    const o = saturnOverlap(a, b, eph, now);
    expect(o.length).toBeGreaterThan(0);
    for (const [s, e] of o) {
      expect(s).toBeGreaterThanOrEqual(now);
      expect(e).toBeGreaterThan(s);
    }
  });

  it('a different Moon sign six signs away shares no Ezharai Sani years', async () => {
    const eph = await getEphemeris();
    const place = { name: 'Chennai', latitude: 13.0878, longitude: 80.2785, timeZone: 'Asia/Kolkata' };
    const a = computeChart(
      { gender: 'male', local: { year: 1990, month: 3, day: 14, hour: 6, minute: 35 }, place },
      DEFAULT_SETTINGS,
      eph,
    );
    const moonA = a.planets.find((p) => p.id === 'Moon')!.rasi;
    // Search March 1990 for a day whose Moon is six signs from a's: Saturn cannot be within one sign
    // of both Moons at once, so the two Ezharai Sanis never meet.
    for (let day = 1; day <= 28; day++) {
      const b = computeChart(
        { gender: 'female', local: { year: 1990, month: 3, day, hour: 12, minute: 0 }, place },
        DEFAULT_SETTINGS,
        eph,
      );
      if (b.planets.find((p) => p.id === 'Moon')!.rasi === (moonA + 6) % 12) {
        expect(saturnOverlap(a, b, eph, a.time.jdUt)).toEqual([]);
        return;
      }
    }
    throw new Error('no opposite-Moon day found');
  });
});
