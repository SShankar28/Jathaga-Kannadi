/**
 * ayanamsa.ts – the ayanamsa choices offered in the app.
 *
 * Purpose: name the main presets (Lahiri default, True Chitrapaksha, KP, Raman, Yukteshwar) and list
 * every other Swiss Ephemeris sidereal mode for the "More" option. Values are the Swiss Ephemeris
 * SE_SIDM_* numbers. The ayanamsa VALUE at birth is computed by ephemeris.ts.
 * Source: Swiss Ephemeris documentation, section "Sidereal mode".
 */
import type { AyanamsaMode } from './types';

export const AYANAMSA = {
  lahiri: 1, // SE_SIDM_LAHIRI – Chitrapaksha, Indian Ephemeris standard (default)
  trueChitrapaksha: 27, // SE_SIDM_TRUE_CITRA – Chitra (Spica) kept at exactly 180°
  krishnamurti: 5, // SE_SIDM_KRISHNAMURTI – KP "new"; auto-selected for the KP system
  raman: 3, // SE_SIDM_RAMAN
  yukteshwar: 7, // SE_SIDM_YUKTESHWAR
} as const satisfies Record<string, AyanamsaMode>;

export type AyanamsaPreset = keyof typeof AYANAMSA;

export const MAIN_AYANAMSAS: AyanamsaMode[] = Object.values(AYANAMSA);

/** Every other Swiss Ephemeris mode (0–46), shown under "More". Names come from Swiss Ephemeris itself. */
export const OTHER_AYANAMSAS: AyanamsaMode[] = Array.from({ length: 47 }, (_, i) => i).filter(
  (m) => !MAIN_AYANAMSAS.includes(m),
);

/** i18n key for a preset, or null for "More" modes (those show the Swiss Ephemeris name). */
export function ayanamsaLabelKey(mode: AyanamsaMode): string | null {
  const entry = Object.entries(AYANAMSA).find(([, v]) => v === mode);
  return entry ? `ayanamsa.${entry[0]}` : null;
}
