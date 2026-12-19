import { describe, expect, it } from 'vitest';
import {
  angularDistance,
  countFrom,
  formatDms,
  norm180,
  norm360,
  nthRasiFrom,
  rasiOf,
  toDms,
} from '../../src/engine/math';

describe('math helpers', () => {
  it('norm360 wraps into [0, 360)', () => {
    expect(norm360(0)).toBe(0);
    expect(norm360(360)).toBe(0);
    expect(norm360(-30)).toBe(330);
    expect(norm360(725)).toBe(5);
  });
  it('norm180 wraps into [-180, 180)', () => {
    expect(norm180(190)).toBe(-170);
    expect(norm180(-190)).toBe(170);
    expect(norm180(180)).toBe(-180);
  });
  it('angularDistance is the short way round', () => {
    expect(angularDistance(359, 1)).toBe(2);
    expect(angularDistance(10, 200)).toBe(170);
  });
  it('DMS formatting', () => {
    expect(toDms(23.853333)).toEqual({ deg: 23, min: 51, sec: 11 });
    expect(formatDms(23 + 51 / 60 + 12 / 3600)).toBe('23° 51′ 12″');
  });
  it('rasi counting (same rasi = 1)', () => {
    expect(rasiOf(29.999)).toBe(0);
    expect(rasiOf(30)).toBe(1);
    expect(countFrom(0, 0)).toBe(1);
    expect(countFrom(0, 6)).toBe(7);
    expect(countFrom(10, 1)).toBe(4);
    expect(nthRasiFrom(1, 9)).toBe(9);
    expect(nthRasiFrom(11, 2)).toBe(0);
  });
});
