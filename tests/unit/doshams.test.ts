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
    ).toBe('absent'); // one planet outside: not complete
  });
  it('birth stars: only the padas the guidebook names, the same for men and women', () => {
    // Moolam starts at 240°; pada 1 is 240–243.33.
    for (const g of ['female', 'male'] as const)
      expect(get(chart(5, { Moon: 242 }, g), 'nakshatra').status).toBe('present');
    expect(get(chart(5, { Moon: 245 }), 'nakshatra').status).toBe('absent'); // Moolam pada 2
    expect(get(chart(5, { Moon: 211 }), 'nakshatra').status).toBe('present'); // Visakam pada 4
    expect(get(chart(5, { Moon: 214 }), 'nakshatra').status).toBe('absent'); // Anusham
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
  it('Guru Chandala: Jupiter with Rahu or Ketu; lighter when Jupiter is own or exalted', () => {
    expect(get(chart(5, { Jupiter: 200, Rahu: 205 }), 'guruChandala').status).toBe('present');
    expect(get(chart(5, { Jupiter: 30, Rahu: 210 }), 'guruChandala').status).toBe('present');
    expect(get(chart(5, { Jupiter: 100, Rahu: 105 }), 'guruChandala').status).toBe('partial');
    expect(get(chart(5, { Jupiter: 30, Rahu: 100 }), 'guruChandala').status).toBe('absent');
  });
  it('Brahmahathi: Jupiter with Saturn → present', () => {
    expect(get(chart(5, { Jupiter: 300, Saturn: 310 }), 'brahmahathi').status).toBe('present');
  });
  it('Sani: Saturn in the 7th → present; only aspecting → partial', () => {
    expect(get(chart(5, { Saturn: 190, Moon: 75 }), 'sani').status).toBe('present');
    // Saturn in Kumbam (11th from Mesham lagna) aspects Mesham (3rd from Kumbam) → partial.
    expect(get(chart(5, { Saturn: 310, Moon: 130 }), 'sani').status).toBe('partial');
  });
  it('Pitru: Saturn joining the Sun; lighter with Guru’s aspect or a strong 9th lord', () => {
    // Mesham lagna, 9th Dhanusu. Jupiter in Rishabam aspects neither the Sun (Kadagam) nor the 9th.
    const pos = { Sun: 100, Saturn: 110, Rahu: 200, Jupiter: 45 };
    expect(get(chart(5, pos), 'pitru').status).toBe('present');
    // Jupiter in Dhanusu: strong 9th lord.
    expect(get(chart(5, { ...pos, Jupiter: 250 }), 'pitru').status).toBe('partial');
    expect(get(chart(5, { Sun: 15, Saturn: 50, Rahu: 100 }), 'pitru').status).toBe('absent');
  });
  it('runs on a real computed chart and returns all sixteen', async () => {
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
    expect(all.map((d) => d.id)).toHaveLength(16);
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

describe('Kalathra dosham', () => {
  it('clean chart → absent', () => {
    expect(get(chart(5, CLEAN, 'male'), 'kalathra').status).toBe('absent');
    expect(get(chart(5, CLEAN, 'female'), 'kalathra').status).toBe('absent');
  });

  it('a malefic in the 7th → present, and lighter under Guru’s aspect', () => {
    // Venus in Mithunam: not dignified, so it does not soften the result.
    const pos = { ...CLEAN, Venus: 75, Saturn: 190 };
    const d = get(chart(5, pos), 'kalathra');
    expect(d.status).toBe('present');
    expect(d.findings[0]).toMatchObject({
      key: 'dosham.kalathra.inSeventh',
      terms: { planet: 'planet.Saturn' },
    });
    // Jupiter in Mithunam aspects Thulam.
    const eased = get(chart(5, { ...pos, Jupiter: 70 }), 'kalathra');
    expect(eased.status).toBe('partial');
    expect(eased.findings.map((f) => f.key)).toContain('dosham.lighter.guruSeventh');
  });

  it('a malefic only aspecting the 7th does not form it', () => {
    expect(get(chart(5, { ...CLEAN, Mars: 10 }), 'kalathra').status).toBe('absent');
  });

  it('the 7th lord in the 6th, 8th or 12th, or neecham, or a badly placed Venus', () => {
    const keys = (venus: number) =>
      get(chart(5, { ...CLEAN, Venus: venus }), 'kalathra').findings.map((f) => f.key);
    // Venus is the 7th lord for Mesham. Kanni is the 6th and its neecha rasi.
    expect(keys(160)).toEqual(
      expect.arrayContaining([
        'dosham.kalathra.lordHouse',
        'dosham.kalathra.lordNeecha',
        'dosham.kalathra.venus',
      ]),
    );
  });

  it('the 7th lord does not afflict its own house (Kadagam lagna, Saturn in Magaram)', () => {
    const d = get(chart(95, { Saturn: 280 }), 'kalathra');
    expect(
      d.findings.some((x) => x.key === 'dosham.kalathra.inSeventh' && x.terms?.planet === 'planet.Saturn'),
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

  it('Saturn aspecting the Moon forms it; a sign Saturn does not aspect does not', () => {
    // Saturn in Mithunam: aspects Simmam (3rd), Dhanusu (7th) and Meenam (10th).
    expect(get(chart(5, { ...CLEAN, Moon: 125 }), 'punarphoo').findings[0].key).toBe(
      'dosham.punarphoo.saturnAspect',
    );
    expect(get(chart(5, { ...CLEAN, Moon: 165 }), 'punarphoo').status).toBe('absent');
  });

  it('exchange: Saturn in Kadagam, Moon in Kumbam → present', () => {
    const d = get(chart(5, { ...CLEAN, Saturn: 100, Moon: 310 }), 'punarphoo');
    expect(d.findings.map((f) => f.key)).toEqual(['dosham.punarphoo.exchange']);
  });
});

describe("doshams added from the owner's guidebook", () => {
  it('Mangalya: a woman’s chart with a malefic in the 8th; a benefic aspect removes it', () => {
    // Mesham lagna, 8th Viruchigam. Jupiter in Mithunam, Venus in Simmam, Mercury in Mesham (8th from
    // there is Viruchigam but Mercury only aspects the 7th).
    const pos = { Saturn: 220, Jupiter: 70, Venus: 130, Mercury: 20, Moon: 100 };
    expect(get(chart(5, pos), 'mangalya').status).toBe('present');
    expect(get(chart(5, pos, 'male'), 'mangalya').status).toBe('absent');
    // Venus in Rishabam aspects Viruchigam.
    expect(get(chart(5, { ...pos, Venus: 45 }), 'mangalya').status).toBe('cancelled');
    expect(get(chart(5, { ...pos, Saturn: 105 }), 'mangalya').status).toBe('absent');
  });

  it('Puthra needs all three: a malefic in the 5th, a weak 5th lord and a weak Guru', () => {
    // Mesham lagna: 5th lord Sun in Thulam (neecham), Jupiter in Kanni (6th), Saturn in Simmam.
    const pos = { Sun: 185, Jupiter: 165, Saturn: 130, Venus: 300, Mars: 45, Moon: 75 };
    expect(get(chart(5, pos), 'puthra').status).toBe('present');
    expect(get(chart(5, { ...pos, Jupiter: 95 }), 'puthra').status).toBe('absent');
    expect(get(chart(5, { ...pos, Saturn: 105 }), 'puthra').status).toBe('absent');
  });

  it('Vish yogam: Saturn with the Moon', () => {
    expect(get(chart(5, { Moon: 100, Saturn: 110, Jupiter: 45 }), 'vish').status).toBe('present');
    expect(get(chart(5, { Moon: 100, Saturn: 110, Jupiter: 340 }), 'vish').status).toBe('partial');
    expect(get(chart(5, { Moon: 75, Saturn: 110 }), 'vish').status).toBe('absent');
  });

  it('Kendrathipathya: a benefic ruling only kendras (Mithunam lagna, Guru rules the 7th and 10th)', () => {
    const hit = (pos: Partial<Record<PlanetId, number>>) => get(chart(65, pos), 'kendradhipathya');
    // Waning Moon, so only Guru counts. Jupiter in Simmam (3rd) → present; in Meenam (own) → lighter.
    expect(hit({ Jupiter: 130, Moon: 300 }).status).toBe('present');
    expect(hit({ Jupiter: 345, Moon: 300 }).status).toBe('partial');
    // Mesham lagna: Guru rules the 9th and 12th, Venus the 2nd and 7th, Mercury the 3rd and 6th.
    expect(get(chart(5, { Moon: 300 }), 'kendradhipathya').status).toBe('absent');
  });
});
