/**
 * life.ts – life areas (build spec §7.5 "later extensions", owner request): studies, career, wealth,
 * property, family, children, mother, father, siblings, health, travel abroad and spiritual life, each read from its houses, their lords, the
 * planets in or aspecting them and its karaka (rules in lifeAreas.json, settings in
 * tables/lifeAreas.json), plus the kind of study and work (fields.json, tables/fields.json).
 * Everything goes through the rule engine, so each reading has a grade and a "Why?".
 */
import { computeAshtakavarga } from '../../engine/strength/ashtakavarga';
import type { Chart, GrahaId } from '../../engine/types';
import { evaluateTopic, type TopicResult, type ValueTotal } from '../engine/evaluator';
import type { Rule } from '../engine/types';
import fieldRules from './fields.json';
import lifeRules from './lifeAreas.json';
import fieldTable from './tables/fields.json';
import areaTable from './tables/lifeAreas.json';

// Rule files are checked against the schema by the tests and by `npm run validate:rules`.
export const LIFE_RULES = lifeRules as unknown as Rule[];
export const FIELD_RULES = fieldRules as unknown as Rule[];

export type AreaId = keyof typeof areaTable.areas;
export const AREA_ORDER = areaTable.order as AreaId[];
export interface AreaConfig {
  houses: number[];
  karakas: GrahaId[];
  ages: [number, number];
}
export const AREAS = areaTable.areas as unknown as Record<AreaId, AreaConfig>;

/**
 * strongGood … strongChallenging: the one-line verdict of an area. The slight ones are for a mild
 * grade (net below the engine's "moderate" threshold): only a few factors point that way.
 */
export type AreaVerdict =
  'strongGood' | 'good' | 'slightGood' | 'mixed' | 'slightChallenging' | 'challenging' | 'strongChallenging';

export interface AreaReading {
  id: AreaId;
  verdict: AreaVerdict;
  result: TopicResult;
  /** Sarvashtakavarga bindus of each of the area's houses. */
  sav: { house: number; bindus: number; level: 'good' | 'low' | 'average' }[];
}

export interface FieldReading {
  /** Strongest planets first, each with its fields and the reasons. */
  planets: { planet: GrahaId; fields: string[]; influence: ValueTotal }[];
}

function verdictOf(r: TopicResult): AreaVerdict {
  const d = r.dimensions.find((x) => x.dimension === 'promise');
  if (!d?.leading || !d.grade || d.grade === 'mixed' || d.leading.net <= 0) return 'mixed';
  const good = d.leading.value === 'supported';
  if (d.grade === 'strong') return good ? 'strongGood' : 'strongChallenging';
  if (d.grade === 'mild') return good ? 'slightGood' : 'slightChallenging';
  return good ? 'good' : 'challenging';
}

function fieldsOf(chart: Chart, topic: string, kind: 'study' | 'career'): FieldReading {
  const values =
    evaluateTopic(chart, FIELD_RULES, topic).dimensions.find((d) => d.dimension === 'planet')?.values ?? [];
  const table = fieldTable.planets as Record<string, { study: string[]; career: string[] }>;
  return {
    planets: values.slice(0, fieldTable.topPlanets).map((v) => ({
      planet: v.value as GrahaId,
      fields: table[v.value][kind].slice(0, fieldTable.fieldsPerPlanet),
      influence: v,
    })),
  };
}

export interface LifeReadings {
  areas: AreaReading[];
  studyFields: FieldReading;
  careerFields: FieldReading;
}

export function computeLife(chart: Chart): LifeReadings {
  const rasiOf = (id: GrahaId) => chart.planets.find((p) => p.id === id)!.rasi;
  const av = computeAshtakavarga({
    Sun: rasiOf('Sun'),
    Moon: rasiOf('Moon'),
    Mars: rasiOf('Mars'),
    Mercury: rasiOf('Mercury'),
    Jupiter: rasiOf('Jupiter'),
    Venus: rasiOf('Venus'),
    Saturn: rasiOf('Saturn'),
    Lagna: chart.lagna.rasi,
  });
  const areas = AREA_ORDER.map((id): AreaReading => {
    const result = evaluateTopic(chart, LIFE_RULES, `life.${id}`);
    const sav = AREAS[id].houses.map((house) => {
      const bindus = av.sav[(chart.lagna.rasi + house - 1) % 12];
      const level = bindus >= areaTable.sav.good ? 'good' : bindus < areaTable.sav.low ? 'low' : 'average';
      return { house, bindus, level } as const;
    });
    return { id, verdict: verdictOf(result), result, sav };
  });
  return {
    areas,
    studyFields: fieldsOf(chart, 'life.studyField', 'study'),
    careerFields: fieldsOf(chart, 'life.careerField', 'career'),
  };
}
