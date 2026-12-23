/**
 * StrengthView.tsx – the Strength tab (build spec §5.7): Ashtakavarga (each planet's bindus per rasi
 * and the Sarvashtakavarga total) and the Sripati bhava chart (bhava middles and starts, and planets
 * whose bhava differs from their rasi house). Shadbala joins here once it is matched against JHora.
 */
import { useMemo } from 'react';
import { computeBhavaChart } from '../../engine/bhava';
import type { Ephemeris } from '../../engine/ephemeris';
import { AV_PLANETS, computeAshtakavarga } from '../../engine/strength/ashtakavarga';
import type { Chart } from '../../engine/types';
import { formatDegree } from '../format';
import { useI18n } from '../i18nContext';
import { JudgementView } from './JudgementView';

const RASIS = Array.from({ length: 12 }, (_, i) => i);

export function StrengthView({ chart, eph, print }: { chart: Chart; eph: Ephemeris; print?: boolean }) {
  const { t } = useI18n();
  const av = useMemo(() => {
    const rasiOf = (id: string) => chart.planets.find((p) => p.id === id)!.rasi;
    return computeAshtakavarga({
      Sun: rasiOf('Sun'),
      Moon: rasiOf('Moon'),
      Mars: rasiOf('Mars'),
      Mercury: rasiOf('Mercury'),
      Jupiter: rasiOf('Jupiter'),
      Venus: rasiOf('Venus'),
      Saturn: rasiOf('Saturn'),
      Lagna: chart.lagna.rasi,
    });
  }, [chart]);
  const bhava = useMemo(() => computeBhavaChart(chart, eph), [chart, eph]);
  const pos = (lon: number) => `${t(`rasiShort.${Math.floor(lon / 30) % 12}`)} ${formatDegree(lon % 30)}`;
  const moved = bhava.planets.filter((p) => p.bhava !== p.rasiHouse);

  return (
    <div className="strength">
      <JudgementView chart={chart} print={print} />

      <h3>{t('strength.av.title')}</h3>
      <p className="note">{t('strength.av.note')}</p>
      <div className="table-scroll">
        <table className="data av-table">
          <thead>
            <tr>
              <th>{t('col.planet')}</th>
              {RASIS.map((r) => (
                <th key={r} className={r === chart.lagna.rasi ? 'av-lagna' : undefined}>
                  {t(`rasiShort.${r}`)}
                </th>
              ))}
              <th>{t('strength.av.total')}</th>
            </tr>
          </thead>
          <tbody>
            {AV_PLANETS.map((p) => (
              <tr key={p}>
                <th scope="row">{t(`planet.${p}`)}</th>
                {av.bav[p].map((n, r) => (
                  <td key={r} className="num">
                    {n}
                  </td>
                ))}
                <td className="num">{av.bav[p].reduce((s, x) => s + x, 0)}</td>
              </tr>
            ))}
            <tr className="av-sav">
              <th scope="row">{t('strength.av.sav')}</th>
              {av.sav.map((n, r) => (
                <td key={r} className={`num${n >= 28 ? ' av-good' : ''}`}>
                  {n}
                </td>
              ))}
              <td className="num">{av.sav.reduce((s, x) => s + x, 0)}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p className="note">{t('strength.av.savNote')}</p>

      <h3>{t('strength.bhava.title')}</h3>
      <p className="note">{t('strength.bhava.note')}</p>
      <div className="table-scroll">
        <table className="data">
          <thead>
            <tr>
              <th>{t('col.house')}</th>
              <th>{t('strength.bhava.start')}</th>
              <th>{t('strength.bhava.middle')}</th>
              <th>{t('strength.bhava.planets')}</th>
            </tr>
          </thead>
          <tbody>
            {bhava.madhya.map((m, i) => (
              <tr key={i}>
                <th scope="row">{i + 1}</th>
                <td className="num">{pos(bhava.sandhi[i])}</td>
                <td className="num">{pos(m)}</td>
                <td>
                  {bhava.planets
                    .filter((p) => p.bhava === i + 1)
                    .map((p) => t(`planetShort.${p.id}`))
                    .join(' ') || '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>
        {moved.length
          ? t('strength.bhava.moved', {
              list: moved
                .map((p) =>
                  t('strength.bhava.movedItem', {
                    planet: t(`planet.${p.id}`),
                    from: p.rasiHouse,
                    to: p.bhava,
                  }),
                )
                .join(', '),
            })
          : t('strength.bhava.none')}
      </p>
    </div>
  );
}
