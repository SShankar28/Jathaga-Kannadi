/**
 * otherDasas.test.ts – Yogini, Ashtottari and Jaimini Chara (K.N. Rao) dasas: the starting period and
 * the sign years hand-worked from the documented rules for the Chennai test chart, plus structure checks
 * (periods are continuous, cover 120 years, and sub-periods fill their parent exactly).
 */
import { describe, expect, it } from 'vitest';
import { computeChart } from '../../src/engine/chart';
import { ashtottariApplies, ashtottariLordOf, computeAshtottari } from '../../src/engine/dasa/ashtottari';
import { computeChara } from '../../src/engine/dasa/chara';
import type { NamedPeriod } from '../../src/engine/dasa/periods';
import { computeYogini, firstYogini } from '../../src/engine/dasa/yogini';
import { DEFAULT_SETTINGS } from '../../src/engine/settings';
import type { BirthInput, Chart } from '../../src/engine/types';
import { getEphemeris } from './helpers';

const Y = 365.25;
const CHENNAI: BirthInput = {
  gender: 'female',
  local: { year: 1990, month: 3, day: 14, hour: 6, minute: 35 },
  place: { name: 'Chennai', latitude: 13.0878, longitude: 80.2785, timeZone: 'Asia/Kolkata' },
};
const chennai = async (): Promise<Chart> => computeChart(CHENNAI, DEFAULT_SETTINGS, await getEphemeris());
const moonLon = (c: Chart) => c.planets.find((p) => p.id === 'Moon')!.longitude;

function checkStructure(mds: NamedPeriod[], birth: number) {
  expect(mds[0].startJdUt).toBeLessThanOrEqual(birth);
  expect(mds.at(-1)!.endJdUt).toBeGreaterThanOrEqual(birth + 120 * Y - 1e-6);
  for (let i = 1; i < mds.length; i++) expect(mds[i].startJdUt).toBeCloseTo(mds[i - 1].endJdUt, 9);
  for (const m of mds) {
    const c = m.children!;
    expect(c[0].startJdUt).toBe(m.startJdUt);
    expect(c.at(-1)!.endJdUt).toBe(m.endJdUt);
    for (let i = 1; i < c.length; i++) expect(c[i].startJdUt).toBeCloseTo(c[i - 1].endJdUt, 9);
  }
}

describe('Yogini dasa', () => {
  it('starts from (nakshatra number + 3) mod 8: Ardra → Mangala, Aswini → Bhramari, Mirugasirisham → Sankata', () => {
    expect(firstYogini(5)).toBe(0);
    expect(firstYogini(0)).toBe(3);
    expect(firstYogini(4)).toBe(7);
  });

  it('Chennai (Chithirai, 14th star): Mangala at birth, 36-year cycle, antardasas in proportion', async () => {
    const c = await chennai();
    const d = computeYogini(moonLon(c), c.time.jdUt, Y);
    expect(d.birthKey).toBe('mangala');
    expect(d.balanceYears).toBeGreaterThan(0);
    expect(d.balanceYears).toBeLessThanOrEqual(1);
    expect(d.mahadasas.map((m) => m.key).slice(0, 3)).toEqual(['mangala', 'pingala', 'dhanya']);
    expect((d.mahadasas[8].startJdUt - d.mahadasas[0].startJdUt) / Y).toBeCloseTo(36, 9);
    // Sankata (8 y) inside Ulka (6 y): 6 × 8 / 36 years.
    const ulka = d.mahadasas.find((m) => m.key === 'ulka')!;
    const s = ulka.children!.find((a) => a.key === 'sankata')!;
    expect((s.endJdUt - s.startJdUt) / Y).toBeCloseTo((6 * 8) / 36, 9);
    expect(ulka.children![0].key).toBe('ulka');
    checkStructure(d.mahadasas, c.time.jdUt);
  });
});

describe('Ashtottari dasa', () => {
  it('gives the stars from Ardra to the lords 4-3-4-3-3-3-4-3', () => {
    expect(ashtottariLordOf(5)).toEqual({ index: 0, position: 0 }); // Ardra → Sun
    expect(ashtottariLordOf(8)).toEqual({ index: 0, position: 3 }); // Ayilyam → Sun
    expect(ashtottariLordOf(9)).toEqual({ index: 1, position: 0 }); // Makam → Moon
    expect(ashtottariLordOf(13)).toEqual({ index: 2, position: 1 }); // Chithirai → Mars
    expect(ashtottariLordOf(0)).toEqual({ index: 6, position: 2 }); // Aswini → Rahu
    expect(ashtottariLordOf(4)).toEqual({ index: 7, position: 2 }); // Mirugasirisham → Venus
  });

  it('Chennai: Mars at birth with less than three-quarters of its 8 years left; 108-year cycle', async () => {
    const c = await chennai();
    const d = computeAshtottari(moonLon(c), c.time.jdUt, Y);
    expect(d.birthLord).toBe('Mars');
    // Chithirai is the 2nd of Mars's 4 stars, so between 1/4 and 2/4 of the stretch is used up.
    expect(d.balanceYears).toBeGreaterThan(8 * 0.5);
    expect(d.balanceYears).toBeLessThan(8 * 0.75);
    expect(d.mahadasas.map((m) => m.key).slice(0, 3)).toEqual(['Mars', 'Mercury', 'Saturn']);
    expect((d.mahadasas[8].startJdUt - d.mahadasas[0].startJdUt) / Y).toBeCloseTo(108, 9);
    checkStructure(d.mahadasas, c.time.jdUt);
  });

  it('Chennai applicability: Rahu is 8th from the lagna lord (no); Krishna paksha day birth (yes)', async () => {
    const a = ashtottariApplies(await chennai());
    expect(a.rahuHouseFromLagnaLord).toBe(8);
    expect(a.rahuFromLagnaLord).toBe(false);
    expect(a.paksham).toBe('theipirai');
    expect(a.dayBirth).toBe(true);
    expect(a.pakshaDayNight).toBe(true);
  });
});

describe('Chara dasa (K.N. Rao)', () => {
  it('Chennai: 9th is Viruchigam (savya) so forward from Meenam; hand-worked years', async () => {
    const c = await chennai();
    const d = computeChara(c, Y);
    expect(d.forward).toBe(true);
    expect(d.years.map((y) => [y.rasi, y.years])).toEqual([
      [11, 9], // Meenam → Jupiter in Mithunam, counted backward: 10 signs
      [0, 10], // Mesham → Mars in Makaram forward: 10 signs, −1, +1 exalted
      [1, 8], // Rishabam → Venus in Makaram: 9 signs
      [2, 8], // Mithunam → Mercury in Kumbham: 9
      [3, 10], // Katakam → Moon in Kanni, backward: 11
      [4, 6], // Simham → Sun in Kumbham, backward: 7
      [5, 7], // Kanni → Mercury in Kumbham, backward: 8
      [6, 3], // Thulam → Venus in Makaram: 4
      [7, 3], // Viruchigam → Mars (with two planets) over Ketu (alone): 3, +1 exalted
      [8, 6], // Dhanusu → Jupiter in Mithunam: 7
      [9, 1], // Makaram → Saturn in Dhanusu, backward: 2
      [10, 1], // Kumbham → Rahu (with Mars, Venus) over Saturn (alone), backward to Makaram: 2
    ]);
    expect(d.years.find((y) => y.rasi === 7)!.lord).toBe('Mars');
    expect(d.years.find((y) => y.rasi === 10)!.lord).toBe('Rahu');
    // Starts at birth with the lagna sign; second cycle gets 12 − first years.
    expect(d.mahadasas[0]).toMatchObject({ key: '11', startJdUt: c.time.jdUt });
    expect((d.mahadasas[0].endJdUt - d.mahadasas[0].startJdUt) / Y).toBeCloseTo(9, 9);
    expect(d.mahadasas[12].key).toBe('11');
    expect((d.mahadasas[12].endJdUt - d.mahadasas[12].startJdUt) / Y).toBeCloseTo(3, 9);
    // Antardasas: forward from the next sign, the dasa sign last.
    expect(d.mahadasas[0].children!.map((a) => a.key)[0]).toBe('0');
    expect(d.mahadasas[0].children!.at(-1)!.key).toBe('11');
    checkStructure(d.mahadasas, c.time.jdUt);
  });

  it('a lord in its own sign gives 12 years; backward direction when the 9th is not savya', async () => {
    const c = await chennai();
    // Same planets, lagna moved to Mesham: 9th is Dhanusu (savya) → forward. Lagna Rishabam: 9th Makaram → backward.
    const moved = (r: number): Chart => ({ ...c, lagna: { ...c.lagna, rasi: r } });
    expect(computeChara(moved(0), Y).forward).toBe(true);
    expect(computeChara(moved(1), Y).forward).toBe(false);
    const own = {
      ...c,
      planets: c.planets.map((p) =>
        p.id === 'Jupiter' ? { ...p, rasi: 11, dignity: 'ownSign' as const } : p,
      ),
    };
    expect(computeChara(own, Y).years.find((y) => y.rasi === 11)!.years).toBe(12);
  });
});
