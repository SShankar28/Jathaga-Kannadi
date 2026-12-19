import { describe, expect, it } from 'vitest';
import { aspectOffsets, dignityOf, houseOf, isCombust } from '../../src/engine/planets';

describe('dignity', () => {
  it('exaltation and debilitation', () => {
    expect(dignityOf('Sun', 10)).toEqual({ dignity: 'exalted', deepExaltation: true });
    expect(dignityOf('Sun', 25)).toEqual({ dignity: 'exalted', deepExaltation: false });
    expect(dignityOf('Sun', 190).dignity).toBe('debilitated');
    expect(dignityOf('Saturn', 200).dignity).toBe('exalted');
    expect(dignityOf('Jupiter', 9 * 30 + 5).dignity).toBe('debilitated');
  });
  it('Moon: exalted 0–3° Rishabam, moolatrikona after', () => {
    expect(dignityOf('Moon', 32).dignity).toBe('exalted');
    expect(dignityOf('Moon', 40).dignity).toBe('moolatrikona');
    expect(dignityOf('Moon', 100).dignity).toBe('ownSign');
  });
  it('Mercury in Kanni: exalted, then moolatrikona, then own', () => {
    expect(dignityOf('Mercury', 150 + 10).dignity).toBe('exalted');
    expect(dignityOf('Mercury', 150 + 17).dignity).toBe('moolatrikona');
    expect(dignityOf('Mercury', 150 + 25).dignity).toBe('ownSign');
  });
  it('natural friendship with the rasi lord', () => {
    expect(dignityOf('Sun', 240).dignity).toBe('friend'); // Dhanusu, Jupiter is Sun's friend
    expect(dignityOf('Sun', 290).dignity).toBe('enemy'); // Magaram, Saturn is Sun's enemy
    expect(dignityOf('Sun', 70).dignity).toBe('neutral'); // Mithunam, Mercury is neutral to Sun
  });
  it('Rahu and Ketu have no dignity by default', () => {
    expect(dignityOf('Rahu', 45).dignity).toBe('none');
  });
});

describe('combustion', () => {
  it('uses the per-planet limits, tighter for retrograde Mercury and Venus', () => {
    expect(isCombust('Mercury', 113, 100, false)).toBe(true); // 13° < 14°
    expect(isCombust('Mercury', 113, 100, true)).toBe(false); // 13° > 12°
    expect(isCombust('Venus', 109, 100, false)).toBe(true);
    expect(isCombust('Venus', 109, 100, true)).toBe(false);
    expect(isCombust('Moon', 5, 355, false)).toBe(true); // across 0°
    expect(isCombust('Rahu', 100, 100, true)).toBe(false);
    expect(isCombust('Sun', 100, 100, false)).toBe(false);
  });
});

describe('Parashari aspects', () => {
  it('special aspects', () => {
    expect(aspectOffsets('Sun', { rahuKetuSpecialAspects: false })).toEqual([7]);
    expect(aspectOffsets('Mars', { rahuKetuSpecialAspects: false })).toEqual([4, 7, 8]);
    expect(aspectOffsets('Jupiter', { rahuKetuSpecialAspects: false })).toEqual([5, 7, 9]);
    expect(aspectOffsets('Saturn', { rahuKetuSpecialAspects: false })).toEqual([3, 7, 10]);
    expect(aspectOffsets('Rahu', { rahuKetuSpecialAspects: true })).toEqual([5, 7, 9]);
  });
  it('whole-sign houses', () => {
    expect(houseOf(11, 11)).toBe(1);
    expect(houseOf(0, 11)).toBe(2);
    expect(houseOf(10, 11)).toBe(12);
  });
});
