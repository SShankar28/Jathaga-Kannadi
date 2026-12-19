/**
 * marriage.ts – KP marriage promise and timing (build spec §5.8), from marriage.json (pending review).
 *
 * Promise: the houses signified by the sub-lord of the 7th cusp (its A–D levels, or only the levels
 *   listed in marriage.json "significatorLevels").
 *   2/7/11 only → promised; 2/7/11 and 1/6/10 → promised with obstacles;
 *   1/6/10 only → obstacles; neither → not shown by this rule.
 * Timing: Vimshottari (from the KP Moon) antharams inside the age range whose dasa, bhukti and
 * antharam lords all signify 2/7/11, merged into one window per dasa–bhukti.
 * Wording stays neutral and never assumes marital status.
 */
import type { KpChart } from '../../engine/kp/kpChart';
import type { KpSignificators, PlanetSignificators } from '../../engine/kp/significators';
import type { DasaPeriod, GrahaId } from '../../engine/types';
import rules from './marriage.json';

export type PromiseVerdict = 'promised' | 'promisedWithObstacles' | 'obstacles' | 'neither';

export interface MarriageWindow {
  dasa: GrahaId;
  bhukti: GrahaId;
  antharams: GrahaId[];
  startJdUt: number;
  endJdUt: number;
  startAge: number;
  endAge: number;
}

export interface KpMarriage {
  subLord: GrahaId;
  subLordStar: GrahaId;
  signified: number[];
  promiseHouses: number[];
  obstacleHouses: number[];
  verdict: PromiseVerdict;
  /** Planets signifying 2, 7 or 11. */
  significators: GrahaId[];
  windows: MarriageWindow[];
}

type Level = 'a' | 'b' | 'c' | 'd';
const LEVELS = rules.significatorLevels as Level[];
/** Houses a planet signifies, using only the configured levels, strongest first. */
const housesOf = (p: PlanetSignificators) => [...new Set(LEVELS.flatMap((l) => p[l]))];

export function kpMarriage(
  kp: KpChart,
  sig: KpSignificators,
  birthJdUt: number,
  yearDays: number,
): KpMarriage {
  const subLord = kp.cusps[6].subLord;
  const sub = sig.planets.find((p) => p.id === subLord)!;
  const signified = housesOf(sub);
  const promiseHouses = signified.filter((h) => rules.promiseHouses.includes(h));
  const obstacleHouses = signified.filter((h) => rules.obstacleHouses.includes(h));
  const verdict: PromiseVerdict = promiseHouses.length
    ? obstacleHouses.length
      ? 'promisedWithObstacles'
      : 'promised'
    : obstacleHouses.length
      ? 'obstacles'
      : 'neither';

  const significators = sig.planets
    .filter((p) => housesOf(p).some((h) => rules.promiseHouses.includes(h)))
    .map((p) => p.id);
  const good = new Set(significators);
  const age = (jd: number) => (jd - birthJdUt) / yearDays;
  const [minAge, maxAge] = rules.ageRange;

  const windows: MarriageWindow[] = [];
  for (const m of kp.dasa.mahadasas) {
    if (!good.has(m.lord)) continue;
    for (const b of m.children ?? []) {
      if (!good.has(b.lord) || age(b.endJdUt) <= minAge || age(b.startJdUt) >= maxAge) continue;
      // Unbroken runs of matching antharams inside the age range become one window each.
      let run: DasaPeriod[] = [];
      const flush = () => {
        if (!run.length) return;
        const start = Math.max(run[0].startJdUt, birthJdUt + minAge * yearDays);
        const end = Math.min(run[run.length - 1].endJdUt, birthJdUt + maxAge * yearDays);
        windows.push({
          dasa: m.lord,
          bhukti: b.lord,
          antharams: run.map((x) => x.lord),
          startJdUt: start,
          endJdUt: end,
          startAge: age(start),
          endAge: age(end),
        });
        run = [];
      };
      for (const a of b.children ?? []) {
        const inRange = age(a.endJdUt) > minAge && age(a.startJdUt) < maxAge;
        if (inRange && (!rules.requireAllThree || good.has(a.lord))) run.push(a);
        else flush();
      }
      flush();
    }
  }
  return {
    subLord,
    subLordStar: sub.starLord,
    signified,
    promiseHouses,
    obstacleHouses,
    verdict,
    significators,
    windows,
  };
}
