/**
 * App.tsx – page switching and app-wide state.
 *
 * State lives only in memory: refreshing clears everything. Birth data is never put in the URL,
 * localStorage, cookies or the console. Only the language preference may be stored (config.ts).
 * The public rasi palan and good-days pages (no personal data) can be opened directly with the
 * #rasi-palan and #good-days links.
 */
import { useMemo, useState } from 'react';
import { OTHER_AYANAMSAS } from '../engine/ayanamsa';
import { DEFAULT_SETTINGS } from '../engine/settings';
import { jdFromEpochMs } from '../engine/time';
import type { BirthInput, Settings } from '../engine/types';
import { LANGS } from '../i18n/t';
import { SOURCE_URL } from './config';
import { useI18n } from './i18nContext';
import { About } from './pages/About';
import { Home } from './pages/Home';
import { JathagamForm } from './pages/JathagamForm';
import { JathagamReport } from './pages/JathagamReport';
import { Porutham } from './pages/Porutham';
import { GoodDays } from './pages/GoodDays';
import { RasiPalan } from './pages/RasiPalan';
import { useEphemeris } from './useEphemeris';

type Page = 'home' | 'form' | 'report' | 'porutham' | 'about' | 'palan' | 'goodDays';
const PALAN_HASH = '#rasi-palan';
const GOOD_DAYS_HASH = '#good-days';
const PUBLIC_HASH: Partial<Record<Page, string>> = { palan: PALAN_HASH, goodDays: GOOD_DAYS_HASH };

export function App() {
  const { t, lang, setLang } = useI18n();
  const { eph, failed } = useEphemeris();
  const [page, setPage] = useState<Page>(() =>
    window.location.hash === PALAN_HASH
      ? 'palan'
      : window.location.hash === GOOD_DAYS_HASH
        ? 'goodDays'
        : 'home',
  );
  const [input, setInput] = useState<BirthInput | null>(null);
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  // The injected clock: read once per report so "running dasa" is stable while viewing.
  const [nowJd, setNowJd] = useState(() => jdFromEpochMs(Date.now()));

  const ayanamsaNames = useMemo(
    () => (eph ? Object.fromEntries(OTHER_AYANAMSAS.map((m) => [m, eph.ayanamsaName(m)])) : {}),
    [eph],
  );

  const go = (p: Page) => {
    setPage(p);
    // Only the public pages (rasi palan, good days) get a link of their own; no other state ever goes
    // in the URL.
    const url = window.location.pathname + window.location.search + (PUBLIC_HASH[p] ?? '');
    window.history.replaceState(null, '', url);
    window.scrollTo(0, 0);
  };
  const startAgain = () => {
    setInput(null);
    setSettings(DEFAULT_SETTINGS);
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
            onPorutham={() => go('porutham')}
            onPalan={() => go('palan')}
            onGoodDays={() => go('goodDays')}
          />
        )}
        {page === 'palan' && <RasiPalan eph={eph} nowJd={nowJd} onHome={() => go('home')} />}
        {page === 'goodDays' && <GoodDays eph={eph} nowJd={nowJd} onHome={() => go('home')} />}
        {page === 'form' && (
          <JathagamForm
            initial={input}
            settings={settings}
            onSettingsChange={setSettings}
            ayanamsaNames={ayanamsaNames}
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
            settings={settings}
            onSettingsChange={setSettings}
            eph={eph}
            nowJd={nowJd}
            ayanamsaNames={ayanamsaNames}
            onStartAgain={startAgain}
          />
        )}
        {page === 'porutham' && (
          <Porutham
            settings={settings}
            onSettingsChange={setSettings}
            ayanamsaNames={ayanamsaNames}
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
