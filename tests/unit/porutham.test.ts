/** porutham.test.ts – the ten star poruthams against the rules of the owner's guidebook. */
import { describe, expect, it } from 'vitest';
import nakshatraData from '../../src/data/nakshatras.json';
import { rasisOf } from '../../src/rules/porutham/lookup';
import {
  rasiCount,
  readingOf,
  scorePorutham,
  starCount,
  type MoonPlacement,
  type PoruthamId,
} from '../../src/rules/porutham/scoring';

/** Rasi of a star's first pada (used for the 27×27 grid). */
const rasiOfStar = (s: number) => Math.floor((s * 4) / 9);
const place = (s: number, rasi = rasiOfStar(s)) => ({ star: s, rasi });
const pick = (b: MoonPlacement, g: MoonPlacement, id: PoruthamId) =>
  scorePorutham(b, g).rows.find((r) => r.id === id)!;
const row = (b: number, g: number, id: PoruthamId) => pick(place(b), place(g), id);
/** Rows that depend only on the two rasis. */
const byRasi = (b: number, g: number, id: PoruthamId) => pick({ star: 0, rasi: b }, { star: 1, rasi: g }, id);

describe('porutham', () => {
  it('counts from bride to groom, own star = 1', () => {
    expect(starCount(3, 3)).toBe(1);
    expect(starCount(3, 4)).toBe(2);
    expect(starCount(26, 0)).toBe(2);
    expect(starCount(4, 3)).toBe(27);
    expect(rasiCount(11, 0)).toBe(2);
    expect(rasiCount(0, 7)).toBe(8);
  });

  it('dinam uses the Tamil list: 17, 22 and 27 are rejected', () => {
    expect(row(0, 1, 'dinam').score).toBe(1); // count 2
    expect(row(0, 2, 'dinam').score).toBe(0); // count 3
    for (const count of [17, 22, 27]) expect(row(0, count - 1, 'dinam').score).toBe(0);
  });

  it('the same star is graded good, middle or avoid', () => {
    expect([row(3, 3, 'dinam').score, row(0, 0, 'dinam').score, row(1, 1, 'dinam').score]).toEqual([
      1, 0.5, 0,
    ]);
    expect(scorePorutham(place(3), place(3)).ekaNakshatram).toBe('good');
    expect(scorePorutham(place(1), place(1)).ekaNakshatram).toBe('avoid');
    expect(scorePorutham(place(3), place(4)).ekaNakshatram).toBeNull();
  });

  it('ganam: the bride/groom table, and a far groom lifts a Rakshasa bride to middle', () => {
    expect(row(0, 4, 'ganam').score).toBe(1); // Deva–Deva
    expect(row(0, 1, 'ganam').score).toBe(0.5); // Deva bride, Manushya groom
    expect(row(1, 0, 'ganam').score).toBe(1); // Manushya bride, Deva groom
    expect(row(0, 2, 'ganam').score).toBe(0.5); // Deva bride, Rakshasa groom
    expect(row(1, 2, 'ganam').score).toBe(0.5); // Manushya bride, Rakshasa groom
    expect(row(2, 8, 'ganam').score).toBe(1); // Rakshasa–Rakshasa
    expect(row(2, 3, 'ganam').score).toBe(0); // Rakshasa bride, count 2
    expect(row(2, 20, 'ganam').score).toBe(0.5); // Rakshasa bride, Manushya groom, count 19
  });

  it('mahendram and stree deergham follow the counts', () => {
    expect(row(0, 3, 'mahendram').score).toBe(1); // count 4
    expect(row(0, 4, 'mahendram').score).toBe(0); // count 5
    expect(row(0, 14, 'streeDeergham').score).toBe(1); // count 15
    expect(row(0, 6, 'streeDeergham').score).toBe(0.5); // count 7
    expect(row(0, 5, 'streeDeergham').score).toBe(0); // count 6
  });

  it('yoni: same animal 1, enemy pair 0, any other pair half', () => {
    expect(row(0, 23, 'yoni').score).toBe(1); // horse–horse
    expect(row(0, 14, 'yoni').score).toBe(0); // horse–buffalo
    expect(row(0, 1, 'yoni').score).toBe(0.5); // horse–elephant
  });

  it('rasi: by count, with the 7th and the friendly 6/8 exceptions', () => {
    expect(byRasi(0, 1, 'rasi').score).toBe(0); // 2nd: Mars–Venus neutral
    expect(byRasi(1, 2, 'rasi').score).toBe(0.5); // Rishabam–Mithunam 2nd, lords friends
    expect(byRasi(2, 3, 'rasi').score).toBe(0); // Mithunam–Kadagam 2nd, lords enemies
    expect(byRasi(0, 2, 'rasi').score).toBe(0.5); // 3rd
    expect(byRasi(0, 11, 'rasi').score).toBe(0.5); // 12th
    expect(byRasi(0, 6, 'rasi').score).toBe(1); // 7th
    expect(byRasi(3, 9, 'rasi').score).toBe(0); // Kadagam–Magaram 7th
    expect(byRasi(10, 4, 'rasi').score).toBe(0); // Kumbam–Simmam 7th
    expect(byRasi(0, 5, 'rasi').score).toBe(0); // 6th: Mars–Mercury enemies
    expect(byRasi(0, 5, 'rasi').reasonKey).toBe('porutham.reason.shashtashtakam');
    expect(byRasi(0, 7, 'rasi').score).toBe(0.5); // 8th, both ruled by Mars
    expect(byRasi(1, 6, 'rasi').score).toBe(0.5); // 6th, both ruled by Venus
  });

  it('rasi athipathi uses natural friendship both ways', () => {
    expect(byRasi(0, 7, 'rasiAthipathi').score).toBe(1); // Mars–Mars
    expect(byRasi(0, 4, 'rasiAthipathi').score).toBe(1); // Mars–Sun friends both ways
    expect(byRasi(4, 6, 'rasiAthipathi').score).toBe(0); // Sun–Venus enemies
    expect(byRasi(2, 1, 'rasiAthipathi').score).toBe(1); // Mercury–Venus
    expect(byRasi(0, 1, 'rasiAthipathi').score).toBe(0.5); // Mars–Venus: neutral both ways
  });

  it('vasiyam: listed or same rasi 1, listed only in reverse half', () => {
    expect(byRasi(6, 9, 'vasiyam').score).toBe(1); // Thulam → Magaram
    expect(byRasi(9, 6, 'vasiyam').score).toBe(0.5);
    expect(byRasi(2, 2, 'vasiyam').score).toBe(1);
    expect(byRasi(10, 4, 'vasiyam').score).toBe(0);
  });

  it('rajju fails exactly when two different stars share a rajju group, and is critical', () => {
    for (let b = 0; b < 27; b++)
      for (let g = 0; g < 27; g++) {
        if (b === g) continue;
        const r = row(b, g, 'rajju');
        const same = nakshatraData.rajju[b] === nakshatraData.rajju[g];
        expect(r.score).toBe(same ? 0 : 1);
        expect(r.critical).toBe(same);
      }
    expect(row(4, 22, 'rajju').score).toBe(0); // Mirugaseeridam–Avittam: both head
  });

  it('same star: the same-star list replaces the rajju rule when the groom padam comes first', () => {
    expect([row(3, 3, 'rajju').score, row(0, 0, 'rajju').score, row(1, 1, 'rajju').score]).toEqual([
      1, 0.5, 0,
    ]);
    const rohini = (bride: number, groom: number) =>
      pick({ star: 3, rasi: 1, pada: bride }, { star: 3, rasi: 1, pada: groom }, 'rajju');
    expect(rohini(3, 1).score).toBe(1); // the book's Example 5
    expect(rohini(1, 3).critical).toBe(true);
    expect(rohini(2, 2).critical).toBe(true);
    expect(row(3, 3, 'streeDeergham').score).toBe(1);
  });

  it('four poruthams agreeing reduce a rajju failure, for the three couples the book names', () => {
    const named = [
      [
        { star: 7, rasi: 3 },
        { star: 10, rasi: 4 },
      ], // Poosam and Pooram
      [
        { star: 16, rasi: 7 },
        { star: 19, rasi: 8 },
      ], // Anusham and Pooradam
      [
        { star: 25, rasi: 11 },
        { star: 1, rasi: 0 },
      ], // Uthirattathi and Bharani
    ];
    for (const [b, g] of named) expect(scorePorutham(b, g).sameRajju?.reducedBy).toBe('fourAgree');
    // Those three are the only ones without vedhai.
    let n = 0;
    for (let b = 0; b < 27; b++)
      for (let g = 0; g < 27; g++)
        for (const bride of rasisOf(b))
          for (const groom of rasisOf(g)) {
            const r = scorePorutham({ star: b, rasi: bride }, { star: g, rasi: groom });
            if (r.sameRajju?.reducedBy === 'fourAgree' && !r.criticalFailures.includes('vedhai')) n++;
          }
    expect(n).toBe(3);
  });

  it('a rising and a falling star also reduces a rajju failure', () => {
    const rajju = (b: number, g: number) => scorePorutham(place(b), place(g)).sameRajju;
    expect(rajju(3, 5)?.reducedBy).toBe('direction'); // Rohini up, Thiruvathirai down
    expect(rajju(3, 21)?.reducedBy).toBeNull(); // Rohini and Thiruvonam both up
    expect(rajju(4, 13)?.reducedBy).toBeNull(); // head
    expect(rajju(0, 1)).toBeNull();
    expect(rajju(3, 3)).toBeNull(); // same good star: not a failure
  });

  it('mara porutham warns only when neither star has a milk tree', () => {
    const trees = (b: number, g: number) => scorePorutham(place(b), place(g)).trees;
    expect(nakshatraData.milkTree.filter(Boolean)).toHaveLength(15);
    expect(trees(0, 1).warning).toBe(true); // Etti and Nelli
    expect(trees(0, 2).warning).toBe(false); // Athi is a milk tree
  });

  it('flags the three neighbouring pairs in one rasi', () => {
    const pair = (b: number, g: number, rasi: number) =>
      scorePorutham({ star: b, rasi }, { star: g, rasi }).neighbourPair;
    expect(pair(1, 2, 0)).toBe(true); // Bharani–Karthigai
    expect(pair(8, 7, 3)).toBe(true); // Ayilyam–Poosam
    expect(pair(0, 1, 0)).toBe(false);
  });

  it('vedhai pairs fail both ways, including the Mirugaseeridam–Chithirai–Avittam triple', () => {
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

  it('nadi warns for the same nadi, with the book’s exceptions', () => {
    const nadi = (b: MoonPlacement, g: MoonPlacement) => scorePorutham(b, g).nadi.warning;
    expect(nadi(place(3), place(21))).toBe(true); // Rohini, Thiruvonam: both Kapham
    expect(nadi(place(0), place(1))).toBe(false); // different nadi
    expect(nadi({ star: 2, rasi: 1 }, { star: 3, rasi: 1 })).toBe(false); // same rasi, different stars
    expect(nadi({ star: 2, rasi: 0 }, { star: 2, rasi: 1 })).toBe(false); // same star, two rasis
    expect(nadi(place(0), place(5))).toBe(false); // both Vatham, but rasi and rajju agree
    expect(nadi(place(1), place(4))).toBe(true); // Pitham, rasi 2nd with neutral lords
  });

  it('total reading and the Manonmani rule', () => {
    expect([readingOf(7), readingOf(6.5), readingOf(5), readingOf(4.5)]).toEqual([
      'good',
      'average',
      'average',
      'weak',
    ]);
    expect(scorePorutham(place(11, 5), place(3)).manonmani).toBe(true);
    expect(scorePorutham(place(21), place(3)).manonmani).toBe(false); // Rajju fails
  });

  it('the guidebook star examples total 5 and 8.5', () => {
    expect(scorePorutham(place(21, 9), place(3)).total).toBe(5);
    expect(scorePorutham(place(11, 5), place(3)).total).toBe(8.5);
  });

  it('the book: a high score that fails, a vedhai pair and a same-star pair (Examples 2, 4, 5)', () => {
    const two = scorePorutham({ star: 12, rasi: 5 }, { star: 3, rasi: 1 });
    expect(two.rows.map((r) => r.score)).toEqual([0, 0.5, 1, 1, 0.5, 1, 1, 1, 0, 1]);
    expect([two.total, two.criticalFailures]).toEqual([7, ['rajju']]);
    const four = scorePorutham({ star: 2, rasi: 0 }, { star: 15, rasi: 7 });
    expect(four.rows.map((r) => r.score)).toEqual([0, 1, 0, 1, 0.5, 0.5, 1, 1, 0, 0]);
    expect([four.total, four.criticalFailures]).toEqual([5, ['rajju', 'vedhai']]);
    const five = scorePorutham({ star: 3, rasi: 1, pada: 3 }, { star: 3, rasi: 1, pada: 1 });
    expect(five.criticalFailures).toEqual([]);
    expect([five.rows[0].score, five.rows[8].score, five.orderNote]).toEqual([1, 1, null]);
  });

  it('says when the tradition prefers the other order', () => {
    const note = (b: MoonPlacement, g: MoonPlacement) => scorePorutham(b, g).orderNote;
    expect(note({ star: 3, rasi: 1, pada: 1 }, { star: 3, rasi: 1, pada: 2 })).toBe('boyPadaFirst');
    expect(note({ star: 3, rasi: 1, pada: 2 }, { star: 3, rasi: 1, pada: 1 })).toBeNull();
    expect(note(place(3, 1), { star: 4, rasi: 1 })).toBe('boyStarFirst');
    expect(note({ star: 4, rasi: 1 }, place(3, 1))).toBeNull();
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
});

describe('the book’s totals', () => {
  it('scores all 1,242 pairs of different stars as Part 5 counts them', () => {
    const people: { star: number; rasi: number }[] = [];
    for (let quarter = 0; quarter < 108; quarter++) {
      const star = Math.floor(quarter / 4);
      const rasi = Math.floor(quarter / 9);
      if (!people.some((p) => p.star === star && p.rasi === rasi)) people.push({ star, rasi });
    }
    const all = people.flatMap((b) =>
      people.filter((g) => g.star !== b.star).map((g) => scorePorutham(b, g)),
    );
    const failed = all.filter((r) => r.criticalFailures.length);
    const passed = all.filter((r) => !r.criticalFailures.length);
    expect([all.length, passed.length, failed.length]).toEqual([1242, 1008, 234]);
    expect(failed.filter((r) => r.criticalFailures.includes('vedhai'))).toHaveLength(66);
    expect(failed.filter((r) => r.total >= 5)).toHaveLength(133);
    expect(Math.max(...failed.map((r) => r.total))).toBe(7);
    expect(['good', 'average', 'weak'].map((x) => passed.filter((r) => r.reading === x).length)).toEqual([
      217, 619, 172,
    ]);
  });
});
