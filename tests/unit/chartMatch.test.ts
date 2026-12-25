/**
 * chartMatch.test.ts – chart matching and the final answer, checked against the two invented
 * practice couples of the owner's porutham guidebook (Examples 1 and 3) and with small cases for
 * each rule of Parts 6 and 7.
 */
import { describe, expect, it } from 'vitest';
import en from '../../src/i18n/en.json';
import ta from '../../src/i18n/ta.json';
import tanglish from '../../src/i18n/tanglish.json';
import { computeChart } from '../../src/engine/chart';
import { DEFAULT_SETTINGS } from '../../src/engine/settings';
import { localDateTimeOf } from '../../src/engine/time';
import type { BirthInput, Chart } from '../../src/engine/types';
import {
  answerOf,
  decide,
  matchCharts,
  papaBalanced,
  rahuKetuResult,
  sevvaiMismatch,
  type Level,
  type Warning,
  type WarningId,
} from '../../src/rules/porutham/chartMatch';
import { healthOf } from '../../src/rules/porutham/marriageHouse';
import { scorePorutham } from '../../src/rules/porutham/scoring';
import { getEphemeris } from './helpers';

const birth = (
  gender: 'female' | 'male',
  [year, month, day, hour, minute]: number[],
  name: string,
  latitude: number,
  longitude: number,
): BirthInput => ({
  gender,
  local: { year, month, day, hour, minute },
  place: { name, latitude, longitude, timeZone: 'Asia/Kolkata' },
});
const girl1 = birth('female', [1997, 11, 2, 10, 20], 'Coimbatore', 11.0168, 76.9558);
const boy1 = birth('male', [1996, 5, 28, 20, 30], 'Tiruchirappalli', 10.7905, 78.7047);
const girl3 = birth('female', [1998, 6, 14, 10, 20], 'Chennai', 13.0878, 80.2785);
const boy3 = birth('male', [1995, 2, 9, 6, 45], 'Madurai', 9.9252, 78.1198);
/** 23 December 2026, the date the guidebook was written. */
const NOW = 2461398;

async function couple(bride: BirthInput, groom: BirthInput) {
  const eph = await getEphemeris();
  const b = computeChart(bride, DEFAULT_SETTINGS, eph);
  const g = computeChart(groom, DEFAULT_SETTINGS, eph);
  const moon = (c: Chart) => {
    const m = c.planets.find((p) => p.id === 'Moon')!;
    return { star: m.nakshatra, rasi: m.rasi, pada: m.pada };
  };
  const stars = scorePorutham(moon(b), moon(g));
  return { b, g, stars, match: matchCharts(b, g, stars, NOW) };
}
const at = (warnings: Warning[], level: Level) => warnings.filter((w) => w.level === level).map((w) => w.id);
const changeYears = (c: Chart) =>
  c.vimshottari.mahadasas
    .map((d) => localDateTimeOf(d.endJdUt, c.time).year)
    .filter((y) => y > 2026 && y < 2066);

describe('the guidebook Example 1: suitable', () => {
  it('scores 7½ with different nadis and passes the Manonmani list', async () => {
    const { stars } = await couple(girl1, boy1);
    expect(stars.rows.map((r) => r.score)).toEqual([1, 1, 0, 1, 0.5, 1, 0, 1, 1, 1]);
    expect([stars.total, stars.manonmani, stars.nadi.warning]).toEqual([7.5, true, false]);
  });

  it('reads the charts as the book does', async () => {
    const { b, g, match } = await couple(girl1, boy1);
    expect([match.bride.houses!.h7.rating, match.bride.houses!.h8.rating]).toEqual(['mixed', 'mixed']);
    expect([match.groom.houses!.h7.rating, match.groom.houses!.h8.rating]).toEqual(['healthy', 'healthy']);
    // Her Sevvai is from the Moon only, with Sukran in her lagnam to counteract it; his is reduced in
    // its own rasi.
    expect([match.bride.sevvai.level, match.groom.sevvai.level]).toEqual(['reduced', 'reduced']);
    expect(match.bride.sevvai.reducers).toEqual(['lagnaBenefic']);
    expect(rahuKetuResult(match.bride.rahuKetu, match.groom.rahuKetu)).toBe('good');
    expect([match.bride.papa.simple, match.groom.papa.simple]).toEqual([4, 4.5]);
    expect(match.bride.papa.refined).toBeCloseTo(3.7, 1);
    expect(match.groom.papa.refined).toBeCloseTo(4.25, 2);
    expect(changeYears(b)).toEqual([2029, 2036, 2056, 2062]);
    expect(changeYears(g)).toEqual([2040, 2059]);
    expect(match.sandhi).toEqual([]);
  });

  it('answers suitable, with only the two light warnings', async () => {
    const { match } = await couple(girl1, boy1);
    expect(match.warnings.map((w) => w.id)).toEqual(['mahendram', 'adhipathi']);
    expect([match.answer, match.provisional]).toEqual(['suitable', false]);
  });
});

describe('the guidebook Example 3: average score, failed match', () => {
  it('finds one serious and two moderate warnings, and answers not advised', async () => {
    const { match, stars } = await couple(girl3, boy3);
    expect(stars.total).toBe(5);
    expect(at(match.warnings, 'serious')).toEqual(['rajju']);
    expect(at(match.warnings, 'moderate')).toEqual(['rahuKetu', 'lagna68']);
    expect(at(match.warnings, 'light')).toContain('nadi');
    // The two Rahu dasas end eight months apart: beyond 6 months, within 1 year.
    expect(at(match.warnings, 'light')).toContain('sandhiNote');
    // The date quoted is the first of those two changes, in August 2027.
    const note = match.warnings.find((w) => w.id === 'sandhiNote')!;
    expect(note.jd).toBe(Math.min(match.sandhi[0].brideJd, match.sandhi[0].groomJd));
    expect(match.links.lagnaCount).toEqual({ fromBride: 6, fromGroom: 8 });
    expect([match.bride.papa.simple, match.groom.papa.simple]).toEqual([4.25, 5.25]);
    expect(match.bride.papa.refined).toBeCloseTo(4.4, 1);
    expect(match.groom.papa.refined).toBeCloseTo(4.4, 1);
    expect(match.answer).toBe('notAdvised');
  });

  it('unknown birth time: the houses are not judged and the answer is provisional', async () => {
    const { match } = await couple(girl3, { ...boy3, timeSource: 'unknown' });
    expect([match.timeUnknown, match.provisional]).toEqual([true, true]);
    expect(match.groom.houses).toBeNull();
    expect(match.groom.rahuKetu).toBeNull();
    expect(match.links.lagnaCount).toBeNull();
  });
});

describe('the three answers', () => {
  const w = (level: Level, id: WarningId = 'yoni', reduced?: boolean): Warning => ({ id, level, reduced });
  const many = (n: number) => Array.from({ length: n }, () => w('moderate'));
  it('suitable with at most one moderate warning, whatever the light ones', () => {
    expect(answerOf([], true)).toBe('suitable');
    expect(answerOf([...many(1), w('light'), w('light'), w('light'), w('light')], false)).toBe('suitable');
  });
  it('caution with two or three moderate, not advised with four', () => {
    expect([answerOf(many(2), false), answerOf(many(3), false), answerOf(many(4), true)]).toEqual([
      'caution',
      'caution',
      'notAdvised',
    ]);
  });
  it('one reduced serious warning needs both charts healthy', () => {
    const reduced = w('serious', 'rajju', true);
    expect(answerOf([reduced], true)).toBe('caution');
    expect(answerOf([reduced], false)).toBe('notAdvised');
    expect(answerOf([w('serious', 'rajju', false)], true)).toBe('notAdvised');
    expect(answerOf([reduced, reduced], true)).toBe('notAdvised');
    expect(answerOf([w('serious', 'vedhai', true)], true)).toBe('notAdvised');
  });
});

describe('small rules', () => {
  it('only a full Sevvai dosham against none is a warning', () => {
    expect(sevvaiMismatch('full', 'none')).toBe(true);
    expect(sevvaiMismatch('none', 'full')).toBe(true);
    for (const [a, b] of [
      ['full', 'full'],
      ['full', 'reduced'],
      ['reduced', 'none'],
      ['none', 'none'],
    ] as const)
      expect(sevvaiMismatch(a, b)).toBe(false);
  });
  it('Rahu–Ketu: same axis balances, different axes partly, one side only warns', () => {
    const k = (axis: number | null) => ({ axis, guru: false });
    expect([
      rahuKetuResult(k(null), k(null)),
      rahuKetuResult(k(0), k(0)),
      rahuKetuResult(k(0), k(2)),
      rahuKetuResult(k(1), k(null)),
      rahuKetuResult(null, k(1)),
    ]).toEqual(['good', 'balanced', 'partly', 'oneSided', null]);
  });
  it('papa samyam is balanced from −½ to +1½ (groom minus bride)', () => {
    expect([-0.75, -0.5, 1.5, 1.75].map(papaBalanced)).toEqual([false, true, true, false]);
  });
  it('a house is healthy or weak only when one side clearly outnumbers the other', () => {
    expect([healthOf(3, 1), healthOf(1, 0), healthOf(2, 1), healthOf(1, 2), healthOf(1, 3)]).toEqual([
      'healthy',
      'healthy',
      'mixed',
      'mixed',
      'weak',
    ]);
    expect(healthOf(0, 0)).toBe('mixed');
  });
});

describe('why the answer is what it is', () => {
  const w = (id: WarningId, level: Level, reduced?: boolean): Warning => ({ id, level, reduced });
  const mod = (n: number) =>
    (['yoni', 'papa', 'lagna68', 'lowScore'] as const).slice(0, n).map((id) => w(id, 'moderate'));
  const cases: [Warning[], boolean, string, string][] = [
    [[w('vedhai', 'serious')], true, 'notAdvised', 'vedhai'],
    [[w('rajju', 'serious')], true, 'notAdvised', 'unreduced'],
    [[w('rajju', 'serious', true), w('sandhiEarly', 'serious', true)], true, 'notAdvised', 'manySerious'],
    [mod(4), true, 'notAdvised', 'manyModerate'],
    [[w('rajju', 'serious', true)], false, 'notAdvised', 'unhealthy'],
    [[w('rajju', 'serious', true)], true, 'caution', 'reducedSerious'],
    [mod(2), true, 'caution', 'moderate'],
    [mod(1), true, 'suitable', 'clear'],
  ];
  it.each(cases)('case %#', (warnings, healthy, answer, rule) => {
    expect(decide(warnings, healthy)).toEqual({ answer, rule });
    expect(answerOf(warnings, healthy)).toBe(answer);
  });

  it('has wording in all three languages for every rule and every warning that can decide', () => {
    const deciding = [
      'vedhai',
      'rajju',
      'house7Both',
      'sevvai',
      'sandhiEarly',
      'yoni',
      'weakHouse',
      'rahuKetu',
      'papa',
      'sandhiLater',
      'sameDasa',
      'dinamGanam',
      'rasiLords',
      'lagna68',
      'nadiPitham',
      'lowScore',
    ];
    const keys = [
      ...cases.map((c) => `porutham.why.rule.${c[3]}`),
      ...deciding.map((id) => `porutham.why.${id}`),
    ];
    for (const d of [en, ta, tanglish] as Record<string, unknown>[])
      for (const k of keys) expect(d[k], k).toBeTypeOf('string');
  });

  it('gives the guide’s Example 3 its reason', async () => {
    const { match } = await couple(girl3, boy3);
    expect([match.answer, match.answerRule]).toEqual(['notAdvised', 'unreduced']);
  });
});
