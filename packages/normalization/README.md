# Normalization Package

## Responsibility
- Canonical series identifiers and metadata.
- Unit normalization and frequency alignment.
- Deterministic transforms with full traceability metadata.

## V1 Normalization Layer

### Input
- Raw canonical series payload (from storage snapshot `series_payload`).

### Output
- Normalized canonical series payload with:
  - aligned frequency
  - normalized units
  - preserved original provenance and observations
  - explicit `normalization_metadata`

### Deterministic rules (V1)
1. **Frequency alignment (Daily/Weekly -> Monthly)**
   - Rule: keep the latest observation date in each calendar month.
   - Metadata key: `normalization_metadata.frequency_alignment.rule = "latest_observation_in_calendar_month"`

2. **Unit normalization**
   - Rule: apply explicit scale factor only.
   - Examples used in V1 runners:
     - `Millions of Dollars -> Billions of Dollars` via `scale_factor = 0.001`.
     - `Dollars -> Trillions of Dollars` via `scale_factor = 0.000000000001`.
   - Metadata key: `normalization_metadata.unit_normalization.formula`

## Storage behavior
- Normalized output is stored through existing `createJsonStorage` in `packages/storage`.
- No overwrites: each normalized run writes a new immutable snapshot revision.

## Run V1 normalization examples
```bash
npm --workspace packages/normalization run normalize:fed-walcl
npm --workspace packages/normalization run normalize:us-treasury-debt
npm --workspace packages/normalization run build:composite-fed-ust
```

These commands:
- read latest source snapshots from storage,
- normalize them to monthly + scaled units,
- store normalized snapshots in storage,
- build and store a composite monthly series using exact-date alignment,
- write JSON outputs under `packages/normalization/data/`.

## Normalized and composite series produced
- `FED.WALCL.TOTAL_ASSETS.MONTHLY.BILLIONS_USD`
- `UST.DEBT_TO_PENNY.TOTAL_PUBLIC_DEBT_OUTSTANDING.MONTHLY.TRILLIONS_USD`
- `COMPOSITE.FED_WALCL_AND_UST_DEBT.MONTHLY` (side-by-side values only, no calculations)

## Boundaries
- No ingestion adapters.
- No analytics or AI synthesis.
- No UI code.


## Composite builder behavior (V1)
- Input: a list of normalized canonical series IDs.
- Loads latest snapshots from storage for each source series.
- Aligns observations by exact calendar date intersection.
- Produces side-by-side values by date without calculations or derived metrics.
- Stores the composite series as an immutable snapshot using existing storage abstraction.

## Composite registry (metadata only)
- File: `packages/normalization/composite-registry.json`
- Purpose: static list of available composite canonical series for API/UI discovery.
- Contains only descriptive metadata (no logic, no storage coupling).
