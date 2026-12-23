import { describe, expect, it } from 'vitest';
import { computeChart } from '../../src/engine/chart';
import { navamsaRasi } from '../../src/engine/divisional';
import { dignityOf } from '../../src/engine/planets';
import { DEFAULT_SETTINGS } from '../../src/engine/settings';
import type { PlanetId } from '../../src/engine/types';
import { computeYogams, type YogamChart, type YogamId } from '../../src/rules/yogams/detect';
import { getEphemeris } from './helpers';

/** Chart from sidereal longitudes; dignity and navamsa worked out by the engine, nothing combust. */
function chart(lagna: number, pos: Partial<Record<PlanetId, number>>): YogamChart {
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
  return {
    input: { gender: 'female' },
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
        dignity: dignityOf(id as PlanetId, lon).dignity,
        combust: false,
        navamsaRasi: navamsaRasi(lon),
      };
    }),
  };
}
const get = (c: YogamChart, id: YogamId) => computeYogams(c).find((y) => y.id === id)!;

describe('yogams', () => {
  it('Gajakesari: Jupiter 4th from the Moon → present; 3rd → absent', () => {
    expect(get(chart(5, { Moon: 75, Jupiter: 165 }), 'gajakesari').status).toBe('present');
    expect(get(chart(5, { Moon: 75, Jupiter: 135 }), 'gajakesari').status).toBe('absent');
  });

  it('Pancha Mahapurusha: exalted Jupiter in the 4th → Hamsa (strong); exalted Mars in the 10th → Ruchaka', () => {
    const y = get(chart(5, { Jupiter: 95, Mars: 285 }), 'panchaMahapurusha');
    expect(y.instances.map((i) => i.nameKey).sort()).toEqual(['yogam.pm.hamsa', 'yogam.pm.ruchaka']);
    expect(y.instances.find((i) => i.nameKey === 'yogam.pm.hamsa')!.strength).toBe('strong');
  });

  it('Budha-Aditya and Chandra-Mangala need the same rasi', () => {
    expect(get(chart(5, { Sun: 15, Mercury: 20 }), 'budhaAditya').status).toBe('present');
    expect(get(chart(5, { Sun: 15, Mercury: 40 }), 'budhaAditya').status).toBe('absent');
    expect(get(chart(5, { Moon: 165, Mars: 170 }), 'chandraMangala').status).toBe('present');
  });

  it('Raja yogam: Mesham lagna, 4th lord Moon with 9th lord Jupiter → present', () => {
    const y = get(chart(5, { Moon: 130, Jupiter: 135 }), 'raja');
    expect(y.status).toBe('present');
    expect(y.instances.some((i) => i.planets.includes('Moon') && i.planets.includes('Jupiter'))).toBe(true);
  });

  it('Raja yogam: Saturn is yogakaraka for Rishabam lagna', () => {
    const y = get(chart(35, {}), 'raja');
    expect(y.instances[0].nameKey).toBe('yogam.yogakaraka');
    expect(y.instances[0].planets).toEqual(['Saturn']);
  });

  it('Dhana yogam: Mesham lagna, 2nd lord Venus with 9th lord Jupiter → present', () => {
    expect(get(chart(5, { Venus: 130, Jupiter: 135 }), 'dhana').status).toBe('present');
  });

  it('Neecha Bhanga: debilitated Mars rescued by Jupiter (exalted in Kadagam) in a kendra', () => {
    const y = get(chart(5, { Mars: 100, Jupiter: 95, Moon: 165 }), 'neechaBhanga');
    expect(y.status).toBe('present');
    // No rescue: Moon (lord of Kadagam) in Rishabam is not counted from itself; Jupiter and Saturn
    // (lord of Magaram, where Mars is exalted) in Kanni are in no kendra.
    const n = get(chart(5, { Mars: 100, Moon: 45, Jupiter: 165, Saturn: 165 }), 'neechaBhanga');
    expect(n.status).toBe('absent');
    expect(n.findings[0].key).toBe('yogam.neechaBhanga.debilitated');
  });

  it('Viparita: Mesham lagna, 6th lord Mercury in the 8th → Harsha', () => {
    const y = get(chart(5, { Mercury: 215, Mars: 135 }), 'viparita');
    expect(y.instances[0].nameKey).toBe('yogam.vr.harsha');
    // Mars (lagna lord) in Kanni exchanges with Mercury in Viruchigam: the link stops the yogam.
    const linked = get(chart(5, { Mercury: 215 }), 'viparita');
    expect(linked.findings[0].key).toBe('yogam.viparita.linked');
    expect(linked.instances.map((i) => i.nameKey)).not.toContain('yogam.vr.harsha');
  });

  it('Kemadruma: nothing next to the Moon and no kendra rescue → present; Jupiter in a kendra from the Moon → cancelled', () => {
    const alone = { Moon: 75, Mars: 125, Mercury: 130, Jupiter: 215, Venus: 305, Saturn: 310 };
    const y = get(chart(5, alone), 'kemadruma');
    expect(y.status).toBe('present');
    expect(y.unfavourable).toBe(true);
    expect(get(chart(5, { ...alone, Jupiter: 165 }), 'kemadruma').status).toBe('cancelled');
    expect(get(chart(5, { ...alone, Venus: 45 }), 'kemadruma').status).toBe('absent');
  });

  it('combust key planet makes the yogam weak', () => {
    const c = chart(5, { Sun: 15, Mercury: 20 });
    c.planets.find((p) => p.id === 'Mercury')!.combust = true;
    expect(get(c, 'budhaAditya').instances[0].strength).toBe('weak');
  });

  it('runs on a real chart and returns all seventeen', async () => {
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
    const all = computeYogams(c);
    expect(all).toHaveLength(17);
    // Exalted Mars in Magaram is the 11th from Meenam lagna – not a kendra, so no Ruchaka.
    expect(
      all.find((y) => y.id === 'panchaMahapurusha')!.instances.some((i) => i.nameKey === 'yogam.pm.ruchaka'),
    ).toBe(false);
  });
});

// Mesham lagna throughout (house = rasi number + 1) unless said otherwise.
describe("yogams added from the owner's guidebook", () => {
  const status = (pos: Partial<Record<PlanetId, number>>, id: YogamId, lagna = 5) =>
    get(chart(lagna, pos), id).status;

  it('Dharma karmathipathi: 9th lord Jupiter with 10th lord Saturn; one planet ruling both is not it', () => {
    expect(status({ Jupiter: 100 }, 'dharmaKarmathipathi')).toBe('present');
    expect(status({}, 'dharmaKarmathipathi')).toBe('absent');
    expect(get(chart(35, {}), 'dharmaKarmathipathi').findings[0].key).toBe(
      'yogam.dharmaKarmathipathi.onePlanet',
    );
  });

  it('Guru Mangala and Chandra Mangala count together or opposite', () => {
    expect(status({ Mars: 135 }, 'guruMangala')).toBe('present');
    expect(status({ Mars: 315 }, 'guruMangala')).toBe('present');
    expect(status({ Mars: 165 }, 'guruMangala')).toBe('absent');
    expect(status({ Moon: 75, Mars: 255 }, 'chandraMangala')).toBe('present');
    expect(status({ Moon: 75, Mars: 165 }, 'chandraMangala')).toBe('absent');
  });

  it('Parivarthanai: two planets in each other’s rasi; weak when a 6th, 8th or 12th is involved', () => {
    expect(get(chart(5, { Mars: 40, Venus: 10 }), 'parivarthana').instances[0].strength).not.toBe('weak');
    const mixed = get(chart(5, { Mercury: 215, Mars: 165 }), 'parivarthana');
    expect(mixed.instances[0].findings[1].key).toBe('yogam.parivarthana.mixed');
    expect(mixed.instances[0].strength).toBe('weak');
    expect(status({ Mars: 255 }, 'parivarthana')).toBe('absent');
  });

  it('Adhi: all three benefics in the 6th to 8th from the Moon', () => {
    const pos = { Moon: 15, Jupiter: 165, Venus: 195, Mercury: 215 };
    expect(status(pos, 'adhi')).toBe('present');
    expect(status({ ...pos, Mercury: 20 }, 'adhi')).toBe('absent');
  });

  it('Sunapha, Anapha and Durudhura by the side of the Moon that is filled', () => {
    const name = (pos: Partial<Record<PlanetId, number>>) =>
      get(chart(5, pos), 'moonSides').instances[0]?.nameKey;
    expect(name({})).toBe('yogam.ms.durudhura');
    expect(name({ Saturn: 165 })).toBe('yogam.ms.anapha');
    expect(name({ Venus: 165 })).toBe('yogam.ms.sunapha');
    expect(status({ Venus: 165, Saturn: 165 }, 'moonSides')).toBe('absent');
  });

  it('Sakatai: Moon 6, 8 or 12 from Jupiter, cancelled by a Moon in a kendra', () => {
    expect(status({ Moon: 345 }, 'sakatai')).toBe('present');
    expect(status({ Moon: 285 }, 'sakatai')).toBe('cancelled');
    expect(status({ Moon: 75 }, 'sakatai')).toBe('absent');
  });

  it('Saraswathi needs the three well placed and Jupiter strong', () => {
    expect(status({ Jupiter: 95 }, 'saraswathi')).toBe('present');
    expect(status({ Jupiter: 285 }, 'saraswathi')).toBe('absent');
    expect(status({ Jupiter: 95, Mercury: 75 }, 'saraswathi')).toBe('absent');
  });

  it('Lakshmi needs a dignified 9th lord and a strong lagna lord', () => {
    expect(status({ Jupiter: 95, Mars: 10 }, 'lakshmi')).toBe('present');
    expect(status({ Jupiter: 95, Mars: 100 }, 'lakshmi')).toBe('absent');
  });

  it('Kemadrumam is not formed when a planet is joined with the Moon', () => {
    const alone = { Moon: 75, Mars: 125, Mercury: 130, Jupiter: 215, Venus: 305, Saturn: 310 };
    expect(status(alone, 'kemadruma')).toBe('present');
    expect(get(chart(5, { ...alone, Venus: 80 }), 'kemadruma').findings[0].key).toBe(
      'yogam.kemadruma.joined',
    );
  });

  it('Neecha bhangam also through the lord of the planet’s exaltation rasi', () => {
    // Mars neecham in Kadagam; Saturn, lord of Magaram, in the 10th.
    const y = get(chart(5, { Mars: 100, Moon: 45, Jupiter: 165, Saturn: 285 }), 'neechaBhanga');
    expect(y.instances[0].findings.map((f) => f.key)).toContain('yogam.nb.exaltLordInKendra');
  });
});
