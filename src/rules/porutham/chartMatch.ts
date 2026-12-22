/**
 * chartMatch.ts – matching the two full charts, and the final answer. Star matching is only the first
 * filter: this weighs the 7th and 8th bhavams, Sevvai and Rahu–Ketu balance, the malefic load, the
 * lagna relationship and dasa sandhi, then answers suitable / with caution / not advised.
 *
 * With an unknown birth time the lagna is not used, so the charts cannot be compared and the answer
 * is never "suitable". Settings: chart.json (reviewStatus: pending).
 */
import { countFrom } from '../../engine/math';
import type { Chart, PlanetId } from '../../engine/types';
import { computeDoshams, sevvaiPlacements, type SevvaiPlacement } from '../doshams/detect';
import { judgeHouse, type HouseJudgement, type Verdict } from '../judge/house';
import settings from './chart.json';
import type { PoruthamResult } from './scoring';

export type Answer = 'suitable' | 'caution' | 'notAdvised';
export type Level = 'serious' | 'caution';
export type WarningId =
  | 'rajju'
  | 'rajjuReduced'
  | 'vedhai'
  | 'sevvai'
  | 'sevvaiLight'
  | 'rahuKetu'
  | 'malefic'
  | 'lagnaRelation'
  | 'dasaSandhi'
  | 'dasaSandhiNear'
  | 'nadi'
  | 'sameStar'
  | 'lowScore'
  | 'weakHouse'
  | 'timeUnknown';

export interface Warning {
  id: WarningId;
  level: Level;
}

export interface PersonMatch {
  /** Null when the birth time is unknown (no lagna). */
  houses: { h5: HouseJudgement; h7: HouseJudgement; h8: HouseJudgement } | null;
  sevvai: SevvaiPlacement[];
  rahuKetu: boolean | null;
  malefic: number;
}

export interface DasaChange {
  brideJd: number;
  groomJd: number;
  days: number;
}

export type RajjuReduction = 'direction' | 'sameStar' | 'strongCharts' | null;

export interface ChartMatch {
  timeUnknown: boolean;
  bride: PersonMatch;
  groom: PersonMatch;
  /** Count of the groom's lagna from the bride's, and the reverse. Null without both lagnas. */
  lagnaCount: { fromBride: number; fromGroom: number } | null;
  sandhi: DasaChange[];
  rajjuReducedBy: RajjuReduction;
  warnings: Warning[];
  answer: Answer;
}

const SEVVAI_REFS_WITHOUT_TIME = ['moon', 'venus'];

function maleficPoints(chart: Chart, lagnaKnown: boolean): number {
  const s = settings.maleficPoints;
  const pos = (id: PlanetId) => chart.planets.find((p) => p.id === id)!.rasi;
  const from: [number, number][] = [
    [pos('Moon'), s.weights.moon],
    [pos('Venus'), s.weights.venus],
  ];
  if (lagnaKnown) from.push([chart.lagna.rasi, s.weights.lagna]);
  let total = 0;
  for (const [ref, weight] of from)
    for (const id of s.planets as PlanetId[]) if (s.houses.includes(countFrom(ref, pos(id)))) total += weight;
  return total;
}

function person(chart: Chart): PersonMatch {
  const known = chart.input.timeSource !== 'unknown';
  const sevvai = sevvaiPlacements(chart).filter((p) => known || SEVVAI_REFS_WITHOUT_TIME.includes(p.ref));
  return {
    houses: known ? { h5: judgeHouse(chart, 5), h7: judgeHouse(chart, 7), h8: judgeHouse(chart, 8) } : null,
    sevvai,
    // From the lagna only: 'present' means Rahu or Ketu sits in a dosham house from the lagna.
    rahuKetu: known ? computeDoshams(chart).find((d) => d.id === 'rahuKetu')!.status === 'present' : null,
    malefic: maleficPoints(chart, known),
  };
}

/**
 * Sevvai balance. A chart "needs balancing" when a placement survives its exceptions; the other chart
 * balances it by having the dosham formed at all.
 */
export function sevvaiBalance(
  a: SevvaiPlacement[],
  b: SevvaiPlacement[],
): 'balanced' | 'unbalanced' | 'light' {
  const open = [a, b].map((x) => x.filter((p) => !p.cancelled));
  const lone = a.length === 0 ? open[1] : b.length === 0 ? open[0] : [];
  if (!lone.length) return 'balanced';
  return lone.some((p) => p.ref !== 'venus') ? 'unbalanced' : 'light';
}

/** Major dasa changes of the two within the sandhi limit, over the coming years. */
export function dasaChanges(bride: Chart, groom: Chart, nowJd: number): DasaChange[] {
  const s = settings.dasaSandhi;
  const until = nowJd + s.yearsAhead * 365.25;
  const ends = (c: Chart) =>
    c.vimshottari.mahadasas.map((d) => d.endJdUt).filter((jd) => jd > nowJd && jd <= until);
  const out: DasaChange[] = [];
  for (const b of ends(bride))
    for (const g of ends(groom)) {
      const days = Math.round(Math.abs(b - g));
      if (days <= s.cautionDays) out.push({ brideJd: b, groomJd: g, days });
    }
  return out.sort((x, y) => x.brideJd - y.brideJd);
}

export interface Judged {
  serious: number;
  weak: boolean;
  rajjuUnreduced: boolean;
  starsPass: boolean;
  score: number;
  balanced: boolean;
  timeUnknown: boolean;
}

/** The book's three answers. */
export function answerOf(j: Judged): Answer {
  if ((j.rajjuUnreduced && j.weak) || j.serious >= settings.seriousForNotAdvised) return 'notAdvised';
  const suitable =
    !j.timeUnknown &&
    !j.weak &&
    j.serious === 0 &&
    j.starsPass &&
    j.score >= settings.suitableScore &&
    j.balanced;
  return suitable ? 'suitable' : (settings.otherwise as Answer);
}

export function matchCharts(bride: Chart, groom: Chart, stars: PoruthamResult, nowJd: number): ChartMatch {
  const b = person(bride);
  const g = person(groom);
  const timeUnknown = !b.houses || !g.houses;
  const warnings: Warning[] = [];
  const warn = (id: WarningId, level: Level) => warnings.push({ id, level });

  const marriageHouses: Verdict[] = [b, g].flatMap((p) =>
    p.houses ? [p.houses.h7.verdict, p.houses.h8.verdict] : [],
  );
  const weak = marriageHouses.includes('weak');
  const strong = !timeUnknown && marriageHouses.every((v) => v === 'strong');

  let rajjuReducedBy: RajjuReduction = stars.sameRajju?.reducedBy ?? null;
  if (stars.sameRajju && !rajjuReducedBy && strong) rajjuReducedBy = 'strongCharts';
  const rajjuUnreduced = !!stars.sameRajju && !rajjuReducedBy;
  if (rajjuUnreduced) warn('rajju', 'serious');
  else if (stars.sameRajju) warn('rajjuReduced', 'caution');
  const vedhai = stars.criticalFailures.includes('vedhai');
  if (vedhai) warn('vedhai', 'serious');

  const sevvai = sevvaiBalance(b.sevvai, g.sevvai);
  if (sevvai === 'unbalanced') warn('sevvai', 'serious');
  if (sevvai === 'light') warn('sevvaiLight', 'caution');
  const rahuKetuOk = b.rahuKetu === null || g.rahuKetu === null || b.rahuKetu === g.rahuKetu;
  if (!rahuKetuOk) warn('rahuKetu', 'serious');
  const maleficOk = g.malefic >= b.malefic;
  if (!maleficOk) warn('malefic', 'caution');

  const lagnaCount = timeUnknown
    ? null
    : {
        fromBride: countFrom(bride.lagna.rasi, groom.lagna.rasi),
        fromGroom: countFrom(groom.lagna.rasi, bride.lagna.rasi),
      };
  if (lagnaCount && settings.lagnaAvoidCounts.includes(lagnaCount.fromBride))
    warn('lagnaRelation', 'serious');

  const sandhi = dasaChanges(bride, groom, nowJd);
  if (sandhi.some((c) => c.days <= settings.dasaSandhi.seriousDays)) warn('dasaSandhi', 'serious');
  else if (sandhi.length) warn('dasaSandhiNear', 'caution');

  if (stars.nadi.warning) warn('nadi', 'caution');
  if (stars.ekaNakshatram === 'avoid') warn('sameStar', 'caution');
  if (stars.total < settings.suitableScore) warn('lowScore', 'caution');
  if (weak) warn('weakHouse', 'caution');
  if (timeUnknown) warn('timeUnknown', 'caution');

  const answer = answerOf({
    serious: warnings.filter((w) => w.level === 'serious').length,
    weak,
    rajjuUnreduced,
    starsPass: !stars.sameRajju && !vedhai,
    score: stars.total,
    balanced: sevvai === 'balanced' && rahuKetuOk && maleficOk,
    timeUnknown,
  });
  return {
    timeUnknown,
    bride: b,
    groom: g,
    lagnaCount,
    sandhi,
    rajjuReducedBy,
    warnings,
    answer,
  };
}
