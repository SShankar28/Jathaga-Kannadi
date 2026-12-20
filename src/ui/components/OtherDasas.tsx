/**
 * OtherDasas.tsx – the Dasa tab's system picker: Vimshottari (DasaTable) or the Phase 4 systems –
 * Yogini, Ashtottari (with its applicability conditions) and Jaimini Chara (K.N. Rao, with the years
 * of each sign and why). Each shows mahadasa → antardasa with the period running today highlighted.
 */
import { useMemo, useState } from 'react';
import { ashtottariApplies, computeAshtottari } from '../../engine/dasa/ashtottari';
import { computeChara, type CharaDasa } from '../../engine/dasa/chara';
import { runningNamed, type NamedPeriod } from '../../engine/dasa/periods';
import { computeYogini } from '../../engine/dasa/yogini';
import type { Chart } from '../../engine/types';
import { formatJdDate } from '../format';
import { useI18n } from '../i18nContext';
import { balanceParts, DasaTable } from './DasaTable';

type System = 'vimshottari' | 'yogini' | 'ashtottari' | 'chara';
const SYSTEMS: System[] = ['vimshottari', 'yogini', 'ashtottari', 'chara'];
/** Dasas that need only the Moon (Ashtottari's applicability and Chara dasa need the lagna). */
const MOON_SYSTEMS: System[] = ['vimshottari', 'yogini'];

export function DasaSystems({ chart, nowJd }: { chart: Chart; nowJd: number }) {
  const { t } = useI18n();
  const [system, setSystem] = useState<System>('vimshottari');
  return (
    <>
      <div className="tabs dasa-systems" role="tablist" aria-label={t('dasa.system')}>
        {SYSTEMS.filter((s) => chart.input.timeSource !== 'unknown' || MOON_SYSTEMS.includes(s)).map((s) => (
          <button
            key={s}
            type="button"
            role="tab"
            aria-selected={system === s}
            className={system === s ? 'active' : undefined}
            onClick={() => setSystem(s)}
          >
            {t(`dasa.system.${s}`)}
          </button>
        ))}
      </div>
      {system === 'vimshottari' ? (
        <DasaTable chart={chart} nowJd={nowJd} />
      ) : (
        <OtherDasa key={system} chart={chart} nowJd={nowJd} system={system} />
      )}
    </>
  );
}

function OtherDasa({
  chart,
  nowJd,
  system,
}: {
  chart: Chart;
  nowJd: number;
  system: Exclude<System, 'vimshottari'>;
}) {
  const { t } = useI18n();
  const yearDays = chart.settings.dasaYearDays;
  const moon = chart.planets.find((p) => p.id === 'Moon')!.longitude;
  const data = useMemo(() => {
    if (system === 'yogini')
      return { kind: system, d: computeYogini(moon, chart.time.jdUt, yearDays) } as const;
    if (system === 'ashtottari')
      return { kind: system, d: computeAshtottari(moon, chart.time.jdUt, yearDays) } as const;
    return { kind: system, d: computeChara(chart, yearDays) } as const;
  }, [system, chart, moon, yearDays]);
  const label = (key: string) =>
    system === 'yogini'
      ? t(`yogini.${key}`)
      : system === 'ashtottari'
        ? t(`planet.${key}`)
        : t(`rasi.${key}`);
  const mahadasas = data.d.mahadasas;

  return (
    <>
      <p className="note">{t(`dasa.about.${system}`)}</p>
      {data.kind === 'yogini' && (
        <Balance name={label(data.d.birthKey)} years={data.d.balanceYears} yearDays={yearDays} />
      )}
      {data.kind === 'ashtottari' && (
        <>
          <Applicability chart={chart} />
          <Balance name={label(data.d.birthLord)} years={data.d.balanceYears} yearDays={yearDays} />
        </>
      )}
      {data.kind === 'chara' && <CharaYearsTable chart={chart} d={data.d} />}
      <PeriodTable periods={mahadasas} label={label} chart={chart} nowJd={nowJd} />
      <p className="note">
        {t('dasa.yearNote', { days: yearDays })} {t('dasa.pending')}
      </p>
    </>
  );
}

function Balance({ name, years, yearDays }: { name: string; years: number; yearDays: number }) {
  const { t } = useI18n();
  const b = balanceParts(years, yearDays);
  return <p>{t('dasa.balanceOf', { name, y: b.y, m: b.m, d: b.d })}</p>;
}

function Applicability({ chart }: { chart: Chart }) {
  const { t } = useI18n();
  const a = ashtottariApplies(chart);
  const yn = (v: boolean) => t(v ? 'dasa.yes' : 'dasa.no');
  const holds = Number(a.rahuFromLagnaLord) + Number(a.pakshaDayNight);
  return (
    <section className="dasa-ash" aria-labelledby="dasa-ash">
      <h3 id="dasa-ash">{t('dasa.ash.title')}</h3>
      <ul>
        <li>
          {t('dasa.ash.rule1', {
            answer: yn(a.rahuFromLagnaLord),
            house: a.rahuHouseFromLagnaLord,
            lord: t(`planet.${chart.lagna.rasiLord}`),
          })}
        </li>
        <li>
          {t('dasa.ash.rule2', {
            answer: yn(a.pakshaDayNight),
            paksham: t(`paksham.${a.paksham}`),
            when: t(a.dayBirth === null ? 'dasa.unknown' : a.dayBirth ? 'dasa.day' : 'dasa.night'),
          })}
        </li>
      </ul>
      <p>
        <strong>{t(holds === 2 ? 'dasa.ash.both' : holds === 1 ? 'dasa.ash.one' : 'dasa.ash.none')}</strong>
      </p>
    </section>
  );
}

function CharaYearsTable({ chart, d }: { chart: Chart; d: CharaDasa }) {
  const { t } = useI18n();
  const ninth = (chart.lagna.rasi + 8) % 12;
  return (
    <>
      <p>{t(`dasa.chara.direction.${d.forward ? 'forward' : 'backward'}`, { rasi: t(`rasi.${ninth}`) })}</p>
      <details className="why">
        <summary>{t('dasa.chara.yearsTitle')}</summary>
        <div className="table-scroll">
          <table className="data">
            <thead>
              <tr>
                <th>{t('dasa.chara.col.sign')}</th>
                <th>{t('dasa.chara.col.lord')}</th>
                <th>{t('dasa.chara.col.years')}</th>
                <th>{t('dasa.chara.col.how')}</th>
              </tr>
            </thead>
            <tbody>
              {d.years.map((y) => {
                const savya = [0, 1, 2, 6, 7, 8].includes(y.rasi);
                const how = y.bothLordsIn
                  ? t('dasa.chara.how.both')
                  : (y.count === 1
                      ? t('dasa.chara.how.own')
                      : t(`dasa.chara.how.${savya ? 'forward' : 'backward'}`, { count: y.count })) +
                    (y.adjust > 0
                      ? t('dasa.chara.how.exalted')
                      : y.adjust < 0
                        ? t('dasa.chara.how.debilitated')
                        : '');
                return (
                  <tr key={y.rasi}>
                    <th scope="row">{t(`rasi.${y.rasi}`)}</th>
                    <td>{t(`planet.${y.lord}`)}</td>
                    <td className="num">{y.years}</td>
                    <td>{how}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </details>
    </>
  );
}

function PeriodTable({
  periods,
  label,
  chart,
  nowJd,
}: {
  periods: NamedPeriod[];
  label: (key: string) => string;
  chart: Chart;
  nowJd: number;
}) {
  const { t } = useI18n();
  const running = new Set(runningNamed(periods, nowJd));
  const [open, setOpen] = useState<number | null>(() => {
    const i = periods.findIndex((p) => running.has(p));
    return i >= 0 ? i : 0;
  });
  const date = (jd: number) => formatJdDate(jd, chart.time);
  const row = (
    p: NamedPeriod,
    level: string,
    key: string,
    toggle?: { open: boolean; onClick: () => void },
  ) => (
    <tr key={key} className={`${level}${running.has(p) ? ' running' : ''}`}>
      <th scope="row">
        {label(p.key)}
        {running.has(p) && <span className="badge">{t('dasa.running')}</span>}
      </th>
      <td className="num">{date(p.startJdUt)}</td>
      <td className="num">{date(p.endJdUt)}</td>
      <td>
        {toggle && (
          <button type="button" className="link" aria-expanded={toggle.open} onClick={toggle.onClick}>
            {toggle.open ? t('dasa.hide') : t('dasa.showAntardasas')}
          </button>
        )}
      </td>
    </tr>
  );
  return (
    <div className="table-scroll">
      <table className="data dasa">
        <thead>
          <tr>
            <th>
              {t('dasa.mahadasa')} / {t('dasa.antardasa')}
            </th>
            <th>{t('dasa.start')}</th>
            <th>{t('dasa.end')}</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {periods.flatMap((m, i) => {
            const isOpen = open === i;
            const out = [
              row(m, 'maha', `m${i}`, { open: isOpen, onClick: () => setOpen(isOpen ? null : i) }),
            ];
            if (isOpen) m.children!.forEach((a, j) => out.push(row(a, 'bhukti', `a${i}.${j}`)));
            return out;
          })}
        </tbody>
      </table>
    </div>
  );
}
