/**
 * lookup.ts – "which stars match mine?" (the star match lookup of the owner's porutham guidebook,
 * Part 11), worked out from the same scoring as the full check. Same-star matches are left out.
 */
import { scorePorutham, type MoonPlacement } from './scoring';

export const BEST_FROM = 7.5;
export const ALSO_FROM = 6.5;

export interface Match extends MoonPlacement {
  total: number;
}

export interface Lookup {
  best: Match[];
  good: Match[];
  /** Stars that fail rajju with this one; `vedhai` marks the stricter failure. */
  avoid: { star: number; vedhai: boolean }[];
}

/** The rasis a star's four padams fall in (one or two). */
export function rasisOf(star: number): number[] {
  return [...new Set([0, 1, 2, 3].map((p) => Math.floor((star * 4 + p) / 9)))];
}

export function lookupMatches(me: MoonPlacement, side: 'bride' | 'groom'): Lookup {
  const out: Lookup = { best: [], good: [], avoid: [] };
  for (let star = 0; star < 27; star++) {
    if (star === me.star) continue;
    for (const rasi of rasisOf(star)) {
      const other = { star, rasi };
      const r = side === 'bride' ? scorePorutham(me, other) : scorePorutham(other, me);
      if (r.criticalFailures.includes('rajju')) {
        if (!out.avoid.some((a) => a.star === star))
          out.avoid.push({ star, vedhai: r.criticalFailures.includes('vedhai') });
      } else if (!r.criticalFailures.length && r.total >= ALSO_FROM) {
        (r.total >= BEST_FROM ? out.best : out.good).push({ ...other, total: r.total });
      }
    }
  }
  out.best.sort((a, b) => b.total - a.total);
  return out;
}
