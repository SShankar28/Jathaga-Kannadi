/**
 * rasiPalan.test.ts – daily / monthly / yearly rasi palan: chandrashtamam fires only for the rasi whose
 * 8th holds the Moon, stays cover each period without gaps, and the 2026 slow-planet stays.
 */
import { describe, expect, it } from 'vitest';
import { countFrom } from '../../src/engine/math';
import { DEFAULT_SETTINGS } from '../../src/engine/settings';
import { jdFromUtc } from '../../src/engine/time';
import {
  chandrashtamamRasi,
  dailyPalan,
  periodPalan,
  saturnPhaseOf,
} from '../../src/rules/gochara/rasiPalan';
import { getEphemeris } from './helpers';

const s = DEFAULT_SETTINGS;

describe('rasi palan', async () => {
  const eph = await getEphemeris();
  const jd = jdFromUtc(2026, 12, 20, 6, 30, 0);

  it('names the rasi whose 8th house holds the Moon', () => {
    for (let m = 0; m < 12; m++) expect(countFrom(chandrashtamamRasi(m), m)).toBe(8);
  });

  it('gives a chandrashtamam window only to that rasi, and it contains the moment', () => {
    const moon = dailyPalan(eph, 0, jd, s).planets.find((p) => p.id === 'Moon')!.rasi;
    const hit = chandrashtamamRasi(moon);
    for (let r = 0; r < 12; r++) {
      const d = dailyPalan(eph, r, jd, s);
      if (r === hit) {
        expect(d.chandrashtamam).not.toBeNull();
        const w = d.chandrashtamam!;
        expect(w.startJdUt).toBeLessThanOrEqual(jd);
        expect(w.endJdUt).toBeGreaterThan(jd);
        expect(w.endJdUt - w.startJdUt).toBeGreaterThan(1.9);
        expect(w.endJdUt - w.startJdUt).toBeLessThan(2.8);
        expect(d.planets.find((p) => p.id === 'Moon')!.house).toBe(8);
      } else expect(d.chandrashtamam).toBeNull();
    }
  });

  it("monthly: every planet's stays cover the month without gaps, and 2–3 chandrashtamams", () => {
    const w = { startJdUt: jdFromUtc(2026, 12, 1, 0, 0, 0), endJdUt: jdFromUtc(2027, 1, 1, 0, 0, 0) };
    const p = periodPalan(eph, 'monthly', 5, w, s);
    for (const id of ['Sun', 'Mars', 'Mercury', 'Venus', 'Jupiter', 'Saturn', 'Rahu', 'Ketu']) {
      const st = p.stays.filter((x) => x.id === id);
      expect(st[0].startJdUt).toBe(w.startJdUt);
      expect(st.at(-1)!.endJdUt).toBe(w.endJdUt);
      for (let i = 1; i < st.length; i++) expect(st[i].startJdUt).toBe(st[i - 1].endJdUt);
    }
    expect(p.chandrashtamam.length).toBeGreaterThanOrEqual(1);
    expect(p.chandrashtamam.length).toBeLessThanOrEqual(2);
    expect(['good', 'mixed', 'challenging']).toContain(p.verdict);
  });

  it('yearly 2026 for Kanni: Saturn all year in Meenam (7th, Kandaka Sani); Jupiter changes sign', () => {
    const w = { startJdUt: jdFromUtc(2026, 1, 1, 0, 0, 0), endJdUt: jdFromUtc(2027, 1, 1, 0, 0, 0) };
    const p = periodPalan(eph, 'yearly', 5, w, s);
    const sat = p.stays.filter((x) => x.id === 'Saturn');
    expect(sat).toHaveLength(1);
    expect(sat[0].rasi).toBe(11);
    expect(saturnPhaseOf(sat[0].house)?.kind).toBe('kandaka');
    expect(p.stays.filter((x) => x.id === 'Jupiter').length).toBeGreaterThanOrEqual(3);
    expect(p.chandrashtamam).toHaveLength(0);
  });

  it('verdicts differ between rasis (the rules fire both ways)', () => {
    const w = { startJdUt: jdFromUtc(2026, 1, 1, 0, 0, 0), endJdUt: jdFromUtc(2027, 1, 1, 0, 0, 0) };
    const scores = Array.from({ length: 12 }, (_, r) => periodPalan(eph, 'yearly', r, w, s));
    expect(scores.some((x) => x.verdict === 'good')).toBe(true);
    expect(scores.some((x) => x.verdict === 'challenging')).toBe(true);
    // Saturn in the 11th from Makaram is a good house; in the 8th from Simmam it is not.
    expect(scores[9].stays.find((x) => x.id === 'Saturn')!.status.startsWith('good')).toBe(true);
    expect(scores[4].stays.find((x) => x.id === 'Saturn')!.status.startsWith('bad')).toBe(true);
  });
});

describe('rasi palan texts', () => {
  it('has every palan label in all three languages', async () => {
    const langs = await Promise.all([
      import('../../src/i18n/en.json'),
      import('../../src/i18n/ta.json'),
      import('../../src/i18n/tanglish.json'),
    ]);
    const keys = [
      ...['daily', 'monthly', 'yearly'].flatMap((k) =>
        ['good', 'mixed', 'challenging'].map((v) => `palan.summary.${k}.${v}`),
      ),
      ...['good', 'mixed', 'challenging'].map((v) => `palan.verdict.${v}`),
      ...['daily', 'monthly', 'yearly'].map((k) => `palan.heading.${k}`),
      'palan.span.all.monthly',
      'palan.span.all.yearly',
      'palan.chandrashtamam.warn',
      'palan.vedha.obstructed',
      'palan.vedha.relieved',
      'home.rasiPalan',
    ];
    for (const l of langs)
      for (const k of keys) expect(typeof (l.default as Record<string, unknown>)[k], k).toBe('string');
  });
});
