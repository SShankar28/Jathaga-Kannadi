/**
 * PredictionsView.tsx – the Predictions tab (build spec §7.5): personality, spouse appearance and
 * character, age-gap range and Parashari marriage-age windows. Every reading shows its strength and a
 * "Why?" with the chart facts, strength adjustments and source. Wording never assumes marital status.
 */
import { useMemo } from 'react';
import type { Ephemeris } from '../../engine/ephemeris';
import type { Chart, PlanetId } from '../../engine/types';
import type { Finding } from '../../rules/chartView';
import { computeDoshams } from '../../rules/doshams/detect';
import type { DimensionResult, RuleMatch, ValueTotal } from '../../rules/engine/evaluator';
import { computeMarriageTiming, type Connection } from '../../rules/predictions/marriageTiming';
import { computePredictions, LOOK_PLANET } from '../../rules/predictions/predict';
import { formatJdDate } from '../format';
import { useI18n } from '../i18nContext';

const PERSONALITY_ORDER = ['lagna', 'mind', 'star', 'planets', 'lagnaLord'];
const LOOK_ORDER = ['complexion', 'build', 'height'];

export function PredictionsView({ chart, eph, print }: { chart: Chart; eph: Ephemeris; print?: boolean }) {
  const { t } = useI18n();
  const pred = useMemo(() => computePredictions(chart), [chart]);
  const timing = useMemo(() => computeMarriageTiming(chart, eph, computeDoshams(chart)), [chart, eph]);
  const say = (f: Finding) =>
    t(f.key, {
      ...f.nums,
      ...f.raw,
      ...Object.fromEntries(Object.entries(f.terms ?? {}).map(([k, v]) => [k, t(v)])),
    });
  const date = (jd: number) => formatJdDate(jd, chart.time);
  const planet = (id: string) => t(`planet.${id}`);
  const grade = (d: DimensionResult) => (d.grade ? t(`rule.grade.${d.grade}`) : '');

  /** The facts, adjustments and source of one matched rule; `label` names the factor first. */
  const matchWhy = (m: RuleMatch, label?: string) => (
    <li key={m.rule.id}>
      {label && <strong>{label}: </strong>}
      {m.facts.map(say).join(' ')}
      {m.modifiers.length > 0 && <> ({m.modifiers.map(say).join(', ')})</>}{' '}
      <span className="muted">
        [{t('pred.score', { score: Math.round(m.score * 10) / 10 })}]{' '}
        {t('pred.source', { source: m.rule.source })}
      </span>
    </li>
  );
  const why = (items: React.ReactNode) =>
    print ? (
      <ul className="why">{items}</ul>
    ) : (
      <details className="why">
        <summary>{t('pred.why')}</summary>
        <ul>{items}</ul>
      </details>
    );
  /** For spouse readings: name the planet and the kind of factor. */
  const spouseLabel = (m: RuleMatch) => {
    const id = LOOK_PLANET.get(m.rule.id) ?? String(m.rule.effect.planet ?? '');
    return t('pred.planetLine', { planet: planet(id), factor: t(m.rule.textKey) });
  };
  const lookWhy = (values: ValueTotal[]) =>
    why(values.flatMap((v) => v.matches.map((m) => matchWhy(m, spouseLabel(m)))));
  const conn = (c: Connection) => t(`pred.conn.${c.kind}`, c.house ? { house: c.house } : {});

  const personality = PERSONALITY_ORDER.map((d) =>
    pred.personality.dimensions.find((x) => x.dimension === d),
  ).filter((d): d is DimensionResult => !!d);
  const s = pred.spouse;
  const influences = s.factors.dimensions.find((d) => d.dimension === 'planet')?.values ?? [];
  const look = (dim: string) => s.look.dimensions.find((d) => d.dimension === dim);
  const features = (look('features')?.values ?? []).filter((v) => v.net >= 2).slice(0, 3);
  const age = s.ageGap;

  return (
    <div className="predictions">
      <p className="note">{t('pred.intro')}</p>

      <section aria-labelledby="pred-personality">
        <h3 id="pred-personality">{t('pred.personality.title')}</h3>
        {personality.map((d) => (
          <div key={d.dimension} className="pred-block">
            <h4>{t(`pred.dim.${d.dimension}`)}</h4>
            {d.values.map((v) => (
              <div key={v.value}>
                {v.matches
                  .filter((m, i, all) => all.findIndex((x) => x.rule.textKey === m.rule.textKey) === i)
                  .map((m) => (
                    <p key={m.rule.id}>{t(m.rule.textKey)}</p>
                  ))}
                {why(v.matches.map((m) => matchWhy(m)))}
              </div>
            ))}
          </div>
        ))}
      </section>

      <section aria-labelledby="pred-spouse">
        <h3 id="pred-spouse">{t('pred.spouse.title')}</h3>
        <p className="note">{t('pred.spouse.note')}</p>
        <p>
          {t('pred.spouse.influences', {
            list: influences
              .slice(0, 4)
              .map((v) => `${planet(v.value)} (${Math.round(v.total * 10) / 10})`)
              .join(', '),
          })}
        </p>

        <h4>{t('pred.spouse.appearance')}</h4>
        <dl className="pred-look">
          {LOOK_ORDER.map((dim) => {
            const d = look(dim);
            if (!d?.leading) return null;
            return (
              <div key={dim}>
                <dt>{t(`pred.dim.${dim}`)}</dt>
                <dd>
                  {t(`pred.look.${dim}.${d.leading.value}`)} <span className="muted">({grade(d)})</span>
                  {lookWhy(d.values)}
                </dd>
              </div>
            );
          })}
          {features.length > 0 && (
            <div>
              <dt>{t('pred.dim.features')}</dt>
              <dd>
                {features.map((v) => t(`pred.trait.${v.value}`)).join(', ')}
                {lookWhy(features)}
              </dd>
            </div>
          )}
        </dl>

        <h4>{t('pred.spouse.character')}</h4>
        {s.character.length === 0 ? (
          <p>{t('pred.spouse.noCharacter')}</p>
        ) : (
          <>
            <p>{t('pred.spouse.characterIntro')}</p>
            <ul className="pred-traits">
              {s.character.map((c) => (
                <li key={c.planet}>
                  <strong>{planet(c.planet as PlanetId)}:</strong>{' '}
                  {c.traits.map((x) => t(`pred.trait.${x}`)).join(', ')}
                  {why(c.influence.matches.map((m) => matchWhy(m, t(m.rule.textKey))))}
                </li>
              ))}
            </ul>
          </>
        )}

        <h4>{t('pred.age.title')}</h4>
        <p>
          <strong>
            {t(`pred.age.range.${age.value ?? 'unclear'}`, { from: age.range[0], to: age.range[1] })}
          </strong>
          {age.value && age.grade && <span className="muted"> ({t(`rule.grade.${age.grade}`)})</span>}
        </p>
        {age.result &&
          why(
            age.result.values.flatMap((v) =>
              v.matches.map((m) => matchWhy(m, `${t(`pred.age.value.${v.value}`)} – ${t(m.rule.textKey)}`)),
            ),
          )}
      </section>

      <section aria-labelledby="pred-timing">
        <h3 id="pred-timing">{t('pred.timing.title')}</h3>
        <p className="note">{t('pred.timing.note')}</p>
        {timing.delays.length ? (
          <>
            <p>{t('pred.timing.delays')}</p>
            <ul>
              {timing.delays.map((d) => (
                <li key={d}>{t(`pred.delay.${d}`)}</li>
              ))}
            </ul>
          </>
        ) : (
          <p>{t('pred.timing.noDelays')}</p>
        )}
        {timing.windows.length === 0 ? (
          <p>{t('pred.timing.none')}</p>
        ) : (
          <>
            <ol className="pred-windows">
              {timing.windows.map((w) => (
                <li key={w.startJdUt}>
                  <strong>
                    {t('pred.timing.window', {
                      from: Math.floor(w.startAge),
                      to: Math.ceil(w.endAge),
                      dasa: planet(w.dasa),
                      bhukti: planet(w.bhukti),
                    })}
                  </strong>{' '}
                  <span className="muted">
                    ({t('pred.timing.dates', { start: date(w.startJdUt), end: date(w.endJdUt) })})
                  </span>
                  <ul>
                    <li>
                      {t('pred.timing.lordWhy', {
                        planet: planet(w.dasa),
                        reasons: w.dasaWhy.map(conn).join(', '),
                      })}
                    </li>
                    {w.bhukti !== w.dasa && (
                      <li>
                        {t('pred.timing.lordWhy', {
                          planet: planet(w.bhukti),
                          reasons: w.bhuktiWhy.map(conn).join(', '),
                        })}
                      </li>
                    )}
                    {w.jupiter && (
                      <li>
                        {t('pred.timing.jupiter', { start: date(w.jupiter[0]), end: date(w.jupiter[1]) })}
                      </li>
                    )}
                    {w.double && (
                      <li>{t('pred.timing.double', { start: date(w.double[0]), end: date(w.double[1]) })}</li>
                    )}
                  </ul>
                </li>
              ))}
            </ol>
            <p className="muted">{t('pred.timing.candidates', { n: timing.candidates })}</p>
          </>
        )}
      </section>
    </div>
  );
}
