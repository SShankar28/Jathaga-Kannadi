/**
 * ValidationSheet.tsx – the printable astrologer review sheet (see sheetRows.ts for the rows).
 * Birth details and settings so the chart can be recomputed, short instructions, one numbered row per
 * result with Agree / Partly / Disagree boxes and room for notes, then the reviewer's sign-off.
 * The person's name is left out on purpose: the sheet is meant to be handed to someone else.
 */
import { useMemo } from 'react';
import type { Ephemeris } from '../engine/ephemeris';
import type { Chart } from '../engine/types';
import type { Finding } from '../rules/chartView';
import { SettingsUsed } from '../ui/components/SettingsUsed';
import { formatJdDate, formatLocalInput, formatUtcGmt } from '../ui/format';
import { useI18n } from '../ui/i18nContext';
import { PrintFrame } from './PrintView';
import { buildValidationSheet, SHEET_SECTIONS } from './sheetRows';

export function ValidationSheet({ chart, eph, nowJd }: { chart: Chart; eph: Ephemeris; nowJd: number }) {
  const { t, lang } = useI18n();
  const rows = useMemo(
    () => buildValidationSheet(chart, eph, (jd) => formatJdDate(jd, chart.time), nowJd),
    [chart, eph, nowJd],
  );
  const say = (f: Finding) =>
    t(f.key, {
      ...f.nums,
      ...f.raw,
      ...Object.fromEntries(Object.entries(f.terms ?? {}).map(([k, v]) => [k, t(v)])),
    });
  const { input } = chart;
  const { date, time } = formatLocalInput(lang, input.local);
  const p = input.place;

  return (
    <PrintFrame>
      <section className="print-section first sheet">
        <h1>{t('sheet.title')}</h1>
        <p>{t('sheet.purpose')}</p>
        <dl className="sheet-birth">
          <dt>{t('sheet.born')}</dt>
          <dd>
            {date}, {time} · {t(input.gender === 'male' ? 'form.male' : 'form.female')}
          </dd>
          <dt>{t('sheet.place')}</dt>
          <dd>
            {p.name} ({p.latitude.toFixed(4)}°, {p.longitude.toFixed(4)}°,{' '}
            {formatUtcGmt(chart.time.offsetMinutes)} · {p.timeZone})
          </dd>
        </dl>
        <SettingsUsed chart={chart} />
        <h2>{t('sheet.howTo')}</h2>
        <ol className="sheet-howto">
          <li>{t('sheet.howTo1')}</li>
          <li>{t('sheet.howTo2')}</li>
          <li>{t('sheet.howTo3')}</li>
        </ol>
      </section>

      {SHEET_SECTIONS.map((section) => {
        const list = rows.filter((r) => r.section === section);
        if (!list.length) return null;
        return (
          <section key={section} className="print-section sheet">
            <h2>{t(`sheet.section.${section}`)}</h2>
            <table className="data sheet-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>{t('sheet.col.item')}</th>
                  <th>{t('sheet.col.result')}</th>
                  <th>{t('sheet.col.verdict')}</th>
                  <th>{t('sheet.col.notes')}</th>
                </tr>
              </thead>
              <tbody>
                {list.map((r) => (
                  <tr key={r.n}>
                    <td className="num">{r.n}</td>
                    <th scope="row">
                      {say(r.label)}
                      <div className="sheet-ref">{r.ref}</div>
                    </th>
                    <td>
                      <strong>{say(r.result[0])}</strong>
                      {r.result.length > 1 && (
                        <ul>
                          {r.result.slice(1).map((f, i) => (
                            <li key={i}>{say(f)}</li>
                          ))}
                        </ul>
                      )}
                    </td>
                    <td className="sheet-boxes">
                      <span>☐ {t('sheet.agree')}</span>
                      <span>☐ {t('sheet.partly')}</span>
                      <span>☐ {t('sheet.disagree')}</span>
                    </td>
                    <td className="sheet-notes" />
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        );
      })}

      <section className="print-section sheet sheet-signoff">
        <h2>{t('sheet.signoff')}</h2>
        <p>{t('sheet.overall')}</p>
        <div className="sheet-lines">
          <span>{t('sheet.reviewer')}</span>
          <span>{t('sheet.experience')}</span>
          <span>{t('sheet.method')}</span>
          <span>{t('sheet.date')}</span>
          <span>{t('sheet.signature')}</span>
        </div>
        <p className="note">{t('sheet.returnNote')}</p>
      </section>
    </PrintFrame>
  );
}
