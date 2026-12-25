/** Home.tsx – the app's three parts, as the guide arranges them: one jathagam, a marriage match, and
 *  examples, forms and tables. Each lists its steps and opens its page. */
import { useI18n } from '../i18nContext';

interface Props {
  onJathagam: () => void;
  onPorutham: () => void;
  onGoodDays: () => void;
  onReference: () => void;
}

export function Home({ onJathagam, onPorutham, onGoodDays, onReference }: Props) {
  const { t } = useI18n();
  const steps = (prefix: string, n: number) => (
    <ol>
      {Array.from({ length: n }, (_, i) => (
        <li key={i}>{t(`${prefix}.${i}`)}</li>
      ))}
    </ol>
  );
  return (
    <section className="home">
      <p className="tagline">{t('app.tagline')}</p>
      <p>{t('home.intro')}</p>

      <div className="card home-part">
        <h2>{t('home.one.title')}</h2>
        {steps('home.one.step', 6)}
        <div className="home-actions">
          <button type="button" className="primary big" onClick={onJathagam}>
            {t('home.getJathagam')}
          </button>
          <button type="button" className="secondary big" onClick={onGoodDays}>
            {t('home.goodDays')}
          </button>
        </div>
      </div>

      <div className="card home-part">
        <h2>{t('home.two.title')}</h2>
        {steps('home.two.step', 7)}
        <div className="home-actions">
          <button type="button" className="primary big" onClick={onPorutham}>
            {t('home.checkPorutham')}
          </button>
        </div>
      </div>

      <div className="card home-part">
        <h2>{t('home.three.title')}</h2>
        <p>{t('home.three.text')}</p>
        <div className="home-actions">
          <button type="button" className="secondary big" onClick={onReference}>
            {t('home.open')}
          </button>
        </div>
      </div>
    </section>
  );
}
