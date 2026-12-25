/**
 * settings.ts – the calculation settings, fixed as the guide gives them ("Settings used
 * throughout"): Thirukanitham, Lahiri ayanamsa, whole-sign houses, mean Rahu and Ketu always
 * retrograde, Vimshottari with a 365.25-day year. Recorded in docs/DECISIONS.md.
 */
import { AYANAMSA } from './ayanamsa';
import type { Settings } from './types';

export const DEFAULT_SETTINGS: Settings = {
  ayanamsa: AYANAMSA.lahiri,
  panchangamMethod: 'thirukanitha',
  nodeType: 'mean', // pending astrologer confirmation
  rahuKetuAlwaysRetrograde: true, // tradition; pending
  rahuKetuSpecialAspects: false,
  sunriseMode: 'discCentreNoRefraction', // "Hindu rising"; pending
  tamilMonthDayOneRule: 'beforeSunset', // pending
  dasaYearDays: 365.25, // owner's guidebook (Dec 2026), Part 3
};
