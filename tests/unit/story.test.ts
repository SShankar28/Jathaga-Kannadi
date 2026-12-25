/**
 * story.test.ts – "Your story" as the guidebook's Part 9 wants it: rendered for many charts in all
 * three languages, no graham, dasa, lagnam or house names, no missing wording, the family topics left
 * out for a child, and past periods that are really past and spread apart.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterAll, describe, expect, it, vi } from 'vitest';
import { computeChart } from '../../src/engine/chart';
import { DEFAULT_SETTINGS } from '../../src/engine/settings';
import { jdFromUtc } from '../../src/engine/time';
import type { BirthInput } from '../../src/engine/types';
import glossary from '../../src/i18n/glossary.json';
import type { Lang } from '../../src/i18n/t';
import { mainTheme, mergeSpans, pastChecks } from '../../src/rules/reading/story';
import { computeTimeline, marriagePeriods } from '../../src/rules/reading/timeline';
import { TOPICS, topicVerdict, weakestGraha, type TopicId } from '../../src/rules/reading/topics';
import { StoryView } from '../../src/ui/components/StoryView';
import { I18nProvider } from '../../src/ui/i18nContext';
import { getEphemeris } from './helpers';

const NOW = jdFromUtc(2026, 12, 1, 0, 0, 0);
const chennai = { name: 'Chennai', latitude: 13.0878, longitude: 80.2785, timeZone: 'Asia/Kolkata' };
/** Births spread over years, months and hours, so that many signs, stars and periods come up. */
const births: BirthInput[] = Array.from({ length: 36 }, (_, i) => ({
  gender: i % 2 ? 'male' : 'female',
  local: {
    year: 1958 + i,
    month: 1 + ((i * 5) % 12),
    day: 1 + ((i * 11) % 28),
    hour: (i * 7) % 24,
    minute: (i * 13) % 60,
  },
  place: chennai,
}));
const child: BirthInput = { ...births[0], local: { year: 2018, month: 3, day: 14, hour: 9, minute: 10 } };

const NAMES: Record<Lang, RegExp> = {
  en: /\b(Sun|Moon|Mars|Mercury|Jupiter|Venus|Saturn|Rahu|Ketu|lagnam?|dasa|bhukti|yogam?|dosham|\d(?:st|nd|rd|th) house)\b/i,
  ta: /சூரியன்|சந்திரன்|செவ்வாய்|புதன்|சுக்கிரன்|சனி(?!க்கிழமை)|ராகு|கேது|லக்ன|தசை|புக்தி|தோஷம்|-ஆம் வீடு/,
  tanglish:
    /\b(Sooriyan|Suriyan|Chandhiran|Sevvai|Sevvaai|Budhan|Sukkiran|Sani|Raagu|Rahu|Kedhu|Ketu|lagnam?|laknam|dasa|thasai|bhukti|bukthi|dhosham|dosham)\b/i,
};
// Star names are not graham names: the person knows their natchathiram.
const STARS = Object.entries(glossary.terms)
  .filter(([k]) => k.startsWith('nakshatra.'))
  .map(([, v]) => v);

const text = async (input: BirthInput, lang: Lang) => {
  vi.stubGlobal('localStorage', { getItem: () => lang, setItem: () => {} });
  const eph = await getEphemeris();
  const chart = computeChart(input, DEFAULT_SETTINGS, eph);
  const html = renderToStaticMarkup(
    createElement(I18nProvider, null, createElement(StoryView, { chart, eph, nowJd: NOW })),
  );
  return html.replace(/<[^>]+>/g, '\n');
};

afterAll(() => {
  vi.unstubAllGlobals();
});

// Every chart is computed in full, which is slow when the whole suite runs at once.
describe('Your story', { timeout: 180_000 }, () => {
  for (const lang of ['en', 'ta', 'tanglish'] as const)
    it(`uses no graham, dasa, lagnam or house names and has all its wording (${lang})`, async () => {
      const bad = new Set<string>();
      for (const input of births) {
        const out = await text(input, lang);
        for (const line of out.split('\n')) {
          const clean = STARS.reduce((l, s) => l.replaceAll(s[lang], ''), line);
          if (NAMES[lang].test(clean)) bad.add(line.slice(0, 200));
          expect(line).not.toMatch(/\b(story|pred|life|guide|temp)\.[a-zA-Z]|\{[a-z]+\}|undefined/);
        }
      }
      expect([...bad]).toEqual([]);
    });

  it('leaves out love, partner, marriage, children and the business timeline for a child', async () => {
    const adult = await text(births[30], 'en');
    const young = await text(child, 'en');
    for (const heading of ['Love life', 'How you may meet', 'Spouse and marriage', 'Business timeline']) {
      expect(adult).toContain(heading);
      expect(young).not.toContain(heading);
    }
    expect(young).toContain('Studies');
  });

  it('judges every topic and finds a weakest graham for every chart', async () => {
    const eph = await getEphemeris();
    const seen = new Set<string>();
    for (const input of births) {
      const chart = computeChart(input, DEFAULT_SETTINGS, eph);
      for (const id of Object.keys(TOPICS) as TopicId[]) {
        expect(TOPICS[id].houses.every((h) => h >= 1 && h <= 12)).toBe(true);
        seen.add(topicVerdict(chart, id));
      }
      expect(['Rahu', 'Ketu']).not.toContain(weakestGraha(chart));
    }
    expect([...seen].sort()).toEqual(['good', 'hard', 'mixed']);
  });

  it('offers marriage times ahead only, inside the ages looked at', async () => {
    const eph = await getEphemeris();
    let found = 0;
    for (const input of births) {
      const chart = computeChart(input, DEFAULT_SETTINGS, eph);
      const windows = marriagePeriods(chart, eph, computeTimeline(chart, NOW));
      expect(windows.length).toBeLessThanOrEqual(3);
      for (const w of windows) {
        expect(w.endJdUt).toBeGreaterThan(NOW);
        expect(w.startAge).toBeLessThan(40);
        expect(w.endAge).toBeGreaterThan(18);
        found++;
      }
    }
    expect(found).toBeGreaterThan(0);
  });

  it('joins periods that touch or overlap', () => {
    const p = (startJdUt: number, endJdUt: number) => ({ startJdUt, endJdUt });
    expect(mergeSpans([p(30, 40), p(10, 20), p(15, 18), p(20, 25)])).toEqual([p(10, 25), p(30, 40)]);
  });

  it('asks about past periods only, oldest first and apart', async () => {
    const eph = await getEphemeris();
    for (const input of births) {
      const chart = computeChart(input, DEFAULT_SETTINGS, eph);
      const past = pastChecks(computeTimeline(chart, NOW));
      expect(past.length).toBeLessThanOrEqual(3);
      for (let i = 0; i < past.length; i++) {
        expect(past[i].endJdUt).toBeLessThanOrEqual(NOW);
        expect(past[i].age).toBeGreaterThanOrEqual(6);
        if (i) expect(past[i].startJdUt - past[i - 1].startJdUt).toBeGreaterThan(2.9 * 365);
      }
      expect(['laterRise', 'earlyEase', 'steadyGood', 'steadyEffort', 'balanced']).toContain(
        mainTheme(computeTimeline(chart, NOW)).theme,
      );
    }
  });
});
