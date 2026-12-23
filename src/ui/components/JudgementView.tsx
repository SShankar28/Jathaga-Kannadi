/**
 * JudgementView.tsx – the chart judgement of the owner's guidebook (Part 4), shown in the Strength tab:
 * which planets rule helpful or difficult houses for the lagnam, the twelve houses seen from four
 * sides, and each planet judged step by step.
 */
import { useMemo } from 'react';
import type { Chart } from '../../engine/types';
import type { Finding } from '../../rules/chartView';
import { judgeAllHouses } from '../../rules/judge/house';
import { lordshipOf } from '../../rules/judge/lordship';
import { planetStrengths } from '../../rules/judge/strength';
import { useI18n } from '../i18nContext';

const SIDES = ['bhavam', 'lord', 'karaka', 'navamsa'] as const;

export function JudgementView({ chart, print = false }: { chart: Chart; print?: boolean }) {
  const { t } = useI18n();
  const lordship = useMemo(() => lordshipOf(chart.lagna.rasi), [chart]);
  const houses = useMemo(() => judgeAllHouses(chart), [chart]);
  const planets = useMemo(() => planetStrengths(chart), [chart]);
  const say = (f: Finding) =>
    t(f.key, {
      ...f.nums,
      ...f.raw,
      ...Object.fromEntries(Object.entries(f.terms ?? {}).map(([k, v]) => [k, t(v)])),
    });
  const ruled = (list: typeof lordship.benefic) =>
    list
      .map((x) => t('judge.lordship.item', { planet: t(`planet.${x.planet}`), houses: x.houses.join(', ') }))
      .join(', ');

  return (
    <div className="judgement">
      <h3>{t('judge.title')}</h3>
      <p className="note">{t('judge.note')}</p>

      <h4>{t('judge.lordship.title')}</h4>
      <dl className="lordship">
        <div>
          <dt>{t('judge.lordship.benefic')}</dt>
          <dd>{ruled(lordship.benefic)}</dd>
        </div>
        <div>
          <dt>{t('judge.lordship.difficult')}</dt>
          <dd>{ruled(lordship.difficult)}</dd>
        </div>
        <div>
          <dt>{t('judge.lordship.yogakaraka')}</dt>
          <dd>{lordship.yogakaraka ? t(`planet.${lordship.yogakaraka}`) : t('judge.lordship.none')}</dd>
        </div>
        <div>
          <dt>{t('judge.lordship.badhaka')}</dt>
          <dd>
            {t('judge.lordship.badhakaItem', {
              planet: t(`planet.${lordship.badhaka.planet}`),
              house: lordship.badhaka.house,
            })}
          </dd>
        </div>
      </dl>
      <p className="note">{t('judge.lordship.nodes')}</p>

      <h4>{t('judge.houses.title')}</h4>
      <p className="note">{t('judge.houses.note')}</p>
      <div className="table-scroll">
        <table className="data">
          <thead>
            <tr>
              <th>{t('col.house')}</th>
              {SIDES.map((s) => (
                <th key={s}>{t(`judge.side.${s}`)}</th>
              ))}
              <th>{t('judge.houses.overall')}</th>
            </tr>
          </thead>
          <tbody>
            {houses.map((h) => (
              <tr key={h.house}>
                <th scope="row">
                  {h.house}
                  <span className="house-matter">{t(`life.house.${h.house}`)}</span>
                </th>
                {SIDES.map((s) => (
                  <td key={s} className={`mark mark-${h.sides[s]}`}>
                    {t(`judge.mark.${h.sides[s]}`)}
                  </td>
                ))}
                <td>
                  <span className={`strength strength-${h.verdict === 'mixed' ? 'medium' : h.verdict}`}>
                    {t(`porutham.verdictWord.${h.verdict}`)}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h4>{t('judge.planets.title')}</h4>
      {planets.map((p) => (
        <details key={p.planet} className="dosham planet-steps" open={print || undefined}>
          <summary>
            <span className="dosham-name">{t(`planet.${p.planet}`)}</span>
            <span className={`strength strength-${p.verdict === 'mixed' ? 'medium' : p.verdict}`}>
              {t(`porutham.verdictWord.${p.verdict}`)}
            </span>
          </summary>
          <ul className="dosham-body">
            {p.steps.map((s) => (
              <li key={s.id}>
                <strong>{t(`judge.step.${s.id}`)}</strong>{' '}
                <span className={`mark mark-${s.mark}`}>({t(`judge.mark.${s.mark}`)})</span>:{' '}
                {s.findings.map(say).join('; ')}
              </li>
            ))}
          </ul>
        </details>
      ))}
    </div>
  );
}
