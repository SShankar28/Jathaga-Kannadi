/** Disclaimer.tsx – the full disclaimer, shown at the bottom of every report. */
import { useI18n } from '../i18nContext';

export function Disclaimer() {
  const { t } = useI18n();
  return (
    <aside className="disclaimer" aria-labelledby="disclaimer-h">
      <h2 id="disclaimer-h">{t('disclaimer.title')}</h2>
      <p>{t('disclaimer.full')}</p>
    </aside>
  );
}
