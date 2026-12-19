/**
 * DasaTable.tsx – Vimshottari mahadasa → bhukti → antharam, with the period running today highlighted.
 * "Today" comes from the clock passed in by the page (the engine itself never reads the clock).
 */
import { useState } from 'react';
import { runningPeriods } from '../../engine/dasa/vimshottari';
import type { Chart, DasaPeriod } from '../../engine/types';
import { formatJdDate } from '../format';
import { useI18n } from '../i18nContext';

export function balanceParts(balanceYears: number, yearDays: number): { y: number; m: number; d: number } {
  const y = Math.floor(balanceYears);
  const remDays = (balanceYears - y) * yearDays;
  const monthDays = yearDays / 12;
  const m = Math.floor(remDays / monthDays);
  const d = Math.floor(remDays - m * monthDays);
  return { y, m, d };
}

export function DasaTable({ chart, nowJd }: { chart: Chart; nowJd: number }) {
  const { t } = useI18n();
  const dasa = chart.vimshottari;
  const running = new Set(runningPeriods(dasa, nowJd));
  const [openMaha, setOpenMaha] = useState<number | null>(() => {
    const i = dasa.mahadasas.findIndex((m) => running.has(m));
    return i >= 0 ? i : 0;
  });
  const [openBhukti, setOpenBhukti] = useState<string | null>(null);
  const date = (jd: number) => formatJdDate(jd, chart.time);
  const bal = balanceParts(dasa.balanceYears, dasa.yearDays);

  const row = (
    p: DasaPeriod,
    level: string,
    key: string,
    toggle?: { open: boolean; onClick: () => void; label: string },
  ) => (
    <tr key={key} className={`${level}${running.has(p) ? ' running' : ''}`}>
      <th scope="row">
        {t(`planet.${p.lord}`)}
        {running.has(p) && <span className="badge">{t('dasa.running')}</span>}
      </th>
      <td className="num">{date(p.startJdUt)}</td>
      <td className="num">{date(p.endJdUt)}</td>
      <td>
        {toggle && (
          <button type="button" className="link" aria-expanded={toggle.open} onClick={toggle.onClick}>
            {toggle.open ? t('dasa.hide') : toggle.label}
          </button>
        )}
      </td>
    </tr>
  );

  return (
    <>
      <p>
        {t('dasa.balance', { lord: t(`planet.${dasa.birthLord}`), y: bal.y, m: bal.m, d: bal.d })}
        <br />
        <span className="note">{t('dasa.yearNote', { days: dasa.yearDays })}</span>
      </p>
      <div className="table-scroll">
        <table className="data dasa">
          <thead>
            <tr>
              <th>
                {t('dasa.mahadasa')} / {t('dasa.bhukti')} / {t('dasa.antharam')}
              </th>
              <th>{t('dasa.start')}</th>
              <th>{t('dasa.end')}</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {dasa.mahadasas.flatMap((m, mi) => {
              const mOpen = openMaha === mi;
              const out = [
                row(m, 'maha', `m${mi}`, {
                  open: mOpen,
                  onClick: () => setOpenMaha(mOpen ? null : mi),
                  label: t('dasa.showBhuktis'),
                }),
              ];
              if (mOpen) {
                m.children!.forEach((b, bi) => {
                  const key = `${mi}.${bi}`;
                  const bOpen = openBhukti === key;
                  out.push(
                    row(b, 'bhukti', `b${key}`, {
                      open: bOpen,
                      onClick: () => setOpenBhukti(bOpen ? null : key),
                      label: t('dasa.showAntharams'),
                    }),
                  );
                  if (bOpen) b.children!.forEach((a, ai) => out.push(row(a, 'antharam', `a${key}.${ai}`)));
                });
              }
              return out;
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}
