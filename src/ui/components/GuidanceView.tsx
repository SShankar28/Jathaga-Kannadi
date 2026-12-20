/**
 * GuidanceView.tsx – the Guidance tab (owner's methodology document): personality (dislikes,
 * watch-outs with practical habits), career and business (job path, business options, what to
 * avoid, timeline, partner or owner), money (wealth indicators and when wealth builds), love and
 * family (how you may meet, love life as a labelled heuristic, children) and health (body zones,
 * optional traditional remedies). Rules in src/rules/predictions/guidance.ts. Written as paragraphs;
 * the chart factors behind each line stay in the rules and are not listed (owner's request, Dec 2026).
 */
import { useMemo, type ReactNode } from 'react';
import type { Ephemeris } from '../../engine/ephemeris';
import type { Chart } from '../../engine/types';
import { computeDoshams } from '../../rules/doshams/detect';
import * as G from '../../rules/predictions/guidance';
import { computeMarriageTiming } from '../../rules/predictions/marriageTiming';
import { inSentence } from '../../rules/predictions/narrative';
import { formatJdDate } from '../format';
import { useI18n } from '../i18nContext';

export function GuidanceView({
  chart,
  eph,
  nowJd,
}: {
  chart: Chart;
  eph: Ephemeris;
  nowJd: number;
  /** Print layout; the paragraphs read the same on screen and on paper. */
  print?: boolean;
}) {
  const { t } = useI18n();
  const d = useMemo(() => {
    const timing = computeMarriageTiming(chart, eph, computeDoshams(chart));
    return {
      dislikes: G.dislikes(chart),
      watch: G.watchOuts(chart),
      health: G.healthZones(chart),
      remedies: G.remedies(chart, eph, nowJd),
      job: G.jobPath(chart, nowJd),
      biz: G.business(chart, eph, nowJd),
      own: G.partnerOrOwner(chart),
      wealth: G.wealth(chart, eph, nowJd),
      meet: G.howYouMayMeet(chart),
      love: G.love(chart, timing.windows),
      child: G.children(chart),
    };
  }, [chart, eph, nowJd]);

  const planet = (id: string) => t(`planet.${id}`);
  const date = (jd: number) => formatJdDate(jd, chart.time);
  /** A timeline row: dates and age only; the reasons stay in the rules, not on the page. */
  const period = (p: G.Period, extra?: ReactNode) => (
    <li key={`${p.dasa}-${p.lord}-${p.startJdUt}`}>
      {t('guide.period', {
        dasa: planet(p.dasa),
        bhukti: planet(p.lord),
        start: date(p.startJdUt),
        end: date(p.endJdUt),
        age: Math.max(0, Math.floor(p.startAge)),
      })}
      {extra}
    </li>
  );
  const periods = (ps: G.Period[], extra?: (p: G.Period) => ReactNode) =>
    ps.length ? (
      <ul className="guide-periods">{ps.map((p) => period(p, extra?.(p)))}</ul>
    ) : (
      <p className="muted">{t('guide.biz.noneInWindow')}</p>
    );
  const dasaList = (ps: G.Period[]) =>
    ps
      .map((p) =>
        t('guide.dasaItem', { dasa: planet(p.lord), start: date(p.startJdUt), end: date(p.endJdUt) }),
      )
      .join('; ');

  const capital = (x: string) => x.charAt(0).toUpperCase() + x.slice(1);

  const { dislikes, watch, health, remedies, job, biz, own, wealth, meet, love, child } = d;
  const ranked = [...job.scores].sort((a, b) => b.points.length - a.points.length);
  const second = job.main ? ranked.find((s) => s.path !== job.main && s.points.length > 0) : undefined;
  const bestModel = own.models.find((m) => m.fit === 'good') ?? own.models[0];
  const careModels = own.models.filter((m) => m !== bestModel && m.fit === 'caution');
  const strongJupiter = ['exalted', 'moolatrikona', 'ownSign'].includes(wealth.jupiterDignity);
  return (
    <div className="guidance">
      <p className="note">{t('guide.intro')}</p>

      <section aria-labelledby="g-dislikes">
        <h3 id="g-dislikes">{t('guide.dislikes.title')}</h3>
        <p className="pred-detail">
          {t('guide.dislikes.para', { list: dislikes.map((x) => inSentence(t(x.key))).join('; ') })}{' '}
          {t('guide.dislikes.intro')}
        </p>
      </section>

      <section aria-labelledby="g-watch">
        <h3 id="g-watch">{t('guide.watch.title')}</h3>
        <p className="muted">{t('guide.watch.intro')}</p>
        {watch.length ? (
          watch.map((id) => (
            <p key={id} className="pred-detail">
              <strong>{t(`guide.watch.${id}.risk`)}.</strong>{' '}
              {t('guide.watch.para', { habit: inSentence(t(`guide.watch.${id}.habit`)) })}
            </p>
          ))
        ) : (
          <p>{t('guide.none')}</p>
        )}
      </section>

      <section aria-labelledby="g-job">
        <h3 id="g-job">{t('guide.job.title')}</h3>
        <p className="pred-detail">
          <strong>{job.main ? t(`guide.job.explain.${job.main}`) : t('guide.job.tie')}</strong>{' '}
          {second && t('guide.job.alsoPath', { path: t(`guide.job.path.${second.path}`) })}{' '}
          {job.businessDasas.length
            ? t('guide.job.businessWhen', { list: dasaList(job.businessDasas) })
            : t('guide.job.noBusinessDasa')}
        </p>
      </section>

      <section aria-labelledby="g-biz">
        <h3 id="g-biz">{t('guide.biz.title')}</h3>
        <p>{t('guide.biz.optionsIntro')}</p>
        <ol>
          {biz.options.map((o) => (
            <li key={o.key}>{t(`guide.biz.opt.${o.key}`)}</li>
          ))}
        </ol>
        <h4>{t('guide.biz.avoid')}</h4>
        {biz.avoid.length ? (
          <ul>
            {biz.avoid.map((a) => (
              <li key={a.id}>{t(`guide.biz.avoid.${a.id}`)}</li>
            ))}
          </ul>
        ) : (
          <p className="muted">{t('guide.biz.avoid.none')}</p>
        )}
        <h4>{t('guide.biz.timeline')}</h4>
        <p>
          <strong>{t('guide.biz.startSmall')}</strong>
        </p>
        {periods(biz.startSmall)}
        {biz.saturnGood.length > 0 && (
          <>
            <p>
              <strong>{t('guide.biz.saturnGood')}</strong>
            </p>
            <ul className="guide-periods">
              {biz.saturnGood.map((s) => (
                <li key={s.startJdUt}>
                  {t('guide.span', { start: date(s.startJdUt), end: date(s.endJdUt) })}
                </li>
              ))}
            </ul>
          </>
        )}
        <p>
          <strong>{t('guide.biz.launch')}</strong>
        </p>
        {biz.launch.length ? (
          <p>{capital(dasaList(biz.launch))}</p>
        ) : (
          <p className="muted">{t('guide.job.noBusinessDasa')}</p>
        )}
        <p>
          <strong>{t('guide.biz.expand')}</strong>
        </p>
        {periods(biz.expand)}
        <p>
          <strong>{t('guide.biz.protect')}</strong>
        </p>
        {biz.protect.length ? (
          <ul className="guide-periods">
            {biz.protect.map((p) => (
              <li key={`${p.startJdUt}-${p.because.key}`}>
                {t('guide.span', { start: date(p.startJdUt), end: date(p.endJdUt) })}
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted">{t('guide.biz.noneInWindow')}</p>
        )}
        <p className="note">{t('guide.biz.advice')}</p>
      </section>

      <section aria-labelledby="g-own">
        <h3 id="g-own">{t('guide.own.title')}</h3>
        <p className="pred-detail">
          <strong>{t('guide.own.best', { model: t(`guide.own.model.${bestModel.model}`) })}</strong>{' '}
          {own.partnershipWorks.length > 0 && t('guide.own.para.works')}{' '}
          {own.disputes.length > 0 && t('guide.own.para.disputes')}{' '}
          {own.independent.length > 0 && t('guide.own.para.independent')}{' '}
          {own.spouse.length > 0 && t('guide.own.para.spouse')}{' '}
          {careModels.length > 0 &&
            t('guide.own.alsoCare', {
              list: careModels.map((m) => inSentence(t(`guide.own.model.${m.model}`))).join('; '),
            })}
        </p>
      </section>

      <section aria-labelledby="g-wealth">
        <h3 id="g-wealth">{t('guide.wealth.title')}</h3>
        <p className="pred-detail">
          <strong>{t(`guide.wealth.line.${wealth.line}`)}</strong>{' '}
          {wealth.dhana && t('guide.wealth.para.dhana')} {wealth.raja && t('guide.wealth.para.raja')}{' '}
          {strongJupiter && t('guide.wealth.para.jupiter')}{' '}
          {wealth.saturnWealthLord && t('guide.wealth.para.slow')}{' '}
          {wealth.afflictions.length > 0 && t('guide.wealth.para.drain')}
        </p>
        <h4>{t('guide.wealth.when')}</h4>
        <p className="muted">{t('guide.wealth.whenIntro')}</p>
        {periods(wealth.periods, (p) => (
          <>
            {' '}
            <span className="tag">
              {t(`guide.wealth.stage.${(p as G.Period & { stage: string }).stage}`)}
            </span>
            {p.boosted && (
              <>
                {' '}
                <span className="tag good">{t('guide.boosted')}</span>
              </>
            )}
          </>
        ))}
      </section>

      <section aria-labelledby="g-meet">
        <h3 id="g-meet">{t('guide.meet.title')}</h3>
        <p className="pred-detail">
          <strong>{t('guide.meet.para', { where: t(`guide.meet.h${meet.house}`) })}</strong>{' '}
          {meet.extras.map((e) => t(`guide.meet.x.${e}`)).join(' ')}
        </p>
      </section>

      <section aria-labelledby="g-love">
        <h3 id="g-love">{t('guide.love.title')}</h3>
        <p className="pred-detail">
          <strong>{t('guide.love.range', { lo: love.range[0], hi: love.range[1] })}</strong>{' '}
          {love.marsNote && t('guide.love.privateNote')} {t('guide.love.caveat')}
        </p>
        <p className="muted">{t('guide.love.periods')}</p>
        {periods(love.periods, (p) =>
          p.boosted ? (
            <>
              {' '}
              <span className="tag good">{t('guide.love.inWindow')}</span>
            </>
          ) : null,
        )}
      </section>

      <section aria-labelledby="g-child">
        <h3 id="g-child">{t('guide.child.title')}</h3>
        <p className="pred-detail">
          <strong>{t(`guide.child.promise.${child.promise}`)}</strong>{' '}
          {t('guide.child.range', { lo: child.range[0], hi: child.range[1] })}{' '}
          {child.delay.length > 0 && child.promise === 'promised' && t('guide.child.delayPara')}
        </p>
        <p className="muted">{t('guide.child.periods')}</p>
        {periods(child.periods)}
        <p className="note">{t('guide.child.note')}</p>
      </section>

      <section aria-labelledby="g-health">
        <h3 id="g-health">{t('guide.health.title')}</h3>
        <p className="pred-detail">
          {t('guide.health.zone', {
            rasi: t(`rasi.${health.lagnaRasi}`),
            zone: t(`guide.zone.${health.lagnaRasi}`),
          })}{' '}
          {t(health.planets.length >= 2 ? 'guide.health.para.some' : 'guide.health.para.light')}
        </p>
        <p className="note">{t('guide.health.disclaimer')}</p>
      </section>

      <section aria-labelledby="g-remedy">
        <h3 id="g-remedy">{t('guide.remedy.title')}</h3>
        <p className="muted">{t('guide.remedy.intro')}</p>
        {remedies.length ? (
          remedies.map((r) => (
            <p key={r.planet} className="pred-detail">
              <strong>
                {planet(r.planet)} · {t(`guide.remedy.day.${r.planet}`)}:
              </strong>{' '}
              {t(`guide.remedy.practice.${r.planet}`)}
            </p>
          ))
        ) : (
          <p>{t('guide.none')}</p>
        )}
      </section>
    </div>
  );
}
