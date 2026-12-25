# Review checklist

Everything here is **reviewStatus: pending** until a named reviewer signs it off. Tick and initial.

## Astrology data (`src/data/*.json`) – astrologer

- [ ] `rasis.json` – lord, modality (chara/sthira/ubhaya), element for all 12
- [ ] `nakshatras.json` – Vimshottari order (Ketu → Mercury) and years (7, 20, 6, 10, 7, 18, 16, 19, 17)
- [ ] `planets.json` – exaltation degrees and ranges, debilitation, moolatrikona ranges, own signs (see DECISIONS D13)
- [ ] `planets.json` – natural friendships (BPHS ch. 3)
- [ ] `planets.json` – combustion limits (D14)
- [ ] `planets.json` – aspects: all 7th; Mars 4/8; Jupiter 5/9; Saturn 3/10; Rahu/Ketu special off (D12)
- [ ] `panchangamTables.json` – Rahu kalam / Yamagandam / Kuligai part per weekday
- [ ] `panchangamTables.json` – karanam sequence (fixed Kimstughna at half-thithi 0; Shakuni, Chatushpada, Naga at 57–59)
- [ ] `panchangamTables.json` – ruthu per Tamil month (D16)
- [ ] `tamilYears.json` – Prabhava = 1987 cycle anchor
- [ ] Tamil month day-1 rule (D8); check Margazhi 2023 (engine says 14 Jan 2024 is Margazhi 30) against a printed panchangam
- [ ] Sunrise definition (D7)

## Language – native Tamil speaker

- [ ] `src/i18n/ta.json` – every key listed in `_review` (machine-drafted)
- [ ] `src/i18n/glossary.json` – Tamil spellings of planets, rasis, nakshatras, thithis, yogams, karanams, months, 60 years
- [ ] Disclaimer wording in Tamil
- [ ] Chart short forms: சூ சந் செ பு கு சு ச ரா கே, ல for lagnam, (வ) for retrograde

## Language – Tanglish

- [ ] `src/i18n/tanglish.json` and glossary `tanglish` entries follow docs/TANGLISH.md

## Accuracy

- [ ] All 21 golden charts filled from JHora (docs/GOLDEN_CHARTS.md) and passing
- [ ] Time-zone offsets in golden files confirmed for Jaffna 1978, Colombo 1997, Kuala Lumpur 1975, Singapore 1968, Madurai 1942

## Release

- [x] `SOURCE_URL` set to the public repository
- [ ] Privacy text matches behaviour (no storage except language, no network calls except own static files)

## Porutham (Phase 2) – astrologer

- [ ] `src/data/nakshatras.json` – ganam, yoni (animal and sex), rajju group and vedhai pairs for all 27 stars
- [ ] `src/rules/porutham/tables.json` – Dinam, Ganam, Mahendram, Stree Deergham, Yoni, Rasi, Rasi Athipathi, Vasiyam (DECISIONS P1–P6)
- [ ] Same-star (eka nakshatram) lists – to be supplied (P7)
- [ ] Verdict bands (P8)
- [ ] Go through `docs/PORUTHAM_SHEET.md` / `docs/porutham-27x27.csv` and mark any pair you disagree with
- [ ] 10 real couples already matched by an astrologer, compared with the app

## Doshams (Phase 2) – astrologer

- [ ] `src/rules/doshams/sevvai.json` – houses, references, each cancellation and whether it is enabled (S1)
- [ ] `rahuKetu.json` – houses; supply a cancellation list (S2)
- [ ] `kalaSarpa.json` – type names by Rahu's house, one-planet-outside rule (S3)
- [ ] `nakshatraDosham.json` – which padas apply for Moolam, Ayilyam, Kettai; whether it applies to men (S4)
- [ ] `gandanta.json` – zone width (S5)
- [ ] `pitru.json` – narrow the definition (currently broad) (S6)
- [ ] `grahana.json`, `guruChandala.json`, `brahmahathi.json`, `sani.json` (S7–S10)

## Yogams (Phase 2) – astrologer

- [ ] Strength rule (strong / medium / weak) (Y intro)
- [ ] `gajakesari.json`, `panchaMahapurusha.json` – also count from the Moon? (Y1, Y2)
- [ ] `budhaAditya.json`, `chandraMangala.json` – conditions; include mutual aspect? (Y3, Y4)
- [ ] `raja.json`, `dhana.json` – houses, link types, yogakaraka, lagna lord in Dhana (Y5, Y6)
- [ ] `neechaBhanga.json` – which conditions count (Y7)
- [ ] `viparita.json`, `kemadruma.json` – cancellations (Y8, Y9)
- [ ] Tamil wording of every "traditional meaning" line (`yogam.*.effect`)

## PDF (Phase 2) – owner

- [ ] Save a jathagam and a porutham PDF in Chrome, Safari and Firefox, each in Tamil, English and Tanglish; check Tamil letters, page breaks, footer and page numbers (R4)
- [ ] File name uses the birth date – keep, or use today's date? (R2)

## Rule engine (Phase 3) – astrologer

- [ ] Strength factors and combustion penalty (E1)
- [ ] Grade thresholds and the "mixed" rule (E2)
- [ ] Should conjunction need a degree orb? (E4)
- [ ] Which afflictions should reduce a rule's weight, and by how much? (E5)

## Kalathra and Punarphoo (Phase 3) – astrologer

- [ ] `kalathra.json` – malefic list, targets, aspect = partial, own-lord exception; narrow the definition; cancellations (S12)
- [ ] Mars as an extra karaka for female charts? (decision 7)
- [ ] `punarphoo.json` – should Saturn's 3rd/10th aspect on the Moon count? Cancellations? (S13)

## KP (Phase 3) – KP astrologer

- [ ] Compare the cusp and planet sub-lords of 2–3 charts with KP software (e.g. KP Star One / JHora KP mode) (K1, K2)
- [ ] Rahu/Ketu as agents – add? (K4)
- [ ] `src/rules/kp/marriage.json`: which significator levels count – all four, or A and B only? (K5, K6)
- [ ] Age range 18–45, and must all three of dasa/bhukti/antharam signify 2/7/11? (K6)

## Strength (Phase 3)

- [ ] Check every row of `src/data/ashtakavarga.json` against BPHS / JHora; compare one chart's BAV and SAV with JHora (B1)
- [ ] Should Trikona/Ekadhipatya reductions (shodhana) be shown? (B1)
- [ ] SAV threshold 28 (B2)
- [ ] Bhava chart: Sripati, or another method (e.g. KP Placidus / equal from lagna)? Compare with JHora's bhava chalit (B3)

## Predictions (Phase 3) – astrologer

- [ ] Personality texts: `pred.rasiNature.*`, `pred.starNature.*`, `pred.planetInLagna.*`, `pred.lagnaLord.*` (P2)
- [ ] Spouse factor weights in `src/rules/predictions/spouse.json` (P3)
- [ ] Planet trait table `src/rules/predictions/tables/planetTraits.json` – each planet's complexion, build, height, features, character (P3)
- [ ] Age-gap rules and bands `tables/ageGapBands.json` (P4)
- [ ] Marriage timing `tables/marriageTiming.json`: karakas, both lords required, transit points, top 3 (P5)
- [ ] Compare the windows of 3–5 charts whose marriage dates are known (with consent)
- [ ] Native Tamil review of all `pred.*` strings

## How to use the review sheet

1. Open a chart, choose the language the astrologer reads, press **Review sheet for astrologers** and save or print the PDF.
2. Give it to the astrologer (no name is printed). Ask them to fill in the reviewer block, including their method and ayanamsa.
3. For every "Disagree", change the rule or table named in grey under the item, set its `reviewStatus` to `"reviewed"` (or `"rejected"`) and add the reviewer's source to its `source` field.

## Life story and life areas – astrologer

- [ ] Area houses and karakas, especially father (9th or 10th?) (L1)
- [ ] Area rule weights in `src/rules/predictions/lifeAreas.json`; the upachaya exception (L2)
- [ ] Field table `tables/fields.json` and the Phaladeepika career rule (L3)
- [ ] Dasa judgement weights `tables/dasaQuality.json` (L5, L6)
- [ ] Check the "Life story by dasa" rows of the review sheet against what really happened in the past periods of 3–5 known lives
- [ ] Native Tamil review of all `life.*`, `pred.area.*`, `pred.field.*` strings
- [ ] New areas – property, children, health (6th/8th lord rules), travel abroad indicators and weights (L7, L8)
- [ ] Temperament weights and the sign-dosha table (L10); appearance factors (L11)
- [ ] Read every detailed paragraph (`pred.*Detail.*`, `temp.detail.*`) in all three languages for accuracy and tone (L12)

## Gochara – astrologer

- [ ] Good and vedha house table, Rahu/Ketu using Saturn's houses, vipareeta vedha (G2)
- [ ] Ashtakavarga support thresholds (G3)
- [ ] Saturn period naming and the 1.5-year joining of retrograde returns (G4); check past Saturn phase dates against JHora for 3 charts
- [ ] Check the "Gochara" rows of the review sheet (past Saturn phases) against what really happened in 3–5 known lives
- [ ] Native Tamil review of all `gochara.*` strings, especially the 108 results (G5)

## Rasi palan – astrologer

- [ ] Planet weights and status values for daily / monthly / yearly palan (P3); the tertile cut-offs (P4)
- [ ] Should daily palan be read at sunrise (P2), and should a chandrashtamam day always be "Needs care"?
- [ ] Compare a month of daily verdicts for 2–3 rasis with a trusted Tamil panchangam's rasi palan
- [ ] Native Tamil review of all `palan.*` strings

## Other dasas – astrologer

- [ ] Compare Yogini, Ashtottari and Chara (K.N. Rao) dates with JHora for 3 charts, including one with Rahu or Ketu ruling Kumbham/Viruchigam (D1–D4)
- [ ] Chara dasa: the +1 / −1 exaltation adjustment and the dual-lord rules (D4); the antardasa order (D5)
- [ ] Ashtottari applicability wording (D2)
- [ ] Native Tamil review of `dasa.*` and `yogini.*` strings

## Divisional charts – astrologer

- [ ] Compare the "All divisional charts" table with JHora (Parashari vargas) for 2 charts (W1)
- [ ] Should any other variant (e.g. Parivritti drekkana, Jagannatha hora) be offered? (W2)
- [ ] Native Tamil review of `varga.*` strings

## Guidance tab (owner's methodology document)

- [ ] Check each rule in src/rules/predictions/guidance.ts against the document, and confirm every item in tables/guidance.json `openChoices`.
- [ ] Native Tamil review of all `guide.*` texts.
- [ ] Porutham: confirm the document's pass rules and verdict bands (DECISIONS M2–M4) with the astrologer.
- [ ] Good days: compare a month of results with a printed panchangam (thithi, star, Rahu kalam) and confirm the checks in goodDays.json.

## Matching beyond the star porutham (owner's methodology document)

- [ ] Overlay rules: which planets count for a natural fit, and whether the 4th/8th Moon and 5° Mars orbs are right.
- [ ] Ezharai Sani overlap: should a shared period be flagged even when only the first or last phase overlaps?
- [ ] Style-fit wording for each pair of Moon elements.
- [ ] "What a partner may like": add the lagna and 7th-house reading the document describes, or keep Venus and Moon only.
- [ ] Tamil and Tanglish wording of the new paragraphs in the Predictions, Guidance and matching pages (native-speaker review).

## Porutham after the owner's guidebook – astrologer

These replace the earlier porutham items about pass rules and verdict bands.

- [ ] Bhavam judgement: is the marking of the four sides right? (DECISIONS G8)
- [ ] What should the answer be for one serious warning with mixed charts? (G9)
- [ ] Which warnings are serious, and how much higher may the groom's malefic total be? (G10, G11)
- [ ] Sevvai general exceptions apply only with a strong 7th: confirm (G6)
- [ ] Check the porutham tables against a printed panchangam (G2, G3)
- [ ] Native Tamil review of the new `porutham.*` texts

## Chart judgement after the owner's guidebook – astrologer

- [ ] Lordship table for all twelve lagnams (DECISIONS C1)
- [ ] How planet strength steps add up, and the house marking (C10, C11, G8)
- [ ] Kalathra dosham as defined shows in most charts: is that intended? (C6)
- [ ] One-way Saturn aspect as Punarphoo, and Guru Chandala with Ketu (C7)
- [ ] Which padas of Ayilyam and Kettai should be flagged (C8)
- [ ] Adhi, Viparita, Saraswathi and Lakshmi conditions (C12)
- [ ] Native Tamil review of the new `judge.*`, `yogam.*` and `dosham.*` texts

## Thirumana Porutham guidebook (23 Dec 2026) – astrologer

- [ ] Confirm our readings P8–P18 in `docs/DECISIONS.md`
- [ ] `src/rules/porutham/chart.json` – warning weights and answer limits
- [ ] `src/rules/porutham/muhurtham.json` – wedding months, stars, thithis and lagnam rules against a printed panchangam
- [ ] Milk tree group (`src/data/nakshatras.json`, P17)
- [ ] Native Tamil review of the plain-words result, warnings and wedding-date texts

## Guidebooks, re-checked copies (24 Dec 2026) – astrologer

- [ ] Confirm our readings B4–B9 in `docs/DECISIONS.md`
- [ ] Panchangam: Mandhi, soonya rasi, naming letters, Gowri and horai against a printed panchangam
- [ ] `src/rules/muhurtham/goodDays.json` – the good-day checks
- [ ] Native Tamil review of the `story.*` texts, the rewritten `pred.*` paragraphs and the new panchangam labels

## The Complete Guide (25 Dec 2026) – astrologer

Items above about removed features no longer apply.

- [ ] Confirm our readings G7–G10 in `docs/DECISIONS.md`
- [ ] `src/rules/reading/reading.json` – topic places and dasa scoring
- [ ] Native Tamil review of the `reading.*`, `ref.*`, `home.*`, `story.*` and `pariharam.*` wording
