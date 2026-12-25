/**
 * StoryView.tsx – "Your story": the reading as the guide's Part 7 gives it. It opens with the main
 * theme of the life, then takes the topics in the guide's order, in full sentences that say what the
 * person is like, how it shows, where it can go wrong and what to do. No graham, house, yogam or dasa
 * names; time is told in ages and years; it ends with past periods to confirm. Those names and the
 * reasons stay in the Astrologer view.
 *
 * Under 18 the business timeline, love life, partner, marriage and children topics are left out.
 * The family topic is not in the guide's table; it covers the family bhavams of Part 4.
 */
import { useMemo, type ReactNode } from 'react';
import type { Ephemeris } from '../../engine/ephemeris';
import type { Chart, GrahaId } from '../../engine/types';
import { computeDoshams } from '../../rules/doshams/detect';
import { ageBand, inSentence, phaseName } from '../../rules/reading/narrative';
import cfg from '../../rules/reading/reading.json';
import { mainTheme, mergeSpans, pastChecks } from '../../rules/reading/story';
import {
  businessTimeline,
  computeTimeline,
  marriagePeriods,
  periodsOf,
  type TimelinePeriod,
} from '../../rules/reading/timeline';
import * as R from '../../rules/reading/topics';
import { formatJdDate } from '../format';
import { useI18n } from '../i18nContext';

const ELEMENTS = ['fire', 'earth', 'air', 'water'];
/** Topics whose timing is worth telling, with the house whose lord's periods bring them forward. */
const TIMED: Partial<Record<R.TopicId, { house: number; maxStartAge: number }>> = {
  education: { house: 4, maxStartAge: 30 },
  career: { house: 10, maxStartAge: 65 },
  wealth: { house: 11, maxStartAge: 70 },
  property: { house: 4, maxStartAge: 70 },
  foreign: { house: 12, maxStartAge: 70 },
  children: { house: 5, maxStartAge: 45 },
  spiritual: { house: 9, maxStartAge: 80 },
};
/** Which of the guide's signs are told under each topic. */
const TOPIC_SIGNS: Partial<Record<R.TopicId, R.Sign[]>> = {
  education: ['studyStrong', 'studyCare'],
  career: ['careerLinked', 'careerChange'],
  wealth: ['wealthLinked', 'wealthSpend'],
  property: ['propertyStrong', 'propertyCare'],
  foreign: ['foreignLikely', 'foreignHome'],
  health: ['healthCare'],
  marriage: ['marriageSupport', 'marriageCare', 'marriageDelay'],
  children: ['childrenSupport', 'childrenDelay'],
};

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
    const timeline = computeTimeline(chart, nowJd);
    return {
      timeline,
      theme: mainTheme(timeline),
      past: pastChecks(timeline),
      nature: R.nature(chart),
      looks: R.looks(chart),
      signs: R.topicSigns(chart),
      partner: R.partner(chart),
      partnership: R.partnership(chart),
      weakest: R.weakestGraha(chart),
      careerFields: R.professions(chart, [10]),
      businessFields: R.professions(chart, [10, 11]),
      business: businessTimeline(chart, timeline),
      marriage: marriagePeriods(chart, eph, timeline),
      sevvai: computeDoshams(chart).some((x) => x.id === 'sevvai' && x.status === 'present'),
      lordOf: R.reader(chart).lord,
    };
  }, [chart, eph, nowJd]);
  const { timeline, nature } = d;

  const year = (jd: number) => formatJdDate(jd, chart.time).slice(-4);
  const age = (jd: number) => Math.max(0, Math.floor((jd - chart.time.jdUt) / chart.settings.dasaYearDays));
  const adult = age(nowJd) >= cfg.story.adultAge;
  const span = (p: { startJdUt: number; endJdUt: number }) => {
    const [from, to] = [year(p.startJdUt), year(p.endJdUt)];
    const [a, b] = [age(p.startJdUt), age(p.endJdUt)];
    return from === to ? t('story.year', { from, a }) : t('story.years', { from, to, a, b });
  };
  /** Year ranges, oldest first, overlapping ones joined. */
  const spans = (ps: { startJdUt: number; endJdUt: number }[]) => mergeSpans(ps).map(span).join('; ');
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
  const jobs = (ids: GrahaId[]) => ids.map((id) => t(`reading.profession.${id}`)).join('; ');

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
  const signs = (id: R.TopicId) =>
    (TOPIC_SIGNS[id] ?? []).filter((s) => d.signs.has(s)).map((s) => t(`reading.sign.${s}`));

  /** What helps and what goes wrong as the judgement has them, the topic's signs, what to do, when. */
  const area = (id: R.TopicId) => {
    const verdict = R.topicVerdict(chart, id);
    const timed = TIMED[id];
    const coming = timed
      ? periodsOf(timeline, [d.lordOf(timed.house)], { maxStartAge: timed.maxStartAge })
      : [];
    return (
      <>
        {para(
          verdict !== 'hard' && t(`pred.area.${id}.good`),
          verdict !== 'good' && t(`pred.area.${id}.hard`),
          ...signs(id),
          t(`pred.area.${id}.do`),
        )}
        {coming.length > 0 && para(t('story.when', { list: spans(coming) }))}
      </>
    );
  };

  const looks = d.looks.traits.map((x) => t(`pred.look.${x.trait}.${x.value}`));
  const features = d.looks.features.map((x) => t(`pred.trait.${x}`));
  const element = (rasi: number) => ELEMENTS[rasi % 4];
  const venusElement = element(chart.planets.find((p) => p.id === 'Venus')!.rasi);
  const current = timeline.current;
  const next = timeline.next;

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
          {timeline.mahadasas.map((m) => (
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
          {timeline.goodPeriods.length > 0 && (
            <>
              <h4>{t('life.good.title')}</h4>
              <ul className="life-goodlist">
                {timeline.goodPeriods.map((g) => (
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

      {topic(
        'outer',
        t('story.outer.title'),
        <>
          {para(t(`pred.lagnaDetail.${nature.lagnaRasi}`))}
          {nature.inFirst.map((id) => (
            <p key={id} className="pred-detail">
              {t(`pred.planetInLagnaDetail.${id}`)}
            </p>
          ))}
        </>,
      )}
      {topic(
        'inner',
        t('story.inner.title'),
        <>
          {para(t(`pred.moonDetail.${nature.moonRasi}`))}
          {para(t(`pred.starDetail.${nature.star}`))}
          {para(t(`pred.lagnaLordDetail.${nature.lordGroup}`))}
        </>,
      )}

      {topic(
        'look',
        t('story.look.title'),
        para(
          looks.length ? t('pred.self.lookList', { list: looks.join('; ') }) : t('pred.self.lookUnclear'),
          features.length > 0 && t('pred.self.featureList', { list: features.join('; ') }),
          t('pred.self.caveat'),
        ),
      )}

      {topic(
        'dislikes',
        t('story.dislikes.title'),
        para(
          t('guide.dislikes.para', {
            list: [...new Set([nature.lagnaRasi, nature.moonRasi])]
              .map((r) => inSentence(t(`guide.dislike.sign.${r}`)))
              .join('; '),
          }),
          t('guide.dislikes.intro'),
        ),
      )}

      {topic('studies', t('story.studies.title'), area('education'))}

      {topic(
        'career',
        t('story.career.title'),
        <>
          {para(t('reading.career.fields', { list: jobs(d.careerFields) }))}
          {area('career')}
        </>,
      )}

      {topic(
        'business',
        t('story.business.title'),
        <>
          {para(
            t(`reading.business.${R.topicVerdict(chart, 'business')}`),
            t('reading.business.fields', { list: jobs(d.businessFields) }),
          )}
          {para(
            t(`reading.partners.${d.partnership.partners}`),
            d.partnership.speculation && t('reading.speculation'),
            t('guide.biz.advice'),
          )}
        </>,
      )}

      {adult &&
        topic(
          'bizTime',
          t('story.bizTime.title'),
          <ul>
            {(['learn', 'test', 'expand', 'hold'] as const)
              .filter((k) => d.business[k].length > 0)
              .map((k) => (
                <li key={k}>
                  <strong>{t(`reading.bizTime.${k}`)}</strong> {spans(d.business[k])}
                </li>
              ))}
          </ul>,
        )}

      {topic('wealth', t('story.wealth.title'), area('wealth'))}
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
          {para(t('story.health.zone', { zone: t(`guide.zone.${nature.lagnaRasi}`) }))}
          <p className="note">{t('guide.health.disclaimer')}</p>
        </>,
      )}

      {topic('travel', t('story.travel.title'), area('foreign'))}

      {adult && (
        <>
          {topic(
            'love',
            t('story.love.title'),
            para(
              t(`story.love.${venusElement}`),
              R.topicVerdict(chart, 'love') === 'hard' && t('story.love.private'),
            ),
          )}
          {topic(
            'meet',
            t('story.meet.title'),
            para(t('story.meet.para', { where: t(`story.meet.h${d.partner.meetHouse}`) })),
          )}
          {topic(
            'marriage',
            t('story.marriage.title'),
            <>
              {para(t('reading.partner', { nature: inSentence(t(`pred.rasiNature.${d.partner.rasi}`)) }))}
              {para(
                t(`story.marriage.${element(d.partner.rasi)}`),
                ...signs('marriage'),
                d.sevvai && t('story.marriage.anger'),
              )}
              {d.marriage.length > 0 && (
                <>
                  <p>{t('story.marriage.windows')}</p>
                  <ul>
                    {d.marriage.map((w) => (
                      <li key={w.startJdUt}>{span(w)}</li>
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
              {area('children')}
              {para(t('story.children.both'))}
            </>,
          )}
        </>
      )}

      {topic('spirit', t('story.spirit.title'), area('spiritual'))}

      {topic('watch', t('story.watch.title'), para(t(`reading.watch.${d.weakest}`)))}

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
