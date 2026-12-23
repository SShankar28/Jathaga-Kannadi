/**
 * scoring.ts – the 10 Tamil poruthams, plus the checks that go with them (nadi, milk trees, the
 * Manonmani rule, same-star grading and the rising/falling side of a Rajju failure), as the owner's
 * Thirumana Porutham guidebook gives them.
 *
 * Input: the bride's and groom's Moon star (0–26), Moon rasi (0–11) and, when known, pada. Pure: no
 * ephemeris needed, so all 27×27 star pairs can be tested directly. Counts go FROM the bride TO the
 * groom, with the bride's own star/rasi counted as 1.
 *
 * Each row returns a score (1 / 0.5 / 0), the facts used (as glossary keys, so the UI can show them in
 * any language) and a reason key – together they make the "Why?" line.
 * All tables: src/rules/porutham/tables.json and src/data/nakshatras.json (reviewStatus: pending).
 */
import nakshatraData from '../../data/nakshatras.json';
import planetData from '../../data/planets.json';
import { rasiLord } from '../../engine/nakshatra';
import tables from './tables.json';

export type Score = 0 | 0.5 | 1;
export type PoruthamId =
  | 'dinam'
  | 'ganam'
  | 'mahendram'
  | 'streeDeergham'
  | 'yoni'
  | 'rasi'
  | 'rasiAthipathi'
  | 'vasiyam'
  | 'rajju'
  | 'vedhai';
export const PORUTHAM_IDS: PoruthamId[] = [
  'dinam',
  'ganam',
  'mahendram',
  'streeDeergham',
  'yoni',
  'rasi',
  'rasiAthipathi',
  'vasiyam',
  'rajju',
  'vedhai',
];

export interface MoonPlacement {
  star: number;
  rasi: number;
  pada?: number;
}

export interface PoruthamRow {
  id: PoruthamId;
  score: Score;
  /** Glossary keys describing the bride's side, e.g. ['nakshatra.3', 'ganam.manushya']. */
  bride: string[];
  groom: string[];
  /** Star count (1–27) or rasi count (1–12) used, when the rule counts. */
  count?: number;
  /** i18n key of the verdict sentence, e.g. 'porutham.reason.sameGanam'. */
  reasonKey: string;
  /** Rajju or Vedhai failure: a serious warning whatever the total. */
  critical: boolean;
}

/** What the total means when Rajju and Vedhai both pass. */
export type Reading = 'good' | 'average' | 'weak';
export type EkaNakshatram = 'good' | 'middle' | 'avoid';
export type RajjuGroup = 'paada' | 'kati' | 'nabhi' | 'kanta' | 'siro';

export interface PoruthamResult {
  rows: PoruthamRow[];
  total: number;
  reading: Reading;
  criticalFailures: PoruthamId[];
  /** Set when both have the same star. */
  ekaNakshatram: EkaNakshatram | null;
  /**
   * Set when Rajju fails. `reducedBy` names the star-based reduction that could apply; it counts only
   * when both charts are also healthy in the 7th and 8th (chartMatch.ts).
   */
  sameRajju: { group: RajjuGroup; reducedBy: 'direction' | 'fourAgree' | null } | null;
  nadi: { bride: string; groom: string; warning: boolean };
  /** Mara porutham: warning when neither star has a milk tree. */
  trees: { bride: boolean; groom: boolean; warning: boolean };
  /** Both in one rasi with one of the three neighbouring star pairs the book treats as middle. */
  neighbourPair: boolean;
  /** One of Dinam/Ganam, one of Mahendram/Rasi/Nadi, and all of Yoni, Rajju, Vedhai. */
  manonmani: boolean;
  /** Advice on the order of the two stars or padams, when the tradition prefers the other order. */
  orderNote: 'boyPadaFirst' | 'boyStarFirst' | null;
}

type Ganam = 'deva' | 'manushya' | 'rakshasa';
type Relation = 'friend' | 'neutral' | 'enemy';
const GANAM = nakshatraData.ganam as Ganam[];
const YONI = nakshatraData.yoni as { animal: string; sex: 'm' | 'f' }[];
const RAJJU = nakshatraData.rajju as RajjuGroup[];
const DIRECTION = nakshatraData.rajjuDirection as ('up' | 'down' | null)[];
const NADI = nakshatraData.nadi as string[];
const MILK = nakshatraData.milkTree as boolean[];
const VEDHAI = nakshatraData.vedhaiGroups as number[][];
const FRIENDSHIP = planetData.naturalFriendship as Record<
  string,
  Record<'friends' | 'neutral' | 'enemies', string[]>
>;

/** Count from one star to another, 1–27 (same star = 1). */
export function starCount(from: number, to: number): number {
  return ((((to - from) % 27) + 27) % 27) + 1;
}
/** Count from one rasi to another, 1–12 (same rasi = 1). */
export function rasiCount(from: number, to: number): number {
  return ((((to - from) % 12) + 12) % 12) + 1;
}

const star = (s: number) => `nakshatra.${s}`;
const rasiKey = (r: number) => `rasiShort.${r}`;
const reason = (score: Score) =>
  score === 1 ? 'porutham.reason.good' : score === 0.5 ? 'porutham.reason.medium' : 'porutham.reason.notGood';

function starRow(id: PoruthamId, b: MoonPlacement, g: MoonPlacement, score: Score): PoruthamRow {
  return {
    id,
    score,
    bride: [star(b.star)],
    groom: [star(g.star)],
    count: starCount(b.star, g.star),
    reasonKey: reason(score),
    critical: false,
  };
}

export function ekaGrade(s: number): EkaNakshatram {
  const t = tables.ekaNakshatram;
  return t.good.includes(s) ? 'good' : t.middle.includes(s) ? 'middle' : 'avoid';
}

function dinam(b: MoonPlacement, g: MoonPlacement): PoruthamRow {
  if (b.star === g.star) {
    const grade = ekaGrade(b.star);
    const score: Score = grade === 'good' ? 1 : grade === 'middle' ? 0.5 : 0;
    return { ...starRow('dinam', b, g, score), reasonKey: `porutham.reason.eka.${grade}` };
  }
  return starRow('dinam', b, g, tables.dinam.goodCounts.includes(starCount(b.star, g.star)) ? 1 : 0);
}

function ganam(b: MoonPlacement, g: MoonPlacement): PoruthamRow {
  const bg = GANAM[b.star];
  const gg = GANAM[g.star];
  const t = tables.ganam;
  let score = t.table[bg][gg] as Score;
  let reasonKey =
    bg === gg
      ? 'porutham.reason.sameGanam'
      : bg === 'rakshasa' || gg === 'rakshasa'
        ? 'porutham.reason.rakshasaGanam'
        : 'porutham.reason.devaManushya';
  if (bg === 'rakshasa' && gg !== 'rakshasa' && starCount(b.star, g.star) > t.rakshasaBrideMiddleAbove) {
    score = 0.5;
    reasonKey = 'porutham.reason.rakshasaFar';
  }
  return {
    id: 'ganam',
    score,
    bride: [star(b.star), `ganam.${bg}`],
    groom: [star(g.star), `ganam.${gg}`],
    reasonKey,
    critical: false,
  };
}

function mahendram(b: MoonPlacement, g: MoonPlacement): PoruthamRow {
  const hit = tables.mahendram.goodCounts.includes(starCount(b.star, g.star));
  return starRow('mahendram', b, g, hit ? 1 : 0);
}

function streeDeergham(b: MoonPlacement, g: MoonPlacement): PoruthamRow {
  const count = starCount(b.star, g.star);
  const t = tables.streeDeergham;
  const good = count > t.goodAbove || (count === 1 && t.sameStarGood);
  return starRow('streeDeergham', b, g, good ? 1 : count >= t.mediumFrom ? 0.5 : 0);
}

function yoni(b: MoonPlacement, g: MoonPlacement): PoruthamRow {
  const ba = YONI[b.star].animal;
  const ga = YONI[g.star].animal;
  const enemy = tables.yoni.enemyPairs.some(([x, y]) => (x === ba && y === ga) || (x === ga && y === ba));
  const [score, reasonKey]: [Score, string] =
    ba === ga
      ? [1, 'porutham.reason.sameYoni']
      : enemy
        ? [0, 'porutham.reason.enemyYoni']
        : [tables.yoni.otherScore as Score, 'porutham.reason.neutralYoni'];
  return {
    id: 'yoni',
    score,
    bride: [star(b.star), `yoni.${ba}`],
    groom: [star(g.star), `yoni.${ga}`],
    reasonKey,
    critical: false,
  };
}

function relation(from: string, to: string): Relation {
  const r = FRIENDSHIP[from];
  if (r.friends.includes(to)) return 'friend';
  if (r.enemies.includes(to)) return 'enemy';
  return 'neutral';
}

/** How two rasi lords stand: the same planet, friends both ways, any enmity, or in between. */
export function lordBond(b: number, g: number): 'same' | 'friends' | 'neutral' | 'enemies' {
  const [x, y] = [rasiLord(b), rasiLord(g)];
  if (x === y) return 'same';
  const there = relation(x, y);
  const back = relation(y, x);
  if (there === 'enemy' || back === 'enemy') return 'enemies';
  return there === 'friend' && back === 'friend' ? 'friends' : 'neutral';
}

function rasi(b: MoonPlacement, g: MoonPlacement): PoruthamRow {
  const count = rasiCount(b.rasi, g.rasi);
  const t = tables.rasi;
  let score = (t.scoreByCount as Record<string, number>)[String(count)] as Score;
  let reasonKey =
    count === 6 || count === 8
      ? 'porutham.reason.shashtashtakam'
      : count === 2
        ? 'porutham.reason.dwirdwadasam'
        : reason(score);
  if (count === 7 && t.seventhNoPairs.some((p) => p.includes(b.rasi) && p.includes(g.rasi))) {
    score = 0;
    reasonKey = reason(score);
  }
  const bond = lordBond(b.rasi, g.rasi);
  if (t.friendlyLordsLift.includes(count) && (bond === 'same' || bond === 'friends')) {
    score = 0.5;
    reasonKey = count === 2 ? 'porutham.reason.dwirdwadasamLifted' : 'porutham.reason.shashtashtakamLifted';
  }
  return {
    id: 'rasi',
    score,
    bride: [rasiKey(b.rasi)],
    groom: [rasiKey(g.rasi)],
    count,
    reasonKey,
    critical: false,
  };
}

function rasiAthipathi(b: MoonPlacement, g: MoonPlacement): PoruthamRow {
  const bond = lordBond(b.rasi, g.rasi);
  const [score, reasonKey]: [Score, string] = {
    same: [1, 'porutham.reason.sameLord'],
    friends: [1, 'porutham.reason.lordsFriends'],
    neutral: [0.5, 'porutham.reason.lordsNeutral'],
    enemies: [0, 'porutham.reason.lordsEnemies'],
  }[bond] as [Score, string];
  return {
    id: 'rasiAthipathi',
    score,
    bride: [rasiKey(b.rasi), `planet.${rasiLord(b.rasi)}`],
    groom: [rasiKey(g.rasi), `planet.${rasiLord(g.rasi)}`],
    reasonKey,
    critical: false,
  };
}

function vasiyam(b: MoonPlacement, g: MoonPlacement): PoruthamRow {
  const table = tables.vasiyam.table as Record<string, number[]>;
  const [score, reasonKey]: [Score, string] =
    b.rasi === g.rasi || table[String(b.rasi)].includes(g.rasi)
      ? [1, 'porutham.reason.vasiyamListed']
      : table[String(g.rasi)].includes(b.rasi)
        ? [tables.vasiyam.reverseOnly as Score, 'porutham.reason.vasiyamOneWay']
        : [0, 'porutham.reason.vasiyamNone'];
  return {
    id: 'vasiyam',
    score,
    bride: [rasiKey(b.rasi)],
    groom: [rasiKey(g.rasi)],
    reasonKey,
    critical: false,
  };
}

/**
 * The same-star conditions: different padams, the groom's first. An unknown padam is not held
 * against the match.
 */
export function sameStarOrderOk(b: MoonPlacement, g: MoonPlacement): boolean {
  return b.pada === undefined || g.pada === undefined || g.pada < b.pada;
}

/**
 * Same star: the same-star list replaces the usual rajju rule, when the padam conditions are met
 * (good 1, middle 0.5, avoid 0).
 */
function rajju(b: MoonPlacement, g: MoonPlacement): PoruthamRow {
  const same = RAJJU[b.star] === RAJJU[g.star];
  let score: Score = same ? 0 : 1;
  let reasonKey = same ? 'porutham.reason.sameRajju' : 'porutham.reason.differentRajju';
  if (b.star === g.star && sameStarOrderOk(b, g)) {
    const grade = ekaGrade(b.star);
    score = grade === 'good' ? 1 : grade === 'middle' ? 0.5 : 0;
    reasonKey = `porutham.reason.eka.${grade}`;
  }
  return {
    id: 'rajju',
    score,
    bride: [star(b.star), `rajju.${RAJJU[b.star]}`],
    groom: [star(g.star), `rajju.${RAJJU[g.star]}`],
    reasonKey,
    critical: score === 0,
  };
}

function vedhai(b: MoonPlacement, g: MoonPlacement): PoruthamRow {
  const hit = b.star !== g.star && VEDHAI.some((grp) => grp.includes(b.star) && grp.includes(g.star));
  return {
    id: 'vedhai',
    score: hit ? 0 : 1,
    bride: [star(b.star)],
    groom: [star(g.star)],
    reasonKey: hit ? 'porutham.reason.vedhaiPair' : 'porutham.reason.noVedhai',
    critical: hit,
  };
}

export function readingOf(total: number): Reading {
  const t = tables.reading;
  return total >= t.goodFrom ? 'good' : total >= t.averageFrom ? 'average' : 'weak';
}

/**
 * The star-based reductions of a Rajju failure: one star rising and the other descending, or rasi,
 * rasi adhipathi, dinam and mahendram all agreeing. Either counts only with both charts healthy.
 */
function rajjuDetail(b: MoonPlacement, g: MoonPlacement, rows: PoruthamRow[]): PoruthamResult['sameRajju'] {
  if (rows.find((r) => r.id === 'rajju')!.score > 0) return null;
  const [x, y] = [DIRECTION[b.star], DIRECTION[g.star]];
  const fourAgree = (['rasi', 'rasiAthipathi', 'dinam', 'mahendram'] as PoruthamId[]).every(
    (id) => rows.find((r) => r.id === id)!.score > 0,
  );
  return {
    group: RAJJU[b.star],
    reducedBy: fourAgree ? 'fourAgree' : x && y && x !== y ? 'direction' : null,
  };
}

export function scorePorutham(bride: MoonPlacement, groom: MoonPlacement): PoruthamResult {
  const rows = [
    dinam,
    ganam,
    mahendram,
    streeDeergham,
    yoni,
    rasi,
    rasiAthipathi,
    vasiyam,
    rajju,
    vedhai,
  ].map((f) => f(bride, groom));
  const score = (id: PoruthamId) => rows.find((r) => r.id === id)!.score;
  const total = rows.reduce((s, r) => s + r.score, 0);
  const sameStar = bride.star === groom.star;
  const sameRasi = bride.rasi === groom.rasi;
  // Nadi: the same nadi is a warning, except same rasi with different stars, same star in two rasis,
  // or rasi and rajju both agreeing.
  const nadi = {
    bride: NADI[bride.star],
    groom: NADI[groom.star],
    warning:
      NADI[bride.star] === NADI[groom.star] &&
      sameStar === sameRasi &&
      !(score('rasi') > 0 && score('rajju') > 0),
  };
  const manonmani =
    (score('dinam') > 0 || score('ganam') > 0) &&
    (score('mahendram') > 0 || score('rasi') > 0 || nadi.bride !== nadi.groom) &&
    score('yoni') > 0 &&
    score('rajju') > 0 &&
    score('vedhai') > 0;
  const trees = {
    bride: MILK[bride.star],
    groom: MILK[groom.star],
    warning: !MILK[bride.star] && !MILK[groom.star],
  };
  const neighbourPair =
    sameRasi &&
    tables.sameRasiNeighbours.pairs.some(
      (p) => p.includes(bride.star) && p.includes(groom.star) && !sameStar,
    );
  const orderNote =
    sameStar && !sameStarOrderOk(bride, groom)
      ? 'boyPadaFirst'
      : !sameStar && sameRasi && groom.star > bride.star
        ? 'boyStarFirst'
        : null;
  return {
    rows,
    total,
    reading: readingOf(total),
    criticalFailures: rows.filter((r) => r.critical).map((r) => r.id),
    ekaNakshatram: sameStar ? ekaGrade(bride.star) : null,
    sameRajju: rajjuDetail(bride, groom, rows),
    nadi,
    trees,
    neighbourPair,
    manonmani,
    orderNote,
  };
}
