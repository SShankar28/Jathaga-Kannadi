# Engine notes

The engine (`src/engine/`) is pure TypeScript: no React, no DOM, no clock, no logging. Everything is a function of
`(BirthInput, Settings, Ephemeris)`.

## Flow of `computeChart`

1. **Time** – `resolveBirthTime` turns local date/time + IANA zone (or manual offset) into a Julian Day (UT).
   Gap → `TimeNotResolvedError('time.error.gap')`; overlap without a choice → `'time.error.ambiguous'`.
2. **Ephemeris** – `createEphemeris()` wraps swisseph-wasm. For each body: tropical and sidereal longitude
   (`swe_calc_ut` with `SEFLG_SIDEREAL` after `swe_set_sid_mode`) and speed. Ketu = Rahu + 180°.
3. **Lagna** – `swe_houses_ex` with sidereal flag, ascendant = `ascmc[0]`. Houses are whole-sign.
4. **Planets** – rasi, nakshatra, pada, lords, house, dignity, retrograde, combustion, navamsa, aspects.
5. **Panchangam** – sunrise/sunset with the configured definition; thithi/nakshatram/yogam/karanam and their
   end times by stepping and bisecting to 1 second; Tamil month from the Sun's last sidereal ingress.
6. **Vimshottari** – balance from the Moon's elapsed fraction of its nakshatra; mahadasa → bhukti → antharam.
7. **Sensitivity** – recompute at ±5 minutes; flag if lagna rasi, Moon pada or navamsa lagna would change.

## Conventions

- Angles in degrees, always through `norm360()`; rasi index 0 = Mesham; nakshatra index 0 = Ashwini.
- Index math multiplies before dividing (`lon * 27 / 360`) so exact boundaries (e.g. 180°) land correctly.
- Weekday 0 = Sunday.
- All user-visible text is an i18n key; the engine returns keys for warnings and errors.

## Ephemeris data

swisseph-wasm mounts its bundled `.se1` files (1800–2400) at `/sweph`. Outside that range Swiss Ephemeris uses
its Moshier model; `ephemerisSource` reports which one was used. To ship a wider range, replace the data file –
see the package's build notes.

## Adding a setting

1. Add it to `Settings` in `types.ts` and `DEFAULT_SETTINGS`.
2. Use it in the engine.
3. Add i18n keys and show it in `SettingsUsed.tsx` (and `SettingsPanel.tsx` if user-changeable).
4. Add a decision entry and tests.
