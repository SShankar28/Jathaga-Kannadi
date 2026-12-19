/**
 * marriageTiming.ts – Parashari marriage-age windows (build spec §7.5), settings in
 * tables/marriageTiming.json (pending review).
 *
 * 1. Promise: delay factors – Kalathra and Punarphoo doshams, Saturn in or aspecting the 7th,
 *    Venus debilitated or combust. Listed for context; they do not remove windows.
 * 2. Connections: why each planet is tied to marriage – it owns or occupies house 2, 7 or 11, it is
 *    the 7th lord, a karaka, the navamsa lagna lord or the Darakaraka.
 * 3. Every Vimshottari dasa–bhukti overlapping the age range whose lords are connected (both, by
 *    default) is a candidate, scored by the number of connections.
 * 4. Transits inside it: Jupiter in or aspecting the 7th house, the 7th lord or Venus adds a point;
 *    Jupiter AND Saturn both on the 7th house or 7th lord at once (double transit) adds two.
 * 5. The best few candidates are shown as age ranges, in time order, with every reason.
 * Wording elsewhere stays neutral: these are periods, never a statement about marital status.
 */
import type { Ephemeris } from '../../engine/ephemeris';
import { countFrom, rasiOf } from '../../engine/math';
import { navamsaRasi } from '../../engine/divisional';
import { rasiLord } from '../../engine/nakshatra';
import { aspectOffsets } from '../../engine/planets';
import type { Chart, DasaPeriod, GrahaId } from '../../engine/types';
import { ChartView } from '../chartView';
import type { DoshamResult } from '../doshams/detect';
import { darakarakaOf, type EvalPlanet } from '../engine/evaluator';
import cfg from './tables/marriageTiming.json';

/** house = occupies 2/7/11; owns = lord of 2 or 11; lord7 = lord of the 7th. */
export type ConnectionKind = 'house' | 'owns' | 'lord7' | 'karaka' | 'navLagnaLord' | 'darakaraka';
export interface Connection {
  kind: ConnectionKind;
  house?: number;
}

export type DelayFactor = 'kalathra' | 'punarphoo' | 'saturn7' | 'venusWeak';

export interface MarriageWindow {
  dasa: GrahaId;
  bhukti: GrahaId;
  startJdUt: number;
  endJdUt: number;
  startAge: number;
  endAge: number;
  score: number;
  dasaWhy: Connection[];
  bhuktiWhy: Connection[];
  /** First and last date in the window with Jupiter on the 7th house, 7th lord or Venus. */
  jupiter: [number, number] | null;
  /** First and last date in the window with the Jupiter + Saturn double transit. */
  double: [number, number] | null;
}

export interface MarriageTiming {
  delays: DelayFactor[];
  connections: Partial<Record<GrahaId, Connection[]>>;
  windows: MarriageWindow[];
  candidates: number;
}

const GRAHAS: GrahaId[] = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu'];

/** Does a planet in rasi `from` occupy or aspect rasi `target`? */
function touches(id: 'Jupiter' | 'Saturn', from: number, target: number, chart: Chart): boolean {
  const n = countFrom(from, target);
  return n === 1 || aspectOffsets(id, chart.settings).includes(n);
}

export function marriageConnections(chart: Chart): Partial<Record<GrahaId, Connection[]>> {
  const v = new ChartView<EvalPlanet>(chart);
  const out: Partial<Record<GrahaId, Connection[]>> = {};
  const add = (id: GrahaId, c: Connection) => (out[id] ??= []).push(c);
  const karakas = cfg.karakas[chart.input.gender] as GrahaId[];
  for (const id of GRAHAS) {
    const house = v.house(id);
    if (cfg.houses.includes(house)) add(id, { kind: 'house', house });
    for (const h of cfg.houses) if (h !== 7 && v.lordOf(h) === id) add(id, { kind: 'owns', house: h });
    if (v.lordOf(7) === id) add(id, { kind: 'lord7' });
    if (karakas.includes(id)) add(id, { kind: 'karaka' });
    if (rasiLord(navamsaRasi(chart.lagna.longitude)) === id) add(id, { kind: 'navLagnaLord' });
    if (darakarakaOf(v).id === id) add(id, { kind: 'darakaraka' });
  }
  return out;
}

export function marriageDelays(chart: Chart, doshams: DoshamResult[]): DelayFactor[] {
  const v = new ChartView<EvalPlanet>(chart);
  const seventh = (v.lagnaRasi + 6) % 12;
  const status = (id: string) => doshams.find((d) => d.id === id)?.status;
  const venus = v.p('Venus');
  const out: DelayFactor[] = [];
  if (status('kalathra') === 'present' || status('kalathra') === 'partial') out.push('kalathra');
  if (status('punarphoo') === 'present' || status('punarphoo') === 'partial') out.push('punarphoo');
  if (v.p('Saturn').rasi === seventh || v.aspects('Saturn', seventh)) out.push('saturn7');
  if (venus.dignity === 'debilitated' || venus.combust) out.push('venusWeak');
  return out;
}

export function computeMarriageTiming(chart: Chart, eph: Ephemeris, doshams: DoshamResult[]): MarriageTiming {
  const connections = marriageConnections(chart);
  const yearDays = chart.settings.dasaYearDays;
  const birth = chart.time.jdUt;
  const age = (jd: number) => (jd - birth) / yearDays;
  const [minAge, maxAge] = cfg.ageRange;
  const v = new ChartView<EvalPlanet>(chart);
  const seventh = (v.lagnaRasi + 6) % 12;
  const lord7Rasi = v.p(v.lordOf(7)).rasi;
  const venusRasi = v.p('Venus').rasi;
  const { ayanamsa, nodeType } = chart.settings;

  const scored: MarriageWindow[] = [];
  const bhuktis: { dasa: DasaPeriod; b: DasaPeriod }[] = chart.vimshottari.mahadasas.flatMap((d) =>
    (d.children ?? []).map((b) => ({ dasa: d, b })),
  );
  for (const { dasa, b } of bhuktis) {
    const start = Math.max(b.startJdUt, birth + minAge * yearDays);
    const end = Math.min(b.endJdUt, birth + maxAge * yearDays);
    if (end <= start) continue;
    const dasaWhy = connections[dasa.lord] ?? [];
    const bhuktiWhy = connections[b.lord] ?? [];
    const ok = cfg.requireBoth ? dasaWhy.length && bhuktiWhy.length : dasaWhy.length || bhuktiWhy.length;
    if (!ok) continue;

    let jupiter: [number, number] | null = null;
    let double: [number, number] | null = null;
    for (let jd = start; jd < end; jd += cfg.transitStepDays) {
      const ju = rasiOf(eph.body(jd, 'Jupiter', ayanamsa, nodeType).siderealLongitude);
      const sa = rasiOf(eph.body(jd, 'Saturn', ayanamsa, nodeType).siderealLongitude);
      const juOn7 = touches('Jupiter', ju, seventh, chart) || touches('Jupiter', ju, lord7Rasi, chart);
      if (juOn7 || touches('Jupiter', ju, venusRasi, chart)) jupiter = [jupiter?.[0] ?? jd, jd];
      const saOn7 = touches('Saturn', sa, seventh, chart) || touches('Saturn', sa, lord7Rasi, chart);
      if (juOn7 && saOn7) double = [double?.[0] ?? jd, jd];
    }
    scored.push({
      dasa: dasa.lord,
      bhukti: b.lord,
      startJdUt: start,
      endJdUt: end,
      startAge: age(start),
      endAge: age(end),
      score:
        dasaWhy.length +
        bhuktiWhy.length +
        (jupiter ? cfg.jupiterTransitPoints : 0) +
        (double ? cfg.doubleTransitPoints : 0),
      dasaWhy,
      bhuktiWhy,
      jupiter,
      double,
    });
  }
  const windows = [...scored]
    .sort((a, b) => b.score - a.score || a.startJdUt - b.startJdUt)
    .slice(0, cfg.maxWindows)
    .sort((a, b) => a.startJdUt - b.startJdUt);
  return { delays: marriageDelays(chart, doshams), connections, windows, candidates: scored.length };
}
