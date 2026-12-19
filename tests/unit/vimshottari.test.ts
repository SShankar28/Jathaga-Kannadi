import { describe, expect, it } from 'vitest';
import {
  computeVimshottari,
  lordsFrom,
  runningPeriods,
  subPeriods,
  vimshottariBalance,
} from '../../src/engine/dasa/vimshottari';
import { NAKSHATRA_SPAN } from '../../src/engine/nakshatra';

const Y = 365.25;

describe('Vimshottari balance', () => {
  it('Moon at the very start of Aswini → full 7 years of Ketu', () => {
    expect(vimshottariBalance(0)).toMatchObject({ lord: 'Ketu', balanceYears: 7 });
  });
  it('Moon in the middle of Bharani → 10 of 20 Venus years left', () => {
    const b = vimshottariBalance(NAKSHATRA_SPAN * 1.5);
    expect(b.lord).toBe('Venus');
    expect(b.balanceYears).toBeCloseTo(10, 10);
  });
  it('Moon three-quarters through Rohini → 2.5 Moon years left', () => {
    expect(vimshottariBalance(NAKSHATRA_SPAN * 3.75).balanceYears).toBeCloseTo(2.5, 10);
  });
  it('Moon at the end of Revathi → almost nothing of Mercury left', () => {
    const b = vimshottariBalance(359.99999);
    expect(b.lord).toBe('Mercury');
    expect(b.balanceYears).toBeLessThan(0.0001);
  });
});

describe('Vimshottari periods', () => {
  it('lord order', () => {
    expect(lordsFrom('Moon')).toEqual([
      'Moon',
      'Mars',
      'Rahu',
      'Jupiter',
      'Saturn',
      'Mercury',
      'Ketu',
      'Venus',
      'Sun',
    ]);
  });
  it('bhuktis fill the mahadasa exactly, starting with the mahadasa lord', () => {
    const subs = subPeriods('Venus', 0, 20 * Y);
    expect(subs[0].lord).toBe('Venus');
    expect(subs[0].endJdUt).toBeCloseTo((20 * 20 * Y) / 120, 9); // Venus–Venus = 3 years 4 months
    expect(subs[8].endJdUt).toBeCloseTo(20 * Y, 9);
    expect(subs[1].lord).toBe('Sun');
    expect(subs[1].endJdUt - subs[1].startJdUt).toBeCloseTo(1 * Y, 9); // Venus–Sun = 1 year
  });
  it('covers at least 120 years after birth and starts before birth by the elapsed part', () => {
    const birth = 2451545;
    const d = computeVimshottari(NAKSHATRA_SPAN * 1.5, birth, Y);
    expect(d.birthLord).toBe('Venus');
    expect(d.mahadasas[0].startJdUt).toBeCloseTo(birth - 10 * Y, 6);
    expect(d.mahadasas[0].endJdUt).toBeCloseTo(birth + 10 * Y, 6);
    expect(d.mahadasas.at(-1)!.endJdUt).toBeGreaterThanOrEqual(birth + 120 * Y);
    for (let i = 1; i < d.mahadasas.length; i++)
      expect(d.mahadasas[i].startJdUt).toBe(d.mahadasas[i - 1].endJdUt);
    const antharams = d.mahadasas[0].children![0].children!;
    expect(antharams).toHaveLength(9);
    expect(antharams[0].lord).toBe('Venus');
  });
  it('finds the running mahadasa / bhukti / antharam', () => {
    const birth = 2451545;
    const d = computeVimshottari(0, birth, Y); // Ketu 7 years from birth
    const path = runningPeriods(d, birth + 1);
    expect(path.map((p) => p.lord)).toEqual(['Ketu', 'Ketu', 'Ketu']);
    expect(runningPeriods(d, birth + 7 * Y + 1)[0].lord).toBe('Venus');
  });
});
