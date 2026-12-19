/**
 * significators.ts – KP four-level significators (build spec §5.8).
 *
 * House view, for house H (owner = sign lord of cusp H; occupants = planets in Placidus house H):
 *   level 1  planets in the star of an occupant      (strongest)
 *   level 2  the occupants
 *   level 3  planets in the star of the owner
 *   level 4  the owner                                (weakest)
 * Planet view, for planet P with star lord S:
 *   A  houses S occupies   B  the house P occupies   C  houses S owns   D  houses P owns
 * A planet "owns" house H when cusp H falls in its sign. Rahu and Ketu are counted only by these
 * four levels; their extra KP role as agents of sign lords and conjoined planets is not added yet
 * (docs/DECISIONS.md K4).
 */
import type { GrahaId } from '../types';
import type { KpChart } from './kpChart';

export interface HouseSignificators {
  house: number;
  owner: GrahaId;
  occupants: GrahaId[];
  /** Index 0–3 = levels 1–4. */
  levels: [GrahaId[], GrahaId[], GrahaId[], GrahaId[]];
}

export interface PlanetSignificators {
  id: GrahaId;
  starLord: GrahaId;
  /** A, B, C, D as house-number lists. */
  a: number[];
  b: number[];
  c: number[];
  d: number[];
  /** Every house signified, strongest level first, without repeats. */
  all: number[];
}

export interface KpSignificators {
  houses: HouseSignificators[];
  planets: PlanetSignificators[];
}

export function computeSignificators(kp: KpChart): KpSignificators {
  const owners = kp.cusps.map((c) => c.signLord);
  const houseOf = new Map(kp.planets.map((p) => [p.id, p.house]));
  const starOf = new Map(kp.planets.map((p) => [p.id, p.starLord]));
  const ids = kp.planets.map((p) => p.id);
  const owned = (id: GrahaId) => owners.flatMap((o, i) => (o === id ? [i + 1] : []));
  const inStarOf = (lords: GrahaId[]) => ids.filter((id) => lords.includes(starOf.get(id)!));

  const houses = owners.map((owner, i): HouseSignificators => {
    const house = i + 1;
    const occupants = ids.filter((id) => houseOf.get(id) === house);
    return {
      house,
      owner,
      occupants,
      levels: [inStarOf(occupants), occupants, inStarOf([owner]), [owner]],
    };
  });

  const planets = kp.planets.map((p): PlanetSignificators => {
    const a = [houseOf.get(p.starLord)!];
    const b = [p.house];
    const c = owned(p.starLord);
    const d = owned(p.id);
    return { id: p.id, starLord: p.starLord, a, b, c, d, all: [...new Set([...a, ...b, ...c, ...d])] };
  });

  return { houses, planets };
}
