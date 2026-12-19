/**
 * KpView.tsx – the KP tab (build spec §5.8): cusps and planets with sign / star / sub / sub-sub lords,
 * four-level significators by house and by planet, and the KP marriage promise and timing.
 * Uses the KP ayanamsa and Placidus houses; shown separately from the Parashari results, never merged.
 */
import { useMemo } from 'react';
import type { Ephemeris } from '../../engine/ephemeris';
import {
  computeKpChart,
  PlacidusUnavailableError,
  type KpChart,
  type KpPoint,
} from '../../engine/kp/kpChart';
import { computeSignificators, type KpSignificators } from '../../engine/kp/significators';
import { formatDms } from '../../engine/math';
import type { Chart, GrahaId } from '../../engine/types';
import { kpMarriage, type KpMarriage } from '../../rules/kp/marriage';
import { formatDegree, formatJdDate } from '../format';
import { useI18n } from '../i18nContext';

interface KpData {
  kp: KpChart;
  sig: KpSignificators;
  marriage: KpMarriage;
}

export function KpView({ chart, eph }: { chart: Chart; eph: Ephemeris }) {
  const { t } = useI18n();
  const data = useMemo((): KpData | { error: string } => {
    try {
      const kp = computeKpChart(chart, eph);
      const sig = computeSignificators(kp);
      return { kp, sig, marriage: kpMarriage(kp, sig, chart.time.jdUt, chart.settings.dasaYearDays) };
    } catch (e) {
      if (e instanceof PlacidusUnavailableError) return { error: e.message };
      throw e;
    }
  }, [chart, eph]);

  if ('error' in data) return <p className="warning soft">{t(data.error)}</p>;
  const { kp, sig, marriage } = data;
  const short = (id: GrahaId) => t(`planetShort.${id}`);
  const list = (ids: GrahaId[]) => (ids.length ? ids.map(short).join(' ') : '—');
  const houses = (hs: number[]) => (hs.length ? hs.join(', ') : '—');
  const pos = (p: KpPoint) => `${t(`rasiShort.${p.rasi}`)} ${formatDegree(p.longitude % 30)}`;
  const date = (jd: number) => formatJdDate(jd, chart.time);
  const lordCells = (p: KpPoint) => (
    <>
      <td>{short(p.signLord)}</td>
      <td>{short(p.starLord)}</td>
      <td>
        <strong>{short(p.subLord)}</strong>
      </td>
      <td>{short(p.subSubLord)}</td>
    </>
  );
  const lordHeads = (
    <>
      <th>{t('col.rasiLord')}</th>
      <th>{t('col.starLord')}</th>
      <th>{t('kp.col.subLord')}</th>
      <th>{t('kp.col.subSubLord')}</th>
    </>
  );

  return (
    <div className="kp">
      <p className="note">{t('kp.intro', { value: formatDms(kp.ayanamsaValue) })}</p>

      <h3>{t('kp.cusps')}</h3>
      <div className="table-scroll">
        <table className="data">
          <thead>
            <tr>
              <th>{t('kp.col.cusp')}</th>
              <th>{t('col.degree')}</th>
              {lordHeads}
            </tr>
          </thead>
          <tbody>
            {kp.cusps.map((c, i) => (
              <tr key={i}>
                <th scope="row">{i + 1}</th>
                <td className="num">{pos(c)}</td>
                {lordCells(c)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h3>{t('kp.planets')}</h3>
      <div className="table-scroll">
        <table className="data">
          <thead>
            <tr>
              <th>{t('col.planet')}</th>
              <th>{t('col.degree')}</th>
              <th>{t('col.house')}</th>
              {lordHeads}
            </tr>
          </thead>
          <tbody>
            {kp.planets.map((p) => (
              <tr key={p.id}>
                <th scope="row">
                  {t(`planet.${p.id}`)}
                  {p.retrograde ? ` ${t('kp.retroMark')}` : ''}
                </th>
                <td className="num">{pos(p)}</td>
                <td className="num">{p.house}</td>
                {lordCells(p)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h3>{t('kp.houseSignificators')}</h3>
      <p className="note">{t('kp.levelsNote')}</p>
      <div className="table-scroll">
        <table className="data">
          <thead>
            <tr>
              <th>{t('col.house')}</th>
              <th>{t('kp.level', { n: 1 })}</th>
              <th>{t('kp.level', { n: 2 })}</th>
              <th>{t('kp.level', { n: 3 })}</th>
              <th>{t('kp.level', { n: 4 })}</th>
            </tr>
          </thead>
          <tbody>
            {sig.houses.map((h) => (
              <tr key={h.house} className={[2, 7, 11].includes(h.house) ? 'kp-marriage-house' : undefined}>
                <th scope="row">{h.house}</th>
                {h.levels.map((l, i) => (
                  <td key={i}>{list(l)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h3>{t('kp.planetSignificators')}</h3>
      <p className="note">{t('kp.abcdNote')}</p>
      <div className="table-scroll">
        <table className="data">
          <thead>
            <tr>
              <th>{t('col.planet')}</th>
              <th>{t('col.starLord')}</th>
              <th>A</th>
              <th>B</th>
              <th>C</th>
              <th>D</th>
            </tr>
          </thead>
          <tbody>
            {sig.planets.map((p) => (
              <tr key={p.id}>
                <th scope="row">{t(`planet.${p.id}`)}</th>
                <td>{short(p.starLord)}</td>
                <td>{houses(p.a)}</td>
                <td>{houses(p.b)}</td>
                <td>{houses(p.c)}</td>
                <td>{houses(p.d)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <section className="kp-marriage" aria-labelledby="kp-marriage-h">
        <h3 id="kp-marriage-h">{t('kp.marriage.title')}</h3>
        <p>
          {t('kp.marriage.subLord', {
            planet: t(`planet.${marriage.subLord}`),
            star: t(`planet.${marriage.subLordStar}`),
            houses: houses(marriage.signified),
          })}
        </p>
        <p className={`kp-verdict kp-verdict-${marriage.verdict}`}>
          <strong>{t(`kp.marriage.verdict.${marriage.verdict}`)}</strong>
        </p>
        <p>
          {t('kp.marriage.significators', {
            list: marriage.significators.map((id) => t(`planet.${id}`)).join(', ') || '—',
          })}
        </p>
        <h4>{t('kp.marriage.timing')}</h4>
        {marriage.windows.length === 0 ? (
          <p>{t('kp.marriage.noWindows')}</p>
        ) : (
          <div className="table-scroll">
            <table className="data">
              <thead>
                <tr>
                  <th>{t('kp.col.dasaBhukti')}</th>
                  <th>{t('kp.col.antharams')}</th>
                  <th>{t('dasa.start')}</th>
                  <th>{t('dasa.end')}</th>
                  <th>{t('kp.col.age')}</th>
                </tr>
              </thead>
              <tbody>
                {marriage.windows.map((w) => (
                  <tr key={w.startJdUt}>
                    <th scope="row">
                      {short(w.dasa)}–{short(w.bhukti)}
                    </th>
                    <td>{list(w.antharams)}</td>
                    <td className="num">{date(w.startJdUt)}</td>
                    <td className="num">{date(w.endJdUt)}</td>
                    <td className="num">
                      {t('kp.ageRange', { from: Math.floor(w.startAge), to: Math.ceil(w.endAge) })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="note">{t('kp.marriage.note')}</p>
      </section>
    </div>
  );
}
