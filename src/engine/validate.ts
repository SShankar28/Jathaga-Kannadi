/**
 * validate.ts – birth-form validation rules (pure, testable).
 *
 * Input: the raw form values. Output: a map of field → i18n error key. Empty map = valid.
 * Rules (build spec §4): gender, date, time and place are required; dates must exist and fall in
 * 1800-01-01 … 2100-12-31; hour 1–12, minute 0–59 and AM/PM all set; coordinates in range.
 */
import { IANAZone } from 'luxon';
import { isValidDate } from './time';

export const MIN_YEAR = 1800;
export const MAX_YEAR = 2100;

export interface BirthFormValues {
  gender?: 'male' | 'female';
  day?: number;
  month?: number;
  year?: number;
  hour12?: number; // 1–12
  minute?: number; // 0–59
  ampm?: 'AM' | 'PM';
  /** Either a selected place … */
  placeSelected: boolean;
  /** … or manual coordinates. */
  manual?: { latitude?: number; longitude?: number; timeZone?: string };
  manualOffsetMinutes?: number;
}

export type FormErrors = Partial<
  Record<'gender' | 'date' | 'time' | 'place' | 'latitude' | 'longitude' | 'timeZone' | 'offset', string>
>;

export function validateBirthForm(v: BirthFormValues): FormErrors {
  const e: FormErrors = {};
  if (!v.gender) e.gender = 'form.error.genderRequired';

  if (v.day === undefined || v.month === undefined || v.year === undefined)
    e.date = 'form.error.dateRequired';
  else if (!isValidDate(v.year, v.month, v.day)) e.date = 'form.error.dateInvalid';
  else if (v.year < MIN_YEAR || v.year > MAX_YEAR) e.date = 'form.error.dateRange';

  if (v.hour12 === undefined || v.minute === undefined || !v.ampm) e.time = 'form.error.timeRequired';
  else if (v.hour12 < 1 || v.hour12 > 12 || v.minute < 0 || v.minute > 59) e.time = 'form.error.timeInvalid';

  if (v.manual) {
    const { latitude, longitude, timeZone } = v.manual;
    if (latitude === undefined || !Number.isFinite(latitude) || latitude < -90 || latitude > 90)
      e.latitude = 'form.error.latitude';
    if (longitude === undefined || !Number.isFinite(longitude) || longitude < -180 || longitude > 180)
      e.longitude = 'form.error.longitude';
    if (!timeZone || !IANAZone.isValidZone(timeZone)) e.timeZone = 'form.error.timeZone';
  } else if (!v.placeSelected) {
    e.place = 'form.error.placeRequired';
  }

  if (
    v.manualOffsetMinutes !== undefined &&
    (!Number.isFinite(v.manualOffsetMinutes) || Math.abs(v.manualOffsetMinutes) > 14 * 60)
  )
    e.offset = 'form.error.offset';
  return e;
}

/** 12-hour clock → 24-hour. 12 AM = midnight (0), 12 PM = noon (12). */
export function to24Hour(hour12: number, ampm: 'AM' | 'PM'): number {
  if (ampm === 'AM') return hour12 === 12 ? 0 : hour12;
  return hour12 === 12 ? 12 : hour12 + 12;
}

/** Parse a UTC offset typed as "+05:30", "-4", "+0530" or "5:30" into minutes. Returns null if invalid. */
export function parseOffset(text: string): number | null {
  const m = text
    .trim()
    .replace('−', '-')
    .match(/^([+-])?(\d{1,2})(?::?(\d{2}))?$/);
  if (!m) return null;
  const hours = Number(m[2]);
  const minutes = m[3] ? Number(m[3]) : 0;
  if (hours > 14 || minutes > 59) return null;
  const total = hours * 60 + minutes;
  return m[1] === '-' ? -total : total;
}
