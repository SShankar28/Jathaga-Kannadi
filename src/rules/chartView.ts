/**
 * chartView.ts – small helpers shared by the dosham and yogam rules: a read-only view of a chart
 * (planet lookup, houses, aspects, house lords) and the Finding type used for "Why?" sentences.
 */
import { countFrom, nthRasiFrom } from '../engine/math';
import { rasiLord } from '../engine/nakshatra';
import { aspectOffsets } from '../engine/planets';
import type { Gender, GrahaId, PlanetId, Settings } from '../engine/types';

/** One sentence of explanation: an i18n key with numbers and glossary keys to fill it. */
export interface Finding {
  key: string;
  nums?: Record<string, number>;
  terms?: Record<string, string>;
  /** Plain text inserted as-is (e.g. a list of house numbers). */
  raw?: Record<string, string>;
}

export interface BasePlanet {
  id: PlanetId;
  longitude: number;
  rasi: number;
  nakshatra: number;
  pada: number;
}

/** The parts of a computed Chart that the rules need (a full Chart fits this shape). */
export interface RuleChart<P extends BasePlanet = BasePlanet> {
  input: { gender: Gender; timeSource?: string };
  settings: Pick<Settings, 'rahuKetuSpecialAspects'>;
  lagna: { longitude: number; rasi: number };
  planets: P[];
}

export class ChartView<P extends BasePlanet = BasePlanet> {
  constructor(private readonly c: RuleChart<P>) {}
  get lagnaRasi() {
    return this.c.lagna.rasi;
  }
  get lagnaLongitude() {
    return this.c.lagna.longitude;
  }
  get gender() {
    return this.c.input.gender;
  }
  p(id: PlanetId): P {
    return this.c.planets.find((x) => x.id === id)!;
  }
  /** Does planet `id` aspect rasi `target` (by its own aspect counts)? */
  aspects(id: PlanetId, target: number): boolean {
    return aspectOffsets(id, this.c.settings).includes(countFrom(this.p(id).rasi, target));
  }
  /** Whole-sign house (1–12) of a rasi from the lagna. */
  houseFromLagna(rasi: number) {
    return countFrom(this.lagnaRasi, rasi);
  }
  /** Whole-sign house of planet `id` from the lagna. */
  house(id: PlanetId) {
    return this.houseFromLagna(this.p(id).rasi);
  }
  /** Lord of the n-th house from the lagna. */
  lordOf(house: number): GrahaId {
    return rasiLord(nthRasiFrom(this.lagnaRasi, house));
  }
}

export const rasiTerm = (r: number) => `rasiShort.${r}`;
export const planetTerm = (id: PlanetId) => `planet.${id}`;
export const round1 = (x: number) => Math.round(x * 10) / 10;
