/**
 * kpChart.ts – the KP view of a birth chart (build spec §5.8): planets re-measured with the KP
 * (Krishnamurti) ayanamsa, sidereal Placidus cusps, and sign / star / sub / sub-sub lords for every
 * planet and cusp. Kept separate from the Parashari chart: results are shown side by side, never merged.
 * Outer planets are left out (not used in KP significators).
 */
import { AYANAMSA } from '../ayanamsa';
import { computeVimshottari } from '../dasa/vimshottari';
import type { Ephemeris } from '../ephemeris';
import { norm360 } from '../math';
import { GRAHAS } from '../planets';
import type { Chart, GrahaId, VimshottariDasa } from '../types';
import { kpLords, type KpLords } from './subLords';

export interface KpPoint extends KpLords {
  longitude: number; // sidereal, KP ayanamsa
  rasi: number;
}
export interface KpPlanet extends KpPoint {
  id: GrahaId;
  retrograde: boolean;
  /** Placidus house (1–12) the planet falls in. */
  house: number;
}
export interface KpChart {
  ayanamsaValue: number;
  /** Cusps 1–12 (index 0 = cusp 1). */
  cusps: KpPoint[];
  planets: KpPlanet[];
  /** Vimshottari from the KP Moon (dates can differ slightly from the Parashari dasa). */
  dasa: VimshottariDasa;
}

export class PlacidusUnavailableError extends Error {
  constructor() {
    super('kp.error.placidus');
  }
}

const point = (longitude: number): KpPoint => ({
  longitude,
  rasi: Math.floor(longitude / 30),
  ...kpLords(longitude),
});

/** House (1–12) of a longitude given 12 house starts: the start it is on or after, before the next. */
export function houseFromStarts(longitude: number, cusps: number[]): number {
  for (let i = 0; i < 12; i++) {
    const start = cusps[i];
    const span = norm360(cusps[(i + 1) % 12] - start);
    if (norm360(longitude - start) < span) return i + 1;
  }
  return 1; // unreachable: the 12 spans cover the circle
}

export function computeKpChart(chart: Chart, eph: Ephemeris): KpChart {
  const jd = chart.time.jdUt;
  const { latitude, longitude } = chart.input.place;
  const ayanamsaValue = eph.ayanamsaValue(jd, AYANAMSA.krishnamurti);
  const cuspLongitudes = eph.houseCusps(jd, latitude, longitude, AYANAMSA.krishnamurti, 'P');
  if (!cuspLongitudes) throw new PlacidusUnavailableError();

  const planets: KpPlanet[] = GRAHAS.map((id) => {
    const p = chart.planets.find((x) => x.id === id)!;
    const lon = norm360(p.tropicalLongitude - ayanamsaValue);
    return { id, retrograde: p.retrograde, house: houseFromStarts(lon, cuspLongitudes), ...point(lon) };
  });
  const moon = planets.find((p) => p.id === 'Moon')!;
  return {
    ayanamsaValue,
    cusps: cuspLongitudes.map(point),
    planets,
    dasa: computeVimshottari(moon.longitude, jd, chart.settings.dasaYearDays),
  };
}
