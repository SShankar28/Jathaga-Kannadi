import { describe, expect, it } from 'vitest';
import { computeChart } from '../../src/engine/chart';
import { DEFAULT_SETTINGS } from '../../src/engine/settings';
import type { BirthInput } from '../../src/engine/types';
import en from '../../src/i18n/en.json';
import glossary from '../../src/i18n/glossary.json';
import ta from '../../src/i18n/ta.json';
import tanglish from '../../src/i18n/tanglish.json';
import { reviewFileName } from '../../src/report/fileName';
import { buildValidationSheet, SHEET_SECTIONS } from '../../src/report/sheetRows';
import type { Finding } from '../../src/rules/chartView';
import { getEphemeris } from './helpers';

/** Every rule / table file, as "doshams/sevvai.json", "predictions/tables/ageGapBands.json" … */
const RULE_FILES = new Set(
  Object.keys(import.meta.glob('../../src/rules/**/*.json')).map((p) => p.replace('../../src/rules/', '')),
);
/** A fixed "today" (2026-12-20) so the tests do not change with the date. */
const NOW = 2461394.5;
const GLOSSARY = glossary.terms as Record<string, unknown>;
const has = (lang: Record<string, unknown>, key: string) => key in lang || key in GLOSSARY;

const births: BirthInput[] = [
  {
    gender: 'female',
    local: { year: 1990, month: 3, day: 14, hour: 6, minute: 35 },
    place: { name: 'Chennai', latitude: 13.0878, longitude: 80.2785, timeZone: 'Asia/Kolkata' },
  },
  {
    gender: 'male',
    local: { year: 1984, month: 11, day: 2, hour: 23, minute: 50 },
    place: { name: 'Kuala Lumpur', latitude: 3.139, longitude: 101.6869, timeZone: 'Asia/Kuala_Lumpur' },
  },
  {
    gender: 'male',
    local: { year: 2001, month: 1, day: 5, hour: 12, minute: 0 },
    place: { name: 'Polar', latitude: 70, longitude: 19, timeZone: 'Europe/Oslo' },
  },
];

describe('astrologer review sheet', () => {
  it.each(births.map((b) => [b.place.name, b] as const))(
    '%s: numbered rows, all sections, every text exists, refs are real files',
    async (_n, input) => {
      const eph = await getEphemeris();
      const chart = computeChart(input, DEFAULT_SETTINGS, eph);
      const rows = buildValidationSheet(chart, eph, (jd) => String(jd), NOW);
      expect(rows.map((r) => r.n)).toEqual(rows.map((_, i) => i + 1));
      expect(rows.filter((r) => r.section === 'doshams')).toHaveLength(12);
      for (const s of SHEET_SECTIONS)
        expect(
          rows.some((r) => r.section === s),
          s,
        ).toBe(true);

      const messages: Finding[] = rows.flatMap((r) => [r.label, ...r.result]);
      for (const m of messages)
        for (const [name, lang] of Object.entries({ en, ta, tanglish } as Record<
          string,
          Record<string, unknown>
        >)) {
          expect(has(lang, m.key), `${m.key} in ${name}`).toBe(true);
          for (const term of Object.values(m.terms ?? {}))
            expect(has(lang, term), `${term} in ${name}`).toBe(true);
        }

      for (const r of rows) {
        const files = [...r.ref.matchAll(/([\w/]+\.json)/g)].map((m) => m[1]).filter((f) => !f.includes('*'));
        for (const f of files) {
          const path =
            f.startsWith('tables/') || /^(ageGap|spouse|personality)\.json$/.test(f) ? `predictions/${f}` : f;
          expect(RULE_FILES.has(path), path).toBe(true);
        }
      }
    },
  );

  it('polar charts still get a KP row explaining why KP is unavailable', async () => {
    const eph = await getEphemeris();
    const rows = buildValidationSheet(computeChart(births[2], DEFAULT_SETTINGS, eph), eph, String, NOW);
    expect(rows.find((r) => r.section === 'kp')?.result[0].key).toBe('kp.error.placidus');
  });

  it('the file name has the birth date but never the name', () => {
    expect(reviewFileName({ year: 1990, month: 3, day: 4, hour: 6, minute: 5 })).toBe(
      'Jathaga-Kannadi-Review-1990-03-04',
    );
  });
});
