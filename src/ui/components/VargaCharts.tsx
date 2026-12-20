/**
 * VargaCharts.tsx – the Phase 4 divisional charts on the Charts tab: pick any of D2–D60 to see it as a
 * South Indian chart (with a note when a few minutes of birth-time error would move its lagna), and a
 * table of the lagna and every planet's sign in all sixteen divisional charts.
 */
import { useMemo, useState } from 'react';
import { VARGAS, vargaChartSquares, vargaRasi, type Varga } from '../../engine/divisional';
import type { Ephemeris } from '../../engine/ephemeris';
import { GRAHAS } from '../../engine/planets';
import type { Chart, PlanetId } from '../../engine/types';
import { vargaLagnaShiftMinutes } from '../../engine/vargaSensitivity';
import { useI18n } from '../i18nContext';
import { SouthIndianChart } from './SouthIndianChart';

const PICKABLE = VARGAS.filter((d) => d !== 1 && d !== 9);

export function VargaCharts({ chart, eph, hidden }: { chart: Chart; eph: Ephemeris; hidden: PlanetId[] }) {
  const { t } = useI18n();
  const [division, setDivision] = useState<Varga>(10);
  const squares = useMemo(() => vargaChartSquares(division, chart.lagna, chart.planets), [division, chart]);
  const shift = useMemo(() => vargaLagnaShiftMinutes(eph, chart, division, 5), [eph, chart, division]);
  const grahas = chart.planets.filter((p) => (GRAHAS as PlanetId[]).includes(p.id));

  return (
    <section className="vargas" aria-labelledby="varga-h">
      <div className="toggles">
        <label id="varga-h">
          {t('varga.pick')}{' '}
          <select value={division} onChange={(e) => setDivision(Number(e.target.value) as Varga)}>
            {PICKABLE.map((d) => (
              <option key={d} value={d}>
                {t(`varga.name.${d}`)}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="charts">
        <SouthIndianChart
          titleKey="varga"
          title={t('varga.title', { n: division })}
          squares={squares}
          planets={chart.planets}
          showDegrees={false}
          hidden={hidden}
        />
      </div>
      {shift !== null && (
        <p className="note">{t('varga.sensitive', { n: t('varga.title', { n: division }), min: shift })}</p>
      )}

      <details className="why">
        <summary>{t('varga.table.title')}</summary>
        <p className="muted">{t('varga.table.note')}</p>
        <div className="table-scroll">
          <table className="data varga-table">
            <thead>
              <tr>
                <th />
                {VARGAS.map((d) => (
                  <th key={d} scope="col" title={t(`varga.name.${d}`)}>
                    {t('varga.title', { n: d })}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">{t('chart.asc')}</th>
                {VARGAS.map((d) => (
                  <td key={d}>{t(`rasiShort.${vargaRasi(d, chart.lagna.longitude)}`)}</td>
                ))}
              </tr>
              {grahas.map((p) => (
                <tr key={p.id}>
                  <th scope="row">{t(`planet.${p.id}`)}</th>
                  {VARGAS.map((d) => (
                    <td key={d}>{t(`rasiShort.${vargaRasi(d, p.longitude)}`)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
      <p className="note">{t('varga.note')}</p>
    </section>
  );
}
