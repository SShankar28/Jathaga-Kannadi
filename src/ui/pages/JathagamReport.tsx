/**
 * JathagamReport.tsx – the on-screen jathagam: summary card, tabs (Charts · Panchangam · Planets · Dasa,
 * later phases shown as "coming"), boundary warning, "Settings used", disclaimer, Start again.
 * Changing a setting here recalculates instantly; changing language only re-renders.
 */
import { useMemo, useState } from 'react';
import { computeChart } from '../../engine/chart';
import { runningPeriods } from '../../engine/dasa/vimshottari';
import type { Ephemeris } from '../../engine/ephemeris';
import type { BirthInput, Chart, PlanetId, Settings } from '../../engine/types';
import { jathagamFileName, reviewFileName } from '../../report/fileName';
import { JathagamPrint } from '../../report/PrintView';
import { usePrint } from '../../report/usePrint';
import { ValidationSheet } from '../../report/ValidationSheet';
import { computeDoshams } from '../../rules/doshams/detect';
import { computeYogams } from '../../rules/yogams/detect';
import { DasaSystems } from '../components/OtherDasas';
import { VargaCharts } from '../components/VargaCharts';
import { DoshamList } from '../components/DoshamList';
import { KpView } from '../components/KpView';
import { GocharaView } from '../components/GocharaView';
import { GuidanceView } from '../components/GuidanceView';
import { PredictionsView } from '../components/PredictionsView';
import { YogamList } from '../components/YogamList';
import { Disclaimer } from '../components/Disclaimer';
import { PanchangamTable } from '../components/PanchangamTable';
import { PlanetTable } from '../components/PlanetTable';
import { SettingsPanel } from '../components/SettingsPanel';
import { SettingsUsed } from '../components/SettingsUsed';
import { SouthIndianChart } from '../components/SouthIndianChart';
import { StrengthView } from '../components/StrengthView';
import { formatLocalInput } from '../format';
import { useI18n } from '../i18nContext';
import { placeLabel } from '../places';

type Tab =
  | 'charts'
  | 'panchangam'
  | 'planets'
  | 'strength'
  | 'dasa'
  | 'doshams'
  | 'predictions'
  | 'guidance'
  | 'kp'
  | 'gochara';
const TABS: { id: Tab; phase?: number }[] = [
  { id: 'charts' },
  { id: 'panchangam' },
  { id: 'planets' },
  { id: 'strength' },
  { id: 'dasa' },
  { id: 'doshams' },
  { id: 'predictions' },
  { id: 'guidance' },
  { id: 'kp' },
  { id: 'gochara' },
];
const OUTER: PlanetId[] = ['Uranus', 'Neptune', 'Pluto'];

interface Props {
  input: BirthInput;
  settings: Settings;
  onSettingsChange: (s: Settings) => void;
  eph: Ephemeris;
  nowJd: number;
  ayanamsaNames: Record<number, string>;
  onStartAgain: () => void;
}

export function JathagamReport({
  input,
  settings,
  onSettingsChange,
  eph,
  nowJd,
  ayanamsaNames,
  onStartAgain,
}: Props) {
  const { t } = useI18n();
  const [tab, setTab] = useState<Tab>('charts');
  const [showDegrees, setShowDegrees] = useState(false);
  const [showOuter, setShowOuter] = useState(false);
  const { printing, print } = usePrint();
  /** Which printout: the full jathagam, or the astrologer review sheet. */
  const [printSheet, setPrintSheet] = useState(false);

  const result = useMemo((): { chart: Chart } | { error: string } => {
    try {
      return { chart: computeChart(input, settings, eph) };
    } catch (e) {
      const key = e instanceof Error && e.message.includes('.') ? e.message : 'error.calculation';
      return { error: key };
    }
  }, [input, settings, eph]);

  if ('error' in result) {
    return (
      <section className="card">
        <p className="error" role="alert">
          {t(result.error)}
        </p>
        <button type="button" className="secondary" onClick={onStartAgain}>
          {t('report.startAgain')}
        </button>
      </section>
    );
  }
  const chart = result.chart;
  const hidden = showOuter ? [] : OUTER;

  return (
    <div className="report">
      <SummaryCard chart={chart} nowJd={nowJd} />

      {(chart.sensitivity.lagnaRasi || chart.sensitivity.moonPada || chart.sensitivity.navamsaLagna) && (
        <p className="warning soft">
          <strong>{t('report.sensitive')}</strong>{' '}
          {t('report.sensitiveDetail', {
            items: (['lagnaRasi', 'moonPada', 'navamsaLagna'] as const)
              .filter((k) => chart.sensitivity[k])
              .map((k) => t(`sens.${k}`))
              .join(', '),
          })}
        </p>
      )}
      {chart.time.warnings.map((w) => (
        <p key={w} className="warning soft">
          {t(w)}
        </p>
      ))}
      {chart.ephemerisSource === 'moshier' && <p className="note">{t('report.moshierNote')}</p>}

      <div className="tabs" role="tablist" aria-label={t('report.titleNoName')}>
        {TABS.map(({ id }) => (
          <button
            key={id}
            type="button"
            role="tab"
            id={`tab-${id}`}
            aria-selected={tab === id}
            aria-controls={`panel-${id}`}
            className={tab === id ? 'active' : undefined}
            onClick={() => setTab(id)}
          >
            {t(`report.tab.${id}`)}
          </button>
        ))}
      </div>

      <section className="card tab-panel" role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`}>
        {tab === 'charts' && (
          <>
            <div className="toggles">
              <label>
                <input
                  type="checkbox"
                  checked={showDegrees}
                  onChange={(e) => setShowDegrees(e.target.checked)}
                />{' '}
                {t('report.showDegrees')}
              </label>
              <label>
                <input type="checkbox" checked={showOuter} onChange={(e) => setShowOuter(e.target.checked)} />{' '}
                {t('report.showOuter')}
              </label>
            </div>
            <div className="charts">
              <SouthIndianChart
                titleKey="chart.rasi"
                squares={chart.rasiChart}
                planets={chart.planets}
                showDegrees={showDegrees}
                hidden={hidden}
              />
              <SouthIndianChart
                titleKey="chart.navamsa"
                squares={chart.navamsaChart}
                planets={chart.planets}
                showDegrees={false}
                hidden={hidden}
              />
            </div>
            <VargaCharts chart={chart} eph={eph} hidden={hidden} />
          </>
        )}
        {tab === 'panchangam' && <PanchangamTable chart={chart} />}
        {tab === 'planets' && (
          <>
            <div className="toggles">
              <label>
                <input type="checkbox" checked={showOuter} onChange={(e) => setShowOuter(e.target.checked)} />{' '}
                {t('report.showOuter')}
              </label>
            </div>
            <PlanetTable chart={chart} showOuter={showOuter} />
          </>
        )}
        {tab === 'strength' && <StrengthView chart={chart} eph={eph} />}
        {tab === 'dasa' && <DasaSystems chart={chart} nowJd={nowJd} />}
        {tab === 'doshams' && (
          <>
            <p className="note">{t('dosham.intro')}</p>
            <DoshamList results={computeDoshams(chart)} idPrefix="native" />
            <h3>{t('yogam.title')}</h3>
            <p className="note">{t('yogam.intro')}</p>
            <YogamList results={computeYogams(chart)} idPrefix="native" />
          </>
        )}
        {tab === 'predictions' && <PredictionsView chart={chart} eph={eph} nowJd={nowJd} />}
        {tab === 'guidance' && <GuidanceView chart={chart} eph={eph} nowJd={nowJd} />}
        {tab === 'kp' && <KpView chart={chart} eph={eph} />}
        {tab === 'gochara' && <GocharaView chart={chart} eph={eph} nowJd={nowJd} />}
        {TABS.find((x) => x.id === tab)?.phase && (
          <p className="note">{t('report.comingPhase', { n: TABS.find((x) => x.id === tab)!.phase! })}</p>
        )}
      </section>

      <details className="card advanced">
        <summary>{t('form.advanced')}</summary>
        <SettingsPanel settings={settings} onChange={onSettingsChange} ayanamsaNames={ayanamsaNames} />
      </details>

      <SettingsUsed chart={chart} />
      <Disclaimer />

      <div className="actions">
        <button
          type="button"
          className="secondary"
          onClick={() => {
            setPrintSheet(false);
            print(jathagamFileName(input.name, input.local));
          }}
          aria-describedby="pdf-hint"
        >
          {t('report.downloadPdf')}
        </button>
        <button
          type="button"
          className="secondary"
          onClick={() => {
            setPrintSheet(true);
            print(reviewFileName(input.local));
          }}
          aria-describedby="sheet-hint"
        >
          {t('sheet.button')}
        </button>
        <button type="button" className="primary" onClick={onStartAgain}>
          {t('report.startAgain')}
        </button>
      </div>
      <p className="note" id="pdf-hint">
        {t('print.hint')}
      </p>
      <p className="note" id="sheet-hint">
        {t('sheet.hint')}
      </p>
      {printing && printSheet && <ValidationSheet chart={chart} eph={eph} nowJd={nowJd} />}
      {printing && !printSheet && (
        <JathagamPrint
          chart={chart}
          nowJd={nowJd}
          cover={<SummaryCard chart={chart} nowJd={nowJd} />}
          predictions={<PredictionsView chart={chart} eph={eph} nowJd={nowJd} print />}
          guidance={<GuidanceView chart={chart} eph={eph} nowJd={nowJd} print />}
          kp={<KpView chart={chart} eph={eph} />}
          gochara={<GocharaView chart={chart} eph={eph} nowJd={nowJd} print />}
          strength={<StrengthView chart={chart} eph={eph} />}
        />
      )}
    </div>
  );
}

function SummaryCard({ chart, nowJd }: { chart: Chart; nowJd: number }) {
  const { t, lang } = useI18n();
  const moon = chart.planets.find((p) => p.id === 'Moon')!;
  const { date, time } = formatLocalInput(lang, chart.input.local);
  const running = runningPeriods(chart.vimshottari, nowJd);
  const name = chart.input.name;
  return (
    <section className="card summary" aria-labelledby="summary-h">
      <h2 id="summary-h">{name ? t('report.title', { name }) : t('report.titleNoName')}</h2>
      <dl>
        <div>
          <dt>{t('report.born')}</dt>
          <dd>
            {date}, {time}, {placeLabel(chart.input.place)} · {t(`form.${chart.input.gender}`)}
          </dd>
        </div>
        <div>
          <dt>{t('report.lagnam')}</dt>
          <dd>{t(`rasi.${chart.lagna.rasi}`)}</dd>
        </div>
        <div>
          <dt>{t('report.rasi')}</dt>
          <dd>{t(`rasi.${moon.rasi}`)}</dd>
        </div>
        <div>
          <dt>{t('report.nakshatram')}</dt>
          <dd>
            {t(`nakshatra.${moon.nakshatra}`)} – {moon.pada}
          </dd>
        </div>
        {running.length >= 2 && (
          <div>
            <dt>{t('report.currentDasa')}</dt>
            <dd>
              {t(`planet.${running[0].lord}`)} / {t(`planet.${running[1].lord}`)}
            </dd>
          </div>
        )}
      </dl>
    </section>
  );
}
