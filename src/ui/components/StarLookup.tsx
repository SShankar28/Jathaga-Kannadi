/**
 * StarLookup.tsx – "which stars match mine?" from the owner's porutham guidebook (Part 11): pick a
 * birth star and see the best and good matches and the stars that fail rajju. No personal data: only
 * the star and rasi chosen here, kept in memory.
 */
import { useState } from 'react';
import { lookupMatches, rasisOf, type Match } from '../../rules/porutham/lookup';
import { useI18n } from '../i18nContext';

const STARS = Array.from({ length: 27 }, (_, i) => i);

export function StarLookup() {
  const { t } = useI18n();
  const [side, setSide] = useState<'bride' | 'groom'>('bride');
  const [star, setStar] = useState<number | ''>('');
  const [chosen, setChosen] = useState(0);
  const rasis = star === '' ? [] : rasisOf(star);
  const rasi = rasis.includes(chosen) ? chosen : rasis[0];
  const found = star === '' ? null : lookupMatches({ star, rasi }, side);
  const names = (list: Match[]) =>
    list.length
      ? list
          .map((m) => {
            const name = t(`nakshatra.${m.star}`);
            const where = rasisOf(m.star).length > 1 ? ` – ${t(`rasiShort.${m.rasi}`)}` : '';
            return `${name}${where} (${m.total})`;
          })
          .join(', ')
      : t('porutham.lookup.none');

  return (
    <details className="card">
      <summary>{t('porutham.lookup.title')}</summary>
      <p className="note">{t('porutham.lookup.intro')}</p>
      <label className="field">
        {t('porutham.lookup.side')}
        <select value={side} onChange={(e) => setSide(e.target.value as 'bride' | 'groom')}>
          <option value="bride">{t('porutham.bride')}</option>
          <option value="groom">{t('porutham.groom')}</option>
        </select>
      </label>
      <label className="field">
        {t('good.star')}
        <select value={star} onChange={(e) => setStar(e.target.value === '' ? '' : Number(e.target.value))}>
          <option value="">{t('form.select')}</option>
          {STARS.map((s) => (
            <option key={s} value={s}>
              {t(`nakshatra.${s}`)}
            </option>
          ))}
        </select>
      </label>
      {rasis.length > 1 && (
        <label className="field">
          {t('good.rasi')}
          <select value={rasi} onChange={(e) => setChosen(Number(e.target.value))}>
            {rasis.map((r) => (
              <option key={r} value={r}>
                {t(`rasi.${r}`)}
              </option>
            ))}
          </select>
        </label>
      )}
      {found && (
        <div aria-live="polite">
          <h4>{t('porutham.lookup.best')}</h4>
          <p className="pred-detail">{names(found.best)}</p>
          <h4>{t('porutham.lookup.good')}</h4>
          <p className="pred-detail">{names(found.good)}</p>
          <h4>{t('porutham.lookup.avoid')}</h4>
          <p className="pred-detail">
            {found.avoid
              .map((a) => `${t(`nakshatra.${a.star}`)}${a.vedhai ? ` (${t('porutham.vedhai')})` : ''}`)
              .join(', ')}
          </p>
          <p className="note">{t('porutham.lookup.note')}</p>
        </div>
      )}
    </details>
  );
}
