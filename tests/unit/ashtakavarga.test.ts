import { describe, expect, it } from 'vitest';
import data from '../../src/data/ashtakavarga.json';
import { AV_PLANETS, computeAshtakavarga } from '../../src/engine/strength/ashtakavarga';

type Rasis = Parameters<typeof computeAshtakavarga>[0];
const allIn = (r: number): Rasis => ({
  Sun: r,
  Moon: r,
  Mars: r,
  Mercury: r,
  Jupiter: r,
  Venus: r,
  Saturn: r,
  Lagna: r,
});

describe('Ashtakavarga tables', () => {
  it('each planet’s table has its classical number of bindus (Sun 48 … Saturn 39)', () => {
    for (const p of AV_PLANETS) {
      const total = Object.values(data.places[p]).reduce((s, list) => s + list.length, 0);
      expect(total, p).toBe(data.expectedTotals[p]);
    }
  });

  it('no house is listed twice in a row of the table', () => {
    for (const p of AV_PLANETS)
      for (const list of Object.values(data.places[p])) expect(new Set(list).size).toBe(list.length);
  });
});

describe('computeAshtakavarga', () => {
  it('every chart: BAV totals are fixed, SAV totals 337, no rasi above 8', () => {
    let seed = 11;
    const rnd = () => (seed = (seed * 48271) % 2147483647) % 12;
    for (let i = 0; i < 200; i++) {
      const rasis: Rasis = {
        Sun: rnd(),
        Moon: rnd(),
        Mars: rnd(),
        Mercury: rnd(),
        Jupiter: rnd(),
        Venus: rnd(),
        Saturn: rnd(),
        Lagna: rnd(),
      };
      const av = computeAshtakavarga(rasis);
      for (const p of AV_PLANETS) {
        expect(av.bav[p].reduce((s, x) => s + x, 0)).toBe(data.expectedTotals[p]);
        expect(Math.max(...av.bav[p])).toBeLessThanOrEqual(8);
      }
      expect(av.sav.reduce((s, x) => s + x, 0)).toBe(337);
    }
  });

  it('hand-worked: everything in Mesham, Sun’s BAV', () => {
    const av = computeAshtakavarga(allIn(0));
    // House 1 (Mesham): only Sun, Mars and Saturn list 1 → 3.
    expect(av.bav.Sun[0]).toBe(3);
    // House 11 (Kumbam): every contributor except Venus lists 11 → 7.
    expect(av.bav.Sun[10]).toBe(7);
    // House 5 (Simmam): Mercury and Jupiter → 2.
    expect(av.bav.Sun[4]).toBe(2);
  });

  it('moving every contributor shifts the result by the same number of rasis', () => {
    const a = computeAshtakavarga(allIn(0));
    const b = computeAshtakavarga(allIn(3));
    for (const p of AV_PLANETS) for (let r = 0; r < 12; r++) expect(b.bav[p][(r + 3) % 12]).toBe(a.bav[p][r]);
  });
});
