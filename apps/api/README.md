# API App

## Responsibility
- Exposes read-only endpoints for dashboard consumption.
- Orchestrates requests across ingestion, normalization, storage, analytics, and AI synthesis packages.
- Contains minimal wiring only; core logic lives in packages.

## Endpoints (V1 Frozen)
- `[V1] GET /series/:canonical_series_id/latest`
  - Returns the most recent snapshot for the series.
- `[V1] GET /series/:canonical_series_id/history`
  - Returns all snapshots in revision order.
- `[V1] GET /series/:canonical_series_id/summary`
  - Returns descriptive-only AI summary sentences for the latest snapshot in an optional time window (`12 | 24 | 60 | all`).
- `[V1] GET /series/:canonical_series_id/export.csv`
  - Returns CSV export of the latest snapshot payload observations filtered by optional `time_window` (`12 | 24 | 60 | all`).
- `[V1] GET /series/:canonical_series_id/export.json`
  - Returns canonical JSON payload export with observations filtered by optional `time_window` (`12 | 24 | 60 | all`).
- `[V1] GET /catalog`
  - Returns static discovery metadata for raw, normalized, and composite series.

## V1 Freeze Note
- API behavior in this document is frozen at V1.0.0.
- Any net-new endpoint or response-shape change must be introduced as V2.


## V2 Endpoints
- `GET /v2/series/:canonical_series_id/analytics`
  - Returns derived V2 analytics payload for a single canonical series using method `delta.mom_yoy.v1`.
  - Query param: optional `time_window` (`12 | 24 | 60 | all`), default `all`.
  - Reads latest V1 snapshot only (read-only), applies time-window filtering, and returns deterministic MoM/YoY deltas.

### V2 Analytics Response (Example)
```json
{
  "v2_metadata": {
    "version": "v2.0.0-alpha",
    "method": "delta.mom_yoy.v1",
    "generated_at": "2026-02-10T20:00:00.000Z"
  },
  "derived_from": {
    "canonical_series_id": "FED.WALCL.TOTAL_ASSETS.MONTHLY.BILLIONS_USD",
    "time_window": "24"
  },
  "assumptions": {
    "lookback_method": "index-based lookback using filtered observations (MoM=1 step, YoY=12 steps)",
    "missing_data_handling": "If current or prior observation value is missing/non-numeric, delta fields are null. Percent deltas are null when prior value is 0.",
    "ordering": "Observations are processed in payload order and assumed chronological."
  },
  "deltas": [
    {
      "date": "2024-01-31",
      "value": 8112.3457,
      "mom_absolute": null,
      "mom_percent": null,
      "yoy_absolute": null,
      "yoy_percent": null
    }
  ]
}
```

### V2 Error Shape
V2 errors are intentionally distinct from V1 errors:
```json
{
  "v2_error": {
    "code": "invalid_time_window",
    "message": "Invalid time_window. Expected one of: 12, 24, 60, all."
  },
  "request_context": {
    "canonical_series_id": "FED.WALCL.TOTAL_ASSETS"
  }
}
```

## Example Responses

## V1 Canonical Series IDs (Local Dev)
- `FED.WALCL.TOTAL_ASSETS`
- `UST.DEBT_TO_PENNY.TOTAL_PUBLIC_DEBT_OUTSTANDING`
- `FED.WALCL.TOTAL_ASSETS.MONTHLY.BILLIONS_USD` (after running normalization)
- `UST.DEBT_TO_PENNY.TOTAL_PUBLIC_DEBT_OUTSTANDING.MONTHLY.TRILLIONS_USD` (after running normalization)
- `COMPOSITE.FED_WALCL_AND_UST_DEBT.MONTHLY` (after running composite builder)


### Catalog
```json
{
  "raw_series": [
    {
      "canonical_series_id": "FED.WALCL.TOTAL_ASSETS",
      "frequency": "Weekly",
      "label": "Federal Reserve total assets"
    }
  ],
  "normalized_series": [
    {
      "canonical_series_id": "FED.WALCL.TOTAL_ASSETS.MONTHLY.BILLIONS_USD",
      "frequency": "Monthly",
      "label": "Federal Reserve total assets, monthly, billions of U.S. dollars"
    }
  ],
  "composite_series": [
    {
      "canonical_series_id": "COMPOSITE.FED_WALCL_AND_UST_DEBT.MONTHLY",
      "frequency": "Monthly",
      "label": "Side-by-side monthly observations for normalized Federal Reserve total assets and normalized U.S. Treasury total public debt outstanding."
    }
  ]
}
```

### Summary
```json
{
  "canonical_series_id": "COMPOSITE.FED_WALCL_AND_UST_DEBT.MONTHLY",
  "time_window": "24",
  "sentences": [
    "FED.WALCL.TOTAL_ASSETS.MONTHLY.BILLIONS_USD increased from 8,112.3457 on 2024-01-24 to 8,200 on 2025-12-24.",
    "UST.DEBT_TO_PENNY.TOTAL_PUBLIC_DEBT_OUTSTANDING.MONTHLY.TRILLIONS_USD increased from 34.1245 on 2024-01-24 to 35.2 on 2025-12-24."
  ],
  "trace": {
    "observation_count": 24,
    "start_date": "2024-01-24",
    "end_date": "2025-12-24"
  }
}
```


### Export CSV
```csv
date,FED.WALCL.TOTAL_ASSETS.MONTHLY.BILLIONS_USD,UST.DEBT_TO_PENNY.TOTAL_PUBLIC_DEBT_OUTSTANDING.MONTHLY.TRILLIONS_USD
2024-01-31,8112.3457,34.1245
2024-02-29,8120.1123,34.2001
```

### Export JSON
```json
{
  "canonical_series_id": "COMPOSITE.FED_WALCL_AND_UST_DEBT.MONTHLY",
  "series_type": "composite",
  "frequency": "Monthly",
  "source_series_references": [
    { "canonical_series_id": "FED.WALCL.TOTAL_ASSETS.MONTHLY.BILLIONS_USD" },
    { "canonical_series_id": "UST.DEBT_TO_PENNY.TOTAL_PUBLIC_DEBT_OUTSTANDING.MONTHLY.TRILLIONS_USD" }
  ],
  "observations": [
    {
      "date": "2024-01-31",
      "values": [
        { "canonical_series_id": "FED.WALCL.TOTAL_ASSETS.MONTHLY.BILLIONS_USD", "value": 8112.3457 },
        { "canonical_series_id": "UST.DEBT_TO_PENNY.TOTAL_PUBLIC_DEBT_OUTSTANDING.MONTHLY.TRILLIONS_USD", "value": 34.1245 }
      ]
    }
  ]
}
```

### Latest
```json
{
  "canonical_series_id": "FED.WALCL.TOTAL_ASSETS",
  "latest_snapshot": {
    "canonical_series_id": "FED.WALCL.TOTAL_ASSETS",
    "revision_id": "rev-0002",
    "revision_number": 2,
    "stored_at": "2024-02-06T00:00:00Z",
    "series_payload": {
      "canonical_series_id": "FED.WALCL.TOTAL_ASSETS",
      "series_type": "raw",
      "frequency": "Weekly",
      "units": "Millions of Dollars",
      "source": {
        "provider": "FED",
        "source_series_id": "WALCL",
        "source_url": "https://fred.stlouisfed.org/graph/fredgraph.csv?id=WALCL"
      },
      "observations": [
        {
          "date": "2024-01-24",
          "value": 8119999.99,
          "revision": {
            "revision_id": "rev-0002",
            "revision_number": 2,
            "revision_type": "revised",
            "released_at": "2024-02-05T14:30:00Z",
            "supersedes_revision_id": "rev-0001"
          },
          "provenance": {
            "source_url": "https://fred.stlouisfed.org/graph/fredgraph.csv?id=WALCL",
            "retrieved_at": "2024-02-06T00:00:00Z",
            "source_series_id": "WALCL",
            "release_id": "H.4.1",
            "checksum": "sha256:example"
          }
        }
      ]
    }
  }
}
```

### History
```json
{
  "canonical_series_id": "FED.WALCL.TOTAL_ASSETS",
  "snapshots": [
    {
      "canonical_series_id": "FED.WALCL.TOTAL_ASSETS",
      "revision_id": "rev-0001",
      "revision_number": 1,
      "stored_at": "2024-02-01T00:00:00Z",
      "series_payload": {
        "canonical_series_id": "FED.WALCL.TOTAL_ASSETS",
        "series_type": "raw",
        "frequency": "Weekly",
        "units": "Millions of Dollars",
        "source": {
          "provider": "FED",
          "source_series_id": "WALCL",
          "source_url": "https://fred.stlouisfed.org/graph/fredgraph.csv?id=WALCL"
        },
        "observations": [
          {
            "date": "2024-01-24",
            "value": 8112345.67,
            "revision": {
              "revision_id": "rev-0001",
              "revision_number": 1,
              "revision_type": "original",
              "released_at": "2024-01-30T14:30:00Z",
              "supersedes_revision_id": null
            },
            "provenance": {
              "source_url": "https://fred.stlouisfed.org/graph/fredgraph.csv?id=WALCL",
              "retrieved_at": "2024-02-01T00:00:00Z",
              "source_series_id": "WALCL",
              "release_id": "H.4.1",
              "checksum": "sha256:example"
            }
          }
        ]
      }
    }
  ]
}
```

## Error Responses (V1)

All errors return JSON with a consistent shape:
```json
{
  "error_code": "series_not_found",
  "error_message": "No snapshots found for the requested series.",
  "canonical_series_id": "FED.WALCL.TOTAL_ASSETS"
}
```

### Invalid Canonical Series ID (400)
```json
{
  "error_code": "invalid_canonical_series_id",
  "error_message": "Invalid canonical series identifier.",
  "canonical_series_id": "INVALID/ID"
}
```

### Series Not Found (404)
```json
{
  "error_code": "series_not_found",
  "error_message": "No snapshots found for the requested series.",
  "canonical_series_id": "FED.WALCL.TOTAL_ASSETS"
}
```

### Storage Error (500)
```json
{
  "error_code": "storage_error",
  "error_message": "Storage access error.",
  "canonical_series_id": "FED.WALCL.TOTAL_ASSETS"
}
```

## Assumptions
- The API is read-only and returns data exactly as stored.
- Storage snapshots are immutable and contain revision metadata.
- No authentication or pagination in V1.
- The summary endpoint is descriptive-only and returns empty `sentences` when data is insufficient.
- `/catalog` uses static metadata for raw/normalized series and `packages/normalization/composite-registry.json` for composite series.

## Boundaries
- No data ingestion logic.
- No analytics or AI logic.
- No direct database schema changes.

## Run (Placeholder)
```bash
npm run start:api
```

## Testing
```bash
npm --workspace apps/api run test
```
