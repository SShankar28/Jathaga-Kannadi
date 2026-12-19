/**
 * detect.ts – the Phase 2 yogams (build spec §7.4).
 *
 * Each yogam returns a status (present | cancelled | absent), one instance per way it is formed
 * (Raja and Dhana yogams can form several times), a strength per instance from the dignity and
 * combustion of the planets involved, and findings for the "Why?" panel.
 * Definitions come from the JSON files in this folder (reviewStatus: pending).
 */
import planetData from '../../data/planets.json';
import { countFrom, nthRasiFrom } from '../../engine/math';
import { rasiLord } from '../../engine/nakshatra';
import type { Dignity, PlanetId } from '../../engine/types';
import { ChartView, planetTerm, rasiTerm, type BasePlanet, type Finding, type RuleChart } from '../chartView';
import budhaAdityaRules from './budhaAditya.json';
import chandraMangalaRules from './chandraMangala.json';
import dhanaRules from './dhana.json';
import gajakesariRules from './gajakesari.json';
import kemadrumaRules from './kemadruma.json';
import neechaBhangaRules from './neechaBhanga.json';
import panchaRules from './panchaMahapurusha.json';
import rajaRules from './raja.json';
import viparitaRules from './viparita.json';

export type YogamId =
  | 'gajakesari'
  | 'panchaMahapurusha'
  | 'budhaAditya'
  | 'chandraMangala'
  | 'raja'
  | 'dhana'
  | 'neechaBhanga'
  | 'viparita'
  | 'kemadruma';
export type YogamStatus = 'present' | 'cancelled' | 'absent';
export type Strength = 'strong' | 'medium' | 'weak';

export interface YogamPlanet extends BasePlanet {
  dignity: Dignity;
  combust: boolean;
  navamsaRasi: number;
}
export type YogamChart = RuleChart<YogamPlanet>;
type View = ChartView<YogamPlanet>;

export interface YogamInstance {
  /** Glossary key of the named variety (e.g. 'yogam.pm.hamsa'), if any. */
  nameKey?: string;
  planets: PlanetId[];
  strength: Strength;
  findings: Finding[];
}

export interface YogamCheck {
  id: string;
  applied: boolean;
  finding: Finding;
}

export interface YogamResult {
  id: YogamId;
  status: YogamStatus;
  instances: YogamInstance[];
  /** Findings when there is no instance (why it is absent or cancelled). */
  findings: Finding[];
  checks: YogamCheck[];
  /** Kemadruma is an unfavourable yogam. */
  unfavourable: boolean;
  effectKey: string;
}

const KENDRAS = [1, 4, 7, 10];
type Link = 'conjunction' | 'mutualAspect' | 'exchange';
const EXALTATION = Object.fromEntries(
  Object.entries(planetData.dignity).map(([id, d]) => [id, d.exaltation.rasi]),
) as Record<string, number>;

// ---------- helpers ----------

function planetStrength(p: YogamPlanet): Strength {
  if (p.dignity === 'debilitated' || p.combust) return 'weak';
  if (p.dignity === 'exalted' || p.dignity === 'moolatrikona' || p.dignity === 'ownSign') return 'strong';
  return 'medium';
}

function combined(v: View, ids: PlanetId[]): { strength: Strength; findings: Finding[] } {
  const ps = ids.map((id) => v.p(id));
  const list = ps.map(planetStrength);
  const strength: Strength = list.includes('weak')
    ? 'weak'
    : list.every((s) => s === 'strong')
      ? 'strong'
      : 'medium';
  const findings: Finding[] = ps
    .filter((p) => p.dignity !== 'none')
    .map((p) => ({
      key: p.combust ? 'yogam.strength.planetCombust' : 'yogam.strength.planet',
      terms: { planet: planetTerm(p.id), dignity: `dignity.${p.dignity}` },
    }));
  return { strength, findings };
}

function linkBetween(v: View, a: PlanetId, b: PlanetId, allowed: string[]): Link | null {
  const pa = v.p(a);
  const pb = v.p(b);
  if (allowed.includes('conjunction') && pa.rasi === pb.rasi) return 'conjunction';
  if (allowed.includes('exchange') && rasiLord(pa.rasi) === b && rasiLord(pb.rasi) === a) return 'exchange';
  if (allowed.includes('mutualAspect') && v.aspects(a, pb.rasi) && v.aspects(b, pa.rasi))
    return 'mutualAspect';
  return null;
}

function housesOwnedBy(v: View, id: PlanetId): number[] {
  return Array.from({ length: 12 }, (_, i) => i + 1).filter((h) => v.lordOf(h) === id);
}

function instance(v: View, planets: PlanetId[], findings: Finding[], nameKey?: string): YogamInstance {
  const s = combined(v, planets);
  return { nameKey, planets, strength: s.strength, findings: [...findings, ...s.findings] };
}

function out(
  id: YogamId,
  effectKey: string,
  instances: YogamInstance[],
  noneFindings: Finding[],
  extra: Partial<Pick<YogamResult, 'status' | 'checks' | 'unfavourable'>> = {},
): YogamResult {
  return {
    id,
    status: instances.length ? 'present' : 'absent',
    instances,
    findings: instances.length ? [] : noneFindings,
    checks: [],
    unfavourable: false,
    effectKey,
    ...extra,
  };
}

// ---------- the yogams ----------

function gajakesari(v: View): YogamResult {
  const moon = v.p('Moon');
  const house = countFrom(moon.rasi, v.p('Jupiter').rasi);
  const hit = gajakesariRules.kendrasFromMoon.includes(house);
  const f: Finding = { key: hit ? 'yogam.gajakesari.hit' : 'yogam.gajakesari.none', nums: { house } };
  return out('gajakesari', gajakesariRules.effectKey, hit ? [instance(v, ['Jupiter', 'Moon'], [f])] : [], [
    f,
  ]);
}

function panchaMahapurusha(v: View): YogamResult {
  const instances: YogamInstance[] = [];
  for (const [id, name] of Object.entries(panchaRules.planets) as [PlanetId, string][]) {
    const p = v.p(id);
    const house = v.house(id);
    if (panchaRules.dignities.includes(p.dignity) && panchaRules.kendras.includes(house)) {
      instances.push(
        instance(
          v,
          [id],
          [
            {
              key: 'yogam.panchaMahapurusha.hit',
              nums: { house },
              terms: { planet: planetTerm(id), dignity: `dignity.${p.dignity}` },
            },
          ],
          `yogam.pm.${name}`,
        ),
      );
    }
  }
  return out('panchaMahapurusha', panchaRules.effectKey, instances, [
    { key: 'yogam.panchaMahapurusha.none' },
  ]);
}

function together(
  v: View,
  id: YogamId,
  effectKey: string,
  a: PlanetId,
  b: PlanetId,
  aspectToo: boolean,
): YogamResult {
  const link = linkBetween(v, a, b, aspectToo ? ['conjunction', 'mutualAspect'] : ['conjunction']);
  if (!link) return out(id, effectKey, [], [{ key: `yogam.${id}.none` }]);
  const f: Finding =
    link === 'conjunction'
      ? { key: 'yogam.together', terms: { a: planetTerm(a), b: planetTerm(b), rasi: rasiTerm(v.p(a).rasi) } }
      : { key: 'yogam.mutualAspect', terms: { a: planetTerm(a), b: planetTerm(b) } };
  return out(id, effectKey, [instance(v, [a, b], [f])], []);
}

function lordLinks(
  v: View,
  groupA: PlanetId[],
  groupB: PlanetId[],
  links: string[],
  key: string,
): YogamInstance[] {
  const seen = new Set<string>();
  const instances: YogamInstance[] = [];
  for (const a of groupA)
    for (const b of groupB) {
      if (a === b) continue;
      const pairKey = [a, b].sort().join('+');
      if (seen.has(pairKey)) continue;
      seen.add(pairKey);
      const link = linkBetween(v, a, b, links);
      if (!link) continue;
      instances.push(
        instance(
          v,
          [a, b],
          [
            {
              key,
              terms: { a: planetTerm(a), b: planetTerm(b), link: `yogam.link.${link}` },
              raw: { aHouses: housesOwnedBy(v, a).join(', '), bHouses: housesOwnedBy(v, b).join(', ') },
            },
          ],
        ),
      );
    }
  return instances;
}

function raja(v: View): YogamResult {
  const kendraLords = [...new Set(rajaRules.kendras.map((h) => v.lordOf(h)))];
  const trikonaLords = [...new Set(rajaRules.trikonas.map((h) => v.lordOf(h)))];
  const instances = lordLinks(v, kendraLords, trikonaLords, rajaRules.links, 'yogam.raja.link');
  if (rajaRules.includeYogakaraka) {
    for (const id of new Set([...kendraLords, ...trikonaLords])) {
      const owned = housesOwnedBy(v, id);
      if (owned.some((h) => [4, 7, 10].includes(h)) && owned.some((h) => [5, 9].includes(h))) {
        instances.unshift(
          instance(
            v,
            [id],
            [
              {
                key: 'yogam.raja.yogakaraka',
                terms: { planet: planetTerm(id) },
                raw: { houses: owned.join(', ') },
              },
            ],
            'yogam.yogakaraka',
          ),
        );
      }
    }
  }
  return out('raja', rajaRules.effectKey, instances, [{ key: 'yogam.raja.none' }]);
}

function dhana(v: View): YogamResult {
  const houses = dhanaRules.includeLagnaLord ? [1, ...dhanaRules.houses] : dhanaRules.houses;
  const lords = [...new Set(houses.map((h) => v.lordOf(h)))];
  const instances = lordLinks(v, lords, lords, dhanaRules.links, 'yogam.dhana.link');
  return out('dhana', dhanaRules.effectKey, instances, [{ key: 'yogam.dhana.none' }]);
}

function neechaBhanga(v: View): YogamResult {
  const instances: YogamInstance[] = [];
  const noneFindings: Finding[] = [];
  const checks: YogamCheck[] = [];
  const moonRasi = v.p('Moon').rasi;
  /** Is planet `id` in a kendra from the lagna or from the Moon? (The Moon is not counted from itself.) */
  const inKendra = (id: PlanetId) =>
    neechaBhangaRules.kendras.includes(v.house(id)) ||
    (id !== 'Moon' && neechaBhangaRules.kendras.includes(countFrom(moonRasi, v.p(id).rasi)));
  for (const id of Object.keys(EXALTATION) as PlanetId[]) {
    const p = v.p(id);
    if (p.dignity !== 'debilitated') continue;
    const d = p.rasi;
    const debLord = rasiLord(d);
    const exaltedHere = (Object.keys(EXALTATION) as PlanetId[]).find((x) => EXALTATION[x] === d);
    const base: Finding = {
      key: 'yogam.neechaBhanga.debilitated',
      terms: { planet: planetTerm(id), rasi: rasiTerm(d) },
    };
    const these: YogamCheck[] = neechaBhangaRules.conditions
      .filter((c) => c.enabled)
      .map((c): YogamCheck => {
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
              applied: p.navamsaRasi === EXALTATION[id],
              finding: { key: 'yogam.nb.navamsa', terms: { planet: planetTerm(id) } },
            };
          default:
            throw new Error(`Unknown Neecha Bhanga condition ${c.id}`);
        }
      });
    checks.push(...these);
    const applied = these.filter((c) => c.applied);
    if (applied.length) {
      const inst = instance(v, [id], [base, ...applied.map((c) => c.finding)]);
      inst.strength = applied.length >= 2 ? 'strong' : 'medium';
      instances.push(inst);
    } else noneFindings.push(base, { key: 'yogam.nb.noCancellation' });
  }
  if (!instances.length && !noneFindings.length) noneFindings.push({ key: 'yogam.neechaBhanga.none' });
  return { ...out('neechaBhanga', neechaBhangaRules.effectKey, instances, noneFindings), checks };
}

function viparita(v: View): YogamResult {
  const instances: YogamInstance[] = [];
  for (const h of viparitaRules.dusthanas) {
    const lord = v.lordOf(h);
    const house = v.house(lord);
    if (viparitaRules.dusthanas.includes(house)) {
      const name = (viparitaRules.names as Record<string, string>)[String(h)];
      instances.push(
        instance(
          v,
          [lord],
          [{ key: 'yogam.viparita.hit', nums: { lordOf: h, house }, terms: { planet: planetTerm(lord) } }],
          `yogam.vr.${name}`,
        ),
      );
    }
  }
  return out('viparita', viparitaRules.effectKey, instances, [{ key: 'yogam.viparita.none' }]);
}

function kemadruma(v: View): YogamResult {
  const counted = kemadrumaRules.countedPlanets as PlanetId[];
  const moonRasi = v.p('Moon').rasi;
  const sides = [nthRasiFrom(moonRasi, 2), nthRasiFrom(moonRasi, 12)];
  const supporting = counted.filter((id) => sides.includes(v.p(id).rasi));
  const base = { unfavourable: true };
  if (supporting.length) {
    const findings: Finding[] = supporting.map((id) => ({
      key: 'yogam.kemadruma.supported',
      terms: { planet: planetTerm(id) },
    }));
    return out('kemadruma', kemadrumaRules.effectKey, [], findings, base);
  }
  const checks: YogamCheck[] = kemadrumaRules.cancellations
    .filter((c) => c.enabled)
    .map((c) => {
      const from = c.id === 'planetInKendraFromMoon' ? moonRasi : v.lagnaRasi;
      const found = counted.find((id) => KENDRAS.includes(countFrom(from, v.p(id).rasi)));
      return {
        id: c.id,
        applied: Boolean(found),
        finding: {
          key:
            c.id === 'planetInKendraFromMoon'
              ? 'yogam.kemadruma.kendraFromMoon'
              : 'yogam.kemadruma.kendraFromLagna',
          terms: found ? { planet: planetTerm(found) } : { planet: 'yogam.noPlanet' },
        },
      };
    });
  const empty: Finding = { key: 'yogam.kemadruma.empty' };
  if (checks.some((c) => c.applied))
    return { ...out('kemadruma', kemadrumaRules.effectKey, [], [empty], base), status: 'cancelled', checks };
  return {
    ...out('kemadruma', kemadrumaRules.effectKey, [instance(v, ['Moon'], [empty])], [], base),
    checks,
  };
}

// ---------- all ----------

export const YOGAM_IDS: YogamId[] = [
  'gajakesari',
  'panchaMahapurusha',
  'budhaAditya',
  'chandraMangala',
  'raja',
  'dhana',
  'neechaBhanga',
  'viparita',
  'kemadruma',
];

export function computeYogams(chart: YogamChart): YogamResult[] {
  const v = new ChartView<YogamPlanet>(chart);
  return [
    gajakesari(v),
    panchaMahapurusha(v),
    together(v, 'budhaAditya', budhaAdityaRules.effectKey, 'Sun', 'Mercury', false),
    together(
      v,
      'chandraMangala',
      chandraMangalaRules.effectKey,
      'Moon',
      'Mars',
      chandraMangalaRules.includeMutualAspect,
    ),
    raja(v),
    dhana(v),
    neechaBhanga(v),
    viparita(v),
    kemadruma(v),
  ];
}
