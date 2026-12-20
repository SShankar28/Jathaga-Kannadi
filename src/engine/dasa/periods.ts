/**
 * periods.ts – shared shape and helpers for the Phase 4 dasa systems (Yogini, Ashtottari, Chara).
 * A period carries a `key` (a yogini name, a planet id or a rasi number as text) instead of a graha
 * lord, because Chara dasa periods belong to signs.
 */

export interface NamedPeriod {
  key: string;
  startJdUt: number;
  endJdUt: number;
  children?: NamedPeriod[];
}

/** Split a period into sub-periods in the given order with the given relative lengths. */
export function splitPeriod(
  startJdUt: number,
  endJdUt: number,
  parts: { key: string; weight: number }[],
): NamedPeriod[] {
  const total = parts.reduce((s, p) => s + p.weight, 0);
  const length = endJdUt - startJdUt;
  let cursor = startJdUt;
  return parts.map((p, i) => {
    const end = i === parts.length - 1 ? endJdUt : cursor + (length * p.weight) / total;
    const out = { key: p.key, startJdUt: cursor, endJdUt: end };
    cursor = end;
    return out;
  });
}

/** The chain of periods (top level first) running at `jdUt`. */
export function runningNamed(periods: NamedPeriod[], jdUt: number): NamedPeriod[] {
  const path: NamedPeriod[] = [];
  let level: NamedPeriod[] | undefined = periods;
  while (level) {
    const p: NamedPeriod | undefined = level.find((x) => x.startJdUt <= jdUt && jdUt < x.endJdUt);
    if (!p) break;
    path.push(p);
    level = p.children;
  }
  return path;
}

/** A cyclic list rotated to start at index `i`. */
export function rotate<T>(list: T[], i: number): T[] {
  return [...list.slice(i), ...list.slice(0, i)];
}
