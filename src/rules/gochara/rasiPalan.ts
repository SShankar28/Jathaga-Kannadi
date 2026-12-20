/**
 * rasiPalan.ts – daily, monthly and yearly rasi palan for each of the 12 Moon signs (build spec §7.7),
 * generated from the transits through the same good-house and vedha rules as Gochara (gochara.json).
 * No birth chart is involved, so there is no Ashtakavarga. Each planet's time in each sign within the
 * period is judged at the middle of that stay; the verdict is the weighted share of good and bad
 * time (weights in rasiPalan.json, pending review). Pure: the caller passes the period's Julian Days.
 */
import type { Ephemeris } from '../../engine/ephemeris';
import { countFrom } from '../../engine/math';
import { signChanges, transitPositions } from '../../engine/transit';
import type { GrahaId, Settings } from '../../engine/types';
import cfg from './rasiPalan.json';
import gcfg from './gochara.json';
import { vedhaStatus, type SaturnKind, type SaturnPhase, type TransitStatus } from './gochara';

type Opts = Pick<Settings, 'ayanamsa' | 'nodeType'>;
export type PalanVerdict = 'good' | 'mixed' | 'challenging';
export type PalanKind = 'daily' | 'monthly' | 'yearly';

export interface PlanetAt {
  id: GrahaId;
  rasi: number;
  /** House counted from the rasi being read (1–12). */
  house: number;
  retrograde: boolean;
  status: TransitStatus;
  vedha: { by: GrahaId; house: number } | null;
}

export interface Stay extends PlanetAt {
  startJdUt: number;
  endJdUt: number;
  /** True when the stay began or ends outside the period. */
  fromBefore: boolean;
  toAfter: boolean;
}

export interface Window {
  startJdUt: number;
  endJdUt: number;
}

const WEIGHTS = cfg.weights as Record<PalanKind, Partial<Record<GrahaId, number>>>;
const VALUE = cfg.statusValue as Record<TransitStatus, number>;
const SATURN = gcfg.saturn as Record<string, { kind: SaturnKind; phase?: SaturnPhase }>;

/** The rasi whose 8th house the Moon is in – the one with chandrashtamam. */
export function chandrashtamamRasi(moonRasi: number): number {
  return (moonRasi + 5) % 12; // moonRasi is the 8th from it
}

function verdictOf(score: number, kind: PalanKind): PalanVerdict {
  const v = cfg.verdict[kind];
  return score >= v.good ? 'good' : score <= v.challenging ? 'challenging' : 'mixed';
}

/** All nine planets at a moment, judged from `rasi`. */
export function planetsAt(eph: Ephemeris, rasi: number, jdUt: number, s: Opts): PlanetAt[] {
  const now = transitPositions(eph, jdUt, s);
  const houses = now.map((p) => ({ id: p.id, house: countFrom(rasi, p.rasi) }));
  return now.map((p) => {
    const house = countFrom(rasi, p.rasi);
    return { id: p.id, rasi: p.rasi, house, retrograde: p.retrograde, ...vedhaStatus(p.id, house, houses) };
  });
}

/** Moon's stays in the 8th from `rasi` that overlap the window (chandrashtamam), with exact times. */
export function chandrashtamamWindows(eph: Ephemeris, rasi: number, w: Window, s: Opts): Window[] {
  const target = (rasi + 7) % 12;
  const changes = signChanges(eph, 'Moon', w.startJdUt - 3, w.endJdUt + 3, s);
  const out: Window[] = [];
  changes.forEach((c, i) => {
    if (c.to !== target) return;
    const end = changes[i + 1]?.jdUt ?? c.jdUt + 2.5;
    if (end > w.startJdUt && c.jdUt < w.endJdUt) out.push({ startJdUt: c.jdUt, endJdUt: end });
  });
  return out;
}

export interface DailyPalan {
  rasi: number;
  jdUt: number;
  planets: PlanetAt[];
  /** Chandrashtamam for this rasi around the moment, if the Moon is in its 8th. */
  chandrashtamam: Window | null;
  score: number;
  verdict: PalanVerdict;
}

export function dailyPalan(eph: Ephemeris, rasi: number, jdUt: number, s: Opts): DailyPalan {
  const planets = planetsAt(eph, rasi, jdUt, s);
  const moon = planets.find((p) => p.id === 'Moon')!;
  const chandrashtamam =
    moon.house === 8
      ? (chandrashtamamWindows(eph, rasi, { startJdUt: jdUt, endJdUt: jdUt + 1e-6 }, s)[0] ?? null)
      : null;
  const score = weighted(
    planets.map((p) => ({ id: p.id, value: VALUE[p.status] })),
    'daily',
  );
  return { rasi, jdUt, planets, chandrashtamam, score, verdict: verdictOf(score, 'daily') };
}

function weighted(items: { id: GrahaId; value: number; share?: number }[], kind: PalanKind): number {
  let sum = 0;
  let total = 0;
  for (const it of items) {
    const w = WEIGHTS[kind][it.id] ?? 0;
    sum += w * it.value * (it.share ?? 1);
    total += w * (it.share ?? 1);
  }
  return total ? sum / total : 0;
}

/** Each planet's stays in signs within the window, judged at the middle of the stay (clipped to it). */
export function staysIn(eph: Ephemeris, ids: GrahaId[], rasi: number, w: Window, s: Opts): Stay[] {
  const out: Stay[] = [];
  for (const id of ids) {
    const changes = signChanges(eph, id, w.startJdUt, w.endJdUt, s);
    let start = w.startJdUt;
    for (let i = 0; i <= changes.length; i++) {
      const end = i < changes.length ? changes[i].jdUt : w.endJdUt;
      if (end > start) {
        const mid = (start + end) / 2;
        const at = planetsAt(eph, rasi, mid, s).find((p) => p.id === id)!;
        out.push({
          ...at,
          startJdUt: start,
          endJdUt: end,
          fromBefore: i === 0,
          toAfter: i === changes.length,
        });
      }
      start = end;
    }
  }
  return out;
}

export interface PeriodPalan {
  kind: 'monthly' | 'yearly';
  rasi: number;
  window: Window;
  stays: Stay[];
  chandrashtamam: Window[];
  score: number;
  verdict: PalanVerdict;
}

const PERIOD_PLANETS: Record<'monthly' | 'yearly', GrahaId[]> = {
  monthly: ['Sun', 'Mars', 'Mercury', 'Venus', 'Jupiter', 'Saturn', 'Rahu', 'Ketu'],
  yearly: ['Jupiter', 'Saturn', 'Rahu', 'Ketu'],
};

export function periodPalan(
  eph: Ephemeris,
  kind: 'monthly' | 'yearly',
  rasi: number,
  w: Window,
  s: Opts,
): PeriodPalan {
  const stays = staysIn(eph, PERIOD_PLANETS[kind], rasi, w, s);
  const len = w.endJdUt - w.startJdUt;
  const score = weighted(
    stays.map((st) => ({ id: st.id, value: VALUE[st.status], share: (st.endJdUt - st.startJdUt) / len })),
    kind,
  );
  const chandrashtamam = kind === 'monthly' ? chandrashtamamWindows(eph, rasi, w, s) : [];
  return { kind, rasi, window: w, stays, chandrashtamam, score, verdict: verdictOf(score, kind) };
}

/** The Saturn phase (Ezharai with its part, Ashtama, Arthashtama, Kandaka) for Saturn in house h. */
export function saturnPhaseOf(house: number): { kind: SaturnKind; phase?: SaturnPhase } | null {
  return SATURN[String(house)] ?? null;
}
