/**
 * PoruthamReport.tsx – the matching result. The person reads first: the answer (suitable / with
 * caution / not advised), what needs care, both people's Moon placements, the star score and the
 * checks beyond the star match (src/rules/porutham/beyond.ts). The astrologer's details – the ten
 * poruthams with "Why?" lines, the chart comparison, dasa changes, doshams and settings – are folded
 * away on screen and printed in full.
 */
import { useMemo } from 'react';
import { computeChart } from '../../engine/chart';
import type { Ephemeris } from '../../engine/ephemeris';
import type { BirthInput, Chart, Settings } from '../../engine/types';
import { poruthamFileName } from '../../report/fileName';
import { PrintFrame } from '../../report/PrintView';
import { usePrint } from '../../report/usePrint';
import { computeDoshams, type DoshamResult, type SevvaiPlacement } from '../../rules/doshams/detect';
import { overlays, partnerLikes, saturnOverlap, styleFit, type Overlay } from '../../rules/porutham/beyond';
import chartSettings from '../../rules/porutham/chart.json';
import {
  matchCharts,
  type ChartMatch,
  type PersonMatch,
  type Warning,
} from '../../rules/porutham/chartMatch';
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
      match: ChartMatch;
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
      const result = scorePorutham(moonOf(b), moonOf(g));
      return {
        bride: b,
        groom: g,
        result,
        match: matchCharts(b, g, result, nowJd),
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
      <PoruthamBody computed={computed} nowJd={nowJd} />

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
            <PoruthamBody computed={computed} nowJd={nowJd} print />
          </div>
        </PrintFrame>
      )}
    </div>
  );
}

type Done = Exclude<Computed, { error: string }>;

/** Everything between the title and the buttons: shared by the screen and the print view. */
function PoruthamBody({
  computed,
  nowJd,
  print = false,
}: {
  computed: Done;
  nowJd: number;
  print?: boolean;
}) {
  const { t } = useI18n();
  const { result, match } = computed;
  const details = <AstrologerDetails computed={computed} nowJd={nowJd} print={print} />;
  return (
    <>
      <h2>{t('porutham.resultTitle')}</h2>

      <section className={`card answer answer-${match.answer}`} aria-live="polite">
        <span className="label">{t('porutham.answer.label')}</span>
        <p className="answer-word">{t(`porutham.answer.${match.answer}`)}</p>
        <p className="pred-detail">{t(`porutham.answer.${match.answer}.text`)}</p>
      </section>

      <Warnings computed={computed} />

      <div className="porutham-people">
        <PersonCard roleKey="porutham.bride" chart={computed.bride} />
        <PersonCard roleKey="porutham.groom" chart={computed.groom} />
      </div>

      <section className="card">
        <h3>{t('porutham.stars.title')}</h3>
        <p className="big-number">{t('porutham.stars.total', { n: result.total })}</p>
        <p className="pred-detail">
          {result.criticalFailures.length
            ? t('porutham.reading.critical')
            : t(`porutham.reading.${result.reading}`)}{' '}
          {t(result.manonmani ? 'porutham.manonmani.yes' : 'porutham.manonmani.no')}
        </p>
        {result.ekaNakshatram && (
          <p className="pred-detail">
            <strong>{t('porutham.eka.title')}.</strong> {t(`porutham.eka.${result.ekaNakshatram}`)}
          </p>
        )}
        {result.orderNote && <p className="pred-detail">{t(`porutham.order.${result.orderNote}`)}</p>}
      </section>

      <Beyond computed={computed} print={print} />

      {print ? (
        <section className="print-section">
          <h3>{t('porutham.details.title')}</h3>
          {details}
        </section>
      ) : (
        <details className="card">
          <summary>{t('porutham.details.title')}</summary>
          {details}
        </details>
      )}
    </>
  );
}

/** Each warning as a sentence with what to do, serious ones first. */
function Warnings({ computed }: { computed: Done }) {
  const { t } = useI18n();
  const { match, bride } = computed;
  const sandhiDate = () => {
    const limit = chartSettings.dasaSandhi.seriousDays;
    const closest = match.sandhi.find((c) => c.days <= limit) ?? match.sandhi[0];
    return formatJdDate(Math.min(closest.brideJd, closest.groomJd), bride.time);
  };
  const text = (w: Warning) => {
    if (w.id === 'rajjuReduced')
      return t('porutham.warn.rajjuReduced', { why: t(`porutham.rajju.why.${match.rajjuReducedBy}`) });
    if (w.id === 'dasaSandhi' || w.id === 'dasaSandhiNear')
      return t(`porutham.warn.${w.id}`, { date: sandhiDate() });
    if (w.id === 'lowScore') return t('porutham.warn.lowScore', { n: chartSettings.suitableScore });
    return t(`porutham.warn.${w.id}`);
  };
  const sorted = [...match.warnings].sort(
    (a, b) => Number(b.level === 'serious') - Number(a.level === 'serious'),
  );
  return (
    <section className="card">
      <h3>{t('porutham.warnings.title')}</h3>
      {sorted.length === 0 && <p className="pred-detail">{t('porutham.warnings.none')}</p>}
      {sorted.map((w) => (
        <p key={w.id} className={w.level === 'serious' ? 'warning serious' : 'warning soft'}>
          <strong>{t(`porutham.warn.level.${w.level}`)}.</strong> {text(w)}
        </p>
      ))}
    </section>
  );
}

/** The ten poruthams, the two charts side by side, dasa changes, doshams and settings. */
function AstrologerDetails({ computed, nowJd, print }: { computed: Done; nowJd: number; print: boolean }) {
  const { t } = useI18n();
  const { result, match, bride, groom } = computed;
  return (
    <>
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

      <ChartTable computed={computed} nowJd={nowJd} />

      <h4>{t('porutham.sandhi.title', { n: chartSettings.dasaSandhi.yearsAhead })}</h4>
      {match.sandhi.length === 0 ? (
        <p className="note">{t('porutham.sandhi.none')}</p>
      ) : (
        <ul>
          {match.sandhi.map((c) => (
            <li key={`${c.brideJd}-${c.groomJd}`}>
              {t('porutham.sandhi.row', {
                bride: formatJdDate(c.brideJd, bride.time),
                groom: formatJdDate(c.groomJd, groom.time),
                days: c.days,
              })}
            </li>
          ))}
        </ul>
      )}

      <h4>{t('porutham.doshamsTitle')}</h4>
      <p className="note">{t('dosham.intro')}</p>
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

      <h4>{t('settings.title')}</h4>
      <h5>{t('porutham.bride')}</h5>
      <SettingsUsed chart={bride} />
      <h5>{t('porutham.groom')}</h5>
      <SettingsUsed chart={groom} />
      <p className="note">{t('porutham.tablesPending')}</p>
    </>
  );
}

function ChartTable({ computed, nowJd }: { computed: Done; nowJd: number }) {
  const { t } = useI18n();
  const { match, bride, groom } = computed;
  const unknown = t('porutham.chart.unknown');
  const sevvai = (list: SevvaiPlacement[]) =>
    list.length
      ? list
          .map((p) => {
            const place = t('porutham.chart.sevvaiAt', { house: p.house, ref: t(`dosham.ref.${p.ref}`) });
            return p.cancelled ? t('porutham.chart.excepted', { place }) : place;
          })
          .join('; ')
      : t('porutham.chart.none');
  const house = (p: PersonMatch, key: 'h5' | 'h7' | 'h8') =>
    p.houses ? t(`porutham.verdictWord.${p.houses[key].verdict}`) : unknown;
  const dasa = (c: Chart) => {
    const d = c.vimshottari.mahadasas.find((x) => x.startJdUt <= nowJd && nowJd < x.endJdUt);
    return d ? `${t(`planet.${d.lord}`)} – ${formatJdDate(d.endJdUt, c.time)}` : unknown;
  };
  const row = (key: string, cell: (p: PersonMatch, c: Chart) => string) => (
    <tr>
      <th scope="row">{t(`porutham.chart.${key}`)}</th>
      <td>{cell(match.bride, bride)}</td>
      <td>{cell(match.groom, groom)}</td>
    </tr>
  );
  return (
    <>
      <h4>{t('porutham.chart.title')}</h4>
      <div className="table-scroll">
        <table className="data">
          <thead>
            <tr>
              <th>{t('porutham.chart.col')}</th>
              <th>{t('porutham.bride')}</th>
              <th>{t('porutham.groom')}</th>
            </tr>
          </thead>
          <tbody>
            {row('h7', (p) => house(p, 'h7'))}
            {row('h8', (p) => house(p, 'h8'))}
            {row('h5', (p) => house(p, 'h5'))}
            {row('sevvai', (p) => sevvai(p.sevvai))}
            {row('rahuKetu', (p) =>
              p.rahuKetu === null
                ? unknown
                : t(p.rahuKetu ? 'porutham.chart.present' : 'porutham.chart.absent'),
            )}
            {row('malefic', (p) => String(p.malefic))}
            {row('navamsa', (p, c) => (p.houses ? t(`rasi.${c.navamsaChart.lagnaRasi}`) : unknown))}
            {row('dasaNow', (_, c) => dasa(c))}
          </tbody>
        </table>
      </div>
      {match.lagnaCount && (
        <p className="note">
          {t('porutham.chart.lagnaCount')}:{' '}
          {t('porutham.chart.lagnaCountValue', {
            a: match.lagnaCount.fromBride,
            b: match.lagnaCount.fromGroom,
          })}
        </p>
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
        <dd>
          {chart.input.timeSource === 'unknown' ? t('porutham.chart.unknown') : t(`rasi.${chart.lagna.rasi}`)}
        </dd>
      </dl>
    </section>
  );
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
