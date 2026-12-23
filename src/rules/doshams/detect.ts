/**
 * detect.ts – the doshams of the build spec (§7.3) and the owner's guidebook (Part 6).
 * Where the book says a condition only reduces a dosham, a finding says so and the status becomes
 * 'partial' (Rahu–Ketu keeps its status, since porutham reads it).
 *
 * Each dosham returns a status (present | partial | cancelled | absent), the findings that explain it,
 * and every cancellation that was checked – together they make the "Why?" panel.
 * Findings carry i18n keys plus numbers and glossary keys, so the UI can show them in any language.
 * All houses, lists and cancellations come from the JSON files in this folder (reviewStatus: pending).
 * Pure: works on a computed chart (or any object with the same shape).
 */
import { navamsaRasi } from '../../engine/divisional';
import { angularDistance, countFrom, norm360, nthRasiFrom } from '../../engine/math';
import { rasiLord } from '../../engine/nakshatra';
import { dignityOf, isCombust } from '../../engine/planets';
import type { GrahaId, PlanetId } from '../../engine/types';
import { ChartView, planetTerm, rasiTerm, round1, type Finding, type RuleChart } from '../chartView';
import { judgeHouse, planetMark } from '../judge/house';
import { housesRuled } from '../judge/lordship';
import planetData from '../../data/planets.json';
import brahmahathiRules from './brahmahathi.json';
import gandantaRules from './gandanta.json';
import kalathraRules from './kalathra.json';
import kendradhipathyaRules from './kendradhipathya.json';
import mangalyaRules from './mangalya.json';
import puthraRules from './puthra.json';
import punarphooRules from './punarphoo.json';
import grahanaRules from './grahana.json';
import guruChandalaRules from './guruChandala.json';
import kalaSarpaRules from './kalaSarpa.json';
import nakshatraRules from './nakshatraDosham.json';
import pitruRules from './pitru.json';
import rahuKetuRules from './rahuKetu.json';
import saniRules from './sani.json';
import sevvaiRules from './sevvai.json';

export type DoshamStatus = 'present' | 'partial' | 'cancelled' | 'absent';
export type { Finding } from '../chartView';
export type DoshamChart = RuleChart;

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
  | 'sani'
  | 'kalathra'
  | 'punarphoo'
  | 'mangalya'
  | 'puthra'
  | 'vish'
  | 'kendradhipathya';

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

const SEVEN: PlanetId[] = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn'];

function result(
  id: DoshamId,
  status: DoshamStatus,
  findings: Finding[],
  cancellations: CancellationCheck[] = [],
  extra: Partial<Pick<DoshamResult, 'noCancellationTable' | 'informational'>> = {},
): DoshamResult {
  return { id, status, findings, cancellations, noCancellationTable: false, informational: false, ...extra };
}

/** A formed dosham with what reduces it: the reducing lines are added and it shows as partial. */
function lighten(r: DoshamResult, reducers: Finding[]): DoshamResult {
  if (!reducers.length || r.status === 'absent') return r;
  return { ...r, status: 'partial', findings: [...r.findings, ...reducers] };
}

const guruOn = (v: ChartView, rasi: number) => v.aspects('Jupiter', rasi);
const STRONG = ['exalted', 'moolatrikona', 'ownSign'];
const isStrong = (v: ChartView, id: PlanetId) => STRONG.includes(dignityOf(id, v.p(id).longitude).dignity);
const waxing = (v: ChartView) => norm360(v.p('Moon').longitude - v.p('Sun').longitude) < 180;

// ---------- Sevvai ----------

type SevvaiCancel = { id: string; enabled: boolean; rasis?: number[]; table?: Record<string, number[]> };
export type SevvaiRef = 'lagna' | 'moon' | 'venus';

export interface SevvaiPlacement {
  ref: SevvaiRef;
  house: number;
  /** True when an exception removes the dosham for this placement. */
  cancelled: boolean;
  /** True when a general exception fits but is not used because the 7th bhavam is not strong. */
  blocked: boolean;
  checks: CancellationCheck[];
}

/** Every dosham house Mars occupies, counted from lagna, Moon and Venus, with its exceptions. */
export function sevvaiPlacements(chart: DoshamChart): SevvaiPlacement[] {
  const v = new ChartView(chart);
  const mars = v.p('Mars');
  const refs: Record<SevvaiRef, number> = {
    lagna: v.lagnaRasi,
    moon: v.p('Moon').rasi,
    venus: v.p('Venus').rasi,
  };
  const hits = (sevvaiRules.references as SevvaiRef[])
    .map((ref) => ({ ref, house: countFrom(refs[ref], mars.rasi) }))
    .filter((h) => sevvaiRules.houses.includes(h.house));
  if (hits.length === 0) return [];

  const strong7th = judgeHouse(chart, 7, ['Mars']).verdict === 'strong';
  const rasi = { rasi: rasiTerm(mars.rasi) };
  const met = (c: SevvaiCancel, house: number): CancellationCheck => {
    switch (c.id) {
      case 'houseSign':
        return {
          id: c.id,
          applied: (c.table![String(house)] ?? []).includes(mars.rasi),
          finding: { key: 'dosham.cancel.houseSign', nums: { house }, terms: rasi },
        };
      case 'ownOrExalted':
      case 'kadagamSimmam':
      case 'movableRasi':
        return {
          id: c.id,
          applied: c.rasis!.includes(mars.rasi),
          finding: { key: `dosham.cancel.${c.id}`, terms: rasi },
        };
      case 'beneficLink':
        return {
          id: c.id,
          applied:
            (['Jupiter', 'Moon', 'Mercury'] as PlanetId[]).some((id) => v.p(id).rasi === mars.rasi) ||
            v.aspects('Jupiter', mars.rasi),
          finding: { key: 'dosham.cancel.beneficLink' },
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
  };
  return hits.map(({ ref, house }) => {
    let blocked = false;
    const checks = (sevvaiRules.cancellations as SevvaiCancel[])
      .filter((c) => c.enabled)
      .map((c) => {
        const check = met(c, house);
        if (c.id === 'houseSign' || !check.applied || strong7th) return check;
        blocked = true;
        return { ...check, applied: false };
      });
    const cancelled = checks.some((c) => c.applied);
    return { ref, house, cancelled, blocked: blocked && !cancelled, checks };
  });
}

function sevvai(v: ChartView, chart: DoshamChart): DoshamResult {
  const mars = v.p('Mars');
  const hits = sevvaiPlacements(chart);
  if (hits.length === 0) {
    return result('sevvai', 'absent', [{ key: 'dosham.sevvai.none', terms: { rasi: rasiTerm(mars.rasi) } }]);
  }
  const findings: Finding[] = [];
  const cancellations: CancellationCheck[] = [];
  for (const h of hits) {
    findings.push({
      key: h.cancelled ? 'dosham.sevvai.hitCancelled' : 'dosham.sevvai.hit',
      nums: { house: h.house },
      terms: { ref: `dosham.ref.${h.ref}`, rasi: rasiTerm(mars.rasi) },
    });
    for (const c of h.checks)
      if (!cancellations.some((x) => x.id === c.id && x.applied === c.applied)) cancellations.push(c);
  }
  if (hits.some((h) => h.blocked)) findings.push({ key: 'dosham.sevvai.generalBlocked' });
  const open = hits.filter((h) => !h.cancelled);
  const status: DoshamStatus = open.some((h) => h.ref === 'lagna')
    ? 'present'
    : open.length
      ? 'partial'
      : 'cancelled';
  return result('sevvai', status, findings, dedupeChecks(cancellations));
}

/** One line per cancellation id; if it applied for any placement, show the applied version. */
function dedupeChecks(list: CancellationCheck[]): CancellationCheck[] {
  const out = new Map<string, CancellationCheck>();
  for (const c of list) if (!out.has(c.id) || c.applied) out.set(c.id, c);
  return [...out.values()];
}

// ---------- Rahu-Ketu ----------

function rahuKetu(v: ChartView): DoshamResult {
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
  for (const node of ['Rahu', 'Ketu'] as PlanetId[]) {
    const rasi = v.p(node).rasi;
    if (!rahuKetuRules.houses.includes(v.house(node))) continue;
    if (guruOn(v, rasi)) findings.push({ key: 'dosham.lighter.guruOn', terms: { planet: planetTerm(node) } });
    const lord = rasiLord(rasi);
    if (isStrong(v, lord))
      findings.push({
        key: 'dosham.lighter.strongLord',
        terms: { planet: planetTerm(node), lord: planetTerm(lord) },
      });
  }
  return result('rahuKetu', fromLagna ? 'present' : 'partial', findings, [], {
    noCancellationTable: noTable,
  });
}

// ---------- Kala Sarpa ----------

function kalaSarpa(v: ChartView): DoshamResult {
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

function nakshatra(v: ChartView): DoshamResult {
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
  return result('nakshatra', 'present', [base, { key: 'dosham.nakshatra.fair' }], [], {
    noCancellationTable: true,
  });
}

// ---------- Gandanta ----------

function gandanta(v: ChartView): DoshamResult {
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
function afflictions(
  v: ChartView,
  target: { term: string; rasi: number },
  by: PlanetId[],
  countAspects: boolean,
) {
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

function pitru(v: ChartView): DoshamResult {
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
  const reducers: Finding[] = [];
  if (pitruRules.targets.some((t) => guruOn(v, targets[t].rasi)))
    reducers.push({ key: 'dosham.lighter.guru' });
  if (isStrong(v, ninthLord))
    reducers.push({ key: 'dosham.lighter.strongNinth', terms: { lord: planetTerm(ninthLord) } });
  return lighten(fromAfflictions('pitru', list, 'dosham.pitru.none'), reducers);
}

// ---------- Grahana ----------

function grahana(v: ChartView): DoshamResult {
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
  const eclipsed = (grahanaRules.luminaries as PlanetId[]).filter((lum) =>
    (grahanaRules.nodes as PlanetId[]).some((n) => v.p(n).rasi === v.p(lum).rasi),
  );
  return lighten(
    result('grahana', 'present', findings),
    eclipsed.some((lum) => guruOn(v, v.p(lum).rasi)) ? [{ key: 'dosham.lighter.guru' }] : [],
  );
}

// ---------- Guru Chandala ----------

function guruChandala(v: ChartView): DoshamResult {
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
  return lighten(
    result('guruChandala', 'present', findings),
    isStrong(v, 'Jupiter') ? [{ key: 'dosham.lighter.strongGuru' }] : [],
  );
}

// ---------- Brahmahathi ----------

function brahmahathi(v: ChartView): DoshamResult {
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

function sani(v: ChartView): DoshamResult {
  const targets: Record<string, { term: string; rasi: number }> = {
    lagna: { term: 'dosham.target.lagna', rasi: v.lagnaRasi },
    seventhHouse: { term: 'dosham.target.seventhHouse', rasi: nthRasiFrom(v.lagnaRasi, 7) },
    moon: { term: 'dosham.target.moon', rasi: v.p('Moon').rasi },
  };
  const list = saniRules.targets.map((t) => afflictions(v, targets[t], ['Saturn'], saniRules.countAspects));
  return fromAfflictions('sani', list, 'dosham.sani.none');
}

// ---------- Kalathra ----------

function kalathra(v: ChartView): DoshamResult {
  const seventh = nthRasiFrom(v.lagnaRasi, 7);
  const lord = rasiLord(seventh);
  const venus = v.p('Venus');
  const findings: Finding[] = [];
  const malefics = (kalathraRules.malefics as PlanetId[]).filter(
    (m) => !(kalathraRules.ownLordNotAffliction && m === lord),
  );
  for (const id of malefics)
    if (v.p(id).rasi === seventh)
      findings.push({ key: 'dosham.kalathra.inSeventh', terms: { planet: planetTerm(id) } });
  const lordHouse = v.house(lord);
  if (kalathraRules.weakHouses.includes(lordHouse))
    findings.push({
      key: 'dosham.kalathra.lordHouse',
      nums: { house: lordHouse },
      terms: { planet: planetTerm(lord) },
    });
  if (dignityOf(lord, v.p(lord).longitude).dignity === 'debilitated')
    findings.push({ key: 'dosham.kalathra.lordNeecha', terms: { planet: planetTerm(lord) } });
  const venusBad =
    kalathraRules.weakHouses.includes(v.house('Venus')) ||
    dignityOf('Venus', venus.longitude).dignity === 'debilitated' ||
    isCombust(
      'Venus',
      venus.longitude,
      v.p('Sun').longitude,
      (venus as { retrograde?: boolean }).retrograde ?? false,
    );
  if (venusBad) findings.push({ key: 'dosham.kalathra.venus' });
  if (!findings.length) return result('kalathra', 'absent', [{ key: 'dosham.kalathra.none' }]);

  const reducers: Finding[] = [];
  if (guruOn(v, seventh)) reducers.push({ key: 'dosham.lighter.guruSeventh' });
  const nav = navamsaRasi(v.p(lord).longitude);
  const own = planetData.dignity as Record<string, { own: number[]; exaltation: { rasi: number } }>;
  if (own[lord].own.includes(nav) || own[lord].exaltation.rasi === nav)
    reducers.push({ key: 'dosham.lighter.navamsaLord', terms: { lord: planetTerm(lord) } });
  if (isStrong(v, 'Venus') && !venusBad) reducers.push({ key: 'dosham.lighter.strongVenus' });
  return lighten(result('kalathra', 'present', findings), reducers);
}

// ---------- Punarphoo (Phase 3) ----------

function punarphoo(v: ChartView): DoshamResult {
  const sat = v.p('Saturn');
  const moon = v.p('Moon');
  const on = (id: string) => punarphooRules.conditions.some((c) => c.id === id && c.enabled);
  const findings: Finding[] = [];
  if (on('conjunction') && sat.rasi === moon.rasi)
    findings.push({
      key: 'dosham.together',
      nums: { degrees: round1(angularDistance(sat.longitude, moon.longitude)) },
      terms: { a: planetTerm('Saturn'), b: planetTerm('Moon'), rasi: rasiTerm(sat.rasi) },
    });
  if (on('saturnAspect') && sat.rasi !== moon.rasi && v.aspects('Saturn', moon.rasi))
    findings.push({
      key: 'dosham.punarphoo.saturnAspect',
      terms: { satRasi: rasiTerm(sat.rasi), moonRasi: rasiTerm(moon.rasi) },
    });
  if (on('exchange') && rasiLord(moon.rasi) === 'Saturn' && rasiLord(sat.rasi) === 'Moon')
    findings.push({
      key: 'dosham.punarphoo.exchange',
      terms: { satRasi: rasiTerm(sat.rasi), moonRasi: rasiTerm(moon.rasi) },
    });
  if (findings.length === 0)
    return result(
      'punarphoo',
      'absent',
      [
        {
          key: 'dosham.punarphoo.none',
          terms: { satRasi: rasiTerm(sat.rasi), moonRasi: rasiTerm(moon.rasi) },
        },
      ],
      [],
      { noCancellationTable: true },
    );
  return lighten(
    result('punarphoo', 'present', findings),
    guruOn(v, moon.rasi) ? [{ key: 'dosham.lighter.guru' }] : [],
  );
}

// ---------- Mangalya, Puthra, Vish, Kendrathipathya ----------

function mangalya(v: ChartView): DoshamResult {
  if (v.gender !== mangalyaRules.appliesTo)
    return result('mangalya', 'absent', [{ key: 'dosham.mangalya.womanOnly' }]);
  const rasi = nthRasiFrom(v.lagnaRasi, mangalyaRules.house);
  const there = (mangalyaRules.malefics as PlanetId[]).filter((id) => v.p(id).rasi === rasi);
  if (!there.length) return result('mangalya', 'absent', [{ key: 'dosham.mangalya.none' }]);
  const findings: Finding[] = there.map((id) => ({
    key: 'dosham.mangalya.hit',
    terms: { planet: planetTerm(id) },
  }));
  const helpers = (mangalyaRules.benefics as PlanetId[]).filter(
    (id) => (id !== 'Moon' || waxing(v)) && v.aspects(id, rasi),
  );
  const checks: CancellationCheck[] = [
    { id: 'beneficAspect', applied: helpers.length > 0, finding: { key: 'dosham.cancel.beneficAspect8' } },
  ];
  findings.push({ key: 'dosham.mangalya.care' });
  return result('mangalya', helpers.length ? 'cancelled' : 'present', findings, checks);
}

function puthra(v: ChartView): DoshamResult {
  const rasi = nthRasiFrom(v.lagnaRasi, puthraRules.house);
  const lord = v.lordOf(puthraRules.house);
  const karaka = puthraRules.karaka as PlanetId;
  const weak = (id: PlanetId) => planetMark(v, id, puthraRules.weakHouses) === 'bad';
  const conditions: [boolean, Finding, Finding][] = [
    [
      (puthraRules.malefics as PlanetId[]).some((id) => id !== lord && v.p(id).rasi === rasi),
      { key: 'dosham.puthra.malefic' },
      { key: 'dosham.puthra.noMalefic' },
    ],
    [
      weak(lord),
      { key: 'dosham.puthra.lordWeak', terms: { planet: planetTerm(lord) } },
      { key: 'dosham.puthra.lordFine', terms: { planet: planetTerm(lord) } },
    ],
    [weak(karaka), { key: 'dosham.puthra.guruWeak' }, { key: 'dosham.puthra.guruFine' }],
  ];
  const findings = conditions.map(([met, yes, no]) => (met ? yes : no));
  if (!conditions.every(([met]) => met)) return result('puthra', 'absent', findings);
  return result('puthra', 'present', [...findings, { key: 'dosham.puthra.care' }]);
}

function vish(v: ChartView): DoshamResult {
  const sat = v.p('Saturn');
  const moon = v.p('Moon');
  if (sat.rasi !== moon.rasi) return result('vish', 'absent', [{ key: 'dosham.vish.none' }]);
  const found = result('vish', 'present', [
    {
      key: 'dosham.together',
      nums: { degrees: round1(angularDistance(sat.longitude, moon.longitude)) },
      terms: { a: planetTerm('Saturn'), b: planetTerm('Moon'), rasi: rasiTerm(sat.rasi) },
    },
  ]);
  return lighten(found, guruOn(v, moon.rasi) ? [{ key: 'dosham.lighter.guru' }] : []);
}

function kendradhipathya(v: ChartView): DoshamResult {
  const { kendras, trikonas } = kendradhipathyaRules;
  const hits = (kendradhipathyaRules.benefics as GrahaId[]).filter((id) => {
    if (id === 'Moon' && !waxing(v)) return false;
    const owned = housesRuled(v.lagnaRasi, id);
    return owned.length > 0 && owned.every((h) => kendras.includes(h));
  });
  if (!hits.length) return result('kendradhipathya', 'absent', [{ key: 'dosham.kendradhipathya.none' }]);
  const findings: Finding[] = hits.map((id) => ({
    key: 'dosham.kendradhipathya.hit',
    terms: { planet: planetTerm(id) },
    raw: { houses: housesRuled(v.lagnaRasi, id).join(', ') },
  }));
  const eased = hits.every(
    (id) =>
      dignityOf(id, v.p(id).longitude).dignity === 'ownSign' ||
      dignityOf(id, v.p(id).longitude).dignity === 'moolatrikona' ||
      trikonas.includes(v.house(id)),
  );
  return lighten(
    result('kendradhipathya', 'present', findings),
    eased ? [{ key: 'dosham.lighter.ownOrTrikona' }] : [],
  );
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
  'kalathra',
  'punarphoo',
  'mangalya',
  'puthra',
  'vish',
  'kendradhipathya',
];

export function computeDoshams(chart: DoshamChart): DoshamResult[] {
  const v = new ChartView(chart);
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
    kalathra,
    punarphoo,
    mangalya,
    puthra,
    vish,
    kendradhipathya,
  ].map((f) => f(v, chart));
}
