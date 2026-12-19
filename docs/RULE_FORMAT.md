# Prediction rule format

Prediction rules live in `src/rules/predictions/*.json`, each file a JSON **list** of rules. They contain no
code. Every rule file is checked by `src/rules/engine/schema.ts` in the tests and before every build
(`npm run validate:rules`), so a broken rule can never reach the site.

## A rule

```json
{
  "id": "SPOUSE-AGE-SAT-7H",
  "topic": "spouse.ageGap",
  "when": {
    "any": [
      { "planet": "Saturn", "inHouse": 7, "from": "lagna" },
      { "planet": "Saturn", "aspectsHouse": 7, "from": "lagna" },
      { "planet": "Saturn", "conjunct": "lordOf:7" }
    ]
  },
  "effect": { "ageGap": "older", "weight": 3 },
  "strengthModifiers": ["dignity:Saturn"],
  "source": "Phaladeepika – 7th house chapter (verify)",
  "reviewStatus": "pending",
  "textKey": "pred.spouse.age.saturn7"
}
```

| Field               | Meaning                                                                                 |
| ------------------- | --------------------------------------------------------------------------------------- |
| `id`                | Unique; letters, digits, dots, hyphens.                                                 |
| `topic`             | Dotted camelCase, e.g. `spouse.ageGap`. All rules of a topic are evaluated together.    |
| `when`              | The condition (below).                                                                  |
| `effect`            | Exactly one `"dimension": "value"` pair plus a positive `weight`.                       |
| `strengthModifiers` | Optional: `dignity:X`, `combust:X`, `shadbala:X`, where X is a planet or `lordOf:N`.    |
| `source`            | The classical text, chapter and verse – or "to be supplied by reviewer".                |
| `reviewStatus`      | `pending`, `reviewed` or `rejected` (rejected rules are ignored).                       |
| `textKey`           | The sentence shown to the user; must exist in `en.json`, `ta.json` and `tanglish.json`. |

## Conditions

Combine with `{ "all": [...] }`, `{ "any": [...] }` and `{ "not": {...} }`.

A **planet test** names `planet` and exactly one test. `planet` may be a planet (`"Saturn"`), `"Lagna"`, or a
house lord counted from the lagna (`"lordOf:7"`). Add `"from": "moon"` or `"venus"` to count houses from
there instead of the lagna.

| Test                                          | Example             | True when                                                                                      |
| --------------------------------------------- | ------------------- | ---------------------------------------------------------------------------------------------- |
| `inHouse`                                     | `7` or `[6, 8, 12]` | the planet is in that house (whole sign)                                                       |
| `inRasi`                                      | `6`                 | in that rasi (0 = Mesham … 11 = Meenam)                                                        |
| `aspectsHouse`                                | `7`                 | the planet aspects that house by its own aspects (all 7th; Mars 4/8; Jupiter 5/9; Saturn 3/10) |
| `aspectedBy`                                  | `"Saturn"`          | the planet is aspected by the other                                                            |
| `conjunct`                                    | `"lordOf:7"`        | both are in the same rasi (a planet is never conjunct itself)                                  |
| `ownSign` / `exalted` / `debilitated`         | `true`              | dignity (`ownSign` includes moolatrikona)                                                      |
| `retrograde` / `combust`                      | `true`              | as shown in the planet table                                                                   |
| `nakshatra`                                   | `[18]`              | in that star (0 = Aswini … 26 = Revathi)                                                       |
| `navamsaRasi`                                 | `4`                 | in that rasi in the navamsam                                                                   |
| `kendraFrom` / `trikonaFrom` / `dusthanaFrom` | `"Moon"`            | in 1/4/7/10, 1/5/9 or 6/8/12 counted from that point                                           |
| `degreeRange`                                 | `[0, 1]`            | degrees within its sign, from ≤ d < to                                                         |

The lagna accepts only `inRasi`, `nakshatra`, `navamsaRasi` and `degreeRange`.

A **house test**: `{ "house": 7, "aspectedBy": "Jupiter" }` or `{ "house": 7, "occupiedBy": "lordOf:1" }`.

## How results are worked out (`src/rules/engine/evaluator.ts`)

1. Every rule of the topic is checked. Each check records a **fact** about the chart ("Saturn is in house 10
   from the lagnam (Dhanusu)") – the "Why?" panel shows these, for rules that applied and for those that did not.
2. A rule that applies scores **weight × modifiers**: dignity (exalted ×1.5 … debilitated ×0.6), combust ×0.7,
   Shadbala ratio limited to ×0.5–×1.5 (from Phase 3 step 4). Factors are in `src/rules/engine/config.json`.
3. Scores of the same value add up. Values listed as **opposites** in `config.json` (e.g. older ↔ younger)
   are subtracted from each other.
4. The leading value is graded **strong** (net ≥ 6), **moderate** (≥ 3), **mild**, or **mixed** when the
   opposite reaches 60% of it.

## Every rule needs

- a test chart where it applies and one where it does not;
- its sentence in all three languages;
- a source, even if only "to be supplied by reviewer".
