/**
 * golden.test.ts – compares the engine with reference charts from Jagannatha Hora.
 *
 * Each tests/golden/*.json holds a birth and the values copied from JHora (Lahiri, mean node, same
 * coordinates and UTC offset). Fields still set to TODO_FROM_JHORA are skipped; a birth with no
 * values yet is reported as skipped. See docs/GOLDEN_CHARTS.md for how to fill them in.
 *
 * Pass criteria (build spec): longitudes within 1′; identical rasi, nakshatra, pada and navamsa
 * (worked out from the JHora longitude); identical panchangam elements; dasa dates within 1 day.
 */
import { describe, expect, it } from 'vitest';
import { computeChart } from '../../src/engine/chart';
import { navamsaRasi } from '../../src/engine/divisional';
import { angularDistance, rasiOf } from '../../src/engine/math';
import { nakshatraOf } from '../../src/engine/nakshatra';
import { DEFAULT_SETTINGS } from '../../src/engine/settings';
import { localDateTimeOf, resolveBirthTime } from '../../src/engine/time';
import type { BirthInput, Chart } from '../../src/engine/types';
import { getEphemeris } from '../unit/helpers';
import {
  TODO,
  parseClock,
  parseKaranam,
  parseLongitude,
  parseNakshatra,
  parseThithi,
  parseWeekday,
  parseYogam,
} from './jhora';

type Val = string | number | boolean;
interface GoldenFile {
  id: string;
  description: string;
  input: BirthInput;
  expected: {
    ayanamsa: Val;
    lagna: Val;
    planets: Record<string, Val>;
    mercuryRetrograde: Val;
    panchangam: Record<'vaaram' | 'thithi' | 'nakshatram' | 'yogam' | 'karanam' | 'sunrise', Val>;
    dasaStarts: Record<string, Val>;
  };
}

const files = Object.values(import.meta.glob('./*.json', { eager: true, import: 'default' })) as GoldenFile[];
const isTodo = (v: unknown) => v === TODO || v === '' || v === null || v === undefined;
const filled = (f: GoldenFile) =>
  JSON.stringify(f.expected)
    .replace(/"TODO_FROM_JHORA"/g, '')
    .match(/:\s*("[^"]+"|[\d.]+|true|false)/);
const ONE_ARCMIN = 1 / 60;

/** Compare everything filled in; return a list of human-readable mismatches. */
function compare(f: GoldenFile, chart: Chart): string[] {
  const out: string[] = [];
  const e = f.expected;
  const checkLongitude = (label: string, ours: number, theirs: Val) => {
    if (isTodo(theirs)) return;
    const ref = parseLongitude(theirs as string | number);
    const diff = angularDistance(ours, ref);
    if (diff > ONE_ARCMIN)
      out.push(
        `${label}: ours ${ours.toFixed(5)}°, JHora ${ref.toFixed(5)}° (off by ${(diff * 60).toFixed(2)}′)`,
      );
    const a = nakshatraOf(ours),
      b = nakshatraOf(ref);
    if (rasiOf(ours) !== rasiOf(ref)) out.push(`${label}: rasi differs (${rasiOf(ours)} vs ${rasiOf(ref)})`);
    if (a.index !== b.index || a.pada !== b.pada)
      out.push(`${label}: nakshatra-pada differs (${a.index + 1}-${a.pada} vs ${b.index + 1}-${b.pada})`);
    if (navamsaRasi(ours) !== navamsaRasi(ref))
      out.push(`${label}: navamsa differs (${navamsaRasi(ours)} vs ${navamsaRasi(ref)})`);
  };
  if (!isTodo(e.ayanamsa)) {
    const ref = parseLongitude(e.ayanamsa as string);
    if (Math.abs(chart.ayanamsa.value - ref) > ONE_ARCMIN / 60)
      out.push(`ayanamsa: ours ${chart.ayanamsa.value}, JHora ${ref}`);
  }
  checkLongitude('lagna', chart.lagna.longitude, e.lagna);
  for (const [id, v] of Object.entries(e.planets)) {
    const p = chart.planets.find((x) => x.id === id)!;
    checkLongitude(id, p.longitude, v);
  }
  if (!isTodo(e.mercuryRetrograde)) {
    const ours = chart.planets.find((p) => p.id === 'Mercury')!.retrograde;
    if (ours !== (e.mercuryRetrograde === true || e.mercuryRetrograde === 'true'))
      out.push(`Mercury retrograde: ours ${ours}`);
  }
  const P = chart.panchangam,
    pe = e.panchangam;
  const same = (label: string, ours: number, v: Val, parse: (x: string | number) => number) => {
    if (isTodo(v)) return;
    const ref = parse(v as string | number);
    if (ours !== ref) out.push(`${label}: ours #${ours}, JHora "${v}" (#${ref})`);
  };
  same('vaaram', P.vaaram, pe.vaaram, parseWeekday);
  same('thithi', P.thithi.index, pe.thithi, parseThithi);
  same('nakshatram', P.nakshatram.index, pe.nakshatram, parseNakshatra);
  same('yogam', P.yogam.index, pe.yogam, parseYogam);
  same('karanam', P.karanam.index, pe.karanam, parseKaranam);
  if (!isTodo(pe.sunrise) && P.sunriseJdUt !== null) {
    const dt = localDateTimeOf(P.sunriseJdUt, chart.time);
    const ours = dt.hour * 3600 + dt.minute * 60 + dt.second;
    const ref = parseClock(pe.sunrise as string);
    if (Math.abs(ours - ref) > 60) out.push(`sunrise: ours ${dt.toFormat('HH:mm:ss')}, JHora ${pe.sunrise}`);
  }
  for (const [lord, v] of Object.entries(e.dasaStarts)) {
    if (isTodo(v)) continue;
    const m = chart.vimshottari.mahadasas.find((d) => d.lord === lord)!;
    const ours = localDateTimeOf(m.startJdUt, chart.time).startOf('day');
    const [y, mo, d] = String(v).split(/[-/.]/).map(Number);
    const ref = ours.set({ year: y, month: mo, day: d });
    const days = Math.abs(ours.diff(ref, 'days').days);
    if (days > 1) out.push(`${lord} dasa start: ours ${ours.toISODate()}, JHora ${v} (${days} days apart)`);
  }
  return out;
}

describe('golden charts', () => {
  it('there are at least 20 reference births and every one resolves to a single UTC moment', () => {
    expect(files.length).toBeGreaterThanOrEqual(20);
    for (const f of files) expect(resolveBirthTime(f.input).status, f.id).toBe('ok');
  });

  for (const f of files) {
    const run = filled(f) ? it : it.skip;
    run(`${f.id} – ${f.description}`, async () => {
      const eph = await getEphemeris();
      const chart = computeChart(f.input, DEFAULT_SETTINGS, eph);
      expect(compare(f, chart)).toEqual([]);
    });
  }
});
