/**
 * sheetRows.ts – the rows of the astrologer review sheet (build spec Phase 3: "a validation
 * helper that exports a chart's predictions as a printable sheet the owner can give to astrologers").
 *
 * One numbered row per checkable result – every dosham, the yogams, each prediction, the age gap, the
 * Parashari and KP marriage readings – with the app's answer as i18n messages and the rule id or data
 * file a reviewer's correction should go to. Pure: no text, no dates formatting beyond the formatter
 * passed in, so the same rows print in every language and can be tested.
 */
import type { Ephemeris } from '../engine/ephemeris';
import { computeKpChart, PlacidusUnavailableError } from '../engine/kp/kpChart';
import { computeSignificators } from '../engine/kp/significators';
import type { Chart } from '../engine/types';
import type { Finding } from '../rules/chartView';
import { computeDoshams, type DoshamId } from '../rules/doshams/detect';
import type { RuleMatch } from '../rules/engine/evaluator';
import { kpMarriage } from '../rules/kp/marriage';
import { computeMarriageTiming } from '../rules/predictions/marriageTiming';
import { computePredictions, LOOK_DIMENSIONS } from '../rules/predictions/predict';
import { computeYogams } from '../rules/yogams/detect';

export type SheetSection = 'doshams' | 'yogams' | 'personality' | 'spouse' | 'ageGap' | 'timing' | 'kp';
export const SHEET_SECTIONS: SheetSection[] = [
  'doshams',
  'yogams',
  'personality',
  'spouse',
  'ageGap',
  'timing',
  'kp',
];

export interface SheetRow {
  n: number;
  section: SheetSection;
  label: Finding;
  result: Finding[];
  /** Where a correction belongs: a rule id or a data file under src/rules. */
  ref: string;
}

const DOSHAM_FILE: Record<DoshamId, string> = {
  sevvai: 'sevvai',
  rahuKetu: 'rahuKetu',
  kalaSarpa: 'kalaSarpa',
  nakshatra: 'nakshatraDosham',
  gandanta: 'gandanta',
  pitru: 'pitru',
  grahana: 'grahana',
  guruChandala: 'guruChandala',
  brahmahathi: 'brahmahathi',
  sani: 'sani',
  kalathra: 'kalathra',
  punarphoo: 'punarphoo',
};

const msg = (key: string, extra: Omit<Finding, 'key'> = {}): Finding => ({ key, ...extra });
const ids = (ms: RuleMatch[]) => [...new Set(ms.map((m) => m.rule.id.split('.')[0]))].join(', ');

export function buildValidationSheet(chart: Chart, eph: Ephemeris, date: (jd: number) => string): SheetRow[] {
  const rows: Omit<SheetRow, 'n'>[] = [];
  const add = (section: SheetSection, label: Finding, result: Finding[], ref: string) =>
    rows.push({ section, label, result, ref });

  // Doshams – every one, found or not, so "not present" can be checked too.
  const doshams = computeDoshams(chart);
  for (const d of doshams)
    add(
      'doshams',
      msg(`dosham.${d.id}`),
      [msg(`dosham.status.${d.status}`), ...d.findings],
      `doshams/${DOSHAM_FILE[d.id]}.json`,
    );

  // Yogams – one row per yogam found (or cancelled); the absent ones together in one row.
  const yogams = computeYogams(chart);
  for (const y of yogams.filter((x) => x.status !== 'absent'))
    add(
      'yogams',
      msg(`yogam.${y.id}`),
      [
        msg(`yogam.status.${y.status}`),
        ...y.instances.flatMap((i) => [
          msg('sheet.instance', {
            terms: { name: i.nameKey ?? `yogam.${y.id}`, strength: `yogam.strength.${i.strength}` },
            raw: { planets: i.planets.join(', ') },
          }),
          ...i.findings,
        ]),
        ...y.findings,
      ],
      `yogams/${y.id}.json`,
    );
  const absent = yogams.filter((x) => x.status === 'absent');
  if (absent.length)
    add(
      'yogams',
      msg('sheet.yogamsAbsent'),
      absent.map((y) => msg(`yogam.${y.id}`)),
      'yogams/*.json',
    );

  // Personality – one row per reading.
  const pred = computePredictions(chart);
  for (const d of pred.personality.dimensions)
    for (const v of d.values)
      add(
        'personality',
        msg(`pred.dim.${d.dimension}`),
        [msg(v.matches[0].rule.textKey), ...v.matches.flatMap((m) => m.facts)],
        ids(v.matches),
      );

  // Spouse – appearance dimensions, features, character.
  const s = pred.spouse;
  for (const dim of LOOK_DIMENSIONS) {
    const d = s.look.dimensions.find((x) => x.dimension === dim);
    if (!d?.leading) continue;
    add(
      'spouse',
      msg(`pred.dim.${dim}`),
      [
        msg('sheet.graded', {
          terms: { value: `pred.look.${dim}.${d.leading.value}`, grade: `rule.grade.${d.grade}` },
        }),
      ],
      `spouse.json + tables/planetTraits.json (${ids(d.leading.matches)})`,
    );
  }
  const features = (s.look.dimensions.find((x) => x.dimension === 'features')?.values ?? [])
    .filter((v) => v.net >= 2)
    .slice(0, 3);
  if (features.length)
    add(
      'spouse',
      msg('pred.dim.features'),
      features.map((v) => msg(`pred.trait.${v.value}`)),
      'tables/planetTraits.json',
    );
  for (const c of s.character)
    add(
      'spouse',
      msg('sheet.character', { terms: { planet: `planet.${c.planet}` } }),
      c.traits.map((x) => msg(`pred.trait.${x}`)),
      `tables/planetTraits.json (${ids(c.influence.matches)})`,
    );

  // Age gap.
  const age = s.ageGap;
  add(
    'ageGap',
    msg('pred.age.title'),
    [
      msg(`pred.age.range.${age.value ?? 'unclear'}`, { nums: { from: age.range[0], to: age.range[1] } }),
      ...(age.result?.values.flatMap((v) => v.matches.map((m) => msg(m.rule.textKey))) ?? []),
    ],
    `ageGap.json + tables/ageGapBands.json (${age.result ? ids(age.result.values.flatMap((v) => v.matches)) : '—'})`,
  );

  // Parashari marriage timing.
  const timing = computeMarriageTiming(chart, eph, doshams);
  add(
    'timing',
    msg('pred.timing.delays'),
    timing.delays.length ? timing.delays.map((d) => msg(`pred.delay.${d}`)) : [msg('pred.timing.noDelays')],
    'tables/marriageTiming.json',
  );
  for (const w of timing.windows)
    add(
      'timing',
      msg('pred.timing.window', {
        nums: { from: Math.floor(w.startAge), to: Math.ceil(w.endAge) },
        terms: { dasa: `planet.${w.dasa}`, bhukti: `planet.${w.bhukti}` },
      }),
      [
        msg('pred.timing.dates', { raw: { start: date(w.startJdUt), end: date(w.endJdUt) } }),
        ...(w.double
          ? [msg('pred.timing.double', { raw: { start: date(w.double[0]), end: date(w.double[1]) } })]
          : []),
      ],
      'tables/marriageTiming.json',
    );
  if (!timing.windows.length)
    add('timing', msg('pred.timing.title'), [msg('pred.timing.none')], 'tables/marriageTiming.json');

  // KP marriage.
  try {
    const kp = computeKpChart(chart, eph);
    const m = kpMarriage(kp, computeSignificators(kp), chart.time.jdUt, chart.settings.dasaYearDays);
    add(
      'kp',
      msg('kp.marriage.title'),
      [
        msg('kp.marriage.subLord', {
          terms: { planet: `planet.${m.subLord}`, star: `planet.${m.subLordStar}` },
          raw: { houses: m.signified.join(', ') },
        }),
        msg(`kp.marriage.verdict.${m.verdict}`),
      ],
      'kp/marriage.json',
    );
    const first = m.windows[0];
    add(
      'kp',
      msg('kp.marriage.timing'),
      first
        ? [
            msg('sheet.kpFirst', {
              terms: { dasa: `planet.${first.dasa}`, bhukti: `planet.${first.bhukti}` },
              raw: { start: date(first.startJdUt), end: date(first.endJdUt) },
              nums: { n: m.windows.length },
            }),
          ]
        : [msg('kp.marriage.noWindows')],
      'kp/marriage.json',
    );
  } catch (e) {
    if (!(e instanceof PlacidusUnavailableError)) throw e;
    add('kp', msg('kp.marriage.title'), [msg('kp.error.placidus')], 'kp/marriage.json');
  }

  return rows.map((r, i) => ({ ...r, n: i + 1 }));
}
