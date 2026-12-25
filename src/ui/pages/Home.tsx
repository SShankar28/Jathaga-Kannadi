/** Home.tsx – app name, one-line intro and the main actions (jathagam, porutham, good days). */
import { useI18n } from '../i18nContext';

export function Home({
  onJathagam,
  onPorutham,
  onGoodDays,
}: {
  onJathagam: () => void;
  onPorutham: () => void;
  onGoodDays: () => void;
}) {
  const { t } = useI18n();
  return (
    <section className="home">
      <p className="tagline">{t('app.tagline')}</p>
      <p>{t('home.intro')}</p>
      <div className="home-actions">
        <button type="button" className="primary big" onClick={onJathagam}>
          {t('home.getJathagam')}
        </button>
        <button type="button" className="secondary big" onClick={onPorutham}>
          {t('home.checkPorutham')}
        </button>
        <button type="button" className="secondary big" onClick={onGoodDays}>
          {t('home.goodDays')}
        </button>
      </div>
    </section>
  );
}
