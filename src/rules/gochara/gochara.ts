/**
 * gochara.ts – transit results from the natal Moon (build spec §7.7): each planet's house from the
 * Moon (and lagna), whether it is a favourable house, vedha (obstruction) by other transiting planets,
 * Ashtakavarga support, and the Saturn phases – Ezharai Sani with its three phases, Ashtama,
 * Arthashtama and Kandaka Sani – dated across the whole life. Settings in gochara.json (pending review).
 */
import type { Ephemeris } from '../../engine/ephemeris';
import { countFrom } from '../../engine/math';
import { computeAshtakavarga, type AvPlanet } from '../../engine/strength/ashtakavarga';
import { signChanges, transitPositions, type SignChange, type TransitPosition } from '../../engine/transit';
import type { Chart, GrahaId } from '../../engine/types';
import cfg from './gochara.json';

export type TransitStatus = 'good' | 'goodObstructed' | 'bad' | 'badRelieved';
export type AvSupport = 'strong' | 'average' | 'weak';

export interface PlanetTransit extends TransitPosition {
  fromMoon: number;
  fromLagna: number;
  status: TransitStatus;
  /** The planet causing vedha (obstruction or relief) and the house it is in, if any. */
  vedha: { by: GrahaId; house: number } | null;
  /** Own Ashtakavarga bindus in the sign (Sarvashtakavarga for Rahu/Ketu). */
  bindus: number;
  sav: boolean;
  support: AvSupport;
  /** The next sign change after the date. */
  next: SignChange | null;
}

export type SaturnKind = 'ezharai' | 'ashtama' | 'arthashtama' | 'kandaka';
export type SaturnPhase = 'viraya' | 'janma' | 'paadha';
export interface SaturnPart {
  phase?: SaturnPhase;
  house: number;
  startJdUt: number;
  endJdUt: number;
}
export interface SaturnPeriod {
  kind: SaturnKind;
  startJdUt: number;
  endJdUt: number;
  parts: SaturnPart[];
}

type Settings = Chart['settings'];
/** Good house → its vedhai house, or null where none is given (Rahu and Ketu). */
const GOOD = cfg.good as Record<GrahaId, Record<string, number | null>>;
const SATURN = cfg.saturn as Record<string, { kind: SaturnKind; phase?: SaturnPhase }>;
const YEAR = 365.25;

const moonRasi = (chart: Chart) => chart.planets.find((p) => p.id === 'Moon')!.rasi;

/** Is house h from the Moon a favourable house for this planet (before vedha)? */
export function isGoodHouse(id: GrahaId, h: number): boolean {
  return String(h) in GOOD[id];
}

function noVedha(a: GrahaId, b: GrahaId): boolean {
  return cfg.noVedha.some(([x, y]) => (x === a && y === b) || (x === b && y === a));
}

/**
 * Status of a planet in house `h` from the Moon, given where the other planets are (houses from the
 * Moon). A good house is obstructed by another planet in its vedha house; a bad house that is the vedha
 * house of a good one is relieved by a planet in that good house.
 */
export function vedhaStatus(
  id: GrahaId,
  h: number,
  others: { id: GrahaId; house: number }[],
): { status: TransitStatus; vedha: { by: GrahaId; house: number } | null } {
  const table = GOOD[id];
  const blocker = (house: number) =>
    others.find((o) => o.id !== id && o.house === house && !noVedha(id, o.id));
  if (String(h) in table) {
    const vedhaHouse = table[String(h)];
    const b = vedhaHouse === null ? undefined : blocker(vedhaHouse);
    return b
      ? { status: 'goodObstructed', vedha: { by: b.id, house: b.house } }
      : { status: 'good', vedha: null };
  }
  const goodHouse = Object.keys(table).find((g) => table[g] === h);
  const b = goodHouse ? blocker(Number(goodHouse)) : undefined;
  return b ? { status: 'badRelieved', vedha: { by: b.id, house: b.house } } : { status: 'bad', vedha: null };
}

function ashtakavargaOf(chart: Chart) {
  const r = (id: GrahaId) => chart.planets.find((p) => p.id === id)!.rasi;
  return computeAshtakavarga({
    Sun: r('Sun'),
    Moon: r('Moon'),
    Mars: r('Mars'),
    Mercury: r('Mercury'),
    Jupiter: r('Jupiter'),
    Venus: r('Venus'),
    Saturn: r('Saturn'),
    Lagna: chart.lagna.rasi,
  });
}

/** All nine planets on `jdUt`, judged from the natal Moon. */
export function computeGochara(chart: Chart, eph: Ephemeris, jdUt: number): PlanetTransit[] {
  const s: Settings = chart.settings;
  const moon = moonRasi(chart);
  const av = ashtakavargaOf(chart);
  const now = transitPositions(eph, jdUt, s);
  const houses = now.map((p) => ({ id: p.id, house: countFrom(moon, p.rasi) }));
  // Look far enough ahead for the slowest planet's next sign change (Saturn can stay ~2.7 years).
  const horizon: Record<GrahaId, number> = {
    Sun: 40,
    Moon: 4,
    Mars: 400,
    Mercury: 120,
    Venus: 200,
    Jupiter: 500,
    Saturn: 1100,
    Rahu: 600,
    Ketu: 600,
  };
  return now.map((p) => {
    const fromMoon = countFrom(moon, p.rasi);
    const { status, vedha } = vedhaStatus(p.id, fromMoon, houses);
    const isNode = p.id === 'Rahu' || p.id === 'Ketu';
    const bindus = isNode ? av.sav[p.rasi] : av.bav[p.id as AvPlanet][p.rasi];
    const a = cfg.ashtakavarga;
    const support: AvSupport = isNode
      ? bindus >= a.savStrong
        ? 'strong'
        : bindus <= a.savWeak
          ? 'weak'
          : 'average'
      : bindus >= a.strong
        ? 'strong'
        : bindus <= a.weak
          ? 'weak'
          : 'average';
    const next = signChanges(eph, p.id, jdUt, jdUt + horizon[p.id], s)[0] ?? null;
    return {
      ...p,
      fromMoon,
      fromLagna: countFrom(chart.lagna.rasi, p.rasi),
      status,
      vedha,
      bindus,
      sav: isNode,
      support,
      next,
    };
  });
}

/** Saturn's stays in each sign over the life: [start, end, rasi]. */
function saturnStays(chart: Chart, eph: Ephemeris): { start: number; end: number; rasi: number }[] {
  const birth = chart.time.jdUt;
  const end = birth + cfg.lifeYears * YEAR;
  const changes = signChanges(eph, 'Saturn', birth, end, chart.settings);
  const first = transitPositions(eph, birth, chart.settings).find((p) => p.id === 'Saturn')!.rasi;
  const stays: { start: number; end: number; rasi: number }[] = [];
  let start = birth;
  let rasi = first;
  for (const c of changes) {
    stays.push({ start, end: c.jdUt, rasi });
    start = c.jdUt;
    rasi = c.to;
  }
  stays.push({ start, end, rasi });
  return stays;
}

/** Ezharai, Ashtama, Arthashtama and Kandaka Sani periods across the life, in time order. */
export function saturnPeriods(chart: Chart, eph: Ephemeris): SaturnPeriod[] {
  const moon = moonRasi(chart);
  const gap = cfg.mergeGapYears * YEAR;
  const periods: SaturnPeriod[] = [];
  for (const st of saturnStays(chart, eph)) {
    const house = countFrom(moon, st.rasi);
    const m = SATURN[String(house)];
    if (!m) continue;
    // Join with the latest period of the same kind if close enough (retrograde dips, or the next
    // phase of the same Ezharai Sani).
    const last = [...periods].reverse().find((p) => p.kind === m.kind);
    const part: SaturnPart = { phase: m.phase, house, startJdUt: st.start, endJdUt: st.end };
    if (
      last &&
      st.start - last.endJdUt < gap &&
      (m.kind === 'ezharai' || house === last.parts.at(-1)!.house)
    ) {
      // Each stay stays its own part, so a retrograde step out (even into another phase) shows.
      last.parts.push(part);
      last.endJdUt = st.end;
    } else periods.push({ kind: m.kind, startJdUt: st.start, endJdUt: st.end, parts: [part] });
  }
  return periods.sort((a, b) => a.startJdUt - b.startJdUt);
}

/** Sign changes of the slow planets in the coming years (Ketu mirrors Rahu). */
export function upcomingChanges(
  chart: Chart,
  eph: Ephemeris,
  jdUt: number,
): (SignChange & { fromMoon: number })[] {
  const moon = moonRasi(chart);
  const end = jdUt + cfg.upcomingYears * YEAR;
  return (['Jupiter', 'Saturn', 'Rahu', 'Ketu'] as GrahaId[])
    .flatMap((id) => signChanges(eph, id, jdUt, end, chart.settings))
    .map((c) => ({ ...c, fromMoon: countFrom(moon, c.to) }))
    .sort((a, b) => a.jdUt - b.jdUt);
}
