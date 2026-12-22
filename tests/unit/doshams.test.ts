import { describe, expect, it } from 'vitest';
import type { Gender, PlanetId } from '../../src/engine/types';
import { computeChart } from '../../src/engine/chart';
import { DEFAULT_SETTINGS } from '../../src/engine/settings';
import { computeDoshams, type DoshamChart, type DoshamId } from '../../src/rules/doshams/detect';
import { getEphemeris } from './helpers';

/** Build a chart from sidereal longitudes (degrees). Rasi n starts at n×30°. */
function chart(
  lagna: number,
  pos: Partial<Record<PlanetId, number>>,
  gender: Gender = 'female',
): DoshamChart {
  const base: Record<string, number> = {
    Sun: 15,
    Moon: 75,
    Mars: 165,
    Mercury: 20,
    Jupiter: 135,
    Venus: 45,
    Saturn: 105,
    Rahu: 195,
    Ketu: 15,
  };
  const all = { ...base, ...pos };
  if (pos.Rahu !== undefined && pos.Ketu === undefined) all.Ketu = (pos.Rahu + 180) % 360;
  return {
    input: { gender },
    settings: { rahuKetuSpecialAspects: false },
    lagna: { longitude: lagna, rasi: Math.floor(lagna / 30) },
    planets: Object.entries(all).map(([id, lon]) => {
      const x = (lon * 27) / 360;
      return {
        id: id as PlanetId,
        longitude: lon,
        rasi: Math.floor(lon / 30),
        nakshatra: Math.floor(x),
        pada: Math.floor((x % 1) * 4) + 1,
      };
    }),
  };
}
const get = (c: DoshamChart, id: DoshamId) => computeDoshams(c).find((d) => d.id === id)!;

describe('Sevvai dosham', () => {
  it('Mars in the 7th from lagna with no cancellation → present', () => {
    // Lagna Mesham; Mars in Thulam (7th, not own/exalted, not a listed exception); Jupiter far away.
    const d = get(chart(5, { Mars: 185, Jupiter: 100, Moon: 45, Venus: 60 }), 'sevvai');
    expect(d.status).toBe('present');
    expect(d.findings[0]).toMatchObject({ key: 'dosham.sevvai.hit', nums: { house: 7 } });
  });
  it('listed house-sign exception cancels it (7th house in Magaram)', () => {
    // Lagna Kadagam; Mars in Magaram = 7th. Moon and Venus in Magaram too, so only the lagna counts.
    const d = get(chart(95, { Mars: 285, Jupiter: 30, Moon: 280, Venus: 290 }), 'sevvai');
    expect(d.status).toBe('cancelled');
    expect(d.cancellations.find((c) => c.id === 'houseSign')!.applied).toBe(true);
  });
  it('a general exception needs a strong 7th bhavam', () => {
    // Lagna Mesham, Mars Thulam (7th); Jupiter in Mesham aspects it. Venus in Thulam makes the 7th strong.
    const strong = get(chart(5, { Mars: 185, Jupiter: 10, Moon: 45, Venus: 190 }), 'sevvai');
    expect(strong.status).toBe('cancelled');
    expect(strong.cancellations.find((c) => c.id === 'beneficLink')!.applied).toBe(true);
    // Same aspect, but Venus in Mithunam leaves the 7th only mixed: the exception is not used.
    const mixed = get(chart(5, { Mars: 185, Jupiter: 10, Moon: 45, Venus: 60 }), 'sevvai');
    expect(mixed.status).toBe('present');
    expect(mixed.findings.some((f) => f.key === 'dosham.sevvai.generalBlocked')).toBe(true);
  });
  it('only from the Moon → partial; nowhere → absent', () => {
    // Lagna Mesham, Mars in Simmam (5th from lagna); Moon in Dhanusu → Mars 9th? use Moon in Kanni → Mars 12th.
    expect(get(chart(5, { Mars: 125, Moon: 165, Venus: 300, Jupiter: 70 }), 'sevvai').status).toBe('partial');
    expect(get(chart(5, { Mars: 125, Moon: 125, Venus: 125, Jupiter: 70 }), 'sevvai').status).toBe('absent');
  });
});

describe('other doshams', () => {
  it('Rahu-Ketu: Rahu in the 7th from lagna → present', () => {
    const d = get(chart(5, { Rahu: 190, Moon: 100 }), 'rahuKetu');
    expect(d.status).toBe('present');
    expect(d.noCancellationTable).toBe(true);
  });
  it('Rahu-Ketu: the 5th counts, the 4th does not', () => {
    expect(get(chart(5, { Rahu: 130, Moon: 130 }), 'rahuKetu').status).toBe('present');
    expect(get(chart(5, { Rahu: 100, Moon: 40 }), 'rahuKetu').status).toBe('absent');
  });
  it('Kala Sarpa: all seven on one side → present; planets both sides → absent', () => {
    const hemmed = chart(5, {
      Rahu: 10,
      Sun: 40,
      Moon: 60,
      Mars: 80,
      Mercury: 100,
      Jupiter: 120,
      Venus: 140,
      Saturn: 160,
    });
    const k = get(hemmed, 'kalaSarpa');
    expect(k.status).toBe('present');
    expect(k.findings[0].terms!.type).toBe('kalaSarpa.anantha'); // Rahu in the 1st house
    expect(k.informational).toBe(true);
    expect(get(chart(5, { Rahu: 10, Saturn: 250, Mars: 300 }), 'kalaSarpa').status).toBe('absent');
    expect(
      get(
        chart(5, {
          Rahu: 10,
          Sun: 40,
          Moon: 60,
          Mars: 80,
          Mercury: 100,
          Jupiter: 120,
          Venus: 140,
          Saturn: 250,
        }),
        'kalaSarpa',
      ).status,
    ).toBe('partial');
  });
  it('Moolam Moon: present for a bride, partial with note for a groom', () => {
    expect(get(chart(5, { Moon: 242 }, 'female'), 'nakshatra').status).toBe('present');
    const m = get(chart(5, { Moon: 242 }, 'male'), 'nakshatra');
    expect(m.status).toBe('partial');
    expect(m.findings[1].key).toBe('dosham.nakshatra.mainlyBride');
    expect(get(chart(5, { Moon: 75 }), 'nakshatra').status).toBe('absent');
  });
  it('Gandanta: Moon 1° after the Meenam–Mesham junction → present, 60′', () => {
    const g = get(chart(45, { Moon: 1 }), 'gandanta');
    expect(g.status).toBe('present');
    expect(g.findings[0].nums!.minutes).toBe(60);
    expect(get(chart(45, { Moon: 75 }), 'gandanta').status).toBe('absent');
  });
  it('Grahana: Sun with Rahu → present with degree gap', () => {
    const g = get(chart(5, { Sun: 100, Rahu: 105 }), 'grahana');
    expect(g.status).toBe('present');
    expect(g.findings[0].nums!.degrees).toBe(5);
  });
  it('Guru Chandala: Jupiter with Rahu → present; with Ketu only → absent by default', () => {
    expect(get(chart(5, { Jupiter: 200, Rahu: 205 }), 'guruChandala').status).toBe('present');
    expect(get(chart(5, { Jupiter: 30, Rahu: 210 }), 'guruChandala').status).toBe('absent');
  });
  it('Brahmahathi: Jupiter with Saturn → present', () => {
    expect(get(chart(5, { Jupiter: 300, Saturn: 310 }), 'brahmahathi').status).toBe('present');
  });
  it('Sani: Saturn in the 7th → present; only aspecting → partial', () => {
    expect(get(chart(5, { Saturn: 190, Moon: 75 }), 'sani').status).toBe('present');
    // Saturn in Kumbam (11th from Mesham lagna) aspects Mesham (3rd from Kumbam) → partial.
    expect(get(chart(5, { Saturn: 310, Moon: 130 }), 'sani').status).toBe('partial');
  });
  it('Pitru: Saturn joining the Sun → present', () => {
    expect(get(chart(5, { Sun: 100, Saturn: 110, Rahu: 200 }), 'pitru').status).toBe('present');
  });
  it('runs on a real computed chart and returns all twelve', async () => {
    const eph = await getEphemeris();
    const c = computeChart(
      {
        gender: 'male',
        local: { year: 1990, month: 3, day: 14, hour: 6, minute: 35 },
        place: { name: 'Chennai', latitude: 13.0878, longitude: 80.2785, timeZone: 'Asia/Kolkata' },
      },
      DEFAULT_SETTINGS,
      eph,
    );
    const all = computeDoshams(c);
    expect(all.map((d) => d.id)).toHaveLength(12);
    // Mars exalted in Magaram, 11th from Meenam lagna, 5th from Kanni Moon, with Venus: no Sevvai.
    expect(all.find((d) => d.id === 'sevvai')!.status).toBe('absent');
  });
});

/**
 * Mesham lagna: the 7th is Thulam, its lord Venus (in Rishabam). Hand-checked so that no malefic
 * (Saturn, Mars, Rahu, Ketu, Sun) is in or aspects Thulam, Rishabam (Venus, and Jupiter as karaka),
 * and Saturn and the Moon are unrelated.
 */
const CLEAN = { Sun: 75, Moon: 165, Mars: 135, Mercury: 20, Jupiter: 50, Venus: 45, Saturn: 80, Rahu: 105 };

describe('Kalathra dosham (Phase 3)', () => {
  it('clean chart → absent for both genders', () => {
    expect(get(chart(5, CLEAN, 'male'), 'kalathra').status).toBe('absent');
    expect(get(chart(5, CLEAN, 'female'), 'kalathra').status).toBe('absent');
  });

  it('Saturn in the 7th house → present', () => {
    const d = get(chart(5, { ...CLEAN, Saturn: 190 }, 'male'), 'kalathra');
    expect(d.status).toBe('present');
    expect(d.findings[0]).toMatchObject({
      key: 'dosham.affliction.joined',
      terms: { target: 'dosham.target.seventhHouse', planet: 'planet.Saturn' },
    });
  });

  it('Mars only aspecting the 7th (from Mesham, its 7th aspect) → partial', () => {
    const d = get(chart(5, { ...CLEAN, Mars: 10 }, 'male'), 'kalathra');
    expect(d.status).toBe('partial');
    expect(d.findings.map((f) => f.key)).toEqual(['dosham.affliction.aspect']);
  });

  it('the karaka follows gender: Saturn with Jupiter counts only for a female chart', () => {
    // Saturn and Jupiter in Magaram; Saturn's 10th aspect also falls on Thulam (the 7th).
    const pos = { ...CLEAN, Saturn: 285, Jupiter: 290 };
    expect(get(chart(5, pos, 'male'), 'kalathra').status).toBe('partial');
    const f = get(chart(5, pos, 'female'), 'kalathra');
    expect(f.status).toBe('present');
    expect(f.findings.some((x) => x.terms?.target === 'dosham.target.karaka.Jupiter')).toBe(true);
  });

  it('the 7th lord does not afflict its own house (Kadagam lagna, Saturn in Magaram)', () => {
    const d = get(chart(95, { Saturn: 280 }, 'male'), 'kalathra');
    expect(
      d.findings.some(
        (x) => x.terms?.target === 'dosham.target.seventhHouse' && x.terms?.planet === 'planet.Saturn',
      ),
    ).toBe(false);
  });
});

describe('Punarphoo dosham (Phase 3)', () => {
  it('Saturn and Moon unrelated → absent', () => {
    expect(get(chart(5, CLEAN), 'punarphoo').status).toBe('absent');
  });

  it('joined in one rasi → present, with the degree gap', () => {
    const d = get(chart(5, { ...CLEAN, Moon: 85 }), 'punarphoo');
    expect(d.status).toBe('present');
    expect(d.findings[0]).toMatchObject({ key: 'dosham.together', nums: { degrees: 5 } });
  });

  it('7th from each other (mutual aspect) → present; Saturn’s one-way 3rd aspect → absent', () => {
    expect(get(chart(5, { ...CLEAN, Moon: 245 }), 'punarphoo').findings[0].key).toBe(
      'dosham.punarphoo.mutualAspect',
    );
    expect(get(chart(5, { ...CLEAN, Moon: 125 }), 'punarphoo').status).toBe('absent');
  });

  it('exchange: Saturn in Kadagam, Moon in Kumbam → present', () => {
    const d = get(chart(5, { ...CLEAN, Saturn: 100, Moon: 310 }), 'punarphoo');
    expect(d.findings.map((f) => f.key)).toEqual(['dosham.punarphoo.exchange']);
  });
});
