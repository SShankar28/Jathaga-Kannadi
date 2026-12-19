/**
 * time.ts – local birth time + place → Universal Time → Julian Day.
 *
 * Purpose: find the UTC offset that was in force at the birth place AT THAT HISTORICAL MOMENT
 * (using the IANA timezone database through Luxon), detect daylight-saving gaps and overlaps,
 * honour a manual offset, and return everything the report shows under "Settings used".
 *
 * Inputs: BirthInput. Output: TimeResolution (see types.ts).
 * Notes:
 *  - Julian Day here is UT. Swiss Ephemeris applies ΔT (TT − UT) itself.
 *  - JavaScript dates use the proleptic Gregorian calendar, which is what we want for 1800–2100.
 *  - Known gap in the IANA database: whole of India is one zone (Asia/Kolkata), so Bombay Time
 *    (used until about 1955) and Calcutta Time (until about 1948) are not modelled. We show a
 *    warning for Indian births before 1956 so the user can use the manual offset. See DECISIONS.md.
 */
import { DateTime, FixedOffsetZone, IANAZone } from 'luxon';
import type { BirthInput, LocalDateTime, TimeResolution } from './types';

const MS_PER_DAY = 86_400_000;
/** Julian Day of the Unix epoch, 1970-01-01T00:00Z. */
const JD_UNIX_EPOCH = 2440587.5;

/** Epoch milliseconds (UTC) → Julian Day (UT). */
export function jdFromEpochMs(ms: number): number {
  return ms / MS_PER_DAY + JD_UNIX_EPOCH;
}

/** Julian Day (UT) → epoch milliseconds (UTC). */
export function epochMsFromJd(jd: number): number {
  return Math.round((jd - JD_UNIX_EPOCH) * MS_PER_DAY);
}

/** Calendar date/time in UTC → Julian Day (UT). */
export function jdFromUtc(
  year: number,
  month: number,
  day: number,
  hour = 0,
  minute = 0,
  second = 0,
): number {
  return jdFromEpochMs(utcMs(year, month, day, hour, minute, second));
}

/** Date.UTC that also works for years 0–99 (Date.UTC maps those to 1900–1999). */
function utcMs(year: number, month: number, day: number, hour = 0, minute = 0, second = 0): number {
  const d = new Date(0);
  d.setUTCFullYear(year, month - 1, day);
  d.setUTCHours(hour, minute, second, 0);
  return d.getTime();
}

/** True if the date exists in the Gregorian calendar (rejects 31 February etc.). */
export function isValidDate(year: number, month: number, day: number): boolean {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return false;
  if (month < 1 || month > 12 || day < 1) return false;
  const d = new Date(utcMs(year, month, day));
  return d.getUTCFullYear() === year && d.getUTCMonth() === month - 1 && d.getUTCDate() === day;
}

/** Weekday of a civil date, 0 = Sunday … 6 = Saturday. */
export function weekdayOf(year: number, month: number, day: number): number {
  return new Date(utcMs(year, month, day)).getUTCDay();
}

/** Whole days from date a to date b (b − a). */
export function daysBetween(
  a: { year: number; month: number; day: number },
  b: { year: number; month: number; day: number },
): number {
  return Math.round((utcMs(b.year, b.month, b.day) - utcMs(a.year, a.month, a.day)) / MS_PER_DAY);
}

/** Add whole days to a civil date. */
export function addDays(
  date: { year: number; month: number; day: number },
  days: number,
): { year: number; month: number; day: number } {
  const d = new Date(utcMs(date.year, date.month, date.day) + days * MS_PER_DAY);
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate() };
}

/** Reference instants for "present-day" offsets (fixed, so the engine stays free of the current date). */
const PRESENT_WINTER_MS = Date.UTC(2025, 0, 15);
const PRESENT_SUMMER_MS = Date.UTC(2025, 6, 15);

/**
 * All UTC offsets (minutes) that make this wall-clock time valid in the zone.
 * 0 results = DST gap (time never existed); 2 results = DST overlap (time happened twice).
 * Returned with the EARLIER moment first (the larger offset gives the earlier UTC instant).
 */
export function validOffsets(zone: IANAZone, local: LocalDateTime): number[] {
  const wallAsUtc = utcMs(local.year, local.month, local.day, local.hour, local.minute);
  const candidates = new Set<number>();
  for (let h = -48; h <= 48; h += 1) candidates.add(zone.offset(wallAsUtc + h * 3_600_000));
  const valid = [...candidates].filter((o) => zone.offset(wallAsUtc - o * 60_000) === o);
  return valid.sort((a, b) => b - a);
}

/** Error thrown for an unknown IANA zone id. `message` is an i18n key. */
export class InvalidZoneError extends Error {
  constructor() {
    super('error.invalidTimeZone');
  }
}

/** Resolve the birth moment. Pure: depends only on the input and the timezone database. */
export function resolveBirthTime(input: BirthInput): TimeResolution {
  const { local, place } = input;
  const wallAsUtc = utcMs(local.year, local.month, local.day, local.hour, local.minute);
  const warnings: string[] = [];

  if (input.manualOffsetMinutes !== undefined) {
    const offset = input.manualOffsetMinutes;
    const ms = wallAsUtc - offset * 60_000;
    return {
      status: 'ok',
      jdUt: jdFromEpochMs(ms),
      utcIso: new Date(ms).toISOString(),
      zoneId: place.timeZone,
      offsetMinutes: offset,
      source: 'manual',
      isDst: false,
      isHistorical: false,
      warnings,
    };
  }

  const zone = IANAZone.create(place.timeZone);
  if (!zone.isValid) throw new InvalidZoneError();

  const offsets = validOffsets(zone, local);
  let status: TimeResolution['status'] = 'ok';
  let offset: number;
  let overlapOffsets: [number, number] | undefined;

  if (offsets.length === 0) {
    // DST gap: this wall time never existed. Use the offset in force just before the jump, but flag it.
    status = 'gap';
    offset = zone.offset(wallAsUtc - 24 * 3_600_000);
  } else if (offsets.length >= 2) {
    status = 'ambiguous';
    overlapOffsets = [offsets[0], offsets[offsets.length - 1]];
    offset = input.overlapChoice === 'later' ? overlapOffsets[1] : overlapOffsets[0];
    if (input.overlapChoice) status = 'ok';
  } else {
    offset = offsets[0];
  }

  const ms = wallAsUtc - offset * 60_000;
  const dt = DateTime.fromMillis(ms, { zone });
  const presentOffsets = [zone.offset(PRESENT_WINTER_MS), zone.offset(PRESENT_SUMMER_MS)];

  if (place.timeZone === 'Asia/Kolkata' && local.year < 1956) warnings.push('time.warn.indiaLocalTime');
  if (local.year < 1970) warnings.push('time.warn.oldTimezoneData');

  return {
    status,
    jdUt: jdFromEpochMs(ms),
    utcIso: new Date(ms).toISOString(),
    zoneId: place.timeZone,
    offsetMinutes: offset,
    source: 'timezoneDatabase',
    isDst: dt.isInDST,
    isHistorical: !presentOffsets.includes(offset),
    overlapOffsets,
    warnings,
  };
}

/** The Luxon zone to display times in for this resolution (fixed offset when the user typed one). */
export function displayZone(time: TimeResolution): IANAZone | FixedOffsetZone {
  return time.source === 'manual'
    ? FixedOffsetZone.instance(time.offsetMinutes)
    : IANAZone.create(time.zoneId);
}

/** Local civil date and time (at the birth place) of a Julian Day. */
export function localDateTimeOf(jdUt: number, time: TimeResolution): DateTime {
  return DateTime.fromMillis(epochMsFromJd(jdUt), { zone: displayZone(time) });
}

/** Julian Day (UT) of local midnight that starts a civil date at the birth place. */
export function jdOfLocalMidnight(
  date: { year: number; month: number; day: number },
  time: TimeResolution,
): number {
  const dt = DateTime.fromObject(
    { year: date.year, month: date.month, day: date.day, hour: 0, minute: 0 },
    { zone: displayZone(time) },
  );
  return jdFromEpochMs(dt.toMillis());
}

/** Format a UTC offset in minutes as "UTC+05:30". */
export function formatOffset(minutes: number): string {
  const sign = minutes < 0 ? '−' : '+';
  // Old local mean times have offsets with seconds (e.g. Madras Time +05:21:10).
  const totalSec = Math.round(Math.abs(minutes) * 60);
  const hh = String(Math.floor(totalSec / 3600)).padStart(2, '0');
  const mm = String(Math.floor((totalSec % 3600) / 60)).padStart(2, '0');
  const ss = totalSec % 60;
  return `UTC${sign}${hh}:${mm}${ss ? ':' + String(ss).padStart(2, '0') : ''}`;
}
