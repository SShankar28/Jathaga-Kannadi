/**
 * guidance.test.ts – the methodology document's guidance rules (dislikes, watch-outs, health zones,
 * remedies, job path, business, partner or owner, wealth, meeting, love, children): each rule once
 * firing and once not, on a real chart with planets moved by hand, plus one real-ephemeris run.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from '../../src/engine/settings';
import type { Chart, Dignity, GrahaId, PlanetPosition } from '../../src/engine/types';
import en from '../../src/i18n/en.json';
import ta from '../../src/i18n/ta.json';
import tanglish from '../../src/i18n/tanglish.json';
import * as G from '../../src/rules/predictions/guidance';
import { getEphemeris } from './helpers';

let base: Chart;
beforeAll(async () => {
  const { computeChart } = await import('../../src/engine/chart');
  base = computeChart(
    {
      gender: 'male',
      local: { year: 1990, month: 3, day: 14, hour: 6, minute: 35 },
      place: { name: 'Chennai', latitude: 13.0878, longitude: 80.2785, timeZone: 'Asia/Kolkata' },
    },
    DEFAULT_SETTINGS,
    await getEphemeris(),
  );
});

type Move = Partial<Pick<PlanetPosition, 'house' | 'combust' | 'retrograde' | 'aspectsHouses'>> & {
  dignity?: Dignity;
};
/** A copy of the chart with planets placed in given houses (rasi follows the house) or changed. */
function chartWith(moves: Partial<Record<GrahaId, Move>>, lagna?: number): Chart {
  const lag = lagna ?? base.lagna.rasi;
  const park = (p: PlanetPosition, house: number) => ({ ...p, house, rasi: (lag + house - 1) % 12 });
  return {
    ...base,
    lagna: { ...base.lagna, rasi: lag },
    planets: base.planets.map((p) => {
      // Park every planet in the 3rd with no aspects, so only the moved ones matter.
      let q: PlanetPosition = {
        ...park(p, 3),
        aspectsHouses: [],
        combust: false,
        retrograde: false,
        dignity: 'neutral',
      };
      q = { ...q, navamsaRasi: (q.rasi + 1) % 12 };
      const m = moves[p.id as GrahaId];
      if (m) {
        if (m.house) q = park(q, m.house);
        q = { ...q, ...m, rasi: q.rasi };
      }
      return q;
    }),
  };
}

describe('dislikes and watch-outs', () => {
  it('lists the lagna and Moon sign dislikes, plus planet additions only when placed', () => {
    const c = chartWith({ Moon: { house: 5 }, Sun: { house: 7 } }, 0);
    const keys = G.dislikes(c).map((d) => d.key);
    expect(keys).toContain('guide.dislike.sign.0');
    expect(keys).toContain('guide.dislike.sign.4');
    expect(keys).toContain('guide.dislike.sunIn7');
    expect(G.dislikes(chartWith({}, 0)).map((d) => d.key)).not.toContain('guide.dislike.sunIn7');
  });
  it('three or more planets in the 8th add the privacy dislike', () => {
    const c = chartWith({ Sun: { house: 8 }, Mars: { house: 8 }, Venus: { house: 8 } });
    expect(G.dislikes(c).map((d) => d.key)).toContain('guide.dislike.crowded8');
    expect(G.dislikes(chartWith({ Sun: { house: 8 } })).map((d) => d.key)).not.toContain(
      'guide.dislike.crowded8',
    );
  });
  it('watch-outs fire on their placements only', () => {
    expect(G.watchOuts(chartWith({ Ketu: { house: 1 } }))).toContain('ketuInLagna');
    expect(G.watchOuts(chartWith({ Mercury: { retrograde: true } }))).toContain('mercuryRetro');
    expect(G.watchOuts(chartWith({ Mars: { house: 12 } }))).toEqual(expect.arrayContaining(['marsIn12']));
    expect(G.watchOuts(chartWith({ Saturn: { house: 7 } }))).toContain('saturnIn1or7');
    expect(G.watchOuts(chartWith({}))).not.toContain('ketuInLagna');
    expect(G.watchOuts(chartWith({}))).not.toContain('mercuryRetro');
  });
});

describe('career and business', () => {
  it('job path: government from a strong Sun in the 10th, private from Saturn in the 6th', () => {
    const gov = G.jobPath(
      chartWith({ Sun: { house: 10, dignity: 'exalted' }, Rahu: { house: 4 }, Saturn: { house: 5 } }),
      0,
    );
    expect(gov.scores.find((s) => s.path === 'government')!.points.length).toBeGreaterThan(0);
    const priv = G.jobPath(chartWith({ Saturn: { house: 6 } }), 0);
    expect(priv.scores.find((s) => s.path === 'private')!.points.map((p) => p.key)).toContain(
      'guide.job.saturnMercuryIn6',
    );
    expect(
      G.jobPath(chartWith({}), 0)
        .scores.find((s) => s.path === 'government')!
        .points.map((p) => p.key),
    ).not.toContain('guide.job.strongSun');
  });
  it('partner or owner: malefic in the 7th flags disputes; benefic in the 7th supports partners', () => {
    const d = G.partnerOrOwner(chartWith({ Mars: { house: 7 } }));
    expect(d.disputes.length).toBeGreaterThan(0);
    expect(d.models.find((m) => m.model === 'definedPartners')!.fit).toBe('caution');
    const w = G.partnerOrOwner(chartWith({ Jupiter: { house: 7 } }));
    expect(w.partnershipWorks.length).toBeGreaterThan(0);
    expect(w.spouse.length).toBeGreaterThan(0); // male chart, Jupiter in the 7th
  });
});

describe('meeting, love and children', () => {
  it('meeting place follows the 7th lord’s house', () => {
    // Mesham lagna: 7th is Thulam, lord Venus.
    expect(G.howYouMayMeet(chartWith({ Venus: { house: 6 } }, 0))).toMatchObject({
      lord7: 'Venus',
      house: 6,
    });
    expect(G.howYouMayMeet(chartWith({ Rahu: { house: 7 } }, 0)).extras).toContain('rahuIn7');
    expect(G.howYouMayMeet(chartWith({}, 0)).extras).not.toContain('rahuIn7');
  });
  it('love range: dual 7th adds one, fixed 7th takes one away', () => {
    // Kanni lagna (5): 7th = Meenam (dual), 5th = Magaram (movable).
    expect(G.love(chartWith({}, 5), []).range).toEqual([2, 3]);
    // Simmam lagna (4): 7th = Kumbam (fixed), 5th = Dhanusu (dual) → +1 −1.
    expect(G.love(chartWith({}, 4), []).range).toEqual([1, 2]);
    // Mesham lagna (0): 7th Thulam movable, 5th Simmam fixed → no step, but Saturn in the 7th −1 stays at 1.
    expect(G.love(chartWith({ Saturn: { house: 7 } }, 0), []).range).toEqual([1, 2]);
  });
  it('children: promised with a sound 5th lord and Jupiter; delayed when afflicted', () => {
    // Mesham lagna: 5th lord Sun.
    expect(G.children(chartWith({ Jupiter: { house: 5 } }, 0)).promise).toBe('promised');
    const bad = G.children(
      chartWith({ Sun: { house: 8, dignity: 'debilitated' }, Jupiter: { combust: true } }, 0),
    );
    expect(bad.promise).not.toBe('promised');
    expect(bad.delay.length).toBeGreaterThan(0);
  });
});

describe('with the real ephemeris', () => {
  it('builds every section for a real chart', async () => {
    const eph = await getEphemeris();
    const now = base.time.jdUt + 30 * 365.25;
    const w = G.wealth(base, eph, now);
    expect(['suddenGainsLosses', 'spouseOrInheritance', 'slowLasting', 'steadySelfMade']).toContain(w.line);
    expect(w.periods.every((p) => p.endJdUt > now)).toBe(true);
    const b = G.business(base, eph, now);
    expect(b.options.length).toBeGreaterThan(0);
    expect(b.options.length).toBeLessThanOrEqual(5);
    expect(G.remedies(base, eph, now).length).toBeGreaterThan(0); // at least the running dasa lord
    expect(G.healthZones(base).lagnaRasi).toBe(base.lagna.rasi);
  });
});

describe('texts', () => {
  it('every guidance key exists in all three languages', () => {
    const keys = Object.keys(en).filter((k) => k.startsWith('guide.'));
    expect(keys.length).toBeGreaterThan(50);
    for (const k of keys) {
      expect((ta as Record<string, unknown>)[k], k).toBeTypeOf('string');
      expect((tanglish as Record<string, unknown>)[k], k).toBeTypeOf('string');
    }
  });
});

describe('transit windows', () => {
  it('Saturn start windows are only 3rd, 6th or 11th from the Moon, without overlaps', async () => {
    const eph = await getEphemeris();
    const now = base.time.jdUt + 30 * 365.25;
    const b = G.business(base, eph, now);
    for (const s of b.saturnGood) expect([3, 6, 11]).toContain(s.house);
    for (let i = 1; i < b.saturnGood.length; i++)
      expect(b.saturnGood[i].startJdUt).toBeGreaterThanOrEqual(b.saturnGood[i - 1].endJdUt - 1);
  });
});
