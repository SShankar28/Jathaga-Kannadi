/**
 * lifeTimeline.ts – the life story by Vimshottari dasa (owner request): every mahadasa from birth,
 * marked past / now / future, with the life themes it activates (houses its lord owns and occupies),
 * whether it is favourable, the bhuktis of the running and next dasa, the best coming periods and
 * the themes of the next stage. Settings in tables/dasaQuality.json (pending review).
 *
 * A lord is judged by its functional nature for this lagna (trikona lords good, 3/6/8/11/12 lords
 * difficult, yogakaraka best – BPHS ch. 34), its placement (kendra/trikona/11th good, 6/8/12 hard)
 * and its dignity. Rahu and Ketu, owning no sign, take part of their sign lord's ownership score.
 */
import { countFrom } from '../../engine/math';
import { rasiLord } from '../../engine/nakshatra';
import type { Chart, DasaPeriod, GrahaId } from '../../engine/types';
import q from './tables/dasaQuality.json';

export type Quality = 'favourable' | 'mixed' | 'challenging';
export type Status = 'past' | 'current' | 'future';

/** One reason a lord scored as it did, as an i18n key with numbers. */
export interface LordReason {
  key: string;
  nums?: Record<string, number>;
  /** Glossary keys, translated when shown. */
  terms?: Record<string, string>;
  score: number;
}

export interface LordJudgement {
  lord: GrahaId;
  owns: number[];
  occupies: number;
  score: number;
  quality: Quality;
  reasons: LordReason[];
}

export interface TimelinePeriod {
  lord: GrahaId;
  /** For bhuktis: the dasa it belongs to. */
  dasa?: GrahaId;
  startJdUt: number;
  endJdUt: number;
  startAge: number;
  endAge: number;
  status: Status;
  judgement: LordJudgement;
  /** Combined score (for a bhukti: dasa + bhukti). */
  score: number;
  quality: Quality;
  /** Houses this period brings forward: those its lord(s) own and occupy, most important first. */
  houses: number[];
}

export interface LifeTimeline {
  mahadasas: TimelinePeriod[];
  current: { dasa: TimelinePeriod; bhukti: TimelinePeriod | null } | null;
  /** Bhuktis of the running mahadasa. */
  currentBhuktis: TimelinePeriod[];
  next: TimelinePeriod | null;
  goodPeriods: TimelinePeriod[];
}

const KENDRA = [1, 4, 7, 10];
const TRIKONA = [5, 9];

function qualityOf(score: number): Quality {
  if (score >= q.thresholds.favourable) return 'favourable';
  if (score <= q.thresholds.challenging) return 'challenging';
  return 'mixed';
}

export function judgeLord(chart: Chart, lord: GrahaId): LordJudgement {
  const lagna = chart.lagna.rasi;
  const p = chart.planets.find((x) => x.id === lord)!;
  const ownedBy = (id: GrahaId) =>
    Array.from({ length: 12 }, (_, i) => i + 1).filter((h) => rasiLord((lagna + h - 1) % 12) === id);
  const own = q.ownership as Record<string, number>;
  const reasons: LordReason[] = [];
  const owns = ownedBy(lord);

  for (const h of owns) reasons.push({ key: 'life.why.owns', nums: { house: h }, score: own[String(h)] });
  if (owns.some((h) => KENDRA.includes(h)) && owns.some((h) => TRIKONA.includes(h)))
    reasons.push({ key: 'life.why.yogakaraka', score: q.yogakaraka });
  if (lord === 'Rahu' || lord === 'Ketu') {
    const disp = rasiLord(p.rasi);
    const s = ownedBy(disp).reduce((sum, h) => sum + own[String(h)], 0) * q.nodeDispositorShare;
    reasons.push({ key: 'life.why.node', terms: { planet: `planet.${disp}` }, score: s });
  }
  const occupies = countFrom(lagna, p.rasi);
  const place = KENDRA.includes(occupies)
    ? q.placement.kendra
    : TRIKONA.includes(occupies)
      ? q.placement.trikona
      : occupies === 11
        ? q.placement.eleventh
        : [6, 8, 12].includes(occupies)
          ? q.placement.dusthana
          : 0;
  reasons.push({ key: 'life.why.in', nums: { house: occupies }, score: place });
  const dig = (q.dignity as Record<string, number>)[p.dignity] ?? 0;
  if (dig) reasons.push({ key: 'life.why.dignity', terms: { dignity: `dignity.${p.dignity}` }, score: dig });
  if (p.combust) reasons.push({ key: 'life.why.combust', score: q.combust });

  const score = reasons.reduce((s, r) => s + r.score, 0);
  return { lord, owns, occupies, score, quality: qualityOf(score), reasons };
}

export function computeTimeline(chart: Chart, nowJd: number): LifeTimeline {
  const birth = chart.time.jdUt;
  const yd = chart.settings.dasaYearDays;
  const age = (jd: number) => (jd - birth) / yd;
  const statusOf = (p: DasaPeriod): Status =>
    p.endJdUt <= nowJd ? 'past' : p.startJdUt > nowJd ? 'future' : 'current';
  const judged = new Map<GrahaId, LordJudgement>();
  const judge = (id: GrahaId) => judged.get(id) ?? judged.set(id, judgeLord(chart, id)).get(id)!;
  const housesOf = (...js: LordJudgement[]) => [...new Set(js.flatMap((j) => [j.occupies, ...j.owns]))];

  const period = (p: DasaPeriod, dasa?: DasaPeriod): TimelinePeriod => {
    const j = judge(p.lord);
    const d = dasa ? judge(dasa.lord) : null;
    const score = j.score + (d?.score ?? 0);
    return {
      lord: p.lord,
      dasa: dasa?.lord,
      startJdUt: Math.max(p.startJdUt, birth),
      endJdUt: p.endJdUt,
      startAge: Math.max(0, age(p.startJdUt)),
      endAge: age(p.endJdUt),
      status: statusOf(p),
      judgement: j,
      score,
      quality: qualityOf(d ? score / 2 : score),
      houses: d ? housesOf(j, d) : housesOf(j),
    };
  };

  const dasas = chart.vimshottari.mahadasas.filter((d) => age(d.startJdUt) < q.maxAge);
  const mahadasas = dasas.map((d) => period(d));
  const curIdx = dasas.findIndex((d) => statusOf(d) === 'current');
  const curDasa = curIdx >= 0 ? dasas[curIdx] : null;
  const currentBhuktis = curDasa ? (curDasa.children ?? []).map((b) => period(b, curDasa)) : [];
  const curBhukti = currentBhuktis.find((b) => b.status === 'current') ?? null;

  const horizon = nowJd + q.goodPeriods.years * yd;
  const goodPeriods = dasas
    .flatMap((d) => (d.children ?? []).map((b) => ({ b, d })))
    .filter(({ b }) => b.endJdUt > nowJd && b.startJdUt < horizon && age(b.startJdUt) < q.maxAge)
    .map(({ b, d }) => period(b, d))
    .filter((p) => p.score >= q.goodPeriods.minScore)
    .sort((a, b) => b.score - a.score || a.startJdUt - b.startJdUt)
    .slice(0, q.goodPeriods.max)
    .sort((a, b) => a.startJdUt - b.startJdUt);

  return {
    mahadasas,
    current: curIdx >= 0 ? { dasa: mahadasas[curIdx], bhukti: curBhukti } : null,
    currentBhuktis,
    next:
      curIdx >= 0 ? (mahadasas[curIdx + 1] ?? null) : (mahadasas.find((m) => m.status === 'future') ?? null),
    goodPeriods,
  };
}

/** Mahadasas that bring an area forward: their lord owns or occupies one of its houses, or is its karaka. */
export function periodsForArea(
  t: LifeTimeline,
  houses: number[],
  karakas: GrahaId[],
  ages: [number, number],
): TimelinePeriod[] {
  return t.mahadasas.filter(
    (m) =>
      m.endAge > ages[0] &&
      m.startAge < ages[1] &&
      (houses.some((h) => m.judgement.owns.includes(h) || m.judgement.occupies === h) ||
        karakas.includes(m.lord)),
  );
}
