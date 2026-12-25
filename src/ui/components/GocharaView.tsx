/**
 * GocharaView.tsx – the Gochara tab (build spec §7.7): Saturn now (Ezharai, Ashtama, Arthashtama,
 * Kandaka Sani) with its dates, Guru and Rahu–Ketu peyarchi with Ashtakavarga support, all nine
 * planets from the Moon with vedha, the Saturn phases across life and coming sign changes. Any date
 * can be chosen; the date lives only in this component's state (never stored or put in the URL).
 */
import { useMemo, useState } from 'react';
import type { Ephemeris } from '../../engine/ephemeris';
import { jdOfLocalMidnight, localDateTimeOf } from '../../engine/time';
import type { Chart, GrahaId } from '../../engine/types';
import {
  computeGochara,
  isGoodHouse,
  saturnPeriods,
  upcomingChanges,
  type PlanetTransit,
  type SaturnPeriod,
} from '../../rules/gochara/gochara';
import { formatJdDate } from '../format';
import { useI18n } from '../i18nContext';

const YEAR = 365.25;

export function GocharaView({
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
  const today = localDateTimeOf(nowJd, chart.time).toISODate()!;
  const [day, setDay] = useState(today);
  const jd = useMemo(() => {
    if (day === today) return nowJd;
    const [y, m, d] = day.split('-').map(Number);
    // Noon at the birth place on the chosen date.
    return jdOfLocalMidnight({ year: y, month: m, day: d }, chart.time) + 0.5;
  }, [day, today, nowJd, chart.time]);

  const transits = useMemo(() => computeGochara(chart, eph, jd), [chart, eph, jd]);
  const periods = useMemo(() => saturnPeriods(chart, eph), [chart, eph]);
  const coming = useMemo(() => upcomingChanges(chart, eph, jd), [chart, eph, jd]);

  const date = (x: number) => formatJdDate(x, chart.time);
  const planet = (id: string) => t(`planet.${id}`);
  const rasi = (r: number) => t(`rasi.${r}`);
  const age = (x: number) => Math.floor((x - chart.time.jdUt) / YEAR);
  const status = (p: PlanetTransit) => t(`gochara.status.${p.status}`);
  const effect = (id: GrahaId, h: number) => t(`gochara.res.${id}.${h}`);
  /** The stay of a period that contains the date, if Saturn is in it right now. */
  const partAt = (p: SaturnPeriod) => p.parts.find((x) => x.startJdUt <= jd && jd < x.endJdUt);
  // A period whose span covers the date but whose stays do not (Saturn stepped out and will
  // return) counts as coming again.
  const when = (p: SaturnPeriod) => (partAt(p) ? 'now' : p.endJdUt <= jd ? 'past' : 'future');
  const periodName = (p: SaturnPeriod) => t(`gochara.kind.${p.kind}`);
  const moon = chart.planets.find((p) => p.id === 'Moon')!;
  const noLagna = chart.input.timeSource === 'unknown';
  const byId = (id: GrahaId) => transits.find((p) => p.id === id)!;

  const sat = byId('Saturn');
  const satNow = periods.find((p) => partAt(p));
  // Which of the life's Ezharai Sanis this is: the first, the second or the third and later.
  const satRound =
    satNow?.kind === 'ezharai'
      ? Math.min(2, periods.filter((p) => p.kind === 'ezharai' && p.startJdUt < satNow.startJdUt).length)
      : -1;
  const satPart = satNow && partAt(satNow);
  // The next Saturn phase to begin, counting returns into a period already under way.
  const nextStarts = periods
    .filter((p) => p !== satNow)
    .flatMap((p) => p.parts.filter((x) => x.startJdUt > jd).map((x) => ({ p, start: x.startJdUt })))
    .sort((a, b) => a.start - b.start);
  const satNext = nextStarts[0];

  const details = (p: PlanetTransit) => (
    <>
      {p.vedha && (
        <li>
          {t(p.status === 'goodObstructed' ? 'gochara.vedha.obstructed' : 'gochara.vedha.relieved', {
            planet: planet(p.vedha.by),
            house: p.vedha.house,
          })}
        </li>
      )}
      <li>
        {t(p.sav ? 'gochara.avSav' : 'gochara.av', {
          bindus: p.bindus,
          support: t(`gochara.support.${p.support}`),
        })}
      </li>
    </>
  );
  const why = (items: React.ReactNode) =>
    print ? (
      <ul className="why">{items}</ul>
    ) : (
      <details className="why">
        <summary>{t('pred.why')}</summary>
        <ul>{items}</ul>
      </details>
    );

  return (
    <div className="gochara">
      <p className="note">{t('gochara.intro')}</p>
      {!print && (
        <p className="gochara-date">
          <label>
            {t('gochara.date')}{' '}
            <input type="date" value={day} onChange={(e) => e.target.value && setDay(e.target.value)} />
          </label>{' '}
          {day !== today && (
            <button type="button" className="secondary" onClick={() => setDay(today)}>
              {t('gochara.today')}
            </button>
          )}
        </p>
      )}
      {print && (
        <p>
          {t('gochara.date')}: {date(jd)}
        </p>
      )}
      <p className="muted">
        {noLagna
          ? t('gochara.moonOnly', { rasi: rasi(moon.rasi) })
          : t('gochara.moonLine', { rasi: rasi(moon.rasi), lagna: rasi(chart.lagna.rasi) })}
      </p>

      <section aria-labelledby="go-sani">
        <h3 id="go-sani">{t('gochara.sani.title')}</h3>
        <p>
          <strong>
            {satNow
              ? t('gochara.sani.now', {
                  rasi: rasi(sat.rasi),
                  house: sat.fromMoon,
                  name: periodName(satNow),
                  phase: satPart?.phase
                    ? t('gochara.sani.phaseOf', { phase: t(`gochara.phase.${satPart.phase}`) })
                    : '',
                  start: date(satPart!.startJdUt),
                  end: date(satPart!.endJdUt),
                })
              : t('gochara.sani.none', { rasi: rasi(sat.rasi), house: sat.fromMoon })}
          </strong>
        </p>
        <p>{effect('Saturn', sat.fromMoon)}</p>
        {satRound >= 0 && <p>{t(`gochara.sani.round.${satRound}`)}</p>}
        {satNow && satNow.parts.length > 1 && (
          <p className="muted">
            {t('gochara.sani.whole', {
              name: periodName(satNow),
              start: date(satNow.startJdUt),
              end: date(satNow.endJdUt),
            })}
          </p>
        )}
        {satNow && <p className="pred-detail">{t(`gochara.kindDetail.${satNow.kind}`)}</p>}
        {satNext && (
          <p className="muted">
            {t('gochara.sani.next', {
              name: periodName(satNext.p),
              start: date(satNext.start),
              age: age(satNext.start),
            })}
          </p>
        )}
        {why(details(sat))}
      </section>

      <section aria-labelledby="go-peyarchi">
        <h3 id="go-peyarchi">{t('gochara.peyarchi.title')}</h3>
        {(['Jupiter', 'Rahu', 'Ketu'] as GrahaId[]).map((id) => {
          const p = byId(id);
          return (
            <div key={id} className="pred-block">
              <p>
                {t('gochara.peyarchi.now', {
                  planet: planet(id) + (p.retrograde && id === 'Jupiter' ? ` ${t('gochara.retro')}` : ''),
                  rasi: rasi(p.rasi),
                  house: p.fromMoon,
                  status: status(p),
                  effect: effect(id, p.fromMoon),
                })}
              </p>
              {p.next && (
                <p className="muted">
                  {t('gochara.peyarchi.next', {
                    date: date(p.next.jdUt),
                    rasi: rasi(p.next.to),
                    house: ((p.next.to - moon.rasi + 12) % 12) + 1,
                    effect: effect(id, ((p.next.to - moon.rasi + 12) % 12) + 1),
                  })}
                </p>
              )}
              {why(details(p))}
            </div>
          );
        })}
      </section>

      <section aria-labelledby="go-all">
        <h3 id="go-all">{t('gochara.all.title')}</h3>
        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr>
                <th>{t('gochara.col.planet')}</th>
                <th>{t('gochara.col.rasi')}</th>
                <th>{t('gochara.col.fromMoon')}</th>
                {!noLagna && <th>{t('gochara.col.fromLagna')}</th>}
                <th>{t('gochara.col.result')}</th>
                <th>{t('gochara.col.until')}</th>
              </tr>
            </thead>
            <tbody>
              {transits.map((p) => (
                <tr key={p.id} className={`go-${p.status}`}>
                  <td>
                    {planet(p.id)}
                    {p.retrograde && p.id !== 'Rahu' && p.id !== 'Ketu' ? ` ${t('gochara.retro')}` : ''}
                  </td>
                  <td>{rasi(p.rasi)}</td>
                  <td>{p.fromMoon}</td>
                  {!noLagna && <td>{p.fromLagna}</td>}
                  <td>
                    <strong>{status(p)}</strong> – {effect(p.id, p.fromMoon)}
                    {(p.vedha || !print) && why(details(p))}
                  </td>
                  <td>{p.next ? date(p.next.jdUt) : '–'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section aria-labelledby="go-timeline">
        <h3 id="go-timeline">{t('gochara.timeline.title')}</h3>
        <ol className="go-timeline">
          {periods.map((p) => (
            <li key={p.startJdUt} className={`life-${when(p) === 'now' ? 'current' : when(p)}`}>
              {t('gochara.timeline.row', {
                name: periodName(p),
                start: date(p.startJdUt),
                end: date(p.endJdUt),
                from: age(p.startJdUt),
                to: age(p.endJdUt),
              })}{' '}
              <span className="muted">({t(`gochara.status.${when(p)}`)})</span>
              {p.parts.length > 1 && (
                <ul>
                  {p.parts.map((x) => (
                    <li key={x.startJdUt}>
                      {t('gochara.timeline.part', {
                        phase: x.phase
                          ? t(`gochara.phase.${x.phase}`)
                          : t('gochara.timeline.house', { house: x.house }),
                        start: date(x.startJdUt),
                        end: date(x.endJdUt),
                      })}
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ol>
        <p className="muted">{t('gochara.timeline.note')}</p>
      </section>

      <section aria-labelledby="go-coming">
        <h3 id="go-coming">{t('gochara.upcoming.title')}</h3>
        <ul>
          {coming.map((c) => (
            <li key={`${c.id}${c.jdUt}`}>
              {t('gochara.upcoming.row', {
                date: date(c.jdUt),
                planet: planet(c.id),
                rasi: rasi(c.to),
                house: c.fromMoon,
                status: t(`gochara.status.${isGoodHouse(c.id, c.fromMoon) ? 'good' : 'bad'}`),
              })}
              {c.backwards && <span className="muted"> {t('gochara.upcoming.back')}</span>}
            </li>
          ))}
        </ul>
      </section>

      <p className="note">{t('gochara.note')}</p>
    </div>
  );
}
