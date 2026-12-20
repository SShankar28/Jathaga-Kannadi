/**
 * places.test.ts – spelling-tolerant place keys and search ranking (no network: tiny in-memory lists).
 */
import { describe, expect, it } from 'vitest';
import { looseKey, shardOf } from '../../src/ui/placeKey';
import { searchPlaces, type PlaceEntry } from '../../src/ui/places';

const entry = (name: string, population: number, alts: string[] = [], lat = 0, lon = 0): PlaceEntry => {
  const names = [name, ...alts];
  return {
    name,
    latitude: lat,
    longitude: lon,
    timeZone: 'Asia/Kolkata',
    alternateNames: alts,
    population,
    keys: names.map((n) => n.toLowerCase()),
    loose: names.map(looseKey),
  };
};

describe('place keys', () => {
  it('treat common English spellings of Tamil names as the same', () => {
    const same = [
      ['Karaikudi', 'Kāraikkudi'],
      ['Tiruvarur', 'Thiruvarur'],
      ['Kanchipuram', 'Kancheepuram'],
      ['Mayiladudurai', 'Mayiladuthurai'],
      ['Thoothukudi', 'Tutukudi'],
      ['Alagarkoil', 'Azhagarkoil'],
      ['Tiruchirapalli', 'Tiruchirappalli'],
    ];
    for (const [a, b] of same) expect(looseKey(a), `${a} / ${b}`).toBe(looseKey(b));
    expect(looseKey('Madurai')).not.toBe(looseKey('Mandurai'));
  });

  it('names a slice by the first two letters (Tamil script by code point)', () => {
    expect(shardOf(looseKey('Karaikudi'))).toBe('ka');
    expect(shardOf(looseKey('மதுரை'))).toBe('u0bae0ba4');
    expect(shardOf('k')).toBeNull();
  });
});

describe('searchPlaces', () => {
  const main = [entry('Madurai', 1_000_000), entry('Maduraivayal', 50_000), entry('Kāraikkudi', 100_000)];
  it('finds a place spelt differently', () => {
    expect(searchPlaces(main, 'Karaikudi').map((p) => p.name)).toEqual(['Kāraikkudi']);
  });
  it('adds matches from the extended slice, with an exact village name before longer names', () => {
    const more = [entry('Melur', 0), entry('Madurai Veeran Kovil', 0)];
    const r = searchPlaces(main, 'Melur', 12, more).map((p) => p.name);
    expect(r[0]).toBe('Melur');
    const m = searchPlaces(main, 'Madurai', 12, more).map((p) => p.name);
    expect(m.slice(0, 2)).toEqual(['Madurai', 'Maduraivayal']);
    expect(m).toContain('Madurai Veeran Kovil');
  });

  it('keeps one of two entries with the same name within about 5 km, but not distant namesakes', () => {
    const more = [
      entry('Ambāsamudram', 0, [], 10, 77.5),
      entry('Ambasamudram', 0, [], 10.01, 77.51),
      entry('Ambasamudram', 0, [], 8.7, 77.45),
    ];
    expect(searchPlaces([], 'Ambasamudram', 12, more)).toHaveLength(2);
  });
});
