/**
 * gochara.test.ts – transits: sign-change dates against published Lahiri ingress dates, the gochara
 * good-house and vedha table, and the Saturn phases (Ezharai Sani etc.) for a hand-checked chart.
 */
import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from '../../src/engine/settings';
import { jdFromUtc } from '../../src/engine/time';
import { signChanges } from '../../src/engine/transit';
import type { GrahaId } from '../../src/engine/types';
import en from '../../src/i18n/en.json';
import ta from '../../src/i18n/ta.json';
import tanglish from '../../src/i18n/tanglish.json';
import { TRANSIT_GRAHAS } from '../../src/engine/transit';
import { getEphemeris } from './helpers';

const day = (y: number, m: number, d: number) => jdFromUtc(y, m, d, 0, 0, 0);

describe('transit sign changes (Lahiri)', () => {
  // Widely published Lahiri ingress dates (IST calendar date); we allow one day either side.
  const cases: [GrahaId, number, number, number, number][] = [
    ['Saturn', 2023, 1, 17, 10], // into Kumbham
    ['Saturn', 2025, 3, 29, 11], // into Meenam
    ['Jupiter', 2023, 4, 22, 0], // into Mesham
    ['Jupiter', 2024, 5, 1, 1], // into Rishabam
    ['Jupiter', 2025, 5, 14, 2], // into Mithunam
    // The dates the guide's Part 5 prints.
    ['Saturn', 2027, 6, 3, 0], // into Mesham
    ['Saturn', 2028, 2, 23, 0], // into Mesham again, after turning back
    ['Jupiter', 2026, 10, 31, 4], // into Simmam
    ['Jupiter', 2027, 11, 26, 5], // into Kanni
    ['Jupiter', 2028, 12, 26, 6], // into Thulam
    ['Rahu', 2026, 12, 5, 9], // into Magaram
    ['Rahu', 2028, 6, 24, 8], // into Dhanusu
  ];
  it.each(cases)('%s enters rasi %#', async (id, y, m, d, to) => {
    const eph = await getEphemeris();
    const ch = signChanges(eph, id, day(y, m, d) - 20, day(y, m, d) + 20, DEFAULT_SETTINGS).filter(
      (c) => c.to === to && !c.backwards,
    );
    expect(ch).toHaveLength(1);
    expect(Math.abs(ch[0].jdUt - day(y, m, d))).toBeLessThan(1.5);
  });

  it('Rahu moves backwards normally, so its regular changes are not flagged', async () => {
    const eph = await getEphemeris();
    const ch = signChanges(eph, 'Rahu', day(2020, 1, 1), day(2026, 1, 1), DEFAULT_SETTINGS);
    expect(ch.length).toBeGreaterThanOrEqual(3);
    for (const c of ch) expect((c.to - c.from + 12) % 12).toBe(11);
  });
});

describe('gochara rules', () => {
  it('vedha: Sun in the 11th is obstructed by Mars in the 5th but not by Saturn (father and son)', async () => {
    const { vedhaStatus } = await import('../../src/rules/gochara/gochara');
    expect(vedhaStatus('Sun', 11, [{ id: 'Mars', house: 5 }])).toEqual({
      status: 'goodObstructed',
      vedha: { by: 'Mars', house: 5 },
    });
    expect(vedhaStatus('Sun', 11, [{ id: 'Saturn', house: 5 }]).status).toBe('good');
    // Jupiter in the 4th (bad) is relieved by a planet in the 5th, whose vedha house is the 4th.
    expect(vedhaStatus('Jupiter', 4, [{ id: 'Venus', house: 5 }]).status).toBe('badRelieved');
    expect(vedhaStatus('Saturn', 8, []).status).toBe('bad');
    // Moon and Mercury never obstruct each other.
    expect(vedhaStatus('Moon', 11, [{ id: 'Mercury', house: 8 }]).status).toBe('good');
  });

  // Phaladeepika's table has vedha houses that are also good houses (Mercury 10→8, Venus 1→8 …),
  // so only the shape is checked here.
  it('every good house and vedha house is a house 1–12, and never the same house', async () => {
    const cfg = (await import('../../src/rules/gochara/gochara.json')).default;
    for (const [id, table] of Object.entries(cfg.good)) {
      for (const [g, v] of Object.entries(table)) {
        expect(Number(g) >= 1 && Number(g) <= 12, `${id} ${g}`).toBe(true);
        // The book gives no vedhai for Rahu and Ketu.
        if (id === 'Rahu' || id === 'Ketu') {
          expect(v).toBeNull();
          continue;
        }
        expect(v! >= 1 && v! <= 12, `${id} ${g}→${v}`).toBe(true);
        expect(v, `${id} ${g}`).not.toBe(Number(g));
      }
    }
  });
  it('follows the book’s vedhai pairs for Sukran, and never blocks Rahu', async () => {
    const { vedhaStatus } = await import('../../src/rules/gochara/gochara');
    expect(vedhaStatus('Venus', 11, [{ id: 'Sun', house: 3 }]).status).toBe('goodObstructed');
    expect(vedhaStatus('Venus', 12, [{ id: 'Sun', house: 6 }]).status).toBe('goodObstructed');
    expect(vedhaStatus('Rahu', 3, [{ id: 'Sun', house: 12 }]).status).toBe('good');
  });
});

describe('Saturn phases and transits for Chennai 14-03-1990 (Moon in Kanni)', () => {
  const chennai = async () => {
    const { computeChart } = await import('../../src/engine/chart');
    return computeChart(
      {
        gender: 'female',
        local: { year: 1990, month: 3, day: 14, hour: 6, minute: 35 },
        place: { name: 'Chennai', latitude: 13.0878, longitude: 80.2785, timeZone: 'Asia/Kolkata' },
      },
      DEFAULT_SETTINGS,
      await getEphemeris(),
    );
  };
  const iso = (jd: number) => new Date((jd - 2440587.5) * 86400000).toISOString().slice(0, 10);

  it('Ezharai Sani: Saturn into Simham (Nov 2006) until it leaves Thulam (Nov 2014), three phases', async () => {
    const { saturnPeriods } = await import('../../src/rules/gochara/gochara');
    const ps = saturnPeriods(await chennai(), await getEphemeris());
    const ez = ps.filter((p) => p.kind === 'ezharai');
    // Saturn was in Makaram at birth (5th from Kanni), so the first Ezharai Sani is 2006–2014.
    expect(iso(ez[0].startJdUt).slice(0, 7)).toBe('2006-11');
    expect(iso(ez[0].endJdUt).slice(0, 7)).toBe('2014-11');
    expect([...new Set(ez[0].parts.map((p) => p.phase))]).toEqual(['viraya', 'janma', 'paadha']);
    // About 29.5 years later, the next one.
    expect((ez[1].startJdUt - ez[0].startJdUt) / 365.25).toBeGreaterThan(28);
    expect((ez[1].startJdUt - ez[0].startJdUt) / 365.25).toBeLessThan(31);
  });

  it('on 2026-12-20 Saturn is in Meenam, 7th from the Moon (Kandaka Sani); Jupiter in Simham (entered about 31 Oct 2026), 12th', async () => {
    const { computeGochara, saturnPeriods } = await import('../../src/rules/gochara/gochara');
    const c = await chennai();
    const eph = await getEphemeris();
    const now = jdFromUtc(2026, 12, 20, 6, 0, 0);
    const g = computeGochara(c, eph, now);
    const sat = g.find((p) => p.id === 'Saturn')!;
    expect(sat).toMatchObject({ rasi: 11, fromMoon: 7, fromLagna: 1 });
    expect(sat.status).toMatch(/^bad/);
    expect(g.find((p) => p.id === 'Jupiter')).toMatchObject({ rasi: 4, fromMoon: 12 });
    const current = saturnPeriods(c, eph).find((p) =>
      p.parts.some((x) => x.startJdUt <= now && now < x.endJdUt),
    );
    expect(current?.kind).toBe('kandaka');
  });
});

describe('gochara texts', () => {
  const langs = { en, ta, tanglish } as Record<string, Record<string, unknown>>;
  it('has a result for every planet in every house, and every label, in all three languages', () => {
    const keys = [
      ...TRANSIT_GRAHAS.flatMap((id) => Array.from({ length: 12 }, (_, i) => `gochara.res.${id}.${i + 1}`)),
      ...['good', 'goodObstructed', 'bad', 'badRelieved', 'past', 'now', 'future'].map(
        (s) => `gochara.status.${s}`,
      ),
      ...['ezharai', 'ashtama', 'arthashtama', 'kandaka'].flatMap((k) => [
        `gochara.kind.${k}`,
        `gochara.kindDetail.${k}`,
      ]),
      ...['viraya', 'janma', 'paadha'].map((p) => `gochara.phase.${p}`),
      ...['strong', 'average', 'weak'].map((p) => `gochara.support.${p}`),
    ];
    for (const [lang, dict] of Object.entries(langs))
      for (const k of keys) expect(typeof dict[k], `${lang} ${k}`).toBe('string');
  });
});
