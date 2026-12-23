/**
 * lordship.ts – which planets help or trouble a lagnam because of the houses they rule, the
 * yogakarakan, and the badhaka lord. Table: lordship.json (reviewStatus: pending).
 */
import { nthRasiFrom } from '../../engine/math';
import { rasiLord } from '../../engine/nakshatra';
import type { GrahaId } from '../../engine/types';
import table from './lordship.json';

export interface Lordship {
  lagnaRasi: number;
  benefic: { planet: GrahaId; houses: number[] }[];
  difficult: { planet: GrahaId; houses: number[] }[];
  yogakaraka: GrahaId | null;
  badhaka: { planet: GrahaId; house: number };
}

/** Houses (1–12 from the lagnam) ruled by a planet. */
export function housesRuled(lagnaRasi: number, planet: GrahaId): number[] {
  return Array.from({ length: 12 }, (_, i) => i + 1).filter(
    (h) => rasiLord(nthRasiFrom(lagnaRasi, h)) === planet,
  );
}

const MODALITY = ['movable', 'fixed', 'dual'] as const;

export function lordshipOf(lagnaRasi: number): Lordship {
  const row = (
    table.lagnas as Record<string, { benefic: string[]; difficult: string[]; yogakaraka: string | null }>
  )[String(lagnaRasi)];
  const withHouses = (list: string[]) =>
    (list as GrahaId[]).map((planet) => ({ planet, houses: housesRuled(lagnaRasi, planet) }));
  const house = table.badhakaHouseByModality[MODALITY[lagnaRasi % 3]];
  return {
    lagnaRasi,
    benefic: withHouses(row.benefic),
    difficult: withHouses(row.difficult),
    yogakaraka: row.yogakaraka as GrahaId | null,
    badhaka: { planet: rasiLord(nthRasiFrom(lagnaRasi, house)), house },
  };
}
