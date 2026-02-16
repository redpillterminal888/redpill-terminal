import { createJsonStorage } from "../packages/storage/src/index.js";

// Assumption: This seed is for local development only and should not be used in production.
// It writes two canonical series snapshots to the JSON storage backend:
// - FED.WALCL.TOTAL_ASSETS
// - UST.DEBT_TO_PENNY.TOTAL_PUBLIC_DEBT_OUTSTANDING

const storage = createJsonStorage({ baseDir: "./packages/storage/data" });

const seedSnapshots = [
  {
    canonical_series_id: "FED.WALCL.TOTAL_ASSETS",
    revision_id: "seed-fed-rev-0001",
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
            revision_id: "seed-fed-rev-0001",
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
  },
  {
    canonical_series_id: "UST.DEBT_TO_PENNY.TOTAL_PUBLIC_DEBT_OUTSTANDING",
    revision_id: "seed-ust-rev-0001",
    revision_number: 1,
    series_payload: {
      canonical_series_id: "UST.DEBT_TO_PENNY.TOTAL_PUBLIC_DEBT_OUTSTANDING",
      series_type: "raw",
      frequency: "Daily",
      units: "Dollars",
      source: {
        provider: "US_TREASURY",
        source_series_id: "debt_to_penny.tot_pub_debt_out_amt",
        source_url:
          "https://api.fiscaldata.treasury.gov/services/api/fiscal_service/v2/accounting/od/debt_to_penny?fields=record_date,tot_pub_debt_out_amt&sort=record_date&page[size]=5000"
      },
      observations: [
        {
          date: "2024-01-24",
          value: 34124500000000.12,
          revision: {
            revision_id: "seed-ust-rev-0001",
            revision_number: 1,
            revision_type: "original",
            released_at: "2024-01-24T00:00:00Z",
            supersedes_revision_id: null
          },
          provenance: {
            source_url:
              "https://api.fiscaldata.treasury.gov/services/api/fiscal_service/v2/accounting/od/debt_to_penny?fields=record_date,tot_pub_debt_out_amt&sort=record_date&page[size]=5000",
            retrieved_at: "2024-02-01T00:00:00Z",
            source_series_id: "debt_to_penny.tot_pub_debt_out_amt",
            release_id: null,
            checksum: "sha256:example"
          }
        }
      ]
    }
  }
];

let seededCount = 0;
for (const snapshot of seedSnapshots) {
  const existing = storage.getLatestSeries(snapshot.canonical_series_id);
  if (existing) {
    console.log(`Skipping ${snapshot.canonical_series_id}; snapshot already present.`);
    continue;
  }

  storage.writeSeriesSnapshot(snapshot);
  seededCount += 1;
  console.log(`Seeded ${snapshot.canonical_series_id}.`);
}

console.log(`Seed complete. Added ${seededCount} snapshot(s).`);
