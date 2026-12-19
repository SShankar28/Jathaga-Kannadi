# Golden charts – how to fill them in

Each file in `tests/golden/` is one reference birth. The `expected` section starts as `TODO_FROM_JHORA`.
You copy values from **Jagannatha Hora (JHora)**; `npm test` then compares the app with them.
Never fill in values from this app, from memory or from another program – the whole point is an independent check.

## 1. Set JHora up once

In JHora's calculation preferences (menu names differ between versions):

| Setting              | Value                                                                                                                                         |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Ayanamsa             | **Lahiri (Chitrapaksha)**                                                                                                                     |
| Rahu/Ketu            | **Mean** nodes                                                                                                                                |
| Year length for dasa | **365.25 days** (or note what you used)                                                                                                       |
| Sunrise              | **Centre of disc, no refraction** – if your JHora version has a different default, write down which one, and tell the developer (decision D7) |

## 2. For each file

1. Open the `.json`. The `enterInJhora` block has exactly what to type: date, 24-hour time, **UTC offset**, latitude, longitude.
   - In JHora's birth-data dialog, type the time zone as the offset given (e.g. `+05:30` → 5:30 East), not a city's zone.
   - Latitude/longitude are decimal degrees; JHora wants degrees-minutes – convert (e.g. 13.0878 N = 13° 05′ 16″ N).
   - If the offset looks wrong to you for that place and year, stop and tell the developer.
2. From JHora's main chart screen, copy longitudes exactly as JHora prints them, e.g. `3 Pi 45' 36.12"`:
   - `expected.ayanamsa` – shown at the top of the chart information (e.g. `23-43-24.04`)
   - `expected.lagna`
   - `expected.planets.Sun` … `expected.planets.Ketu`
   - Rasi, nakshatra, pada and navamsa are worked out from these automatically – no need to enter them.
3. `expected.mercuryRetrograde`: `true` or `false` (JHora marks retrograde planets with "R").
4. From JHora's _Panchanga_ panel:
   - `vaaram`: weekday name in English (e.g. `Wednesday`). Use the weekday JHora shows for the Hindu (sunrise-to-sunrise) day, which is what this app shows.
   - `thithi`: as printed, with paksha, e.g. `Krishna Tritiya`, or `Purnima` / `Amavasya`.
   - `nakshatram`, `yogam`, `karanam`: names as printed (common spellings are recognised).
   - `sunrise`: local time `HH:MM:SS` (24-hour).
   - If a name is rejected, use its number from the tables below.
5. From JHora's _Vimsottari dasa_ list, copy each mahadasa start date as `YYYY-MM-DD` into `expected.dasaStarts`.
   For the dasa running at birth, enter its **theoretical** start (before birth), which JHora shows.
6. Save, then run `npm test`. A filled birth either passes or prints each difference, e.g.
   `Moon: ours 183.21°, JHora 183.24° (off by 1.80′)`.

You can fill a file partly – any field still `TODO_FROM_JHORA` is skipped.

## Pass criteria

- longitudes within 1′ (ayanamsa within 1″)
- identical rasi, nakshatra, pada and navamsa
- identical vaaram, thithi, nakshatram, yogam, karanam; sunrise within 1 minute
- dasa start dates within 1 day

## Number tables (only if a name isn't recognised)

- **Thithi** 1–30: 1–15 Shukla Pratipada … Purnima (15); 16–30 Krishna Pratipada … Amavasya (30).
- **Nakshatram** 1–27: 1 Ashwini, 2 Bharani, 3 Krittika, 4 Rohini, 5 Mrigashira, 6 Ardra, 7 Punarvasu, 8 Pushya, 9 Ashlesha,
  10 Magha, 11 Purva Phalguni, 12 Uttara Phalguni, 13 Hasta, 14 Chitra, 15 Swati, 16 Vishakha, 17 Anuradha, 18 Jyeshtha,
  19 Mula, 20 Purva Ashadha, 21 Uttara Ashadha, 22 Shravana, 23 Dhanishta, 24 Shatabhisha, 25 Purva Bhadrapada,
  26 Uttara Bhadrapada, 27 Revati.
- **Yogam** 1–27: Vishkambha, Priti, Ayushman, Saubhagya, Shobhana, Atiganda, Sukarma, Dhriti, Shula, Ganda, Vriddhi, Dhruva,
  Vyaghata, Harshana, Vajra, Siddhi, Vyatipata, Variyan, Parigha, Shiva, Siddha, Sadhya, Shubha, Shukla, Brahma, Indra, Vaidhriti.
- **Karanam** 1–11: Bava, Balava, Kaulava, Taitila, Gara, Vanija, Vishti, Shakuni, Chatushpada, Naga, Kimstughna.

## The 21 births

Chennai 1990 · Madurai 1985 · Coimbatore 2001 · Jaffna 1978 · Colombo 1997 (UTC+6 era) · Kuala Lumpur 1975 and 1995 ·
Singapore 1968 · Mumbai 1972 · Delhi 1964 · London (BST) 1999 · New York (EDT) 2010 · Toronto 1988 · Sydney 2015 ·
Dubai 2012 · Madurai 1942 (war time, pre-1950) · Chennai 10 minutes before sunrise · near midnight ·
Moon ~3′ from a nakshatra boundary · lagna ~1′ from a sign boundary · retrograde Mercury.

The edge-case times were chosen with the engine (only to find a suitable minute). If JHora disagrees by a hair on
the boundary cases, that is exactly what they are for – report it rather than adjusting either value.
