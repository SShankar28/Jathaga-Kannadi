/**
 * chartMatch.ts – matching the two full charts, and the final answer, as the owner's porutham
 * guidebook gives them (Parts 6 and 7). Stars are only the first filter: this weighs the 7th and 8th
 * houses, Sevvai and Rahu–Ketu dosham, papa samyam, dasa sandhi and the lagnam links, sorts every
 * warning as serious, moderate or light, and answers suitable / with caution / not advised.
 *
 * With an unknown birth time the houses are not judged and the answer is marked provisional.
 * Settings: chart.json (reviewStatus: pending).
 */
import { navamsaRasi } from '../../engine/divisional';
import { countFrom, nthRasiFrom } from '../../engine/math';
import { rasiLord } from '../../engine/nakshatra';
import { dignityOf } from '../../engine/planets';
import type { Chart, DasaPeriod, GrahaId, PlanetId } from '../../engine/types';
import { ChartView } from '../chartView';
import { sevvaiPlacements, type SevvaiPlacement } from '../doshams/detect';
import { housesRuled, lordshipOf } from '../judge/lordship';
import settings from './chart.json';
import { marriageHouse, type MarriageHouse } from './marriageHouse';
import { lordBond, type PoruthamResult } from './scoring';

export type Answer = 'suitable' | 'caution' | 'notAdvised';
export type Level = 'serious' | 'moderate' | 'light';
export type WarningId =
  | 'vedhai'
  | 'rajju'
  | 'house7Both'
  | 'sevvai'
  | 'sandhiEarly'
  | 'yoni'
  | 'weakHouse'
  | 'rahuKetu'
  | 'papa'
  | 'sandhiLater'
  | 'sameDasa'
  | 'dinamGanam'
  | 'rasiLords'
  | 'lagna68'
  | 'nadiPitham'
  | 'lowScore'
  | 'mahendram'
  | 'vasiyam'
  | 'streeDeergham'
  | 'adhipathi'
  | 'dinam'
  | 'ganam'
  | 'lagna212'
  | 'milkTree'
  | 'nadi'
  | 'rahuKetuGuru'
  | 'rahuKetuAxis'
  | 'sandhiNote'
  | 'sameStar'
  | 'sameRasiPair';

export interface Warning {
  id: WarningId;
  level: Level;
  /** A serious warning that one of the book's reductions clearly applies to. */
  reduced?: boolean;
  /** Whose chart the warning is about, when only one. */
  who?: 'bride' | 'groom';
  /** For dasa sandhi: the first of the two changes the warning is about. */
  jd?: number;
}

export type SevvaiLevel = 'none' | 'reduced' | 'full';
export type RahuKetuResult = 'good' | 'balanced' | 'partly' | 'oneSided';

export interface PersonMatch {
  /** Null when the birth time is unknown (no lagnam). */
  houses: { h2: MarriageHouse; h5: MarriageHouse; h7: MarriageHouse; h8: MarriageHouse } | null;
  sevvai: { level: SevvaiLevel; placements: SevvaiPlacement[]; reducers: string[] };
  /** Which of the counted axes holds Rahu and Ketu (index into the settings), or null for none. */
  rahuKetu: { axis: number | null; guru: boolean } | null;
  papa: { simple: number; refined: number };
}

export interface DasaChange {
  brideJd: number;
  groomJd: number;
  days: number;
  /** The dasa that starts for each. */
  brideNext: GrahaId | null;
  groomNext: GrahaId | null;
  /** Both incoming dasas are good for their lagnams. */
  bothGood: boolean;
}

export interface Links {
  /** Count of the groom's lagnam from the bride's, and the reverse. */
  lagnaCount: { fromBride: number; fromGroom: number } | null;
  lagnaLords: ReturnType<typeof lordBond> | null;
  /** One person's 7th rasi, or its lord's rasi, is the other's lagnam or rasi. */
  seventhLink: boolean;
  /** Venus of one and Mars of the other in one rasi or opposite; 'haste' when Rahu is with them. */
  attraction: 'attraction' | 'haste' | null;
  navamsa: { lords: ReturnType<typeof lordBond>; sixEight: boolean } | null;
}

export interface ChartMatch {
  provisional: boolean;
  timeUnknown: boolean;
  bride: PersonMatch;
  groom: PersonMatch;
  links: Links;
  papaDiff: number;
  sandhi: DasaChange[];
  /** Years both spend in difficult dasas together in the early window. */
  sameDasaYears: number;
  /** 7th and 8th healthy in both charts. */
  bothHealthy: boolean;
  warnings: Warning[];
  answer: Answer;
  /** The condition that decided the answer. */
  answerRule: AnswerRule;
}

const YEAR = 365.25;
const SEVVAI_REFS_WITHOUT_TIME = ['moon', 'venus'];
const known = (c: Chart) => c.input.timeSource !== 'unknown';
const planet = (c: Chart, id: PlanetId) => c.planets.find((p) => p.id === id)!;

// ---------- Sevvai ----------

/**
 * One person's Sevvai: none (or cancelled by the house–rasi table), light or reduced, or full. A
 * placement counted only from Sukran is light; the book's reductions make any placement light.
 */
export function sevvaiOf(chart: Chart): PersonMatch['sevvai'] {
  const placements = sevvaiPlacements(chart).filter(
    (p) => known(chart) || SEVVAI_REFS_WITHOUT_TIME.includes(p.ref),
  );
  const open = placements.filter((p) => !p.cancelled);
  const reducers = [...new Set(open.flatMap((p) => p.checks.filter((c) => c.applied).map((c) => c.id)))];
  // The guide: medium (from Chandran) reads as reduced if any reduction applies, otherwise as full.
  const level: SevvaiLevel = !open.length
    ? 'none'
    : open.some((p) => !p.reduced && p.ref !== 'venus')
      ? 'full'
      : 'reduced';
  return { level, placements, reducers };
}

/** The book's table: only a full dosham against none is a warning. */
export function sevvaiMismatch(a: SevvaiLevel, b: SevvaiLevel): boolean {
  return (a === 'full' && b === 'none') || (a === 'none' && b === 'full');
}

// ---------- Rahu–Ketu ----------

export function rahuKetuOf(chart: Chart): PersonMatch['rahuKetu'] {
  if (!known(chart)) return null;
  const v = new ChartView(chart);
  const axis = settings.rahuKetuAxes.findIndex((a) => a.includes(v.house('Rahu')));
  return {
    axis: axis < 0 ? null : axis,
    guru: v.aspects('Jupiter', v.p('Rahu').rasi) || v.aspects('Jupiter', v.p('Ketu').rasi),
  };
}

export function rahuKetuResult(
  a: PersonMatch['rahuKetu'],
  b: PersonMatch['rahuKetu'],
): RahuKetuResult | null {
  if (!a || !b) return null;
  if (a.axis === null && b.axis === null) return 'good';
  if (a.axis === null || b.axis === null) return 'oneSided';
  return a.axis === b.axis ? 'balanced' : 'partly';
}

// ---------- Papa samyam ----------

/** Total malefic load from the lagnam, the Moon and Venus. Both counts, for one chart. */
export function papaSamyam(chart: Chart): PersonMatch['papa'] {
  const s = settings.papaSamyam;
  const refs: [number, number][] = [
    [planet(chart, 'Moon').rasi, s.weights.moon],
    [planet(chart, 'Venus').rasi, s.weights.venus],
  ];
  if (known(chart)) refs.push([chart.lagna.rasi, s.weights.lagna]);
  let simple = 0;
  let refined = 0;
  for (const [ref, weight] of refs)
    for (const id of s.planets as PlanetId[]) {
      const p = planet(chart, id);
      if (!s.houses.includes(countFrom(ref, p.rasi))) continue;
      simple += weight;
      let factor = s.dignity.other;
      // Rahu and Ketu always count in full.
      if (id !== 'Rahu' && id !== 'Ketu') {
        const d = dignityOf(id, p.longitude).dignity;
        if (d === 'exalted') factor = s.dignity.exalted;
        else if (d === 'moolatrikona' || d === 'ownSign') factor = s.dignity.own;
        else if (d === 'debilitated') factor = s.dignity.debilitated;
        else if (d === 'friend') factor = s.dignity.friend;
      }
      refined += weight * factor;
    }
  return { simple, refined };
}

export const papaBalanced = (diff: number) =>
  diff >= settings.papaSamyam.balancedFrom && diff <= settings.papaSamyam.balancedTo;

// ---------- Dasa ----------

const goodDasa = (c: Chart, lord: GrahaId | null) => {
  if (!lord || !known(c)) return false;
  const l = lordshipOf(c.lagna.rasi);
  return l.yogakaraka === lord || l.benefic.some((b) => b.planet === lord);
};

/** Major dasa changes of the two within a year of each other, over the coming years. */
export function dasaChanges(bride: Chart, groom: Chart, nowJd: number): DasaChange[] {
  const s = settings.dasaSandhi;
  const until = nowJd + s.yearsAhead * YEAR;
  const ends = (c: Chart) =>
    c.vimshottari.mahadasas
      .map((d, i, all) => ({ jd: d.endJdUt, next: all[i + 1]?.lord ?? null }))
      .filter((d) => d.jd > nowJd && d.jd <= until);
  const out: DasaChange[] = [];
  for (const b of ends(bride))
    for (const g of ends(groom)) {
      const days = Math.round(Math.abs(b.jd - g.jd));
      if (days <= s.noteDays)
        out.push({
          brideJd: b.jd,
          groomJd: g.jd,
          days,
          brideNext: b.next,
          groomNext: g.next,
          bothGood: goodDasa(bride, b.next) && goodDasa(groom, g.next),
        });
    }
  return out.sort((x, y) => x.brideJd - y.brideJd);
}

function hardDasa(c: Chart, d: DasaPeriod): boolean {
  const s = settings.sameDasa;
  if (s.planets.includes(d.lord)) return true;
  if (!known(c)) return false;
  const ruled = housesRuled(c.lagna.rasi, d.lord);
  return ruled.some((h) => s.lordOfHouses.includes(h)) && !ruled.some((h) => s.unlessAlsoLordOf.includes(h));
}

/** Years in the early window during which both are in a difficult major dasa. */
export function sameDasaYears(bride: Chart, groom: Chart, nowJd: number): number {
  const until = nowJd + settings.sameDasa.withinYears * YEAR;
  const hard = (c: Chart) => c.vimshottari.mahadasas.filter((d) => hardDasa(c, d));
  let days = 0;
  for (const b of hard(bride))
    for (const g of hard(groom))
      days += Math.max(0, Math.min(b.endJdUt, g.endJdUt, until) - Math.max(b.startJdUt, g.startJdUt, nowJd));
  return days / YEAR;
}

// ---------- Links ----------

function links(bride: Chart, groom: Chart): Links {
  const both = known(bride) && known(groom);
  const rasiOf = (c: Chart, id: PlanetId) => planet(c, id).rasi;
  const seventh = (x: Chart, y: Chart) => {
    if (!known(x)) return false;
    const r7 = nthRasiFrom(x.lagna.rasi, 7);
    const targets = [r7, rasiOf(x, rasiLord(r7))];
    const theirs = [rasiOf(y, 'Moon'), ...(known(y) ? [y.lagna.rasi] : [])];
    return targets.some((t) => theirs.includes(t));
  };
  let attraction: Links['attraction'] = null;
  for (const [x, y] of [
    [bride, groom],
    [groom, bride],
  ]) {
    const venus = rasiOf(x, 'Venus');
    const mars = rasiOf(y, 'Mars');
    if (![1, 7].includes(countFrom(venus, mars))) continue;
    const withRahu = [rasiOf(x, 'Rahu'), rasiOf(y, 'Rahu')].some((r) => r === venus || r === mars);
    if (attraction !== 'haste') attraction = withRahu ? 'haste' : 'attraction';
  }
  // The navamsam lagnam moves every 13 minutes, so it is read only when neither time is doubtful.
  const reliable = both && !bride.sensitivity.navamsaLagna && !groom.sensitivity.navamsaLagna;
  const [n1, n2] = reliable
    ? [navamsaRasi(bride.lagna.longitude), navamsaRasi(groom.lagna.longitude)]
    : [0, 0];
  return {
    lagnaCount: both
      ? {
          fromBride: countFrom(bride.lagna.rasi, groom.lagna.rasi),
          fromGroom: countFrom(groom.lagna.rasi, bride.lagna.rasi),
        }
      : null,
    lagnaLords: both ? lordBond(bride.lagna.rasi, groom.lagna.rasi) : null,
    seventhLink: seventh(bride, groom) || seventh(groom, bride),
    attraction,
    navamsa: reliable ? { lords: lordBond(n1, n2), sixEight: [6, 8].includes(countFrom(n1, n2)) } : null,
  };
}

// ---------- Answer ----------

/**
 * The book's three answers. A vedhai pair, an unreduced serious warning, two serious warnings or four
 * moderate ones: not advised. One reduced serious warning with both charts healthy, or two or three
 * moderate: with caution. Light warnings never change the answer.
 */
/** Which of the guide's Part 13 conditions settled the answer. */
export type AnswerRule =
  | 'vedhai'
  | 'unreduced'
  | 'manySerious'
  | 'manyModerate'
  | 'unhealthy'
  | 'reducedSerious'
  | 'moderate'
  | 'clear';

/** The answer together with the condition that decided it, so the result can say why. */
export function decide(warnings: Warning[], bothHealthy: boolean): { answer: Answer; rule: AnswerRule } {
  const serious = warnings.filter((w) => w.level === 'serious');
  const moderate = warnings.filter((w) => w.level === 'moderate').length;
  const no = (rule: AnswerRule) => ({ answer: 'notAdvised' as const, rule });
  if (serious.some((w) => w.id === 'vedhai')) return no('vedhai');
  if (serious.some((w) => !w.reduced)) return no('unreduced');
  if (serious.length >= 2) return no('manySerious');
  if (moderate >= settings.moderateForNotAdvised) return no('manyModerate');
  if (serious.length) return bothHealthy ? { answer: 'caution', rule: 'reducedSerious' } : no('unhealthy');
  return moderate >= settings.moderateForCaution
    ? { answer: 'caution', rule: 'moderate' }
    : { answer: 'suitable', rule: 'clear' };
}

export const answerOf = (warnings: Warning[], bothHealthy: boolean): Answer =>
  decide(warnings, bothHealthy).answer;

function person(chart: Chart): PersonMatch {
  return {
    houses: known(chart)
      ? {
          h2: marriageHouse(chart, 2),
          h5: marriageHouse(chart, 5),
          h7: marriageHouse(chart, 7),
          h8: marriageHouse(chart, 8),
        }
      : null,
    sevvai: sevvaiOf(chart),
    rahuKetu: rahuKetuOf(chart),
    papa: papaSamyam(chart),
  };
}

export function matchCharts(bride: Chart, groom: Chart, stars: PoruthamResult, nowJd: number): ChartMatch {
  const b = person(bride);
  const g = person(groom);
  const timeUnknown = !b.houses || !g.houses;
  const provisional = timeUnknown || bride.sensitivity.lagnaRasi || groom.sensitivity.lagnaRasi;
  const warnings: Warning[] = [];
  const warn = (id: WarningId, level: Level, extra: Partial<Warning> = {}) =>
    warnings.push({ id, level, ...extra });
  const score = (id: string) => stars.rows.find((r) => r.id === id)!.score;

  const people = [
    ['bride', b],
    ['groom', g],
  ] as const;
  const bothHealthy =
    !timeUnknown &&
    people.every(([, p]) => p.houses!.h7.rating === 'healthy' && p.houses!.h8.rating === 'healthy');

  // ----- Serious -----
  if (stars.criticalFailures.includes('vedhai')) warn('vedhai', 'serious');
  if (stars.sameRajju)
    warn('rajju', 'serious', { reduced: stars.sameRajju.reducedBy !== null && bothHealthy });
  const seventhWeakBoth = !timeUnknown && people.every(([, p]) => p.houses!.h7.rating === 'weak');
  if (seventhWeakBoth) warn('house7Both', 'serious');
  if (sevvaiMismatch(b.sevvai.level, g.sevvai.level))
    warn('sevvai', 'serious', { who: b.sevvai.level === 'full' ? 'bride' : 'groom' });

  const sandhi = dasaChanges(bride, groom, nowJd);
  const sd = settings.dasaSandhi;
  const close = sandhi.filter((c) => c.days < sd.seriousDays);
  const early = close.filter((c) => Math.min(c.brideJd, c.groomJd) < nowJd + sd.earlyYears * YEAR);
  const firstOf = (c: DasaChange) => Math.min(c.brideJd, c.groomJd);
  const late = close.find((c) => !c.bothGood);
  if (early.length)
    warn('sandhiEarly', 'serious', {
      reduced: early.every((c) => c.bothGood) && bothHealthy,
      jd: firstOf(early[0]),
    });
  else if (late) warn('sandhiLater', 'moderate', { jd: firstOf(late) });
  else if (sandhi.length) warn('sandhiNote', 'light', { jd: firstOf(sandhi[0]) });

  // ----- Moderate -----
  if (score('yoni') === 0) warn('yoni', 'moderate');
  for (const [who, p] of people) {
    if (!p.houses) continue;
    if ((!seventhWeakBoth && p.houses.h7.rating === 'weak') || p.houses.h8.rating === 'weak')
      warn('weakHouse', 'moderate', { who });
  }
  const rk = rahuKetuResult(b.rahuKetu, g.rahuKetu);
  if (rk === 'oneSided') {
    const [who, p] = people.find(([, x]) => x.rahuKetu!.axis !== null)!;
    if (p.rahuKetu!.guru) warn('rahuKetuGuru', 'light', { who });
    else warn('rahuKetu', 'moderate', { who });
  }
  if (rk === 'partly') warn('rahuKetuAxis', 'light');
  const papaDiff = g.papa.simple - b.papa.simple;
  if (!papaBalanced(papaDiff)) warn('papa', 'moderate', { who: papaDiff > 0 ? 'groom' : 'bride' });
  const sameYears = sameDasaYears(bride, groom, nowJd);
  if (sameYears >= settings.sameDasa.years) warn('sameDasa', 'moderate');
  if (score('dinam') === 0 && score('ganam') === 0) warn('dinamGanam', 'moderate');
  else {
    if (score('dinam') === 0) warn('dinam', 'light');
    if (score('ganam') === 0) warn('ganam', 'light');
  }
  if (score('rasi') === 0) warn('rasiLords', 'moderate');
  const lagna = links(bride, groom);
  const fromBride = lagna.lagnaCount?.fromBride;
  if (fromBride && settings.lagnaWatch.moderate.includes(fromBride)) warn('lagna68', 'moderate');
  if (fromBride && settings.lagnaWatch.light.includes(fromBride)) warn('lagna212', 'light');
  if (stars.nadi.warning) {
    if (stars.nadi.bride === 'pitham') warn('nadiPitham', 'moderate');
    else warn('nadi', 'light');
  }
  if (stars.total < settings.lowScoreBelow) warn('lowScore', 'moderate');

  // ----- Light -----
  if (score('mahendram') === 0) warn('mahendram', 'light');
  if (score('vasiyam') === 0) warn('vasiyam', 'light');
  if (score('streeDeergham') === 0) warn('streeDeergham', 'light');
  if (score('rasiAthipathi') === 0) warn('adhipathi', 'light');
  if (stars.trees.warning) warn('milkTree', 'light');
  if (stars.ekaNakshatram && stars.ekaNakshatram !== 'good') warn('sameStar', 'light');
  if (stars.neighbourPair) warn('sameRasiPair', 'light');

  const order: Level[] = ['serious', 'moderate', 'light'];
  warnings.sort((x, y) => order.indexOf(x.level) - order.indexOf(y.level));
  return {
    provisional,
    timeUnknown,
    bride: b,
    groom: g,
    links: lagna,
    papaDiff,
    sandhi,
    sameDasaYears: sameYears,
    bothHealthy,
    warnings,
    answer: decide(warnings, bothHealthy).answer,
    answerRule: decide(warnings, bothHealthy).rule,
  };
}
