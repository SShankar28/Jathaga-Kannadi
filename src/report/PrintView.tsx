/**
 * PrintView.tsx – the full jathagam as it is printed / saved as PDF (build spec §10), in the
 * selected language: cover, Rasi and Navamsa charts, panchangam, planets, dasa (mahadasa + bhukti),
 * Ashtakavarga and bhava chart, doshams and yogams, predictions, KP, gochara, then settings used and the full disclaimer. A footer with the short disclaimer
 * and the site address repeats on every page.
 */
import type { ReactNode } from 'react';
import { runningPeriods } from '../engine/dasa/vimshottari';
import type { Chart, PlanetId } from '../engine/types';
import { computeDoshams } from '../rules/doshams/detect';
import { computeYogams } from '../rules/yogams/detect';
import { balanceParts } from '../ui/components/DasaTable';
import { Disclaimer } from '../ui/components/Disclaimer';
import { DoshamList } from '../ui/components/DoshamList';
import { PanchangamTable } from '../ui/components/PanchangamTable';
import { PlanetTable } from '../ui/components/PlanetTable';
import { SettingsUsed } from '../ui/components/SettingsUsed';
import { SouthIndianChart } from '../ui/components/SouthIndianChart';
import { YogamList } from '../ui/components/YogamList';
import { formatJdDate } from '../ui/format';
import { useI18n } from '../ui/i18nContext';
import { PrintPortal } from './usePrint';
import './print.css';

const OUTER: PlanetId[] = ['Uranus', 'Neptune', 'Pluto'];

/** The address of this site (no birth data is ever in the URL). */
function siteAddress(): string {
  return `${window.location.host}${window.location.pathname}`.replace(/\/$/, '');
}

/** Brand at the top, the content, the full disclaimer, and the footer repeated on every page. */
export function PrintFrame({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  return (
    <PrintPortal>
      <div className="print-brand">
        <span className="brand-ta">ஜாதக கண்ணாடி</span>
        <span>Jathaga Kannadi</span>
      </div>
      {children}
      <Disclaimer />
      <footer className="print-footer">
        {t('disclaimer.short')} · {siteAddress()}
      </footer>
    </PrintPortal>
  );
}

export function JathagamPrint({
  chart,
  nowJd,
  cover,
  kp,
  strength,
  predictions,
  guidance,
  gochara,
}: {
  chart: Chart;
  nowJd: number;
  cover: ReactNode;
  /** The KP section (needs the ephemeris, so the report page renders it). */
  kp?: ReactNode;
  /** Ashtakavarga and bhava chart (needs the ephemeris too). */
  strength?: ReactNode;
  /** Predictions (needs the ephemeris for transits). */
  predictions?: ReactNode;
  guidance?: ReactNode;
  /** Gochara on the print date (needs the ephemeris). */
  gochara?: ReactNode;
}) {
  const { t } = useI18n();
  const timeUnknown = chart.input.timeSource === 'unknown';
  return (
    <PrintFrame>
      <section className="print-section first print-cover">
        {cover}
        <p className="note">{t('print.prepared', { date: formatJdDate(nowJd, chart.time) })}</p>
      </section>

      <section className="print-section">
        <h2>{t('report.tab.charts')}</h2>
        {!timeUnknown && (
          <div className="print-charts">
            <figure>
              <SouthIndianChart
                titleKey="chart.rasi"
                squares={chart.rasiChart}
                planets={chart.planets}
                showDegrees={false}
                hidden={OUTER}
              />
            </figure>
            <figure>
              <SouthIndianChart
                titleKey="chart.navamsa"
                squares={chart.navamsaChart}
                planets={chart.planets}
                showDegrees={false}
                hidden={OUTER}
              />
            </figure>
          </div>
        )}
        <h3>{t('report.tab.planets')}</h3>
        <PlanetTable chart={chart} showOuter={false} />
      </section>

      {!timeUnknown && (
        <section className="print-section">
          <h2>{t('report.tab.panchangam')}</h2>
          <PanchangamTable chart={chart} />
        </section>
      )}

      {strength && (
        <section className="print-section">
          <h2>{t('report.tab.strength')}</h2>
          {strength}
        </section>
      )}

      <section className="print-section">
        <h2>{t('report.tab.dasa')}</h2>
        <PrintDasa chart={chart} nowJd={nowJd} />
      </section>

      {!timeUnknown && (
        <section className="print-section">
          <h2>{t('report.tab.doshams')}</h2>
          <p className="note">{t('dosham.intro')}</p>
          <DoshamList results={computeDoshams(chart)} idPrefix="print" print />
          <h3>{t('yogam.title')}</h3>
          <p className="note">{t('yogam.intro')}</p>
          <YogamList results={computeYogams(chart)} idPrefix="print" print />
        </section>
      )}

      {predictions && (
        <section className="print-section">
          <h2>{t('report.tab.predictions')}</h2>
          {predictions}
        </section>
      )}

      {guidance && (
        <section className="print-section">
          <h2>{t('report.tab.guidance')}</h2>
          {guidance}
        </section>
      )}

      {kp && (
        <section className="print-section">
          <h2>{t('report.tab.kp')}</h2>
          {kp}
        </section>
      )}

      {gochara && (
        <section className="print-section">
          <h2>{t('report.tab.gochara')}</h2>
          {gochara}
        </section>
      )}

      <section className="print-section">
        <SettingsUsed chart={chart} />
      </section>
    </PrintFrame>
  );
}

/** Every mahadasa with its nine bhuktis; the periods running on the print date are highlighted. */
function PrintDasa({ chart, nowJd }: { chart: Chart; nowJd: number }) {
  const { t } = useI18n();
  const dasa = chart.vimshottari;
  const running = new Set(runningPeriods(dasa, nowJd));
  const date = (jd: number) => formatJdDate(jd, chart.time);
  const bal = balanceParts(dasa.balanceYears, dasa.yearDays);
  return (
    <>
      <p>
        {t('dasa.balance', { lord: t(`planet.${dasa.birthLord}`), y: bal.y, m: bal.m, d: bal.d })}{' '}
        <span className="note">{t('dasa.yearNote', { days: dasa.yearDays })}</span>
      </p>
      <table className="print-dasa">
        <thead>
          <tr>
            <th>
              {t('dasa.mahadasa')} / {t('dasa.bhukti')}
            </th>
            <th>{t('dasa.start')}</th>
            <th>{t('dasa.end')}</th>
          </tr>
        </thead>
        <tbody>
          {dasa.mahadasas.flatMap((m, mi) => [
            <tr key={`m${mi}`} className={`maha${running.has(m) ? ' running' : ''}`}>
              <th scope="row">{t('dasa.lordDasa', { lord: t(`planet.${m.lord}`) })}</th>
              <td>{date(m.startJdUt)}</td>
              <td>{date(m.endJdUt)}</td>
            </tr>,
            ...(m.children ?? []).map((b, bi) => (
              <tr key={`b${mi}.${bi}`} className={`bhukti${running.has(b) ? ' running' : ''}`}>
                <th scope="row">
                  {t(`planet.${m.lord}`)} – {t(`planet.${b.lord}`)}
                </th>
                <td>{date(b.startJdUt)}</td>
                <td>{date(b.endJdUt)}</td>
              </tr>
            )),
          ])}
        </tbody>
      </table>
    </>
  );
}
