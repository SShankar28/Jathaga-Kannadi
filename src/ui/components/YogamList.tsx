/**
 * YogamList.tsx – one expandable card per yogam: name, status and (for each way it forms) the
 * named variety, strength and "Why?" lines; then the conditions checked and the traditional meaning.
 * By default only yogams that are present or cancelled are listed.
 */
import { useState } from 'react';
import type { Finding } from '../../rules/chartView';
import type { YogamResult } from '../../rules/yogams/detect';
import { useI18n } from '../i18nContext';

export function YogamList({
  results,
  idPrefix,
  print = false,
}: {
  results: YogamResult[];
  idPrefix: string;
  /** Print view: only what was found, every card open, no tick box, plus a line naming the rest. */
  print?: boolean;
}) {
  const { t } = useI18n();
  const [showAll, setShowAll] = useState(false);
  const say = (f: Finding) =>
    t(f.key, {
      ...f.nums,
      ...f.raw,
      ...Object.fromEntries(Object.entries(f.terms ?? {}).map(([k, v]) => [k, t(v)])),
    });
  const shown = showAll && !print ? results : results.filter((r) => r.status !== 'absent');
  const absent = results.filter((r) => r.status === 'absent');

  return (
    <div className="dosham-list yogam-list">
      {!print && (
        <label className="toggle">
          <input
            type="checkbox"
            id={`${idPrefix}-yogam-show-all`}
            checked={showAll}
            onChange={(e) => setShowAll(e.target.checked)}
          />{' '}
          {t('yogam.showAll')}
        </label>
      )}
      {shown.length === 0 && <p>{t('yogam.noneFound')}</p>}
      {shown.map((r) => (
        <details
          key={r.id}
          className={`dosham yogam yogam-${r.status}${r.unfavourable ? ' unfavourable' : ''}`}
        >
          <summary>
            <span className="dosham-name">{t(`yogam.${r.id}`)}</span>
            {r.unfavourable && r.status === 'present' && (
              <span className="status status-partial">{t('yogam.unfavourable')}</span>
            )}
            <span className={`status ${statusClass(r)}`}>{t(`yogam.status.${r.status}`)}</span>
          </summary>
          <div className="dosham-body">
            {r.instances.length > 1 && (
              <p className="note">{t('yogam.timesFormed', { n: r.instances.length })}</p>
            )}
            {r.instances.map((inst, i) => (
              <div key={i} className="yogam-instance">
                {(inst.nameKey || !r.unfavourable) && (
                  <h4>
                    {inst.nameKey ? `${t(inst.nameKey)} · ` : ''}
                    <span className={`strength strength-${inst.strength}`}>
                      {t('yogam.strengthLabel', { strength: t(`yogam.strength.${inst.strength}`) })}
                    </span>
                  </h4>
                )}
                <ul>
                  {inst.findings.map((f, j) => (
                    <li key={j}>{say(f)}</li>
                  ))}
                </ul>
              </div>
            ))}
            {r.findings.length > 0 && (
              <>
                <h4>{t('dosham.why')}</h4>
                <ul>
                  {r.findings.map((f, i) => (
                    <li key={i}>{say(f)}</li>
                  ))}
                </ul>
              </>
            )}
            {r.checks.length > 0 && (
              <>
                <h4>{t('yogam.checks')}</h4>
                <ul className="checks">
                  {r.checks.map((c, i) => (
                    <li key={i} className={c.applied ? 'applied' : undefined}>
                      {say(c.finding)} – {c.applied ? t('dosham.applies') : t('dosham.doesNotApply')}
                    </li>
                  ))}
                </ul>
              </>
            )}
            <p className="note">
              <strong>{t('yogam.effectLabel')}:</strong> {t(r.effectKey)}
            </p>
          </div>
        </details>
      ))}
      {print && absent.length > 0 && (
        <p className="note">
          {t('yogam.notPresentList', { list: absent.map((r) => t(`yogam.${r.id}`)).join(', ') })}
        </p>
      )}
    </div>
  );
}

/** Favourable yogams that are present look "good"; an unfavourable one that is present looks like a dosham. */
function statusClass(r: YogamResult): string {
  if (r.status === 'absent') return 'status-absent';
  if (r.status === 'cancelled') return 'status-cancelled';
  return r.unfavourable ? 'status-present' : 'status-yogam';
}
