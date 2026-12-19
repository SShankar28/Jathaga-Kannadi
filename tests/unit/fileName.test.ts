import { describe, expect, it } from 'vitest';
import { fileSafe, jathagamFileName, poruthamFileName } from '../../src/report/fileName';

describe('PDF file names', () => {
  const birth = { year: 1990, month: 3, day: 14, hour: 6, minute: 35 };

  it('follows Jathaga-Kannadi-{name}-{yyyy-mm-dd}', () => {
    expect(jathagamFileName('Priya Raman', birth)).toBe('Jathaga-Kannadi-Priya-Raman-1990-03-14');
  });

  it('leaves the name out when there is none', () => {
    expect(jathagamFileName(undefined, birth)).toBe('Jathaga-Kannadi-1990-03-14');
    expect(jathagamFileName('  ', birth)).toBe('Jathaga-Kannadi-1990-03-14');
  });

  it('keeps Tamil letters (with their vowel signs) and drops characters not allowed in file names', () => {
    expect(fileSafe('பிரியா')).toBe('பிரியா');
    expect(fileSafe('a/b:c*?"<>|d')).toBe('a-b-c-d');
  });

  it('porutham names both people', () => {
    expect(poruthamFileName('Priya', 'Arun Kumar')).toBe('Jathaga-Kannadi-Porutham-Priya-Arun-Kumar');
    expect(poruthamFileName(undefined, undefined)).toBe('Jathaga-Kannadi-Porutham');
  });
});
