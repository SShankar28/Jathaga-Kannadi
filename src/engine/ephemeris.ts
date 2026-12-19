/**
 * ephemeris.ts – the only file that talks to Swiss Ephemeris.
 *
 * Purpose: wrap the `swisseph-wasm` package (Swiss Ephemeris 2.10.03 compiled to WebAssembly,
 * used under its AGPL licence) behind a small `Ephemeris` interface. The rest of the engine only
 * sees this interface, so the astronomical engine could be swapped later (see docs/DECISIONS.md).
 *
 * Inputs: Julian Day (UT), coordinates, ayanamsa mode. Outputs: degrees and Julian Days.
 * Ephemeris files: sepl_18 / semo_18 / seas_18 (1800–2400 CE) are bundled inside the package's
 * `swisseph.data`. Outside that range, or if the files fail to load, Swiss Ephemeris falls back to its
 * built-in Moshier model automatically; we report which one was used.
 * Source: Swiss Ephemeris programmer's documentation (swe_calc_ut, swe_houses_ex, swe_rise_trans,
 * swe_get_ayanamsa_ex_ut), https://www.astro.com/swisseph/swephprg.htm
 */
import SwissEph from 'swisseph-wasm';
import { norm360 } from './math';
import type { AyanamsaMode, NodeType, PlanetId, SunriseMode } from './types';

/** Bodies Swiss Ephemeris calculates directly (Ketu is derived as Rahu + 180°). */
export type EphemerisBody = Exclude<PlanetId, 'Ketu'>;

export interface BodyPosition {
  siderealLongitude: number;
  tropicalLongitude: number;
  /** Sidereal longitude speed, degrees/day. Negative = retrograde. */
  speed: number;
  source: 'swissEphemeris' | 'moshier';
}

export type RiseSetKind = 'rise' | 'set';
/** 'P' = Placidus, 'O' = Porphyry. */
export type HouseSystem = 'P' | 'O';

/** What the astro core needs from an astronomical engine. */
export interface Ephemeris {
  body(jdUt: number, body: EphemerisBody, ayanamsa: AyanamsaMode, nodeType: NodeType): BodyPosition;
  ayanamsaValue(jdUt: number, ayanamsa: AyanamsaMode): number;
  ayanamsaName(ayanamsa: AyanamsaMode): string;
  /** Sidereal ascendant longitude for a moment and place. */
  ascendant(jdUt: number, latitude: number, longitude: number, ayanamsa: AyanamsaMode): number;
  /**
   * Sidereal house cusps 1–12 (index 0 = cusp 1): 'P' Placidus (KP), 'O' Porphyry (= Sripati bhava
   * madhya). Null where the system cannot be calculated (Placidus near the poles – Swiss Ephemeris
   * would silently fall back to Porphyry, which we refuse).
   */
  houseCusps(
    jdUt: number,
    latitude: number,
    longitude: number,
    ayanamsa: AyanamsaMode,
    system: HouseSystem,
  ): number[] | null;
  /** Next sunrise or sunset after jdUt, or null if the Sun does not rise/set (polar regions). */
  sunRiseSet(
    jdUt: number,
    kind: RiseSetKind,
    latitude: number,
    longitude: number,
    mode: SunriseMode,
  ): number | null;
}

type SwissEphInstance = InstanceType<typeof SwissEph>;

/** Create and initialise the Swiss Ephemeris engine. Call once; the result can be reused for every chart. */
export async function createEphemeris(): Promise<Ephemeris> {
  const swe = new SwissEph();
  await swe.initSwissEph();
  return new SwissEphemerisAdapter(swe);
}

class SwissEphemerisAdapter implements Ephemeris {
  private readonly swe: SwissEphInstance;

  constructor(swe: SwissEphInstance) {
    this.swe = swe;
  }

  private bodyNumber(body: EphemerisBody, nodeType: NodeType): number {
    const s = this.swe;
    switch (body) {
      case 'Sun':
        return s.SE_SUN;
      case 'Moon':
        return s.SE_MOON;
      case 'Mars':
        return s.SE_MARS;
      case 'Mercury':
        return s.SE_MERCURY;
      case 'Jupiter':
        return s.SE_JUPITER;
      case 'Venus':
        return s.SE_VENUS;
      case 'Saturn':
        return s.SE_SATURN;
      case 'Uranus':
        return s.SE_URANUS;
      case 'Neptune':
        return s.SE_NEPTUNE;
      case 'Pluto':
        return s.SE_PLUTO;
      case 'Rahu':
        return nodeType === 'true' ? s.SE_TRUE_NODE : s.SE_MEAN_NODE;
    }
  }

  body(jdUt: number, body: EphemerisBody, ayanamsa: AyanamsaMode, nodeType: NodeType): BodyPosition {
    const s = this.swe;
    const ipl = this.bodyNumber(body, nodeType);
    const baseFlags = s.SEFLG_SWIEPH | s.SEFLG_SPEED;
    // Tropical position (true equinox of date).
    const tropical = s.calc_ut_ex(jdUt, ipl, baseFlags);
    // Sidereal position: Swiss Ephemeris subtracts the ayanamsa itself (identical to tropical − ayanamsa,
    // checked in tests/unit/ephemeris.test.ts) and also gives the sidereal speed.
    s.set_sid_mode(ayanamsa, 0, 0);
    const sidereal = s.calc_ut_ex(jdUt, ipl, baseFlags | s.SEFLG_SIDEREAL);
    const usedMoshier = (sidereal.retflag & s.SEFLG_MOSEPH) !== 0;
    return {
      siderealLongitude: norm360(sidereal.xx[0]),
      tropicalLongitude: norm360(tropical.xx[0]),
      speed: sidereal.xx[3],
      source: usedMoshier ? 'moshier' : 'swissEphemeris',
    };
  }

  ayanamsaValue(jdUt: number, ayanamsa: AyanamsaMode): number {
    const s = this.swe;
    s.set_sid_mode(ayanamsa, 0, 0);
    const value = s.get_ayanamsa_ex_ut(jdUt, s.SEFLG_SWIEPH);
    if (value === null) throw new Error(`ayanamsa failed: ${s.getLastError()}`);
    return value;
  }

  ayanamsaName(ayanamsa: AyanamsaMode): string {
    return this.swe.get_ayanamsa_name(ayanamsa);
  }

  ascendant(jdUt: number, latitude: number, longitude: number, ayanamsa: AyanamsaMode): number {
    const s = this.swe;
    s.set_sid_mode(ayanamsa, 0, 0);
    // The house system does not change the ascendant; 'W' (whole sign) never fails at high latitudes.
    const houses = s.houses_ex(jdUt, s.SEFLG_SIDEREAL, latitude, longitude, 'W');
    return norm360(houses.ascmc[0]);
  }

  houseCusps(
    jdUt: number,
    latitude: number,
    longitude: number,
    ayanamsa: AyanamsaMode,
    system: HouseSystem,
  ): number[] | null {
    const s = this.swe;
    s.set_sid_mode(ayanamsa, 0, 0);
    const houses = s.houses_ex(jdUt, s.SEFLG_SIDEREAL, latitude, longitude, system);
    // On failure Swiss Ephemeris returns Porphyry cusps and sets an error message.
    if (s.getLastError()) return null;
    return Array.from(houses.cusps.slice(1, 13), norm360);
  }

  sunRiseSet(
    jdUt: number,
    kind: RiseSetKind,
    latitude: number,
    longitude: number,
    mode: SunriseMode,
  ): number | null {
    const s = this.swe;
    let rsmi = kind === 'rise' ? s.SE_CALC_RISE : s.SE_CALC_SET;
    if (mode === 'discCentreNoRefraction') rsmi |= s.SE_BIT_DISC_CENTER | s.SE_BIT_NO_REFRACTION;
    else if (mode === 'discCentreRefraction') rsmi |= s.SE_BIT_DISC_CENTER;
    // 'upperLimbRefraction' is the Swiss Ephemeris default (top of the disc, standard refraction).
    const result = s.rise_trans(jdUt, s.SE_SUN, '', s.SEFLG_SWIEPH, rsmi, [longitude, latitude, 0], 0, 0);
    return result ? result[0] : null;
  }
}
