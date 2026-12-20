/**
 * narrative.test.ts – helpers that turn readings into paragraphs: life-phase names, the age band
 * for real-life examples, de-duplication and in-sentence casing.
 */
import { describe, expect, it } from 'vitest';
import { ageBand, inSentence, phaseName, uniqueFirst } from '../../src/rules/predictions/narrative';

describe('narrative helpers', () => {
  it('names a life chapter from the age in its middle', () => {
    expect(phaseName(0, 6)).toBe('childhood');
    expect(phaseName(6, 22)).toBe('learning');
    expect(phaseName(22, 41)).toBe('building');
    expect(phaseName(41, 58)).toBe('established');
    expect(phaseName(58, 68)).toBe('mature');
    expect(phaseName(68, 85)).toBe('elder');
    // A dasa running at birth starts at a negative age; it counts from 0.
    expect(phaseName(-5, 4)).toBe('childhood');
  });

  it('picks study examples for the young and work examples for adults', () => {
    expect(ageBand(6, 22)).toBe('young');
    expect(ageBand(20, 26)).toBe('adult');
  });

  it('keeps the first of each item, up to a limit', () => {
    expect(uniqueFirst(['a', 'b', 'a', 'c', 'd'], 3)).toEqual(['a', 'b', 'c']);
  });

  it('lower-cases only the first letter, and leaves Tamil alone', () => {
    expect(inSentence('Talking more than listening')).toBe('talking more than listening');
    expect(inSentence('தெரியாது')).toBe('தெரியாது');
  });
});
