/**
 * App.tsx – page switching and app-wide state.
 *
 * State lives only in memory: refreshing clears everything. Birth data is never put in the URL,
 * localStorage, cookies or the console. Only the language preference may be stored (config.ts).
 * The public good-days and tables pages (no personal data) can be opened directly with the #good-days
 * and #tables links.
 */
import { useState } from 'react';
import { DEFAULT_SETTINGS } from '../engine/settings';
import { jdFromEpochMs } from '../engine/time';
import type { BirthInput } from '../engine/types';
import { LANGS } from '../i18n/t';
import { SOURCE_URL } from './config';
import { useI18n } from './i18nContext';
import { About } from './pages/About';
import { Home } from './pages/Home';
import { JathagamForm } from './pages/JathagamForm';
import { JathagamReport } from './pages/JathagamReport';
import { Porutham } from './pages/Porutham';
import { GoodDays } from './pages/GoodDays';
import { Reference } from './pages/Reference';
import { useEphemeris } from './useEphemeris';

type Page = 'home' | 'form' | 'report' | 'porutham' | 'about' | 'goodDays' | 'reference';
const PUBLIC_HASH: Partial<Record<Page, string>> = { goodDays: '#good-days', reference: '#tables' };

export function App() {
  const { t, lang, setLang } = useI18n();
  const { eph, failed } = useEphemeris();
  const [page, setPage] = useState<Page>(
    () => (Object.keys(PUBLIC_HASH) as Page[]).find((p) => PUBLIC_HASH[p] === window.location.hash) ?? 'home',
  );
  /** An example couple from the guide, opened from the tables page. */
  const [example, setExample] = useState<{ bride: BirthInput; groom: BirthInput } | null>(null);
  const [input, setInput] = useState<BirthInput | null>(null);
  // The injected clock: read once per report so "running dasa" is stable while viewing.
  const [nowJd, setNowJd] = useState(() => jdFromEpochMs(Date.now()));

  const go = (p: Page) => {
    setPage(p);
    // Only the public pages get a link of their own; no other state ever goes in the URL.
    const url = window.location.pathname + window.location.search + (PUBLIC_HASH[p] ?? '');
    window.history.replaceState(null, '', url);
    window.scrollTo(0, 0);
  };
  const startAgain = () => {
    setInput(null);
    setExample(null);
    go('home');
  };

  return (
    <div className="app">
      <header className="app-header">
        <button type="button" className="brand" onClick={() => go('home')} aria-label={t('nav.home')}>
          <span className="brand-ta">ஜாதக கண்ணாடி</span>
          <span className="brand-en">Jathaga Kannadi</span>
        </button>
        <div className="lang-switch" role="group" aria-label={t('nav.language')}>
          {LANGS.map((l) => (
            <button
              key={l}
              type="button"
              aria-pressed={lang === l}
              className={lang === l ? 'active' : undefined}
              onClick={() => setLang(l)}
            >
              {t(`lang.${l}`)}
            </button>
          ))}
        </div>
      </header>

      <main className="app-main">
        {failed && (
          <p className="error" role="alert">
            {t('error.engineLoad')}
          </p>
        )}
        {page === 'home' && (
          <Home
            onJathagam={() => go('form')}
            onPorutham={() => {
              setExample(null);
              go('porutham');
            }}
            onReference={() => go('reference')}
            onGoodDays={() => go('goodDays')}
          />
        )}
        {page === 'goodDays' && <GoodDays eph={eph} nowJd={nowJd} onHome={() => go('home')} />}
        {page === 'reference' && (
          <Reference
            onExample={(bride, groom) => {
              setExample({ bride, groom });
              go('porutham');
            }}
            onHome={() => go('home')}
          />
        )}
        {page === 'form' && (
          <JathagamForm
            initial={input}
            onConfirm={(i) => {
              setInput(i);
              setNowJd(jdFromEpochMs(Date.now()));
              go('report');
            }}
          />
        )}
        {page === 'report' && input && !eph && !failed && <p className="note">{t('loading.engine')}</p>}
        {page === 'report' && input && eph && (
          <JathagamReport
            input={input}
            settings={DEFAULT_SETTINGS}
            eph={eph}
            nowJd={nowJd}
            onStartAgain={startAgain}
          />
        )}
        {page === 'porutham' && (
          <Porutham
            example={example}
            settings={DEFAULT_SETTINGS}
            eph={eph}
            nowJd={nowJd}
            onStartAgain={startAgain}
          />
        )}
        {page === 'about' && <About />}
      </main>

      <footer className="app-footer">
        <p>{t('disclaimer.short')}</p>
        <nav>
          <a href={SOURCE_URL} rel="noopener noreferrer" target="_blank">
            {t('footer.sourceCode')}
          </a>
          <button type="button" className="link" onClick={() => go('about')}>
            {t('footer.about')}
          </button>
        </nav>
      </footer>
    </div>
  );
}
