/**
 * PlaceSearch.tsx – type-ahead over the bundled place lists (English and Tamil names): the main list,
 * plus the slice of the extended world list (villages included) that matches what is typed.
 * The user must pick a result; free text alone is not accepted. Keyboard: ↑/↓ to move, Enter to pick.
 */
import { useEffect, useId, useState } from 'react';
import type { Place } from '../../engine/types';
import { useI18n } from '../i18nContext';
import { loadPlaces, loadShard, placeLabel, searchPlaces, type PlaceEntry } from '../places';
import { looseKey, shardOf } from '../placeKey';

interface Props {
  value: Place | null;
  onSelect: (p: Place | null) => void;
  error?: string;
}

export function PlaceSearch({ value, onSelect, error }: Props) {
  const { t } = useI18n();
  const id = useId();
  const [query, setQuery] = useState('');
  const [places, setPlaces] = useState<PlaceEntry[] | null>(null);
  const [status, setStatus] = useState<'idle' | 'loading' | 'failed'>('idle');
  const [active, setActive] = useState(0);
  // The extended-list slice for the current query, keyed by slice id so a late answer is ignored.
  const [more, setMore] = useState<{ id: string; rows: PlaceEntry[] } | null>(null);
  const shardId = looseKey(query).length >= 3 ? shardOf(looseKey(query)) : null;
  useEffect(() => {
    if (!shardId || more?.id === shardId) return;
    let live = true;
    loadShard(query).then(
      (rows) => live && setMore({ id: shardId, rows: rows ?? [] }),
      () => live && setMore({ id: shardId, rows: [] }),
    );
    return () => {
      live = false;
    };
  }, [shardId, query, more?.id]);

  const ensureLoaded = () => {
    if (places || status === 'loading') return;
    setStatus('loading');
    loadPlaces().then(
      (p) => {
        setPlaces(p);
        setStatus('idle');
      },
      () => setStatus('failed'),
    );
  };

  if (value) {
    return (
      <div className="place-chosen">
        <span>{placeLabel(value)}</span>
        <button type="button" className="link" onClick={() => onSelect(null)}>
          {t('form.placeChange')}
        </button>
      </div>
    );
  }

  const results = places ? searchPlaces(places, query, 15, more && more.id === shardId ? more.rows : []) : [];
  const pick = (p: PlaceEntry) => {
    onSelect({
      name: p.name,
      admin: p.admin,
      country: p.country,
      latitude: p.latitude,
      longitude: p.longitude,
      timeZone: p.timeZone,
    });
    setQuery('');
  };
  const listId = `${id}-list`;
  const showList = query.trim().length >= 2 && places !== null;

  return (
    <div className="place-search">
      <input
        type="text"
        role="combobox"
        aria-expanded={showList}
        aria-controls={listId}
        aria-activedescendant={showList && results[active] ? `${id}-opt-${active}` : undefined}
        aria-invalid={Boolean(error)}
        autoComplete="off"
        placeholder={t('form.placePlaceholder')}
        value={query}
        onFocus={ensureLoaded}
        onChange={(e) => {
          setQuery(e.target.value);
          setActive(0);
          ensureLoaded();
        }}
        onKeyDown={(e) => {
          if (!showList || results.length === 0) return;
          if (e.key === 'ArrowDown') {
            e.preventDefault();
            setActive((a) => Math.min(results.length - 1, a + 1));
          } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setActive((a) => Math.max(0, a - 1));
          } else if (e.key === 'Enter') {
            e.preventDefault();
            pick(results[active]);
          }
        }}
      />
      {status === 'loading' && <p className="note">{t('form.placeLoading')}</p>}
      {status === 'failed' && <p className="error">{t('form.placeLoadError')}</p>}
      {showList && (
        <ul id={listId} role="listbox" className="place-results">
          {results.length === 0 && <li className="note">{t('form.placeNoResults')}</li>}
          {results.map((p, i) => (
            <li
              key={`${p.name}-${p.latitude}-${p.longitude}`}
              id={`${id}-opt-${i}`}
              role="option"
              aria-selected={i === active}
              className={i === active ? 'active' : undefined}
              onMouseDown={(e) => {
                e.preventDefault();
                pick(p);
              }}
            >
              <span>{placeLabel(p)}</span>
              {p.alternateNames.find((n) => /[\u0B80-\u0BFF]/.test(n)) && (
                <span className="tamil-name">
                  {' '}
                  · {p.alternateNames.find((n) => /[\u0B80-\u0BFF]/.test(n))}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
