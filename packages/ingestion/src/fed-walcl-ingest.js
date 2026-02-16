import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

// Assumption: We are ingesting a single, well-known FED series for V1 testing only.
// Chosen series: WALCL (Federal Reserve Total Assets) from the Fed's public FRED CSV endpoint.
// Source URL (official public endpoint): https://fred.stlouisfed.org/graph/fredgraph.csv?id=WALCL
// Rationale: WALCL is stable, widely-referenced, and directly related to balance sheet monitoring.

const SERIES_ID = "WALCL";
const CANONICAL_SERIES_ID = "FED.WALCL.TOTAL_ASSETS";
const SOURCE = "FED";
const FREQUENCY = "Weekly";
const UNITS = "Millions of Dollars";
const SOURCE_URL = `https://fred.stlouisfed.org/graph/fredgraph.csv?id=${SERIES_ID}`;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUTPUT_DIR = path.join(__dirname, "..", "data");
const OUTPUT_FILE = path.join(OUTPUT_DIR, "fed-walcl.json");

// Helper: Parse CSV rows from the FRED endpoint (DATE, VALUE).
// Assumption: The CSV header is "DATE,<SERIES_ID>" and values may be '.' for missing data.
const parseCsv = (csvText) => {
  const lines = csvText.trim().split("\n");
  const rows = lines.slice(1);

  return rows.map((line) => {
    const [date, rawValue] = line.split(",");
    const value = rawValue === "." ? null : Number.parseFloat(rawValue);

    return { date, value };
  });
};

const ingestFedWalcl = async () => {
  // Step 1: Fetch the series from the FED public endpoint.
  const response = await fetch(SOURCE_URL);

  if (!response.ok) {
    throw new Error(`Failed to fetch series ${SERIES_ID} (status: ${response.status})`);
  }

  // Step 2: Parse the response into normalized observations.
  const csvText = await response.text();
  const observations = parseCsv(csvText);

  // Step 3: Normalize into a canonical, explicit structure.
  const payload = {
    canonical_series_id: CANONICAL_SERIES_ID,
    source: SOURCE,
    frequency: FREQUENCY,
    units: UNITS,
    observations
  };

  // Step 4: Store the result as a local JSON file for V1 testing only.
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
  fs.writeFileSync(OUTPUT_FILE, JSON.stringify(payload, null, 2));

  // Log a short summary for verification.
  console.log(`Saved ${observations.length} observations to ${OUTPUT_FILE}`);
};

// Execute the ingestion when run as a script.
ingestFedWalcl().catch((error) => {
  console.error("Ingestion failed:", error);
  process.exit(1);
});
