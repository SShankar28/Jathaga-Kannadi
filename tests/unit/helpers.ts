/** Shared test helpers: one Swiss Ephemeris instance for all engine tests. */
import { createEphemeris, type Ephemeris } from '../../src/engine/ephemeris';

let cached: Promise<Ephemeris> | null = null;
export function getEphemeris(): Promise<Ephemeris> {
  cached ??= createEphemeris();
  return cached;
}
