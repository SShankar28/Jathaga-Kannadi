/**
 * detect.ts – the Phase 2 doshams (build spec §7.3).
 *
 * Each dosham returns a status (present | partial | cancelled | absent), the findings that explain it,
 * and every cancellation that was checked – together they make the "Why?" panel.
 * Findings carry i18n keys plus numbers and glossary keys, so the UI can show them in any language.
 * All houses, lists and cancellations come from the JSON files in this folder (reviewStatus: pending).
 * Pure: works on a computed chart (or any object with the same shape).
 */
import { angularDistance, countFrom, nthRasiFrom } from '../../engine/math';
import { rasiLord } from '../../engine/nakshatra';
import { aspectOffsets } from '../../engine/planets';
import type { Gender, PlanetId, Settings } from '../../engine/types';
import brahmahathiRules from './brahmahathi.json';
import gandantaRules from './gandanta.json';
import grahanaRules from './grahana.json';
import guruChandalaRules from './guruChandala.json';
import kalaSarpaRules from './kalaSarpa.json';
import nakshatraRules from './nakshatraDosham.json';
import pitruRules from './pitru.json';
import rahuKetuRules from './rahuKetu.json';
import saniRules from './sani.json';
import sevvaiRules from './sevvai.json';

export type DoshamStatus = 'present' | 'partial' | 'cancelled' | 'absent';
export type DoshamId =
  | 'sevvai'
  | 'rahuKetu'
  | 'kalaSarpa'
  | 'nakshatra'
  | 'gandanta'
  | 'pitru'
  | 'grahana'
  | 'guruChandala'
  | 'brahmahathi'
  | 'sani';

/** One sentence of explanation: an i18n key with numbers and glossary keys to fill it. */
export interface Finding {
  key: string;
  nums?: Record<string, number>;
  terms?: Record<string, string>;
}

export interface CancellationCheck {
  id: string;
  applied: boolean;
  finding: Finding;
}

export interface DoshamResult {
  id: DoshamId;
  status: DoshamStatus;
  findings: Finding[];
  cancellations: CancellationCheck[];
  /** True when the dosham has no cancellation list yet (shown as "pending"). */
  noCancellationTable: boolean;
  informational: boolean;
}

/** The parts of a computed Chart the doshams need. */
export interface DoshamChart {
  input: { gender: Gender };
  settings: Pick<Settings, 'rahuKetuSpecialAspects'>;
  lagna: { longitude: number; rasi: number };
  planets: { id: PlanetId; longitude: number; rasi: number; nakshatra: number; pada: number }[];
}

const SEVEN: PlanetId[] = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn'];

class View {
  constructor(private readonly c: DoshamChart) {}
  get lagnaRasi() {
    return this.c.lagna.rasi;
  }
  get lagnaLongitude() {
    return this.c.lagna.longitude;
  }
  p(id: PlanetId) {
    return this.c.planets.find((x) => x.id === id)!;
  }
  /** Does planet `id` aspect rasi `target` (by its own aspect counts)? */
  aspects(id: PlanetId, target: number): boolean {
    return aspectOffsets(id, this.c.settings).includes(countFrom(this.p(id).rasi, target));
  }
  houseFromLagna(rasi: number) {
    return countFrom(this.lagnaRasi, rasi);
  }
  get gender() {
    return this.c.input.gender;
  }
}

const rasiTerm = (r: number) => `rasiShort.${r}`;
const planetTerm = (id: PlanetId) => `planet.${id}`;
const round1 = (x: number) => Math.round(x * 10) / 10;

function result(
  id: DoshamId,
  status: DoshamStatus,
  findings: Finding[],
  cancellations: CancellationCheck[] = [],
  extra: Partial<Pick<DoshamResult, 'noCancellationTable' | 'informational'>> = {},
): DoshamResult {
  return { id, status, findings, cancellations, noCancellationTable: false, informational: false, ...extra };
}

// ---------- Sevvai ----------

type SevvaiCancel = { id: string; enabled: boolean; rasis?: number[]; table?: Record<string, number[]> };

function sevvai(v: View): DoshamResult {
  const mars = v.p('Mars');
  const refs: Record<string, number> = {
    lagna: v.lagnaRasi,
    moon: v.p('Moon').rasi,
    venus: v.p('Venus').rasi,
  };
  const rules = sevvaiRules.cancellations as SevvaiCancel[];
  const jupiter = v.p('Jupiter');
  const hits = (sevvaiRules.references as string[])
    .map((ref) => ({ ref, house: countFrom(refs[ref], mars.rasi) }))
    .filter((h) => sevvaiRules.houses.includes(h.house));
  if (hits.length === 0) {
    return result('sevvai', 'absent', [{ key: 'dosham.sevvai.none', terms: { rasi: rasiTerm(mars.rasi) } }]);
  }

  const checksFor = (house: number): CancellationCheck[] =>
    rules
      .filter((c) => c.enabled)
      .map((c) => {
        switch (c.id) {
          case 'ownOrExalted':
            return {
              id: c.id,
              applied: c.rasis!.includes(mars.rasi),
              finding: { key: 'dosham.cancel.ownOrExalted', terms: { rasi: rasiTerm(mars.rasi) } },
            };
          case 'houseSign':
            return {
              id: c.id,
              applied: (c.table![String(house)] ?? []).includes(mars.rasi),
              finding: {
                key: 'dosham.cancel.houseSign',
                nums: { house },
                terms: { rasi: rasiTerm(mars.rasi) },
              },
            };
          case 'jupiterConjunctionOrAspect':
            return {
              id: c.id,
              applied: jupiter.rasi === mars.rasi || v.aspects('Jupiter', mars.rasi),
              finding: { key: 'dosham.cancel.jupiter' },
            };
          case 'moonConjunction':
            return {
              id: c.id,
              applied: v.p('Moon').rasi === mars.rasi,
              finding: { key: 'dosham.cancel.moon' },
            };
          case 'lagnaRasi':
            return {
              id: c.id,
              applied: c.rasis!.includes(v.lagnaRasi),
              finding: { key: 'dosham.cancel.lagnaRasi', terms: { rasi: rasiTerm(v.lagnaRasi) } },
            };
          default:
            throw new Error(`Unknown Sevvai cancellation ${c.id}`);
        }
      });

  const findings: Finding[] = [];
  const cancellations: CancellationCheck[] = [];
  let uncancelledLagna = false;
  let uncancelledOther = false;
  for (const h of hits) {
    const checks = checksFor(h.house);
    const cancelled = checks.some((c) => c.applied);
    findings.push({
      key: cancelled ? 'dosham.sevvai.hitCancelled' : 'dosham.sevvai.hit',
      nums: { house: h.house },
      terms: { ref: `dosham.ref.${h.ref}`, rasi: rasiTerm(mars.rasi) },
    });
    for (const c of checks)
      if (!cancellations.some((x) => x.id === c.id && x.applied === c.applied)) cancellations.push(c);
    if (!cancelled) {
      if (h.ref === 'lagna') uncancelledLagna = true;
      else uncancelledOther = true;
    }
  }
  const status: DoshamStatus = uncancelledLagna ? 'present' : uncancelledOther ? 'partial' : 'cancelled';
  return result('sevvai', status, findings, dedupeChecks(cancellations));
}

/** One line per cancellation id; if it applied for any placement, show the applied version. */
function dedupeChecks(list: CancellationCheck[]): CancellationCheck[] {
  const out = new Map<string, CancellationCheck>();
  for (const c of list) if (!out.has(c.id) || c.applied) out.set(c.id, c);
  return [...out.values()];
}

// ---------- Rahu-Ketu ----------

function rahuKetu(v: View): DoshamResult {
  const refs: Record<string, number> = { lagna: v.lagnaRasi, moon: v.p('Moon').rasi };
  const findings: Finding[] = [];
  let fromLagna = false;
  for (const ref of rahuKetuRules.references) {
    for (const node of ['Rahu', 'Ketu'] as PlanetId[]) {
      const house = countFrom(refs[ref], v.p(node).rasi);
      if (rahuKetuRules.houses.includes(house)) {
        findings.push({
          key: 'dosham.rahuKetu.hit',
          nums: { house },
          terms: { planet: planetTerm(node), ref: `dosham.ref.${ref}` },
        });
        if (ref === 'lagna') fromLagna = true;
      }
    }
  }
  const noTable = rahuKetuRules.cancellations.length === 0;
  if (findings.length === 0)
    return result('rahuKetu', 'absent', [{ key: 'dosham.rahuKetu.none' }], [], {
      noCancellationTable: noTable,
    });
  return result('rahuKetu', fromLagna ? 'present' : 'partial', findings, [], {
    noCancellationTable: noTable,
  });
}

// ---------- Kala Sarpa ----------

function kalaSarpa(v: View): DoshamResult {
  const rahu = v.p('Rahu').longitude;
  const onRahuSide = (lon: number) => (((lon - rahu) % 360) + 360) % 360 < 180;
  const sideA = SEVEN.filter((id) => onRahuSide(v.p(id).longitude));
  const sideB = SEVEN.filter((id) => !onRahuSide(v.p(id).longitude));
  const majority = sideA.length >= sideB.length ? sideA : sideB;
  const outside = majority === sideA ? sideB : sideA;
  const rahuHouse = v.houseFromLagna(v.p('Rahu').rasi);
  const type = `kalaSarpa.${kalaSarpaRules.typesByRahuHouse[rahuHouse - 1]}`;
  const extra = { informational: kalaSarpaRules.informational };
  if (outside.length === 0)
    return result(
      'kalaSarpa',
      'present',
      [{ key: 'dosham.kalaSarpa.full', nums: { house: rahuHouse }, terms: { type } }],
      [],
      extra,
    );
  if (outside.length === 1 && kalaSarpaRules.allowOneOutside)
    return result(
      'kalaSarpa',
      'partial',
      [
        {
          key: 'dosham.kalaSarpa.partial',
          nums: { house: rahuHouse },
          terms: { type, planet: planetTerm(outside[0]) },
        },
      ],
      [],
      extra,
    );
  return result('kalaSarpa', 'absent', [{ key: 'dosham.kalaSarpa.none' }], [], extra);
}

// ---------- Moolam / Ayilyam / Kettai ----------

function nakshatra(v: View): DoshamResult {
  const moon = v.p('Moon');
  const entry = (nakshatraRules.stars as Record<string, { concern: string; padas: number[] }>)[
    String(moon.nakshatra)
  ];
  if (!entry || !entry.padas.includes(moon.pada)) {
    return result('nakshatra', 'absent', [
      { key: 'dosham.nakshatra.none', terms: { star: `nakshatra.${moon.nakshatra}` } },
    ]);
  }
  const base: Finding = {
    key: 'dosham.nakshatra.hit',
    nums: { pada: moon.pada },
    terms: { star: `nakshatra.${moon.nakshatra}`, concern: `dosham.concern.${entry.concern}` },
  };
  if (v.gender === nakshatraRules.appliesTo)
    return result('nakshatra', 'present', [base], [], { noCancellationTable: true });
  return result('nakshatra', 'partial', [base, { key: 'dosham.nakshatra.mainlyBride' }], [], {
    noCancellationTable: true,
  });
}

// ---------- Gandanta ----------

function gandanta(v: View): DoshamResult {
  const check = (lon: number) => {
    for (const j of gandantaRules.junctions) {
      const d = angularDistance(lon, j.longitude);
      if (d <= gandantaRules.zoneDegrees) return { junction: j.id, minutes: round1(d * 60) };
    }
    return null;
  };
  const moon = check(v.p('Moon').longitude);
  const lagnaHit = check(v.lagnaLongitude);
  const findings: Finding[] = [];
  for (const [point, hit] of [
    ['moon', moon],
    ['lagna', lagnaHit],
  ] as const) {
    if (hit)
      findings.push({
        key: 'dosham.gandanta.hit',
        nums: { minutes: hit.minutes },
        terms: { point: `dosham.ref.${point}`, junction: `gandanta.${hit.junction}` },
      });
  }
  if (findings.length === 0) return result('gandanta', 'absent', [{ key: 'dosham.gandanta.none' }]);
  return result('gandanta', moon ? 'present' : 'partial', findings, [], { noCancellationTable: true });
}

// ---------- Affliction helper (Pitru, Sani) ----------

/** Afflictions of a target rasi by the given planets: same rasi (joined) or aspect. */
function afflictions(v: View, target: { term: string; rasi: number }, by: PlanetId[], countAspects: boolean) {
  const joined: Finding[] = [];
  const aspected: Finding[] = [];
  for (const id of by) {
    if (v.p(id).rasi === target.rasi)
      joined.push({
        key: 'dosham.affliction.joined',
        terms: { target: target.term, planet: planetTerm(id), rasi: rasiTerm(target.rasi) },
      });
    else if (countAspects && v.aspects(id, target.rasi))
      aspected.push({
        key: 'dosham.affliction.aspect',
        terms: { target: target.term, planet: planetTerm(id), rasi: rasiTerm(target.rasi) },
      });
  }
  return { joined, aspected };
}

function fromAfflictions(
  id: DoshamId,
  list: ReturnType<typeof afflictions>[],
  noneKey: string,
): DoshamResult {
  const joined = list.flatMap((x) => x.joined);
  const aspected = list.flatMap((x) => x.aspected);
  if (joined.length === 0 && aspected.length === 0)
    return result(id, 'absent', [{ key: noneKey }], [], { noCancellationTable: true });
  return result(id, joined.length ? 'present' : 'partial', [...joined, ...aspected], [], {
    noCancellationTable: true,
  });
}

// ---------- Pitru ----------

function pitru(v: View): DoshamResult {
  const by = pitruRules.afflicters as PlanetId[];
  const ninth = nthRasiFrom(v.lagnaRasi, 9);
  const ninthLord = rasiLord(ninth);
  const targets: Record<string, { term: string; rasi: number }> = {
    sun: { term: 'dosham.target.sun', rasi: v.p('Sun').rasi },
    ninthHouse: { term: 'dosham.target.ninthHouse', rasi: ninth },
    ninthLord: { term: 'dosham.target.ninthLord', rasi: v.p(ninthLord).rasi },
  };
  const list = pitruRules.targets.map((t) =>
    // A planet does not afflict itself (e.g. Saturn as 9th lord).
    afflictions(
      v,
      targets[t],
      t === 'ninthLord' ? by.filter((b) => b !== ninthLord) : by,
      pitruRules.countAspects,
    ),
  );
  return fromAfflictions('pitru', list, 'dosham.pitru.none');
}

// ---------- Grahana ----------

function grahana(v: View): DoshamResult {
  const findings: Finding[] = [];
  for (const lum of grahanaRules.luminaries as PlanetId[])
    for (const node of grahanaRules.nodes as PlanetId[]) {
      const a = v.p(lum);
      const b = v.p(node);
      if (a.rasi === b.rasi)
        findings.push({
          key: 'dosham.together',
          nums: { degrees: round1(angularDistance(a.longitude, b.longitude)) },
          terms: { a: planetTerm(lum), b: planetTerm(node), rasi: rasiTerm(a.rasi) },
        });
    }
  if (findings.length === 0)
    return result('grahana', 'absent', [{ key: 'dosham.grahana.none' }], [], { noCancellationTable: true });
  return result('grahana', 'present', findings, [], { noCancellationTable: true });
}

// ---------- Guru Chandala ----------

function guruChandala(v: View): DoshamResult {
  const nodes: PlanetId[] = guruChandalaRules.includeKetu ? ['Rahu', 'Ketu'] : ['Rahu'];
  const jup = v.p('Jupiter');
  const findings: Finding[] = nodes
    .filter((n) => v.p(n).rasi === jup.rasi)
    .map((n) => ({
      key: 'dosham.together',
      nums: { degrees: round1(angularDistance(jup.longitude, v.p(n).longitude)) },
      terms: { a: planetTerm('Jupiter'), b: planetTerm(n), rasi: rasiTerm(jup.rasi) },
    }));
  if (findings.length === 0)
    return result('guruChandala', 'absent', [{ key: 'dosham.guruChandala.none' }], [], {
      noCancellationTable: true,
    });
  return result('guruChandala', 'present', findings, [], { noCancellationTable: true });
}

// ---------- Brahmahathi ----------

function brahmahathi(v: View): DoshamResult {
  const jup = v.p('Jupiter');
  const sat = v.p('Saturn');
  const extra = { noCancellationTable: true };
  if (brahmahathiRules.conjunction && jup.rasi === sat.rasi)
    return result(
      'brahmahathi',
      'present',
      [{ key: 'dosham.brahmahathi.joined', terms: { rasi: rasiTerm(jup.rasi) } }],
      [],
      extra,
    );
  if (brahmahathiRules.mutualAspect && v.aspects('Jupiter', sat.rasi) && v.aspects('Saturn', jup.rasi))
    return result('brahmahathi', 'partial', [{ key: 'dosham.brahmahathi.mutual' }], [], extra);
  return result('brahmahathi', 'absent', [{ key: 'dosham.brahmahathi.none' }], [], extra);
}

// ---------- Sani ----------

function sani(v: View): DoshamResult {
  const targets: Record<string, { term: string; rasi: number }> = {
    lagna: { term: 'dosham.target.lagna', rasi: v.lagnaRasi },
    seventhHouse: { term: 'dosham.target.seventhHouse', rasi: nthRasiFrom(v.lagnaRasi, 7) },
    moon: { term: 'dosham.target.moon', rasi: v.p('Moon').rasi },
  };
  const list = saniRules.targets.map((t) => afflictions(v, targets[t], ['Saturn'], saniRules.countAspects));
  return fromAfflictions('sani', list, 'dosham.sani.none');
}

// ---------- All ----------

export const DOSHAM_IDS: DoshamId[] = [
  'sevvai',
  'rahuKetu',
  'kalaSarpa',
  'nakshatra',
  'gandanta',
  'pitru',
  'grahana',
  'guruChandala',
  'brahmahathi',
  'sani',
];

export function computeDoshams(chart: DoshamChart): DoshamResult[] {
  const v = new View(chart);
  return [
    sevvai,
    rahuKetu,
    kalaSarpa,
    nakshatra,
    gandanta,
    pitru,
    grahana,
    guruChandala,
    brahmahathi,
    sani,
  ].map((f) => f(v));
}

/** Sevvai counts as "has the dosham" for porutham when present or partial. */
export function hasSevvai(results: DoshamResult[]): boolean {
  const s = results.find((r) => r.id === 'sevvai')!;
  return s.status === 'present' || s.status === 'partial';
}
