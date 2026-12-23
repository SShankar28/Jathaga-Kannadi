/**
 * StoryView.tsx – "Your story": the reading as the guidebook's Part 9 gives it. It opens with the main
 * theme of the life, then takes the topics in the book's order, in full sentences that say what the
 * person is like, how it shows, where it can go wrong and what to do. No graham, house, yogam or dasa
 * names; time is told in ages and years; it ends with past periods to confirm. Those names and the
 * reasons stay in the Astrologer view and the review sheet.
 *
 * Under 18 the business timeline, love life, partner, marriage and children topics are left out.
 */
import { useMemo, type ReactNode } from 'react';
import type { Ephemeris } from '../../engine/ephemeris';
import type { Chart } from '../../engine/types';
import { computeDoshams } from '../../rules/doshams/detect';
import type { DimensionResult, ValueTotal } from '../../rules/engine/evaluator';
import * as G from '../../rules/predictions/guidance';
import { AREAS, computeLife, type AreaId, type FieldReading } from '../../rules/predictions/life';
import { computeTimeline, periodsForArea, type TimelinePeriod } from '../../rules/predictions/lifeTimeline';
import { computeMarriageTiming } from '../../rules/predictions/marriageTiming';
import { ageBand, inSentence, phaseName, uniqueFirst } from '../../rules/predictions/narrative';
import { computePredictions } from '../../rules/predictions/predict';
import { mainTheme, mergeSpans, pastChecks } from '../../rules/predictions/story';
import quality from '../../rules/predictions/tables/dasaQuality.json';
import { computeTemperament } from '../../rules/predictions/temperament';
import { formatJdDate } from '../format';
import { useI18n } from '../i18nContext';

const LOOK_ORDER = ['complexion', 'build', 'height'];
const ELEMENTS = ['fire', 'earth', 'air', 'water'];
/** Areas whose timing is worth telling; for health and relatives it would only worry or puzzle. */
const TIMED: AreaId[] = ['education', 'career', 'wealth', 'property', 'children', 'foreign', 'spiritual'];
/** No times are offered for periods that start after this age. */
const LAST_AGE = 70;

export function StoryView({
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
  const d = useMemo(() => {
    const doshams = computeDoshams(chart);
    const timing = computeMarriageTiming(chart, eph, doshams);
    const story = computeTimeline(chart, nowJd);
    return {
      pred: computePredictions(chart),
      life: computeLife(chart),
      temper: computeTemperament(chart),
      story,
      theme: mainTheme(story),
      past: pastChecks(chart, nowJd),
      timing,
      sevvai: doshams.some((x) => x.id === 'sevvai' && x.status === 'present'),
      dislikes: G.dislikes(chart),
      watch: G.watchOuts(chart),
      health: G.healthZones(chart),
      job: G.jobPath(chart, nowJd),
      biz: G.business(chart, eph, nowJd),
      own: G.partnerOrOwner(chart),
      wealth: G.wealth(chart, eph, nowJd),
      meet: G.howYouMayMeet(chart),
      love: G.love(chart, timing.windows),
      child: G.children(chart),
    };
  }, [chart, eph, nowJd]);
  const { pred, life, story } = d;

  const year = (jd: number) => formatJdDate(jd, chart.time).slice(-4);
  const age = (jd: number) => Math.max(0, Math.floor((jd - chart.time.jdUt) / chart.settings.dasaYearDays));
  const adult = age(nowJd) >= quality.story.adultAge;
  const span = (p: { startJdUt: number; endJdUt: number }) => {
    const [from, to] = [year(p.startJdUt), year(p.endJdUt)];
    const [a, b] = [age(p.startJdUt), age(p.endJdUt)];
    return from === to ? t('story.year', { from, a }) : t('story.years', { from, to, a, b });
  };
  /** Year ranges, oldest first, overlapping ones joined. */
  const spans = (ps: { startJdUt: number; endJdUt: number }[], max = 4) =>
    mergeSpans(ps).slice(0, max).map(span).join('; ');
  const themes = (houses: number[]) =>
    houses
      .slice(0, 3)
      .map((h) => t(`life.house.${h}`))
      .join('; ');
  const example = (p: TimelinePeriod) =>
    p.houses.length ? t(`life.example.${ageBand(p.startAge, p.endAge)}.${p.houses[0]}`) : '';
  const advice = (p: TimelinePeriod) =>
    p.houses
      .slice(0, 2)
      .map((h) => t(`life.advice.${h}`))
      .join(' ');

  const topic = (id: string, title: string, body: ReactNode) => (
    <section aria-labelledby={`story-${id}`}>
      <h3 id={`story-${id}`}>{title}</h3>
      {body}
    </section>
  );
  const para = (...parts: (string | false | null | undefined)[]) => {
    const text = parts.filter(Boolean).join(' ');
    return text && <p className="pred-detail">{text}</p>;
  };

  /** A life area: what helps and what goes wrong as its grade has them, then what to do, then when. */
  const area = (id: AreaId) => {
    const a = life.areas.find((x) => x.id === id)!;
    const good = ['strongGood', 'good', 'slightGood'].includes(a.verdict);
    const hard = ['slightChallenging', 'challenging', 'strongChallenging'].includes(a.verdict);
    const cfg = AREAS[id];
    const coming = TIMED.includes(id)
      ? periodsForArea(story, cfg.houses, cfg.karakas, cfg.ages)
          .filter((p) => p.status !== 'past' && p.startAge < LAST_AGE)
          .slice(0, 2)
      : [];
    return (
      <>
        {para(
          !hard && t(`pred.area.${id}.good`),
          !good && t(`pred.area.${id}.hard`),
          t(`pred.area.${id}.do`),
        )}
        {coming.length > 0 && para(t('story.when', { list: spans(coming) }))}
      </>
    );
  };

  const fields = (f: FieldReading, kind: 'study' | 'career') => {
    const list = uniqueFirst(
      f.planets.flatMap((p) => p.fields),
      6,
    );
    return (
      list.length > 0 &&
      para(t(`life.fields.sentence.${kind}`, { list: list.map((x) => t(`pred.field.${x}`)).join(', ') }))
    );
  };

  // Nature.
  const dim = (name: string) => pred.personality.dimensions.find((x) => x.dimension === name);
  const texts = (r: DimensionResult | undefined, key: (v: ValueTotal) => string | null) =>
    (r?.values ?? []).map(key).filter((k): k is string => k !== null);
  const sign = (v: ValueTotal) => v.value.replace(/^\D+/, '');
  const outer = [
    ...texts(dim('lagna'), (v) => `pred.lagnaDetail.${sign(v)}`),
    ...texts(dim('planets'), (v) =>
      v.matches.some((m) => m.rule.id.startsWith('PERS-IN1-')) ? `pred.planetInLagnaDetail.${v.value}` : null,
    ),
  ];
  const inner = [
    ...texts(dim('mind'), (v) => `pred.moonDetail.${sign(v)}`),
    ...texts(dim('star'), (v) => `pred.starDetail.${sign(v)}`),
    ...texts(dim('lagnaLord'), (v) => `pred.lagnaLordDetail.${v.value}`),
  ];
  const paragraphs = (keys: string[]) =>
    keys.map((k) => (
      <p key={k} className="pred-detail">
        {t(k)}
      </p>
    ));

  const lookList = (dims: DimensionResult[]) =>
    LOOK_ORDER.map((name) => dims.find((x) => x.dimension === name))
      .filter((x): x is DimensionResult => !!x?.leading && x.grade !== 'mixed')
      .map((x) => t(`pred.look.${x.dimension}.${x.leading!.value}`));
  const featureList = (dims: DimensionResult[]) =>
    (dims.find((x) => x.dimension === 'features')?.values ?? [])
      .filter((v) => v.net >= 2)
      .slice(0, 3)
      .map((v) => t(`pred.trait.${v.value}`));
  const selfLooks = lookList(pred.self.look.dimensions);
  const selfFeatures = featureList(pred.self.look.dimensions);
  const spouseLooks = lookList(pred.spouse.look.dimensions);
  const spouseTraits = uniqueFirst(
    pred.spouse.character.flatMap((c) => c.traits),
    6,
  ).map((x) => t(`pred.trait.${x}`));

  const { job, biz, own, wealth, meet, love, child, health } = d;
  const bestModel = own.models.find((m) => m.fit === 'good') ?? own.models[0];
  const signElement = (house: number) => ELEMENTS[(chart.lagna.rasi + house - 1) % 4];
  const venusElement = ELEMENTS[chart.planets.find((p) => p.id === 'Venus')!.rasi % 4];
  const ages = pred.spouse.ageGap;
  const ageGap = t(`pred.age.range.${ages.value ?? 'unclear'}`, { from: ages.range[0], to: ages.range[1] });
  const windows = d.timing.windows.filter((w) => w.endJdUt > nowJd);

  const current = story.current?.bhukti ?? story.current?.dasa;
  const next = story.next;

  return (
    <div className="predictions story">
      <p className="note">{t('story.intro')}</p>

      {topic(
        'theme',
        t('story.theme.title'),
        <>
          {para(
            t(`story.theme.${d.theme.theme}`),
            d.theme.thread !== null && t('story.theme.thread', { theme: t(`life.house.${d.theme.thread}`) }),
          )}
          {current &&
            para(
              t('story.now', {
                end: formatJdDate(current.endJdUt, chart.time),
                quality: t(`life.quality.${current.quality}`),
                themes: themes(current.houses),
              }),
              example(current),
              advice(current),
            )}
        </>,
      )}

      {topic(
        'stages',
        t('story.stages.title'),
        <>
          {story.mahadasas.map((m) => (
            <div key={m.startJdUt} className={`life-chapter life-${m.status} life-q-${m.quality}`}>
              <h4>
                {t('life.phase.head', {
                  name: t(`life.phase.${phaseName(m.startAge, m.endAge)}`),
                  from: year(m.startJdUt),
                  to: year(m.endJdUt),
                  a: Math.floor(m.startAge),
                  b: Math.floor(m.endAge),
                })}
              </h4>
              {para(
                t(`life.phase.${m.status}`, {
                  quality: t(`life.quality.${m.quality}`),
                  themes: themes(m.houses),
                }),
                t(`life.qualityLine.${m.quality}`),
                example(m),
                m.status !== 'past' && t('life.phase.use', { advice: advice(m) }),
              )}
            </div>
          ))}
          {next &&
            para(
              t('life.next.para', {
                age: Math.floor(next.startAge),
                date: formatJdDate(next.startJdUt, chart.time),
                quality: t(`life.quality.${next.quality}`),
              }),
              example(next),
              advice(next),
            )}
          {story.goodPeriods.length > 0 && (
            <>
              <h4>{t('life.good.title')}</h4>
              <ul className="life-goodlist">
                {story.goodPeriods.map((g) => (
                  <li key={g.startJdUt}>
                    {t('story.good.item', {
                      from: year(g.startJdUt),
                      to: year(g.endJdUt),
                      a: Math.floor(g.startAge),
                      b: Math.floor(g.endAge),
                      themes: themes(g.houses),
                    })}
                  </li>
                ))}
              </ul>
            </>
          )}
          <p className="note">{t('story.timeNote')}</p>
        </>,
      )}

      {topic('outer', t('story.outer.title'), paragraphs(outer))}
      {topic(
        'inner',
        t('story.inner.title'),
        <>
          {paragraphs(inner)}
          {d.temper.element.lead.slice(0, 1).map((v) => (
            <p key={v} className="pred-detail">
              {t(`temp.detail.${v}`)}
            </p>
          ))}
        </>,
      )}

      {topic(
        'look',
        t('story.look.title'),
        para(
          selfLooks.length
            ? t('pred.self.lookList', { list: selfLooks.join('; ') })
            : t('pred.self.lookUnclear'),
          selfFeatures.length > 0 && t('pred.self.featureList', { list: selfFeatures.join('; ') }),
          t('pred.self.caveat'),
        ),
      )}

      {topic(
        'dislikes',
        t('story.dislikes.title'),
        para(
          t('guide.dislikes.para', { list: d.dislikes.map((x) => inSentence(t(x.key))).join('; ') }),
          t('guide.dislikes.intro'),
        ),
      )}

      {topic(
        'studies',
        t('story.studies.title'),
        <>
          {area('education')}
          {fields(life.studyFields, 'study')}
        </>,
      )}

      {topic(
        'career',
        t('story.career.title'),
        <>
          {para(job.main ? t(`guide.job.explain.${job.main}`) : t('guide.job.tie'))}
          {fields(life.careerFields, 'career')}
          {area('career')}
          {job.businessDasas.length > 0 &&
            para(t('story.career.businessWhen', { list: spans(job.businessDasas) }))}
        </>,
      )}

      {topic(
        'business',
        t('story.business.title'),
        <>
          {para(
            t('guide.own.best', { model: t(`guide.own.model.${bestModel.model}`) }),
            own.partnershipWorks.length > 0 && t('guide.own.para.works'),
            own.disputes.length > 0 && t('guide.own.para.disputes'),
            own.independent.length > 0 && t('guide.own.para.independent'),
            own.spouse.length > 0 && adult && t('guide.own.para.spouse'),
          )}
          <p>{t('guide.biz.optionsIntro')}</p>
          <ol>
            {biz.options.map((o) => (
              <li key={o.key}>{t(`guide.biz.opt.${o.key}`)}</li>
            ))}
          </ol>
          {biz.avoid.length > 0 && (
            <>
              <h4>{t('guide.biz.avoid')}</h4>
              <ul>
                {biz.avoid.map((a) => (
                  <li key={a.id}>{t(`guide.biz.avoid.${a.id}`)}</li>
                ))}
              </ul>
            </>
          )}
        </>,
      )}

      {adult &&
        topic(
          'bizTime',
          t('story.bizTime.title'),
          <>
            <ul>
              {(
                [
                  ['startSmall', biz.startSmall],
                  ['launch', biz.launch],
                  ['expand', biz.expand],
                  ['protect', biz.protect],
                ] as const
              )
                .filter(([, ps]) => ps.length > 0)
                .map(([k, ps]) => (
                  <li key={k}>
                    <strong>{t(`story.biz.${k}`)}</strong> {spans(ps)}
                  </li>
                ))}
            </ul>
            <p className="note">{t('guide.biz.advice')}</p>
          </>,
        )}

      {topic(
        'wealth',
        t('story.wealth.title'),
        <>
          {para(
            t(`guide.wealth.line.${wealth.line}`),
            wealth.dhana && t('guide.wealth.para.dhana'),
            wealth.raja && t('guide.wealth.para.raja'),
            wealth.saturnWealthLord && t('guide.wealth.para.slow'),
            wealth.afflictions.length > 0 && t('guide.wealth.para.drain'),
          )}
          {area('wealth')}
        </>,
      )}

      {topic('property', t('story.property.title'), area('property'))}

      {topic(
        'family',
        t('story.family.title'),
        <>
          {area('family')}
          {area('mother')}
          {area('father')}
          {area('youngerSiblings')}
          {area('elderSiblings')}
        </>,
      )}

      {topic(
        'health',
        t('story.health.title'),
        <>
          {area('health')}
          {para(t('story.health.zone', { zone: t(`guide.zone.${health.lagnaRasi}`) }))}
          <p className="note">{t('guide.health.disclaimer')}</p>
        </>,
      )}

      {topic('travel', t('story.travel.title'), area('foreign'))}

      {adult && (
        <>
          {topic(
            'love',
            t('story.love.title'),
            para(t(`story.love.${venusElement}`), love.marsNote && t('story.love.private')),
          )}
          {topic(
            'meet',
            t('story.meet.title'),
            para(t('story.meet.para', { where: t(`story.meet.h${meet.house}`) })),
          )}
          {topic(
            'marriage',
            t('story.marriage.title'),
            <>
              {para(
                spouseTraits.length > 0 && t('pred.spouse.traits', { list: spouseTraits.join(', ') }),
                spouseLooks.length > 0 && t('pred.spouse.look', { list: spouseLooks.join('; ') }),
                ageGap.endsWith('.') ? ageGap : `${ageGap}.`,
              )}
              {para(
                t(`story.marriage.${signElement(7)}`),
                d.sevvai && t('story.marriage.anger'),
                d.timing.delays.length > 0 && t('pred.timing.delayPara'),
              )}
              {windows.length > 0 && (
                <>
                  <p>{t('story.marriage.windows')}</p>
                  <ul>
                    {windows.map((w) => (
                      <li key={w.startJdUt}>
                        {t('story.marriage.window', {
                          a: Math.floor(w.startAge),
                          b: Math.ceil(w.endAge),
                          from: year(w.startJdUt),
                          to: year(w.endJdUt),
                        })}
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </>,
          )}
          {topic(
            'children',
            t('story.children.title'),
            <>
              {para(
                t(`guide.child.promise.${child.promise}`),
                child.delay.length > 0 && child.promise === 'promised' && t('guide.child.delayPara'),
              )}
              {area('children')}
              {para(t('story.children.both'))}
            </>,
          )}
        </>
      )}

      {topic('spirit', t('story.spirit.title'), area('spiritual'))}

      {d.watch.length > 0 &&
        topic(
          'watch',
          t('story.watch.title'),
          d.watch.map((id) => (
            <p key={id} className="pred-detail">
              <strong>{t(`guide.watch.${id}.risk`)}.</strong>{' '}
              {t('guide.watch.para', { habit: inSentence(t(`guide.watch.${id}.habit`)) })}
            </p>
          )),
        )}

      {d.past.length > 0 &&
        topic(
          'past',
          t('story.past.title'),
          <>
            <p>{t('story.past.intro')}</p>
            <ul>
              {d.past.map((p) => (
                <li key={p.startJdUt}>
                  {t('story.past.item', {
                    from: year(p.startJdUt),
                    to: year(p.endJdUt),
                    a: p.age,
                    quality: t(`life.quality.${p.quality}`),
                    themes: themes(p.houses),
                  })}
                </li>
              ))}
            </ul>
          </>,
        )}
    </div>
  );
}
