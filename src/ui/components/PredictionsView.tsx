/**
 * PredictionsView.tsx – the Predictions tab, written as connected paragraphs in a mentor's voice
 * (owner's methodology document, "How each explanation is written"): the answer first, what it looks
 * like in real life, when it is active, the balance, and what to do. Rule scores, sources and lists of
 * planet factors are not shown to the reader (owner's request, Dec 2026); they stay in the rule
 * engine and in the astrologer review sheet.
 *
 * Sections: life story by dasa chapter (right now, each chapter, the next stage, good periods),
 * personality (outer nature, inner nature, where your energy goes), nature and temperament,
 * appearance, life areas, spouse, and marriage-age windows. Wording never assumes marital status.
 */
import { useMemo } from 'react';
import type { Ephemeris } from '../../engine/ephemeris';
import type { Chart } from '../../engine/types';
import { computeDoshams } from '../../rules/doshams/detect';
import type { DimensionResult, ValueTotal } from '../../rules/engine/evaluator';
import { AREAS, computeLife, type AreaReading, type FieldReading } from '../../rules/predictions/life';
import { computeTimeline, periodsForArea, type TimelinePeriod } from '../../rules/predictions/lifeTimeline';
import { computeMarriageTiming } from '../../rules/predictions/marriageTiming';
import { ageBand, phaseName, uniqueFirst } from '../../rules/predictions/narrative';
import { computePredictions } from '../../rules/predictions/predict';
import { computeTemperament, type Tally } from '../../rules/predictions/temperament';
import { formatJdDate } from '../format';
import { useI18n } from '../i18nContext';

const LOOK_ORDER = ['complexion', 'build', 'height'];

export function PredictionsView({
  chart,
  eph,
  nowJd,
}: {
  chart: Chart;
  eph: Ephemeris;
  /** Today, to tell past periods from coming ones. */
  nowJd: number;
  /** Print layout; the paragraphs read the same on screen and on paper. */
  print?: boolean;
}) {
  const { t } = useI18n();
  const pred = useMemo(() => computePredictions(chart), [chart]);
  const life = useMemo(() => computeLife(chart), [chart]);
  const temper = useMemo(() => computeTemperament(chart), [chart]);
  const story = useMemo(() => computeTimeline(chart, nowJd), [chart, nowJd]);
  const timing = useMemo(() => computeMarriageTiming(chart, eph, computeDoshams(chart)), [chart, eph]);
  const date = (jd: number) => formatJdDate(jd, chart.time);
  const year = (jd: number) => date(jd).slice(-4);
  const planet = (id: string) => t(`planet.${id}`);
  const ageOf = (x: number) => Math.max(0, Math.floor(x));
  const themes = (hs: number[]) =>
    hs
      .slice(0, 3)
      .map((h) => t(`life.house.${h}`))
      .join('; ');
  const quality = (p: TimelinePeriod) => t(`life.quality.${p.quality}`);
  /** "What this looks like in real life", from the main house of a period, at the right age. */
  const example = (p: TimelinePeriod) =>
    p.houses.length ? t(`life.example.${ageBand(p.startAge, p.endAge)}.${p.houses[0]}`) : '';
  const advice = (p: TimelinePeriod) =>
    p.houses
      .slice(0, 2)
      .map((h) => t(`life.advice.${h}`))
      .join(' ');

  // ---------- Life story ----------
  const cur = story.current;
  const next = story.next;
  const chapter = (m: TimelinePeriod) => (
    <div key={m.startJdUt} className={`life-chapter life-${m.status} life-q-${m.quality}`}>
      <h4>
        {t('life.phase.head', {
          name: t(`life.phase.${phaseName(m.startAge, m.endAge)}`),
          from: year(m.startJdUt),
          to: year(m.endJdUt),
          a: ageOf(m.startAge),
          b: ageOf(m.endAge),
        })}
      </h4>
      <p className="pred-detail">
        {t(`life.phase.${m.status}`, {
          planet: planet(m.lord),
          quality: quality(m),
          themes: themes(m.houses),
        })}{' '}
        {t(`life.qualityLine.${m.quality}`)} {example(m)}{' '}
        {m.status === 'past' ? t('life.phase.check') : t('life.phase.use', { advice: advice(m) })}
      </p>
    </div>
  );

  // ---------- Personality ----------
  const dim = (d: string) => pred.personality.dimensions.find((x) => x.dimension === d);
  const details = (d: DimensionResult | undefined, key: (v: ValueTotal) => string | null) =>
    (d?.values ?? []).map(key).filter((k): k is string => k !== null);
  const outer = [
    ...details(dim('lagna'), (v) => `pred.lagnaDetail.${v.value.replace(/^\D+/, '')}`),
    // A planet sitting on the lagna (not only aspecting it) gets its own paragraph.
    ...details(dim('planets'), (v) =>
      v.matches.some((m) => m.rule.id.startsWith('PERS-IN1-')) ? `pred.planetInLagnaDetail.${v.value}` : null,
    ),
  ];
  const inner = [
    ...details(dim('mind'), (v) => `pred.moonDetail.${v.value.replace(/^\D+/, '')}`),
    ...details(dim('star'), (v) => `pred.starDetail.${v.value.replace(/^\D+/, '')}`),
  ];
  const direction = details(dim('lagnaLord'), (v) => `pred.lagnaLordDetail.${v.value}`);
  const persBlock = (title: string, keys: string[]) =>
    keys.length > 0 && (
      <div className="pred-block">
        <h4>{t(title)}</h4>
        {keys.map((k) => (
          <p key={k} className="pred-detail">
            {t(k)}
          </p>
        ))}
      </div>
    );

  const tallyBlock = (tl: Tally) => (
    <div className="pred-block temper" key={tl.kind}>
      <h4>{t(`temp.${tl.kind}.title`)}</h4>
      <p>
        <strong>{t('temp.lead', { lead: tl.lead.map((v) => t(`temp.value.${v}`)).join(' + ') })}</strong>
      </p>
      {tl.lead.map((v) => (
        <p key={v} className="pred-detail">
          {t(`temp.detail.${v}`)}
        </p>
      ))}
      {tl.kind === 'dosha' && <p className="muted">{t('temp.dosha.note')}</p>}
    </div>
  );

  // ---------- Appearance (self and spouse) ----------
  /** The clear look values (a mixed result is left out rather than shown as "mixed"). */
  const lookList = (dims: DimensionResult[]) =>
    LOOK_ORDER.map((d) => dims.find((x) => x.dimension === d))
      .filter((d): d is DimensionResult => !!d?.leading && d.grade !== 'mixed')
      .map((d) => t(`pred.look.${d.dimension}.${d.leading!.value}`));
  const featureList = (dims: DimensionResult[]) =>
    (dims.find((d) => d.dimension === 'features')?.values ?? [])
      .filter((v) => v.net >= 2)
      .slice(0, 3)
      .map((v) => t(`pred.trait.${v.value}`));
  const selfLooks = lookList(pred.self.look.dimensions);
  const selfFeatures = featureList(pred.self.look.dimensions);

  // ---------- Life areas ----------
  const fieldSentence = (f: FieldReading, kind: 'study' | 'career') => {
    const fields = uniqueFirst(
      f.planets.flatMap((p) => p.fields),
      6,
    );
    return fields.length ? (
      <p>{t(`life.fields.sentence.${kind}`, { list: fields.map((x) => t(`pred.field.${x}`)).join(', ') })}</p>
    ) : null;
  };
  const areaCard = (a: AreaReading) => {
    const cfg = AREAS[a.id];
    const good = a.verdict === 'strongGood' || a.verdict === 'good' || a.verdict === 'slightGood';
    const hard =
      a.verdict === 'slightChallenging' || a.verdict === 'challenging' || a.verdict === 'strongChallenging';
    const periods = periodsForArea(story, cfg.houses, cfg.karakas, cfg.ages).filter(
      (p) => p.status !== 'past',
    );
    const when = periods.map((p) =>
      t(p.status === 'current' ? 'life.area.whenNow' : 'life.area.whenItem', {
        planet: planet(p.lord),
        from: ageOf(p.startAge),
        to: ageOf(p.endAge),
      }),
    );
    return (
      <div key={a.id} className={`life-area life-${a.verdict}`}>
        <h4>{t(`pred.area.${a.id}.name`)}</h4>
        <p className="pred-detail">
          <strong>{t(`pred.life.grade.${a.verdict}`)}</strong>{' '}
          {(good || !hard) && t(`pred.area.${a.id}.good`)} {(hard || !good) && t(`pred.area.${a.id}.hard`)}{' '}
          {when.length > 0 && t('life.area.when', { list: when.join(', ') })}
        </p>
        {a.id === 'education' && fieldSentence(life.studyFields, 'study')}
        {a.id === 'career' && fieldSentence(life.careerFields, 'career')}
        {(a.id === 'youngerSiblings' || a.id === 'elderSiblings') && (
          <p className="muted">{t('pred.siblings.note')}</p>
        )}
        {(a.id === 'children' || a.id === 'health' || a.id === 'foreign') && (
          <p className="muted">{t(`pred.${a.id}.note`)}</p>
        )}
      </div>
    );
  };

  // ---------- Spouse ----------
  const s = pred.spouse;
  const spouseLooks = lookList(s.look.dimensions);
  const spouseFeatures = featureList(s.look.dimensions);
  const spouseTraits = uniqueFirst(
    s.character.flatMap((c) => c.traits),
    6,
  ).map((x) => t(`pred.trait.${x}`));
  const age = s.ageGap;

  return (
    <div className="predictions">
      <p className="note">{t('pred.intro')}</p>

      <section aria-labelledby="pred-story">
        <h3 id="pred-story">{t('life.story.title')}</h3>
        {cur && (
          <div className="life-now">
            <h4>{t('life.now.title')}</h4>
            <p className="pred-detail">
              {cur.bhukti ? (
                <>
                  <strong>
                    {t('life.now.para', {
                      dasa: planet(cur.dasa.lord),
                      bhukti: planet(cur.bhukti.lord),
                      end: date(cur.bhukti.endJdUt),
                    })}
                  </strong>{' '}
                  {t('life.now.themes', { quality: quality(cur.bhukti), themes: themes(cur.bhukti.houses) })}{' '}
                  {example(cur.bhukti)} {advice(cur.bhukti)}
                </>
              ) : (
                <>
                  {t('life.phase.current', {
                    planet: planet(cur.dasa.lord),
                    quality: quality(cur.dasa),
                    themes: themes(cur.dasa.houses),
                  })}
                </>
              )}
            </p>
            {story.currentBhuktis.length > 0 && (
              <div className="table-scroll">
                <table className="data">
                  <caption>{t('life.now.bhuktis')}</caption>
                  <thead>
                    <tr>
                      <th>{t('life.col.period')}</th>
                      <th>{t('life.col.from')}</th>
                      <th>{t('life.col.to')}</th>
                      <th>{t('life.col.nature')}</th>
                      <th>{t('life.col.themes')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {story.currentBhuktis.map((b) => (
                      <tr key={b.startJdUt} className={`life-${b.status}`}>
                        <td>{planet(b.lord)}</td>
                        <td>{date(b.startJdUt)}</td>
                        <td>{date(b.endJdUt)}</td>
                        <td>{quality(b)}</td>
                        <td>{themes(b.houses)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        <p className="note">{t('life.story.intro')}</p>
        {story.mahadasas.map(chapter)}

        {next && (
          <div className="life-next">
            <h4>{t('life.next.title')}</h4>
            <p className="pred-detail">
              {t('life.next.para', {
                age: ageOf(next.startAge),
                date: date(next.startJdUt),
                planet: planet(next.lord),
                quality: quality(next),
              })}{' '}
              {example(next)} {advice(next)}
            </p>
          </div>
        )}

        <h4>{t('life.good.title')}</h4>
        {story.goodPeriods.length === 0 ? (
          <p>{t('life.good.none')}</p>
        ) : (
          <ul className="life-goodlist">
            {story.goodPeriods.map((g) => (
              <li key={g.startJdUt}>
                {t('life.good.item', {
                  dasa: planet(g.dasa!),
                  bhukti: planet(g.lord),
                  start: date(g.startJdUt),
                  end: date(g.endJdUt),
                  from: ageOf(g.startAge),
                  to: ageOf(g.endAge),
                  themes: themes(g.houses),
                })}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="pred-personality">
        <h3 id="pred-personality">{t('pred.personality.title')}</h3>
        {persBlock('pred.pers.outer', outer)}
        {persBlock('pred.pers.inner', inner)}
        {persBlock('pred.pers.direction', direction)}
      </section>

      <section aria-labelledby="pred-temper">
        <h3 id="pred-temper">{t('temp.title')}</h3>
        <p className="note">{t('temp.intro')}</p>
        {tallyBlock(temper.element)}
        {tallyBlock(temper.dosha)}
        {tallyBlock(temper.guna)}
        {tallyBlock(temper.mode)}
      </section>

      <section aria-labelledby="pred-self">
        <h3 id="pred-self">{t('pred.self.title')}</h3>
        <p className="pred-detail">
          <strong>
            {selfLooks.length
              ? t('pred.self.lookList', { list: selfLooks.join('; ') })
              : t('pred.self.lookUnclear')}
          </strong>{' '}
          {selfFeatures.length > 0 && t('pred.self.featureList', { list: selfFeatures.join('; ') })}{' '}
          {t('pred.self.caveat')}
        </p>
      </section>

      <section aria-labelledby="pred-areas">
        <h3 id="pred-areas">{t('life.areas.title')}</h3>
        {life.areas.map(areaCard)}
      </section>

      <section aria-labelledby="pred-spouse">
        <h3 id="pred-spouse">{t('pred.spouse.title')}</h3>
        <p className="note">{t('pred.spouse.note')}</p>
        <p className="pred-detail">
          {spouseLooks.length > 0 && t('pred.spouse.look', { list: spouseLooks.join('; ') })}{' '}
          {spouseFeatures.length > 0 && t('pred.spouse.featureList', { list: spouseFeatures.join('; ') })}
        </p>
        <p className="pred-detail">
          {spouseTraits.length
            ? t('pred.spouse.traits', { list: spouseTraits.join(', ') })
            : t('pred.spouse.noCharacter')}
        </p>
        <p className="pred-detail">
          <strong>{t('pred.age.title')}:</strong>{' '}
          {t(`pred.age.range.${age.value ?? 'unclear'}`, { from: age.range[0], to: age.range[1] })}
        </p>
      </section>

      <section aria-labelledby="pred-timing">
        <h3 id="pred-timing">{t('pred.timing.title')}</h3>
        <p className="note">{t('pred.timing.note')}</p>
        <p className="pred-detail">
          {t(timing.delays.length ? 'pred.timing.delayPara' : 'pred.timing.noDelays')}
        </p>
        {timing.windows.length === 0 ? (
          <p>{t('pred.timing.none')}</p>
        ) : (
          timing.windows.map((w) => {
            // Wording follows the number of agreeing testimonies (owner's methodology document):
            // dasa + double transit → "strongly indicated"; + Jupiter only → "points to"; else "may".
            const span = w.double ?? w.jupiter;
            return (
              <div key={w.startJdUt} className="pred-window">
                <h4>
                  {t('pred.timing.windowHead', {
                    from: Math.floor(w.startAge),
                    to: Math.ceil(w.endAge),
                    start: date(w.startJdUt),
                    end: date(w.endJdUt),
                    dasa: planet(w.dasa),
                    bhukti: planet(w.bhukti),
                  })}
                </h4>
                <p className="pred-detail">
                  {w.endJdUt < nowJd
                    ? t('pred.timing.past')
                    : !span
                      ? t('pred.timing.may')
                      : date(span[0]) === date(span[1])
                        ? t(w.double ? 'pred.timing.strongAround' : 'pred.timing.pointsAround', {
                            date: date(span[0]),
                          })
                        : t(w.double ? 'pred.timing.strong' : 'pred.timing.points', {
                            start: date(span[0]),
                            end: date(span[1]),
                          })}
                </p>
              </div>
            );
          })
        )}
      </section>
    </div>
  );
}
