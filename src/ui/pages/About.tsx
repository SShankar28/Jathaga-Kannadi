/** About.tsx – what the app is, the privacy promise, the licence and credits. */
import { SOURCE_URL } from '../config';
import { useI18n } from '../i18nContext';

export function About() {
  const { t } = useI18n();
  return (
    <section className="card about">
      <h2>{t('about.title')}</h2>
      <p>{t('about.what')}</p>
      <h3>{t('about.privacyTitle')}</h3>
      <p>{t('about.privacyBody')}</p>
      <h3>{t('about.licenceTitle')}</h3>
      <p>
        {t('about.licenceBody')}{' '}
        <a href={SOURCE_URL} rel="noopener noreferrer" target="_blank">
          {t('about.sourceLink')}
        </a>
      </p>
      <h3>{t('about.creditsTitle')}</h3>
      <ul>
        <li>{t('about.credit.swe')}</li>
        <li>{t('about.credit.geonames')}</li>
        <li>{t('about.credit.fonts')}</li>
        <li>{t('about.credit.libs')}</li>
      </ul>
      <h3>{t('disclaimer.title')}</h3>
      <p>{t('disclaimer.full')}</p>
    </section>
  );
}
