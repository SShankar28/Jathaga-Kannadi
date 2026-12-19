import { describe, expect, it } from 'vitest';
import { navamsaRasi, navamsaRasiShortcut, NAVAMSA_SPAN } from '../../src/engine/divisional';
import { NAKSHATRA_SPAN, nakshatraLord, nakshatraOf, rasiLord } from '../../src/engine/nakshatra';

describe('nakshatra and pada', () => {
  it('boundaries', () => {
    expect(nakshatraOf(0)).toMatchObject({ index: 0, pada: 1 });
    expect(nakshatraOf(3.3333)).toMatchObject({ index: 0, pada: 1 });
    expect(nakshatraOf(10 / 3)).toMatchObject({ index: 0, pada: 2 });
    expect(nakshatraOf(13.3333)).toMatchObject({ index: 0, pada: 4 });
    expect(nakshatraOf(40 / 3)).toMatchObject({ index: 1, pada: 1 });
    expect(nakshatraOf(359.9999)).toMatchObject({ index: 26, pada: 4 });
    expect(nakshatraOf(360)).toMatchObject({ index: 0, pada: 1 });
  });
  it('Chithirai straddles Kanni/Thulam: 180° is Chithirai pada 3', () => {
    expect(nakshatraOf(180)).toMatchObject({ index: 13, pada: 3 });
  });
  it('lords follow the Vimshottari order', () => {
    expect(nakshatraLord(0)).toBe('Ketu'); // Aswini
    expect(nakshatraLord(9)).toBe('Ketu'); // Magam
    expect(nakshatraLord(18)).toBe('Ketu'); // Moolam
    expect(nakshatraLord(3)).toBe('Moon'); // Rohini
    expect(nakshatraLord(26)).toBe('Mercury'); // Revathi
    expect(nakshatraLord(13)).toBe('Mars'); // Chithirai
    expect(NAKSHATRA_SPAN * 27).toBeCloseTo(360, 12);
  });
  it('rasi lords', () => {
    expect([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(rasiLord)).toEqual([
      'Mars',
      'Venus',
      'Mercury',
      'Moon',
      'Sun',
      'Mercury',
      'Venus',
      'Mars',
      'Jupiter',
      'Saturn',
      'Saturn',
      'Jupiter',
    ]);
  });
});

describe('navamsa (D9)', () => {
  it('traditional rule and shortcut agree for every one of the 108 navamsas', () => {
    for (let i = 0; i < 108; i++) {
      for (const offset of [0.0001, NAVAMSA_SPAN / 2, NAVAMSA_SPAN - 0.0001]) {
        const lon = i * NAVAMSA_SPAN + offset;
        expect(navamsaRasi(lon)).toBe(navamsaRasiShortcut(lon));
      }
    }
  });
  it('spot values', () => {
    expect(navamsaRasi(0.5)).toBe(0); // Mesham 1st navamsa → Mesham (movable starts from itself)
    expect(navamsaRasi(30.5)).toBe(9); // Rishabam 1st → Magaram (fixed: 9th from itself)
    expect(navamsaRasi(60.5)).toBe(6); // Mithunam 1st → Thulam (dual: 5th from itself)
    expect(navamsaRasi(119.9)).toBe(11); // Kadagam last → Meenam (water rasis end in Meenam)
    expect(navamsaRasi(359.9)).toBe(11); // Meenam last → Meenam (vargottama)
  });
});
