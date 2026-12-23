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
import { computeGochara, saturnPeriods } from '../rules/gochara/gochara';
import { judgeAllHouses } from '../rules/judge/house';
import { lordshipOf } from '../rules/judge/lordship';
import { planetStrengths } from '../rules/judge/strength';
import { kpMarriage } from '../rules/kp/marriage';
import { computeLife } from '../rules/predictions/life';
import { computeTimeline } from '../rules/predictions/lifeTimeline';
import { computeTemperament } from '../rules/predictions/temperament';
import { computeMarriageTiming } from '../rules/predictions/marriageTiming';
import { computePredictions, LOOK_DIMENSIONS } from '../rules/predictions/predict';
import { computeYogams } from '../rules/yogams/detect';

export type SheetSection =
  | 'story'
  | 'judgement'
  | 'doshams'
  | 'yogams'
  | 'personality'
  | 'nature'
  | 'self'
  | 'life'
  | 'spouse'
  | 'ageGap'
  | 'timing'
  | 'kp'
  | 'gochara';
export const SHEET_SECTIONS: SheetSection[] = [
  'story',
  'judgement',
  'doshams',
  'yogams',
  'personality',
  'nature',
  'self',
  'life',
  'spouse',
  'ageGap',
  'timing',
  'kp',
  'gochara',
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
  mangalya: 'mangalya',
  puthra: 'puthra',
  vish: 'vish',
  kendradhipathya: 'kendradhipathya',
};

const msg = (key: string, extra: Omit<Finding, 'key'> = {}): Finding => ({ key, ...extra });
const ids = (ms: RuleMatch[]) => [...new Set(ms.map((m) => m.rule.id.split('.')[0]))].join(', ');

export function buildValidationSheet(
  chart: Chart,
  eph: Ephemeris,
  date: (jd: number) => string,
  nowJd: number,
): SheetRow[] {
  const rows: Omit<SheetRow, 'n'>[] = [];
  const add = (section: SheetSection, label: Finding, result: Finding[], ref: string) =>
    rows.push({ section, label, result, ref });

  // Life story: every mahadasa (past ones can be checked against what really happened).
  const story = computeTimeline(chart, nowJd);
  for (const m of story.mahadasas)
    add(
      'story',
      msg('sheet.dasa', {
        terms: { planet: `planet.${m.lord}`, status: `life.status.${m.status}` },
        nums: { from: Math.floor(m.startAge), to: Math.floor(m.endAge) },
      }),
      [msg(`life.quality.${m.quality}`), ...m.houses.map((h) => msg(`life.house.${h}`))],
      'predictions/tables/dasaQuality.json',
    );

  // Chart judgement (owner's guidebook, Part 4): lords for the lagnam, houses and planets.
  const lordship = lordshipOf(chart.lagna.rasi);
  for (const [name, list] of [
    ['judge.lordship.benefic', lordship.benefic],
    ['judge.lordship.difficult', lordship.difficult],
  ] as const)
    add(
      'judgement',
      msg(name),
      list.map((x) =>
        msg('judge.lordship.item', {
          terms: { planet: `planet.${x.planet}` },
          raw: { houses: x.houses.join(', ') },
        }),
      ),
      'judge/lordship.json',
    );
  for (const h of judgeAllHouses(chart))
    add(
      'judgement',
      msg('sheet.house', { nums: { house: h.house } }),
      [
        msg(`porutham.verdictWord.${h.verdict}`),
        msg('sheet.sides', {
          terms: {
            bhavam: `judge.mark.${h.sides.bhavam}`,
            lord: `judge.mark.${h.sides.lord}`,
            karaka: `judge.mark.${h.sides.karaka}`,
            navamsa: `judge.mark.${h.sides.navamsa}`,
          },
        }),
      ],
      'judge/house.json',
    );
  for (const p of planetStrengths(chart))
    add(
      'judgement',
      msg(`planet.${p.planet}`),
      [msg(`porutham.verdictWord.${p.verdict}`), ...p.steps.flatMap((s) => s.findings)],
      'judge/strength.json',
    );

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

  // Nature and temperament – the lead of each tally and its levels.
  const temper = computeTemperament(chart);
  for (const tl of [temper.element, temper.dosha, temper.guna, temper.mode])
    add(
      'nature',
      msg(`temp.${tl.kind}.title`),
      tl.ranked.map((r) =>
        msg('temp.balance', { terms: { value: `temp.value.${r.value}`, level: `temp.level.${r.level}` } }),
      ),
      'predictions/tables/temperament.json',
    );

  // The person's own appearance.
  for (const dim of LOOK_DIMENSIONS) {
    const d = pred.self.look.dimensions.find((x) => x.dimension === dim);
    if (!d?.leading) continue;
    add(
      'self',
      msg(`pred.dim.${dim}`),
      [
        msg('sheet.graded', {
          terms: { value: `pred.look.${dim}.${d.leading.value}`, grade: `rule.grade.${d.grade}` },
        }),
      ],
      `predictions/self.json + tables/planetTraits.json (${ids(d.leading.matches)})`,
    );
  }

  // Life areas, with the kinds of study and work.
  const life = computeLife(chart);
  for (const a of life.areas) {
    const promise = a.result.dimensions.find((d) => d.dimension === 'promise');
    const matches = promise?.values.flatMap((v) => v.matches) ?? [];
    add(
      'life',
      msg(`pred.area.${a.id}.name`),
      [msg(`pred.life.grade.${a.verdict}`), ...matches.map((m) => m.facts[0])],
      `predictions/lifeAreas.json (${matches.length ? ids(matches) : '—'})`,
    );
  }
  for (const [label, f] of [
    ['life.fields.study', life.studyFields],
    ['life.fields.career', life.careerFields],
  ] as const)
    add(
      'life',
      msg(label),
      f.planets.length
        ? f.planets.flatMap((p) => [
            msg('sheet.fieldsOf', { terms: { planet: `planet.${p.planet}` } }),
            ...p.fields.map((x) => msg(`pred.field.${x}`)),
          ])
        : [msg('life.fields.none')],
      'predictions/fields.json + tables/fields.json',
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

  // Gochara – Saturn phases up to ten years ahead (past ones can be checked), and the slow planets today.
  const ageAt = (jd: number) => Math.floor((jd - chart.time.jdUt) / 365.25);
  for (const p of saturnPeriods(chart, eph).filter((x) => x.startJdUt < nowJd + 10 * 365.25)) {
    add(
      'gochara',
      msg(`gochara.kind.${p.kind}`),
      [
        msg('sheet.gochara.dates', {
          raw: { start: date(p.startJdUt), end: date(p.endJdUt) },
          nums: { from: ageAt(p.startJdUt), to: ageAt(p.endJdUt) },
        }),
        ...p.parts.map((x) => {
          const when = { start: date(x.startJdUt), end: date(x.endJdUt) };
          return x.phase
            ? msg('gochara.timeline.part', { terms: { phase: `gochara.phase.${x.phase}` }, raw: when })
            : msg('sheet.gochara.stay', { nums: { house: x.house }, raw: when });
        }),
      ],
      'gochara/gochara.json',
    );
  }
  for (const g of computeGochara(chart, eph, nowJd).filter((x) =>
    ['Saturn', 'Jupiter', 'Rahu', 'Ketu'].includes(x.id),
  ))
    add(
      'gochara',
      msg('sheet.gochara.now', { terms: { planet: `planet.${g.id}` }, raw: { date: date(nowJd) } }),
      [
        msg('sheet.gochara.house', { nums: { house: g.fromMoon } }),
        msg(`gochara.status.${g.status}`),
        msg(`gochara.res.${g.id}.${g.fromMoon}`),
      ],
      'gochara/gochara.json',
    );
  return rows.map((r, i) => ({ ...r, n: i + 1 }));
}
