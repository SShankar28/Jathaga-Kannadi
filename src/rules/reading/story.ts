/**
 * story.ts – what the guidebook's Part 9 asks of a reading before the detail: the main theme that
 * repeats across the life, and two or three past periods for the person to confirm. Worked out from
 * the same dasa judgements as the timeline; no names of them reach the page. Settings in reading.json.
 */
import { type LifeTimeline, type Quality, type TimelinePeriod } from './timeline';
import q from './reading.json';

export type Theme = 'laterRise' | 'earlyEase' | 'steadyGood' | 'steadyEffort' | 'balanced';

/** Years of a period that fall between two ages. */
const overlap = (p: TimelinePeriod, from: number, to: number) =>
  Math.max(0, Math.min(p.endAge, to) - Math.max(p.startAge, from));

/** Average period score between two ages, weighted by the years each period covers. */
function average(t: LifeTimeline, from: number, to: number): number {
  let sum = 0;
  let years = 0;
  for (const m of t.mahadasas) {
    const y = overlap(m, from, to);
    sum += m.score * y;
    years += y;
  }
  return years ? sum / years : 0;
}

/** Periods as non-overlapping spans, oldest first: ones that touch or overlap are joined. */
export function mergeSpans(periods: { startJdUt: number; endJdUt: number }[]) {
  const out: { startJdUt: number; endJdUt: number }[] = [];
  for (const p of [...periods].sort((a, b) => a.startJdUt - b.startJdUt)) {
    const last = out.at(-1);
    // A day's slack: one period ends exactly where the next begins, give or take rounding.
    if (last && p.startJdUt <= last.endJdUt + 1) last.endJdUt = Math.max(last.endJdUt, p.endJdUt);
    else out.push({ startJdUt: p.startJdUt, endJdUt: p.endJdUt });
  }
  return out;
}

/** The shape of the life, and the house (life theme) that the most years of adult life return to. */
export function mainTheme(t: LifeTimeline): { theme: Theme; thread: number | null } {
  const { splitAge, endAge, gap, adultAge } = q.story;
  const early = average(t, 0, splitAge);
  const later = average(t, splitAge, endAge);
  const { favourable, challenging } = q.dasa;
  const theme: Theme =
    later - early >= gap
      ? 'laterRise'
      : early - later >= gap
        ? 'earlyEase'
        : early >= favourable && later >= favourable
          ? 'steadyGood'
          : early <= challenging && later <= challenging
            ? 'steadyEffort'
            : 'balanced';
  const years = new Map<number, number>();
  for (const m of t.mahadasas)
    for (const h of m.houses) years.set(h, (years.get(h) ?? 0) + overlap(m, adultAge, endAge));
  const thread = [...years].sort((a, b) => b[1] - a[1])[0];
  return { theme, thread: thread?.[1] ? thread[0] : null };
}

export interface PastCheck {
  startJdUt: number;
  endJdUt: number;
  age: number;
  quality: Quality;
  houses: number[];
}

/** The most marked past sub-periods, spread apart, oldest first: for the person to confirm. */
export function pastChecks(t: LifeTimeline): PastCheck[] {
  const { minAge, apartYears, checks } = q.story;
  const past = t.bhuktis
    .filter((b) => b.status === 'past' && b.startAge >= minAge)
    // Furthest from ordinary first; of equals, the more recent is easier to remember.
    .sort((a, b) => Math.abs(b.score) - Math.abs(a.score) || b.startJdUt - a.startJdUt);
  const chosen: TimelinePeriod[] = [];
  for (const p of past) {
    if (chosen.length >= checks) break;
    if (chosen.every((c) => Math.abs(c.startAge - p.startAge) >= apartYears)) chosen.push(p);
  }
  return chosen
    .sort((a, b) => a.startJdUt - b.startJdUt)
    .map((p) => ({
      startJdUt: p.startJdUt,
      endJdUt: p.endJdUt,
      age: Math.floor((p.startAge + p.endAge) / 2),
      quality: p.quality,
      houses: p.houses,
    }));
}
