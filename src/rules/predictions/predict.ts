/**
 * predict.ts – Parashari predictions (build spec §7.5): personality, spouse appearance and character,
 * and the age-gap range. Everything comes from the JSON rules in this folder through the rule engine,
 * so every reading carries its "Why?" facts and source.
 *
 * Spouse: the spouse.factor rules find which planets influence the 7th house (in / aspecting it, its
 * lord, with its lord, Darakaraka, navamsa 7th, with the karaka). Each matched factor is then read
 * through tables/planetTraits.json for complexion, build, height and features – by turning it into a
 * rule of those dimensions with the same weight and facts, so the engine grades them the usual way.
 *
 * The person's own appearance works the same way from self.json: the lords of the lagna sign and of
 * the navamsa lagna, planets in the lagna and planets aspecting it.
 */
import type { Chart, PlanetId } from '../../engine/types';
import {
  evaluateTopic,
  type DimensionResult,
  type Grade,
  type TopicResult,
  type ValueTotal,
} from '../engine/evaluator';
import type { Rule } from '../engine/types';
import ageGapRules from './ageGap.json';
import personalityRules from './personality.json';
import selfRules from './self.json';
import spouseRules from './spouse.json';
import bands from './tables/ageGapBands.json';
import traits from './tables/planetTraits.json';

// Rule files are checked against the schema by the tests and by `npm run validate:rules`.
export const PERSONALITY_RULES = personalityRules as unknown as Rule[];
export const SPOUSE_RULES = spouseRules as unknown as Rule[];
export const AGE_GAP_RULES = ageGapRules as unknown as Rule[];
export const SELF_RULES = selfRules as unknown as Rule[];

type TraitRow = {
  complexion: string;
  build: string;
  height: string;
  features: string[];
  character: string[];
};
const TRAITS = traits.planets as Record<string, TraitRow>;
export const LOOK_DIMENSIONS = ['complexion', 'build', 'height'] as const;

/** Which planet each derived appearance rule came from (rule id → planet), for the "Why?" text. */
export const LOOK_PLANET = new Map<string, PlanetId>();

/** Each factor rule, re-aimed at one appearance dimension through the planet trait table. */
function lookRules(factors: Rule[], topic: string): Rule[] {
  return factors.flatMap((r) => {
    const planet = String(r.effect.planet);
    const row = TRAITS[planet];
    const one = (dim: string, value: string): Rule => {
      const id = `${r.id}.${dim}.${value}`;
      LOOK_PLANET.set(id, planet as PlanetId);
      return { ...r, id, topic, effect: { [dim]: value, weight: r.effect.weight } };
    };
    return [...LOOK_DIMENSIONS.map((d) => one(d, row[d])), ...row.features.map((f) => one('features', f))];
  });
}
const LOOK_RULES = lookRules(SPOUSE_RULES, 'spouse.look');
const SELF_LOOK_RULES = lookRules(SELF_RULES, 'self.look');

export interface CharacterReading {
  planet: PlanetId;
  traits: string[];
  /** The planet's total influence and the factors behind it. */
  influence: ValueTotal;
}

export interface AgeGapReading {
  /** Leading indication (older / younger / similar / moderate), or null when unclear. */
  value: string | null;
  grade: Grade | null;
  /** Range in years. */
  range: [number, number];
  result: DimensionResult | null;
}

export interface Predictions {
  personality: TopicResult;
  /** The person's own appearance: the planets that colour the lagna, and the look they give. */
  self: { factors: TopicResult; look: TopicResult };
  spouse: {
    factors: TopicResult;
    look: TopicResult;
    character: CharacterReading[];
    ageGap: AgeGapReading;
  };
}

function ageGapOf(r: TopicResult): AgeGapReading {
  const d = r.dimensions.find((x) => x.dimension === 'ageGap') ?? null;
  const lead = d?.leading;
  if (!d || !lead || !d.grade || d.grade === 'mixed' || lead.net <= 0)
    return { value: null, grade: d?.grade ?? null, range: bands.unclear as [number, number], result: d };
  const band = (bands.bands as Record<string, Record<string, number[]>>)[lead.value][d.grade];
  return { value: lead.value, grade: d.grade, range: band as [number, number], result: d };
}

export function computePredictions(chart: Chart): Predictions {
  const factors = evaluateTopic(chart, SPOUSE_RULES, 'spouse.factor');
  const planets = factors.dimensions.find((d) => d.dimension === 'planet')?.values ?? [];
  const character = planets
    .filter((v) => v.total >= traits.characterMin)
    .slice(0, traits.characterMaxPlanets)
    .map((v) => ({ planet: v.value as PlanetId, traits: TRAITS[v.value].character, influence: v }));
  return {
    personality: evaluateTopic(chart, PERSONALITY_RULES, 'personality'),
    self: {
      factors: evaluateTopic(chart, SELF_RULES, 'self.factor'),
      look: evaluateTopic(chart, SELF_LOOK_RULES, 'self.look'),
    },
    spouse: {
      factors,
      look: evaluateTopic(chart, LOOK_RULES, 'spouse.look'),
      character,
      ageGap: ageGapOf(evaluateTopic(chart, AGE_GAP_RULES, 'spouse.ageGap')),
    },
  };
}
