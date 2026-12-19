# Jathaga Kannadi – ஜாதக கண்ணாடி

A free, open-source Tamil astrology web app. It computes a complete jathagam in the browser using Swiss Ephemeris
and the historical time-zone database. Birth details never leave the device.

**Status: Phase 1** – birth form, Rasi and Navamsa charts (South Indian style), planet table, birth panchangam
(Thirukanitha), Vimshottari dasa to antharam, Tamil / English / Tanglish. Porutham, doshams, predictions, PDF and
KP come in later phases.

> For guidance only. Not scientifically proven. Consult an experienced astrologer for important decisions.

## Setup

Requires **Node.js 24 LTS** (newer versions work but print an engine warning from Vitest).

```
npm install
npm run dev          # http://localhost:5173
npm test             # unit tests + golden-chart harness
npm run lint         # ESLint
npm run typecheck    # TypeScript strict
npm run build        # production build into dist/
npm run preview      # serve the production build
npm run build:places # rebuild public/places/places.json from GeoNames (downloads ~40 MB, cached in scripts/.cache)
```

## Deploying

The site is published to **GitHub Pages** automatically on every push to `main`, after formatting, lint and tests pass:
https://sshankar28.github.io/Jathaga-Kannadi/

See [docs/DEPLOY.md](docs/DEPLOY.md) for the one-time setup, Cloudflare Pages as an alternative, and the
checks before going public.

## Verifying accuracy

The engine is checked against **Jagannatha Hora** reference charts. See [docs/GOLDEN_CHARTS.md](docs/GOLDEN_CHARTS.md)
for the step-by-step fill-in instructions. Until expected values are entered, those tests show as _skipped_.

## Project layout

```
src/engine/   pure calculation code (no React, no clock, no logging)
src/data/     astrology tables as JSON, each with reviewStatus
src/i18n/     ta.json, en.json, tanglish.json, glossary.json, t()
src/ui/       React pages and components
scripts/      build-places.ts (GeoNames → public/places/places.json)
tests/unit/   unit tests
tests/golden/ reference births + runner
docs/         decisions, review checklist, engine notes, conventions
```

## Privacy

All calculation and place search run locally. Nothing is stored, sent or logged; a page refresh clears
everything. Only the chosen language may be remembered (`REMEMBER_LANGUAGE` in `src/ui/config.ts`).

## Licence and credits

Jathaga Kannadi is licensed under the **GNU AGPL v3** ([LICENSE](LICENSE)).

- **Swiss Ephemeris** © Astrodienst AG, used under the AGPL via [swisseph-wasm](https://www.npmjs.com/package/swisseph-wasm). _Swiss Ephemeris Inside._
- **GeoNames** place data (www.geonames.org), CC-BY 4.0.
- **Noto Sans Tamil** and **Inter** fonts, SIL Open Font License.
- **React**, **Luxon** (MIT); **IANA tz database** (public domain).
