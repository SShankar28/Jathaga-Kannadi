/**
 * planets.ts – planet positions and everything derived from them.
 *
 * Inputs: an Ephemeris, the birth Julian Day (UT), settings and the lagna rasi.
 * Output: PlanetPosition[] – rasi, nakshatra, pada, lords, house, retrograde, combustion,
 * dignity and Parashari aspects for Sun … Saturn, Rahu, Ketu (+ Uranus, Neptune, Pluto).
 * Sources: BPHS ch. 3 (dignity, friendship), ch. 26 (aspects); Surya Siddhanta (combustion).
 * All tables come from src/data/planets.json (reviewStatus: pending).
 */
import planetData from '../data/planets.json';
import { navamsaRasi } from './divisional';
import type { Ephemeris, EphemerisBody } from './ephemeris';
import { angularDistance, countFrom, norm360, rasiOf } from './math';
import { nakshatraLord, nakshatraOf, rasiLord } from './nakshatra';
import type { Dignity, GrahaId, PlanetId, PlanetPosition, Settings, ZodiacPoint } from './types';

export const GRAHAS: GrahaId[] = [
  'Sun',
  'Moon',
  'Mars',
  'Mercury',
  'Jupiter',
  'Venus',
  'Saturn',
  'Rahu',
  'Ketu',
];
export const OUTER_PLANETS: PlanetId[] = ['Uranus', 'Neptune', 'Pluto'];
export const ALL_PLANETS: PlanetId[] = [...GRAHAS, ...OUTER_PLANETS];

type SevenPlanet = Exclude<GrahaId, 'Rahu' | 'Ketu'>;
const SEVEN: SevenPlanet[] = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn'];

interface DignityTable {
  exaltation: { rasi: number; degree: number; range: number[] };
  moolatrikona: { rasi: number; range: number[] };
  own: number[];
}
const DIGNITY = planetData.dignity as Record<SevenPlanet, DignityTable>;
const FRIENDSHIP = planetData.naturalFriendship as Record<
  SevenPlanet,
  { friends: string[]; neutral: string[]; enemies: string[] }
>;
const COMBUSTION = planetData.combustionLimits as Record<string, { direct: number; retrograde: number }>;

function isSeven(id: PlanetId): id is SevenPlanet {
  return (SEVEN as PlanetId[]).includes(id);
}

/** Rasi, nakshatra, pada, lords and navamsa for any sidereal longitude. */
export function zodiacPoint(longitude: number): ZodiacPoint {
  const lon = norm360(longitude);
  const rasi = rasiOf(lon);
  const nak = nakshatraOf(lon);
  return {
    longitude: lon,
    rasi,
    degreeInRasi: lon - rasi * 30,
    nakshatra: nak.index,
    pada: nak.pada,
    rasiLord: rasiLord(rasi),
    nakshatraLord: nakshatraLord(nak.index),
    navamsaRasi: navamsaRasi(lon),
  };
}

const inRange = (deg: number, range: number[]) => deg >= range[0] && deg < range[1];

/**
 * Dignity of a planet at a sidereal longitude. Order of checks:
 * exalted → debilitated → moolatrikona → own sign → natural relation to the rasi lord.
 */
export function dignityOf(id: PlanetId, longitude: number): { dignity: Dignity; deepExaltation: boolean } {
  if (!isSeven(id)) return { dignity: 'none', deepExaltation: false };
  const table = DIGNITY[id];
  const lon = norm360(longitude);
  const rasi = rasiOf(lon);
  const deg = lon - rasi * 30;
  const exaltRasi = table.exaltation.rasi;
  const debilRasi = (exaltRasi + 6) % 12;

  if (rasi === exaltRasi && inRange(deg, table.exaltation.range)) {
    return { dignity: 'exalted', deepExaltation: Math.abs(deg - table.exaltation.degree) <= 1 };
  }
  if (rasi === debilRasi) return { dignity: 'debilitated', deepExaltation: false };
  if (rasi === table.moolatrikona.rasi && inRange(deg, table.moolatrikona.range)) {
    return { dignity: 'moolatrikona', deepExaltation: false };
  }
  if (table.own.includes(rasi)) return { dignity: 'ownSign', deepExaltation: false };

  const lord = rasiLord(rasi);
  const rel = FRIENDSHIP[id];
  if (rel.friends.includes(lord)) return { dignity: 'friend', deepExaltation: false };
  if (rel.enemies.includes(lord)) return { dignity: 'enemy', deepExaltation: false };
  return { dignity: 'neutral', deepExaltation: false };
}

/** Is the planet within its combustion limit of the Sun? (Sun, Rahu, Ketu, outer planets: never.) */
export function isCombust(
  id: PlanetId,
  longitude: number,
  sunLongitude: number,
  retrograde: boolean,
): boolean {
  const limits = COMBUSTION[id];
  if (!limits) return false;
  const limit = retrograde ? limits.retrograde : limits.direct;
  return angularDistance(longitude, sunLongitude) <= limit;
}

/** Houses (counted from the planet itself, planet = 1) that a planet aspects. */
export function aspectOffsets(id: PlanetId, settings: Pick<Settings, 'rahuKetuSpecialAspects'>): number[] {
  const a = planetData.aspects;
  if (id === 'Mars') return a.Mars;
  if (id === 'Jupiter') return a.Jupiter;
  if (id === 'Saturn') return a.Saturn;
  if (id === 'Rahu' || id === 'Ketu') return settings.rahuKetuSpecialAspects ? a.rahuKetuSpecial : a.default;
  if (OUTER_PLANETS.includes(id)) return [];
  return a.default;
}

/** House number (1–12, whole sign) of a rasi, counted from the lagna rasi. */
export function houseOf(rasi: number, lagnaRasi: number): number {
  return countFrom(lagnaRasi, rasi);
}

/** Compute all planet positions for a moment. */
export function computePlanets(
  eph: Ephemeris,
  jdUt: number,
  settings: Settings,
  lagnaRasi: number,
): { planets: PlanetPosition[]; source: 'swissEphemeris' | 'moshier' } {
  let source: 'swissEphemeris' | 'moshier' = 'swissEphemeris';
  const raw = new Map<PlanetId, { sid: number; trop: number; speed: number }>();

  const bodies: EphemerisBody[] = [
    'Sun',
    'Moon',
    'Mars',
    'Mercury',
    'Jupiter',
    'Venus',
    'Saturn',
    'Rahu',
    ...(OUTER_PLANETS as EphemerisBody[]),
  ];
  for (const body of bodies) {
    const p = eph.body(jdUt, body, settings.ayanamsa, settings.nodeType);
    if (p.source === 'moshier') source = 'moshier';
    raw.set(body, { sid: p.siderealLongitude, trop: p.tropicalLongitude, speed: p.speed });
  }
  const rahu = raw.get('Rahu')!;
  raw.set('Ketu', { sid: norm360(rahu.sid + 180), trop: norm360(rahu.trop + 180), speed: rahu.speed });

  const sunLon = raw.get('Sun')!.sid;
  const planets = ALL_PLANETS.map((id): PlanetPosition => {
    const r = raw.get(id)!;
    const point = zodiacPoint(r.sid);
    const isNode = id === 'Rahu' || id === 'Ketu';
    const retrograde =
      id === 'Sun' || id === 'Moon'
        ? false
        : isNode
          ? settings.rahuKetuAlwaysRetrograde || r.speed < 0
          : r.speed < 0;
    const house = houseOf(point.rasi, lagnaRasi);
    const { dignity, deepExaltation } = dignityOf(id, r.sid);
    return {
      ...point,
      id,
      tropicalLongitude: r.trop,
      speed: r.speed,
      house,
      retrograde,
      combust: isCombust(id, r.sid, sunLon, retrograde),
      dignity,
      deepExaltation,
      aspectsHouses: aspectOffsets(id, settings).map((n) => ((house - 1 + n - 1) % 12) + 1),
    };
  });
  return { planets, source };
}
