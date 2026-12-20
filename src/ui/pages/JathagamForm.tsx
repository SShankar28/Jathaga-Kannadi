/**
 * JathagamForm.tsx – the birth details form (build spec §4).
 *
 * Flow: fill the form → Continue (enabled only when every required part is set) → validation →
 * time check (DST gap → warning; DST overlap → ask which one) → confirmation summary with the UTC
 * offset that will be used → Calculate.
 */
import { useMemo, useState } from 'react';
import { IANAZone } from 'luxon';
import { formatOffset, resolveBirthTime } from '../../engine/time';
import type { BirthInput, Gender, OverlapChoice, Place, Settings, TimeSource } from '../../engine/types';
import {
  MAX_YEAR,
  MIN_YEAR,
  parseOffset,
  to24Hour,
  validateBirthForm,
  type FormErrors,
} from '../../engine/validate';
import { PlaceSearch } from '../components/PlaceSearch';
import { SettingsPanel } from '../components/SettingsPanel';
import { formatLocalInput, formatUtcGmt } from '../format';
import { useI18n } from '../i18nContext';
import { placeLabel } from '../places';

interface Props {
  initial: BirthInput | null;
  settings: Settings;
  onSettingsChange: (s: Settings) => void;
  ayanamsaNames: Record<number, string>;
  onConfirm: (input: BirthInput) => void;
  /** Heading key; defaults to 'form.title'. */
  titleKey?: string;
  /** Porutham: gender is known (bride/groom), so the gender question is hidden. */
  fixedGender?: Gender;
  /** Label key for the final button on the confirmation screen; defaults to 'confirm.calculate'. */
  confirmLabelKey?: string;
}

interface FormState {
  name: string;
  gender: Gender | '';
  day: string;
  month: string;
  year: string;
  hour12: string;
  minute: string;
  ampm: 'AM' | 'PM' | '';
  place: Place | null;
  useManual: boolean;
  manualName: string;
  latitude: string;
  longitude: string;
  timeZone: string;
  offsetText: string;
  timeSource: TimeSource | '';
}

function fromInput(i: BirthInput | null): FormState {
  if (!i) {
    return {
      name: '',
      gender: '',
      day: '',
      month: '',
      year: '',
      hour12: '',
      minute: '',
      ampm: '',
      place: null,
      useManual: false,
      manualName: '',
      latitude: '',
      longitude: '',
      timeZone: '',
      offsetText: '',
      timeSource: '',
    };
  }
  const h = i.local.hour;
  const manual = !i.place.country; // places from the city list always carry a country code
  return {
    name: i.name ?? '',
    gender: i.gender,
    day: String(i.local.day),
    month: String(i.local.month),
    year: String(i.local.year),
    hour12: String(h % 12 === 0 ? 12 : h % 12),
    minute: String(i.local.minute),
    ampm: h < 12 ? 'AM' : 'PM',
    place: manual ? null : i.place,
    useManual: manual,
    manualName: manual ? i.place.name : '',
    latitude: manual ? String(i.place.latitude) : '',
    longitude: manual ? String(i.place.longitude) : '',
    timeZone: manual ? i.place.timeZone : '',
    offsetText:
      i.manualOffsetMinutes === undefined ? '' : formatOffset(i.manualOffsetMinutes).replace('UTC', ''),
    timeSource: i.timeSource ?? '',
  };
}

const num = (s: string) => (s.trim() === '' ? undefined : Number(s));
const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
const pad2 = (n: number) => String(n).padStart(2, '0');

/** Every time zone with its UTC offset on the given date (or today), sorted by offset then name. */
function zonesWithOffsets(atMs: number): { zone: string; offset: number }[] {
  return allTimeZones()
    .map((zone) => ({ zone, offset: IANAZone.create(zone).offset(atMs) }))
    .filter((z) => Number.isFinite(z.offset))
    .sort((a, b) => a.offset - b.offset || a.zone.localeCompare(b.zone));
}

function allTimeZones(): string[] {
  try {
    return Intl.supportedValuesOf('timeZone');
  } catch {
    return [
      'Asia/Kolkata',
      'Asia/Colombo',
      'Asia/Kuala_Lumpur',
      'Asia/Singapore',
      'Asia/Dubai',
      'Europe/London',
      'America/New_York',
      'Australia/Sydney',
      'UTC',
    ];
  }
}

export function JathagamForm({
  initial,
  settings,
  onSettingsChange,
  ayanamsaNames,
  onConfirm,
  titleKey = 'form.title',
  fixedGender,
  confirmLabelKey = 'confirm.calculate',
}: Props) {
  const { t, lang } = useI18n();
  const [f, setF] = useState<FormState>(() => ({
    ...fromInput(initial),
    ...(fixedGender ? { gender: fixedGender } : {}),
  }));
  const [errors, setErrors] = useState<FormErrors>({});
  const [timeError, setTimeError] = useState<string | null>(null);
  const [overlap, setOverlap] = useState<{ input: BirthInput; offsets: [number, number] } | null>(null);
  const [confirming, setConfirming] = useState<BirthInput | null>(null);
  // Offsets as they were on the birth date (zones change their offsets over the years), else today
  // (read once when the form opens).
  const [openedMs] = useState(() => Date.now());
  const zoneDate =
    f.year !== '' && f.month !== '' && f.day !== ''
      ? Date.UTC(Number(f.year), Number(f.month) - 1, Number(f.day), 12)
      : openedMs;
  const zones = useMemo(() => zonesWithOffsets(zoneDate), [zoneDate]);
  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => setF((s) => ({ ...s, [k]: v }));

  // With an unknown birth time the clock fields may stay empty: noon is used, and only Moon-based
  // results are shown.
  const noTime = f.timeSource === 'unknown' && f.hour12 === '' && f.minute === '' && f.ampm === '';
  const requiredFilled =
    f.gender !== '' &&
    f.day !== '' &&
    f.month !== '' &&
    f.year !== '' &&
    (noTime || (f.hour12 !== '' && f.minute !== '' && f.ampm !== '')) &&
    (f.useManual ? f.latitude !== '' && f.longitude !== '' && f.timeZone !== '' : f.place !== null);

  function buildInput(): BirthInput | null {
    const offset = f.offsetText.trim() ? parseOffset(f.offsetText) : undefined;
    const e = validateBirthForm({
      gender: f.gender || undefined,
      day: num(f.day),
      month: num(f.month),
      year: num(f.year),
      hour12: noTime ? 12 : num(f.hour12),
      minute: noTime ? 0 : num(f.minute),
      ampm: noTime ? 'PM' : f.ampm || undefined,
      placeSelected: f.place !== null,
      manual: f.useManual
        ? { latitude: num(f.latitude), longitude: num(f.longitude), timeZone: f.timeZone }
        : undefined,
      manualOffsetMinutes: offset === null ? NaN : offset,
    });
    setErrors(e);
    if (Object.keys(e).length > 0) return null;
    const place: Place = f.useManual
      ? {
          name: f.manualName.trim() || `${Number(f.latitude).toFixed(4)}, ${Number(f.longitude).toFixed(4)}`,
          latitude: Number(f.latitude),
          longitude: Number(f.longitude),
          timeZone: f.timeZone,
        }
      : f.place!;
    return {
      name: f.name.trim() || undefined,
      gender: f.gender as Gender,
      local: {
        year: Number(f.year),
        month: Number(f.month),
        day: Number(f.day),
        hour: noTime ? 12 : to24Hour(Number(f.hour12), f.ampm as 'AM' | 'PM'),
        minute: noTime ? 0 : Number(f.minute),
      },
      place,
      manualOffsetMinutes: offset ?? undefined,
      timeSource: f.timeSource || undefined,
    };
  }

  function onContinue() {
    setTimeError(null);
    const input = buildInput();
    if (!input) return;
    const r = resolveBirthTime(input);
    if (r.status === 'gap') {
      setTimeError('time.error.gap');
      return;
    }
    if (r.status === 'ambiguous' && r.overlapOffsets) {
      setOverlap({ input, offsets: r.overlapOffsets });
      return;
    }
    setConfirming(input);
  }

  function chooseOverlap(choice: OverlapChoice) {
    if (!overlap) return;
    setConfirming({ ...overlap.input, overlapChoice: choice });
    setOverlap(null);
  }

  if (confirming) {
    const r = resolveBirthTime(confirming);
    const { date, time } = formatLocalInput(lang, confirming.local);
    return (
      <section className="card confirm" aria-labelledby="confirm-h">
        <h2 id="confirm-h">{t('confirm.title')}</h2>
        {confirming.name && <p className="confirm-name">{confirming.name}</p>}
        <p className="confirm-summary">
          {t('confirm.summary', {
            date,
            time,
            place: placeLabel(confirming.place),
            offset: formatOffset(r.offsetMinutes),
          })}
        </p>
        <p>
          {t('form.gender')}: {t(`form.${confirming.gender}`)}
        </p>
        {r.warnings.map((w) => (
          <p key={w} className="warning">
            {t(w)}
          </p>
        ))}
        <div className="actions">
          <button type="button" className="secondary" onClick={() => setConfirming(null)}>
            {t('confirm.edit')}
          </button>
          <button type="button" className="primary" onClick={() => onConfirm(confirming)}>
            {t(confirmLabelKey)}
          </button>
        </div>
      </section>
    );
  }

  const err = (k: keyof FormErrors) =>
    errors[k] ? (
      <p className="error" role="alert">
        {t(errors[k]!)}
      </p>
    ) : null;

  return (
    <form
      className="card birth-form"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        onContinue();
      }}
    >
      <h2>{t(titleKey)}</h2>

      <label className="field">
        {t('form.name')}
        <input type="text" value={f.name} onChange={(e) => set('name', e.target.value)} autoComplete="off" />
      </label>

      <fieldset className="field" hidden={Boolean(fixedGender)}>
        <legend>{t('form.gender')} *</legend>
        <div className="radio-row">
          {(['male', 'female'] as const).map((g) => (
            <label key={g} className="radio">
              <input type="radio" name="gender" checked={f.gender === g} onChange={() => set('gender', g)} />
              {t(`form.${g}`)}
            </label>
          ))}
        </div>
        {err('gender')}
      </fieldset>

      <fieldset className="field">
        <legend>{t('form.dob')} *</legend>
        <div className="select-row">
          <select aria-label={t('form.day')} value={f.day} onChange={(e) => set('day', e.target.value)}>
            <option value="">{t('form.day')}</option>
            {range(1, 31).map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
          <select aria-label={t('form.month')} value={f.month} onChange={(e) => set('month', e.target.value)}>
            <option value="">{t('form.month')}</option>
            {range(1, 12).map((m) => (
              <option key={m} value={m}>
                {t(`civilMonth.${m}`)}
              </option>
            ))}
          </select>
          <select aria-label={t('form.year')} value={f.year} onChange={(e) => set('year', e.target.value)}>
            <option value="">{t('form.year')}</option>
            {range(MIN_YEAR, MAX_YEAR)
              .reverse()
              .map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
          </select>
        </div>
        {err('date')}
      </fieldset>

      <fieldset className="field">
        <legend>{t('form.tob')} *</legend>
        <div className="select-row">
          <select
            aria-label={t('form.hour')}
            value={f.hour12}
            onChange={(e) => set('hour12', e.target.value)}
          >
            <option value="">{t('form.hour')}</option>
            {range(1, 12).map((h) => (
              <option key={h} value={h}>
                {h}
              </option>
            ))}
          </select>
          <select
            aria-label={t('form.minute')}
            value={f.minute}
            onChange={(e) => set('minute', e.target.value)}
          >
            <option value="">{t('form.minute')}</option>
            {range(0, 59).map((m) => (
              <option key={m} value={m}>
                {pad2(m)}
              </option>
            ))}
          </select>
          <select
            aria-label={t('form.ampm')}
            value={f.ampm}
            onChange={(e) => set('ampm', e.target.value as FormState['ampm'])}
          >
            <option value="">{t('form.ampm')}</option>
            <option value="AM">{t('form.am')}</option>
            <option value="PM">{t('form.pm')}</option>
          </select>
        </div>
        <p className="help">{t('form.timeHelp')}</p>
        {err('time')}
      </fieldset>

      <fieldset className="field">
        <legend>{t('form.timeSource')}</legend>
        <div className="radio-row">
          {(['certificate', 'family', 'unknown'] as const).map((s) => (
            <label key={s} className="radio">
              <input
                type="radio"
                name="timeSource"
                checked={f.timeSource === s}
                onChange={() => set('timeSource', s)}
              />
              {t(`form.timeSource.${s}`)}
            </label>
          ))}
        </div>
        {f.timeSource === 'unknown' && <p className="help">{t('form.timeSource.unknownHelp')}</p>}
      </fieldset>

      <fieldset className="field">
        <legend>{t('form.place')} *</legend>
        {!f.useManual ? (
          <>
            <PlaceSearch value={f.place} onSelect={(p) => set('place', p)} error={errors.place} />
            {err('place')}
            <button type="button" className="link" onClick={() => set('useManual', true)}>
              {t('form.cantFind')}
            </button>
          </>
        ) : (
          <>
            <label className="field">
              {t('form.manualPlaceName')}
              <input type="text" value={f.manualName} onChange={(e) => set('manualName', e.target.value)} />
            </label>
            <div className="coord-row">
              <label className="field">
                {t('form.latitude')}
                <input
                  type="number"
                  step="0.0001"
                  min={-90}
                  max={90}
                  inputMode="decimal"
                  value={f.latitude}
                  onChange={(e) => set('latitude', e.target.value)}
                />
                {err('latitude')}
              </label>
              <label className="field">
                {t('form.longitude')}
                <input
                  type="number"
                  step="0.0001"
                  min={-180}
                  max={180}
                  inputMode="decimal"
                  value={f.longitude}
                  onChange={(e) => set('longitude', e.target.value)}
                />
                {err('longitude')}
              </label>
            </div>
            <label className="field">
              {t('form.timeZone')}
              <select value={f.timeZone} onChange={(e) => set('timeZone', e.target.value)}>
                <option value="">{t('form.select')}</option>
                {zones.map((z) => (
                  <option key={z.zone} value={z.zone}>
                    {formatUtcGmt(z.offset)} · {z.zone.replace(/_/g, ' ')}
                  </option>
                ))}
              </select>
              {err('timeZone')}
            </label>
            <button type="button" className="link" onClick={() => set('useManual', false)}>
              {t('form.useList')}
            </button>
          </>
        )}
      </fieldset>

      <details className="advanced">
        <summary>{t('form.advanced')}</summary>
        <SettingsPanel settings={settings} onChange={onSettingsChange} ayanamsaNames={ayanamsaNames} />
        <label className="field">
          {t('form.manualOffset')}
          <input
            type="text"
            inputMode="text"
            placeholder="+05:30"
            value={f.offsetText}
            onChange={(e) => set('offsetText', e.target.value)}
          />
          <span className="help">{t('form.manualOffsetHelp')}</span>
          {err('offset')}
        </label>
      </details>

      {timeError && (
        <p className="warning" role="alert">
          {t(timeError)}
        </p>
      )}

      {overlap && (
        <div className="dialog" role="dialog" aria-modal="true" aria-labelledby="overlap-h">
          <h3 id="overlap-h">{t('overlap.title')}</h3>
          <p>{t('overlap.body', { time: formatLocalInput(lang, overlap.input.local).time })}</p>
          <div className="actions">
            <button type="button" className="primary" onClick={() => chooseOverlap('earlier')}>
              {t('overlap.earlier', { offset: formatOffset(overlap.offsets[0]) })}
            </button>
            <button type="button" className="primary" onClick={() => chooseOverlap('later')}>
              {t('overlap.later', { offset: formatOffset(overlap.offsets[1]) })}
            </button>
          </div>
        </div>
      )}

      <div className="actions">
        <button type="submit" className="primary" disabled={!requiredFilled}>
          {t('form.continue')}
        </button>
      </div>
    </form>
  );
}
