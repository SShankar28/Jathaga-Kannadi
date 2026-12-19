/**
 * t.ts – the tiny translation helper.
 *
 * t(lang, key, params) looks the key up in the language file first, then in the shared glossary
 * (astrology terms), and fills {placeholders} from params. A missing key returns the key itself,
 * so a gap is visible on screen instead of failing silently (and the parity test catches it).
 * Pure: no React here. The UI wraps it in a context hook (src/ui/i18nContext.tsx).
 */
import en from './en.json';
import glossary from './glossary.json';
import ta from './ta.json';
import tanglish from './tanglish.json';

export type Lang = 'ta' | 'en' | 'tanglish';
export const LANGS: Lang[] = ['ta', 'en', 'tanglish'];

type Dict = Record<string, unknown>;
const FILES: Record<Lang, Dict> = { ta, en, tanglish };
const TERMS = glossary.terms as Record<string, Record<Lang, string>>;

export type Params = Record<string, string | number>;

export function t(lang: Lang, key: string, params?: Params): string {
  const fromFile = FILES[lang][key];
  const raw = typeof fromFile === 'string' ? fromFile : (TERMS[key]?.[lang] ?? key);
  if (!params) return raw;
  return raw.replace(/\{(\w+)\}/g, (m, name: string) => (name in params ? String(params[name]) : m));
}

/** True if the key exists in the language file or the glossary. */
export function hasKey(lang: Lang, key: string): boolean {
  return typeof FILES[lang][key] === 'string' || TERMS[key]?.[lang] !== undefined;
}

/** Translation keys in a language file (metadata entries starting with "_" excluded). */
export function fileKeys(lang: Lang): string[] {
  return Object.keys(FILES[lang]).filter((k) => !k.startsWith('_'));
}

/** Thithi index 0–29 → glossary key (Valarpirai and Theipirai share the 1–14 names). */
export function thithiKey(index: number): string {
  if (index === 14) return 'thithi.14'; // Pournami
  if (index === 29) return 'thithi.15'; // Amavasai
  return `thithi.${index % 15}`;
}
