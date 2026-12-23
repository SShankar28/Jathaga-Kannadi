/**
 * marriageHouse.ts – a house rated healthy, mixed or weak for marriage matching, by counting what
 * adds strength and what takes it away (owner's porutham guidebook, Part 6, step 1). This is separate
 * from rules/judge/house.ts, which judges a single person's chart. Settings: chart.json.
 */
import planetData from '../../data/planets.json';
import { navamsaRasi } from '../../engine/divisional';
import { nthRasiFrom } from '../../engine/math';
import { dignityOf, isCombust } from '../../engine/planets';
import type { Chart, Dignity, PlanetId } from '../../engine/types';
import { ChartView } from '../chartView';
import settings from './chart.json';

export type Health = 'healthy' | 'mixed' | 'weak';
export type Strength = 'lordPlace' | 'lordDignity' | 'benefic' | 'guruAspect' | 'lordNavamsa';
export type Weakness = 'lordBadPlace' | 'lordFallen' | 'malefic' | 'maleficAspects' | 'hemmed';

export interface MarriageHouse {
  house: number;
  rating: Health;
  strengths: Strength[];
  weaknesses: Weakness[];
}

export const MALEFICS: PlanetId[] = ['Sun', 'Mars', 'Saturn', 'Rahu', 'Ketu'];
const STRONG: Dignity[] = ['exalted', 'moolatrikona', 'ownSign'];
const DIGNITY = planetData.dignity as Record<string, { own: number[]; exaltation: { rasi: number } }>;

export function healthOf(strengths: number, weaknesses: number): Health {
  const by = settings.marriageHouses.clearBy;
  if (strengths - weaknesses >= by || (weaknesses === 0 && strengths > 0)) return 'healthy';
  return weaknesses - strengths >= by ? 'weak' : 'mixed';
}

export function marriageHouse(chart: Chart, house: number): MarriageHouse {
  const v = new ChartView(chart);
  const t = settings.marriageHouses;
  const rasi = nthRasiFrom(v.lagnaRasi, house);
  const lord = v.lordOf(house);
  const lp = v.p(lord);
  const lordHouse = v.house(lord);
  const dignity = dignityOf(lord, lp.longitude).dignity;
  const sun = v.p('Sun').longitude;
  const inside = (r: number) => chart.planets.filter((p) => p.rasi === r).map((p) => p.id);
  const malefic = (r: number) => inside(r).some((id) => MALEFICS.includes(id));
  // Budhan counts as strong unless fallen, combust or joined with a malefic.
  const mercury = v.p('Mercury');
  const strongMercury =
    dignityOf('Mercury', mercury.longitude).dignity !== 'debilitated' &&
    !isCombust(
      'Mercury',
      mercury.longitude,
      sun,
      chart.planets.find((p) => p.id === 'Mercury')!.retrograde,
    ) &&
    !malefic(mercury.rasi);

  const strengths: Strength[] = [];
  const weaknesses: Weakness[] = [];
  // The 8th lord sitting in the 8th itself is good.
  const ownEighth = house === 8 && lordHouse === 8;
  if (t.lordGoodHouses.includes(lordHouse) || ownEighth) strengths.push('lordPlace');
  if (t.lordBadHouses.includes(lordHouse) && !ownEighth) weaknesses.push('lordBadPlace');
  if (STRONG.includes(dignity)) strengths.push('lordDignity');
  const here = inside(rasi);
  if (here.includes('Jupiter') || here.includes('Venus') || (here.includes('Mercury') && strongMercury))
    strengths.push('benefic');
  if (v.aspects('Jupiter', rasi)) strengths.push('guruAspect');
  const navamsa = navamsaRasi(lp.longitude);
  const nd = DIGNITY[lord];
  if (nd.own.includes(navamsa) || nd.exaltation.rasi === navamsa) strengths.push('lordNavamsa');
  const combust = isCombust(lord, lp.longitude, sun, chart.planets.find((p) => p.id === lord)!.retrograde);
  if (dignity === 'debilitated' || combust) weaknesses.push('lordFallen');
  if (here.some((id) => MALEFICS.includes(id))) weaknesses.push('malefic');
  if (MALEFICS.filter((id) => v.p(id).rasi !== rasi && v.aspects(id, rasi)).length >= 2)
    weaknesses.push('maleficAspects');
  if (malefic((rasi + 11) % 12) && malefic((rasi + 1) % 12)) weaknesses.push('hemmed');

  return { house, rating: healthOf(strengths.length, weaknesses.length), strengths, weaknesses };
}
