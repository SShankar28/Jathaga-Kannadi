import { describe, expect, it } from 'vitest';
import nakshatraData from '../../src/data/nakshatras.json';
import { bandOf, rasiCount, scorePorutham, starCount } from '../../src/rules/porutham/scoring';

/** Rasi of a star's first pada (used for the 27×27 grid). */
const rasiOfStar = (s: number) => Math.floor((s * 4) / 9);
const place = (s: number, rasi = rasiOfStar(s)) => ({ star: s, rasi });
const row = (b: number, g: number, id: string) =>
  scorePorutham(place(b), place(g)).rows.find((r) => r.id === id)!;

describe('porutham', () => {
  it('counts from bride to groom, own star = 1', () => {
    expect(starCount(3, 3)).toBe(1);
    expect(starCount(3, 4)).toBe(2);
    expect(starCount(26, 0)).toBe(2);
    expect(starCount(4, 3)).toBe(27);
    expect(rasiCount(11, 0)).toBe(2);
    expect(rasiCount(0, 7)).toBe(8);
  });

  it('rajju fails exactly when both stars are in the same rajju group, and is critical', () => {
    for (let b = 0; b < 27; b++)
      for (let g = 0; g < 27; g++) {
        const r = row(b, g, 'rajju');
        const same = nakshatraData.rajju[b] === nakshatraData.rajju[g];
        expect(r.score).toBe(same ? 0 : 1);
        expect(r.critical).toBe(same);
      }
    expect(row(4, 22, 'rajju').score).toBe(0); // Mirugasirisham–Avittam: both Siro
  });

  it('vedhai pairs fail both ways, including the Mirugasirisham–Chithirai–Avittam triple', () => {
    for (const [a, b] of [
      [0, 17],
      [9, 26],
      [4, 13],
      [13, 22],
      [4, 22],
    ]) {
      expect(row(a, b, 'vedhai').score).toBe(0);
      expect(row(b, a, 'vedhai').critical).toBe(true);
    }
    expect(row(0, 1, 'vedhai').score).toBe(1);
  });

  it('mahendram and stree deergham follow the counts', () => {
    expect(row(0, 3, 'mahendram').score).toBe(1); // count 4
    expect(row(0, 4, 'mahendram').score).toBe(0); // count 5
    expect(row(0, 14, 'streeDeergham').score).toBe(1); // count 15
    expect(row(0, 6, 'streeDeergham').score).toBe(0.5); // count 7
    expect(row(0, 5, 'streeDeergham').score).toBe(0); // count 6
  });

  it('ganam: same 1, Deva–Manushya 1, with Rakshasa 0', () => {
    expect(row(0, 4, 'ganam').score).toBe(1); // Deva–Deva
    expect(row(0, 1, 'ganam').score).toBe(1); // Deva–Manushya
    expect(row(0, 2, 'ganam').score).toBe(0); // Deva–Rakshasa
  });

  it('yoni: same animal 1, enemy pair 0, any other pair 1', () => {
    expect(row(0, 23, 'yoni').score).toBe(1); // horse–horse
    expect(row(0, 14, 'yoni').score).toBe(0); // horse–buffalo
    expect(row(0, 1, 'yoni').score).toBe(1); // horse–elephant
  });

  it('rasi porutham fails at 6/8 and 2, matches at 12 (methodology doc)', () => {
    const r = (b: number, g: number) =>
      scorePorutham({ star: 0, rasi: b }, { star: 0, rasi: g }).rows.find((x) => x.id === 'rasi')!;
    expect(r(0, 5).score).toBe(0);
    expect(r(0, 7).score).toBe(0);
    expect(r(0, 1).score).toBe(0);
    expect(r(0, 11).score).toBe(1);
    expect(r(0, 6).score).toBe(1);
    expect(r(0, 5).reasonKey).toBe('porutham.reason.shashtashtakam');
  });

  it('rasi athipathi uses natural friendship both ways', () => {
    const r = (b: number, g: number) =>
      scorePorutham({ star: 0, rasi: b }, { star: 0, rasi: g }).rows.find((x) => x.id === 'rasiAthipathi')!;
    expect(r(0, 7).score).toBe(1); // Mars–Mars
    expect(r(0, 4).score).toBe(1); // Mars–Sun friends both ways
    expect(r(4, 6).score).toBe(0); // Sun–Venus enemies
    expect(r(2, 1).score).toBe(1); // Mercury–Venus: friends both ways
    expect(r(0, 1).score).toBe(0.5); // Mars–Venus: neutral both ways
  });

  it('bands and eka nakshatram', () => {
    expect(bandOf(10)).toBe('uthamam');
    expect(bandOf(7)).toBe('uthamam');
    expect(bandOf(6)).toBe('madhyamam');
    expect(bandOf(5)).toBe('madhyamam');
    expect(bandOf(4)).toBe('adhamam');
    expect(bandOf(9, true)).toBe('notRecommended');
    expect(scorePorutham(place(3), place(3)).ekaNakshatram).toBe('unknown');
    expect(scorePorutham(place(3), place(4)).ekaNakshatram).toBeNull();
  });

  it('27×27 snapshot – any change to a table shows up here in review', () => {
    const lines: string[] = [];
    for (let b = 0; b < 27; b++)
      for (let g = 0; g < 27; g++) {
        const r = scorePorutham(place(b), place(g));
        lines.push(
          `${b}>${g} ${r.rows.map((x) => x.score).join(' ')} = ${r.total}${r.criticalFailures.length ? ' !' + r.criticalFailures.join(',') : ''}`,
        );
      }
    expect(lines.length).toBe(729);
    expect(lines.join('\n')).toMatchSnapshot();
  });

  it('vasiyam follows the methodology table, one way is enough', () => {
    const v = (b: number, g: number) =>
      scorePorutham({ star: 0, rasi: b }, { star: 0, rasi: g }).rows.find((x) => x.id === 'vasiyam')!.score;
    expect(v(6, 5)).toBe(1); // Thulam → Kanni
    expect(v(10, 11)).toBe(1); // Kumbam → Meenam
    expect(v(10, 0)).toBe(0); // Kumbam – Mesham: neither way
    expect(v(1, 0)).toBe(0); // Rishabam – Mesham: neither way
  });

  it('passes and main five', () => {
    const r = scorePorutham({ star: 0, rasi: 0 }, { star: 13, rasi: 6 });
    expect(r.passes).toBe(r.rows.filter((x) => x.score === 1).length);
    expect(r.mainFivePasses).toBeLessThanOrEqual(5);
  });
});
