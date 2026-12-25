/**
 * narrative.ts – small pure helpers for writing readings as paragraphs (owner's methodology document,
 * "How each explanation is written"): life-phase names by age, the age band that picks real-life
 * examples (studies for the young, work for adults), and joining short phrases into one sentence.
 */

export type PhaseName = 'childhood' | 'learning' | 'building' | 'established' | 'mature' | 'elder';

/** The name of a life chapter, from the age in its middle. */
export function phaseName(startAge: number, endAge: number): PhaseName {
  const mid = (Math.max(0, startAge) + endAge) / 2;
  if (mid < 12) return 'childhood';
  if (mid < 22) return 'learning';
  if (mid < 35) return 'building';
  if (mid < 50) return 'established';
  if (mid < 65) return 'mature';
  return 'elder';
}

/**
 * Which set of real-life examples fits a period: a career house means schooling for a 10-year-old
 * and work for an adult. Read from the age in the middle of the period.
 */
export function ageBand(startAge: number, endAge: number): 'young' | 'adult' {
  return (Math.max(0, startAge) + endAge) / 2 < 22 ? 'young' : 'adult';
}

/** Unique items, first occurrence kept, at most `max`. */
export function uniqueFirst<T>(items: T[], max: number): T[] {
  return items.filter((x, i) => items.indexOf(x) === i).slice(0, max);
}

/** Lower-case the first letter of a phrase so it can sit inside a sentence (no effect on Tamil). */
export function inSentence(s: string): string {
  return s.charAt(0).toLowerCase() + s.slice(1);
}
