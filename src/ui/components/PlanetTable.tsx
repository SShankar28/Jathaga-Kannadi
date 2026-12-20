/**
 * PlanetTable.tsx – lagna and planet positions: rasi, degree, nakshatra-pada, lords, house,
 * dignity, retrograde, combustion, navamsa and aspects. Scrolls sideways on phones.
 */
import type { Chart, PlanetPosition } from '../../engine/types';
import { formatDegree } from '../format';
import { useI18n } from '../i18nContext';

export function PlanetTable({ chart, showOuter }: { chart: Chart; showOuter: boolean }) {
  const { t } = useI18n();
  const rows: PlanetPosition[] = chart.planets.filter(
    (p) => showOuter || !['Uranus', 'Neptune', 'Pluto'].includes(p.id),
  );
  const yesNo = (b: boolean) => (b ? t('common.yes') : '—');
  const L = chart.lagna;
  // Birth time unknown: nothing that depends on the lagna (its row, houses, aspects by house).
  const noLagna = chart.input.timeSource === 'unknown';
  return (
    <div className="table-scroll">
      <table className="data">
        <thead>
          <tr>
            <th>{t('col.planet')}</th>
            <th>{t('col.rasi')}</th>
            <th>{t('col.degree')}</th>
            <th>{t('col.nakshatraPada')}</th>
            <th>{t('col.rasiLord')}</th>
            <th>{t('col.starLord')}</th>
            {!noLagna && <th>{t('col.house')}</th>}
            <th>{t('col.dignity')}</th>
            <th>{t('col.retro')}</th>
            <th>{t('col.combust')}</th>
            <th>{t('col.navamsa')}</th>
            {!noLagna && <th>{t('col.aspects')}</th>}
          </tr>
        </thead>
        <tbody>
          {!noLagna && (
            <tr className="lagna-row">
              <th scope="row">{t('term.lagnam')}</th>
              <td>{t(`rasiShort.${L.rasi}`)}</td>
              <td className="num">{formatDegree(L.degreeInRasi)}</td>
              <td>
                {t(`nakshatra.${L.nakshatra}`)} – {L.pada}
              </td>
              <td>{t(`planet.${L.rasiLord}`)}</td>
              <td>{t(`planet.${L.nakshatraLord}`)}</td>
              <td className="num">1</td>
              <td>—</td>
              <td>—</td>
              <td>—</td>
              <td>{t(`rasiShort.${L.navamsaRasi}`)}</td>
              <td>—</td>
            </tr>
          )}
          {rows.map((p) => (
            <tr key={p.id}>
              <th scope="row">{t(`planet.${p.id}`)}</th>
              <td>{t(`rasiShort.${p.rasi}`)}</td>
              <td className="num">{formatDegree(p.degreeInRasi)}</td>
              <td>
                {t(`nakshatra.${p.nakshatra}`)} – {p.pada}
              </td>
              <td>{t(`planet.${p.rasiLord}`)}</td>
              <td>{t(`planet.${p.nakshatraLord}`)}</td>
              {!noLagna && <td className="num">{p.house}</td>}
              <td>
                {t(`dignity.${p.dignity}`)}
                {p.deepExaltation ? ' ★' : ''}
              </td>
              <td>{yesNo(p.retrograde)}</td>
              <td>{yesNo(p.combust)}</td>
              <td>{t(`rasiShort.${p.navamsaRasi}`)}</td>
              {!noLagna && <td className="num">{p.aspectsHouses.join(', ') || '—'}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
