# Storage Package

## Responsibility
- Storage abstraction for time-series data.
- Revision/version tracking and audit metadata interfaces.
- Query helpers for read-only access.

## V1 Revision Semantics (Assumptions)
- Each stored **snapshot** is immutable and represents a single revision event.
- Revisions never overwrite prior snapshots.
- The caller must provide:
  - `canonical_series_id`
  - `revision_id` (unique per revision)
  - `revision_number` (monotonic integer, 1 = original release)
  - `series_payload` (canonical data model JSON)

## V1 JSON Storage Backend
- Uses the local filesystem for V1 testing only.
- Stores snapshots under `packages/storage/data/<canonical_series_id>/`.
- Writes:
  - `index.json` (revision registry)
  - `<revision_id>.json` (snapshot payload)

## Example Usage (V1)
```js
import { createJsonStorage } from "./src/index.js";

const storage = createJsonStorage({ baseDir: "./packages/storage/data" });

// Store an original snapshot.
await storage.writeSeriesSnapshot({
  canonical_series_id: "FED.WALCL.TOTAL_ASSETS",
  revision_id: "rev-0001",
  revision_number: 1,
  series_payload: {
    canonical_series_id: "FED.WALCL.TOTAL_ASSETS",
    series_type: "raw",
    frequency: "Weekly",
    units: "Millions of Dollars",
    source: {
      provider: "FED",
      source_series_id: "WALCL",
      source_url: "https://fred.stlouisfed.org/graph/fredgraph.csv?id=WALCL"
    },
    observations: [
      {
        date: "2024-01-24",
        value: 8112345.67,
        revision: {
          revision_id: "rev-0001",
          revision_number: 1,
          revision_type: "original",
          released_at: "2024-01-30T14:30:00Z",
          supersedes_revision_id: null
        },
        provenance: {
          source_url: "https://fred.stlouisfed.org/graph/fredgraph.csv?id=WALCL",
          retrieved_at: "2024-02-01T00:00:00Z",
          source_series_id: "WALCL",
          release_id: "H.4.1",
          checksum: "sha256:example"
        }
      }
    ]
  }
});

// Store a revision snapshot (no overwrite).
await storage.writeSeriesSnapshot({
  canonical_series_id: "FED.WALCL.TOTAL_ASSETS",
  revision_id: "rev-0002",
  revision_number: 2,
  series_payload: {
    canonical_series_id: "FED.WALCL.TOTAL_ASSETS",
    series_type: "raw",
    frequency: "Weekly",
    units: "Millions of Dollars",
    source: {
      provider: "FED",
      source_series_id: "WALCL",
      source_url: "https://fred.stlouisfed.org/graph/fredgraph.csv?id=WALCL"
    },
    observations: [
      {
        date: "2024-01-24",
        value: 8119999.99,
        revision: {
          revision_id: "rev-0002",
          revision_number: 2,
          revision_type: "revised",
          released_at: "2024-02-05T14:30:00Z",
          supersedes_revision_id: "rev-0001"
        },
        provenance: {
          source_url: "https://fred.stlouisfed.org/graph/fredgraph.csv?id=WALCL",
          retrieved_at: "2024-02-06T00:00:00Z",
          source_series_id: "WALCL",
          release_id: "H.4.1",
          checksum: "sha256:example"
        }
      }
    ]
  }
});

// Retrieve latest snapshot vs full history.
const latest = storage.getLatestSeries("FED.WALCL.TOTAL_ASSETS");
const history = storage.getSeriesHistory("FED.WALCL.TOTAL_ASSETS");
```

## Boundaries
- No ingestion or normalization logic.
- No analytics or AI synthesis.
- No UI code.
