/**
 * i18nContext.tsx – makes the current language and a bound t() available to every component.
 * Changing language only re-renders; it never recalculates the chart.
 */
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { LANGS, t as translate, type Lang, type Params } from '../i18n/t';
import { REMEMBER_LANGUAGE } from './config';

const STORAGE_KEY = 'jk.lang';

interface I18n {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: (key: string, params?: Params) => string;
}

const Ctx = createContext<I18n | null>(null);

function initialLang(): Lang {
  if (REMEMBER_LANGUAGE) {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved && (LANGS as string[]).includes(saved)) return saved as Lang;
    } catch {
      /* storage unavailable (private mode) – fall through */
    }
  }
  return 'ta';
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(initialLang);
  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    document.documentElement.lang = l === 'en' ? 'en' : l === 'ta' ? 'ta' : 'en-Latn';
    if (REMEMBER_LANGUAGE) {
      try {
        localStorage.setItem(STORAGE_KEY, l);
      } catch {
        /* ignore */
      }
    }
  }, []);
  const value = useMemo<I18n>(
    () => ({ lang, setLang, t: (key, params) => translate(lang, key, params) }),
    [lang, setLang],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useI18n(): I18n {
  const v = useContext(Ctx);
  if (!v) throw new Error('useI18n outside I18nProvider');
  return v;
}
