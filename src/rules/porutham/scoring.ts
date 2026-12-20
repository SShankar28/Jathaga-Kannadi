/**
 * scoring.ts – the 10 Tamil poruthams (build spec §7.6).
 *
 * Input: the bride's and groom's Moon star (0–26) and Moon rasi (0–11). Pure: no ephemeris needed,
 * so all 27×27 star pairs can be tested directly. Counts go FROM the bride TO the groom, with the
 * bride's own star/rasi counted as 1.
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
  /** Rajju or Vedhai failure: shown as a red banner whatever the total. */
  critical: boolean;
}

export type Band = 'uthamam' | 'madhyamam' | 'adhamam' | 'notRecommended';
export type EkaNakshatram = 'allowed' | 'medium' | 'notAllowed' | 'unknown';

export interface PoruthamResult {
  rows: PoruthamRow[];
  total: number;
  /** Poruthams that fully match (score 1) – the verdict is based on this count. */
  passes: number;
  /** Of the five many families weigh most (Dinam, Ganam, Yoni, Rasi, Rajju), how many match. */
  mainFivePasses: number;
  band: Band;
  criticalFailures: PoruthamId[];
  /** Set when both have the same star; the traditional same-star rules then apply. */
  ekaNakshatram: EkaNakshatram | null;
}

type Ganam = 'deva' | 'manushya' | 'rakshasa';
type Relation = 'friend' | 'neutral' | 'enemy';
const GANAM = nakshatraData.ganam as Ganam[];
const YONI = nakshatraData.yoni as { animal: string; sex: 'm' | 'f' }[];
const RAJJU = nakshatraData.rajju as string[];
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

function dinam(b: MoonPlacement, g: MoonPlacement): PoruthamRow {
  const count = starCount(b.star, g.star);
  const t = tables.dinam;
  const score: Score = t.goodCounts.includes(count)
    ? 1
    : (t.mediumCounts as number[]).includes(count)
      ? 0.5
      : 0;
  return {
    id: 'dinam',
    score,
    bride: [star(b.star)],
    groom: [star(g.star)],
    count,
    reasonKey: reason(score),
    critical: false,
  };
}

function ganam(b: MoonPlacement, g: MoonPlacement): PoruthamRow {
  const bg = GANAM[b.star];
  const gg = GANAM[g.star];
  const t = tables.ganam;
  let score: Score;
  let reasonKey: string;
  if (bg === gg) [score, reasonKey] = [t.same as Score, 'porutham.reason.sameGanam'];
  else if (bg === 'rakshasa' || gg === 'rakshasa')
    [score, reasonKey] = [t.withRakshasa as Score, 'porutham.reason.rakshasaGanam'];
  else [score, reasonKey] = [t.devaManushya as Score, 'porutham.reason.devaManushya'];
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
  const count = starCount(b.star, g.star);
  const score: Score = tables.mahendram.goodCounts.includes(count) ? 1 : 0;
  return {
    id: 'mahendram',
    score,
    bride: [star(b.star)],
    groom: [star(g.star)],
    count,
    reasonKey: reason(score),
    critical: false,
  };
}

function streeDeergham(b: MoonPlacement, g: MoonPlacement): PoruthamRow {
  const count = starCount(b.star, g.star);
  const t = tables.streeDeergham;
  const score: Score = count > t.goodAbove ? 1 : count >= t.mediumFrom ? 0.5 : 0;
  return {
    id: 'streeDeergham',
    score,
    bride: [star(b.star)],
    groom: [star(g.star)],
    count,
    reasonKey: reason(score),
    critical: false,
  };
}

function yoni(b: MoonPlacement, g: MoonPlacement): PoruthamRow {
  const ba = YONI[b.star].animal;
  const ga = YONI[g.star].animal;
  const pairIn = (list: string[][]) =>
    list.some(([x, y]) => (x === ba && y === ga) || (x === ga && y === ba));
  let score: Score;
  let reasonKey: string;
  if (ba === ga) [score, reasonKey] = [1, 'porutham.reason.sameYoni'];
  else if (pairIn(tables.yoni.enemyPairs)) [score, reasonKey] = [0, 'porutham.reason.enemyYoni'];
  else if (pairIn(tables.yoni.friendPairs as string[][]))
    [score, reasonKey] = [1, 'porutham.reason.friendYoni'];
  else [score, reasonKey] = [tables.yoni.otherScore as Score, 'porutham.reason.neutralYoni'];
  return {
    id: 'yoni',
    score,
    bride: [star(b.star), `yoni.${ba}`],
    groom: [star(g.star), `yoni.${ga}`],
    reasonKey,
    critical: false,
  };
}

function rasi(b: MoonPlacement, g: MoonPlacement): PoruthamRow {
  const count = rasiCount(b.rasi, g.rasi);
  const score = (tables.rasi.scoreByCount as Record<string, number>)[String(count)] as Score;
  const reasonKey =
    count === 6 || count === 8
      ? 'porutham.reason.shashtashtakam'
      : count === 2
        ? 'porutham.reason.dwirdwadasam'
        : reason(score);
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

function relation(from: string, to: string): Relation {
  const r = FRIENDSHIP[from];
  if (r.friends.includes(to)) return 'friend';
  if (r.enemies.includes(to)) return 'enemy';
  return 'neutral';
}

function rasiAthipathi(b: MoonPlacement, g: MoonPlacement): PoruthamRow {
  const bl = rasiLord(b.rasi);
  const gl = rasiLord(g.rasi);
  let score: Score;
  let reasonKey: string;
  if (bl === gl) [score, reasonKey] = [1, 'porutham.reason.sameLord'];
  else {
    const there = relation(bl, gl);
    const back = relation(gl, bl);
    if (there === 'enemy' || back === 'enemy') [score, reasonKey] = [0, 'porutham.reason.lordsEnemies'];
    else if (there === 'friend' && back === 'friend')
      [score, reasonKey] = [1, 'porutham.reason.lordsFriends'];
    else [score, reasonKey] = [0.5, 'porutham.reason.lordsNeutral'];
  }
  return {
    id: 'rasiAthipathi',
    score,
    bride: [rasiKey(b.rasi), `planet.${bl}`],
    groom: [rasiKey(g.rasi), `planet.${gl}`],
    reasonKey,
    critical: false,
  };
}

function vasiyam(b: MoonPlacement, g: MoonPlacement): PoruthamRow {
  const table = tables.vasiyam.table as Record<string, number[]>;
  const brideOverGroom = table[String(b.rasi)].includes(g.rasi);
  const groomOverBride = table[String(g.rasi)].includes(b.rasi);
  let score: Score;
  let reasonKey: string;
  if (brideOverGroom && groomOverBride) [score, reasonKey] = [1, 'porutham.reason.vasiyamMutual'];
  else if (brideOverGroom || groomOverBride)
    [score, reasonKey] = [tables.vasiyam.oneWay as Score, 'porutham.reason.vasiyamOneWay'];
  else [score, reasonKey] = [0, 'porutham.reason.vasiyamNone'];
  return {
    id: 'vasiyam',
    score,
    bride: [rasiKey(b.rasi)],
    groom: [rasiKey(g.rasi)],
    reasonKey,
    critical: false,
  };
}

function rajju(b: MoonPlacement, g: MoonPlacement): PoruthamRow {
  const same = RAJJU[b.star] === RAJJU[g.star];
  return {
    id: 'rajju',
    score: same ? 0 : 1,
    bride: [star(b.star), `rajju.${RAJJU[b.star]}`],
    groom: [star(g.star), `rajju.${RAJJU[g.star]}`],
    reasonKey: same ? 'porutham.reason.sameRajju' : 'porutham.reason.differentRajju',
    critical: same,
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

function reason(score: Score): string {
  return score === 1
    ? 'porutham.reason.good'
    : score === 0.5
      ? 'porutham.reason.medium'
      : 'porutham.reason.notGood';
}

/** Verdict from the number of fully matching poruthams; any Rajju or Vedhai failure overrides it. */
export function bandOf(passes: number, critical = false): Band {
  if (critical) return 'notRecommended';
  return tables.bands.find((b) => passes >= b.min)!.key as Band;
}

function ekaNakshatram(s: number): EkaNakshatram {
  const t = tables.ekaNakshatram as Record<'allowed' | 'medium' | 'notAllowed', number[]>;
  if (t.allowed.includes(s)) return 'allowed';
  if (t.medium.includes(s)) return 'medium';
  if (t.notAllowed.includes(s)) return 'notAllowed';
  return 'unknown';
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
  const total = rows.reduce((s, r) => s + r.score, 0);
  const passes = rows.filter((r) => r.score === 1).length;
  const mainFivePasses = rows.filter((r) => r.score === 1 && tables.mainFive.includes(r.id)).length;
  const criticalFailures = rows.filter((r) => r.critical).map((r) => r.id);
  return {
    rows,
    total,
    passes,
    mainFivePasses,
    band: bandOf(passes, criticalFailures.length > 0),
    criticalFailures,
    ekaNakshatram: bride.star === groom.star ? ekaNakshatram(bride.star) : null,
  };
}
