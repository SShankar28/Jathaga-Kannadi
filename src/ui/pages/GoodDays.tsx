/**
 * GoodDays.tsx – the good-day (muhurtham) page from the owner's methodology document. The user
 * gives each person's birth star and Moon rasi (nothing else), the place, a date range and the
 * planned time; the page lists the days that pass every check (rules/muhurtham/goodDays.ts), with
 * the day's star, Moon sign, thithi, each person's tara and the Rahu kalam. Public page: the
 * #good-days link carries no personal data, and nothing typed here is stored or sent.
 */
import { useState } from 'react';
import type { Ephemeris } from '../../engine/ephemeris';
import { DEFAULT_SETTINGS } from '../../engine/settings';
import type { Place } from '../../engine/types';
import { thithiKey } from '../../i18n/t';
import { goodDays, nokkuOf, soolamOf, type DayCheck, type Person } from '../../rules/muhurtham/goodDays';
import { PlaceSearch } from '../components/PlaceSearch';
import { formatCivilDate, formatJdTime } from '../format';
import { useI18n } from '../i18nContext';

const CHENNAI: Place = { name: 'Chennai', latitude: 13.0878, longitude: 80.2785, timeZone: 'Asia/Kolkata' };
const STARS = Array.from({ length: 27 }, (_, i) => i);
const RANGES = [30, 60, 90, 180, 365];
const EVENTS = ['proposal', 'launch', 'enrolment', 'travel', 'vehicle', 'building', 'digging', 'other'];
const TARA_NAMES = [
  '',
  'janma',
  'sampat',
  'vipat',
  'kshema',
  'pratyak',
  'sadhana',
  'naidhana',
  'mitra',
  'paramaMitra',
];

/** The rasis a star's four padas fall in (one or two). */
export function rasisOfStar(star: number): number[] {
  const first = Math.floor((star * 4) / 9);
  const last = Math.floor((star * 4 + 3) / 9);
  return first === last ? [first] : [first, last];
}

interface Row {
  star: number | '';
  rasi: number | '';
}

export function GoodDays({
  eph,
  nowJd,
  onHome,
}: {
  eph: Ephemeris | null;
  nowJd: number;
  onHome: () => void;
}) {
  const { t, lang } = useI18n();
  const today = new Date((nowJd - 2440587.5) * 86400000).toISOString().slice(0, 10);
  const [people, setPeople] = useState<Row[]>([{ star: '', rasi: '' }]);
  const [place, setPlace] = useState<Place>(CHENNAI);
  const [choosingPlace, setChoosingPlace] = useState(false);
  const [start, setStart] = useState(today);
  const [days, setDays] = useState(60);
  const [clock, setClock] = useState('10:00');
  const [event, setEvent] = useState('proposal');
  const [weekdays, setWeekdays] = useState(true);
  const [yama, setYama] = useState(true);
  const [result, setResult] = useState<{ all: DayCheck[]; good: DayCheck[]; people: Person[] } | null>(null);
  const [busy, setBusy] = useState(false);

  const ready = people.every((p) => p.star !== '' && p.rasi !== '') && /^\d\d:\d\d$/.test(clock) && !!start;

  const setRow = (i: number, row: Row) => setPeople((ps) => ps.map((p, j) => (j === i ? row : p)));

  const run = () => {
    if (!eph || !ready) return;
    setBusy(true);
    // Let the "calculating" note paint before the (synchronous) day-by-day work.
    setTimeout(() => {
      const [year, month, day] = start.split('-').map(Number);
      const [hour, minute] = clock.split(':').map(Number);
      const ps = people.map((p) => ({ star: p.star as number, rasi: p.rasi as number }));
      setResult({
        ...goodDays(
          eph,
          {
            place,
            start: { year, month, day },
            days,
            hour,
            minute,
            people: ps,
            preferredWeekdaysOnly: weekdays,
            avoidYamagandam: yama,
            event,
          },
          DEFAULT_SETTINGS,
        ),
        people: ps,
      });
      setBusy(false);
    }, 30);
  };

  return (
    <section className="palan good-days">
      <div className="palan-top">
        <h2>{t('good.title')}</h2>
        <button type="button" className="secondary" onClick={onHome}>
          {t('palan.home')}
        </button>
      </div>
      <p>{t('good.intro')}</p>

      <div className="card">
        <label className="field">
          {t('good.event')}
          <select
            value={event}
            onChange={(e) => {
              setEvent(e.target.value);
              setResult(null);
            }}
          >
            {EVENTS.map((e) => (
              <option key={e} value={e}>
                {t(`good.event.${e}`)}
              </option>
            ))}
          </select>
          <span className="help">{t('good.eventHelp')}</span>
        </label>

        <fieldset>
          <legend>{t('good.people')}</legend>
          <p className="help">{t('good.peopleHelp')}</p>
          {people.map((p, i) => (
            <div className="good-person" key={i}>
              <strong>{t('good.person', { n: i + 1 })}</strong>
              <label className="field">
                {t('good.star')}
                <select
                  value={p.star}
                  onChange={(e) => {
                    const star = e.target.value === '' ? '' : Number(e.target.value);
                    const rs = star === '' ? [] : rasisOfStar(star);
                    setRow(i, { star, rasi: rs.length === 1 ? rs[0] : '' });
                  }}
                >
                  <option value="">{t('form.select')}</option>
                  {STARS.map((s) => (
                    <option key={s} value={s}>
                      {t(`nakshatra.${s}`)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                {t('good.rasi')}
                <select
                  value={p.rasi}
                  disabled={p.star === ''}
                  onChange={(e) =>
                    setRow(i, { ...p, rasi: e.target.value === '' ? '' : Number(e.target.value) })
                  }
                >
                  <option value="">{t('form.select')}</option>
                  {(p.star === '' ? [] : rasisOfStar(p.star)).map((r) => (
                    <option key={r} value={r}>
                      {t(`rasi.${r}`)}
                    </option>
                  ))}
                </select>
              </label>
              {people.length > 1 && (
                <button
                  type="button"
                  className="link"
                  onClick={() => setPeople((ps) => ps.filter((_, j) => j !== i))}
                >
                  {t('good.remove')}
                </button>
              )}
            </div>
          ))}
          {people.length < 6 && (
            <button
              type="button"
              className="secondary"
              onClick={() => setPeople((ps) => [...ps, { star: '', rasi: '' }])}
            >
              {t('good.add')}
            </button>
          )}
        </fieldset>

        <div className="field">
          <span>{t('good.place')}</span>
          <PlaceSearch
            value={choosingPlace ? null : place}
            onSelect={(p) => {
              if (p) setPlace(p);
              setChoosingPlace(p === null);
            }}
          />
          {choosingPlace && (
            <button type="button" className="link" onClick={() => setChoosingPlace(false)}>
              {t('palan.keepCity', { city: place.name })}
            </button>
          )}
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
          <label className="field">
            {t('good.time')}
            <input type="time" value={clock} onChange={(e) => setClock(e.target.value)} />
          </label>
        </div>

        <label className="check">
          <input type="checkbox" checked={weekdays} onChange={(e) => setWeekdays(e.target.checked)} />{' '}
          {t('good.weekdaysOnly')}
        </label>
        <label className="check">
          <input type="checkbox" checked={yama} onChange={(e) => setYama(e.target.checked)} />{' '}
          {t('good.avoidYama')}
        </label>

        <button type="button" className="primary" disabled={!eph || !ready || busy} onClick={run}>
          {busy ? t('good.busy') : t('good.find')}
        </button>
        {!eph && <p className="note">{t('loading.engine')}</p>}
      </div>

      {result && (
        <div className="card">
          <h3>{t('good.results', { event: t(`good.event.${event}`) })}</h3>
          <p>{t('good.summary', { good: result.good.length, all: result.all.length })}</p>
          {result.good.length > 0 && (
            <div className="table-scroll">
              <table className="data">
                <thead>
                  <tr>
                    <th>{t('good.col.date')}</th>
                    <th>{t('good.col.star')}</th>
                    <th>{t('good.col.moon')}</th>
                    <th>{t('good.col.thithi')}</th>
                    <th>{t('good.col.why')}</th>
                    <th>{t('good.col.rahu')}</th>
                  </tr>
                </thead>
                <tbody>
                  {result.good.map((d) => (
                    <tr key={`${d.date.year}-${d.date.month}-${d.date.day}`}>
                      <td>
                        {formatCivilDate(lang, d.date)}
                        <br />
                        <span className="muted">{t(`weekday.${d.weekday}`)}</span>
                      </td>
                      <td>
                        {t(`nakshatra.${d.star}`)}
                        <br />
                        <span className="muted">{t(`good.nokku.${nokkuOf(d.star)}`)}</span>
                        {d.supports.map((s) => (
                          <span key={s} className="tag good">
                            {t(`good.support.${s}`)}
                          </span>
                        ))}
                        {d.gowri && d.horai && (
                          <span className="muted">
                            <br />
                            {t('good.hour', { gowri: t(`gowri.${d.gowri}`), horai: t(`planet.${d.horai}`) })}
                          </span>
                        )}
                        {(event === 'travel' || event === 'vehicle') && (
                          <span className="muted">
                            <br />
                            {t('good.soolam', { direction: t(`good.direction.${soolamOf(d.weekday)}`) })}
                          </span>
                        )}
                      </td>
                      <td>{t(`rasi.${d.moonRasi}`)}</td>
                      <td>
                        {t(d.thithi <= 15 ? 'paksham.valarpirai' : 'paksham.theipirai')}{' '}
                        {t(thithiKey(d.thithi - 1))}
                      </td>
                      <td>
                        {d.taras
                          .map((tara, i) =>
                            t('good.tara', {
                              n: i + 1,
                              tara: t(`good.taraName.${TARA_NAMES[tara]}`),
                            }),
                          )
                          .join('; ')}
                      </td>
                      <td>
                        {d.rahuKalam && d.time
                          ? `${formatJdTime(lang, d.rahuKalam.startJdUt, d.time)} – ${formatJdTime(lang, d.rahuKalam.endJdUt, d.time)}`
                          : '–'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="note">{t('good.checks')}</p>
          <p className="note">{t('good.confirm')}</p>
        </div>
      )}

      <button type="button" className="secondary" onClick={onHome}>
        {t('palan.home')}
      </button>
    </section>
  );
}
