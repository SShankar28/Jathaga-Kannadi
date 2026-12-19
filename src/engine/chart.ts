/**
 * chart.ts – computeChart(): the single entry point of the astro core.
 *
 * Inputs: BirthInput, Settings, an initialised Ephemeris.
 * Output: a plain, serialisable Chart object (types.ts). No React, no i18n, no current date.
 * Throws TimeNotResolvedError if the birth time is in a DST gap or is ambiguous without a choice –
 * the UI must resolve those with the user first (see resolveBirthTime in time.ts).
 */
import { computeVimshottari } from './dasa/vimshottari';
import type { Ephemeris } from './ephemeris';
import { computeLagna, navamsaChartSquares, rasiChartSquares } from './lagna';
import { nakshatraOf } from './nakshatra';
import { computePanchangam } from './panchangam';
import { computePlanets } from './planets';
import { resolveBirthTime } from './time';
import type { BirthInput, Chart, Sensitivity, Settings } from './types';

export class TimeNotResolvedError extends Error {
  readonly status: 'gap' | 'ambiguous';
  constructor(status: 'gap' | 'ambiguous') {
    super(status === 'gap' ? 'time.error.gap' : 'time.error.ambiguous');
    this.status = status;
  }
}

const FIVE_MINUTES = 5 / 1440;

export function computeChart(input: BirthInput, settings: Settings, eph: Ephemeris): Chart {
  const time = resolveBirthTime(input);
  if (time.status !== 'ok') throw new TimeNotResolvedError(time.status);
  const jd = time.jdUt;
  const { latitude, longitude } = input.place;

  const lagna = computeLagna(eph, jd, latitude, longitude, settings.ayanamsa);
  const { planets, source } = computePlanets(eph, jd, settings, lagna.rasi);
  const moon = planets.find((p) => p.id === 'Moon')!;

  return {
    input,
    settings,
    time,
    ephemerisSource: source,
    ayanamsa: {
      mode: settings.ayanamsa,
      name: eph.ayanamsaName(settings.ayanamsa),
      value: eph.ayanamsaValue(jd, settings.ayanamsa),
    },
    lagna,
    planets,
    rasiChart: rasiChartSquares(lagna, planets),
    navamsaChart: navamsaChartSquares(lagna, planets),
    panchangam: computePanchangam(eph, time, input.place, settings),
    vimshottari: computeVimshottari(moon.longitude, jd, settings.dasaYearDays),
    sensitivity: birthTimeSensitivity(
      eph,
      jd,
      input,
      settings,
      lagna.rasi,
      lagna.navamsaRasi,
      moon.longitude,
    ),
  };
}

/** Would shifting the birth time by ±5 minutes change the lagna rasi, Moon's pada or navamsa lagna? */
function birthTimeSensitivity(
  eph: Ephemeris,
  jd: number,
  input: BirthInput,
  settings: Settings,
  lagnaRasi: number,
  navamsaLagna: number,
  moonLon: number,
): Sensitivity {
  const result: Sensitivity = { lagnaRasi: false, moonPada: false, navamsaLagna: false };
  const moonPada = padaKey(moonLon);
  for (const shifted of [jd - FIVE_MINUTES, jd + FIVE_MINUTES]) {
    const l = computeLagna(eph, shifted, input.place.latitude, input.place.longitude, settings.ayanamsa);
    if (l.rasi !== lagnaRasi) result.lagnaRasi = true;
    if (l.navamsaRasi !== navamsaLagna) result.navamsaLagna = true;
    const m = eph.body(shifted, 'Moon', settings.ayanamsa, settings.nodeType).siderealLongitude;
    if (padaKey(m) !== moonPada) result.moonPada = true;
  }
  return result;
}

function padaKey(lon: number): number {
  const n = nakshatraOf(lon);
  return n.index * 4 + n.pada;
}
