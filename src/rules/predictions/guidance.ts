/**
 * guidance.ts – the guidance sections of the reading, from the owner's methodology document
 * (Dec 2026): dislikes, watch-outs with practical habits, health body zones, traditional remedies,
 * job path (private / government / business), business options, what to avoid, business timeline,
 * partner or owner, wealth indicators and when wealth builds, how you may meet a partner, love
 * (a labelled range and the attraction periods) and children (promise, a labelled range, timing).
 *
 * Pure: chart facts in, i18n keys and dated periods out. Tables and every open threshold are in
 * tables/guidance.json (reviewStatus: pending). Transits (Saturn, Jupiter) come in through `eph`.
 */
import type { Ephemeris } from '../../engine/ephemeris';
import { rasiLord } from '../../engine/nakshatra';
import type { Chart, DasaPeriod, GrahaId, PlanetPosition } from '../../engine/types';
import { saturnPeriods } from '../gochara/gochara';
import { staysIn } from '../gochara/rasiPalan';
import { computeYogams } from '../yogams/detect';
import g from './tables/guidance.json';

const YEAR = 365.25;
const STRONG = g.strongDignities as string[];
const BENEFICS = g.benefics as GrahaId[];
const MALEFICS = g.malefics as GrahaId[];

/** One reason (chart fact) a reading fired, as an i18n key with planet/house values. */
export interface Because {
  key: string;
  planet?: GrahaId;
  house?: number;
  rasi?: number;
}

export interface Period {
  lord: GrahaId;
  dasa: GrahaId;
  startJdUt: number;
  endJdUt: number;
  startAge: number;
  /** Why this lord counts (e.g. lord of the 2nd). */
  because: Because[];
  /** Marked as a stronger period (a transit supports it). */
  boosted: boolean;
}

class View {
  readonly lagna: number;
  readonly moon: number;
  constructor(readonly chart: Chart) {
    this.lagna = chart.lagna.rasi;
    this.moon = this.p('Moon').rasi;
  }
  p(id: GrahaId): PlanetPosition {
    return this.chart.planets.find((x) => x.id === id)!;
  }
  /** Lord of a house counted from the lagna. */
  lord(house: number): GrahaId {
    return rasiLord((this.lagna + house - 1) % 12);
  }
  signOf(house: number): number {
    return (this.lagna + house - 1) % 12;
  }
  in(house: number): PlanetPosition[] {
    return this.chart.planets.filter((x) => x.house === house && GRAHAS.includes(x.id as GrahaId));
  }
  touches(id: GrahaId, house: number): boolean {
    const p = this.p(id);
    return p.house === house || p.aspectsHouses.includes(house);
  }
  strong(id: GrahaId): boolean {
    const p = this.p(id);
    return STRONG.includes(p.dignity) && !p.combust;
  }
  weak(id: GrahaId): boolean {
    const p = this.p(id);
    return p.dignity === 'debilitated' || p.combust;
  }
  age(jd: number): number {
    return (jd - this.chart.time.jdUt) / YEAR;
  }
}

const GRAHAS: GrahaId[] = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu'];

/** Every bhukti of the dasa list, with its dasa lord. */
function bhuktis(chart: Chart): { dasa: GrahaId; b: DasaPeriod }[] {
  return chart.vimshottari.mahadasas.flatMap((m) => (m.children ?? []).map((b) => ({ dasa: m.lord, b })));
}

/** Bhuktis (or mahadasas) of the given lords inside a window. */
function periodsOf(
  v: View,
  lords: Map<GrahaId, Because[]>,
  from: number,
  to: number,
  level: 'bhukti' | 'dasa',
): Period[] {
  const list =
    level === 'dasa' ? v.chart.vimshottari.mahadasas.map((m) => ({ dasa: m.lord, b: m })) : bhuktis(v.chart);
  return list
    .filter(({ b }) => lords.has(b.lord) && b.endJdUt > from && b.startJdUt < to)
    .map(({ dasa, b }) => ({
      lord: b.lord,
      dasa,
      startJdUt: b.startJdUt,
      endJdUt: b.endJdUt,
      startAge: v.age(b.startJdUt),
      because: lords.get(b.lord)!,
      boosted: false,
    }));
}

function addLord(m: Map<GrahaId, Because[]>, id: GrahaId, because: Because) {
  if (!m.has(id)) m.set(id, []);
  m.get(id)!.push(because);
}

const lordsOfHouses = (v: View, houses: number[], planetsIn = false) => {
  const m = new Map<GrahaId, Because[]>();
  for (const h of houses) addLord(m, v.lord(h), { key: 'guide.because.lordOf', house: h });
  if (planetsIn)
    for (const h of houses)
      for (const p of v.in(h)) addLord(m, p.id as GrahaId, { key: 'guide.because.inHouse', house: h });
  return m;
};

/** Joins back-to-back stays in the same house (a retrograde dip split them). */
function mergeStays(list: { startJdUt: number; endJdUt: number; house: number }[]) {
  const out: { startJdUt: number; endJdUt: number; house: number }[] = [];
  for (const x of [...list].sort((a, b) => a.startJdUt - b.startJdUt)) {
    const last = out[out.length - 1];
    if (last && last.house === x.house && Math.abs(last.endJdUt - x.startJdUt) < 1) last.endJdUt = x.endJdUt;
    else out.push({ startJdUt: x.startJdUt, endJdUt: x.endJdUt, house: x.house });
  }
  return out;
}

const overlaps = (a: { startJdUt: number; endJdUt: number }, b: { startJdUt: number; endJdUt: number }) =>
  a.startJdUt < b.endJdUt && b.startJdUt < a.endJdUt;

// ----- Personality: dislikes and watch-outs ---------------------------------------------------

export interface Dislike {
  /** i18n key of the dislike list. */
  key: string;
  because: Because;
}

export function dislikes(chart: Chart): Dislike[] {
  const v = new View(chart);
  const out: Dislike[] = [
    { key: `guide.dislike.sign.${v.lagna}`, because: { key: 'guide.because.lagnaSign', rasi: v.lagna } },
  ];
  if (v.moon !== v.lagna)
    out.push({
      key: `guide.dislike.sign.${v.moon}`,
      because: { key: 'guide.because.moonSign', rasi: v.moon },
    });
  for (const r of g.dislikePlanets)
    if (v.p(r.planet as GrahaId).house === r.house)
      out.push({
        key: `guide.dislike.${r.id}`,
        because: { key: 'guide.because.inHouse', planet: r.planet as GrahaId, house: r.house },
      });
  if (v.in(8).length >= g.dislikeCrowded8th)
    out.push({ key: 'guide.dislike.crowded8', because: { key: 'guide.because.crowded', house: 8 } });
  return out;
}

export type WatchOutId =
  | 'ketuInLagna'
  | 'lagnaLordCombust'
  | 'mercuryRetro'
  | 'sunOrRahuIn7'
  | 'moonWithNode'
  | 'marsIn12'
  | 'marsIn1or7'
  | 'saturnIn1or7'
  | 'talkMoreThanListen';

export function watchOuts(chart: Chart): WatchOutId[] {
  const v = new View(chart);
  const h = (id: GrahaId) => v.p(id).house;
  const moon = v.p('Moon');
  const airStellium = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].some(
    (r) =>
      g.airSigns.includes(r) &&
      chart.planets.filter((p) => GRAHAS.includes(p.id as GrahaId) && p.rasi === r).length >= 3,
  );
  const fired: [WatchOutId, boolean][] = [
    ['ketuInLagna', h('Ketu') === 1],
    ['lagnaLordCombust', v.p(v.lord(1)).combust],
    ['mercuryRetro', v.p('Mercury').retrograde],
    ['sunOrRahuIn7', h('Sun') === 7 || h('Rahu') === 7],
    ['moonWithNode', moon.rasi === v.p('Rahu').rasi || moon.rasi === v.p('Ketu').rasi],
    ['marsIn12', h('Mars') === 12],
    ['marsIn1or7', h('Mars') === 1 || h('Mars') === 7],
    ['saturnIn1or7', h('Saturn') === 1 || h('Saturn') === 7],
    ['talkMoreThanListen', moon.rasi === 2 && airStellium],
  ];
  return fired.filter(([, on]) => on).map(([id]) => id);
}

// ----- Health and remedies ---------------------------------------------------------------------

export interface HealthZones {
  /** Kalapurusha body zone of the lagna sign (i18n key guide.zone.<rasi>). */
  lagnaRasi: number;
  /** Planets in the 1st, 6th, 8th and 12th houses. */
  planets: { planet: GrahaId; house: number }[];
}

export function healthZones(chart: Chart): HealthZones {
  const v = new View(chart);
  return {
    lagnaRasi: v.lagna,
    planets: [1, 6, 8, 12].flatMap((house) => v.in(house).map((p) => ({ planet: p.id as GrahaId, house }))),
  };
}

export interface Remedy {
  planet: GrahaId;
  because: Because[];
}

/** Remedies only for the running dasa lord, an active Ezharai Sani and afflicted key planets. */
export function remedies(chart: Chart, eph: Ephemeris, nowJd: number): Remedy[] {
  const v = new View(chart);
  const m = new Map<GrahaId, Because[]>();
  const dasa = chart.vimshottari.mahadasas.find((d) => d.startJdUt <= nowJd && nowJd < d.endJdUt);
  if (dasa) addLord(m, dasa.lord, { key: 'guide.because.runningDasa' });
  const sani = saturnPeriods(chart, eph).find(
    (p) => p.kind === 'ezharai' && p.startJdUt <= nowJd && nowJd < p.endJdUt,
  );
  if (sani) addLord(m, 'Saturn', { key: 'guide.because.ezharaiNow' });
  for (const id of [v.lord(1), 'Moon'] as GrahaId[])
    if (v.weak(id))
      addLord(m, id, {
        key: v.p(id).combust ? 'guide.because.combust' : 'guide.because.debilitated',
        planet: id,
      });
  return [...m].map(([planet, because]) => ({ planet, because }));
}

// ----- Career and business ---------------------------------------------------------------------

export type JobPath = 'private' | 'government' | 'business';

export interface JobPathReading {
  scores: { path: JobPath; points: Because[] }[];
  main: JobPath | null;
  /** Mahadasas of the 7th or 10th lord from now on: when an own business fits best. */
  businessDasas: Period[];
}

export function jobPath(chart: Chart, nowJd: number): JobPathReading {
  const v = new View(chart);
  const h = (id: GrahaId) => v.p(id).house;
  const l10 = v.lord(10);
  const sun = v.p('Sun');
  const pts = (list: [boolean, Because][]) => list.filter(([on]) => on).map(([, b]) => b);
  const scores: JobPathReading['scores'] = [
    {
      path: 'private',
      points: pts([
        [v.touches('Rahu', 10) || v.touches('Rahu', 6), { key: 'guide.job.rahuLinked' }],
        [h('Saturn') === 6 || h('Mercury') === 6, { key: 'guide.job.saturnMercuryIn6' }],
        [h(l10) === 6, { key: 'guide.job.lord10In', house: 6 }],
      ]),
    },
    {
      path: 'government',
      points: pts([
        [
          v.strong('Sun') &&
            [1, 9, 10, 11].includes(sun.house) &&
            sun.rasi !== v.p('Rahu').rasi &&
            sun.rasi !== v.p('Saturn').rasi,
          { key: 'guide.job.strongSun', house: sun.house },
        ],
        [l10 === 'Sun', { key: 'guide.job.sunLord10' }],
      ]),
    },
    {
      path: 'business',
      points: pts([
        [v.in(7).length >= g.severalPlanetsIn7, { key: 'guide.job.planetsIn7' }],
        [[7, 11].includes(h(l10)), { key: 'guide.job.lord10In', house: h(l10) }],
        [v.strong('Mercury'), { key: 'guide.job.strongMercury' }],
        [v.strong(v.lord(3)) && v.strong(v.lord(11)), { key: 'guide.job.strong3and11' }],
      ]),
    },
  ];
  const best = Math.max(...scores.map((s) => s.points.length));
  const top = scores.filter((s) => s.points.length === best);
  const lords = lordsOfHouses(v, [7, 10]);
  return {
    scores,
    main: best > 0 && top.length === 1 ? top[0].path : null,
    businessDasas: periodsOf(v, lords, nowJd, Infinity, 'dasa'),
  };
}

export interface BusinessReading {
  options: { key: string; because: Because[] }[];
  avoid: { id: 'speculation' | 'partnerships'; because: Because[] }[];
  /** Years to avoid big loans and expansion. */
  protect: { startJdUt: number; endJdUt: number; because: Because }[];
  startSmall: Period[];
  saturnGood: { startJdUt: number; endJdUt: number; house: number }[];
  launch: Period[];
  expand: Period[];
}

export function business(chart: Chart, eph: Ephemeris, nowJd: number): BusinessReading {
  const v = new View(chart);
  const end = nowJd + g.aheadYears * YEAR;
  // Options: planets that occupy or aspect the 5th and 10th, the 10th lord, strong planets.
  const score = new Map<GrahaId, Because[]>();
  for (const id of GRAHAS) {
    for (const h of [5, 10])
      if (v.touches(id, h)) addLord(score, id, { key: 'guide.because.touches', planet: id, house: h });
    if (id === v.lord(10)) addLord(score, id, { key: 'guide.because.lordOf', house: 10 });
    const p = v.p(id);
    if (STRONG.includes(p.dignity)) addLord(score, id, { key: `guide.because.dignity.${p.dignity}` });
    if (p.rasi === p.navamsaRasi) addLord(score, id, { key: 'guide.because.vargottama' });
  }
  const options: BusinessReading['options'] = [];
  for (const [id, because] of [...score].sort((a, b) => b[1].length - a[1].length))
    for (const key of (g.businessByPlanet as Record<string, string[]>)[id])
      if (!options.some((o) => o.key === key))
        options.push({ key, because: [{ key: 'guide.because.planet', planet: id }, ...because] });
  for (const [house, key] of Object.entries(g.businessHouseEmphasis))
    if (v.in(Number(house)).length >= g.businessEmphasisPlanets)
      options.splice(Math.min(options.length, 2), 0, {
        key,
        because: [{ key: 'guide.because.emphasis', house: Number(house) }],
      });

  const avoid: BusinessReading['avoid'] = [];
  const spec: Because[] = [];
  for (const id of ['Mars', 'Rahu'] as GrahaId[])
    if ([8, 12].includes(v.p(id).house))
      spec.push({ key: 'guide.because.inHouse', planet: id, house: v.p(id).house });
  const l5 = v.lord(5);
  if (g.dusthana.includes(v.p(l5).house) || v.weak(l5)) spec.push({ key: 'guide.because.afflicted5' });
  if (spec.length) avoid.push({ id: 'speculation', because: spec });
  const part: Because[] = [];
  for (const id of ['Sun', 'Rahu', 'Mars', 'Saturn'] as GrahaId[])
    if (v.p(id).house === 7) part.push({ key: 'guide.because.inHouse', planet: id, house: 7 });
  const l7 = v.lord(7);
  if (g.dusthana.includes(v.p(l7).house))
    part.push({ key: 'guide.because.lordIn', planet: l7, house: v.p(l7).house });
  if (part.length) avoid.push({ id: 'partnerships', because: part });

  const protect: BusinessReading['protect'] = [];
  for (const sp of saturnPeriods(chart, eph))
    for (const pt of sp.parts)
      if ((sp.kind === 'ashtama' || pt.phase === 'janma') && pt.endJdUt > nowJd && pt.startJdUt < end)
        protect.push({
          startJdUt: pt.startJdUt,
          endJdUt: pt.endJdUt,
          because: { key: sp.kind === 'ashtama' ? 'guide.because.ashtamaSani' : 'guide.because.janmaSani' },
        });
  for (const p of periodsOf(v, lordsOfHouses(v, [6, 8, 12]), nowJd, end, 'bhukti'))
    protect.push({
      startJdUt: p.startJdUt,
      endJdUt: p.endJdUt,
      because: { ...p.because[0], planet: p.lord },
    });
  protect.sort((a, b) => a.startJdUt - b.startJdUt);

  const s = chart.settings;
  const saturnGood = mergeStays(
    staysIn(eph, ['Saturn'], v.moon, { startJdUt: nowJd, endJdUt: end }, s).filter((x) =>
      [3, 6, 11].includes(x.house),
    ),
  );

  return {
    options: options.slice(0, g.businessTop),
    avoid,
    protect,
    startSmall: periodsOf(v, lordsOfHouses(v, [3, 10, 11]), nowJd, end, 'bhukti'),
    saturnGood,
    launch: periodsOf(v, lordsOfHouses(v, [7, 10]), nowJd, end, 'dasa'),
    expand: periodsOf(v, lordsOfHouses(v, [2, 11]), nowJd, end, 'bhukti'),
  };
}

export type OwnershipModel = 'soleOwner' | 'definedPartners' | 'spousePartner' | 'alliances';

export interface OwnershipReading {
  partnershipWorks: Because[];
  disputes: Because[];
  independent: Because[];
  spouse: Because[];
  models: { model: OwnershipModel; fit: 'good' | 'caution' }[];
}

export function partnerOrOwner(chart: Chart): OwnershipReading {
  const v = new View(chart);
  const l7 = v.lord(7);
  const works: Because[] = [];
  for (const id of BENEFICS)
    if (v.touches(id, 7)) works.push({ key: 'guide.because.touches', planet: id, house: 7 });
  if (v.strong(l7)) works.push({ key: 'guide.because.strongLord', house: 7, planet: l7 });
  const disputes: Because[] = [];
  for (const id of MALEFICS)
    if (v.p(id).house === 7) disputes.push({ key: 'guide.because.inHouse', planet: id, house: 7 });
  if (g.dusthana.includes(v.p(l7).house))
    disputes.push({ key: 'guide.because.lordIn', planet: l7, house: v.p(l7).house });
  const independent: Because[] = [];
  for (const id of ['Ketu', 'Sun'] as GrahaId[])
    if (v.p(id).house === 1) independent.push({ key: 'guide.because.inHouse', planet: id, house: 1 });
  if (v.strong(v.lord(1))) independent.push({ key: 'guide.because.strongLord', house: 1, planet: v.lord(1) });
  const spouse: Because[] = [];
  if (chart.input.gender === 'male' && v.p('Jupiter').house === 7)
    spouse.push({ key: 'guide.because.inHouse', planet: 'Jupiter', house: 7 });
  for (const h of [9, 11])
    if (v.p(v.lord(h)).house === 7) spouse.push({ key: 'guide.because.lordIn', planet: v.lord(h), house: 7 });
  const models: OwnershipReading['models'] = [
    { model: 'soleOwner', fit: independent.length || disputes.length ? 'good' : 'caution' },
    { model: 'definedPartners', fit: works.length && !disputes.length ? 'good' : 'caution' },
    { model: 'spousePartner', fit: spouse.length ? 'good' : 'caution' },
    { model: 'alliances', fit: 'good' },
  ];
  return { partnershipWorks: works, disputes, independent, spouse, models };
}

// ----- Wealth -----------------------------------------------------------------------------------

export type WealthLine = 'suddenGainsLosses' | 'spouseOrInheritance' | 'slowLasting' | 'steadySelfMade';

export interface WealthReading {
  lords: { house: number; planet: GrahaId; inHouse: number; dignity: string }[];
  dhana: boolean;
  raja: boolean;
  jupiterDignity: string;
  saturnWealthLord: boolean;
  afflictions: Because[];
  line: WealthLine;
  periods: (Period & { stage: string })[];
}

export function wealth(chart: Chart, eph: Ephemeris, nowJd: number): WealthReading {
  const v = new View(chart);
  const yog = computeYogams(chart);
  const present = (id: string) => yog.some((y) => y.id === id && y.status === 'present');
  const lords = [2, 11, 9].map((house) => {
    const planet = v.lord(house);
    return { house, planet, inHouse: v.p(planet).house, dignity: v.p(planet).dignity };
  });
  const afflictions: Because[] = [];
  for (const id of ['Mars', 'Rahu'] as GrahaId[])
    if ([8, 12].includes(v.p(id).house))
      afflictions.push({ key: 'guide.because.inHouse', planet: id, house: v.p(id).house });
  const saturnWealthLord = v.lord(2) === 'Saturn' || v.lord(11) === 'Saturn';
  const line: WealthLine = afflictions.length
    ? 'suddenGainsLosses'
    : [v.lord(2), v.lord(11)].some((l) => [7, 8].includes(v.p(l).house))
      ? 'spouseOrInheritance'
      : saturnWealthLord
        ? 'slowLasting'
        : 'steadySelfMade';

  const end = nowJd + g.aheadYears * YEAR;
  const periods = periodsOf(v, lordsOfHouses(v, [2, 9, 11], true), nowJd, end, 'bhukti');
  const s = chart.settings;
  const jup = staysIn(eph, ['Jupiter'], v.moon, { startJdUt: nowJd, endJdUt: end }, s).filter((x) =>
    [2, 11].includes(x.house),
  );
  const stages = g.wealthStages;
  return {
    lords,
    dhana: present('dhana'),
    raja: present('raja'),
    jupiterDignity: v.p('Jupiter').dignity,
    saturnWealthLord,
    afflictions,
    line,
    periods: periods.map((p) => ({
      ...p,
      boosted: jup.some((j) => overlaps(j, p)),
      stage: [...stages].reverse().find((st) => p.startAge >= st.fromAge)!.key,
    })),
  };
}

// ----- Love, meeting and children ---------------------------------------------------------------

export interface MeetingReading {
  lord7: GrahaId;
  house: number;
  extras: ('rahuIn7' | 'loveLink' | 'lord9In7')[];
}

export function howYouMayMeet(chart: Chart): MeetingReading {
  const v = new View(chart);
  const l5 = v.p(v.lord(5));
  const l7 = v.p(v.lord(7));
  const extras: MeetingReading['extras'] = [];
  if (v.p('Rahu').house === 7) extras.push('rahuIn7');
  const linked =
    l5.id !== l7.id &&
    (l5.rasi === l7.rasi ||
      (rasiLord(l5.rasi) === l7.id && rasiLord(l7.rasi) === l5.id) ||
      (l5.aspectsHouses.includes(l7.house) && l7.aspectsHouses.includes(l5.house)));
  if (linked || v.p('Venus').house === 5) extras.push('loveLink');
  if (v.p(v.lord(9)).house === 7) extras.push('lord9In7');
  return { lord7: l7.id as GrahaId, house: l7.house, extras };
}

export interface LoveReading {
  range: [number, number];
  steps: { key: string; delta: number }[];
  marsNote: boolean;
  periods: Period[];
}

/** A labelled heuristic: start at 1, add or subtract by the document's table; report a range. */
export function love(chart: Chart, windows: { startJdUt: number; endJdUt: number }[]): LoveReading {
  const v = new View(chart);
  const steps: LoveReading['steps'] = [];
  if (g.dualSigns.includes(v.signOf(7)) || g.dualSigns.includes(v.signOf(5)))
    steps.push({ key: 'guide.love.dual', delta: 1 });
  const venus = v.p('Venus');
  if (g.fireSigns.includes(venus.rasi) || venus.house === 5)
    steps.push({ key: 'guide.love.venus', delta: 1 });
  if ([5, 7].includes(v.p('Rahu').house)) steps.push({ key: 'guide.love.rahu', delta: 1 });
  if (g.fixedSigns.includes(v.signOf(7)) || v.p('Saturn').house === 7)
    steps.push({ key: 'guide.love.fixed', delta: -1 });
  const n = Math.max(1, 1 + steps.reduce((s, x) => s + x.delta, 0));
  const lords = new Map<GrahaId, Because[]>();
  addLord(lords, v.lord(5), { key: 'guide.because.lordOf', house: 5 });
  addLord(lords, 'Venus', { key: 'guide.because.karakaLove' });
  addLord(lords, 'Moon', { key: 'guide.because.karakaMind' });
  for (const p of v.in(5)) addLord(lords, p.id as GrahaId, { key: 'guide.because.inHouse', house: 5 });
  const [a0, a1] = g.attractionAges;
  const birth = chart.time.jdUt;
  const periods = periodsOf(v, lords, birth + a0 * YEAR, birth + a1 * YEAR, 'bhukti').map((p) => ({
    ...p,
    boosted: windows.some((w) => overlaps(w, p)),
  }));
  return { range: [n, n + 1], steps, marsNote: [5, 12].includes(v.p('Mars').house), periods };
}

export interface ChildrenReading {
  promise: 'promised' | 'mixed' | 'delayed';
  checks: { key: string; ok: boolean; house?: number; planet?: GrahaId }[];
  range: [number, number];
  influences: Because[];
  delay: Because[];
  periods: Period[];
}

export function children(chart: Chart): ChildrenReading {
  const v = new View(chart);
  const afflicted = (lord: GrahaId) => g.dusthana.includes(v.p(lord).house) && v.weak(lord);
  const l5 = v.lord(5);
  const l5m = rasiLord((v.moon + 4) % 12);
  const jupOk = !v.weak('Jupiter');
  const checks = [
    { key: 'guide.child.lord5', ok: !afflicted(l5), planet: l5 },
    { key: 'guide.child.lord5Moon', ok: !afflicted(l5m), planet: l5m },
    { key: 'guide.child.jupiter', ok: jupOk, planet: 'Jupiter' as GrahaId },
  ];
  const fails = checks.filter((c) => !c.ok).length;
  const influences: Because[] = [];
  for (const id of ['Jupiter', 'Venus', 'Mercury', 'Moon'] as GrahaId[])
    if (v.touches(id, 5)) influences.push({ key: 'guide.because.touches', planet: id, house: 5 });
  if (v.strong(l5)) influences.push({ key: 'guide.because.strongLord', house: 5, planet: l5 });
  const max = g.childrenMax;
  const lo = Math.min(Math.max(influences.length, 1), max - 1);
  const delay: Because[] = [];
  if (v.p('Jupiter').combust) delay.push({ key: 'guide.because.combust', planet: 'Jupiter' });
  if (g.dusthana.includes(v.p(l5).house))
    delay.push({ key: 'guide.because.lordIn', planet: l5, house: v.p(l5).house });
  const lords = new Map<GrahaId, Because[]>();
  addLord(lords, l5, { key: 'guide.because.lordOf', house: 5 });
  addLord(lords, 'Jupiter', { key: 'guide.because.karakaChildren' });
  for (const p of v.in(5)) addLord(lords, p.id as GrahaId, { key: 'guide.because.inHouse', house: 5 });
  const [c0, c1] = g.childrenAges;
  const birth = chart.time.jdUt;
  return {
    promise: fails === 0 ? (delay.length ? 'mixed' : 'promised') : fails === 1 ? 'mixed' : 'delayed',
    checks,
    range: [lo, lo + 1],
    influences,
    delay,
    periods: periodsOf(v, lords, birth + c0 * YEAR, birth + c1 * YEAR, 'bhukti'),
  };
}
