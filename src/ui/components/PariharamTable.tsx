/**
 * PariharamTable.tsx – the guide's Part 6 "Pariharam": for each graham, its navagraha sthalam and the
 * common offering. Shown as information with the guide's own limit: an act of faith that changes no
 * result.
 */
import type { GrahaId } from '../../engine/types';
import { useI18n } from '../i18nContext';

const GRAHAS: GrahaId[] = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu'];

export function PariharamTable() {
  const { t } = useI18n();
  return (
    <section aria-labelledby="pariharam-h">
      <h3 id="pariharam-h">{t('pariharam.title')}</h3>
      <p>{t('pariharam.intro')}</p>
      <div className="table-scroll">
        <table className="data">
          <thead>
            <tr>
              <th>{t('col.planet')}</th>
              <th>{t('pariharam.col.sthalam')}</th>
              <th>{t('pariharam.col.offering')}</th>
            </tr>
          </thead>
          <tbody>
            {GRAHAS.map((g) => (
              <tr key={g}>
                <th scope="row">{t(`planet.${g}`)}</th>
                <td>{t(`pariharam.sthalam.${g}`)}</td>
                <td>{t(`pariharam.offering.${g}`)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="note">{t('pariharam.limit')}</p>
    </section>
  );
}
