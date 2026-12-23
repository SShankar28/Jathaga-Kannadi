import { describe, expect, it } from 'vitest';
import { computeChart } from '../../src/engine/chart';
import { DEFAULT_SETTINGS } from '../../src/engine/settings';
import type { BirthInput, Chart, GrahaId } from '../../src/engine/types';
import en from '../../src/i18n/en.json';
import ta from '../../src/i18n/ta.json';
import tanglish from '../../src/i18n/tanglish.json';
import { computeDoshams } from '../../src/rules/doshams/detect';
import type { EvalChart, EvalPlanet } from '../../src/rules/engine/evaluator';
import { validateRuleFile } from '../../src/rules/engine/schema';
import ageGap from '../../src/rules/predictions/ageGap.json';
import { computeMarriageTiming, marriageConnections } from '../../src/rules/predictions/marriageTiming';
import personality from '../../src/rules/predictions/personality.json';
import { computePredictions, SPOUSE_RULES } from '../../src/rules/predictions/predict';
import spouse from '../../src/rules/predictions/spouse.json';
import bands from '../../src/rules/predictions/tables/ageGapBands.json';
import traits from '../../src/rules/predictions/tables/planetTraits.json';
import { getEphemeris } from './helpers';

const LANGS: Record<string, Record<string, unknown>> = { en, ta, tanglish };

describe('prediction rule files and tables', () => {
  it.each([
    ['personality.json', personality],
    ['spouse.json', spouse],
    ['ageGap.json', ageGap],
  ])('%s is valid and every text exists in all languages', (file, rules) => {
    expect(validateRuleFile(rules, file)).toEqual([]);
    for (const r of rules)
      for (const [l, d] of Object.entries(LANGS))
        expect(d[r.textKey], `${r.textKey} in ${l}`).toBeTypeOf('string');
  });

  it('every rule is pending review and names a source', () => {
    for (const r of [...personality, ...spouse, ...ageGap]) {
      expect(r.reviewStatus).toBe('pending');
      expect(r.source.length).toBeGreaterThan(10);
    }
  });

  it('the trait table covers all nine planets with known values and texts', () => {
    const allowed = {
      complexion: ['fair', 'medium', 'dark'],
      build: ['slim', 'medium', 'full'],
      height: ['short', 'medium', 'tall'],
    };
    for (const p of ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu']) {
      const row = traits.planets[p as keyof typeof traits.planets];
      for (const [dim, vals] of Object.entries(allowed)) {
        const value = row[dim as keyof typeof allowed];
        expect(vals).toContain(value);
        for (const d of Object.values(LANGS)) expect(d[`pred.look.${dim}.${value}`]).toBeTypeOf('string');
      }
      for (const t of [...row.features, ...row.character])
        for (const d of Object.values(LANGS)) expect(d[`pred.trait.${t}`], t).toBeTypeOf('string');
    }
  });

  it('every age-gap value has a band for every grade, low ≤ high', () => {
    for (const v of new Set(ageGap.map((r) => r.effect.ageGap)))
      for (const g of ['strong', 'moderate', 'mild']) {
        const [lo, hi] = bands.bands[v as keyof typeof bands.bands][g as 'strong'];
        expect(lo).toBeLessThanOrEqual(hi);
      }
  });

  it('spouse factors exist for all nine planets', () => {
    expect(new Set(SPOUSE_RULES.map((r) => r.effect.planet)).size).toBe(9);
  });
});

const CHENNAI: BirthInput = {
  gender: 'female',
  local: { year: 1990, month: 3, day: 14, hour: 6, minute: 35 },
  place: { name: 'Chennai', latitude: 13.0878, longitude: 80.2785, timeZone: 'Asia/Kolkata' },
};
async function chennai(): Promise<Chart> {
  return computeChart(CHENNAI, DEFAULT_SETTINGS, await getEphemeris());
}

describe('predictions on the Chennai chart (Meenam lagna, Moon in Kanni / Chithirai)', () => {
  it('personality: lagna Meenam, Moon Kanni, star Chithirai, lagna lord Jupiter in the 4th (kendra)', async () => {
    const p = computePredictions(await chennai()).personality;
    const ids = p.dimensions.flatMap((d) => d.values.flatMap((v) => v.matches.map((m) => m.rule.id)));
    expect(ids).toEqual(
      expect.arrayContaining(['PERS-LAGNA-11', 'PERS-MOON-5', 'PERS-STAR-13', 'PERS-LORD1-kendra']),
    );
    expect(ids).not.toContain('PERS-LORD1-dusthana');
  });

  it('spouse: the Moon (in the 7th) and Mercury (7th lord) are among the influences', async () => {
    const s = computePredictions(await chennai()).spouse;
    const planets = s.factors.dimensions.find((d) => d.dimension === 'planet')!.values.map((v) => v.value);
    expect(planets).toEqual(expect.arrayContaining(['Moon', 'Mercury', 'Jupiter']));
    // Saturn in Dhanusu aspects Kanni (its 10th) → the age-gap rule for Saturn applies.
    expect(s.ageGap.result?.values.find((v) => v.value === 'older')?.matches.map((m) => m.rule.id)).toContain(
      'AGE-SATURN-7',
    );
    expect(s.ageGap.range[0]).toBeLessThanOrEqual(s.ageGap.range[1]);
    for (const dim of ['complexion', 'build', 'height'])
      expect(s.look.dimensions.map((d) => d.dimension)).toContain(dim);
  });

  it('marriage connections, hand-checked', async () => {
    const c = marriageConnections(await chennai());
    const kinds = (id: GrahaId) => (c[id] ?? []).map((x) => x.kind + (x.house ? x.house : ''));
    expect(kinds('Moon')).toContain('house7');
    expect(kinds('Mars')).toEqual(expect.arrayContaining(['owns2', 'house11']));
    expect(kinds('Mercury')).toContain('lord7');
    expect(kinds('Saturn')).toContain('owns11');
    expect(kinds('Jupiter')).toContain('karaka');
    expect(kinds('Sun')).toContain('navLagnaLord');
  });

  it('marriage windows: delays, ages 18–45, at most 3, in time order, transits inside the window', async () => {
    const chart = await chennai();
    const eph = await getEphemeris();
    const m = computeMarriageTiming(chart, eph, computeDoshams(chart));
    // Saturn in Dhanusu aspects the Moon in Kanni, which the guidebook counts as punarphoo.
    expect(m.delays).toEqual(expect.arrayContaining(['kalathra', 'punarphoo', 'saturn7']));
    expect(m.windows.length).toBeGreaterThan(0);
    expect(m.windows.length).toBeLessThanOrEqual(3);
    for (const w of m.windows) {
      expect(w.startAge).toBeGreaterThanOrEqual(18 - 1e-9);
      expect(w.endAge).toBeLessThanOrEqual(45 + 1e-9);
      expect(w.dasaWhy.length && w.bhuktiWhy.length).toBeTruthy();
      for (const span of [w.jupiter, w.double])
        if (span) expect(span[0] >= w.startJdUt && span[1] <= w.endJdUt).toBe(true);
    }
    for (let i = 1; i < m.windows.length; i++)
      expect(m.windows[i].startJdUt).toBeGreaterThan(m.windows[i - 1].startJdUt);
  });
});

describe('every prediction rule fires on some chart and not on another (build spec §12)', () => {
  it('600 random charts, both genders', async () => {
    const { evaluateCondition } = await import('../../src/rules/engine/evaluator');
    const { ChartView } = await import('../../src/rules/chartView');
    const { dignityOf } = await import('../../src/engine/planets');
    const { navamsaRasi } = await import('../../src/engine/divisional');
    const { PERSONALITY_RULES, AGE_GAP_RULES, SELF_RULES } =
      await import('../../src/rules/predictions/predict');
    const { LIFE_RULES, FIELD_RULES } = await import('../../src/rules/predictions/life');
    const rules = [
      ...PERSONALITY_RULES,
      ...SPOUSE_RULES,
      ...AGE_GAP_RULES,
      ...LIFE_RULES,
      ...FIELD_RULES,
      ...SELF_RULES,
    ];
    const fired = new Map(rules.map((r) => [r.id, [false, false]]));
    let seed = 42;
    const rnd = () => ((seed = (seed * 48271) % 2147483647) / 2147483647) * 360;
    const ids = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu'] as const;
    for (let i = 0; i < 600; i++) {
      const pos: Record<string, number> = Object.fromEntries(ids.map((id) => [id, rnd()]));
      pos.Ketu = (pos.Rahu + 180) % 360;
      const lagna = rnd();
      const c = {
        input: { gender: i % 2 ? 'male' : 'female' },
        settings: { rahuKetuSpecialAspects: false },
        lagna: { longitude: lagna, rasi: Math.floor(lagna / 30) },
        planets: Object.entries(pos).map(([id, lon]) => ({
          id,
          longitude: lon,
          rasi: Math.floor(lon / 30),
          nakshatra: Math.floor((lon * 27) / 360),
          pada: 1,
          dignity: dignityOf(id as GrahaId, lon).dignity,
          // Every third chart has the planets other than the Sun combust, so combustion rules are exercised.
          combust: id !== 'Sun' && i % 3 === 0,
          retrograde: false,
          navamsaRasi: navamsaRasi(lon),
        })),
      } as EvalChart;
      const v = new ChartView<EvalPlanet>(c);
      for (const r of rules) fired.get(r.id)![evaluateCondition(v, r.when).ok ? 0 : 1] = true;
    }
    const never = [...fired].filter(([, [yes]]) => !yes).map(([id]) => id);
    const always = [...fired].filter(([, [, no]]) => !no).map(([id]) => id);
    expect(never, 'rules that never fire').toEqual([]);
    expect(always, 'rules that always fire').toEqual([]);
  });
});

describe('life areas and the dasa life story (Chennai, Meenam lagna) – hand-checked', () => {
  const NOW = 2461394.5; // 2026-12-20

  it('every life-area and field rule file is valid with texts in all languages', async () => {
    const { LIFE_RULES, FIELD_RULES } = await import('../../src/rules/predictions/life');
    for (const [file, rules] of [
      ['lifeAreas.json', LIFE_RULES],
      ['fields.json', FIELD_RULES],
    ] as const) {
      expect(validateRuleFile(rules, file)).toEqual([]);
      for (const r of rules)
        for (const d of Object.values(LANGS)) expect(d[r.textKey], r.textKey).toBeTypeOf('string');
    }
  });

  it('dasa lords: Mars 4 (owns 2, 9; exalted in 11), Jupiter 2.25, Saturn 0, Mercury −1.5, Venus −1.25, Ketu 2, Rahu 0.5', async () => {
    const { judgeLord } = await import('../../src/rules/predictions/lifeTimeline');
    const c = await chennai();
    const score = (id: GrahaId) => judgeLord(c, id).score;
    expect(judgeLord(c, 'Mars')).toMatchObject({ owns: [2, 9], occupies: 11, quality: 'favourable' });
    expect(score('Mars')).toBeCloseTo(4, 9);
    expect(score('Jupiter')).toBeCloseTo(2.25, 9);
    expect(score('Saturn')).toBeCloseTo(0, 9);
    expect(score('Mercury')).toBeCloseTo(-1.5, 9); // owns 4, 7 (0); in 12 (−1); combust (−0.5); Saturn's sign is neutral to it
    expect(score('Venus')).toBeCloseTo(-1.25, 9);
    expect(score('Ketu')).toBeCloseTo(2, 9);
    expect(score('Rahu')).toBeCloseTo(0.5, 9);
  });

  it('timeline: Jupiter dasa now (age 22–38), Saturn next, periods in order and past/now/future', async () => {
    const { computeTimeline } = await import('../../src/rules/predictions/lifeTimeline');
    const t = computeTimeline(await chennai(), NOW);
    expect(t.current?.dasa.lord).toBe('Jupiter');
    expect(t.current?.bhukti?.lord).toBe('Rahu');
    expect(t.next?.lord).toBe('Saturn');
    expect(t.mahadasas.map((m) => m.status)).toEqual([
      'past',
      'past',
      'current',
      'future',
      'future',
      'future',
      'future',
    ]);
    for (const g of t.goodPeriods) expect(g.endJdUt).toBeGreaterThan(NOW);
  });

  it('areas: career read from the 10th; study fields from Ketu (in the 5th) and the Moon (5th lord)', async () => {
    const { computeLife } = await import('../../src/rules/predictions/life');
    const l = computeLife(await chennai());
    expect(l.areas.map((a) => a.id)).toEqual([
      'education',
      'career',
      'wealth',
      'property',
      'family',
      'children',
      'mother',
      'father',
      'youngerSiblings',
      'elderSiblings',
      'health',
      'foreign',
      'spiritual',
    ]);
    expect(l.studyFields.planets.map((p) => p.planet)).toEqual(['Ketu', 'Moon']);
    expect(l.careerFields.planets.map((p) => p.planet)).toEqual(expect.arrayContaining(['Saturn']));
    // Career: Saturn in the 10th (Dhanusu, 32 bindus).
    expect(l.areas.find((a) => a.id === 'career')!.sav).toEqual([{ house: 10, bindus: 32, level: 'good' }]);
    const matched = (id: string) =>
      l.areas
        .find((a) => a.id === id)!
        .result.dimensions.flatMap((d) => d.values.flatMap((v) => v.matches.map((m) => m.rule.id)))
        .sort();
    // Health: lagna lord Jupiter in the 4th (kendra); the Sun (karaka, also 6th lord) in the 12th.
    expect(matched('health')).toEqual([
      'LIFE-health-H1-LORD-GOOD',
      'LIFE-health-K-Sun-DUSTHANA',
      'LIFE-health-L6-VIPARITA',
    ]);
    // Abroad: only the 4th lord Mercury in the 12th; Rahu is in the 11th, the 12th lord Saturn in the 10th (dual sign).
    expect(matched('foreign')).toEqual(['LIFE-foreign-L4-AWAY']);
    // One factor of weight 1 is below the "moderate" grade, so only a slight indication.
    expect(l.areas.find((a) => a.id === 'foreign')!.verdict).toBe('slightGood');
  });
});

describe('nature, temperament, appearance and detailed texts', () => {
  it('every detailed paragraph exists in all three languages', () => {
    const keys = [
      ...Array.from({ length: 12 }, (_, i) => `pred.lagnaDetail.${i}`),
      ...Array.from({ length: 12 }, (_, i) => `pred.moonDetail.${i}`),
      ...Array.from({ length: 27 }, (_, i) => `pred.starDetail.${i}`),
      ...['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu'].map(
        (p) => `pred.planetInLagnaDetail.${p}`,
      ),
      ...['kendra', 'trikona', 'dusthana', 'other'].map((x) => `pred.lagnaLordDetail.${x}`),
      ...[
        'fire',
        'earth',
        'air',
        'water',
        'vata',
        'pitta',
        'kapha',
        'sattva',
        'rajas',
        'tamas',
        'movable',
        'fixed',
        'dual',
      ].flatMap((v) => [`temp.detail.${v}`, `temp.value.${v}`]),
    ];
    for (const d of Object.values(LANGS)) for (const k of keys) expect(d[k], k).toBeTypeOf('string');
  });

  it('self.json is valid and its texts exist', async () => {
    const { SELF_RULES } = await import('../../src/rules/predictions/predict');
    expect(validateRuleFile(SELF_RULES, 'self.json')).toEqual([]);
    for (const r of SELF_RULES)
      for (const d of Object.values(LANGS)) expect(d[r.textKey], r.textKey).toBeTypeOf('string');
  });

  it('Chennai temperament, by hand: air 4.5 + earth 4 lead; kapha; sattva; dual', async () => {
    const { computeTemperament } = await import('../../src/rules/predictions/temperament');
    const t = computeTemperament(await chennai());
    const score = (tl: { ranked: { value: string; score: number }[] }) =>
      Object.fromEntries(tl.ranked.map((r) => [r.value, r.score]));
    // Lagna Meenam (water 3), Moon Kanni (earth 2), Sun Kumbham (air 1.5), lagna lord Jupiter in Mithunam
    // (air 1), Mars and Venus in Makaram (earth 1 + 1), Mercury in Kumbham (air 1), Jupiter (air 1),
    // Saturn in Dhanusu (fire 1).
    expect(score(t.element)).toEqual({ air: 4.5, earth: 4, water: 3, fire: 1 });
    expect(t.element.lead).toEqual(['air', 'earth']);
    // Lagna water → kapha 3, Moon earth → vata 2, lagna lord Jupiter → kapha 2; nothing in the lagna.
    expect(score(t.dosha)).toEqual({ kapha: 5, vata: 2, pitta: 0 });
    expect(t.dosha.lead).toEqual(['kapha']);
    // Jupiter sattva 3, Moon-sign lord Mercury rajas 2, Moon aspects the lagna sattva 1.
    expect(score(t.guna)).toEqual({ sattva: 4, rajas: 2, tamas: 0 });
    // Lagna and Moon in dual signs (2 + 2), Sun in a fixed sign (1).
    expect(score(t.mode)).toEqual({ dual: 4, fixed: 1, movable: 0 });
  });

  it('Chennai appearance: Jupiter (lagna lord) leads, then the Sun (navamsa lagna lord)', async () => {
    const { computePredictions } = await import('../../src/rules/predictions/predict');
    const p = computePredictions(await chennai());
    const planets = p.self.factors.dimensions
      .find((d) => d.dimension === 'planet')!
      .values.map((v) => v.value);
    expect(planets.slice(0, 2)).toEqual(['Jupiter', 'Sun']);
  });
});
