/**
 * RasiPalan.tsx – public daily, monthly and yearly rasi palan pages for the 12 Moon signs (build spec
 * §7.7), worked out on the device from the transits (rules/gochara/rasiPalan.ts). Daily adds the
 * chandrashtamam warning and the day's panchangam with Rahu kalam for a city the user picks. Nothing
 * here is personal; the chosen city, date and rasi live only in this page's state.
 */
import { useMemo, useState } from 'react';
import type { Ephemeris } from '../../engine/ephemeris';
import { computePanchangam } from '../../engine/panchangam';
import { DEFAULT_SETTINGS } from '../../engine/settings';
import { jdOfLocalMidnight, localDateTimeOf, resolveBirthTime } from '../../engine/time';
import type { GrahaId, Place, TimeResolution } from '../../engine/types';
import {
  chandrashtamamRasi,
  dailyPalan,
  periodPalan,
  saturnPhaseOf,
  type PalanKind,
  type PalanVerdict,
  type PeriodPalan,
  type PlanetAt,
  type Stay,
  type Window,
} from '../../rules/gochara/rasiPalan';
import { PanchangamRows } from '../components/PanchangamTable';
import { PlaceSearch } from '../components/PlaceSearch';
import { formatCivilDate, formatClock, formatUtcGmt } from '../format';
import { useI18n } from '../i18nContext';

const S = DEFAULT_SETTINGS;
const CHENNAI: Place = {
  name: 'Chennai',
  admin: 'Tamil Nadu',
  country: 'IN',
  latitude: 13.0878,
  longitude: 80.2785,
  timeZone: 'Asia/Kolkata',
};
const RASIS = Array.from({ length: 12 }, (_, i) => i);
const pad = (n: number) => String(n).padStart(2, '0');

/** A TimeResolution for a local wall-clock moment in the city (used for the moment and for display). */
function timeIn(place: Place, year: number, month: number, day: number, hour = 12): TimeResolution {
  return resolveBirthTime({ gender: 'male', local: { year, month, day, hour, minute: 0 }, place });
}

export function RasiPalan({
  eph,
  nowJd,
  onHome,
}: {
  eph: Ephemeris | null;
  nowJd: number;
  onHome: () => void;
}) {
  const { t } = useI18n();
  const [kind, setKind] = useState<PalanKind>('daily');
  const [rasi, setRasi] = useState<number | null>(null);
  const [city, setCity] = useState<Place>(CHENNAI);
  // While choosing a new city, the palan keeps using the last one.
  const [choosingCity, setChoosingCity] = useState(false);
  const base = useMemo(() => timeIn(city, 2000, 1, 1), [city]);
  const today = localDateTimeOf(nowJd, base);
  const [day, setDay] = useState(today.toISODate()!);
  const [month, setMonth] = useState(today.toFormat('yyyy-MM'));
  const [year, setYear] = useState(today.year);

  return (
    <section className="palan">
      <div className="palan-top">
        <h2>{t('palan.title')}</h2>
        <button type="button" className="secondary" onClick={onHome}>
          {t('palan.home')}
        </button>
      </div>
      <p className="note">{t('palan.intro')}</p>

      <div className="tabs" role="tablist" aria-label={t('palan.title')}>
        {(['daily', 'monthly', 'yearly'] as PalanKind[]).map((k) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={kind === k}
            className={kind === k ? 'active' : undefined}
            onClick={() => setKind(k)}
          >
            {t(`palan.kind.${k}`)}
          </button>
        ))}
      </div>

      <div className="palan-controls">
        {kind === 'daily' && (
          <label>
            {t('palan.date')}{' '}
            <input type="date" value={day} onChange={(e) => e.target.value && setDay(e.target.value)} />
          </label>
        )}
        {kind === 'monthly' && (
          <label>
            {t('palan.month')}{' '}
            <input type="month" value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} />
          </label>
        )}
        {kind === 'yearly' && (
          <label>
            {t('palan.year')}{' '}
            <input
              type="number"
              min={1900}
              max={2099}
              value={year}
              onChange={(e) => {
                const y = Number(e.target.value);
                if (y >= 1900 && y <= 2099) setYear(y);
              }}
            />
          </label>
        )}
        <div className="palan-city">
          <span>{t('palan.city')}</span>
          <PlaceSearch
            value={choosingCity ? null : city}
            onSelect={(p) => {
              if (p) setCity(p);
              setChoosingCity(p === null);
            }}
          />
          {choosingCity && (
            <button type="button" className="link" onClick={() => setChoosingCity(false)}>
              {t('palan.keepCity', { city: city.name })}
            </button>
          )}
          <p className="muted">
            {t('palan.cityNote', { city: city.name, zone: formatUtcGmt(today.offset) })}
          </p>
        </div>
      </div>

      {!eph ? (
        <p className="note">{t('loading.engine')}</p>
      ) : kind === 'daily' ? (
        <Daily eph={eph} city={city} day={day} rasi={rasi} setRasi={setRasi} />
      ) : (
        <Period eph={eph} kind={kind} base={base} month={month} year={year} rasi={rasi} setRasi={setRasi} />
      )}

      <p className="note">{t('palan.note')}</p>
      <p className="palan-home">
        <button type="button" className="secondary" onClick={onHome}>
          {t('palan.home')}
        </button>
      </p>
    </section>
  );
}

// ---------------------------------------------------------------------------

function useFormat(time: TimeResolution) {
  const { t, lang } = useI18n();
  const dateTime = (jd: number) => {
    const d = localDateTimeOf(jd, time);
    return `${formatCivilDate(lang, d)}, ${formatClock(d.hour, d.minute)}`;
  };
  const date = (jd: number) => {
    const d = localDateTimeOf(jd, time);
    return `${pad(d.day)}-${pad(d.month)}-${d.year}`;
  };
  const planet = (id: GrahaId) => t(`planet.${id}`);
  const rasiName = (r: number) => t(`rasi.${r}`);
  return { t, lang, dateTime, date, planet, rasiName };
}

function Verdict({ v }: { v: PalanVerdict }) {
  const { t } = useI18n();
  return <span className={`palan-verdict v-${v}`}>{t(`palan.verdict.${v}`)}</span>;
}

function Overview({
  title,
  verdicts,
  marks,
  rasi,
  setRasi,
}: {
  title: string;
  verdicts: PalanVerdict[];
  marks?: (r: number) => string | null;
  rasi: number | null;
  setRasi: (r: number | null) => void;
}) {
  const { t } = useI18n();
  return (
    <section aria-label={title}>
      <h3>{rasi === null ? title : t('palan.allRasis')}</h3>
      <p className="muted">{t('palan.chooseRasi')}</p>
      <div className="palan-grid">
        {RASIS.map((r) => (
          <button
            key={r}
            type="button"
            aria-pressed={rasi === r}
            className={`palan-rasi v-${verdicts[r]}${rasi === r ? ' active' : ''}`}
            onClick={() => setRasi(rasi === r ? null : r)}
          >
            <strong>{t(`rasi.${r}`)}</strong>
            <span>{t(`palan.verdict.${verdicts[r]}`)}</span>
            {marks?.(r) && <span className="palan-mark">{marks(r)}</span>}
          </button>
        ))}
      </div>
    </section>
  );
}

function PlanetItem({ p, effect, line }: { p: PlanetAt; effect: string; line: string }) {
  const { t } = useI18n();
  return (
    <li className={`go-${p.status}`}>
      <strong>{line}</strong>
      <div>{effect}</div>
      {p.vedha && (
        <div className="muted">
          {t(p.status === 'goodObstructed' ? 'palan.vedha.obstructed' : 'palan.vedha.relieved', {
            planet: t(`planet.${p.vedha.by}`),
            house: p.vedha.house,
          })}
        </div>
      )}
    </li>
  );
}

// ---------------------------------------------------------------------------

function Daily({
  eph,
  city,
  day,
  rasi,
  setRasi,
}: {
  eph: Ephemeris;
  city: Place;
  day: string;
  rasi: number | null;
  setRasi: (r: number | null) => void;
}) {
  const [y, m, d] = day.split('-').map(Number);
  const data = useMemo(() => {
    const noon = timeIn(city, y, m, d);
    const first = computePanchangam(eph, noon, city, S);
    // The day's palan and panchangam are read at sunrise (a minute after, to be inside the day).
    const at = (first.sunriseJdUt ?? noon.jdUt) + 1 / 1440;
    const time: TimeResolution = { ...noon, jdUt: at };
    const panch = first.sunriseJdUt === null ? first : computePanchangam(eph, time, city, S);
    const palans = RASIS.map((r) => dailyPalan(eph, r, at, S));
    return { time: first.sunriseJdUt === null ? noon : time, panch, palans };
  }, [eph, city, y, m, d]);
  const f = useFormat(data.time);
  const { t } = f;
  const moonRasi = data.palans[0].planets.find((p) => p.id === 'Moon')!.rasi;
  const hit = chandrashtamamRasi(moonRasi);
  const dateText = formatCivilDate(f.lang, { year: y, month: m, day: d });
  const sel = rasi === null ? null : data.palans[rasi];

  return (
    <>
      <p className="palan-chandra">{t('palan.chandrashtamam.today', { rasi: f.rasiName(hit) })}</p>
      {sel && (
        <article className="palan-detail">
          <h3>{t('palan.heading.daily', { rasi: f.rasiName(sel.rasi), date: dateText })}</h3>
          <p>
            <Verdict v={sel.verdict} /> {t(`palan.summary.daily.${sel.verdict}`)}
          </p>
          {sel.chandrashtamam && (
            <p className="error" role="note">
              {t('palan.chandrashtamam.warn', {
                rasi: f.rasiName(sel.rasi),
                start: f.dateTime(sel.chandrashtamam.startJdUt),
                end: f.dateTime(sel.chandrashtamam.endJdUt),
              })}
            </p>
          )}
          {(() => {
            const moon = sel.planets.find((p) => p.id === 'Moon')!;
            return (
              <p>
                {t('palan.moonToday', {
                  rasi: f.rasiName(moon.rasi),
                  house: moon.house,
                  effect: t(`gochara.res.Moon.${moon.house}`),
                })}
              </p>
            );
          })()}
          <h4>{t('palan.planets.title')}</h4>
          <ul className="palan-planets">
            {sel.planets
              .filter((p) => p.id !== 'Moon')
              .map((p) => (
                <PlanetItem
                  key={p.id}
                  p={p}
                  effect={t(`gochara.res.${p.id}.${p.house}`)}
                  line={t('palan.planetLine', {
                    planet:
                      f.planet(p.id) +
                      (p.retrograde && p.id !== 'Rahu' && p.id !== 'Ketu' ? ` ${t('gochara.retro')}` : ''),
                    rasi: f.rasiName(p.rasi),
                    house: p.house,
                    status: t(`gochara.status.${p.status}`),
                  })}
                />
              ))}
          </ul>
          <SaturnLine rasi={sel.rasi} saturnHouse={sel.planets.find((p) => p.id === 'Saturn')!.house} />
        </article>
      )}
      <Overview
        title={t('palan.overview.daily', { date: dateText })}
        verdicts={data.palans.map((p) => p.verdict)}
        marks={(r) => (r === hit ? t('palan.chandrashtamam.mark') : null)}
        rasi={rasi}
        setRasi={setRasi}
      />
      <section>
        <h3>{t('palan.panchangam.title', { date: dateText, city: city.name })}</h3>
        <PanchangamRows p={data.panch} time={data.time} civil={{ year: y, month: m, day: d }} day />
      </section>
    </>
  );
}

function SaturnLine({ rasi, saturnHouse }: { rasi: number; saturnHouse: number }) {
  const { t } = useI18n();
  const ph = saturnPhaseOf(saturnHouse);
  const name = ph
    ? t(`gochara.kind.${ph.kind}`) + (ph.phase ? ` – ${t(`gochara.phase.${ph.phase}`)}` : '')
    : t('palan.saturnNone');
  return <p className="palan-saturn">{t('palan.saturnLine', { rasi: t(`rasi.${rasi}`), name })}</p>;
}

// ---------------------------------------------------------------------------

function monthWindow(base: TimeResolution, y: number, m: number): Window {
  const next = m === 12 ? { year: y + 1, month: 1 } : { year: y, month: m + 1 };
  return {
    startJdUt: jdOfLocalMidnight({ year: y, month: m, day: 1 }, base),
    endJdUt: jdOfLocalMidnight({ ...next, day: 1 }, base),
  };
}

function Period({
  eph,
  kind,
  base,
  month,
  year,
  rasi,
  setRasi,
}: {
  eph: Ephemeris;
  kind: 'monthly' | 'yearly';
  base: TimeResolution;
  month: string;
  year: number;
  rasi: number | null;
  setRasi: (r: number | null) => void;
}) {
  const f = useFormat(base);
  const { t } = f;
  const [my, mm] = month.split('-').map(Number);
  const w = useMemo(
    () =>
      kind === 'monthly'
        ? monthWindow(base, my, mm)
        : {
            startJdUt: jdOfLocalMidnight({ year, month: 1, day: 1 }, base),
            endJdUt: jdOfLocalMidnight({ year: year + 1, month: 1, day: 1 }, base),
          },
    [kind, base, my, mm, year],
  );
  const palans = useMemo(() => RASIS.map((r) => periodPalan(eph, kind, r, w, S)), [eph, kind, w]);
  const months = useMemo(
    () =>
      kind === 'yearly' && rasi !== null
        ? Array.from({ length: 12 }, (_, i) =>
            periodPalan(eph, 'monthly', rasi, monthWindow(base, year, i + 1), S),
          )
        : [],
    [eph, kind, rasi, base, year],
  );
  const label = kind === 'monthly' ? `${t(`civilMonth.${mm}`)} ${my}` : String(year);
  const sel = rasi === null ? null : palans[rasi];

  return (
    <>
      {sel && <PeriodDetail p={sel} label={label} months={months} f={f} />}
      <Overview
        title={t(kind === 'monthly' ? 'palan.overview.monthly' : 'palan.overview.yearly', {
          month: label,
          year: label,
        })}
        verdicts={palans.map((p) => p.verdict)}
        rasi={rasi}
        setRasi={setRasi}
      />
    </>
  );
}

function PeriodDetail({
  p,
  label,
  months,
  f,
}: {
  p: PeriodPalan;
  label: string;
  months: PeriodPalan[];
  f: ReturnType<typeof useFormat>;
}) {
  const { t } = f;
  const order: GrahaId[] = ['Jupiter', 'Saturn', 'Rahu', 'Ketu', 'Sun', 'Mars', 'Mercury', 'Venus'];
  const stays = [...p.stays].sort(
    (a, b) => order.indexOf(a.id) - order.indexOf(b.id) || a.startJdUt - b.startJdUt,
  );
  const span = (s: Stay) =>
    s.fromBefore && s.toAfter
      ? t(`palan.span.all.${p.kind}`)
      : s.fromBefore
        ? t('palan.span.until', { date: f.date(s.endJdUt) })
        : s.toAfter
          ? t('palan.span.from', { date: f.date(s.startJdUt) })
          : t('palan.range', { start: f.date(s.startJdUt), end: f.date(s.endJdUt) });
  const saturnHouses = [...new Set(p.stays.filter((s) => s.id === 'Saturn').map((s) => s.house))];
  return (
    <article className="palan-detail">
      <h3>
        {t(p.kind === 'monthly' ? 'palan.heading.monthly' : 'palan.heading.yearly', {
          rasi: f.rasiName(p.rasi),
          month: label,
          year: label,
        })}
      </h3>
      <p>
        <Verdict v={p.verdict} /> {t(`palan.summary.${p.kind}.${p.verdict}`)}
      </p>
      {saturnHouses.map((h) => (
        <SaturnLine key={h} rasi={p.rasi} saturnHouse={h} />
      ))}
      {p.chandrashtamam.length > 0 && (
        <>
          <h4>{t('palan.chandrashtamam.month')}</h4>
          <ul className="palan-chandra-list">
            {p.chandrashtamam.map((c) => (
              <li key={c.startJdUt}>
                {t('palan.range', { start: f.dateTime(c.startJdUt), end: f.dateTime(c.endJdUt) })}
              </li>
            ))}
          </ul>
        </>
      )}
      <h4>{t('palan.planets.title')}</h4>
      <ul className="palan-planets">
        {stays.map((s: Stay) => (
          <PlanetItem
            key={`${s.id}${s.startJdUt}`}
            p={s}
            effect={t(`gochara.res.${s.id}.${s.house}`)}
            line={t('palan.stayLine', {
              planet: f.planet(s.id),
              rasi: f.rasiName(s.rasi),
              house: s.house,
              span: span(s),
              status: t(`gochara.status.${s.status}`),
            })}
          />
        ))}
      </ul>
      {months.length > 0 && (
        <>
          <h4>{t('palan.months.title')}</h4>
          <ul className="palan-months">
            {months.map((m, i) => (
              <li key={i}>
                {t(`civilMonth.${i + 1}`)}: <Verdict v={m.verdict} />
              </li>
            ))}
          </ul>
        </>
      )}
    </article>
  );
}
