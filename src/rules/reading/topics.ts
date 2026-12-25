/**
 * topics.ts – what the chart says about each topic of the reading, the way the guide's Part 4 judges a
 * matter (bhavam, lord, karakan and navamsam) with the warning and supportive signs of its topic guide,
 * and the few other facts Part 7 asks for: nature, looks, professions, partner and weakest graham.
 * Pure: the screen turns the ids returned here into words. Nothing here names itself on the page.
 */
import { navamsaRasi } from '../../engine/divisional';
import { countFrom, nthRasiFrom } from '../../engine/math';
import { rasiLord } from '../../engine/nakshatra';
import { dignityOf, isCombust } from '../../engine/planets';
import type { Chart, GrahaId, PlanetId } from '../../engine/types';
import { ChartView } from '../chartView';
import { judgeHouse, planetMark, type Mark } from '../judge/house';
import cfg from './reading.json';
import traits from './planetTraits.json';

export type TopicId = keyof typeof cfg.topics;
export type Verdict = 'good' | 'mixed' | 'hard';
export interface TopicConfig {
  houses: number[];
  karakas: GrahaId[];
}
export const TOPICS = cfg.topics as unknown as Record<TopicId, TopicConfig>;

const GRAHAS: GrahaId[] = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu'];
const SEVEN = GRAHAS.slice(0, 7);
const STRONG = ['exalted', 'moolatrikona', 'ownSign'];
const KENDRA_TRIKONA = [1, 4, 5, 7, 9, 10];
const DUSTHANA = [6, 8, 12];

/** A chart with the questions the topic signs ask. */
export function reader(chart: Chart) {
  const v = new ChartView(chart);
  const mark = (id: PlanetId): Mark => planetMark(v, id, DUSTHANA);
  const inHouse = (house: number) => GRAHAS.filter((id) => v.house(id) === house);
  /** Planets looking at a house from elsewhere. */
  const aspecting = (house: number) =>
    SEVEN.filter((id) => v.house(id) !== house && v.aspects(id, nthRasiFrom(v.lagnaRasi, house)));
  /** Two grahas joined, looking at each other or in each other's rasi (one graham is linked to itself). */
  const linked = (a: GrahaId, b: GrahaId) =>
    a === b ||
    v.p(a).rasi === v.p(b).rasi ||
    (v.aspects(a, v.p(b).rasi) && v.aspects(b, v.p(a).rasi)) ||
    (rasiLord(v.p(a).rasi) === b && rasiLord(v.p(b).rasi) === a);
  return { v, mark, inHouse, aspecting, linked, lord: (h: number) => v.lordOf(h) };
}

/** Good, mixed or hard: the four-sided judgement of the topic's houses, leaning with its karakans. */
export function topicVerdict(chart: Chart, id: TopicId): Verdict {
  const { mark } = reader(chart);
  const { houses, karakas } = TOPICS[id];
  let score = 0;
  for (const h of houses) {
    const { verdict } = judgeHouse(chart, h);
    score += verdict === 'strong' ? 1 : verdict === 'weak' ? -1 : 0;
  }
  for (const k of karakas) score += mark(k) === 'good' ? 0.5 : mark(k) === 'bad' ? -0.5 : 0;
  return score >= 1 ? 'good' : score <= -1 ? 'hard' : 'mixed';
}

export type Sign =
  | 'studyStrong'
  | 'studyCare'
  | 'careerLinked'
  | 'careerChange'
  | 'wealthLinked'
  | 'wealthSpend'
  | 'propertyStrong'
  | 'propertyCare'
  | 'foreignLikely'
  | 'foreignHome'
  | 'healthCare'
  | 'marriageSupport'
  | 'marriageCare'
  | 'marriageDelay'
  | 'childrenSupport'
  | 'childrenDelay';

/** The supportive and warning signs of the guide's topic guide (Part 4). */
export function topicSigns(chart: Chart): Set<Sign> {
  const { v, mark, linked, lord } = reader(chart);
  const signs = new Set<Sign>();
  const add = (sign: Sign, when: boolean) => when && signs.add(sign);
  const strong = (id: PlanetId) => STRONG.includes(dignityOf(id, v.p(id).longitude).dignity);
  const seventh = nthRasiFrom(v.lagnaRasi, 7);
  const malefic = (house: number) =>
    (['Sun', 'Mars', 'Saturn', 'Rahu', 'Ketu'] as PlanetId[]).some((id) => v.house(id) === house);

  add('studyStrong', mark('Mercury') === 'good' && mark('Jupiter') === 'good');
  add('studyCare', mark('Mercury') === 'bad' && judgeHouse(chart, 4).verdict === 'weak');
  add('careerLinked', linked(lord(9), lord(10)));
  add('careerChange', [8, 12].includes(v.house(lord(10))));
  add('wealthLinked', linked(lord(2), lord(11)));
  add('wealthSpend', v.house(lord(2)) === 12);
  add('propertyStrong', mark(lord(4)) === 'good');
  add(
    'propertyCare',
    [6, 8].some((h) => lord(h) !== lord(4) && v.p(lord(h)).rasi === v.p(lord(4)).rasi),
  );
  add('foreignLikely', linked(lord(12), lord(1)) || linked(lord(12), lord(9)));
  add('foreignHome', strong(lord(4)));
  add('healthCare', mark(lord(1)) === 'bad' && mark('Moon') === 'bad');
  add(
    'marriageSupport',
    v.aspects('Jupiter', seventh) || (KENDRA_TRIKONA.includes(v.house(lord(7))) && strong('Venus')),
  );
  add(
    'marriageCare',
    DUSTHANA.includes(v.house(lord(7))) || mark('Venus') === 'bad' || (malefic(6) && malefic(8)),
  );
  add('marriageDelay', v.house('Saturn') === 7 || v.aspects('Saturn', seventh) || linked(lord(7), 'Saturn'));
  add('childrenSupport', judgeHouse(chart, 5).verdict === 'strong' && mark('Jupiter') === 'good');
  add(
    'childrenDelay',
    judgeHouse(chart, 5).verdict === 'weak' && mark(lord(5)) === 'bad' && mark('Jupiter') === 'bad',
  );
  return signs;
}

/** Up to three grahas whose professions suit: those in the houses, then their lords, then aspects. */
export function professions(chart: Chart, houses: number[]): GrahaId[] {
  const { inHouse, aspecting, lord } = reader(chart);
  const list = [...houses.flatMap(inHouse), ...houses.map(lord), ...houses.flatMap(aspecting)];
  return [...new Set(list)].slice(0, 3);
}

export type Partnership = 'partnersOk' | 'partnersWritten' | 'partnersAvoid';
export function partnership(chart: Chart): { partners: Partnership; speculation: boolean } {
  const seven = judgeHouse(chart, 7).verdict;
  return {
    partners: seven === 'strong' ? 'partnersOk' : seven === 'weak' ? 'partnersAvoid' : 'partnersWritten',
    speculation: judgeHouse(chart, 5).verdict !== 'strong',
  };
}

export interface Nature {
  lagnaRasi: number;
  moonRasi: number;
  star: number;
  inFirst: GrahaId[];
  /** Where the lagna lord stands: it says how the person builds their life. */
  lordGroup: 'kendra' | 'trikona' | 'dusthana' | 'other';
}
export function nature(chart: Chart): Nature {
  const { v, inHouse, lord } = reader(chart);
  const house = v.house(lord(1));
  const moon = v.p('Moon');
  return {
    lagnaRasi: v.lagnaRasi,
    moonRasi: moon.rasi,
    star: moon.nakshatra,
    inFirst: inHouse(1),
    lordGroup: [1, 4, 7, 10].includes(house)
      ? 'kendra'
      : [5, 9].includes(house)
        ? 'trikona'
        : DUSTHANA.includes(house)
          ? 'dusthana'
          : 'other',
  };
}

type Trait = 'complexion' | 'build' | 'height';
export interface Looks {
  traits: { trait: Trait; value: string }[];
  features: string[];
}
/** Lagnam, grahas in the 1st and the navamsa lagnam (Part 7); the least certain part of a reading. */
export function looks(chart: Chart): Looks {
  const { inHouse, lord } = reader(chart);
  const table = traits.planets as Record<string, Record<Trait, string> & { features: string[] }>;
  const weighted: [GrahaId, number][] = [
    [lord(1), 3],
    ...inHouse(1).map((id): [GrahaId, number] => [id, 2]),
    [rasiLord(navamsaRasi(chart.lagna.longitude)), 1],
  ];
  const pick = (trait: Trait) => {
    const score = new Map<string, number>();
    for (const [id, w] of weighted) {
      const value = table[id]?.[trait];
      if (value) score.set(value, (score.get(value) ?? 0) + w);
    }
    const [first, second] = [...score].sort((a, b) => b[1] - a[1]);
    return first && first[1] > (second?.[1] ?? 0) ? [{ trait, value: first[0] }] : [];
  };
  return {
    traits: (['complexion', 'build', 'height'] as const).flatMap(pick),
    features: [...new Set(weighted.flatMap(([id]) => table[id]?.features ?? []))].slice(0, 3),
  };
}

/** The graham with the least strength: the "inner enemy" of the watch-outs. */
export function weakestGraha(chart: Chart): GrahaId {
  const { v } = reader(chart);
  const worth: Record<string, number> = {
    exalted: 3,
    moolatrikona: 2.5,
    ownSign: 2,
    friend: 1,
    neutral: 0,
    enemy: -1,
    debilitated: -3,
    none: 0,
  };
  const strength = (id: GrahaId) => {
    const p = v.p(id) as { longitude: number; retrograde?: boolean };
    const combust = isCombust(id as PlanetId, p.longitude, v.p('Sun').longitude, p.retrograde ?? false);
    return (
      (worth[dignityOf(id as PlanetId, p.longitude).dignity] ?? 0) -
      (combust ? 2 : 0) -
      (DUSTHANA.includes(v.house(id)) ? 1.5 : 0)
    );
  };
  return [...SEVEN].sort((a, b) => strength(a) - strength(b))[0];
}

/** The partner: the 7th rasi for their nature, the 7th lord's house for how they may be met. */
export function partner(chart: Chart): { rasi: number; meetHouse: number } {
  const { v, lord } = reader(chart);
  return { rasi: nthRasiFrom(v.lagnaRasi, 7), meetHouse: countFrom(v.lagnaRasi, v.p(lord(7)).rasi) };
}
