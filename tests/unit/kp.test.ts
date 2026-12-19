import { describe, expect, it } from 'vitest';
import { AYANAMSA } from '../../src/engine/ayanamsa';
import { computeChart } from '../../src/engine/chart';
import { angularDistance, norm360 } from '../../src/engine/math';
import {
  computeKpChart,
  houseFromStarts,
  PlacidusUnavailableError,
  type KpChart,
} from '../../src/engine/kp/kpChart';
import { computeSignificators } from '../../src/engine/kp/significators';
import { kpLords, SUB_TABLE } from '../../src/engine/kp/subLords';
import { DEFAULT_SETTINGS } from '../../src/engine/settings';
import type { BirthInput, GrahaId } from '../../src/engine/types';
import { kpMarriage } from '../../src/rules/kp/marriage';
import { getEphemeris } from './helpers';

const sec = (d: number, m: number, s: number) => d * 3600 + m * 60 + s;

describe('KP 249-sub table (published KP sub-lord table)', () => {
  it('has 249 subs covering the zodiac without gaps', () => {
    expect(SUB_TABLE).toHaveLength(249);
    expect(SUB_TABLE[0].startSec).toBe(0);
    expect(SUB_TABLE[248].endSec).toBe(360 * 3600);
    for (let i = 1; i < 249; i++) expect(SUB_TABLE[i].startSec).toBe(SUB_TABLE[i - 1].endSec);
  });

  it('first nine subs of Mesham (Aswini, Ketu star) match the table', () => {
    const starts = [
      sec(0, 0, 0),
      sec(0, 46, 40),
      sec(3, 0, 0),
      sec(3, 40, 0),
      sec(4, 46, 40),
      sec(5, 33, 20),
      sec(7, 33, 20),
      sec(9, 20, 0),
      sec(11, 26, 40),
    ];
    const lords: GrahaId[] = ['Ketu', 'Venus', 'Sun', 'Moon', 'Mars', 'Rahu', 'Jupiter', 'Saturn', 'Mercury'];
    SUB_TABLE.slice(0, 9).forEach((e, i) => {
      expect(e).toMatchObject({ startSec: starts[i], signLord: 'Mars', starLord: 'Ketu', subLord: lords[i] });
    });
  });

  it('sub 249 is Meenam 27°53′20″–30°, Mercury star, Saturn sub', () => {
    expect(SUB_TABLE[248]).toMatchObject({
      number: 249,
      startSec: sec(330 + 27, 53, 20),
      signLord: 'Jupiter',
      starLord: 'Mercury',
      subLord: 'Saturn',
    });
  });

  it('the six subs split by a sign boundary are the textbook ones', () => {
    const splits = SUB_TABLE.filter(
      (e, i) => i > 0 && SUB_TABLE[i - 1].starLord === e.starLord && SUB_TABLE[i - 1].subLord === e.subLord,
    ).map((e) => [e.startSec / 3600, e.starLord, e.subLord]);
    expect(splits).toEqual([
      [30, 'Sun', 'Rahu'], // Krittika
      [90, 'Jupiter', 'Moon'], // Punarpoosam
      [150, 'Sun', 'Rahu'], // Uthiram
      [210, 'Jupiter', 'Moon'], // Visakam
      [270, 'Sun', 'Rahu'], // Uthiradam
      [330, 'Jupiter', 'Moon'], // Poorattathi
    ]);
  });
});

describe('kpLords', () => {
  it('sign, star, sub and sub-sub of a longitude', () => {
    // 200″ into Aswini: Ketu sub (0–2800″); its Ketu sub-sub is 2800×7/120 = 163.3″, then Venus.
    expect(kpLords(200 / 3600)).toMatchObject({
      signLord: 'Mars',
      starLord: 'Ketu',
      subLord: 'Ketu',
      subSubLord: 'Venus',
      subNumber: 1,
    });
    expect(kpLords(180)).toMatchObject({ signLord: 'Venus', starLord: 'Mars', subLord: 'Mercury' }); // 180° starts Mercury sub of Chithirai
  });

  it('sub-subs run on across a split sub (Krittika Rahu sub, 29°13′20″–31°13′20″)', () => {
    // 2800″ into the Rahu sub: Rahu 1080″, Jupiter 960″ (to 2040″), Saturn 1140″ (to 3180″).
    expect(kpLords(29.99)).toMatchObject({ signLord: 'Mars', subLord: 'Rahu', subSubLord: 'Saturn' });
    expect(kpLords(30.0001)).toMatchObject({ signLord: 'Venus', subLord: 'Rahu', subSubLord: 'Saturn' });
  });

  it('normalises any angle', () => {
    expect(kpLords(360 + 0.1)).toEqual(kpLords(0.1));
    expect(kpLords(-0.1)).toEqual(kpLords(359.9));
  });
});

describe('houseFromStarts', () => {
  it('uses unequal cusps and wraps past 360°', () => {
    const cusps = [350, 20, 45, 75, 110, 145, 170, 200, 225, 255, 290, 325];
    expect(houseFromStarts(355, cusps)).toBe(1);
    expect(houseFromStarts(10, cusps)).toBe(1);
    expect(houseFromStarts(20, cusps)).toBe(2);
    expect(houseFromStarts(349.9, cusps)).toBe(12);
  });
});

/** A KP chart from longitudes with equal 30° cusps from 0° (so owners are the natural rasi lords). */
function fakeKp(pos: Record<GrahaId, number>): KpChart {
  const cusps = Array.from({ length: 12 }, (_, i) => i * 30);
  const point = (lon: number) => ({ longitude: lon, rasi: Math.floor(lon / 30), ...kpLords(lon) });
  return {
    ayanamsaValue: 0,
    cusps: cusps.map(point),
    planets: (Object.keys(pos) as GrahaId[]).map((id) => ({
      id,
      retrograde: false,
      house: houseFromStarts(pos[id], cusps),
      ...point(pos[id]),
    })),
    dasa: { birthLord: 'Ketu', balanceYears: 0, yearDays: 365.25, mahadasas: [] },
  };
}
// Star lords (worked out by hand): Sun 45 Rohini→Moon; Moon 100 Pushyam→Saturn; Mars 300 Avittam→Mars;
// Mercury 20 Bharani→Venus; Jupiter 155 Hastham→Moon; Venus 70 Thiruvathirai→Rahu; Saturn 190 Swathi→Rahu;
// Rahu 250 Moolam→Ketu; Ketu 70 Thiruvathirai→Rahu.
const POS: Record<GrahaId, number> = {
  Sun: 45,
  Moon: 100,
  Mars: 300,
  Mercury: 20,
  Jupiter: 155,
  Venus: 70,
  Saturn: 190,
  Rahu: 250,
  Ketu: 70,
};

describe('significators', () => {
  const sig = computeSignificators(fakeKp(POS));

  it('house 7 (Thulam, owner Venus): levels 1–4', () => {
    expect(sig.houses[6]).toEqual({
      house: 7,
      owner: 'Venus',
      occupants: ['Saturn'],
      levels: [['Moon'], ['Saturn'], ['Mercury'], ['Venus']],
    });
  });

  it('planet view of the Moon: A = Saturn’s house, B = own, C = Saturn owns, D = Moon owns', () => {
    expect(sig.planets.find((p) => p.id === 'Moon')).toMatchObject({
      starLord: 'Saturn',
      a: [7],
      b: [4],
      c: [10, 11],
      d: [4],
      all: [7, 4, 10, 11],
    });
  });

  it('marriage promise: 7th cusp (180°) sub-lord Mercury signifies 3, 1, 2, 7, 6 → promised with obstacles', () => {
    const m = kpMarriage(fakeKp(POS), sig, 0, 365.25);
    expect(m).toMatchObject({
      subLord: 'Mercury',
      subLordStar: 'Venus',
      promiseHouses: [2, 7],
      obstacleHouses: [1, 6],
      verdict: 'promisedWithObstacles',
    });
  });
});

const CHENNAI: BirthInput = {
  gender: 'female',
  local: { year: 1990, month: 3, day: 14, hour: 6, minute: 35 },
  place: { name: 'Chennai', latitude: 13.0878, longitude: 80.2785, timeZone: 'Asia/Kolkata' },
};

describe('KP on a real chart (Chennai 1990)', () => {
  it('cusp 1 is the ascendant re-measured with the KP ayanamsa; Placidus cusps oppose', async () => {
    const eph = await getEphemeris();
    const chart = computeChart(CHENNAI, DEFAULT_SETTINGS, eph);
    const kp = computeKpChart(chart, eph);
    const lahiri = eph.ayanamsaValue(chart.time.jdUt, AYANAMSA.lahiri);
    // KP ayanamsa sits about 6′ below Lahiri.
    expect(kp.ayanamsaValue - lahiri).toBeGreaterThan(-0.15);
    expect(kp.ayanamsaValue - lahiri).toBeLessThan(-0.05);
    expect(
      angularDistance(kp.cusps[0].longitude, norm360(chart.lagna.longitude + lahiri - kp.ayanamsaValue)),
    ).toBeLessThan(1e-6);
    for (let i = 0; i < 6; i++)
      expect(angularDistance(kp.cusps[i + 6].longitude, norm360(kp.cusps[i].longitude + 180))).toBeLessThan(
        1e-6,
      );
    // Each planet is its tropical longitude minus the KP ayanamsa.
    const moon = chart.planets.find((p) => p.id === 'Moon')!;
    expect(kp.planets.find((p) => p.id === 'Moon')!.longitude).toBeCloseTo(
      norm360(moon.tropicalLongitude - kp.ayanamsaValue),
      9,
    );
  });

  it('marriage windows only use 2/7/11 significators, inside ages 18–45, in order', async () => {
    const eph = await getEphemeris();
    const chart = computeChart(CHENNAI, DEFAULT_SETTINGS, eph);
    const kp = computeKpChart(chart, eph);
    const m = kpMarriage(kp, computeSignificators(kp), chart.time.jdUt, 365.25);
    const good = new Set(m.significators);
    for (const w of m.windows) {
      expect([w.dasa, w.bhukti, ...w.antharams].every((l) => good.has(l))).toBe(true);
      expect(w.startAge).toBeGreaterThanOrEqual(18 - 1e-9);
      expect(w.endAge).toBeLessThanOrEqual(45 + 1e-9);
      expect(w.endJdUt).toBeGreaterThan(w.startJdUt);
    }
    for (let i = 1; i < m.windows.length; i++)
      expect(m.windows[i].startJdUt).toBeGreaterThanOrEqual(m.windows[i - 1].endJdUt - 1e-6);
  });

  it('refuses Placidus inside the polar circle instead of showing Porphyry cusps', async () => {
    const eph = await getEphemeris();
    const chart = computeChart(
      { ...CHENNAI, place: { name: 'Polar', latitude: 70, longitude: 19, timeZone: 'Europe/Oslo' } },
      DEFAULT_SETTINGS,
      eph,
    );
    expect(() => computeKpChart(chart, eph)).toThrow(PlacidusUnavailableError);
  });
});
