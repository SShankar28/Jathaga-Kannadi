/**
 * strength.ts – one planet judged step by step, as the owner's guidebook lists the steps.
 * Each step keeps the facts behind its mark so the screen can show why. Settings: strength.json
 * (reviewStatus: pending).
 */
import planetData from '../../data/planets.json';
import { navamsaRasi } from '../../engine/divisional';
import { angularDistance, countFrom, norm360 } from '../../engine/math';
import { nakshatraLord, rasiLord } from '../../engine/nakshatra';
import { dignityOf, isCombust } from '../../engine/planets';
import { computeAshtakavarga, type AvPlanet } from '../../engine/strength/ashtakavarga';
import type { GrahaId } from '../../engine/types';
import { ChartView, planetTerm, type BasePlanet, type Finding, type RuleChart } from '../chartView';
import { neechaChecks } from '../yogams/neecha';
import houseRules from './house.json';
import { planetMark, type Mark, type Verdict } from './house';
import rules from './strength.json';

export type StepId =
  'dignity' | 'house' | 'state' | 'company' | 'starLord' | 'dispositor' | 'navamsa' | 'bindus';
export interface StrengthStep {
  id: StepId;
  mark: Mark;
  findings: Finding[];
}
export interface PlanetStrength {
  planet: GrahaId;
  verdict: Verdict;
  steps: StrengthStep[];
}

type Planet = BasePlanet & { retrograde?: boolean };
type Relation = 'greatFriend' | 'friend' | 'neutral' | 'enemy' | 'greatEnemy';
const FRIENDSHIP = planetData.naturalFriendship as Record<string, { friends: string[]; enemies: string[] }>;
const DIGNITY = planetData.dignity as Record<string, { own: number[]; exaltation: { rasi: number } }>;
const STRONG = ['exalted', 'moolatrikona', 'ownSign'];
const isNode = (id: GrahaId) => id === 'Rahu' || id === 'Ketu';

/** Natural friendship combined with the friendship of position in this chart. */
export function compoundRelation(
  planet: GrahaId,
  planetRasi: number,
  other: GrahaId,
  otherRasi: number,
): Relation {
  const natural = FRIENDSHIP[planet].friends.includes(other)
    ? 1
    : FRIENDSHIP[planet].enemies.includes(other)
      ? -1
      : 0;
  const temporary = rules.temporaryFriendPlaces.includes(countFrom(planetRasi, otherRasi)) ? 1 : -1;
  const sum = natural + temporary;
  return sum >= 2
    ? 'greatFriend'
    : sum === 1
      ? 'friend'
      : sum === 0
        ? 'neutral'
        : sum === -1
          ? 'enemy'
          : 'greatEnemy';
}

const markOf = (good: boolean, bad: boolean): Mark => (good === bad ? 'neutral' : good ? 'good' : 'bad');

export function planetStrengths(chart: RuleChart<Planet>): PlanetStrength[] {
  const v = new ChartView<Planet>(chart);
  const rasi = (id: string) => v.p(id as GrahaId).rasi;
  const { bav } = computeAshtakavarga({
    Sun: rasi('Sun'),
    Moon: rasi('Moon'),
    Mars: rasi('Mars'),
    Mercury: rasi('Mercury'),
    Jupiter: rasi('Jupiter'),
    Venus: rasi('Venus'),
    Saturn: rasi('Saturn'),
    Lagna: v.lagnaRasi,
  });
  const sun = v.p('Sun').longitude;
  const waxing = norm360(v.p('Moon').longitude - sun) < 180;
  const benefics = (waxing ? [...houseRules.benefics, 'Moon'] : houseRules.benefics) as GrahaId[];
  const malefics = houseRules.malefics as GrahaId[];

  const one = (id: GrahaId): PlanetStrength => {
    const p = v.p(id);
    const house = v.house(id);
    const steps: StrengthStep[] = [];
    const add = (step: StepId, mark: Mark, ...findings: Finding[]) =>
      steps.push({ id: step, mark, findings });
    const { dignity } = dignityOf(id, p.longitude);
    const combust = isCombust(id, p.longitude, sun, p.retrograde ?? false);
    const neecha = dignity === 'debilitated';
    const rescued = neecha && neechaChecks(v, id).some((c) => c.applied);
    const lord = rasiLord(p.rasi);

    // 1. Dignity
    if (!isNode(id)) {
      if (STRONG.includes(dignity))
        add('dignity', 'good', { key: 'judge.dignity', terms: { dignity: `dignity.${dignity}` } });
      else if (neecha)
        add('dignity', rescued ? 'neutral' : 'bad', {
          key: rescued ? 'judge.neechaCancelled' : 'judge.neecha',
        });
      else {
        const relation = compoundRelation(id, p.rasi, lord, v.p(lord).rasi);
        const mark: Mark =
          relation === 'neutral' ? 'neutral' : relation.toLowerCase().includes('friend') ? 'good' : 'bad';
        add('dignity', mark, {
          key: 'judge.relation',
          terms: { lord: planetTerm(lord), relation: `judge.rel.${relation}` },
        });
      }
    }

    // 2. House
    const goodHere =
      rules.goodHouses.includes(house) || (malefics.includes(id) && rules.maleficsDoWellIn.includes(house));
    add('house', markOf(goodHere, !goodHere && rules.weakHouses.includes(house)), {
      key: 'judge.house',
      nums: { house },
    });

    // 3. Asthangam, vakram, yuddham, vargottamam – only what applies
    const state: Finding[] = [];
    if (combust) state.push({ key: 'judge.combust' });
    const retro = !isNode(id) && Boolean(p.retrograde);
    if (retro) state.push({ key: 'judge.vakram' });
    const vargottama = navamsaRasi(p.longitude) === p.rasi;
    if (vargottama) state.push({ key: 'judge.vargottama' });
    const fighting = (rules.yuddhamPlanets as GrahaId[]).includes(id)
      ? (rules.yuddhamPlanets as GrahaId[]).filter(
          (o) => o !== id && angularDistance(p.longitude, v.p(o).longitude) <= rules.yuddhamDegrees,
        )
      : [];
    for (const o of fighting) state.push({ key: 'judge.yuddham', terms: { planet: planetTerm(o) } });
    if (state.length) add('state', markOf(retro || vargottama, combust), ...state);

    // 4. Company and aspects
    const influences: Finding[] = [];
    let helped = false;
    let harmed = false;
    for (const other of new Set([...benefics, ...malefics])) {
      // Rahu and Ketu always face each other, so that pair says nothing about either.
      if (other === id || (isNode(id) && isNode(other))) continue;
      const joined = v.p(other).rasi === p.rasi;
      if (!joined && !v.aspects(other, p.rasi)) continue;
      if (benefics.includes(other)) helped = true;
      else harmed = true;
      influences.push({
        key: joined ? 'judge.joined' : 'judge.aspected',
        terms: { planet: planetTerm(other) },
      });
    }
    add('company', markOf(helped, harmed), ...(influences.length ? influences : [{ key: 'judge.alone' }]));

    // 5. Star lord, 6. dispositor
    const star = nakshatraLord(p.nakshatra);
    add('starLord', planetMark(v, star, rules.weakHouses), {
      key: 'judge.starLord',
      terms: { lord: planetTerm(star) },
    });
    if (lord !== id)
      add('dispositor', planetMark(v, lord, rules.weakHouses), {
        key: 'judge.dispositor',
        terms: { lord: planetTerm(lord) },
      });

    if (!isNode(id)) {
      // 7. Navamsam, 8. ashtakavarga
      const nav = navamsaRasi(p.longitude);
      const exalt = DIGNITY[id].exaltation.rasi;
      const up = nav === exalt || DIGNITY[id].own.includes(nav);
      const down = countFrom(exalt, nav) === 7;
      add('navamsa', markOf(up, down), {
        key: up ? 'judge.navamsaGood' : down ? 'judge.navamsaBad' : 'judge.navamsaPlain',
        terms: { rasi: `rasiShort.${nav}` },
      });
      const n = bav[id as AvPlanet][p.rasi];
      add('bindus', markOf(n >= rules.bindus.good, n <= rules.bindus.bad), {
        key: 'judge.bindus',
        nums: { n },
      });
    }

    const good = steps.filter((s) => s.mark === 'good').length;
    const bad = steps.filter((s) => s.mark === 'bad').length;
    let verdict: Verdict =
      good - bad >= rules.margin ? 'strong' : bad - good >= rules.margin ? 'weak' : 'mixed';
    if (verdict === 'strong' && (combust || (neecha && !rescued))) verdict = 'mixed';
    return { planet: id, verdict, steps };
  };

  return (['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu'] as GrahaId[]).map(
    one,
  );
}
