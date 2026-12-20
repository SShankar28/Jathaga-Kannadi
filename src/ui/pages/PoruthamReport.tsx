/**
 * PoruthamReport.tsx – the 10-porutham result: red Rajju/Vedhai banners first, both people's Moon
 * placements, total and verdict, the table with a "Why?" line per porutham, the same-star notice,
 * both people's doshams, the checks beyond the star match (overlays, Ezharai Sani timing, Moon-element
 * style, what each may like; src/rules/porutham/beyond.ts), settings used and the disclaimer.
 */
import { useMemo } from 'react';
import { computeChart } from '../../engine/chart';
import type { Ephemeris } from '../../engine/ephemeris';
import type { BirthInput, Chart, Settings } from '../../engine/types';
import { poruthamFileName } from '../../report/fileName';
import { PrintFrame } from '../../report/PrintView';
import { usePrint } from '../../report/usePrint';
import { computeDoshams, hasSevvai, type DoshamResult } from '../../rules/doshams/detect';
import { overlays, partnerLikes, saturnOverlap, styleFit, type Overlay } from '../../rules/porutham/beyond';
import { scorePorutham, type PoruthamResult } from '../../rules/porutham/scoring';
import { DoshamList } from '../components/DoshamList';
import { Disclaimer } from '../components/Disclaimer';
import { SettingsUsed } from '../components/SettingsUsed';
import { formatJdDate, formatLocalInput } from '../format';
import { useI18n } from '../i18nContext';
import { placeLabel } from '../places';

interface Props {
  bride: BirthInput;
  groom: BirthInput;
  settings: Settings;
  eph: Ephemeris;
  nowJd: number;
  onEditBride: () => void;
  onEditGroom: () => void;
  onStartAgain: () => void;
}

type Computed =
  | {
      bride: Chart;
      groom: Chart;
      result: PoruthamResult;
      brideDoshams: DoshamResult[];
      groomDoshams: DoshamResult[];
      overlays: Overlay[];
      saturn: [number, number][];
    }
  | { error: string };

function moonOf(chart: Chart) {
  const moon = chart.planets.find((p) => p.id === 'Moon')!;
  return { star: moon.nakshatra, rasi: moon.rasi, pada: moon.pada };
}

export function PoruthamReport({
  bride,
  groom,
  settings,
  eph,
  nowJd,
  onEditBride,
  onEditGroom,
  onStartAgain,
}: Props) {
  const { t } = useI18n();
  const { printing, print } = usePrint();
  const computed = useMemo((): Computed => {
    try {
      const b = computeChart(bride, settings, eph);
      const g = computeChart(groom, settings, eph);
      return {
        bride: b,
        groom: g,
        result: scorePorutham(moonOf(b), moonOf(g)),
        brideDoshams: computeDoshams(b),
        groomDoshams: computeDoshams(g),
        overlays: overlays(b, g),
        saturn: saturnOverlap(b, g, eph, nowJd),
      };
    } catch (e) {
      return { error: e instanceof Error && e.message.includes('.') ? e.message : 'error.calculation' };
    }
  }, [bride, groom, settings, eph, nowJd]);

  if ('error' in computed) {
    return (
      <section className="card">
        <p className="error" role="alert">
          {t(computed.error)}
        </p>
        <button type="button" className="secondary" onClick={onStartAgain}>
          {t('report.startAgain')}
        </button>
      </section>
    );
  }

  return (
    <div className="report porutham-report">
      <PoruthamBody computed={computed} />

      <Disclaimer />

      <div className="actions">
        <button type="button" className="secondary" onClick={onEditBride}>
          {t('porutham.editBride')}
        </button>
        <button type="button" className="secondary" onClick={onEditGroom}>
          {t('porutham.editGroom')}
        </button>
        <button
          type="button"
          className="secondary"
          onClick={() => print(poruthamFileName(bride.name, groom.name))}
          aria-describedby="pdf-hint"
        >
          {t('report.downloadPdf')}
        </button>
        <button type="button" className="primary" onClick={onStartAgain}>
          {t('porutham.again')}
        </button>
      </div>
      <p className="note" id="pdf-hint">
        {t('print.hint')}
      </p>
      {printing && (
        <PrintFrame>
          <div className="porutham-report">
            <PoruthamBody computed={computed} print />
          </div>
        </PrintFrame>
      )}
    </div>
  );
}

type Done = Exclude<Computed, { error: string }>;

/** Everything between the title and the buttons: shared by the screen and the print view. */
function PoruthamBody({ computed, print = false }: { computed: Done; print?: boolean }) {
  const { t } = useI18n();
  const { result } = computed;
  return (
    <>
      <h2>{t('porutham.resultTitle')}</h2>

      {result.criticalFailures.map((id) => (
        <p key={id} className="banner-critical" role="alert">
          {t(`porutham.critical.${id}`)}
        </p>
      ))}

      <div className="porutham-people">
        <PersonCard roleKey="porutham.bride" chart={computed.bride} />
        <PersonCard roleKey="porutham.groom" chart={computed.groom} />
      </div>

      <section className="card porutham-score" aria-live="polite">
        <div>
          <span className="label">{t('porutham.totalLabel')}</span>
          <span className="big-number">{t('porutham.passes', { n: result.passes })}</span>
          <span className="muted">{t('porutham.mainFive', { n: result.mainFivePasses })}</span>
        </div>
        <div>
          <span className="label">{t('porutham.verdict')}</span>
          <span className={`band band-${result.band}`}>{t(`porutham.band.${result.band}`)}</span>
        </div>
      </section>

      {result.ekaNakshatram && (
        <section className="warning">
          <strong>{t('porutham.eka.title')}</strong>
          <p>{t(`porutham.eka.${result.ekaNakshatram}`)}</p>
        </section>
      )}

      <section className="card">
        <div className="table-scroll">
          <table className="data porutham-table">
            <thead>
              <tr>
                <th>{t('porutham.col.porutham')}</th>
                <th>{t('porutham.col.score')}</th>
                <th>{t('porutham.col.why')}</th>
              </tr>
            </thead>
            <tbody>
              {result.rows.map((row) => (
                <tr key={row.id} className={row.critical ? 'critical' : undefined}>
                  <th scope="row">{t(`porutham.${row.id}`)}</th>
                  <td className={`score score-${String(row.score).replace('.', '')}`}>
                    {t(`porutham.score.${row.score}`)} ({row.score})
                  </td>
                  <td>
                    {t('porutham.why', {
                      bride: row.bride.map((k) => t(k)).join(' · '),
                      groom: row.groom.map((k) => t(k)).join(' · '),
                      count: row.count === undefined ? '' : t('porutham.count', { n: row.count }),
                      reason: t(row.reasonKey),
                    })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="note">{t('porutham.tablesPending')}</p>
      </section>

      <section
        className={print ? 'card print-section' : 'card'}
        aria-labelledby={print ? undefined : 'both-doshams-h'}
      >
        <h3 id={print ? undefined : 'both-doshams-h'}>{t('porutham.doshamsTitle')}</h3>
        <p className="note">{t('dosham.intro')}</p>
        <SevvaiNote bride={computed.brideDoshams} groom={computed.groomDoshams} />
        <div className="porutham-people">
          <div>
            <h4>{t('porutham.bride')}</h4>
            <DoshamList
              results={computed.brideDoshams}
              idPrefix={print ? 'print-bride' : 'bride'}
              print={print}
            />
          </div>
          <div>
            <h4>{t('porutham.groom')}</h4>
            <DoshamList
              results={computed.groomDoshams}
              idPrefix={print ? 'print-groom' : 'groom'}
              print={print}
            />
          </div>
        </div>
      </section>

      <Beyond computed={computed} print={print} />

      {print ? (
        <section className="print-section">
          <h3>{t('porutham.bride')}</h3>
          <SettingsUsed chart={computed.bride} />
          <h3>{t('porutham.groom')}</h3>
          <SettingsUsed chart={computed.groom} />
        </section>
      ) : (
        <details className="card">
          <summary>{t('settings.title')}</summary>
          <h3>{t('porutham.bride')}</h3>
          <SettingsUsed chart={computed.bride} />
          <h3>{t('porutham.groom')}</h3>
          <SettingsUsed chart={computed.groom} />
        </details>
      )}
    </>
  );
}

function PersonCard({ roleKey, chart }: { roleKey: string; chart: Chart }) {
  const { t, lang } = useI18n();
  const moon = chart.planets.find((p) => p.id === 'Moon')!;
  const { date, time } = formatLocalInput(lang, chart.input.local);
  return (
    <section className="card person">
      <h3>
        {t(roleKey)}
        {chart.input.name ? `: ${chart.input.name}` : ''}
      </h3>
      <p className="note">
        {date}, {time}, {placeLabel(chart.input.place)}
      </p>
      <dl>
        <dt>{t('report.nakshatram')}</dt>
        <dd>
          {t(`nakshatra.${moon.nakshatra}`)} – {moon.pada}
        </dd>
        <dt>{t('report.rasi')}</dt>
        <dd>{t(`rasi.${moon.rasi}`)}</dd>
        <dt>{t('report.lagnam')}</dt>
        <dd>{t(`rasi.${chart.lagna.rasi}`)}</dd>
      </dl>
    </section>
  );
}

function SevvaiNote({ bride, groom }: { bride: DoshamResult[]; groom: DoshamResult[] }) {
  const { t } = useI18n();
  const b = hasSevvai(bride);
  const g = hasSevvai(groom);
  if (b && g) return <p className="warning soft">{t('porutham.sevvaiBoth')}</p>;
  if (b || g) return <p className="warning soft">{t('porutham.sevvaiOne')}</p>;
  return null;
}

/** Matching beyond the star porutham, written as short paragraphs. */
function Beyond({ computed, print }: { computed: Done; print: boolean }) {
  const { t } = useI18n();
  const { bride, groom } = computed;
  const style = styleFit(bride, groom);
  const timeUnknown = bride.input.timeSource === 'unknown' || groom.input.timeSource === 'unknown';
  const date = (jd: number) => formatJdDate(jd, bride.time);
  const likes = (roleKey: string, chart: Chart) => {
    const l = partnerLikes(chart);
    return (
      <div>
        <h4>{t(roleKey)}</h4>
        <p className="pred-detail">
          {t(`match.likes.venus.${l.venus}`)} {t(`match.needs.moon.${l.moon}`)}
        </p>
      </div>
    );
  };
  return (
    <section
      className={print ? 'card print-section' : 'card'}
      aria-labelledby={print ? undefined : 'beyond-h'}
    >
      <h3 id={print ? undefined : 'beyond-h'}>{t('match.beyond.title')}</h3>
      <p className="note">{t('match.beyond.intro')}</p>

      <h4>{t('match.overlay.title')}</h4>
      <p className="pred-detail">
        {computed.overlays.length
          ? computed.overlays.map((o) => t(`match.overlay.${o}`)).join(' ')
          : t('match.overlay.none')}{' '}
        {timeUnknown && t('match.overlay.timeNote')}
      </p>

      <h4>{t('match.saturn.title')}</h4>
      <p className="pred-detail">
        {computed.saturn.length
          ? t('match.saturn.overlap', {
              spans: computed.saturn
                .map(([a, b]) => t('pred.timing.dates', { start: date(a), end: date(b) }))
                .join('; '),
            })
          : t('match.saturn.apart')}
      </p>

      <h4>{t('match.style.title')}</h4>
      <p className="pred-detail">
        {'same' in style
          ? t('match.style.same', { element: t(`temp.value.${style.same}`) })
          : t(`match.style.${style.pair}`)}
      </p>

      <h4>{t('match.likes.title')}</h4>
      <div className="porutham-people">
        {likes('porutham.bride', bride)}
        {likes('porutham.groom', groom)}
      </div>
      <p className="note">{t('match.likes.respect')}</p>
      <p>
        <strong>{t('match.closing')}</strong>
      </p>
    </section>
  );
}
