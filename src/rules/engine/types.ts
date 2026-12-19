/**
 * types.ts – the prediction rule format (build spec §6.1, docs/RULE_FORMAT.md).
 *
 * A rule says: WHEN this condition holds in the chart, it gives this EFFECT with this WEIGHT,
 * adjusted by the strength of the planets named in strengthModifiers. Rules are plain JSON;
 * there is no code in rule files.
 */
import type { PlanetId } from '../../engine/types';

/** Which point houses are counted from. */
export type From = 'lagna' | 'moon' | 'venus';

/** A planet, the lagna, or the lord of a house counted from the lagna ("lordOf:7"). */
export type PointRef = PlanetId | 'Lagna' | `lordOf:${number}`;

type OneOrMany<T> = T | T[];

/** A test about a planet (or the lagna, or a house lord). Exactly one test key per leaf. */
export interface PlanetLeaf {
  planet: PointRef;
  from?: From;
  inHouse?: OneOrMany<number>;
  inRasi?: OneOrMany<number>;
  aspectsHouse?: OneOrMany<number>;
  aspectedBy?: PointRef;
  conjunct?: PointRef;
  ownSign?: true;
  exalted?: true;
  debilitated?: true;
  retrograde?: true;
  combust?: true;
  nakshatra?: OneOrMany<number>;
  navamsaRasi?: OneOrMany<number>;
  kendraFrom?: PointRef;
  trikonaFrom?: PointRef;
  dusthanaFrom?: PointRef;
  /** Degrees within its sign, [from, to) – e.g. [0, 1] for the first degree. */
  degreeRange?: [number, number];
}

/** A test about a house. */
export interface HouseLeaf {
  house: number;
  from?: From;
  aspectedBy?: PointRef;
  occupiedBy?: PointRef;
}

export type Condition =
  { all: Condition[] } | { any: Condition[] } | { not: Condition } | PlanetLeaf | HouseLeaf;

export type ReviewStatus = 'pending' | 'reviewed' | 'rejected';

export interface Rule {
  id: string;
  /** Dotted topic, e.g. "spouse.ageGap". */
  topic: string;
  when: Condition;
  /** Exactly one dimension:value pair plus the base weight, e.g. { "ageGap": "older", "weight": 3 }. */
  effect: { weight: number } & Record<string, string | number>;
  /** "dignity:Saturn", "combust:Saturn", "shadbala:Saturn" (planet refs may be "lordOf:N"). */
  strengthModifiers?: string[];
  source: string;
  reviewStatus: ReviewStatus;
  textKey: string;
}

export const PLANET_TESTS = [
  'inHouse',
  'inRasi',
  'aspectsHouse',
  'aspectedBy',
  'conjunct',
  'ownSign',
  'exalted',
  'debilitated',
  'retrograde',
  'combust',
  'nakshatra',
  'navamsaRasi',
  'kendraFrom',
  'trikonaFrom',
  'dusthanaFrom',
  'degreeRange',
] as const;
export const HOUSE_TESTS = ['aspectedBy', 'occupiedBy'] as const;
/** Tests that make sense for the lagna itself. */
export const LAGNA_TESTS = ['inRasi', 'nakshatra', 'navamsaRasi', 'degreeRange'] as const;
