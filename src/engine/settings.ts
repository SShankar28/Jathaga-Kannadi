/**
 * settings.ts – default calculation settings.
 *
 * Every default here is an owner/astrologer decision recorded in docs/DECISIONS.md and
 * docs/REVIEW_CHECKLIST.md. Changing a setting in the UI recalculates the chart.
 */
import { AYANAMSA } from './ayanamsa';
import type { Settings } from './types';

export const DEFAULT_SETTINGS: Settings = {
  ayanamsa: AYANAMSA.lahiri,
  panchangamMethod: 'thirukanitha',
  system: 'parashari',
  nodeType: 'mean', // pending astrologer confirmation
  rahuKetuAlwaysRetrograde: true, // tradition; pending
  rahuKetuSpecialAspects: false,
  sunriseMode: 'discCentreNoRefraction', // "Hindu rising"; pending
  tamilMonthDayOneRule: 'beforeSunset', // pending
  dasaYearDays: 365.2425, // owner's methodology document (Dec 2026)
  showOuterPlanets: false,
};

/** Switching to KP also switches the ayanamsa to Krishnamurti (the user can change it back). */
export function withSystem(settings: Settings, system: Settings['system']): Settings {
  if (system === settings.system) return settings;
  return {
    ...settings,
    system,
    ayanamsa: system === 'kp' ? AYANAMSA.krishnamurti : AYANAMSA.lahiri,
  };
}
