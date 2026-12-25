/**
 * timeline.ts – the life told by dasa and bhukti, judged as the guide's Part 5 does: what the lord
 * rules and where it sits, its strength, the lord of the star it is in, where the bhukti lord stands
 * from the dasa lord. Also the periods Parts 4 and 7 point to for marriage, children and business.
 * Rahu and Ketu act for the lord of the rasi they are in. No names of these reach the page.
 */
import type { Ephemeris } from '../../engine/ephemeris';
import { countFrom, nthRasiFrom } from '../../engine/math';
import { nakshatraLord, rasiLord } from '../../engine/nakshatra';
import { transitPositions } from '../../engine/transit';
import type { Chart, DasaPeriod, GrahaId } from '../../engine/types';
import { ChartView } from '../chartView';
import { planetMark } from '../judge/house';
import { housesRuled, lordshipOf } from '../judge/lordship';
import cfg from './reading.json';

export type Quality = 'favourable' | 'mixed' | 'challenging';
export type Status = 'past' | 'current' | 'future';

export interface TimelinePeriod {
  lord: GrahaId;
  /** For bhuktis: the dasa it belongs to. */
  dasa?: GrahaId;
  startJdUt: number;
  endJdUt: number;
  startAge: number;
  endAge: number;
  status: Status;
  score: number;
  quality: Quality;
  /** Houses this period brings forward: where its lord(s) sit and what they rule. */
  houses: number[];
}

export interface LifeTimeline {
  mahadasas: TimelinePeriod[];
  /** Every bhukti of every mahadasa, in time order. */
  bhuktis: TimelinePeriod[];
  current: TimelinePeriod | null;
  next: TimelinePeriod | null;
  goodPeriods: TimelinePeriod[];
}

const W = cfg.dasa;
const NODES: GrahaId[] = ['Rahu', 'Ketu'];
export const qualityOf = (score: number): Quality =>
  score >= W.favourable ? 'favourable' : score <= W.challenging ? 'challenging' : 'mixed';

/** The graham a lord acts as: a node acts for the lord of its rasi. */
function actingAs(chart: Chart, lord: GrahaId): GrahaId {
  return NODES.includes(lord) ? rasiLord(chart.planets.find((p) => p.id === lord)!.rasi) : lord;
}

export function judgeLord(chart: Chart, lord: GrahaId): { score: number; houses: number[] } {
  const v = new ChartView(chart);
  const lagna = v.lagnaRasi;
  const ship = lordshipOf(lagna);
  const acting = actingAs(chart, lord);
  const nature = (id: GrahaId) =>
    ship.yogakaraka === id
      ? W.yogakaraka
      : ship.benefic.some((x) => x.planet === id)
        ? W.benefic
        : ship.difficult.some((x) => x.planet === id)
          ? W.difficult
          : 0;
  const mark = planetMark(v, acting, [6, 8, 12]);
  const p = chart.planets.find((x) => x.id === lord)!;
  const starLord = actingAs(chart, nakshatraLord(p.nakshatra));
  const score =
    nature(acting) +
    (mark === 'good' ? W.strong : mark === 'bad' ? W.weak : 0) +
    Math.sign(nature(starLord)) * W.starLord;
  const houses = [...new Set([countFrom(lagna, p.rasi), ...housesRuled(lagna, acting)])];
  return { score, houses };
}

export function computeTimeline(chart: Chart, nowJd: number): LifeTimeline {
  const birth = chart.time.jdUt;
  const yd = chart.settings.dasaYearDays;
  const age = (jd: number) => (jd - birth) / yd;
  const statusOf = (p: DasaPeriod): Status =>
    p.endJdUt <= nowJd ? 'past' : p.startJdUt > nowJd ? 'future' : 'current';
  const rasiOf = (id: GrahaId) => chart.planets.find((p) => p.id === id)!.rasi;

  const period = (p: DasaPeriod, dasa?: DasaPeriod): TimelinePeriod => {
    const own = judgeLord(chart, p.lord);
    const above = dasa ? judgeLord(chart, dasa.lord) : null;
    let score = own.score;
    if (above) {
      const from = countFrom(rasiOf(dasa!.lord), rasiOf(p.lord));
      score = (own.score + above.score) / 2;
      score += [1, 4, 5, 7, 9, 10].includes(from)
        ? W.bhuktiFlows
        : [6, 8, 12].includes(from)
          ? W.bhuktiFriction
          : 0;
    }
    return {
      lord: p.lord,
      dasa: dasa?.lord,
      startJdUt: Math.max(p.startJdUt, birth),
      endJdUt: p.endJdUt,
      startAge: Math.max(0, age(p.startJdUt)),
      endAge: age(p.endJdUt),
      status: statusOf(p),
      score,
      quality: qualityOf(score),
      houses: above ? [...new Set([...own.houses, ...above.houses])] : own.houses,
    };
  };

  const dasas = chart.vimshottari.mahadasas.filter((d) => age(d.startJdUt) < cfg.maxAge);
  const mahadasas = dasas.map((d) => period(d));
  const bhuktis = dasas.flatMap((d) =>
    (d.children ?? []).filter((b) => b.endJdUt > birth).map((b) => period(b, d)),
  );
  const current = bhuktis.find((b) => b.status === 'current') ?? null;
  const curDasa = mahadasas.findIndex((d) => d.status === 'current');
  const horizon = nowJd + cfg.goodPeriods.years * yd;
  const goodPeriods = bhuktis
    .filter((p) => p.endJdUt > nowJd && p.startJdUt < horizon && p.startAge < cfg.maxAge)
    .filter((p) => p.score >= cfg.goodPeriods.minScore)
    .sort((a, b) => b.score - a.score || a.startJdUt - b.startJdUt)
    .slice(0, cfg.goodPeriods.max)
    .sort((a, b) => a.startJdUt - b.startJdUt);

  return {
    mahadasas,
    bhuktis,
    current,
    next: curDasa >= 0 ? (mahadasas[curDasa + 1] ?? null) : null,
    goodPeriods,
  };
}

/** Sub-periods of these lords that are not over, starting before `maxStartAge`. */
export function periodsOf(
  t: LifeTimeline,
  lords: GrahaId[],
  { maxStartAge = 70, max = 3, minEndAge = 0 } = {},
): TimelinePeriod[] {
  return t.bhuktis
    .filter(
      (b) =>
        b.status !== 'past' && lords.includes(b.lord) && b.startAge < maxStartAge && b.endAge > minEndAge,
    )
    .slice(0, max);
}

/** Mahadasas that bring some houses forward: their lord sits in or rules one, or is a karakan of it. */
export function dasasFor(t: LifeTimeline, houses: number[], karakas: GrahaId[]): TimelinePeriod[] {
  return t.mahadasas.filter((m) => houses.some((h) => m.houses.includes(h)) || karakas.includes(m.lord));
}

/**
 * Times that may favour marriage (Part 4): sub-periods of the 7th lord, the 2nd lord, Sukran or a
 * graham in the 7th, preferred when the dasa lord is one too, or Guru transits the 7th, its lord, the
 * lagnam or Chandran.
 */
export function marriagePeriods(chart: Chart, eph: Ephemeris, t: LifeTimeline): TimelinePeriod[] {
  const v = new ChartView(chart);
  const { marriageFrom, marriageTo, marriageWindows } = cfg.story;
  const lords: GrahaId[] = [
    v.lordOf(7),
    v.lordOf(2),
    'Venus',
    ...chart.planets.filter((p) => v.house(p.id as GrahaId) === 7).map((p) => p.id as GrahaId),
  ];
  const targets = [nthRasiFrom(v.lagnaRasi, 7), v.p(v.lordOf(7)).rasi, v.lagnaRasi, v.p('Moon').rasi];
  const guruHelps = (jd: number) => {
    const guru = transitPositions(eph, jd, chart.settings).find((p) => p.id === 'Jupiter')!.rasi;
    return targets.some((r) => [1, 5, 7, 9].includes(countFrom(guru, r)));
  };
  return t.bhuktis
    .filter(
      (b) =>
        b.status !== 'past' && lords.includes(b.lord) && b.endAge > marriageFrom && b.startAge < marriageTo,
    )
    .map((b) => ({
      b,
      support: (lords.includes(b.dasa!) ? 1 : 0) + (guruHelps((b.startJdUt + b.endJdUt) / 2) ? 1 : 0),
    }))
    .sort((a, b) => b.support - a.support || a.b.startJdUt - b.b.startJdUt)
    .slice(0, marriageWindows)
    .map((x) => x.b)
    .sort((a, b) => a.startJdUt - b.startJdUt);
}

export interface BusinessTimeline {
  learn: TimelinePeriod[];
  test: TimelinePeriod[];
  expand: TimelinePeriod[];
  hold: TimelinePeriod[];
}
/** When to learn, test, expand and hold back (Part 7): the 10th, 7th and 11th lords, and the hard ones. */
export function businessTimeline(chart: Chart, t: LifeTimeline): BusinessTimeline {
  const v = new ChartView(chart);
  const hard = lordshipOf(v.lagnaRasi).difficult.map((x) => x.planet);
  const opts = { maxStartAge: 65, max: 2, minEndAge: 20 };
  return {
    learn: periodsOf(t, [v.lordOf(10)], opts),
    test: periodsOf(t, [v.lordOf(7)], opts),
    expand: periodsOf(t, [v.lordOf(11)], opts),
    hold: periodsOf(t, hard, opts).filter((p) => p.quality === 'challenging'),
  };
}
