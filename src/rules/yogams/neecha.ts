/**
 * neecha.ts – what cancels a debilitated (neecham) planet. Shared by the Neecha Bhanga yogam and the
 * house judgement. Conditions: neechaBhanga.json (reviewStatus: pending).
 */
import planetData from '../../data/planets.json';
import { navamsaRasi } from '../../engine/divisional';
import { countFrom } from '../../engine/math';
import { rasiLord } from '../../engine/nakshatra';
import type { PlanetId } from '../../engine/types';
import { planetTerm, rasiTerm, type BasePlanet, type ChartView, type Finding } from '../chartView';
import rules from './neechaBhanga.json';

export const EXALTATION = Object.fromEntries(
  Object.entries(planetData.dignity).map(([id, d]) => [id, d.exaltation.rasi]),
) as Record<string, number>;

export interface NeechaCheck {
  id: string;
  applied: boolean;
  finding: Finding;
}

/** Each enabled condition for planet `id`, which the caller has found to be debilitated. */
export function neechaChecks<P extends BasePlanet>(v: ChartView<P>, id: PlanetId): NeechaCheck[] {
  const moonRasi = v.p('Moon').rasi;
  /** Is planet `x` in a kendra from the lagna or from the Moon? (The Moon is not counted from itself.) */
  const inKendra = (x: PlanetId) =>
    rules.kendras.includes(v.house(x)) ||
    (x !== 'Moon' && rules.kendras.includes(countFrom(moonRasi, v.p(x).rasi)));
  const p = v.p(id);
  const d = p.rasi;
  const debLord = rasiLord(d);
  const exaltedHere = (Object.keys(EXALTATION) as PlanetId[]).find((x) => EXALTATION[x] === d);
  return rules.conditions
    .filter((c) => c.enabled)
    .map((c): NeechaCheck => {
      switch (c.id) {
        case 'debilitationLordInKendra':
          return {
            id: c.id,
            applied: inKendra(debLord),
            finding: { key: 'yogam.nb.lordInKendra', terms: { lord: planetTerm(debLord) } },
          };
        case 'exaltationPlanetInKendra':
          return exaltedHere
            ? {
                id: c.id,
                applied: inKendra(exaltedHere),
                finding: { key: 'yogam.nb.exaltPlanetInKendra', terms: { lord: planetTerm(exaltedHere) } },
              }
            : {
                id: c.id,
                applied: false,
                finding: { key: 'yogam.nb.noExaltPlanet', terms: { rasi: rasiTerm(d) } },
              };
        case 'exaltationLordInKendra': {
          const lord = rasiLord(EXALTATION[id]);
          return {
            id: c.id,
            applied: lord !== id && inKendra(lord),
            finding: { key: 'yogam.nb.exaltLordInKendra', terms: { lord: planetTerm(lord) } },
          };
        }
        case 'withDebilitationLord':
          return {
            id: c.id,
            applied: v.p(debLord).rasi === d || v.aspects(debLord, d),
            finding: {
              key: 'yogam.nb.withLord',
              terms: { planet: planetTerm(id), lord: planetTerm(debLord) },
            },
          };
        case 'exaltedInNavamsa':
          return {
            id: c.id,
            applied: navamsaRasi(p.longitude) === EXALTATION[id],
            finding: { key: 'yogam.nb.navamsa', terms: { planet: planetTerm(id) } },
          };
        default:
          throw new Error(`Unknown Neecha Bhanga condition ${c.id}`);
      }
    });
}
