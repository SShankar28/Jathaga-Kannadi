/**
 * DoshamList.tsx – one expandable card per dosham: name and status, then the "Why?" (findings),
 * every cancellation checked, and notes for informational doshams or missing cancellation lists.
 * By default only doshams that were found (present / partial / cancelled) are listed.
 */
import { useState } from 'react';
import type { DoshamResult, Finding } from '../../rules/doshams/detect';
import { useI18n } from '../i18nContext';

export function DoshamList({
  results,
  idPrefix,
  print = false,
}: {
  results: DoshamResult[];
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
    <div className="dosham-list">
      {!print && (
        <label className="toggle">
          <input
            type="checkbox"
            id={`${idPrefix}-show-all`}
            checked={showAll}
            onChange={(e) => setShowAll(e.target.checked)}
          />{' '}
          {t('dosham.showAll')}
        </label>
      )}
      {shown.length === 0 && <p>{t('dosham.noneFound')}</p>}
      {shown.map((r) => (
        <details key={r.id} open={print || undefined} className={`dosham dosham-${r.status}`}>
          <summary>
            <span className="dosham-name">{t(`dosham.${r.id}`)}</span>
            <span className={`status status-${r.status}`}>{t(`dosham.status.${r.status}`)}</span>
          </summary>
          <div className="dosham-body">
            <h4>{t('dosham.why')}</h4>
            <ul>
              {r.findings.map((f, i) => (
                <li key={i}>{say(f)}</li>
              ))}
            </ul>
            {r.cancellations.length > 0 && (
              <>
                <h4>{t('dosham.cancellationsChecked')}</h4>
                <ul className="checks">
                  {r.cancellations.map((c) => (
                    <li key={c.id} className={c.applied ? 'applied' : undefined}>
                      {say(c.finding)} – {c.applied ? t('dosham.applies') : t('dosham.doesNotApply')}
                    </li>
                  ))}
                </ul>
              </>
            )}
            {r.noCancellationTable && r.status !== 'absent' && (
              <p className="note">{t('dosham.noCancellationTable')}</p>
            )}
            {r.informational && <p className="note">{t('dosham.informational')}</p>}
          </div>
        </details>
      ))}
      {print && absent.length > 0 && (
        <p className="note">
          {t('dosham.notPresentList', { list: absent.map((r) => t(`dosham.${r.id}`)).join(', ') })}
        </p>
      )}
    </div>
  );
}
