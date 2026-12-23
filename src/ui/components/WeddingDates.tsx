/**
 * WeddingDates.tsx – wedding dates and times for a matched couple (owner's porutham guidebook,
 * Part 8), from rules/porutham/muhurtham.ts. Only the place and range are asked; nothing is stored.
 */
import { useState } from 'react';
import type { Ephemeris } from '../../engine/ephemeris';
import type { Chart, Place, Settings } from '../../engine/types';
import { thithiKey } from '../../i18n/t';
import { weddingDays, type MuhurthamDay, type WeddingPerson } from '../../rules/porutham/muhurtham';
import { formatCivilDate, formatJdTime } from '../format';
import { useI18n } from '../i18nContext';
import { PlaceSearch } from './PlaceSearch';

const RANGES = [90, 180, 365];
const SHOWN = 20;

export function personForWedding(chart: Chart): WeddingPerson {
  const moon = chart.planets.find((p) => p.id === 'Moon')!;
  return {
    star: moon.nakshatra,
    rasi: moon.rasi,
    lagna: chart.input.timeSource === 'unknown' ? null : chart.lagna.rasi,
  };
}

export function WeddingDates({
  bride,
  groom,
  eph,
  settings,
  nowJd,
  notAdvised,
}: {
  bride: Chart;
  groom: Chart;
  eph: Ephemeris;
  settings: Settings;
  nowJd: number;
  notAdvised: boolean;
}) {
  const { t, lang } = useI18n();
  const tomorrow = new Date((nowJd - 2440587.5 + 1) * 86400000).toISOString().slice(0, 10);
  const [place, setPlace] = useState<Place>(bride.input.place);
  const [choosing, setChoosing] = useState(false);
  const [start, setStart] = useState(tomorrow);
  const [days, setDays] = useState(180);
  const [sunday, setSunday] = useState(false);
  const [saturday, setSaturday] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<MuhurthamDay[] | null>(null);

  const run = () => {
    setBusy(true);
    // Let the "calculating" note paint before the (synchronous) day-by-day work.
    setTimeout(() => {
      const [year, month, day] = start.split('-').map(Number);
      setResult(
        weddingDays(
          eph,
          {
            place,
            start: { year, month, day },
            days,
            includeSunday: sunday,
            includeSaturday: saturday,
            people: [personForWedding(bride), personForWedding(groom)],
          },
          settings,
        ),
      );
      setBusy(false);
    }, 30);
  };

  return (
    <details className="card">
      <summary>{t('porutham.wedding.title')}</summary>
      <p className="pred-detail">{t('porutham.wedding.intro')}</p>
      {notAdvised && <p className="warning soft">{t('porutham.wedding.notAdvised')}</p>}
      <div className="field">
        <span>{t('porutham.wedding.place')}</span>
        <PlaceSearch
          value={choosing ? null : place}
          onSelect={(p) => {
            if (p) setPlace(p);
            setChoosing(p === null);
            setResult(null);
          }}
        />
      </div>
      <div className="good-when">
        <label className="field">
          {t('good.from')}
          <input type="date" value={start} onChange={(e) => setStart(e.target.value)} />
        </label>
        <label className="field">
          {t('good.range')}
          <select value={days} onChange={(e) => setDays(Number(e.target.value))}>
            {RANGES.map((n) => (
              <option key={n} value={n}>
                {t('good.days', { n })}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className="check">
        <input type="checkbox" checked={sunday} onChange={(e) => setSunday(e.target.checked)} />{' '}
        {t('porutham.wedding.sunday')}
      </label>
      <label className="check">
        <input type="checkbox" checked={saturday} onChange={(e) => setSaturday(e.target.checked)} />{' '}
        {t('porutham.wedding.saturday')}
      </label>
      <button type="button" className="primary" disabled={busy || !start} onClick={run}>
        {busy ? t('good.busy') : t('porutham.wedding.find')}
      </button>

      {result && (
        <div aria-live="polite">
          <p className="pred-detail">
            {result.length
              ? t('porutham.wedding.count', { n: result.length, shown: Math.min(SHOWN, result.length) })
              : t('porutham.wedding.none')}
          </p>
          <p className="note">{t('porutham.wedding.few')}</p>
          {result.slice(0, SHOWN).map((d) => (
            <div className="wedding-day" key={`${d.date.year}-${d.date.month}-${d.date.day}`}>
              <h4>
                {formatCivilDate(lang, d.date)}, {t(`weekday.${d.weekday}`)}
              </h4>
              <p className="note">
                {t(`nakshatra.${d.star}`)} · {t(d.theipirai ? 'paksham.theipirai' : 'paksham.valarpirai')}{' '}
                {t(thithiKey(d.thithi - 1))}
              </p>
              <ul>
                {d.windows.map((w) => (
                  <li key={w.startJdUt}>
                    {formatJdTime(lang, w.startJdUt, d.time)} – {formatJdTime(lang, w.endJdUt, d.time)} ·{' '}
                    {t('porutham.wedding.lagnam', { rasi: t(`rasiShort.${w.lagna}`) })}
                    {w.best && <span className="tag good">{t('porutham.wedding.best')}</span>}
                    {w.benefic && <span className="tag good">{t('porutham.wedding.benefic')}</span>}
                    {w.favourable && <span className="tag good">{t('porutham.wedding.favourable')}</span>}
                    {w.faults.length > 0 && (
                      <span className="note">
                        {' '}
                        {t('porutham.wedding.notMet', {
                          what: w.faults.map((f) => t(`porutham.wedding.fault.${f}`)).join(', '),
                        })}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
              {d.taraWeak && <p className="note">{t('porutham.wedding.taraWeak')}</p>}
              {d.theipirai && <p className="note">{t('porutham.wedding.theipirai')}</p>}
            </div>
          ))}
          <p className="note">{t('porutham.wedding.confirm')}</p>
        </div>
      )}
    </details>
  );
}
