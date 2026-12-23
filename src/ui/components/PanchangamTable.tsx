/**
 * PanchangamTable.tsx – a panchangam as a two-column table: the birth panchangam of a chart, or any
 * day's panchangam (the daily rasi palan page) through PanchangamRows.
 */
import type { ReactNode } from 'react';
import nakshatraData from '../../data/nakshatras.json';
import tables from '../../data/panchangamTables.json';
import { rasiOf } from '../../engine/math';
import { gowriGood, gowriRow, horaiLord } from '../../engine/panchangam';
import type { Chart, ElementWithEnd, LocalDateTime, Panchangam, TimeResolution } from '../../engine/types';
import { thithiKey } from '../../i18n/t';
import goodDayTables from '../../rules/muhurtham/goodDays.json';
import { gowriAndHorai, nokkuOf, soolamOf } from '../../rules/muhurtham/goodDays';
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

  const moonRasi = Math.floor((p.nakshatram.index * 4 + p.nakshatram.pada - 1) / 9);
  // Chandrashtamam: the Moon in the 8th from the janma rasi. On a day, whose janma rasi that is.
  const chandrashtamam = (moonRasi + (day ? 5 : 7)) % 12;
  const thithiNo = p.thithi.index % 15;
  const soonya = tables.thithiSoonya[thithiNo];
  const hour = gowriAndHorai(day ? (p.sunriseJdUt ?? birth) : birth, p);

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
        {t(thithiKey(p.thithi.index))} ({t(`thithiGroup.${tables.thithiGroups[thithiNo % 5]}`)})
        <div className="note">{ends(p.thithi)}</div>
        {soonya.length > 0 && (
          <div className="note">
            {t('panch.soonya', { rasis: soonya.map((r) => t(`rasiShort.${r}`)).join(', ') })}
          </div>
        )}
      </>,
    ],
    [
      t(day ? 'panch.nakshatram' : 'report.nakshatram'),
      <>
        {t(`nakshatra.${p.nakshatram.index}`)} – {p.nakshatram.pada} ({t('col.starLord')}:{' '}
        {t(`planet.${p.nakshatram.lord}`)})<div className="note">{ends(p.nakshatram)}</div>
        <div className="note">
          {t(`good.nokku.${nokkuOf(p.nakshatram.index)}`)}
          {goodDayTables.amirthaSiddhi[p.vaaram] === p.nakshatram.index && ` · ${t('good.support.amirtha')}`}
        </div>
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
    [t('panch.soolam'), t(`good.direction.${soolamOf(p.vaaram)}`)],
    [
      t(day ? 'panch.gowriSunrise' : 'panch.gowri'),
      hour ? t('good.hour', { gowri: t(`gowri.${hour.gowri}`), horai: t(`planet.${hour.horai}`) }) : '—',
    ],
    [t(day ? 'panch.chandrashtamamDay' : 'panch.chandrashtamam'), t(`rasi.${chandrashtamam}`)],
    ...(day
      ? []
      : ([
          [t('panch.deity'), t(`deity.${p.nakshatram.index}`)],
          [t('panch.namingLetter'), nakshatraData.namingLetters[p.nakshatram.index][p.nakshatram.pada - 1]],
          [t('panch.mandhi'), p.mandhi === null ? '—' : t(`rasi.${rasiOf(p.mandhi)}`)],
        ] as [string, ReactNode][])),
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
      <GowriTable p={p} time={time} />
    </>
  );
}

/** The day's Gowri slots, by day and night, and the horai lords of the daytime hours. */
function GowriTable({ p, time }: { p: Panchangam; time: TimeResolution }) {
  const { t, lang } = useI18n();
  const { sunriseJdUt: rise, sunsetJdUt: set, nextSunriseJdUt: next, vaaram } = p;
  if (rise === null || set === null || next === null) return null;
  const at = (jd: number) => formatJdTime(lang, jd, time);
  const slot = (from: number, to: number, i: number) =>
    `${at(from + (i * (to - from)) / 8)} – ${at(from + ((i + 1) * (to - from)) / 8)}`;
  const name = (n: string) => <span className={gowriGood(n) ? 'tag good' : 'tag'}>{t(`gowri.${n}`)}</span>;
  const dayRow = gowriRow(vaaram, 'day');
  const nightRow = gowriRow(vaaram, 'night');
  return (
    <details>
      <summary>{t('panch.gowriTitle')}</summary>
      <div className="table-scroll">
        <table className="data">
          <thead>
            <tr>
              <th>{t('panch.gowriDay')}</th>
              <th />
              <th>{t('panch.gowriNight')}</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {dayRow.map((d, i) => (
              <tr key={i}>
                <td>{slot(rise, set, i)}</td>
                <td>{name(d)}</td>
                <td>{slot(set, next, i)}</td>
                <td>{name(nightRow[i])}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="note">
        {t('panch.horai', {
          list: Array.from(
            { length: 12 },
            (_, i) => `${at(rise + i / 24)} ${t(`planet.${horaiLord(vaaram, i)}`)}`,
          ).join(' · '),
        })}
      </p>
    </details>
  );
}
