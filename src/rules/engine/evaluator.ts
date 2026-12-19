/**
 * evaluator.ts – checks prediction rules against a chart (build spec §6.2).
 *
 * 1. Evaluate every rule of a topic. Each check records a plain FACT about the chart (true either way),
 *    so the "Why?" panel can say exactly what was seen.
 * 2. Weight each matched rule: base weight × strength modifiers (dignity, combustion; Shadbala when a
 *    strength provider is passed in – Phase 3 step 4).
 * 3. Aggregate per dimension: values add up; a value's opposite (config.json) is subtracted.
 * 4. Grade strong | moderate | mild | mixed, keeping every reason (fact, rule, source).
 */
import { countFrom } from '../../engine/math';
import { navamsaRasi as navamsaOf } from '../../engine/divisional';
import { nakshatraOf } from '../../engine/nakshatra';
import type { Dignity, PlanetId } from '../../engine/types';
import {
  ChartView,
  planetTerm,
  rasiTerm,
  round1,
  type BasePlanet,
  type Finding,
  type RuleChart,
} from '../chartView';
import config from './config.json';
import type { Condition, From, HouseLeaf, PlanetLeaf, PointRef, Rule } from './types';

const KARAKA_PLANETS: PlanetId[] = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn'];

/** Jaimini Darakaraka: of Sun–Saturn, the planet with the lowest degree within its rasi. */
export function darakarakaOf(v: View): { id: PlanetId; deg: number } {
  return KARAKA_PLANETS.map((id) => ({ id, deg: v.p(id).longitude % 30 })).reduce((a, b) =>
    b.deg < a.deg ? b : a,
  );
}

export interface EvalPlanet extends BasePlanet {
  dignity: Dignity;
  combust: boolean;
  retrograde: boolean;
  navamsaRasi: number;
}
export type EvalChart = RuleChart<EvalPlanet>;
type View = ChartView<EvalPlanet>;

/** Optional extra strength source, e.g. Shadbala ratio (1 = required strength). */
export type StrengthProvider = (id: PlanetId) => number | undefined;

export interface ConditionResult {
  ok: boolean;
  /** Facts about the chart that decided the result. */
  facts: Finding[];
}

export interface RuleMatch {
  rule: Rule;
  dimension: string;
  value: string;
  baseWeight: number;
  factor: number;
  score: number;
  facts: Finding[];
  modifiers: Finding[];
}

export type Grade = 'strong' | 'moderate' | 'mild' | 'mixed';

export interface ValueTotal {
  value: string;
  total: number;
  /** Total minus its opposite's total (equals total when it has no opposite). */
  net: number;
  matches: RuleMatch[];
}

export interface DimensionResult {
  dimension: string;
  values: ValueTotal[];
  /** The value with the highest net score, or null when nothing matched. */
  leading: ValueTotal | null;
  grade: Grade | null;
}

export interface TopicResult {
  topic: string;
  dimensions: DimensionResult[];
  /** Rules that were checked but did not apply, with the facts that decided it. */
  notMatched: { rule: Rule; facts: Finding[] }[];
}

const KENDRA = [1, 4, 7, 10];
const TRIKONA = [1, 5, 9];
const DUSTHANA = [6, 8, 12];
const fromTerm = (f: From) => `rule.from.${f}`;
const asList = <T>(x: T | T[]): T[] => (Array.isArray(x) ? x : [x]);

// ---------- resolving references ----------

function resolve(v: View, ref: PointRef): PlanetId | 'Lagna' {
  const m = /^lordOf:(\d+)$/.exec(ref);
  return m ? v.lordOf(Number(m[1])) : (ref as PlanetId | 'Lagna');
}

/** Glossary key naming a reference: "Saturn", "the lagnam", or "Venus (7th lord)". */
function refTerm(v: View, ref: PointRef): Record<string, string> {
  const id = resolve(v, ref);
  return { name: id === 'Lagna' ? 'rule.lagna' : planetTerm(id) };
}

function refName(
  v: View,
  ref: PointRef,
  key: string,
): { terms: Record<string, string>; nums: Record<string, number> } {
  const m = /^lordOf:(\d+)$/.exec(ref);
  const id = resolve(v, ref);
  return {
    terms: { [key]: id === 'Lagna' ? 'rule.lagna' : planetTerm(id) },
    nums: m ? { [`${key}Lord`]: Number(m[1]) } : {},
  };
}

function rasiOfRef(v: View, id: PlanetId | 'Lagna'): number {
  return id === 'Lagna' ? v.lagnaRasi : v.p(id).rasi;
}

function originRasi(v: View, from: From = 'lagna'): number {
  if (from === 'navamsa') return navamsaOf(v.lagnaLongitude);
  if (from === 'moon') return v.p('Moon').rasi;
  if (from === 'venus') return v.p('Venus').rasi;
  return v.lagnaRasi;
}

/** Fact key for a named planet: lordOf refs get "(lord of N)" via a separate key. */
function subjectFact(
  v: View,
  ref: PointRef,
): { terms: Record<string, string>; nums: Record<string, number>; lord: boolean } {
  const r = refName(v, ref, 'planet');
  return { ...r, lord: ref.startsWith('lordOf:') };
}

function fact(
  key: string,
  subject: ReturnType<typeof subjectFact>,
  extra: Omit<Finding, 'key'> = {},
): Finding {
  return {
    key: subject.lord ? `${key}.lord` : key,
    nums: { ...subject.nums, ...extra.nums },
    terms: { ...subject.terms, ...extra.terms },
    raw: extra.raw,
  };
}

// ---------- conditions ----------

export function evaluateCondition(v: View, c: Condition): ConditionResult {
  if ('all' in c) {
    const rs = c.all.map((x) => evaluateCondition(v, x));
    const ok = rs.every((r) => r.ok);
    return { ok, facts: rs.filter((r) => r.ok === ok).flatMap((r) => r.facts) };
  }
  if ('any' in c) {
    const rs = c.any.map((x) => evaluateCondition(v, x));
    const ok = rs.some((r) => r.ok);
    return { ok, facts: rs.filter((r) => r.ok === ok).flatMap((r) => r.facts) };
  }
  if ('not' in c) {
    const r = evaluateCondition(v, c.not);
    return { ok: !r.ok, facts: r.facts };
  }
  if ('gender' in c) {
    const ok = v.gender === c.gender;
    return { ok, facts: [{ key: `rule.fact.gender.${v.gender}` }] };
  }
  if ('house' in c) return houseLeaf(v, c);
  return planetLeaf(v, c);
}

function houseLeaf(v: View, c: HouseLeaf): ConditionResult {
  const from = c.from ?? 'lagna';
  const rasi = (originRasi(v, from) + c.house - 1) % 12;
  const where = { nums: { house: c.house }, terms: { from: fromTerm(from), rasi: rasiTerm(rasi) } };
  if (c.rasi !== undefined)
    return { ok: asList(c.rasi).includes(rasi), facts: [{ key: 'rule.fact.houseRasi', ...where }] };
  if (c.aspectedBy !== undefined) {
    const id = resolve(v, c.aspectedBy) as PlanetId;
    const ok = v.aspects(id, rasi);
    const who = refName(v, c.aspectedBy, 'planet');
    return {
      ok,
      facts: [
        {
          key: `rule.fact.houseAspected${ok ? '' : '.no'}${c.aspectedBy.startsWith('lordOf:') ? '.lord' : ''}`,
          nums: { ...where.nums, ...who.nums },
          terms: { ...where.terms, ...who.terms },
        },
      ],
    };
  }
  const id = resolve(v, c.occupiedBy!) as PlanetId;
  const ok = (from === 'navamsa' ? v.p(id).navamsaRasi : v.p(id).rasi) === rasi;
  const who = refName(v, c.occupiedBy!, 'planet');
  return {
    ok,
    facts: [
      {
        key: `rule.fact.inHouse${ok ? '' : '.no'}${c.occupiedBy!.startsWith('lordOf:') ? '.lord' : ''}`,
        nums: { ...where.nums, ...who.nums },
        terms: { ...where.terms, ...who.terms },
      },
    ],
  };
}

function planetLeaf(v: View, c: PlanetLeaf): ConditionResult {
  const id = resolve(v, c.planet);
  const s = subjectFact(v, c.planet);
  const from = c.from ?? 'lagna';

  if (id === 'Lagna') {
    const lon = v.lagnaLongitude;
    if (c.inRasi !== undefined) {
      const ok = asList(c.inRasi).includes(v.lagnaRasi);
      return { ok, facts: [{ key: 'rule.fact.lagnaRasi', terms: { rasi: rasiTerm(v.lagnaRasi) } }] };
    }
    if (c.nakshatra !== undefined) {
      const n = nakshatraOf(lon).index;
      return {
        ok: asList(c.nakshatra).includes(n),
        facts: [{ key: 'rule.fact.lagnaStar', terms: { star: `nakshatra.${n}` } }],
      };
    }
    if (c.navamsaRasi !== undefined) {
      const r = navamsaOf(lon);
      return {
        ok: asList(c.navamsaRasi).includes(r),
        facts: [{ key: 'rule.fact.lagnaNavamsa', terms: { rasi: rasiTerm(r) } }],
      };
    }
    const deg = lon % 30;
    const [a, b] = c.degreeRange!;
    return { ok: deg >= a && deg < b, facts: [{ key: 'rule.fact.lagnaDegree', nums: { deg: round1(deg) } }] };
  }

  const p = v.p(id);
  const rasi = { terms: { rasi: rasiTerm(p.rasi) } };

  if (c.inHouse !== undefined) {
    const where = from === 'navamsa' ? p.navamsaRasi : p.rasi;
    const house = countFrom(originRasi(v, from), where);
    const ok = asList(c.inHouse).includes(house);
    return {
      ok,
      facts: [
        fact('rule.fact.inHouse', s, {
          nums: { house },
          terms: { from: fromTerm(from), rasi: rasiTerm(where) },
        }),
      ],
    };
  }
  if (c.darakaraka) {
    const dk = darakarakaOf(v);
    const ok = dk.id === id;
    return {
      ok,
      facts: [
        ok
          ? fact('rule.fact.darakaraka', s, { nums: { deg: round1(dk.deg) } })
          : fact('rule.fact.darakaraka.no', s, {
              nums: { deg: round1(dk.deg) },
              terms: { other: planetTerm(dk.id) },
            }),
      ],
    };
  }
  if (c.inRasi !== undefined) {
    return { ok: asList(c.inRasi).includes(p.rasi), facts: [fact('rule.fact.inRasi', s, rasi)] };
  }
  if (c.aspectsHouse !== undefined) {
    const origin = originRasi(v, from);
    const hit = asList(c.aspectsHouse).find((h) => v.aspects(id, (origin + h - 1) % 12));
    const house = hit ?? asList(c.aspectsHouse)[0];
    return {
      ok: hit !== undefined,
      facts: [
        fact(`rule.fact.aspectsHouse${hit ? '' : '.no'}`, s, {
          nums: { house },
          terms: { from: fromTerm(from) },
        }),
      ],
    };
  }
  if (c.aspectedBy !== undefined) {
    const by = resolve(v, c.aspectedBy) as PlanetId;
    const ok = by !== id && v.aspects(by, p.rasi);
    const who = refName(v, c.aspectedBy, 'other');
    return {
      ok,
      facts: [fact(`rule.fact.aspectedBy${ok ? '' : '.no'}`, s, { nums: who.nums, terms: who.terms })],
    };
  }
  if (c.conjunct !== undefined) {
    const other = resolve(v, c.conjunct) as PlanetId;
    const who = refName(v, c.conjunct, 'other');
    if (other === id)
      return { ok: false, facts: [fact('rule.fact.samePlanet', s, { nums: who.nums, terms: who.terms })] };
    const ok = v.p(other).rasi === p.rasi;
    return {
      ok,
      facts: [
        fact(`rule.fact.conjunct${ok ? '' : '.no'}`, s, {
          nums: who.nums,
          terms: { ...who.terms, ...rasi.terms, otherRasi: rasiTerm(v.p(other).rasi) },
        }),
      ],
    };
  }
  if (c.ownSign || c.exalted || c.debilitated) {
    const want = c.ownSign ? ['ownSign', 'moolatrikona'] : c.exalted ? ['exalted'] : ['debilitated'];
    return {
      ok: want.includes(p.dignity),
      facts: [fact('rule.fact.dignity', s, { terms: { ...rasi.terms, dignity: `dignity.${p.dignity}` } })],
    };
  }
  if (c.retrograde)
    return { ok: p.retrograde, facts: [fact(`rule.fact.retrograde${p.retrograde ? '' : '.no'}`, s)] };
  if (c.combust) return { ok: p.combust, facts: [fact(`rule.fact.combust${p.combust ? '' : '.no'}`, s)] };
  if (c.nakshatra !== undefined) {
    return {
      ok: asList(c.nakshatra).includes(p.nakshatra),
      facts: [fact('rule.fact.nakshatra', s, { terms: { star: `nakshatra.${p.nakshatra}` } })],
    };
  }
  if (c.navamsaRasi !== undefined) {
    return {
      ok: asList(c.navamsaRasi).includes(p.navamsaRasi),
      facts: [fact('rule.fact.navamsa', s, { terms: { rasi: rasiTerm(p.navamsaRasi) } })],
    };
  }
  if (c.kendraFrom !== undefined || c.trikonaFrom !== undefined || c.dusthanaFrom !== undefined) {
    const [ref, set] =
      c.kendraFrom !== undefined
        ? [c.kendraFrom, KENDRA]
        : c.trikonaFrom !== undefined
          ? [c.trikonaFrom, TRIKONA]
          : [c.dusthanaFrom!, DUSTHANA];
    const base = resolve(v, ref);
    const house = countFrom(rasiOfRef(v, base), p.rasi);
    const who = refName(v, ref, 'other');
    return {
      ok: set.includes(house) && base !== id,
      facts: [
        fact('rule.fact.houseFrom', s, {
          nums: { ...who.nums, house },
          terms: who.terms,
        }),
      ],
    };
  }
  const deg = p.longitude % 30;
  const [a, b] = c.degreeRange!;
  return {
    ok: deg >= a && deg < b,
    facts: [fact('rule.fact.degree', s, { nums: { deg: round1(deg) }, terms: rasi.terms })],
  };
}

// ---------- weighting ----------

function modifiersFor(
  v: View,
  rule: Rule,
  strength?: StrengthProvider,
): { factor: number; reasons: Finding[] } {
  let factor = 1;
  const reasons: Finding[] = [];
  for (const m of rule.strengthModifiers ?? []) {
    const cut = m.indexOf(':');
    const kind = m.slice(0, cut);
    const ref = m.slice(cut + 1) as PointRef;
    const id = resolve(v, ref) as PlanetId;
    const p = v.p(id);
    const who = refTerm(v, ref);
    if (kind === 'dignity') {
      const f = config.dignityFactor[p.dignity];
      factor *= f;
      if (f !== 1)
        reasons.push({
          key: 'rule.mod.dignity',
          terms: { planet: who.name, dignity: `dignity.${p.dignity}` },
          raw: { factor: `×${f}` },
        });
    } else if (kind === 'combust') {
      if (p.combust) {
        factor *= config.combustFactor;
        reasons.push({
          key: 'rule.mod.combust',
          terms: { planet: who.name },
          raw: { factor: `×${config.combustFactor}` },
        });
      }
    } else if (kind === 'shadbala') {
      const ratio = strength?.(id);
      if (ratio !== undefined) {
        // Ratio 1 = the planet has exactly its required strength; limit the effect to ×0.5 – ×1.5.
        const f = Math.min(1.5, Math.max(0.5, ratio));
        factor *= f;
        reasons.push({
          key: 'rule.mod.shadbala',
          terms: { planet: who.name },
          raw: { factor: `×${round1(f)}` },
        });
      }
    }
  }
  return { factor, reasons };
}

// ---------- topics ----------

function effectOf(rule: Rule): { dimension: string; value: string } {
  const dimension = Object.keys(rule.effect).find((k) => k !== 'weight')!;
  return { dimension, value: String(rule.effect[dimension]) };
}

function oppositeOf(dimension: string, value: string): string | undefined {
  const pairs = (config.opposites as Record<string, unknown>)[dimension];
  if (!Array.isArray(pairs)) return undefined;
  for (const [a, b] of pairs as [string, string][]) {
    if (a === value) return b;
    if (b === value) return a;
  }
  return undefined;
}

function gradeOf(dimension: string, leading: ValueTotal, all: ValueTotal[]): Grade {
  const opp = oppositeOf(dimension, leading.value);
  const oppTotal = all.find((x) => x.value === opp)?.total ?? 0;
  if (oppTotal > 0 && oppTotal >= leading.total * config.grade.mixedRatio) return 'mixed';
  if (leading.net >= config.grade.strong) return 'strong';
  if (leading.net >= config.grade.moderate) return 'moderate';
  return 'mild';
}

/** Evaluate every rule of one topic against a chart. Rules marked "rejected" are skipped. */
export function evaluateTopic(
  chart: EvalChart,
  rules: Rule[],
  topic: string,
  strength?: StrengthProvider,
): TopicResult {
  const v = new ChartView<EvalPlanet>(chart);
  const byDim = new Map<string, Map<string, RuleMatch[]>>();
  const notMatched: TopicResult['notMatched'] = [];

  for (const rule of rules) {
    if (rule.topic !== topic || rule.reviewStatus === 'rejected') continue;
    const r = evaluateCondition(v, rule.when);
    if (!r.ok) {
      notMatched.push({ rule, facts: r.facts });
      continue;
    }
    const { dimension, value } = effectOf(rule);
    const { factor, reasons } = modifiersFor(v, rule, strength);
    const match: RuleMatch = {
      rule,
      dimension,
      value,
      baseWeight: rule.effect.weight,
      factor,
      score: rule.effect.weight * factor,
      facts: r.facts,
      modifiers: reasons,
    };
    const values = byDim.get(dimension) ?? new Map<string, RuleMatch[]>();
    values.set(value, [...(values.get(value) ?? []), match]);
    byDim.set(dimension, values);
  }

  const dimensions: DimensionResult[] = [...byDim].map(([dimension, values]) => {
    const totals: ValueTotal[] = [...values].map(([value, matches]) => ({
      value,
      total: matches.reduce((s, m) => s + m.score, 0),
      net: 0,
      matches,
    }));
    for (const t of totals) {
      const opp = oppositeOf(dimension, t.value);
      t.net = t.total - (totals.find((x) => x.value === opp)?.total ?? 0);
    }
    totals.sort((a, b) => b.net - a.net || b.total - a.total);
    const leading = totals[0] ?? null;
    return {
      dimension,
      values: totals,
      leading,
      grade: leading ? gradeOf(dimension, leading, totals) : null,
    };
  });

  return { topic, dimensions, notMatched };
}
