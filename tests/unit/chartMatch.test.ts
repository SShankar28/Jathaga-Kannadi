/**
 * chartMatch.test.ts – chart-level matching and the final answer, checked against the invented
 * practice couple of the owner's guidebook (Example 1) and with small cases for each rule.
 */
import { describe, expect, it } from 'vitest';
import { computeChart } from '../../src/engine/chart';
import { DEFAULT_SETTINGS } from '../../src/engine/settings';
import type { BirthInput } from '../../src/engine/types';
import type { SevvaiPlacement } from '../../src/rules/doshams/detect';
import { verdictOf } from '../../src/rules/judge/house';
import { answerOf, matchCharts, sevvaiBalance, type Judged } from '../../src/rules/porutham/chartMatch';
import { scorePorutham } from '../../src/rules/porutham/scoring';
import { getEphemeris } from './helpers';

const girl: BirthInput = {
  gender: 'female',
  local: { year: 1998, month: 6, day: 14, hour: 10, minute: 20 },
  place: { name: 'Chennai', latitude: 13.0878, longitude: 80.2785, timeZone: 'Asia/Kolkata' },
};
const boy: BirthInput = {
  gender: 'male',
  local: { year: 1995, month: 2, day: 9, hour: 6, minute: 45 },
  place: { name: 'Madurai', latitude: 9.9252, longitude: 78.1198, timeZone: 'Asia/Kolkata' },
};
/** 22 December 2026, the date the guidebook was written. */
const NOW = 2461397;

async function example(groomInput: BirthInput = boy) {
  const eph = await getEphemeris();
  const b = computeChart(girl, DEFAULT_SETTINGS, eph);
  const g = computeChart(groomInput, DEFAULT_SETTINGS, eph);
  const moon = (c: typeof b) => {
    const m = c.planets.find((p) => p.id === 'Moon')!;
    return { star: m.nakshatra, rasi: m.rasi, pada: m.pada };
  };
  const stars = scorePorutham(moon(b), moon(g));
  return { b, g, stars, match: matchCharts(b, g, stars, NOW) };
}

describe('the guidebook practice couple (Example 1)', () => {
  it('scores 5 of 10 with a Rajju warning', async () => {
    const { stars } = await example();
    expect(stars.rows.map((r) => r.score)).toEqual([0, 0.5, 1, 0.5, 0.5, 0.5, 1, 0, 0, 1]);
    expect(stars.total).toBe(5);
    expect(stars.criticalFailures).toEqual(['rajju']);
    expect(stars.sameRajju).toEqual({ group: 'kanta', reducedBy: null });
    expect(stars.nadi.warning).toBe(true);
  });

  it('judges the 7th and 8th bhavams as the book does', async () => {
    const { match } = await example();
    expect([match.bride.houses!.h7.verdict, match.bride.houses!.h8.verdict]).toEqual(['mixed', 'strong']);
    expect([match.groom.houses!.h7.verdict, match.groom.houses!.h8.verdict]).toEqual(['strong', 'mixed']);
  });

  it('compares the two charts as the book does, and answers not advised', async () => {
    const { match } = await example();
    expect([match.bride.malefic, match.groom.malefic]).toEqual([4.25, 5.25]);
    expect(match.lagnaCount).toEqual({ fromBride: 6, fromGroom: 8 });
    // Her Sevvai is light (from Sukran); his is formed but excepted in Simmam – balanced.
    expect(match.bride.sevvai.map((p) => [p.ref, p.house, p.cancelled])).toEqual([['venus', 2, false]]);
    expect(match.groom.sevvai.map((p) => [p.ref, p.house, p.cancelled])).toEqual([
      ['lagna', 8, true],
      ['moon', 4, true],
    ]);
    expect([match.bride.rahuKetu, match.groom.rahuKetu]).toEqual([true, false]);
    expect(match.warnings.filter((w) => w.level === 'serious').map((w) => w.id)).toEqual([
      'rajju',
      'rahuKetu',
      'lagnaRelation',
    ]);
    // The two Rahu dasas end eight months apart: beyond 6 months, within 1 year.
    expect(match.warnings.map((w) => w.id)).toContain('dasaSandhiNear');
    expect(match.answer).toBe('notAdvised');
  });

  it('unknown birth time: the lagna is not used and the answer is never suitable', async () => {
    const { match } = await example({ ...boy, timeSource: 'unknown' });
    expect(match.timeUnknown).toBe(true);
    expect(match.groom.houses).toBeNull();
    expect(match.lagnaCount).toBeNull();
    expect(match.warnings.map((w) => w.id)).toContain('timeUnknown');
    expect(match.answer).not.toBe('suitable');
  });
});

describe('final answer', () => {
  const clean: Judged = {
    serious: 0,
    weak: false,
    rajjuUnreduced: false,
    starsPass: true,
    score: 7,
    balanced: true,
    timeUnknown: false,
  };
  it('suitable only when nothing is wrong', () => {
    expect(answerOf(clean)).toBe('suitable');
    expect(answerOf({ ...clean, score: 4.5 })).toBe('caution');
    expect(answerOf({ ...clean, balanced: false })).toBe('caution');
    expect(answerOf({ ...clean, weak: true })).toBe('caution');
    expect(answerOf({ ...clean, serious: 1, starsPass: false })).toBe('caution');
  });
  it('not advised: unreduced Rajju with a weak chart, or two serious warnings', () => {
    expect(answerOf({ ...clean, rajjuUnreduced: true, weak: true, serious: 1 })).toBe('notAdvised');
    expect(answerOf({ ...clean, serious: 2 })).toBe('notAdvised');
    expect(answerOf({ ...clean, rajjuUnreduced: true, serious: 1, starsPass: false })).toBe('caution');
  });
});

describe('Sevvai balance and bhavam verdicts', () => {
  const p = (ref: SevvaiPlacement['ref'], cancelled = false): SevvaiPlacement => ({
    ref,
    house: 7,
    cancelled,
    blocked: false,
    checks: [],
  });
  it('one-sided Sevvai is unbalanced; from Sukran only it is light', () => {
    expect(sevvaiBalance([p('lagna')], [])).toBe('unbalanced');
    expect(sevvaiBalance([], [p('venus')])).toBe('light');
    expect(sevvaiBalance([p('lagna')], [p('moon', true)])).toBe('balanced');
    expect(sevvaiBalance([p('lagna', true)], [])).toBe('balanced');
    expect(sevvaiBalance([], [])).toBe('balanced');
  });
  it('three sides agree, or two with none against; a split is mixed', () => {
    expect(verdictOf(['good', 'good', 'good', 'bad'])).toBe('strong');
    expect(verdictOf(['good', 'good', 'neutral', 'neutral'])).toBe('strong');
    expect(verdictOf(['good', 'good', 'bad', 'neutral'])).toBe('mixed');
    expect(verdictOf(['bad', 'bad', 'neutral', 'neutral'])).toBe('weak');
    expect(verdictOf(['good', 'bad', 'neutral', 'neutral'])).toBe('mixed');
  });
});
