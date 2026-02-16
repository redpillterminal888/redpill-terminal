# Canonical Data Model (Time-Series)

## Purpose
Define a minimal, source-agnostic contract for all macro time-series in RedPill Terminal. The model is designed for:
- Immutable revision tracking.
- Full provenance and auditability.
- Multi-frequency time series.
- Descriptive AI traceability back to exact data points.

This model is **descriptive only**. It explicitly avoids forecasts, recommendations, or forward-looking fields.

---

## Design Principles
1. **Separation of concerns**:
   - Source identifiers vs canonical identifiers.
   - Metadata vs observations.
   - Original values vs revised values.
2. **Traceability first**:
   - Every observation must be traceable to a source release.
   - Derived series must reference their inputs.
3. **Immutable revisions**:
   - Revisions are represented as new versions, never overwriting prior values.

---

## Canonical Series Structure (Overview)

### Series-level metadata
- `canonical_series_id`: System-wide canonical identifier (stable, source-agnostic).
- `source`: Source system metadata (provider, series identifier, source URL).
- `frequency`: Enum (e.g., Daily, Weekly, Monthly, Quarterly).
- `units`: Human-readable unit label (e.g., "Millions of Dollars").
- `series_type`: `"raw"` or `"derived"`.
- `description`: Neutral, factual description.
- `created_at`: Timestamp of first registration in RedPill Terminal.
- `last_ingested_at`: Timestamp of last successful ingest for this series.

### Observation structure
- `observations`: Array of observation records for the series.
- Each observation includes:
  - `date`: ISO 8601 date (e.g., `"2024-01-31"`).
  - `value`: Numeric value, or `null` if missing.
  - `revision`: Revision metadata (see below).
  - `provenance`: Provenance metadata (source URL, retrieval time, release info).

### Revision representation
- `revision` object:
  - `revision_id`: Unique identifier for this revision event.
  - `revision_number`: Monotonic integer (1 = original release).
  - `revision_type`: `"original"` or `"revised"`.
  - `released_at`: Source release timestamp (if available).
  - `supersedes_revision_id`: Link to the prior revision (if applicable).

### Provenance and auditability
- `provenance` object:
  - `source_url`: Exact URL used to fetch the data.
  - `retrieved_at`: Timestamp of retrieval.
  - `source_series_id`: Provider's original series identifier.
  - `release_id`: Provider release identifier (if available).
  - `checksum`: Optional hash of raw response for audit validation.

### AI traceability
- `traceability` object (series-level, optional):
  - `allowed_for_ai`: Boolean flag indicating if the series can be used in AI synthesis.
  - `citation_format`: Standard citation template for AI outputs.

---

## JSON Schema Examples

### 1) Raw Series Example
```json
{
  "canonical_series_id": "FED.WALCL.TOTAL_ASSETS",
  "series_type": "raw",
  "description": "Federal Reserve total assets.",
  "frequency": "Weekly",
  "units": "Millions of Dollars",
  "source": {
    "provider": "FED",
    "source_series_id": "WALCL",
    "source_url": "https://fred.stlouisfed.org/graph/fredgraph.csv?id=WALCL"
  },
  "traceability": {
    "allowed_for_ai": true,
    "citation_format": "FED WALCL (Total Assets), {date}, {value}."
  },
  "created_at": "2024-01-01T00:00:00Z",
  "last_ingested_at": "2024-02-01T00:00:00Z",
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
```

### 2) Derived Series Example (Ratio/Growth)
```json
{
  "canonical_series_id": "FED.WALCL.TOTAL_ASSETS.YOY_GROWTH",
  "series_type": "derived",
  "description": "Year-over-year growth rate of Federal Reserve total assets.",
  "frequency": "Weekly",
  "units": "Percent",
  "source": {
    "provider": "REDPILL",
    "source_series_id": "DERIVED:WALCL:YOY_GROWTH",
    "source_url": "internal://derived"
  },
  "derived_from": [
    {
      "canonical_series_id": "FED.WALCL.TOTAL_ASSETS",
      "transformation": "year_over_year_growth"
    }
  ],
  "traceability": {
    "allowed_for_ai": true,
    "citation_format": "Derived from FED WALCL (Total Assets), {date}, {value}%."
  },
  "created_at": "2024-01-01T00:00:00Z",
  "last_ingested_at": "2024-02-01T00:00:00Z",
  "observations": [
    {
      "date": "2024-01-24",
      "value": 6.12,
      "revision": {
        "revision_id": "rev-0101",
        "revision_number": 1,
        "revision_type": "original",
        "released_at": "2024-02-01T00:00:00Z",
        "supersedes_revision_id": null
      },
      "provenance": {
        "source_url": "internal://derived",
        "retrieved_at": "2024-02-01T00:00:00Z",
        "source_series_id": "DERIVED:WALCL:YOY_GROWTH",
        "release_id": null,
        "checksum": null
      }
    }
  ]
}
```
