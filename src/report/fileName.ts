/**
 * fileName.ts – the suggested PDF file name, passed to the browser through document.title
 * (build spec §10: Jathaga-Kannadi-{name}-{yyyy-mm-dd}.pdf). The browser adds ".pdf" itself.
 * Names keep letters of any script (Tamil included); characters not allowed in file names are dropped.
 */
import type { LocalDateTime } from '../engine/types';

const pad = (n: number) => String(n).padStart(2, '0');

/** Letters and digits of any script, joined by hyphens; '' when nothing usable is left. */
export function fileSafe(text: string | undefined): string {
  return (text ?? '')
    .normalize('NFC')
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .join('-');
}

/** Jathaga-Kannadi-{name}-{yyyy-mm-dd}, using the birth date; the name part is left out when empty. */
export function jathagamFileName(name: string | undefined, birth: LocalDateTime): string {
  const date = `${birth.year}-${pad(birth.month)}-${pad(birth.day)}`;
  return ['Jathaga-Kannadi', fileSafe(name), date].filter(Boolean).join('-');
}

/** Jathaga-Kannadi-Porutham-{bride}-{groom}; names left out when empty. */
export function poruthamFileName(bride: string | undefined, groom: string | undefined): string {
  return ['Jathaga-Kannadi-Porutham', fileSafe(bride), fileSafe(groom)].filter(Boolean).join('-');
}

/** Jathaga-Kannadi-Review-{yyyy-mm-dd}: the astrologer review sheet. No name, on purpose (privacy). */
export function reviewFileName(birth: LocalDateTime): string {
  return `Jathaga-Kannadi-Review-${birth.year}-${pad(birth.month)}-${pad(birth.day)}`;
}
