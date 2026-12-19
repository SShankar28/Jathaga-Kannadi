import { describe, expect, it } from 'vitest';
import {
  daysBetween,
  formatOffset,
  isValidDate,
  jdFromUtc,
  resolveBirthTime,
  weekdayOf,
} from '../../src/engine/time';
import type { BirthInput, LocalDateTime, Place } from '../../src/engine/types';
import { to24Hour, validateBirthForm } from '../../src/engine/validate';
import { getEphemeris } from './helpers';

const place = (timeZone: string): Place => ({ name: 'x', latitude: 0, longitude: 0, timeZone });
const input = (tz: string, local: LocalDateTime, extra: Partial<BirthInput> = {}): BirthInput => ({
  gender: 'female',
  local,
  place: place(tz),
  ...extra,
});
const at = (year: number, month: number, day: number, hour: number, minute: number): LocalDateTime => ({
  year,
  month,
  day,
  hour,
  minute,
});

describe('Julian Day', () => {
  it('matches standard reference values', () => {
    expect(jdFromUtc(2000, 1, 1, 12)).toBe(2451545.0); // J2000.0
    expect(jdFromUtc(1858, 11, 17, 0)).toBe(2400000.5); // MJD epoch
    expect(jdFromUtc(1800, 1, 1, 0)).toBe(2378496.5);
  });
  it('agrees with Swiss Ephemeris swe_julday', async () => {
    await getEphemeris(); // ensure the engine loads in Node
    const SwissEph = (await import('swisseph-wasm')).default;
    const swe = new SwissEph();
    await swe.initSwissEph();
    for (const [y, m, d, h] of [
      [1900, 2, 28, 6.5],
      [1982, 1, 1, 0],
      [2100, 12, 31, 23.75],
    ]) {
      expect(jdFromUtc(y, m, d, Math.floor(h), (h % 1) * 60)).toBeCloseTo(swe.julday(y, m, d, h), 9);
    }
    swe.close();
  });
});

describe('calendar helpers', () => {
  it('rejects impossible dates', () => {
    expect(isValidDate(2023, 2, 29)).toBe(false);
    expect(isValidDate(2024, 2, 29)).toBe(true);
    expect(isValidDate(1900, 2, 29)).toBe(false);
    expect(isValidDate(2000, 2, 29)).toBe(true);
    expect(isValidDate(2024, 4, 31)).toBe(false);
  });
  it('weekday and day difference', () => {
    expect(weekdayOf(2000, 1, 1)).toBe(6); // Saturday
    expect(weekdayOf(1990, 3, 14)).toBe(3); // Wednesday
    expect(daysBetween({ year: 2024, month: 2, day: 28 }, { year: 2024, month: 3, day: 1 })).toBe(2);
  });
  it('12-hour clock conversion: 12 AM = midnight, 12 PM = noon', () => {
    expect(to24Hour(12, 'AM')).toBe(0);
    expect(to24Hour(12, 'PM')).toBe(12);
    expect(to24Hour(1, 'PM')).toBe(13);
    expect(to24Hour(11, 'AM')).toBe(11);
  });
  it('formats offsets', () => {
    expect(formatOffset(330)).toBe('UTC+05:30');
    expect(formatOffset(-240)).toBe('UTC−04:00');
    expect(formatOffset(321 + 10 / 60)).toBe('UTC+05:21:10');
  });
});

describe('historical offsets', () => {
  it('Malaysia: UTC+07:30 before 1982-01-01, UTC+08:00 after', () => {
    const before = resolveBirthTime(input('Asia/Kuala_Lumpur', at(1981, 12, 31, 23, 0)));
    expect(before.offsetMinutes).toBe(450);
    expect(before.isHistorical).toBe(true);
    const after = resolveBirthTime(input('Asia/Kuala_Lumpur', at(1982, 1, 1, 1, 0)));
    expect(after.offsetMinutes).toBe(480);
    expect(after.isHistorical).toBe(false);
  });
  it('Malaysia: 1981-12-31 23:45 never existed (clocks jumped from 23:30 to midnight)', () => {
    expect(resolveBirthTime(input('Asia/Kuala_Lumpur', at(1981, 12, 31, 23, 45))).status).toBe('gap');
    expect(resolveBirthTime(input('Asia/Kuala_Lumpur', at(1981, 12, 31, 23, 15))).offsetMinutes).toBe(450);
    expect(resolveBirthTime(input('Asia/Kuala_Lumpur', at(1982, 1, 1, 0, 15))).offsetMinutes).toBe(480);
  });
  it('India war time 1943 was UTC+06:30', () => {
    const r = resolveBirthTime(input('Asia/Kolkata', at(1943, 6, 1, 10, 0)));
    expect(r.offsetMinutes).toBe(390);
    expect(r.warnings).toContain('time.warn.indiaLocalTime');
  });
  it('India today is UTC+05:30', () => {
    const r = resolveBirthTime(input('Asia/Kolkata', at(1990, 3, 14, 6, 35)));
    expect(r.offsetMinutes).toBe(330);
    expect(r.jdUt).toBeCloseTo(jdFromUtc(1990, 3, 14, 1, 5), 9);
    expect(r.warnings).toEqual([]);
  });
});

describe('daylight saving', () => {
  it('London BST is UTC+01:00 and flagged as DST', () => {
    const r = resolveBirthTime(input('Europe/London', at(1995, 7, 1, 12, 0)));
    expect(r.offsetMinutes).toBe(60);
    expect(r.isDst).toBe(true);
  });
  it('New York EDT is UTC−04:00', () => {
    expect(resolveBirthTime(input('America/New_York', at(2010, 8, 1, 9, 0))).offsetMinutes).toBe(-240);
  });
  it('DST gap: London 2024-03-31 01:30 never existed', () => {
    expect(resolveBirthTime(input('Europe/London', at(2024, 3, 31, 1, 30))).status).toBe('gap');
  });
  it('DST overlap: London 2024-10-27 01:30 happened twice; the user chooses', () => {
    const ask = resolveBirthTime(input('Europe/London', at(2024, 10, 27, 1, 30)));
    expect(ask.status).toBe('ambiguous');
    expect(ask.overlapOffsets).toEqual([60, 0]);
    const earlier = resolveBirthTime(
      input('Europe/London', at(2024, 10, 27, 1, 30), { overlapChoice: 'earlier' }),
    );
    const later = resolveBirthTime(
      input('Europe/London', at(2024, 10, 27, 1, 30), { overlapChoice: 'later' }),
    );
    expect(earlier.status).toBe('ok');
    expect(later.jdUt - earlier.jdUt).toBeCloseTo(1 / 24, 9);
  });
  it('Sydney (southern hemisphere) is on DST in January', () => {
    const r = resolveBirthTime(input('Australia/Sydney', at(2000, 1, 15, 12, 0)));
    expect(r.offsetMinutes).toBe(660);
    expect(r.isDst).toBe(true);
  });
  it('a manual offset overrides the database', () => {
    const r = resolveBirthTime(input('Asia/Kolkata', at(1950, 1, 1, 12, 0), { manualOffsetMinutes: 291 }));
    expect(r.source).toBe('manual');
    expect(r.offsetMinutes).toBe(291);
  });
});

describe('form validation', () => {
  const ok = {
    gender: 'male' as const,
    day: 14,
    month: 3,
    year: 1990,
    hour12: 6,
    minute: 35,
    ampm: 'AM' as const,
    placeSelected: true,
  };
  it('accepts a complete form', () => expect(validateBirthForm(ok)).toEqual({}));
  it('requires AM/PM', () =>
    expect(validateBirthForm({ ...ok, ampm: undefined }).time).toBe('form.error.timeRequired'));
  it('rejects 31 February and out-of-range years', () => {
    expect(validateBirthForm({ ...ok, day: 31, month: 2 }).date).toBe('form.error.dateInvalid');
    expect(validateBirthForm({ ...ok, year: 1799 }).date).toBe('form.error.dateRange');
  });
  it('requires a selected place or valid coordinates', () => {
    expect(validateBirthForm({ ...ok, placeSelected: false }).place).toBe('form.error.placeRequired');
    const bad = validateBirthForm({
      ...ok,
      placeSelected: false,
      manual: { latitude: 91, longitude: 80, timeZone: 'Nope/Zone' },
    });
    expect(bad.latitude).toBeDefined();
    expect(bad.timeZone).toBeDefined();
    expect(
      validateBirthForm({
        ...ok,
        placeSelected: false,
        manual: { latitude: 10.5, longitude: 79.1, timeZone: 'Asia/Kolkata' },
      }),
    ).toEqual({});
  });
});
