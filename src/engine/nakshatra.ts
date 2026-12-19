/**
 * nakshatra.ts – nakshatra, pada and their lords.
 *
 * Inputs: sidereal longitude (degrees). Outputs: indexes and lords.
 * Each nakshatra is 13°20′ (360/27); each pada is 3°20′.
 * Source: BPHS ch. 3 & 46; lords follow the Vimshottari order from Ketu at Aswini.
 */
import nakshatraData from '../data/nakshatras.json';
import rasiData from '../data/rasis.json';
import { norm360 } from './math';
import type { GrahaId } from './types';

export const NAKSHATRA_SPAN = 360 / 27; // 13.333…°
export const PADA_SPAN = NAKSHATRA_SPAN / 4; // 3.333…°

export const VIMSHOTTARI_ORDER = nakshatraData.vimshottariOrder as GrahaId[];
export const VIMSHOTTARI_YEARS = nakshatraData.vimshottariYears as Record<GrahaId, number>;

export interface NakshatraPosition {
  index: number; // 0–26
  pada: number; // 1–4
  /** Fraction of the nakshatra already traversed, 0–1. */
  fraction: number;
}

export function nakshatraOf(longitude: number): NakshatraPosition {
  // Multiply by 27/360 instead of dividing by 13.333…: exact boundaries such as 180° (Chithirai pada 3)
  // then land on the right side despite floating-point rounding.
  const x = (norm360(longitude) * 27) / 360; // 0 ≤ x < 27
  const index = Math.min(26, Math.floor(x));
  const fraction = x - index;
  const pada = Math.min(4, Math.floor(fraction * 4) + 1);
  return { index, pada, fraction };
}

/** Vimshottari lord of nakshatra 0–26. */
export function nakshatraLord(index: number): GrahaId {
  return VIMSHOTTARI_ORDER[index % 9];
}

/** Lord of rasi 0–11. */
export function rasiLord(rasi: number): GrahaId {
  return rasiData.rasis[rasi].lord as GrahaId;
}

export type Modality = 'movable' | 'fixed' | 'dual';

export function rasiModality(rasi: number): Modality {
  return rasiData.rasis[rasi].modality as Modality;
}
