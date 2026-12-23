/**
 * PoruthamReport.tsx – the matching result, in the order the owner's porutham guidebook says to
 * speak (Part 9): the answer, what is naturally good, what will need effort and what to do about it,
 * timing, and what the family should check for itself. Then the two birth stars, the star score,
 * the checks beyond the star match and wedding dates. The astrologer's details – the ten poruthams
 * with "Why?" lines, the chart comparison, exceptions used, dasa changes and settings – are folded
 * away on screen and printed in full.
 */
import { useMemo } from 'react';
import { computeChart } from '../../engine/chart';
import type { Ephemeris } from '../../engine/ephemeris';
import type { BirthInput, Chart, Settings } from '../../engine/types';
import { poruthamFileName } from '../../report/fileName';
import { PrintFrame } from '../../report/PrintView';
import { usePrint } from '../../report/usePrint';
import type { SevvaiPlacement } from '../../rules/doshams/detect';
import { overlays, partnerLikes, saturnOverlap, styleFit, type Overlay } from '../../rules/porutham/beyond';
import chartSettings from '../../rules/porutham/chart.json';
import {
  matchCharts,
  rahuKetuResult,
  type ChartMatch,
  type PersonMatch,
  type Warning,
} from '../../rules/porutham/chartMatch';
import type { MarriageHouse } from '../../rules/porutham/marriageHouse';
import { periodsAt, type Periods } from '../../rules/porutham/periods';
import { scorePorutham, type PoruthamResult } from '../../rules/porutham/scoring';
import { Disclaimer } from '../components/Disclaimer';
import { SettingsUsed } from '../components/SettingsUsed';
import { WeddingDates } from '../components/WeddingDates';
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
      bridePeriods: Periods;
      groomPeriods: Periods;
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
        bridePeriods: periodsAt(b, eph, nowJd),
        groomPeriods: periodsAt(g, eph, nowJd),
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

      <WeddingDates
        bride={computed.bride}
        groom={computed.groom}
        eph={eph}
        settings={settings}
        nowJd={nowJd}
        notAdvised={computed.match.answer === 'notAdvised'}
      />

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
  const details = <AstrologerDetails computed={computed} nowJd={nowJd} />;
  const rajju = result.rows.find((r) => r.id === 'rajju')!.score;
  return (
    <>
      <h2>{t('porutham.resultTitle')}</h2>

      <section className={`card answer answer-${match.answer}`} aria-live="polite">
        <span className="label">{t('porutham.answer.label')}</span>
        <p className="answer-word">{t(`porutham.answer.${match.answer}`)}</p>
        {match.provisional && <p className="warning soft">{t('porutham.answer.provisional')}</p>}
        <p className="pred-detail">{t(`porutham.answer.${match.answer}.text`)}</p>
        {[computed.bride, computed.groom].some(starUncertain) && (
          <p className="warning serious">{t('porutham.answer.starUncertain')}</p>
        )}
      </section>

      <Good computed={computed} />
      <Effort computed={computed} />
      <Timing computed={computed} />
      <Family />

      <div className="porutham-people">
        <PersonCard roleKey="porutham.bride" chart={computed.bride} />
        <PersonCard roleKey="porutham.groom" chart={computed.groom} />
      </div>

      <section className="card">
        <h3>{t('porutham.stars.title')}</h3>
        <p className="big-number">{t('porutham.stars.total', { n: result.total })}</p>
        <p className="pred-detail">
          <strong>
            {t('porutham.stars.checks', {
              rajju: t(`porutham.stars.rajju.${String(rajju).replace('.', '')}`),
              vedhai: t(
                result.criticalFailures.includes('vedhai')
                  ? 'porutham.stars.vedhai.pair'
                  : 'porutham.stars.vedhai.clear',
              ),
              manonmani: t(result.manonmani ? 'porutham.stars.pass' : 'porutham.stars.fail'),
            })}
          </strong>
        </p>
        <p className="pred-detail">
          {result.criticalFailures.length
            ? t('porutham.reading.critical')
            : t(`porutham.reading.${result.reading}`)}
        </p>
        {result.ekaNakshatram && (
          <p className="pred-detail">
            <strong>{t('porutham.eka.title')}.</strong> {t(`porutham.eka.${result.ekaNakshatram}`)}{' '}
            {t('porutham.eka.together')}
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
      <p className="note">{t('porutham.fairness')}</p>
    </>
  );
}

/** Time unknown and the Moon changed star or rasi that day: the star match itself may be wrong. */
function starUncertain(c: Chart): boolean {
  return (
    c.input.timeSource === 'unknown' &&
    (c.sensitivity.moonStarChangesThatDay || c.sensitivity.moonRasiChangesThatDay)
  );
}

/** What agrees, in everyday words. */
function Good({ computed }: { computed: Done }) {
  const { t } = useI18n();
  const { result, match } = computed;
  const lines = result.rows.filter((r) => r.score === 1).map((r) => t(`porutham.plain.${r.id}.yes`));
  if (match.links.seventhLink || match.links.attraction) lines.push(t('porutham.good.attraction'));
  return (
    <section className="card">
      <h3>{t('porutham.good.title')}</h3>
      {lines.length === 0 ? (
        <p className="pred-detail">{t('porutham.good.none')}</p>
      ) : (
        <ul>
          {lines.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** Each warning as a sentence with what to do: serious first, then moderate, then small matters. */
function Effort({ computed }: { computed: Done }) {
  const { t } = useI18n();
  const { match, bride } = computed;
  const text = (w: Warning) => {
    const vars: Record<string, string> = {};
    if (w.who) vars.who = t(`porutham.who.${w.who}`);
    if (w.jd !== undefined) vars.date = formatJdDate(w.jd, bride.time);
    const key = w.reduced ? `porutham.warn.${w.id}.reduced` : `porutham.warn.${w.id}`;
    return t(key, vars);
  };
  const main = match.warnings.filter((w) => w.level !== 'light');
  const small = match.warnings.filter((w) => w.level === 'light');
  return (
    <section className="card">
      <h3>{t('porutham.effort.title')}</h3>
      {main.length === 0 && <p className="pred-detail">{t('porutham.effort.none')}</p>}
      {main.map((w) => (
        <p key={`${w.id}-${w.who}`} className={w.level === 'serious' ? 'warning serious' : 'warning soft'}>
          <strong>{t(`porutham.warn.level.${w.level}`)}.</strong> {text(w)}
        </p>
      ))}
      {small.length > 0 && (
        <>
          <h4>{t('porutham.effort.small')}</h4>
          <ul>
            {small.map((w) => (
              <li key={`${w.id}-${w.who}`}>{text(w)}</li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

/** What is running for both now: information for choosing when, not part of the answer. */
function Timing({ computed }: { computed: Done }) {
  const { t } = useI18n();
  const line = (p: Periods) =>
    [
      p.dasaSupports === null ? '' : t(p.dasaSupports ? 'porutham.timing.dasaYes' : 'porutham.timing.dasaNo'),
      t(p.guruSupports ? 'porutham.timing.guruYes' : 'porutham.timing.guruNo'),
      p.sani ? t(`porutham.timing.${p.sani}`) : '',
      p.dasaEndsSoon ? t('porutham.timing.endsSoon') : '',
    ]
      .filter(Boolean)
      .join(' ');
  const { bridePeriods, groomPeriods } = computed;
  return (
    <section className="card">
      <h3>{t('porutham.timing.title')}</h3>
      <p className="pred-detail">
        <strong>{t('porutham.bride')}.</strong> {line(bridePeriods)}
      </p>
      <p className="pred-detail">
        <strong>{t('porutham.groom')}.</strong> {line(groomPeriods)}
      </p>
      {bridePeriods.sani === 'ashtama' && groomPeriods.sani === 'ashtama' && (
        <p className="warning soft">{t('porutham.timing.ashtamaBoth')}</p>
      )}
    </section>
  );
}

/** What no chart can tell: the family's own checks. */
function Family() {
  const { t } = useI18n();
  return (
    <section className="card">
      <h3>{t('porutham.family.title')}</h3>
      <ul>
        {[1, 2, 3, 4, 5].map((n) => (
          <li key={n}>{t(`porutham.family.${n}`)}</li>
        ))}
      </ul>
      <p className="pred-detail">{t('porutham.family.other')}</p>
      <p className="warning serious">{t('porutham.family.safety')}</p>
      <p className="pred-detail">
        <strong>{t('porutham.family.own')}</strong>
      </p>
    </section>
  );
}

/** The ten poruthams, the two charts side by side, exceptions used, dasa changes and settings. */
function AstrologerDetails({ computed, nowJd }: { computed: Done; nowJd: number }) {
  const { t } = useI18n();
  const { result, match, bride, groom } = computed;
  const next = (lord: string | null) => (lord ? t(`planet.${lord}`) : '–');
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
      <Exceptions computed={computed} />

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
                a: next(c.brideNext),
                b: next(c.groomNext),
              })}
              {c.bothGood && ` ${t('porutham.sandhi.bothGood')}`}
            </li>
          ))}
        </ul>
      )}

      <h4>{t('settings.title')}</h4>
      <h5>{t('porutham.bride')}</h5>
      <SettingsUsed chart={bride} />
      <h5>{t('porutham.groom')}</h5>
      <SettingsUsed chart={groom} />
      <p className="note">{t('porutham.tablesPending')}</p>
    </>
  );
}

/** Which of the book's exceptions changed something, so an astrologer can check each. */
function Exceptions({ computed }: { computed: Done }) {
  const { t } = useI18n();
  const { result, match } = computed;
  const reason = (id: string) => result.rows.find((r) => r.id === id)!.reasonKey;
  const used: string[] = [];
  if (reason('ganam') === 'porutham.reason.rakshasaFar') used.push('rakshasaFar');
  if (reason('rasi') === 'porutham.reason.shashtashtakamLifted') used.push('rasiLift');
  if (result.ekaNakshatram && reason('rajju').startsWith('porutham.reason.eka')) used.push('sameStar');
  if (match.warnings.some((w) => w.id === 'rajju' && w.reduced)) used.push('rajju');
  if (result.nadi.bride === result.nadi.groom && !result.nadi.warning) used.push('nadi');
  const sevvai = [match.bride.sevvai, match.groom.sevvai];
  if (sevvai.some((x) => x.placements.some((p) => p.checks.some((c) => c.id === 'houseSign' && c.applied))))
    used.push('sevvaiCancelled');
  if (sevvai.some((x) => x.level === 'reduced' && x.reducers.length)) used.push('sevvaiReduced');
  if (match.warnings.some((w) => w.id === 'rahuKetuGuru')) used.push('rahuGuru');
  if (match.sandhi.some((c) => c.bothGood)) used.push('dasaGood');
  return (
    <>
      <h4>{t('porutham.exceptions.title')}</h4>
      {used.length === 0 ? (
        <p className="note">{t('porutham.exceptions.none')}</p>
      ) : (
        <ul>
          {used.map((id) => (
            <li key={id}>{t(`porutham.exception.${id}`)}</li>
          ))}
        </ul>
      )}
    </>
  );
}

function ChartTable({ computed, nowJd }: { computed: Done; nowJd: number }) {
  const { t } = useI18n();
  const { match, bride, groom, result } = computed;
  const unknown = t('porutham.chart.unknown');
  const sevvai = (p: PersonMatch) => {
    const places = p.sevvai.placements
      .map((x: SevvaiPlacement) =>
        t('porutham.chart.sevvaiAt', { house: x.house, ref: t(`dosham.ref.${x.ref}`) }),
      )
      .join('; ');
    const level = t(`porutham.sevvaiLevel.${p.sevvai.level}`);
    return places ? `${level} (${places})` : level;
  };
  const house = (h: MarriageHouse | undefined) => {
    if (!h) return unknown;
    const why = [
      ...h.strengths.map((x) => `+ ${t(`porutham.strength.${x}`)}`),
      ...h.weaknesses.map((x) => `− ${t(`porutham.weakness.${x}`)}`),
    ];
    return (
      <>
        <strong>{t(`porutham.rating.${h.rating}`)}</strong>
        {why.map((line) => (
          <span className="house-reason" key={line}>
            {line}
          </span>
        ))}
      </>
    );
  };
  const rahuKetu = (p: PersonMatch) => {
    if (!p.rahuKetu) return unknown;
    const axis = t(`porutham.axis.${p.rahuKetu.axis ?? 'none'}`);
    return p.rahuKetu.axis !== null && p.rahuKetu.guru ? `${axis} ${t('porutham.axis.guru')}` : axis;
  };
  const dasa = (c: Chart) => {
    const d = c.vimshottari.mahadasas.find((x) => x.startJdUt <= nowJd && nowJd < x.endJdUt);
    return d ? `${t(`planet.${d.lord}`)} – ${formatJdDate(d.endJdUt, c.time)}` : unknown;
  };
  const tree = (c: Chart, milk: boolean) => {
    const star = c.planets.find((p) => p.id === 'Moon')!.nakshatra;
    return `${t(`tree.${star}`)} (${t(milk ? 'porutham.chart.milk' : 'porutham.chart.noMilk')})`;
  };
  const row = (key: string, cell: (p: PersonMatch, c: Chart) => React.ReactNode) => (
    <tr>
      <th scope="row">{t(`porutham.chart.${key}`)}</th>
      <td>{cell(match.bride, bride)}</td>
      <td>{cell(match.groom, groom)}</td>
    </tr>
  );
  const rk = rahuKetuResult(match.bride.rahuKetu, match.groom.rahuKetu);
  const { links } = match;
  const facts = [
    rk && `${t('porutham.chart.rahuKetu')}: ${t(`porutham.rk.${rk}`)}`,
    t('porutham.chart.papaDiff', { n: match.papaDiff }),
    links.lagnaCount &&
      `${t('porutham.chart.lagnaCount')}: ${t('porutham.chart.lagnaCountValue', {
        a: links.lagnaCount.fromBride,
        b: links.lagnaCount.fromGroom,
      })}`,
    links.lagnaLords && `${t('porutham.chart.lagnaLords')}: ${t(`porutham.bond.${links.lagnaLords}`)}`,
    links.navamsa &&
      `${t('porutham.chart.navamsaLords')}: ${t(`porutham.bond.${links.navamsa.lords}`)}${
        links.navamsa.sixEight ? ` – ${t('porutham.chart.sixEight')}` : ''
      }`,
    links.seventhLink && t('porutham.chart.seventhLink'),
    links.attraction && t(`porutham.chart.${links.attraction}`),
    match.sameDasaYears >= 1 && t('porutham.chart.sameDasa', { n: Math.round(match.sameDasaYears) }),
  ].filter((x): x is string => !!x);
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
            {row('h7', (p) => house(p.houses?.h7))}
            {row('h8', (p) => house(p.houses?.h8))}
            {row('h2', (p) => house(p.houses?.h2))}
            {row('h5', (p) => house(p.houses?.h5))}
            {row('sevvai', (p) => sevvai(p))}
            {row('rahuKetu', (p) => rahuKetu(p))}
            {row('papa', (p) =>
              t('porutham.chart.papaValue', { a: p.papa.simple, b: Math.round(p.papa.refined * 100) / 100 }),
            )}
            {row('navamsa', (p, c) => (p.houses ? t(`rasi.${c.navamsaChart.lagnaRasi}`) : unknown))}
            {row('nadi', (_, c) => t(`porutham.nadi.${c === bride ? result.nadi.bride : result.nadi.groom}`))}
            {row('tree', (_, c) => tree(c, c === bride ? result.trees.bride : result.trees.groom))}
            {row('dasaNow', (_, c) => dasa(c))}
          </tbody>
        </table>
      </div>
      <ul>
        {facts.map((f) => (
          <li key={f}>{f}</li>
        ))}
      </ul>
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
