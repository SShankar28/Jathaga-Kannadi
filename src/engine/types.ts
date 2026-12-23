/**
 * types.ts – the shared data shapes of the astro core.
 *
 * Purpose: one place that defines what goes INTO a calculation (BirthInput, Settings)
 * and what comes OUT (Chart). Every type here is plain, serialisable data:
 * no classes, no functions, no React, no translated text. The UI turns the ids and
 * indexes below into words using the i18n system.
 *
 * Conventions (see docs/DECISIONS.md):
 *  - Angles are degrees, normalised to [0, 360) with norm360().
 *  - Moments in time are Julian Day numbers in Universal Time ("jdUt").
 *  - Rasi index 0 = Mesham … 11 = Meenam. Nakshatra index 0 = Aswini … 26 = Revathi.
 *  - House numbers are 1–12, counted from the lagna rasi (whole-sign houses).
 */

// ---------------------------------------------------------------------------
// Input
// ---------------------------------------------------------------------------

export type Gender = 'male' | 'female';

/** A wall-clock date and time at the birth place, exactly as the user entered it. */
export interface LocalDateTime {
  year: number;
  month: number; // 1–12
  day: number; // 1–31
  hour: number; // 0–23 (the form converts 12-hour + AM/PM into this)
  minute: number; // 0–59
}

/** A birth place: either chosen from the city list or typed in as coordinates. */
export interface Place {
  name: string; // display only, e.g. "Chennai"
  admin?: string; // state / region, display only
  country?: string; // ISO country code, display only
  latitude: number; // degrees, north positive
  longitude: number; // degrees, east positive
  timeZone: string; // IANA zone id, e.g. "Asia/Kolkata"
}

/** Which of two possible moments to use when a local time happens twice (clocks go back). */
export type OverlapChoice = 'earlier' | 'later';

export interface BirthInput {
  name?: string;
  gender: Gender;
  local: LocalDateTime;
  place: Place;
  /** Only needed when the local time is ambiguous (DST overlap). */
  overlapChoice?: OverlapChoice;
  /** Advanced: a manual UTC offset in minutes (e.g. +330 for IST). Overrides the timezone database. */
  manualOffsetMinutes?: number;
  /** Where the birth time comes from. 'unknown' → only Moon-based results are shown. */
  timeSource?: TimeSource;
}
export type TimeSource = 'certificate' | 'family' | 'unknown';

// ---------------------------------------------------------------------------
// Settings
// ---------------------------------------------------------------------------

/**
 * Ayanamsa is stored as the Swiss Ephemeris sidereal-mode number (SE_SIDM_*),
 * so every mode Swiss Ephemeris offers can be selected. The named presets live in ayanamsa.ts.
 */
export type AyanamsaMode = number;

export type PanchangamMethod = 'thirukanitha' | 'vakya'; // vakya: Phase 4
export type AstroSystem = 'parashari' | 'kp';
export type NodeType = 'mean' | 'true';

/** How "sunrise" is defined. Default: centre of the Sun's disc on the horizon, no refraction ("Hindu rising"). */
export type SunriseMode = 'discCentreNoRefraction' | 'discCentreRefraction' | 'upperLimbRefraction';

/** Which civil day counts as day 1 of a Tamil month. Default: sankramanam before local sunset → same day. */
export type TamilMonthDayOneRule = 'beforeSunset' | 'beforeMidnight';

export interface Settings {
  ayanamsa: AyanamsaMode;
  panchangamMethod: PanchangamMethod;
  system: AstroSystem;
  nodeType: NodeType;
  /** Show Rahu/Ketu as retrograde (tradition). */
  rahuKetuAlwaysRetrograde: boolean;
  /** Give Rahu/Ketu the special 5th/9th aspects (off by default). */
  rahuKetuSpecialAspects: boolean;
  sunriseMode: SunriseMode;
  tamilMonthDayOneRule: TamilMonthDayOneRule;
  /** Length of a dasa year in days (default 365.2425). */
  dasaYearDays: number;
  /** Show Uranus, Neptune, Pluto in tables (hidden by default). */
  showOuterPlanets: boolean;
}

// ---------------------------------------------------------------------------
// Time
// ---------------------------------------------------------------------------

export type TimeStatus = 'ok' | 'ambiguous' | 'gap';

/** The result of turning local time + place into Universal Time. */
export interface TimeResolution {
  status: TimeStatus;
  jdUt: number;
  /** UTC date-time of the moment used, ISO-8601 (for display/debug only). */
  utcIso: string;
  zoneId: string;
  offsetMinutes: number; // offset actually used, e.g. 450 for UTC+07:30
  source: 'timezoneDatabase' | 'manual';
  isDst: boolean;
  /** True when the offset differs from the zone's present-day offsets (e.g. pre-1982 Malaysia). */
  isHistorical: boolean;
  /** For an ambiguous time: both possible offsets, earlier moment first. */
  overlapOffsets?: [number, number];
  /** i18n keys of warnings to show the user (e.g. old Indian local times). */
  warnings: string[];
}

// ---------------------------------------------------------------------------
// Positions
// ---------------------------------------------------------------------------

export type PlanetId =
  | 'Sun'
  | 'Moon'
  | 'Mars'
  | 'Mercury'
  | 'Jupiter'
  | 'Venus'
  | 'Saturn'
  | 'Rahu'
  | 'Ketu'
  | 'Uranus'
  | 'Neptune'
  | 'Pluto';

/** The seven classical planets plus the nodes – the ones used in Tamil astrology. */
export type GrahaId = Exclude<PlanetId, 'Uranus' | 'Neptune' | 'Pluto'>;

export type Dignity =
  | 'exalted' // uchcham
  | 'debilitated' // neecham
  | 'moolatrikona'
  | 'ownSign' // aatchi
  | 'friend'
  | 'neutral'
  | 'enemy'
  | 'none'; // Rahu, Ketu and outer planets (no dignity by default)

/** Where a point falls in the zodiac: shared by planets and the lagna. */
export interface ZodiacPoint {
  longitude: number; // sidereal, [0, 360)
  rasi: number; // 0–11
  degreeInRasi: number; // [0, 30)
  nakshatra: number; // 0–26
  pada: number; // 1–4
  rasiLord: GrahaId;
  nakshatraLord: GrahaId;
  navamsaRasi: number; // 0–11
}

export interface PlanetPosition extends ZodiacPoint {
  id: PlanetId;
  tropicalLongitude: number;
  speed: number; // degrees per day (sidereal)
  house: number; // 1–12 from lagna (whole sign)
  retrograde: boolean;
  combust: boolean;
  dignity: Dignity;
  /** True when the planet is within 1° of its exact exaltation degree. */
  deepExaltation: boolean;
  /** Houses (1–12, from lagna) this planet aspects by Parashari rules. */
  aspectsHouses: number[];
}

export type LagnaPosition = ZodiacPoint;

/** One chart (Rasi or Navamsa): for each rasi 0–11, the planets placed in it. */
export interface ChartSquares {
  lagnaRasi: number;
  occupants: PlanetId[][]; // length 12
}

// ---------------------------------------------------------------------------
// Panchangam
// ---------------------------------------------------------------------------

export interface ElementWithEnd {
  index: number;
  /** Moment this element ends (jdUt), or null if it could not be found. */
  endsJdUt: number | null;
  /** How much of the element had elapsed at birth, 0–1. */
  elapsed: number;
}

export interface Panchangam {
  method: PanchangamMethod;
  /** Civil weekday of the birth date (0 = Sunday). */
  civilWeekday: number;
  /** Hindu weekday (sunrise to sunrise). */
  vaaram: number;
  /** True when the birth was before sunrise, so vaaram is the previous day. */
  beforeSunrise: boolean;
  sunriseJdUt: number | null; // sunrise that began the Hindu day of birth
  sunsetJdUt: number | null;
  nextSunriseJdUt: number | null;
  thithi: ElementWithEnd & { paksham: 'valarpirai' | 'theipirai' }; // index 0–29
  nakshatram: ElementWithEnd & { pada: number; lord: GrahaId }; // index 0–26
  yogam: ElementWithEnd; // index 0–26
  karanam: ElementWithEnd; // index 0–10 (see panchangam.ts for the list)
  tamilMonth: number; // 0 = Chithirai … 11 = Panguni
  tamilDate: number; // 1–32
  tamilYear: number; // 0 = Prabhava … 59 = Akshaya
  ayanam: 'uttarayanam' | 'dakshinayanam';
  ruthu: number; // 0–5
  /** Time from sunrise to birth. */
  nazhigai: { nazhigai: number; vinadi: number } | null;
  rahuKalam: { startJdUt: number; endJdUt: number } | null;
  yamagandam: { startJdUt: number; endJdUt: number } | null;
  kuligai: { startJdUt: number; endJdUt: number } | null;
  /** Sidereal longitude of Mandhi (Kuligan), the lagnam at the start of Sani’s part of day or night. */
  mandhi: number | null;
  /** i18n keys of notes (e.g. polar day: no sunrise). */
  notes: string[];
}

// ---------------------------------------------------------------------------
// Dasa
// ---------------------------------------------------------------------------

export interface DasaPeriod {
  lord: GrahaId;
  startJdUt: number;
  endJdUt: number;
  children?: DasaPeriod[]; // mahadasa → bhukti → antharam
}

export interface VimshottariDasa {
  /** Mahadasa running at birth and the balance of it left, in years. */
  birthLord: GrahaId;
  balanceYears: number;
  yearDays: number;
  mahadasas: DasaPeriod[];
}

// ---------------------------------------------------------------------------
// The Chart – the complete output of computeChart()
// ---------------------------------------------------------------------------

export interface AyanamsaInfo {
  mode: AyanamsaMode;
  name: string; // Swiss Ephemeris name, e.g. "Lahiri"
  value: number; // degrees at birth
}

export interface Sensitivity {
  /** Would ±5 minutes change any of these? Drives the "sensitive to birth time" note. */
  lagnaRasi: boolean;
  moonPada: boolean;
  navamsaLagna: boolean;
  /** Lagna within 4° of a sign edge (owner's methodology document). */
  lagnaNearEdge: boolean;
  /** Moon within 1° of a nakshatra edge. */
  moonNearStarEdge: boolean;
  /** Birth time unknown: does the Moon change nakshatra / rasi between 00:00 and 24:00 that day? */
  moonStarChangesThatDay: boolean;
  moonRasiChangesThatDay: boolean;
}

export interface Chart {
  input: BirthInput;
  settings: Settings;
  time: TimeResolution;
  ephemerisSource: 'swissEphemeris' | 'moshier';
  ayanamsa: AyanamsaInfo;
  lagna: LagnaPosition;
  planets: PlanetPosition[];
  rasiChart: ChartSquares;
  navamsaChart: ChartSquares;
  panchangam: Panchangam;
  vimshottari: VimshottariDasa;
  sensitivity: Sensitivity;
}
