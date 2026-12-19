/**
 * PanchangamTable.tsx – the birth panchangam as a two-column table.
 */
import type { ReactNode } from 'react';
import type { Chart, ElementWithEnd } from '../../engine/types';
import { thithiKey } from '../../i18n/t';
import { formatCivilDate, formatJdTime } from '../format';
import { useI18n } from '../i18nContext';

export function PanchangamTable({ chart }: { chart: Chart }) {
  const { t, lang } = useI18n();
  const p = chart.panchangam;
  const time = chart.time;
  const birth = time.jdUt;
  const civil = chart.input.local;
  const at = (jd: number | null) => formatJdTime(lang, jd, time, birth);
  const ends = (e: ElementWithEnd) =>
    `${t('panch.endsAt', { time: at(e.endsJdUt) })} · ${t('panch.elapsed', { pct: Math.round(e.elapsed * 100) })}`;
  const range = (k: { startJdUt: number; endJdUt: number } | null) =>
    k ? t('panch.range', { start: at(k.startJdUt), end: at(k.endJdUt) }) : '—';

  const rows: [string, ReactNode][] = [
    [t('panch.civilDate'), `${formatCivilDate(lang, civil)} (${t(`weekday.${p.civilWeekday}`)})`],
    [
      t('panch.vaaram'),
      <>
        {t(`weekday.${p.vaaram}`)}
        {p.beforeSunrise && (
          <div className="note">
            {t('panch.beforeSunriseNote', { civil: t(`weekday.${p.civilWeekday}`) })}
          </div>
        )}
      </>,
    ],
    [
      t('panch.tamilDate'),
      t('panch.tamilDateValue', { month: t(`tamilMonth.${p.tamilMonth}`), date: p.tamilDate }),
    ],
    [t('panch.tamilYear'), t(`tamilYear.${p.tamilYear}`)],
    [t('panch.ayanam'), t(`ayanam.${p.ayanam}`)],
    [t('panch.ruthu'), t(`ruthu.${p.ruthu}`)],
    [t('panch.paksham'), t(`paksham.${p.thithi.paksham}`)],
    [
      t('panch.thithi'),
      <>
        {t(thithiKey(p.thithi.index))}
        <div className="note">{ends(p.thithi)}</div>
      </>,
    ],
    [
      t('report.nakshatram'),
      <>
        {t(`nakshatra.${p.nakshatram.index}`)} – {p.nakshatram.pada} ({t('col.starLord')}:{' '}
        {t(`planet.${p.nakshatram.lord}`)})<div className="note">{ends(p.nakshatram)}</div>
      </>,
    ],
    [
      t('panch.yogam'),
      <>
        {t(`yogam.${p.yogam.index}`)}
        <div className="note">{ends(p.yogam)}</div>
      </>,
    ],
    [
      t('panch.karanam'),
      <>
        {t(`karanam.${p.karanam.index}`)}
        <div className="note">{ends(p.karanam)}</div>
      </>,
    ],
    [t('panch.sunrise'), at(p.sunriseJdUt)],
    [t('panch.sunset'), at(p.sunsetJdUt)],
    [
      t('panch.nazhigai'),
      p.nazhigai ? t('panch.nazhigaiValue', { n: p.nazhigai.nazhigai, v: p.nazhigai.vinadi }) : '—',
    ],
    [t('panch.rahuKalam'), range(p.rahuKalam)],
    [t('panch.yamagandam'), range(p.yamagandam)],
    [t('panch.kuligai'), range(p.kuligai)],
  ];

  return (
    <>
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
      {p.notes.map((n) => (
        <p key={n} className="note">
          {t(n)}
        </p>
      ))}
    </>
  );
}
