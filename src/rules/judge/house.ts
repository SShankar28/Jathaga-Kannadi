/**
 * house.ts – is a bhavam strong, mixed or weak? Four sides are marked good, neutral or bad:
 *   bhavam   – benefics, its own lord or Guru's aspect help; a malefic sitting there harms
 *   lord     – dignity, the house it is in and combustion
 *   karaka   – the same, for the natural significator
 *   navamsa  – the lord's navamsam sign
 * Three good sides, or two with none bad, is strong; three bad, or two with none good, is weak;
 * anything else is mixed. Tables: house.json (reviewStatus: pending).
 */
import planetData from '../../data/planets.json';
import { navamsaRasi } from '../../engine/divisional';
import { countFrom, norm360, nthRasiFrom } from '../../engine/math';
import { rasiLord } from '../../engine/nakshatra';
import { dignityOf, isCombust } from '../../engine/planets';
import type { Dignity, PlanetId } from '../../engine/types';
import { ChartView, type BasePlanet, type RuleChart } from '../chartView';
import { EXALTATION, neechaChecks } from '../yogams/neecha';
import rules from './house.json';

export type Mark = 'good' | 'neutral' | 'bad';
export type Verdict = 'strong' | 'mixed' | 'weak';
export interface HouseJudgement {
  house: number;
  verdict: Verdict;
  sides: { bhavam: Mark; lord: Mark; karaka: Mark; navamsa: Mark };
}

type Planet = BasePlanet & { retrograde?: boolean };
const DIGNITY = planetData.dignity as Record<string, { own: number[] }>;
const STRONG: Dignity[] = ['exalted', 'moolatrikona', 'ownSign'];

function bhavamMark(v: ChartView<Planet>, house: number, ignore: PlanetId[]): Mark {
  const rasi = nthRasiFrom(v.lagnaRasi, house);
  const lord = v.lordOf(house);
  const moon = v.p('Moon').longitude;
  const waxing = norm360(moon - v.p('Sun').longitude) < 180;
  const benefics = waxing ? [...rules.benefics, 'Moon'] : rules.benefics;
  let good = !ignore.includes('Jupiter') && v.aspects('Jupiter', rasi);
  let bad = false;
  for (const id of [...rules.benefics, ...rules.malefics, 'Moon'] as PlanetId[]) {
    if (ignore.includes(id) || v.p(id).rasi !== rasi) continue;
    if (id === lord || benefics.includes(id)) good = true;
    else if (
      rules.malefics.includes(id) &&
      !rules.upachaya.includes(house) &&
      !STRONG.includes(dignityOf(id, v.p(id).longitude).dignity)
    )
      bad = true;
  }
  return good === bad ? 'neutral' : good ? 'good' : 'bad';
}

/** Lord or karaka: how well placed is this planet? */
export function planetMark(v: ChartView<Planet>, id: PlanetId, weakHouses: number[]): Mark {
  const p = v.p(id);
  const { dignity } = dignityOf(id, p.longitude);
  const combust = isCombust(id, p.longitude, v.p('Sun').longitude, p.retrograde ?? false);
  const neecha = dignity === 'debilitated';
  const rescued = neecha && neechaChecks(v, id).some((c) => c.applied);
  if (combust || (neecha && !rescued)) return 'bad';
  if (STRONG.includes(dignity)) return 'good';
  if (weakHouses.includes(v.house(id))) return 'bad';
  if (neecha) return 'neutral';
  return rules.goodHouses.includes(v.house(id)) && dignity !== 'enemy' ? 'good' : 'neutral';
}

function navamsaMark(v: ChartView<Planet>, id: PlanetId): Mark {
  const rasi = navamsaRasi(v.p(id).longitude);
  if (rasi === EXALTATION[id] || DIGNITY[id].own.includes(rasi)) return 'good';
  return countFrom(EXALTATION[id], rasi) === 7 ? 'bad' : 'neutral';
}

export function verdictOf(marks: Mark[]): Verdict {
  const good = marks.filter((m) => m === 'good').length;
  const bad = marks.filter((m) => m === 'bad').length;
  if (good >= 3 || (good >= 2 && bad === 0)) return 'strong';
  if (bad >= 3 || (bad >= 2 && good === 0)) return 'weak';
  return 'mixed';
}

/** Several karakans: whichever way most of them lean. */
function karakaMark(v: ChartView<Planet>, house: number): Mark {
  const list = (rules.karaka as Record<string, string[]>)[String(house)] as PlanetId[];
  const marks = list.map((id) => planetMark(v, id, rules.karakaWeakHouses));
  const lean = marks.filter((m) => m === 'good').length - marks.filter((m) => m === 'bad').length;
  return lean > 0 ? 'good' : lean < 0 ? 'bad' : 'neutral';
}

/** Judge one house (1–12). `ignore` leaves planets out of the bhavam side ("healthy apart from Mars"). */
export function judgeHouse(chart: RuleChart<Planet>, house: number, ignore: PlanetId[] = []): HouseJudgement {
  const v = new ChartView<Planet>(chart);
  const lord = v.lordOf(house);
  const sides = {
    bhavam: bhavamMark(v, house, ignore),
    lord: planetMark(v, lord, rules.lordWeakHouses),
    karaka: karakaMark(v, house),
    navamsa: navamsaMark(v, rasiLord(nthRasiFrom(v.lagnaRasi, house))),
  };
  return { house, verdict: verdictOf(Object.values(sides)), sides };
}

export function judgeAllHouses(chart: RuleChart<Planet>): HouseJudgement[] {
  return Array.from({ length: 12 }, (_, i) => judgeHouse(chart, i + 1));
}
