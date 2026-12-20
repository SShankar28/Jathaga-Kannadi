/**
 * placeKey.ts – spelling-tolerant keys for place search, shared by the app and scripts/build-places.ts.
 *
 * Tamil and Indian place names are written many ways in English: Thiruvarur / Tiruvarur, Karaikudi /
 * Karaikkudi, Kanchipuram / Kancheepuram, Mayiladuthurai / Mayiladudurai. Both the names and what the
 * user types are reduced to the same "loose" key: accents and punctuation removed, th→t, dh→d, zh→l,
 * sh→s, ch→c, kh/gh/ph/bh→k/g/p/b, then d→t (Tamil த is written th, t or d), ee→i, oo→u, w→v, and
 * doubled letters made single. Tamil script is kept as it is (spaces and punctuation removed).
 */

export function normalise(s: string): string {
  return s
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function looseKey(s: string): string {
  return normalise(s)
    .replace(/[^a-z0-9\u0B80-\u0BFF]/g, '')
    .replace(/([tdszcpkbg])h/g, (_, c: string) => (c === 'z' ? 'l' : c))
    .replace(/d/g, 't')
    .replace(/ee/g, 'i')
    .replace(/oo/g, 'u')
    .replace(/w/g, 'v')
    .replace(/([a-z])\1+/g, '$1');
}

/** Shard file name (without .json) for a loose key: its first two characters. */
export function shardOf(key: string): string | null {
  if (key.length < 2) return null;
  const two = key.slice(0, 2);
  return /^[a-z0-9]{2}$/.test(two)
    ? two
    : `u${[...two].map((c) => c.codePointAt(0)!.toString(16).padStart(4, '0')).join('')}`;
}
