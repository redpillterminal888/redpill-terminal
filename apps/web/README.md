# Web App

## Responsibility
- Read-only dashboards for macro, liquidity, and balance sheet views.
- Consumes the API and renders neutral, compliance-first UI.

## V1 Scope (Frozen at v1.0.0)
- Single HTML page only.
- Fetches available composite series from `GET /catalog`.
- Allows selecting one composite canonical series.
- Fetches latest composite snapshot via `GET /series/:canonical_series_id/latest`.
- Displays:
  - composite canonical series id
  - frequency
  - source series IDs
  - client-side time window selector (`last 12`, `last 24`, `last 60`, `all`)
  - descriptive-only text block labeled `Descriptive summary (AI-generated) [V1]`
  - side-by-side observations in a table labeled as V1 (date + one column per source series)
  - export links labeled `Download CSV (V1)` and `Download JSON (V1)`
- No analytics, AI synthesis, or interpretive text.

## V1 Freeze Note
- UI behavior described here is frozen at V1.0.0 for compliance and integration stability.
- Any new interactive behavior must be delivered in V2 without changing V1 behavior.

## Limitations
- No authentication or pagination.
- No charts library; table-only display.
- Assumes the API is available at `http://localhost:4000`.
- Time-window selection controls table display and export URLs so downloaded files reflect the selected window.
- AI summary output is descriptive-only and read-only (no predictions, signals, or recommendations).

## Boundaries
- No data fetching logic beyond API calls.
- No analytics or AI logic.
- No write operations.

## Run (Placeholder)
```bash
npm run start:web
```
