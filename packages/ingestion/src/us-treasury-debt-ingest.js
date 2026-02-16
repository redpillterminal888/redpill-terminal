import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createJsonStorage } from "../../storage/src/index.js";

// Assumption: We are ingesting one U.S. Treasury debt time-series for V1.
// Chosen series: Total Public Debt Outstanding from the U.S. Treasury FiscalData API.
// Source URL (official public endpoint):
// https://api.fiscaldata.treasury.gov/services/api/fiscal_service/v2/accounting/od/debt_to_penny?fields=record_date,tot_pub_debt_out_amt&sort=record_date&page[size]=5000
// Rationale: This is an official Treasury source, stable, and aligned with debt monitoring in V1.

const CANONICAL_SERIES_ID = "UST.DEBT_TO_PENNY.TOTAL_PUBLIC_DEBT_OUTSTANDING";
const SOURCE = "US_TREASURY";
const SOURCE_SERIES_ID = "debt_to_penny.tot_pub_debt_out_amt";
const FREQUENCY = "Daily";
const UNITS = "Dollars";
const SOURCE_URL =
  "https://api.fiscaldata.treasury.gov/services/api/fiscal_service/v2/accounting/od/debt_to_penny?fields=record_date,tot_pub_debt_out_amt&sort=record_date&page[size]=5000";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUTPUT_DIR = path.join(__dirname, "..", "data");
const OUTPUT_FILE = path.join(OUTPUT_DIR, "us-treasury-debt.json");

// Assumption: FiscalData returns JSON with a top-level `data` array.
// We map each row to {date, value} with explicit numeric conversion.
const parseTreasuryPayload = (payload) => {
  const rows = Array.isArray(payload.data) ? payload.data : [];

  return rows.map((row) => ({
    date: row.record_date,
    value: row.tot_pub_debt_out_amt ? Number.parseFloat(row.tot_pub_debt_out_amt) : null
  }));
};

const ingestTreasuryDebt = async () => {
  // Step 1: Fetch the source series from the official Treasury endpoint.
  const response = await fetch(SOURCE_URL);
  if (!response.ok) {
    throw new Error(`Failed to fetch Treasury series (status: ${response.status})`);
  }

  // Step 2: Parse JSON response and normalize observations.
  const sourcePayload = await response.json();
  const observations = parseTreasuryPayload(sourcePayload);

  // Step 3: Build canonical payload with explicit provenance metadata.
  const retrievedAt = new Date().toISOString();
  const canonicalPayload = {
    canonical_series_id: CANONICAL_SERIES_ID,
    source: SOURCE,
    frequency: FREQUENCY,
    units: UNITS,
    observations,
    provenance: {
      source_url: SOURCE_URL,
      retrieved_at: retrievedAt,
      source_series_id: SOURCE_SERIES_ID
    }
  };

  // Step 4: Write normalized JSON output for V1 inspection.
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
  fs.writeFileSync(OUTPUT_FILE, JSON.stringify(canonicalPayload, null, 2));

  // Step 5: Store snapshot via existing storage abstraction.
  const storage = createJsonStorage({ baseDir: path.resolve(__dirname, "../../storage/data") });
  const revisionId = `rev-${retrievedAt.replace(/[^0-9]/g, "").slice(0, 14)}`;
  const latestSnapshot = storage.getLatestSeries(CANONICAL_SERIES_ID);
  const revisionNumber = latestSnapshot ? latestSnapshot.revision_number + 1 : 1;

  storage.writeSeriesSnapshot({
    canonical_series_id: CANONICAL_SERIES_ID,
    revision_id: revisionId,
    revision_number: revisionNumber,
    series_payload: {
      canonical_series_id: CANONICAL_SERIES_ID,
      series_type: "raw",
      frequency: FREQUENCY,
      units: UNITS,
      source: {
        provider: SOURCE,
        source_series_id: SOURCE_SERIES_ID,
        source_url: SOURCE_URL
      },
      observations: observations.map((obs) => ({
        date: obs.date,
        value: obs.value,
        revision: {
          revision_id: revisionId,
          revision_number: revisionNumber,
          revision_type: "original",
          released_at: retrievedAt,
          supersedes_revision_id: null
        },
        provenance: {
          source_url: SOURCE_URL,
          retrieved_at: retrievedAt,
          source_series_id: SOURCE_SERIES_ID,
          release_id: null,
          checksum: null
        }
      }))
    }
  });

  console.log(`Saved ${observations.length} observations to ${OUTPUT_FILE}`);
  console.log(`Stored snapshot for ${CANONICAL_SERIES_ID} in packages/storage/data`);
};

ingestTreasuryDebt().catch((error) => {
  console.error("Ingestion failed:", error);
  process.exit(1);
});
