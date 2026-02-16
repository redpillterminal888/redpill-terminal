# AI Synthesis Package

## Responsibility
- Descriptive summaries derived from verified data series.
- Enforced traceability back to series IDs and data points.
- Guardrails to prevent predictive or advisory language.

## V1 Descriptive Summary Behavior
- Input: one canonical `series_payload` (raw, normalized, or composite) for the provided data window.
- Output: 1–3 short sentences using neutral factual language.
- Allowed verbs only: `increased`, `decreased`, `remained stable`, `fluctuated`.
- No predictions, recommendations, signals, or comparative judgments.
- No forward-looking language.

## Composite handling
- For composite payloads, one sentence is generated per source series (up to `maxSentences`).
- Each sentence references the exact `canonical_series_id` and observed start/end values in the provided window.

## Run example (from local JSON payload)
```bash
npm --workspace packages/ai-synthesis run summary:from-file
```

Optional input file path:
```bash
npm --workspace packages/ai-synthesis run summary:from-file -- ./packages/normalization/data/composite-fed-ust-monthly.json
```

## Boundaries
- No data ingestion or storage logic.
- No analytics ownership.
- No UI code.
