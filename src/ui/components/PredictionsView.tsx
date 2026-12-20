/**
 * PredictionsView.tsx – the Predictions tab as a life story (build spec §7.5 and owner request):
 * the dasa-by-dasa story (past, now, next stage, good periods), personality with a detailed paragraph
 * for each reading, nature and temperament (elements, doshas and body heat, guna, pace), the person's
 * own appearance, life areas (studies and kind of study, career and kind of work, wealth, property,
 * family, children, parents, siblings, health, travel abroad, spiritual life), then spouse appearance
 * and character, age-gap range and Parashari marriage-age windows. Every reading shows its strength
 * and a "Why?" with the chart facts, strength adjustments and source. Wording never assumes marital
 * status.
 */
import { useMemo } from 'react';
import type { Ephemeris } from '../../engine/ephemeris';
import type { Chart, PlanetId } from '../../engine/types';
import type { Finding } from '../../rules/chartView';
import { computeDoshams } from '../../rules/doshams/detect';
import type { DimensionResult, RuleMatch, ValueTotal } from '../../rules/engine/evaluator';
import { AREAS, computeLife, type AreaReading, type FieldReading } from '../../rules/predictions/life';
import { computeTimeline, periodsForArea, type TimelinePeriod } from '../../rules/predictions/lifeTimeline';
import { computeMarriageTiming, type Connection } from '../../rules/predictions/marriageTiming';
import { computePredictions, LOOK_PLANET } from '../../rules/predictions/predict';
import { computeTemperament, type Tally } from '../../rules/predictions/temperament';
import { formatJdDate } from '../format';
import { useI18n } from '../i18nContext';

const PERSONALITY_ORDER = ['lagna', 'mind', 'star', 'planets', 'lagnaLord'];
const LOOK_ORDER = ['complexion', 'build', 'height'];

export function PredictionsView({
  chart,
  eph,
  nowJd,
  print,
}: {
  chart: Chart;
  eph: Ephemeris;
  /** Today, to tell past periods from coming ones. */
  nowJd: number;
  print?: boolean;
}) {
  const { t } = useI18n();
  const pred = useMemo(() => computePredictions(chart), [chart]);
  const life = useMemo(() => computeLife(chart), [chart]);
  const temper = useMemo(() => computeTemperament(chart), [chart]);
  const story = useMemo(() => computeTimeline(chart, nowJd), [chart, nowJd]);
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
  /** The detailed paragraph for one personality value, or null when there is none. */
  const detailKey = (dim: string, v: ValueTotal): string | null => {
    const n = v.value.replace(/^\D+/, '');
    if (dim === 'lagna') return `pred.lagnaDetail.${n}`;
    if (dim === 'mind') return `pred.moonDetail.${n}`;
    if (dim === 'star') return `pred.starDetail.${n}`;
    if (dim === 'lagnaLord') return `pred.lagnaLordDetail.${v.value}`;
    // Planets: the detail is about a planet sitting on the lagna, not only aspecting it.
    if (dim === 'planets' && v.matches.some((m) => m.rule.id.startsWith('PERS-IN1-')))
      return `pred.planetInLagnaDetail.${v.value}`;
    return null;
  };
  const tallyBlock = (tl: Tally) => (
    <div className="pred-block temper" key={tl.kind}>
      <h4>{t(`temp.${tl.kind}.title`)}</h4>
      <p>
        <strong>{t('temp.lead', { lead: tl.lead.map((v) => t(`temp.value.${v}`)).join(' + ') })}</strong>
        <span className="muted">
          {' · '}
          {tl.ranked
            .map((r) =>
              t('temp.balance', { value: t(`temp.value.${r.value}`), level: t(`temp.level.${r.level}`) }),
            )
            .join(' · ')}
        </span>
      </p>
      {tl.lead.map((v) => (
        <p key={v}>{t(`temp.detail.${v}`)}</p>
      ))}
      {tl.kind === 'dosha' && <p className="muted">{t('temp.dosha.note')}</p>}
      {why(
        tl.contributions.map((c, i) => (
          <li key={i}>
            {t('temp.why.line', {
              why: say(c.why),
              adds: Object.entries(c.adds)
                .map(([v, w]) => `${t(`temp.value.${v}`)} +${Math.round(w * 100) / 100}`)
                .join(', '),
            })}
          </li>
        )),
      )}
    </div>
  );
  const selfLook = (dim: string) => pred.self.look.dimensions.find((d) => d.dimension === dim);
  const selfFeatures = (selfLook('features')?.values ?? []).filter((v) => v.net >= 2).slice(0, 3);
  const selfInfluences = pred.self.factors.dimensions.find((d) => d.dimension === 'planet')?.values ?? [];
  const lookValue = (dim: string) => {
    const d = selfLook(dim);
    return d?.leading && d.grade !== 'mixed'
      ? t(`pred.look.${dim}.${d.leading.value}`)
      : t('rule.grade.mixed');
  };
  const themes = (hs: number[]) => hs.map((h) => t(`life.house.${h}`)).join('; ');
  const quality = (p: TimelinePeriod) => t(`life.quality.${p.quality}`);
  const ageOf = (x: number) => Math.floor(x);
  const lordWhy = (p: TimelinePeriod) =>
    why(
      p.judgement.reasons.map((r, i) => (
        <li key={i}>
          {t('life.why.score', {
            reason: say(r),
            score: (r.score > 0 ? '+' : '') + Math.round(r.score * 100) / 100,
          })}
        </li>
      )),
    );
  const fieldList = (f: FieldReading, title: string) => (
    <div className="life-fields">
      <h5>{title}</h5>
      {f.planets.length === 0 ? (
        <p>{t('life.fields.none')}</p>
      ) : (
        <>
          <ul>
            {f.planets.map((p) => (
              <li key={p.planet}>
                {t('life.fields.item', {
                  planet: planet(p.planet),
                  fields: p.fields.map((x) => t(`pred.field.${x}`)).join(', '),
                })}
                {why(p.influence.matches.map((m) => matchWhy(m, t(m.rule.textKey))))}
              </li>
            ))}
          </ul>
          <p className="muted">{t('life.fields.note')}</p>
        </>
      )}
    </div>
  );
  const areaCard = (a: AreaReading) => {
    const cfg = AREAS[a.id];
    const promise = a.result.dimensions.find((d) => d.dimension === 'promise');
    const good = a.verdict === 'strongGood' || a.verdict === 'good' || a.verdict === 'slightGood';
    const hard =
      a.verdict === 'slightChallenging' || a.verdict === 'challenging' || a.verdict === 'strongChallenging';
    const periods = periodsForArea(story, cfg.houses, cfg.karakas, cfg.ages);
    return (
      <div key={a.id} className={`life-area life-${a.verdict}`}>
        <h4>{t(`pred.area.${a.id}.name`)}</h4>
        <p>
          <strong>{t(`pred.life.grade.${a.verdict}`)}</strong>{' '}
          {(good || !hard) && t(`pred.area.${a.id}.good`)} {(hard || !good) && t(`pred.area.${a.id}.hard`)}
        </p>
        {(a.id === 'youngerSiblings' || a.id === 'elderSiblings') && (
          <p className="muted">{t('pred.siblings.note')}</p>
        )}
        {(a.id === 'children' || a.id === 'health' || a.id === 'foreign') && (
          <p className="muted">{t(`pred.${a.id}.note`)}</p>
        )}
        {a.id === 'education' && fieldList(life.studyFields, t('life.fields.study'))}
        {a.id === 'career' && fieldList(life.careerFields, t('life.fields.career'))}
        {periods.length > 0 && (
          <>
            <p className="life-periods-h">{t('life.area.periods')}</p>
            <ul className="life-periods">
              {periods.map((p) => (
                <li key={p.startJdUt} className={`life-${p.status}`}>
                  {t('life.area.period', {
                    planet: planet(p.lord),
                    from: ageOf(p.startAge),
                    to: ageOf(p.endAge),
                    status: t(`life.status.${p.status}`),
                  })}
                </li>
              ))}
            </ul>
          </>
        )}
        <p className="muted">
          {t('life.area.from', { about: t(`pred.area.${a.id}.about`) })}
          {' · '}
          {a.sav
            .map((x) => t('life.sav', { house: x.house, bindus: x.bindus, level: t(`life.sav.${x.level}`) }))
            .join(' · ')}
        </p>
        {promise &&
          why(
            promise.values.flatMap((v) =>
              v.matches.map((m) => matchWhy(m, `${t(m.rule.textKey)} (${t(`life.promise.${v.value}`)})`)),
            ),
          )}
      </div>
    );
  };
  const cur = story.current;
  const next = story.next;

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

      <section aria-labelledby="pred-story">
        <h3 id="pred-story">{t('life.story.title')}</h3>
        {cur && (
          <div className="life-now">
            <h4>{t('life.now.title')}</h4>
            {cur.bhukti && (
              <p>
                <strong>
                  {t('life.now.bhukti', {
                    dasa: planet(cur.dasa.lord),
                    bhukti: planet(cur.bhukti.lord),
                    end: date(cur.bhukti.endJdUt),
                    quality: quality(cur.bhukti),
                    themes: themes(cur.bhukti.houses),
                  })}
                </strong>
              </p>
            )}
          </div>
        )}
        <p className="note">{t('life.story.intro')}</p>
        <ol className="life-story">
          {story.mahadasas.map((m) => (
            <li key={m.startJdUt} className={`life-${m.status} life-q-${m.quality}`}>
              {t(`life.story.${m.status}`, {
                from: ageOf(m.startAge),
                to: ageOf(m.endAge),
                planet: planet(m.lord),
                quality: quality(m),
                themes: themes(m.houses),
              })}
              {lordWhy(m)}
              {m.status === 'current' && story.currentBhuktis.length > 0 && (
                <details className="why" open={print}>
                  <summary>{t('life.now.bhuktis')}</summary>
                  <ul>
                    {story.currentBhuktis.map((b) => (
                      <li key={b.startJdUt} className={`life-${b.status}`}>
                        {t('life.now.bhuktiRow', {
                          bhukti: planet(b.lord),
                          start: date(b.startJdUt),
                          end: date(b.endJdUt),
                          quality: quality(b),
                          themes: themes(b.judgement.owns.concat(b.judgement.occupies)),
                        })}
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </li>
          ))}
        </ol>

        {next && (
          <div className="life-next">
            <h4>{t('life.next.title')}</h4>
            <p>
              {t('life.next.intro', {
                age: ageOf(next.startAge),
                date: date(next.startJdUt),
                planet: planet(next.lord),
                quality: quality(next),
              })}
            </p>
            <ul>
              {next.houses.map((h) => (
                <li key={h}>{t(`life.advice.${h}`)}</li>
              ))}
            </ul>
          </div>
        )}

        <h4>{t('life.good.title')}</h4>
        {story.goodPeriods.length === 0 ? (
          <p>{t('life.good.none')}</p>
        ) : (
          <ul className="life-goodlist">
            {story.goodPeriods.map((g) => (
              <li key={g.startJdUt}>
                {t('life.good.item', {
                  dasa: planet(g.dasa!),
                  bhukti: planet(g.lord),
                  start: date(g.startJdUt),
                  end: date(g.endJdUt),
                  from: ageOf(g.startAge),
                  to: ageOf(g.endAge),
                  themes: themes(g.houses),
                })}
              </li>
            ))}
          </ul>
        )}
      </section>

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
                    <p key={m.rule.id}>
                      <strong>{t(m.rule.textKey)}</strong>
                    </p>
                  ))}
                {detailKey(d.dimension, v) && <p className="pred-detail">{t(detailKey(d.dimension, v)!)}</p>}
                {why(v.matches.map((m) => matchWhy(m)))}
              </div>
            ))}
          </div>
        ))}
      </section>

      <section aria-labelledby="pred-temper">
        <h3 id="pred-temper">{t('temp.title')}</h3>
        <p className="note">{t('temp.intro')}</p>
        {tallyBlock(temper.element)}
        {tallyBlock(temper.dosha)}
        {tallyBlock(temper.guna)}
        {tallyBlock(temper.mode)}
      </section>

      <section aria-labelledby="pred-self">
        <h3 id="pred-self">{t('pred.self.title')}</h3>
        <p className="note">{t('pred.self.note')}</p>
        <p>
          {t('pred.self.influences', {
            list: selfInfluences
              .slice(0, 4)
              .map((v) => `${planet(v.value)} (${Math.round(v.total * 10) / 10})`)
              .join(', '),
          })}
        </p>
        <p>
          <strong>
            {t('pred.self.summary', {
              complexion: lookValue('complexion'),
              build: lookValue('build'),
              height: lookValue('height'),
            })}
          </strong>
        </p>
        <p className="pred-detail">{t('pred.self.explain')}</p>
        <dl className="pred-look">
          {LOOK_ORDER.map((dim) => {
            const d = selfLook(dim);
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
          {selfFeatures.length > 0 && (
            <div>
              <dt>{t('pred.dim.features')}</dt>
              <dd>
                {selfFeatures.map((v) => t(`pred.trait.${v.value}`)).join(', ')}
                {lookWhy(selfFeatures)}
              </dd>
            </div>
          )}
        </dl>
      </section>

      <section aria-labelledby="pred-areas">
        <h3 id="pred-areas">{t('life.areas.title')}</h3>
        {life.areas.map(areaCard)}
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
