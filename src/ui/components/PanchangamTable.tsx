/**
 * PanchangamTable.tsx – a panchangam as a two-column table: the birth panchangam of a chart, or any
 * day's panchangam (the daily rasi palan page) through PanchangamRows.
 */
import type { ReactNode } from 'react';
import type { Chart, ElementWithEnd, LocalDateTime, Panchangam, TimeResolution } from '../../engine/types';
import { thithiKey } from '../../i18n/t';
import { formatCivilDate, formatJdTime } from '../format';
import { useI18n } from '../i18nContext';

export function PanchangamTable({ chart }: { chart: Chart }) {
  return <PanchangamRows p={chart.panchangam} time={chart.time} civil={chart.input.local} />;
}

/** The panchangam `p` worked out at `time` (its jdUt is the moment; `civil` its local date). */
export function PanchangamRows({
  p,
  time,
  civil,
  day,
}: {
  p: Panchangam;
  time: TimeResolution;
  civil: Pick<LocalDateTime, 'year' | 'month' | 'day'>;
  /** A day's panchangam read at sunrise (rasi palan), not a birth: no birth wording, no nazhigai. */
  day?: boolean;
}) {
  const { t, lang } = useI18n();
  const birth = time.jdUt;
  const at = (jd: number | null) => formatJdTime(lang, jd, time, birth);
  const ends = (e: ElementWithEnd) =>
    `${t('panch.endsAt', { time: at(e.endsJdUt) })} · ${t(day ? 'panch.elapsedSunrise' : 'panch.elapsed', { pct: Math.round(e.elapsed * 100) })}`;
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
      t(day ? 'panch.nakshatram' : 'report.nakshatram'),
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
    ...(day
      ? []
      : ([
          [
            t('panch.nazhigai'),
            p.nazhigai ? t('panch.nazhigaiValue', { n: p.nazhigai.nazhigai, v: p.nazhigai.vinadi }) : '—',
          ],
        ] as [string, ReactNode][])),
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
