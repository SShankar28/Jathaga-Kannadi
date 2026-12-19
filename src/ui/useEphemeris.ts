/**
 * useEphemeris.ts – loads the Swiss Ephemeris WebAssembly engine once and shares it.
 */
import { useEffect, useState } from 'react';
import { createEphemeris, type Ephemeris } from '../engine/ephemeris';

let shared: Promise<Ephemeris> | null = null;

export function useEphemeris(): { eph: Ephemeris | null; failed: boolean } {
  const [state, setState] = useState<{ eph: Ephemeris | null; failed: boolean }>({
    eph: null,
    failed: false,
  });
  useEffect(() => {
    let alive = true;
    shared ??= createEphemeris();
    shared.then(
      (eph) => alive && setState({ eph, failed: false }),
      () => {
        shared = null;
        if (alive) setState({ eph: null, failed: true });
      },
    );
    return () => {
      alive = false;
    };
  }, []);
  return state;
}
