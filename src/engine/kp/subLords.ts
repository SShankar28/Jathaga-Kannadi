/**
 * subLords.ts – the KP 249-sub table and sign / star / sub / sub-sub lords of any longitude.
 *
 * Each nakshatra (13°20′ = 48 000″) is divided among the nine Vimshottari lords in proportion to their
 * dasa years (out of 120), starting from the nakshatra's own lord. A sub of lord L is therefore
 * 400″ × years(L) long – always a whole number of arc-seconds, so the table is built exactly in
 * integer arc-seconds. Subs that cross a sign boundary are split in two (sign lords differ):
 * 27 × 9 = 243 subs + 6 splits = 249. Sub-subs divide each sub the same way.
 * Source: K.S. Krishnamurti, KP Reader I (sub-lord table); build spec §5.8.
 */
import { nakshatraLord, rasiLord } from '../nakshatra';
import type { GrahaId } from '../types';
import { lordsFrom } from '../dasa/vimshottari';
import nakshatraData from '../../data/nakshatras.json';

const YEARS = nakshatraData.vimshottariYears as Record<GrahaId, number>;
const STAR = 48000; // arc-seconds in one nakshatra
const SIGN = 108000; // arc-seconds in one rasi
const CIRCLE = 1296000;

export interface SubEntry {
  /** 1–249 in zodiac order. */
  number: number;
  /** Start and end, arc-seconds from 0° Mesham (end exclusive). */
  startSec: number;
  endSec: number;
  signLord: GrahaId;
  starLord: GrahaId;
  subLord: GrahaId;
}

function buildTable(): SubEntry[] {
  const out: SubEntry[] = [];
  for (let star = 0; star < 27; star++) {
    const starLord = nakshatraLord(star);
    let cursor = star * STAR;
    for (const subLord of lordsFrom(starLord)) {
      const end = cursor + 400 * YEARS[subLord];
      // Split where a sign boundary falls strictly inside the sub.
      const cuts = [cursor];
      const nextSign = Math.floor(cursor / SIGN + 1) * SIGN;
      if (nextSign < end) cuts.push(nextSign);
      cuts.push(end);
      for (let i = 0; i + 1 < cuts.length; i++)
        out.push({
          number: out.length + 1,
          startSec: cuts[i],
          endSec: cuts[i + 1],
          signLord: rasiLord(Math.floor(cuts[i] / SIGN)),
          starLord,
          subLord,
        });
      cursor = end;
    }
  }
  return out;
}

/** The 249 subs, in zodiac order. */
export const SUB_TABLE: readonly SubEntry[] = buildTable();

export interface KpLords {
  signLord: GrahaId;
  starLord: GrahaId;
  subLord: GrahaId;
  subSubLord: GrahaId;
  /** 1–249. */
  subNumber: number;
}

/** Sign, star, sub and sub-sub lords of a sidereal longitude (degrees). */
export function kpLords(longitude: number): KpLords {
  const sec = (((longitude * 3600) % CIRCLE) + CIRCLE) % CIRCLE;
  // Binary search for the sub containing `sec`.
  let lo = 0;
  let hi = SUB_TABLE.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (SUB_TABLE[mid].startSec <= sec) lo = mid;
    else hi = mid - 1;
  }
  const sub = SUB_TABLE[lo];
  // Sub-subs run across the WHOLE sub (before any sign split), so measure from the sub's true start.
  const starStart = Math.floor(sec / STAR) * STAR;
  let subStart = starStart;
  for (const l of lordsFrom(sub.starLord)) {
    if (l === sub.subLord) break;
    subStart += 400 * YEARS[l];
  }
  const subLength = 400 * YEARS[sub.subLord];
  let cursor = subStart;
  let subSubLord: GrahaId = sub.subLord;
  for (const l of lordsFrom(sub.subLord)) {
    cursor += (subLength * YEARS[l]) / 120;
    if (sec < cursor) {
      subSubLord = l;
      break;
    }
  }
  return {
    signLord: sub.signLord,
    starLord: sub.starLord,
    subLord: sub.subLord,
    subSubLord,
    subNumber: sub.number,
  };
}
