/**
 * bhava.ts – the bhava (house) chart by the Sripati method (build spec §5.7, Phase 3).
 *
 * Bhava madhya (middle of each house): the ascendant is the middle of the 1st and the MC the middle of
 * the 10th; each quadrant between them is split into three equal parts – exactly the Porphyry cusps.
 * Bhava sandhi (start of each house): the midpoint between two neighbouring madhyas. A planet belongs to
 * the bhava whose sandhis it falls between, which can differ from its whole-sign (rasi) house.
 * Uses the chart's own ayanamsa.
 */
import type { Ephemeris } from './ephemeris';
import { houseFromStarts } from './kp/kpChart';
import { norm360 } from './math';
import { GRAHAS } from './planets';
import type { Chart, GrahaId } from './types';

export interface BhavaPlanet {
  id: GrahaId;
  bhava: number;
  /** Whole-sign house from the lagna, for comparison. */
  rasiHouse: number;
}

export interface BhavaChart {
  /** Madhya of bhavas 1–12 (index 0 = bhava 1). */
  madhya: number[];
  /** Start (sandhi) of bhavas 1–12. */
  sandhi: number[];
  planets: BhavaPlanet[];
}

export function computeBhavaChart(chart: Chart, eph: Ephemeris): BhavaChart {
  const { latitude, longitude } = chart.input.place;
  // Porphyry is always defined, even near the poles.
  const madhya = eph.houseCusps(chart.time.jdUt, latitude, longitude, chart.settings.ayanamsa, 'O')!;
  const sandhi = madhya.map((m, i) => {
    const prev = madhya[(i + 11) % 12];
    return norm360(prev + norm360(m - prev) / 2);
  });
  const planets = GRAHAS.map((id) => {
    const p = chart.planets.find((x) => x.id === id)!;
    return { id, bhava: houseFromStarts(p.longitude, sandhi), rasiHouse: p.house };
  });
  return { madhya, sandhi, planets };
}
