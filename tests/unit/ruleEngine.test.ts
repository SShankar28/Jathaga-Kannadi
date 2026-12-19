import { describe, expect, it } from 'vitest';
import { computeChart } from '../../src/engine/chart';
import { navamsaRasi } from '../../src/engine/divisional';
import { dignityOf } from '../../src/engine/planets';
import { DEFAULT_SETTINGS } from '../../src/engine/settings';
import type { PlanetId } from '../../src/engine/types';
import en from '../../src/i18n/en.json';
import glossary from '../../src/i18n/glossary.json';
import { ChartView } from '../../src/rules/chartView';
import {
  evaluateCondition,
  evaluateTopic,
  type EvalChart,
  type EvalPlanet,
} from '../../src/rules/engine/evaluator';
import { validateRule, validateRuleFile } from '../../src/rules/engine/schema';
import type { Condition, Rule } from '../../src/rules/engine/types';
import { getEphemeris } from './helpers';

/** Chart from sidereal longitudes; the engine works out dignity and navamsa. */
function chart(
  lagna: number,
  pos: Partial<Record<PlanetId, number>>,
  flags: Partial<Record<PlanetId, Partial<EvalPlanet>>> = {},
): EvalChart {
  const base: Record<string, number> = {
    Sun: 15,
    Moon: 75,
    Mars: 165,
    Mercury: 20,
    Jupiter: 135,
    Venus: 45,
    Saturn: 105,
    Rahu: 195,
    Ketu: 15,
  };
  return {
    input: { gender: 'female' },
    settings: { rahuKetuSpecialAspects: false },
    lagna: { longitude: lagna, rasi: Math.floor(lagna / 30) },
    planets: Object.entries({ ...base, ...pos }).map(([id, lon]) => {
      const x = (lon * 27) / 360;
      return {
        id: id as PlanetId,
        longitude: lon,
        rasi: Math.floor(lon / 30),
        nakshatra: Math.floor(x),
        pada: Math.floor((x % 1) * 4) + 1,
        dignity: dignityOf(id as PlanetId, lon).dignity,
        combust: false,
        retrograde: false,
        navamsaRasi: navamsaRasi(lon),
        ...flags[id as PlanetId],
      };
    }),
  };
}
const check = (c: EvalChart, cond: Condition) => evaluateCondition(new ChartView<EvalPlanet>(c), cond);

/** The example rule from the build spec §6.1. */
const SPEC_RULE: Rule = {
  id: 'SPOUSE-AGE-SAT-7H',
  topic: 'spouse.ageGap',
  when: {
    any: [
      { planet: 'Saturn', inHouse: 7, from: 'lagna' },
      { planet: 'Saturn', aspectsHouse: 7, from: 'lagna' },
      { planet: 'Saturn', conjunct: 'lordOf:7' },
    ],
  },
  effect: { ageGap: 'older', weight: 3 },
  strengthModifiers: ['dignity:Saturn'],
  source: 'Phaladeepika – 7th house chapter (verify)',
  reviewStatus: 'pending',
  textKey: 'pred.spouse.age.saturn7',
};

describe('rule schema', () => {
  it('accepts the example rule from the build spec', () => {
    expect(validateRule(SPEC_RULE)).toEqual([]);
  });

  it.each([
    ['unknown key', { ...SPEC_RULE, colour: 'red' }, 'unknown key'],
    ['missing source', { ...SPEC_RULE, source: undefined }, 'source'],
    [
      'two tests in one leaf',
      { ...SPEC_RULE, when: { planet: 'Saturn', inHouse: 7, exalted: true } },
      'exactly one',
    ],
    ['unknown planet', { ...SPEC_RULE, when: { planet: 'Saturnn', inHouse: 7 } }, 'unknown planet'],
    ['house 13', { ...SPEC_RULE, when: { planet: 'Saturn', inHouse: 13 } }, '1–12'],
    [
      'lagna cannot aspect',
      { ...SPEC_RULE, when: { planet: 'Lagna', aspectsHouse: 7 } },
      'cannot be used with the lagna',
    ],
    ['two effects', { ...SPEC_RULE, effect: { ageGap: 'older', looks: 'fair', weight: 3 } }, 'exactly one'],
    ['zero weight', { ...SPEC_RULE, effect: { ageGap: 'older', weight: 0 } }, 'positive'],
    ['bad modifier', { ...SPEC_RULE, strengthModifiers: ['luck:Saturn'] }, 'strength modifier'],
    ['bad review status', { ...SPEC_RULE, reviewStatus: 'ok' }, 'reviewStatus'],
    ['empty any', { ...SPEC_RULE, when: { any: [] } }, 'non-empty'],
  ])('rejects %s', (_name, rule, message) => {
    expect(validateRule(rule).join(' ')).toContain(message);
  });

  it('catches duplicate ids in a file', () => {
    expect(validateRuleFile([SPEC_RULE, SPEC_RULE], 'x.json').join(' ')).toContain('duplicate id');
  });
});

describe('conditions (Mesham lagna, so the 7th house is Thulam and its lord is Venus)', () => {
  it('inHouse counts from lagna, Moon or Venus', () => {
    const c = chart(5, { Saturn: 190, Moon: 75, Venus: 45 });
    expect(check(c, { planet: 'Saturn', inHouse: 7 }).ok).toBe(true);
    expect(check(c, { planet: 'Saturn', inHouse: 5, from: 'moon' }).ok).toBe(true); // Mithunam → Thulam = 5
    expect(check(c, { planet: 'Saturn', inHouse: 6, from: 'venus' }).ok).toBe(true); // Rishabam → Thulam = 6
    expect(check(c, { planet: 'Saturn', inHouse: [1, 2] }).facts[0]).toMatchObject({
      key: 'rule.fact.inHouse',
      nums: { house: 7 },
    });
  });

  it('lordOf:7 resolves to Venus and says so in the fact', () => {
    const r = check(chart(5, { Venus: 220 }), { planet: 'lordOf:7', inHouse: 8 });
    expect(r.ok).toBe(true);
    expect(r.facts[0]).toMatchObject({
      key: 'rule.fact.inHouse.lord',
      nums: { planetLord: 7, house: 8 },
      terms: { planet: 'planet.Venus' },
    });
  });

  it('aspects use each planet’s own aspects (Saturn 3/7/10)', () => {
    // Saturn in Simmam: its 3rd is Thulam = the 7th house.
    expect(check(chart(5, { Saturn: 135 }), { planet: 'Saturn', aspectsHouse: 7 }).ok).toBe(true);
    // Saturn in Kadagam: 3rd Kanni, 7th Magaram, 10th Mesham – not Thulam.
    expect(check(chart(5, { Saturn: 105 }), { planet: 'Saturn', aspectsHouse: 7 }).ok).toBe(false);
    expect(check(chart(5, { Saturn: 135 }), { house: 7, aspectedBy: 'Saturn' }).ok).toBe(true);
    expect(check(chart(5, { Saturn: 135, Venus: 195 }), { planet: 'Venus', aspectedBy: 'Saturn' }).ok).toBe(
      true,
    );
  });

  it('conjunct means the same rasi; a planet is never conjunct itself', () => {
    expect(check(chart(5, { Saturn: 50, Venus: 45 }), { planet: 'Saturn', conjunct: 'lordOf:7' }).ok).toBe(
      true,
    );
    expect(check(chart(5, { Saturn: 80, Venus: 45 }), { planet: 'Saturn', conjunct: 'Venus' }).ok).toBe(
      false,
    );
    const self = check(chart(5, {}), { planet: 'Venus', conjunct: 'lordOf:7' });
    expect(self.ok).toBe(false);
    expect(self.facts[0].key).toBe('rule.fact.samePlanet');
  });

  it('dignity, retrograde, combust, nakshatra, navamsa, degree', () => {
    const c = chart(5, { Saturn: 200 }, { Mercury: { retrograde: true, combust: true } }); // Saturn exalted in Thulam
    expect(check(c, { planet: 'Saturn', exalted: true }).ok).toBe(true);
    expect(check(c, { planet: 'Saturn', debilitated: true }).ok).toBe(false);
    expect(check(c, { planet: 'Mercury', retrograde: true }).ok).toBe(true);
    expect(check(c, { planet: 'Mercury', combust: true }).ok).toBe(true);
    expect(check(c, { planet: 'Saturn', nakshatra: 15 }).ok).toBe(true); // 200° = 15 × 13°20′: the start of Visakam
    expect(check(c, { planet: 'Saturn', degreeRange: [19, 21] }).ok).toBe(true);
  });

  it('kendra / trikona / dusthana from another point', () => {
    const c = chart(5, { Jupiter: 165, Moon: 75 }); // Moon Mithunam, Jupiter Kanni = 4th from Moon
    expect(check(c, { planet: 'Jupiter', kendraFrom: 'Moon' }).ok).toBe(true);
    expect(check(c, { planet: 'Jupiter', trikonaFrom: 'Moon' }).ok).toBe(false);
    expect(check(c, { planet: 'Jupiter', dusthanaFrom: 'Lagna' }).ok).toBe(true); // Kanni = 6th from Mesham
  });

  it('lagna tests', () => {
    const c = chart(5, {});
    expect(check(c, { planet: 'Lagna', inRasi: 0 }).ok).toBe(true);
    expect(check(c, { planet: 'Lagna', nakshatra: 0 }).ok).toBe(true);
    expect(check(c, { planet: 'Lagna', navamsaRasi: 1 }).ok).toBe(true); // 5° Mesham = 2nd navamsa = Rishabam
  });

  it('all / any / not keep the facts that decided the result', () => {
    const c = chart(5, { Saturn: 190, Mars: 300 });
    const all = check(c, {
      all: [
        { planet: 'Saturn', inHouse: 7 },
        { planet: 'Mars', inHouse: 7 },
      ],
    });
    expect(all.ok).toBe(false);
    expect(all.facts).toHaveLength(1); // only the failing part
    expect(all.facts[0].terms?.planet).toBe('planet.Mars');
    const any = check(c, {
      any: [
        { planet: 'Saturn', inHouse: 7 },
        { planet: 'Mars', inHouse: 7 },
      ],
    });
    expect(any.ok).toBe(true);
    expect(any.facts[0].terms?.planet).toBe('planet.Saturn');
    expect(check(c, { not: { planet: 'Mars', inHouse: 7 } }).ok).toBe(true);
  });
});

describe('gender, house rasi, navamsa houses and Darakaraka', () => {
  it('gender test', () => {
    expect(check(chart(5, {}), { gender: 'female' })).toEqual({
      ok: true,
      facts: [{ key: 'rule.fact.gender.female' }],
    });
    expect(check(chart(5, {}), { gender: 'male' }).ok).toBe(false);
  });

  it('house rasi: Mesham lagna → 7th is Thulam (6)', () => {
    expect(check(chart(5, {}), { house: 7, rasi: 6 }).ok).toBe(true);
    expect(check(chart(5, {}), { house: 7, rasi: [0, 1] }).ok).toBe(false);
  });

  it('navamsa houses count navamsa rasis from the navamsa lagna', () => {
    // Lagna 5° Mesham → navamsa Rishabam (1); its 7th is Viruchigam (7).
    // Moon 1° Thulam: Thulam's navamsas start from Thulam → Thulam (6).
    // Jupiter 7° Rishabam: 3rd navamsa, counted from Magaram → Meenam (11).
    const c = chart(5, { Moon: 181, Jupiter: 37 });
    expect(check(c, { planet: 'Moon', inHouse: 6, from: 'navamsa' }).ok).toBe(true); // Rishabam → Thulam = 6
    expect(check(c, { planet: 'Jupiter', inHouse: 11, from: 'navamsa' }).ok).toBe(true); // Rishabam → Meenam = 11
    expect(check(c, { house: 6, from: 'navamsa', occupiedBy: 'Moon' }).ok).toBe(true);
    expect(check(c, { house: 7, from: 'navamsa', rasi: 7 }).ok).toBe(true);
  });

  it('Darakaraka is the lowest degree within its rasi among Sun–Saturn (Rahu ignored)', () => {
    // Degrees in rasi: Sun 15, Moon 15, Mars 15, Mercury 20, Jupiter 15, Venus 2, Saturn 15, Rahu 0.5.
    const c = chart(5, { Venus: 32, Rahu: 180.5, Ketu: 0.5 });
    expect(check(c, { planet: 'Venus', darakaraka: true })).toMatchObject({
      ok: true,
      facts: [{ key: 'rule.fact.darakaraka', nums: { deg: 2 } }],
    });
    expect(check(c, { planet: 'Saturn', darakaraka: true }).facts[0]).toMatchObject({
      key: 'rule.fact.darakaraka.no',
      terms: { other: 'planet.Venus' },
    });
  });

  it('schema accepts the new tests and refuses navamsa with other tests', () => {
    expect(validateRule({ ...SPEC_RULE, when: { gender: 'male' } })).toEqual([]);
    expect(validateRule({ ...SPEC_RULE, when: { house: 7, rasi: 6 } })).toEqual([]);
    expect(validateRule({ ...SPEC_RULE, when: { planet: 'Venus', darakaraka: true } })).toEqual([]);
    expect(validateRule({ ...SPEC_RULE, when: { planet: 'Venus', inHouse: 7, from: 'navamsa' } })).toEqual(
      [],
    );
    expect(
      validateRule({ ...SPEC_RULE, when: { planet: 'Venus', aspectsHouse: 7, from: 'navamsa' } })[0],
    ).toMatch(/navamsa/);
    expect(validateRule({ ...SPEC_RULE, when: { gender: 'other' } })[0]).toMatch(/gender/);
  });
});

describe('topics: weighting, cancelling, grading', () => {
  const rule = (
    id: string,
    cond: Condition,
    value: string,
    weight: number,
    extra: Partial<Rule> = {},
  ): Rule => ({
    id,
    topic: 'spouse.ageGap',
    when: cond,
    effect: { ageGap: value, weight },
    source: 'test',
    reviewStatus: 'pending',
    textKey: 'x',
    ...extra,
  });

  it('exalted Saturn in the 7th: weight 3 × 1.5 = 4.5 → moderate "older"', () => {
    const r = evaluateTopic(chart(5, { Saturn: 200 }), [SPEC_RULE], 'spouse.ageGap');
    const d = r.dimensions[0];
    expect(d.leading?.value).toBe('older');
    expect(d.leading?.total).toBeCloseTo(4.5);
    expect(d.grade).toBe('moderate');
    expect(d.leading?.matches[0].modifiers[0]).toMatchObject({
      key: 'rule.mod.dignity',
      raw: { factor: '×1.5' },
    });
  });

  it('opposite values cancel; close totals grade as mixed', () => {
    const rules = [
      rule('a', { planet: 'Saturn', inHouse: 7 }, 'older', 3),
      rule('b', { planet: 'Mercury', inHouse: 7 }, 'younger', 2),
      rule('c', { planet: 'Mars', inHouse: 7 }, 'younger', 5),
    ];
    const c = chart(5, { Saturn: 190, Mercury: 195, Mars: 300 }); // Mars not in the 7th
    const d = evaluateTopic(c, rules, 'spouse.ageGap').dimensions[0];
    expect(d.leading).toMatchObject({ value: 'older', total: 3, net: 1 });
    expect(d.grade).toBe('mixed'); // 2 ≥ 0.6 × 3
    const r2 = evaluateTopic(c, rules, 'spouse.ageGap');
    expect(r2.notMatched.map((x) => x.rule.id)).toEqual(['c']);
  });

  it('combust key planet weakens the rule; rejected rules are skipped', () => {
    const rules = [
      rule('a', { planet: 'Mercury', inHouse: 1 }, 'younger', 4, { strengthModifiers: ['combust:Mercury'] }),
      rule('b', { planet: 'Mercury', inHouse: 1 }, 'younger', 9, { reviewStatus: 'rejected' }),
    ];
    const d = evaluateTopic(chart(5, { Mercury: 20 }, { Mercury: { combust: true } }), rules, 'spouse.ageGap')
      .dimensions[0];
    expect(d.leading?.total).toBeCloseTo(2.8);
    expect(d.grade).toBe('mild');
  });

  it('a strength provider (Shadbala, later) scales within ×0.5–×1.5', () => {
    const r = rule('a', { planet: 'Saturn', inHouse: 7 }, 'older', 4, {
      strengthModifiers: ['shadbala:Saturn'],
    });
    const total = (ratio: number) =>
      evaluateTopic(chart(5, { Saturn: 190 }), [r], 'spouse.ageGap', () => ratio).dimensions[0].leading!
        .total;
    expect(total(1.2)).toBeCloseTo(4.8);
    expect(total(3)).toBeCloseTo(6);
    expect(total(0.1)).toBeCloseTo(2);
  });
});

describe('real chart', () => {
  it('Chennai 1990 (Meenam lagna): Saturn in Dhanusu aspects the 7th, Kanni, by its 10th aspect', async () => {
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
    const d = evaluateTopic(c, [SPEC_RULE], 'spouse.ageGap').dimensions[0];
    expect(d.leading?.value).toBe('older');
    expect(d.leading?.matches[0].facts.map((f) => f.key)).toEqual(['rule.fact.aspectsHouse']);
  });
});

describe('every sentence the engine can produce exists', () => {
  it('fuzzes 300 charts over every test type and checks all keys and terms', () => {
    const conds: Condition[] = [
      { planet: 'Saturn', inHouse: 7 },
      { planet: 'lordOf:7', inHouse: 7, from: 'moon' },
      { house: 7, occupiedBy: 'lordOf:1' },
      { planet: 'Venus', inRasi: 6 },
      { planet: 'lordOf:5', inRasi: 6 },
      { planet: 'Mars', aspectsHouse: [7, 8] },
      { planet: 'lordOf:2', aspectsHouse: 7, from: 'venus' },
      { house: 7, aspectedBy: 'Jupiter' },
      { house: 7, aspectedBy: 'lordOf:9' },
      { planet: 'Venus', aspectedBy: 'Saturn' },
      { planet: 'lordOf:7', aspectedBy: 'lordOf:2' },
      { planet: 'Saturn', conjunct: 'Moon' },
      { planet: 'lordOf:7', conjunct: 'lordOf:7' },
      { planet: 'Venus', conjunct: 'lordOf:7' },
      { planet: 'Jupiter', exalted: true },
      { planet: 'lordOf:7', ownSign: true },
      { planet: 'Mercury', retrograde: true },
      { planet: 'lordOf:3', retrograde: true },
      { planet: 'Mercury', combust: true },
      { planet: 'lordOf:4', combust: true },
      { planet: 'Moon', nakshatra: 3 },
      { planet: 'lordOf:6', nakshatra: 3 },
      { planet: 'Venus', navamsaRasi: 2 },
      { planet: 'lordOf:8', navamsaRasi: 2 },
      { planet: 'Jupiter', kendraFrom: 'Moon' },
      { planet: 'lordOf:10', trikonaFrom: 'Lagna' },
      { planet: 'Mars', dusthanaFrom: 'lordOf:1' },
      { planet: 'Sun', degreeRange: [0, 10] },
      { planet: 'lordOf:11', degreeRange: [0, 10] },
      { planet: 'Lagna', inRasi: 3 },
      { planet: 'Lagna', nakshatra: 3 },
      { planet: 'Lagna', navamsaRasi: 3 },
      { planet: 'Lagna', degreeRange: [0, 5] },
      { gender: 'female' },
      { house: 7, rasi: [6, 7] },
      { house: 7, from: 'navamsa', occupiedBy: 'Venus' },
      { planet: 'lordOf:7', inHouse: 7, from: 'navamsa' },
      { planet: 'Saturn', darakaraka: true },
      { planet: 'lordOf:7', darakaraka: true },
    ];
    const keys = new Set<string>();
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 360;
    for (let i = 0; i < 300; i++) {
      const ids: PlanetId[] = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu'];
      const pos = Object.fromEntries(ids.map((id) => [id, rnd()])) as Record<PlanetId, number>;
      pos.Ketu = (pos.Rahu + 180) % 360;
      const c = chart(rnd(), pos, { Mercury: { retrograde: i % 2 === 0, combust: i % 3 === 0 } });
      for (const cond of conds)
        for (const f of check(c, cond).facts) {
          keys.add(f.key);
          Object.values(f.terms ?? {}).forEach((t) => keys.add(t));
        }
    }
    const known = new Set([...Object.keys(en), ...Object.keys(glossary.terms)]);
    expect([...keys].filter((k) => !known.has(k))).toEqual([]);
    expect(keys.size).toBeGreaterThan(40);
  });
});
