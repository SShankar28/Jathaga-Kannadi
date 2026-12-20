/**
 * format.ts – turns engine numbers (Julian Days, degrees, offsets) into display text.
 * Dates/times are always shown in the birth place's zone (or the manual offset).
 */
import { formatOffset, localDateTimeOf } from '../engine/time';
import type { LocalDateTime, TimeResolution } from '../engine/types';
import { t, type Lang } from '../i18n/t';

const pad = (n: number) => String(n).padStart(2, '0');

/** "14 March 1990" (month name in the chosen language). */
export function formatCivilDate(lang: Lang, d: { year: number; month: number; day: number }): string {
  return `${d.day} ${t(lang, `civilMonth.${d.month}`)} ${d.year}`;
}

/** "6:35 AM" from a 24-hour clock. */
export function formatClock(hour: number, minute: number, second?: number): string {
  const h12 = hour % 12 === 0 ? 12 : hour % 12;
  const s = second === undefined ? '' : `:${pad(second)}`;
  return `${h12}:${pad(minute)}${s} ${hour < 12 ? 'AM' : 'PM'}`;
}

export function formatLocalInput(lang: Lang, l: LocalDateTime): { date: string; time: string } {
  return { date: formatCivilDate(lang, l), time: formatClock(l.hour, l.minute) };
}

/** Time of a Julian Day at the birth place, e.g. "9:32 PM". Adds the date if it differs from `sameDayAs`. */
export function formatJdTime(
  lang: Lang,
  jd: number | null,
  time: TimeResolution,
  sameDayAs?: number,
): string {
  if (jd === null) return '—';
  const dt = localDateTimeOf(jd, time);
  const clock = formatClock(dt.hour, dt.minute);
  if (sameDayAs === undefined) return clock;
  const ref = localDateTimeOf(sameDayAs, time);
  if (ref.hasSame(dt, 'day')) return clock;
  return `${clock}, ${formatCivilDate(lang, dt)}`;
}

/** Date of a Julian Day at the birth place, e.g. "08-06-1994". */
export function formatJdDate(jd: number, time: TimeResolution): string {
  const dt = localDateTimeOf(jd, time);
  return `${pad(dt.day)}-${pad(dt.month)}-${dt.year}`;
}

/** A UTC offset in both common styles, e.g. "UTC+05:30 (GMT+05:30)". */
export function formatUtcGmt(minutes: number): string {
  const utc = formatOffset(minutes);
  return `${utc} (${utc.replace('UTC', 'GMT')})`;
}

/** Degree within a rasi as 03° 45′ 12″. */
export function formatDegree(deg: number): string {
  const totalSec = Math.floor(deg * 3600 + 1e-7);
  return `${pad(Math.floor(totalSec / 3600))}° ${pad(Math.floor((totalSec % 3600) / 60))}′ ${pad(totalSec % 60)}″`;
}

export function formatCoordinates(lat: number, lon: number): string {
  const ns = lat >= 0 ? 'N' : 'S';
  const ew = lon >= 0 ? 'E' : 'W';
  return `${Math.abs(lat).toFixed(4)}° ${ns}, ${Math.abs(lon).toFixed(4)}° ${ew}`;
}
