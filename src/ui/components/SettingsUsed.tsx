/**
 * SettingsUsed.tsx – everything needed to reproduce the result: ayanamsa and its value, methods,
 * node type, time zone and offset used, coordinates, sunrise definition, dasa year, ephemeris.
 */
import { ayanamsaLabelKey } from '../../engine/ayanamsa';
import { formatDms } from '../../engine/math';
import { formatOffset } from '../../engine/time';
import type { Chart } from '../../engine/types';
import { formatCoordinates } from '../format';
import { useI18n } from '../i18nContext';

export function SettingsUsed({ chart }: { chart: Chart }) {
  const { t } = useI18n();
  const s = chart.settings;
  const tm = chart.time;
  const labelKey = ayanamsaLabelKey(chart.ayanamsa.mode);
  const zoneFlags = [
    tm.source === 'manual' ? t('settings.manual') : null,
    tm.isHistorical ? t('settings.historical') : null,
    tm.isDst ? t('settings.dst') : null,
  ].filter(Boolean);
  const rows: [string, string][] = [
    [
      t('form.ayanamsa'),
      t('settings.ayanamsaValue', {
        name: labelKey ? t(labelKey) : chart.ayanamsa.name,
        value: formatDms(chart.ayanamsa.value),
      }),
    ],
    [t('form.method'), t(`method.${s.panchangamMethod}`)],
    [t('form.system'), t(`system.${s.system}`)],
    [t('form.node'), t(`node.${s.nodeType}`)],
    [
      t('settings.zone'),
      t('settings.zoneValue', { zone: tm.zoneId, offset: formatOffset(tm.offsetMinutes) }) +
        (zoneFlags.length ? ` (${zoneFlags.join(', ')})` : ''),
    ],
    [t('settings.coordinates'), formatCoordinates(chart.input.place.latitude, chart.input.place.longitude)],
    [t('settings.sunrise'), t(`sunrise.${s.sunriseMode}`)],
    [t('settings.tamilMonthRule'), t(`rule.${s.tamilMonthDayOneRule}`)],
    [t('settings.dasaYear'), t('settings.daysValue', { days: s.dasaYearDays })],
    [t('settings.ephemeris'), t(`ephemeris.${chart.ephemerisSource}`)],
  ];
  return (
    <section className="settings-used" aria-labelledby="settings-used-h">
      <h2 id="settings-used-h">{t('settings.title')}</h2>
      <table className="data kv">
        <tbody>
          {rows.map(([k, v]) => (
            <tr key={k}>
              <th scope="row">{k}</th>
              <td>{v}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
