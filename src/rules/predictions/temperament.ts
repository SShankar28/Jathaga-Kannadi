/**
 * temperament.ts – nature and temperament (owner request): the balance of the four elements, the
 * Ayurvedic constitution (vata / pitta / kapha – which also says whether the body runs warm or cool),
 * the guna (sattva / rajas / tamas) and the pace (movable / fixed / dual signs). Each is a weighted
 * tally of chart factors from tables/temperament.json; every contribution is kept for the "Why?".
 */
import type { Chart, GrahaId } from '../../engine/types';
import { ChartView, planetTerm, rasiTerm, type Finding } from '../chartView';
import table from './tables/temperament.json';

export type Kind = 'element' | 'dosha' | 'guna' | 'mode';
export const KIND_VALUES: Record<Kind, string[]> = {
  element: ['fire', 'earth', 'air', 'water'],
  dosha: ['vata', 'pitta', 'kapha'],
  guna: ['sattva', 'rajas', 'tamas'],
  mode: ['movable', 'fixed', 'dual'],
};
export type Level = 'strong' | 'moderate' | 'light';

export interface Contribution {
  /** The chart fact, e.g. "Lagna in Meenam". */
  why: Finding;
  /** Value → weight added (a planet with two doshas splits its weight). */
  adds: Record<string, number>;
}
export interface Tally {
  kind: Kind;
  /** Values from most to least, with share of the total and level. */
  ranked: { value: string; score: number; share: number; level: Level }[];
  /** The leading value, plus the second when it is close (at least secondRatio of the first). */
  lead: string[];
  contributions: Contribution[];
}
export interface Temperament {
  element: Tally;
  dosha: Tally;
  guna: Tally;
  mode: Tally;
}

const W = table.weights;
const ELEMENT = table.signElement as string[];
const MODE = table.signMode as string[];
const ELEMENT_DOSHA = table.elementDosha as Record<string, string[]>;
const PLANET_DOSHA = table.planetDosha as Record<string, string[]>;
const PLANET_GUNA = table.planetGuna as Record<string, string>;
const SEVEN: GrahaId[] = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn'];
const NINE: GrahaId[] = [...SEVEN, 'Rahu', 'Ketu'];

/** Spread `weight` evenly over `values`. */
const split = (values: string[], weight: number) =>
  Object.fromEntries(values.map((v) => [v, weight / values.length]));

function tally(kind: Kind, contributions: Contribution[]): Tally {
  const scores = Object.fromEntries(KIND_VALUES[kind].map((v) => [v, 0]));
  for (const c of contributions) for (const [v, w] of Object.entries(c.adds)) scores[v] += w;
  const total = Object.values(scores).reduce((a, b) => a + b, 0) || 1;
  const lv = table.levels[kind];
  const ranked = KIND_VALUES[kind]
    .map((value) => {
      const share = scores[value] / total;
      const level: Level = share >= lv.strong ? 'strong' : share >= lv.moderate ? 'moderate' : 'light';
      return { value, score: scores[value], share, level };
    })
    .sort((a, b) => b.score - a.score);
  const lead = [ranked[0].value];
  if (ranked[1].score > 0 && ranked[1].score >= ranked[0].score * table.secondRatio)
    lead.push(ranked[1].value);
  return { kind, ranked, lead, contributions };
}

export function computeTemperament(chart: Chart): Temperament {
  const v = new ChartView(chart);
  const lagna = v.lagnaRasi;
  const moon = v.p('Moon').rasi;
  const sun = v.p('Sun').rasi;
  const lord = v.lordOf(1);
  const moonLord = new ChartView({ ...chart, lagna: { ...chart.lagna, rasi: moon } }).lordOf(1);
  const inLagna = NINE.filter((id) => v.house(id) === 1);
  const aspLagna = NINE.filter((id) => v.house(id) !== 1 && v.aspects(id, lagna));

  const lagnaWhy: Finding = { key: 'temp.why.lagna', terms: { rasi: rasiTerm(lagna) } };
  const moonWhy: Finding = { key: 'temp.why.moon', terms: { rasi: rasiTerm(moon) } };
  const sunWhy: Finding = { key: 'temp.why.sun', terms: { rasi: rasiTerm(sun) } };
  const planetIn = (id: GrahaId): Finding => ({
    key: 'temp.why.planetIn',
    terms: { planet: planetTerm(id), rasi: rasiTerm(v.p(id).rasi) },
  });

  // Elements: where the lagna, Moon, Sun, lagna lord and the other planets sit.
  const el = (r: number, w: number) => ({ [ELEMENT[r]]: w });
  const element: Contribution[] = [
    { why: lagnaWhy, adds: el(lagna, W.element.lagna) },
    { why: moonWhy, adds: el(moon, W.element.moon) },
    { why: sunWhy, adds: el(sun, W.element.sun) },
    {
      why: {
        key: 'temp.why.lagnaLordIn',
        terms: { planet: planetTerm(lord), rasi: rasiTerm(v.p(lord).rasi) },
      },
      adds: el(v.p(lord).rasi, W.element.lagnaLord),
    },
    ...SEVEN.filter((id) => id !== 'Sun' && id !== 'Moon').map((id) => ({
      why: planetIn(id),
      adds: el(v.p(id).rasi, W.element.other),
    })),
  ];

  // Doshas: the lagna and Moon signs (through their element), the lagna lord, planets in the lagna.
  const dosha: Contribution[] = [
    { why: lagnaWhy, adds: split(ELEMENT_DOSHA[ELEMENT[lagna]], W.dosha.lagna) },
    { why: moonWhy, adds: split(ELEMENT_DOSHA[ELEMENT[moon]], W.dosha.moon) },
    {
      why: { key: 'temp.why.lagnaLord', terms: { planet: planetTerm(lord) } },
      adds: split(PLANET_DOSHA[lord], W.dosha.lagnaLord),
    },
    ...inLagna.map((id) => ({
      why: { key: 'temp.why.inLagna', terms: { planet: planetTerm(id) } },
      adds: split(PLANET_DOSHA[id], W.dosha.inLagna),
    })),
  ];

  // Gunas: the lagna lord, the Moon-sign lord, planets in and aspecting the lagna.
  const guna: Contribution[] = [
    {
      why: { key: 'temp.why.lagnaLord', terms: { planet: planetTerm(lord) } },
      adds: { [PLANET_GUNA[lord]]: W.guna.lagnaLord },
    },
    {
      why: { key: 'temp.why.moonLord', terms: { planet: planetTerm(moonLord) } },
      adds: { [PLANET_GUNA[moonLord]]: W.guna.moonLord },
    },
    ...inLagna.map((id) => ({
      why: { key: 'temp.why.inLagna', terms: { planet: planetTerm(id) } },
      adds: { [PLANET_GUNA[id]]: W.guna.inLagna },
    })),
    ...aspLagna.map((id) => ({
      why: { key: 'temp.why.aspectsLagna', terms: { planet: planetTerm(id) } },
      adds: { [PLANET_GUNA[id]]: W.guna.aspectsLagna },
    })),
  ];

  // Pace: movable, fixed or dual signs of the lagna, Moon and Sun.
  const mode: Contribution[] = [
    { why: lagnaWhy, adds: { [MODE[lagna]]: W.mode.lagna } },
    { why: moonWhy, adds: { [MODE[moon]]: W.mode.moon } },
    { why: sunWhy, adds: { [MODE[sun]]: W.mode.sun } },
  ];

  return {
    element: tally('element', element),
    dosha: tally('dosha', dosha),
    guna: tally('guna', guna),
    mode: tally('mode', mode),
  };
}
