/**
 * vargaSensitivity.ts – how many minutes of birth-time error would move the lagna of a divisional chart
 * to another sign (high divisions such as D60 change every few minutes). Pure: uses the ephemeris only.
 */
import { vargaRasi, type Varga } from './divisional';
import type { Ephemeris } from './ephemeris';
import { computeLagna } from './lagna';
import type { Chart } from './types';

const MINUTE = 1 / 1440;

/** Smallest whole number of minutes (1–maxMinutes) earlier or later that changes the D-n lagna, or null. */
export function vargaLagnaShiftMinutes(
  eph: Ephemeris,
  chart: Chart,
  division: Varga,
  maxMinutes = 10,
): number | null {
  const { latitude, longitude } = chart.input.place;
  const now = vargaRasi(division, chart.lagna.longitude);
  for (let m = 1; m <= maxMinutes; m++)
    for (const jd of [chart.time.jdUt - m * MINUTE, chart.time.jdUt + m * MINUTE]) {
      const l = computeLagna(eph, jd, latitude, longitude, chart.settings.ayanamsa);
      if (vargaRasi(division, l.longitude) !== now) return m;
    }
  return null;
}
