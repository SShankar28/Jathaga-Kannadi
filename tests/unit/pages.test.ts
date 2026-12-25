/**
 * pages.test.ts – the home page and the tables page render in all three languages with all their
 * wording: no raw keys, unfilled placeholders or "undefined".
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterAll, describe, expect, it, vi } from 'vitest';
import { I18nProvider } from '../../src/ui/i18nContext';
import { Home } from '../../src/ui/pages/Home';
import { Reference } from '../../src/ui/pages/Reference';

const noop = () => {};
afterAll(() => {
  vi.unstubAllGlobals();
});

describe('pages have all their wording', () => {
  for (const lang of ['en', 'ta', 'tanglish'])
    it(lang, () => {
      vi.stubGlobal('localStorage', { getItem: () => lang, setItem: noop });
      const pages = [
        createElement(Home, { onJathagam: noop, onPorutham: noop, onGoodDays: noop, onReference: noop }),
        createElement(Reference, { onExample: noop, onHome: noop }),
      ];
      for (const page of pages) {
        const text = renderToStaticMarkup(createElement(I18nProvider, null, page)).replace(/<[^>]+>/g, '\n');
        const bad = text.match(/\b[a-z]+(\.[a-zA-Z0-9]+){1,}\b(?=\n|$)|undefined|\{[a-z]+\}/gm) ?? [];
        expect(
          bad.filter((x) =>
            /^(ref|home|porutham|rasi|nakshatra|planet|deity|tree|ganam|yoni|rajju|weekday|good|palan|app|print)\.|undefined|\{/.test(
              x,
            ),
          ),
        ).toEqual([]);
      }
    });
});
