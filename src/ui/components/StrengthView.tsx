/**
 * StrengthView.tsx – the Strength tab, the guide's Part 4: each bhavam judged from four sides, and
 * Ashtakavargam (each graham's bindus per rasi and the Sarvashtakavargam total).
 */
import { useMemo } from 'react';
import { AV_PLANETS, computeAshtakavarga } from '../../engine/strength/ashtakavarga';
import type { Chart } from '../../engine/types';
import { useI18n } from '../i18nContext';
import { JudgementView } from './JudgementView';

const RASIS = Array.from({ length: 12 }, (_, i) => i);

export function StrengthView({ chart, print }: { chart: Chart; print?: boolean }) {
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
    </div>
  );
}
