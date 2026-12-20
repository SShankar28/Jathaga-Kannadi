/**
 * GuidanceView.tsx – the Guidance tab (owner's methodology document): personality (dislikes,
 * watch-outs with practical habits), career and business (job path, business options, what to
 * avoid, timeline, partner or owner), money (wealth indicators and when wealth builds), love and
 * family (how you may meet, love life as a labelled heuristic, children) and health (body zones,
 * optional traditional remedies). Rules in src/rules/predictions/guidance.ts.
 */
import { useMemo, type ReactNode } from 'react';
import type { Ephemeris } from '../../engine/ephemeris';
import type { Chart, GrahaId } from '../../engine/types';
import { computeDoshams } from '../../rules/doshams/detect';
import * as G from '../../rules/predictions/guidance';
import { computeMarriageTiming } from '../../rules/predictions/marriageTiming';
import { formatJdDate } from '../format';
import { useI18n } from '../i18nContext';

export function GuidanceView({
  chart,
  eph,
  nowJd,
  print,
}: {
  chart: Chart;
  eph: Ephemeris;
  nowJd: number;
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
  const because = (b: G.Because, fallback?: GrahaId) =>
    t(b.key, {
      planet: planet(b.planet ?? fallback ?? ''),
      house: b.house ?? '',
      rasi: b.rasi === undefined ? '' : t(`rasi.${b.rasi}`),
    });
  const list = (bs: G.Because[], fallback?: GrahaId) => bs.map((b) => because(b, fallback)).join('; ');
  const why = (items: ReactNode) =>
    print ? (
      <p className="muted">{items}</p>
    ) : (
      <details className="why">
        <summary>{t('guide.why')}</summary>
        <p>{items}</p>
      </details>
    );
  const period = (p: G.Period, extra?: ReactNode) => (
    <li key={`${p.dasa}-${p.lord}-${p.startJdUt}`}>
      {t('guide.period', {
        dasa: planet(p.dasa),
        bhukti: planet(p.lord),
        start: date(p.startJdUt),
        end: date(p.endJdUt),
        age: Math.max(0, Math.floor(p.startAge)),
      })}{' '}
      <span className="muted">({list(p.because, p.lord)})</span>
      {extra}
    </li>
  );
  const periods = (ps: G.Period[], extra?: (p: G.Period) => ReactNode) =>
    ps.length ? (
      <ul className="guide-periods">{ps.map((p) => period(p, extra?.(p)))}</ul>
    ) : (
      <p className="muted">{t('guide.biz.noneInWindow')}</p>
    );
  const dasaRows = (ps: G.Period[]) =>
    ps.length ? (
      <ul className="guide-periods">
        {ps.map((p) => (
          <li key={p.startJdUt}>
            {t('guide.dasaRow', {
              dasa: planet(p.lord),
              start: date(p.startJdUt),
              end: date(p.endJdUt),
              age: Math.max(0, Math.floor(p.startAge)),
            })}{' '}
            <span className="muted">({list(p.because, p.lord)})</span>
          </li>
        ))}
      </ul>
    ) : (
      <p className="muted">{t('guide.job.noBusinessDasa')}</p>
    );

  const { dislikes, watch, health, remedies, job, biz, own, wealth, meet, love, child } = d;
  return (
    <div className="guidance">
      <p className="note">{t('guide.intro')}</p>

      <section aria-labelledby="g-dislikes">
        <h3 id="g-dislikes">{t('guide.dislikes.title')}</h3>
        <p className="muted">{t('guide.dislikes.intro')}</p>
        <div className="table-scroll">
          <table className="data">
            <thead>
              <tr>
                <th>{t('guide.col.dislike')}</th>
                <th>{t('guide.col.factor')}</th>
              </tr>
            </thead>
            <tbody>
              {dislikes.map((x) => (
                <tr key={x.key}>
                  <td>{t(x.key)}</td>
                  <td>{because(x.because)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section aria-labelledby="g-watch">
        <h3 id="g-watch">{t('guide.watch.title')}</h3>
        <p className="muted">{t('guide.watch.intro')}</p>
        {watch.length ? (
          <div className="table-scroll">
            <table className="data">
              <thead>
                <tr>
                  <th>{t('guide.col.factor')}</th>
                  <th>{t('guide.col.watch')}</th>
                  <th>{t('guide.col.habit')}</th>
                </tr>
              </thead>
              <tbody>
                {watch.map((id) => (
                  <tr key={id}>
                    <td>{t(`guide.watch.${id}.when`)}</td>
                    <td>{t(`guide.watch.${id}.risk`)}</td>
                    <td>{t(`guide.watch.${id}.habit`)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p>{t('guide.none')}</p>
        )}
      </section>

      <section aria-labelledby="g-job">
        <h3 id="g-job">{t('guide.job.title')}</h3>
        <p className="muted">{t('guide.job.intro')}</p>
        <ul>
          {job.scores.map((s) => (
            <li key={s.path}>
              <strong>{t(`guide.job.path.${s.path}`)}</strong>:{' '}
              {t('guide.job.points', { n: s.points.length })}
              {s.points.length > 0 && (
                <span className="muted"> – {s.points.map((b) => because(b)).join('; ')}</span>
              )}
            </li>
          ))}
        </ul>
        <p>
          <strong>
            {job.main ? t('guide.job.main', { path: t(`guide.job.path.${job.main}`) }) : t('guide.job.tie')}
          </strong>
        </p>
        <p>{t('guide.job.businessDasas')}</p>
        {dasaRows(job.businessDasas)}
      </section>

      <section aria-labelledby="g-biz">
        <h3 id="g-biz">{t('guide.biz.title')}</h3>
        <h4>{t('guide.biz.options')}</h4>
        <ol>
          {biz.options.map((o) => (
            <li key={o.key}>
              {t(`guide.biz.opt.${o.key}`)} <span className="muted">({list(o.because)})</span>
            </li>
          ))}
        </ol>
        <h4>{t('guide.biz.avoid')}</h4>
        {biz.avoid.length ? (
          <ul>
            {biz.avoid.map((a) => (
              <li key={a.id}>
                {t(`guide.biz.avoid.${a.id}`)} <span className="muted">({list(a.because)})</span>
              </li>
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
        <p>
          <strong>{t('guide.biz.saturnGood')}</strong>
        </p>
        {biz.saturnGood.length ? (
          <ul className="guide-periods">
            {biz.saturnGood.map((s) => (
              <li key={s.startJdUt}>
                {t('guide.biz.saturnRow', { house: s.house, start: date(s.startJdUt), end: date(s.endJdUt) })}
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted">{t('guide.biz.noneInWindow')}</p>
        )}
        <p>
          <strong>{t('guide.biz.launch')}</strong>
        </p>
        {dasaRows(biz.launch)}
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
                {t('guide.span', { start: date(p.startJdUt), end: date(p.endJdUt) })}{' '}
                <span className="muted">({because(p.because)})</span>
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
        <ul>
          {(['works', 'disputes', 'independent', 'spouse'] as const).map((k) => {
            const items = {
              works: own.partnershipWorks,
              disputes: own.disputes,
              independent: own.independent,
              spouse: own.spouse,
            }[k];
            return items.length ? (
              <li key={k}>
                <strong>{t(`guide.own.${k}`)}</strong>: {list(items)}
              </li>
            ) : null;
          })}
        </ul>
        <h4>{t('guide.own.models')}</h4>
        <ul>
          {own.models.map((m) => (
            <li key={m.model}>
              {t(`guide.own.model.${m.model}`)} – <em>{t(`guide.own.fit.${m.fit}`)}</em>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="g-wealth">
        <h3 id="g-wealth">{t('guide.wealth.title')}</h3>
        <p>
          <strong>{t(`guide.wealth.line.${wealth.line}`)}</strong>
        </p>
        {why(
          <>
            {wealth.lords.map((l) => (
              <span key={l.house}>
                {t('guide.wealth.lordRow', {
                  house: l.house,
                  planet: planet(l.planet),
                  in: l.inHouse,
                  dignity: t(`dignity.${l.dignity}`),
                })}
                <br />
              </span>
            ))}
            {t('guide.wealth.yogas', {
              dhana: t(wealth.dhana ? 'guide.wealth.yes' : 'guide.wealth.no'),
              raja: t(wealth.raja ? 'guide.wealth.yes' : 'guide.wealth.no'),
            })}
            <br />
            {t('guide.wealth.jupiter', { dignity: t(`dignity.${wealth.jupiterDignity}`) })}
            {wealth.saturnWealthLord && (
              <>
                <br />
                {t('guide.wealth.saturnLord')}
              </>
            )}
            {wealth.afflictions.length > 0 && (
              <>
                <br />
                {t('guide.wealth.afflictions', { list: list(wealth.afflictions) })}
              </>
            )}
          </>,
        )}
        <h4>{t('guide.wealth.when')}</h4>
        <p className="muted">{t('guide.wealth.whenIntro')}</p>
        {periods(wealth.periods, (p) => (
          <>
            {' '}
            <span className="tag">
              {t(`guide.wealth.stage.${(p as G.Period & { stage: string }).stage}`)}
            </span>
            {p.boosted && <span className="tag good">{t('guide.boosted')}</span>}
          </>
        ))}
      </section>

      <section aria-labelledby="g-meet">
        <h3 id="g-meet">{t('guide.meet.title')}</h3>
        <p>
          {t('guide.meet.lord', { planet: planet(meet.lord7), house: meet.house })}{' '}
          <strong>{t(`guide.meet.h${meet.house}`)}</strong>
        </p>
        {meet.extras.map((e) => (
          <p key={e}>{t(`guide.meet.${e}`)}</p>
        ))}
      </section>

      <section aria-labelledby="g-love">
        <h3 id="g-love">{t('guide.love.title')}</h3>
        <p>
          <strong>{t('guide.love.range', { lo: love.range[0], hi: love.range[1] })}</strong>
        </p>
        {why(
          <>
            {t('guide.love.start')} {love.steps.map((s) => t(s.key)).join('; ')}
          </>,
        )}
        {love.marsNote && <p>{t('guide.love.marsNote')}</p>}
        <p className="note">{t('guide.love.caveat')}</p>
        <p className="muted">{t('guide.love.periods')}</p>
        {periods(love.periods, (p) =>
          p.boosted ? <span className="tag good">{t('guide.love.inWindow')}</span> : null,
        )}
      </section>

      <section aria-labelledby="g-child">
        <h3 id="g-child">{t('guide.child.title')}</h3>
        <p>
          <strong>{t(`guide.child.promise.${child.promise}`)}</strong>
        </p>
        <ul>
          {child.checks.map((c) => (
            <li key={c.key}>
              {t(c.key, { planet: planet(c.planet ?? '') })}:{' '}
              {t(c.ok ? 'guide.child.ok' : 'guide.child.notOk')}
            </li>
          ))}
        </ul>
        <p>{t('guide.child.range', { lo: child.range[0], hi: child.range[1] })}</p>
        {child.influences.length > 0 && (
          <p className="muted">{t('guide.child.influences', { list: list(child.influences) })}</p>
        )}
        {child.delay.length > 0 && <p>{t('guide.child.delay', { list: list(child.delay) })}</p>}
        <p className="muted">{t('guide.child.periods')}</p>
        {periods(child.periods)}
        <p className="note">{t('guide.child.note')}</p>
      </section>

      <section aria-labelledby="g-health">
        <h3 id="g-health">{t('guide.health.title')}</h3>
        <p>
          {t('guide.health.zone', {
            rasi: t(`rasi.${health.lagnaRasi}`),
            zone: t(`guide.zone.${health.lagnaRasi}`),
          })}
        </p>
        <p>
          {health.planets.length
            ? t('guide.health.planets', {
                list: health.planets
                  .map((p) => t('guide.health.planetIn', { planet: planet(p.planet), house: p.house }))
                  .join(', '),
              })
            : t('guide.health.noPlanets')}
        </p>
        <p className="note">{t('guide.health.disclaimer')}</p>
      </section>

      <section aria-labelledby="g-remedy">
        <h3 id="g-remedy">{t('guide.remedy.title')}</h3>
        <p className="muted">{t('guide.remedy.intro')}</p>
        {remedies.length ? (
          <div className="table-scroll">
            <table className="data">
              <thead>
                <tr>
                  <th>{t('guide.col.planet')}</th>
                  <th>{t('guide.col.day')}</th>
                  <th>{t('guide.col.practice')}</th>
                  <th>{t('guide.col.factor')}</th>
                </tr>
              </thead>
              <tbody>
                {remedies.map((r) => (
                  <tr key={r.planet}>
                    <td>{planet(r.planet)}</td>
                    <td>{t(`guide.remedy.day.${r.planet}`)}</td>
                    <td>{t(`guide.remedy.practice.${r.planet}`)}</td>
                    <td>{list(r.because, r.planet)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p>{t('guide.none')}</p>
        )}
      </section>
    </div>
  );
}
