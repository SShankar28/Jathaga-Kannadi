import { describe, expect, it } from 'vitest';
import glossary from '../../src/i18n/glossary.json';
import { fileKeys, LANGS, t, thithiKey } from '../../src/i18n/t';

describe('i18n', () => {
  it('every key exists in all three language files', () => {
    const [ta, en, tg] = LANGS.map((l) => new Set(fileKeys(l)));
    const all = new Set([...ta, ...en, ...tg]);
    const missing = [...all].filter((k) => !ta.has(k) || !en.has(k) || !tg.has(k));
    expect(missing).toEqual([]);
  });
  it('every glossary term has all three languages, non-empty', () => {
    for (const [key, entry] of Object.entries(glossary.terms)) {
      for (const lang of LANGS)
        expect((entry as Record<string, string>)[lang], `${key}.${lang}`).toBeTruthy();
    }
  });
  it('placeholders are identical across languages', () => {
    const ph = (s: string) =>
      [...s.matchAll(/\{(\w+)\}/g)]
        .map((m) => m[1])
        .sort()
        .join(',');
    for (const key of fileKeys('en')) {
      const expected = ph(t('en', key));
      expect(ph(t('ta', key)), key).toBe(expected);
      expect(ph(t('tanglish', key)), key).toBe(expected);
    }
  });
  it('fills parameters and falls back to the glossary', () => {
    expect(t('en', 'dasa.lordDasa', { lord: 'Venus' })).toBe('Venus dasa');
    expect(t('ta', 'planet.Saturn')).toBe('சனி');
    expect(t('tanglish', 'rasi.0')).toBe('Mesham');
    expect(t('en', 'no.such.key')).toBe('no.such.key');
  });
  it('the disclaimer text matches the agreed wording', () => {
    expect(t('en', 'disclaimer.full')).toMatch(/^The calculations and predictions in this report/);
    expect(t('ta', 'disclaimer.full')).toMatch(/^இந்த அறிக்கையில்/);
  });
  it('thithi names: Pournami at 14, Amavasai at 29, shared names otherwise', () => {
    expect(thithiKey(0)).toBe('thithi.0');
    expect(thithiKey(14)).toBe('thithi.14');
    expect(thithiKey(15)).toBe('thithi.0');
    expect(thithiKey(28)).toBe('thithi.13');
    expect(thithiKey(29)).toBe('thithi.15');
  });
  it('every t() key used in the UI source exists in the language files or glossary', () => {
    const sources = import.meta.glob('../../src/ui/**/*.{ts,tsx}', {
      query: '?raw',
      import: 'default',
      eager: true,
    }) as Record<string, string>;
    expect(Object.keys(sources).length).toBeGreaterThan(5);
    const used = new Set<string>();
    for (const text of Object.values(sources)) {
      for (const m of text.matchAll(/\bt\(\s*'([\w.]+)'/g)) used.add(m[1]);
    }
    const known = new Set([...fileKeys('en'), ...Object.keys(glossary.terms)]);
    expect([...used].filter((k) => !known.has(k))).toEqual([]);
  });
});
