# Rule format (draft for Phase 2–3)

Phase 1 has no prediction rules. This is the proposed format, so the owner can comment before Phase 2.
Pending decision D3 (`textKey` vs inline `text`).

```json
{
  "id": "yogam.gajakesari",
  "category": "yogam",
  "source": "<classical text, chapter, verse – filled by reviewer>",
  "reviewStatus": "pending",
  "when": { "all": [{ "kendraFrom": { "planet": "Jupiter", "from": "Moon" } }] },
  "textKey": "rule.yogam.gajakesari",
  "strength": "medium"
}
```

- `id` unique, dotted. `source` names the classical text and verse.
- `when` is a small declarative condition tree (`all` / `any` / `not` plus named predicates implemented and
  unit-tested in `src/rules/predicates.ts`). No code in JSON.
- `textKey` points into `ta.json`, `en.json`, `tanglish.json` (keeps every user-visible string in one place).
- Every rule needs a test chart where it fires and one where it doesn't.
