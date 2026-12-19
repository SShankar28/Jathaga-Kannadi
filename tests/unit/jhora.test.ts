import { describe, expect, it } from 'vitest';
import {
  parseClock,
  parseKaranam,
  parseLongitude,
  parseNakshatra,
  parseThithi,
  parseWeekday,
  parseYogam,
} from '../golden/jhora';

// Tests for the golden-file reader only (formats, not astrology values).
describe('JHora value reader', () => {
  it('reads longitudes in JHora style and plain forms', () => {
    expect(parseLongitude(`3 Pi 45' 36"`)).toBeCloseTo(333.76, 6);
    expect(parseLongitude(`0° Ar 30′ 0″`)).toBeCloseTo(0.5, 9);
    expect(parseLongitude('23-43-24')).toBeCloseTo(23 + 43 / 60 + 24 / 3600, 9);
    expect(parseLongitude(123.5)).toBe(123.5);
    expect(() => parseLongitude('nonsense')).toThrow();
  });
  it('reads thithi names with paksham, and numbers', () => {
    expect(parseThithi('Krishna Tritiya')).toBe(17);
    expect(parseThithi('Shukla Pratipada')).toBe(0);
    expect(parseThithi('Purnima')).toBe(14);
    expect(parseThithi('Amavasya')).toBe(29);
    expect(parseThithi(18)).toBe(17);
    expect(() => parseThithi('Tritiya')).toThrow();
  });
  it('reads other names in several spellings', () => {
    expect(parseWeekday('Wednesday')).toBe(3);
    expect(parseNakshatra('Chitra')).toBe(13);
    expect(parseNakshatra('Poorvaabhaadra')).toBe(24);
    expect(parseNakshatra(1)).toBe(0);
    expect(parseYogam('Dhruva')).toBe(11);
    expect(parseKaranam('Vanija')).toBe(5);
    expect(parseKaranam('Kimstughna')).toBe(10);
    expect(() => parseNakshatra('Xyz')).toThrow();
  });
  it('reads clock times', () => {
    expect(parseClock('06:20:49')).toBe(6 * 3600 + 20 * 60 + 49);
    expect(parseClock('6:20')).toBe(6 * 3600 + 20 * 60);
  });
});
