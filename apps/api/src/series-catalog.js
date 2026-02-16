import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const COMPOSITE_REGISTRY_PATH = path.resolve(
  __dirname,
  "../../../packages/normalization/composite-registry.json"
);

// V1 static raw series catalog (metadata only, no storage scanning).
const RAW_SERIES = [
  {
    canonical_series_id: "FED.WALCL.TOTAL_ASSETS",
    frequency: "Weekly",
    label: "Federal Reserve total assets"
  },
  {
    canonical_series_id: "UST.DEBT_TO_PENNY.TOTAL_PUBLIC_DEBT_OUTSTANDING",
    frequency: "Daily",
    label: "U.S. Treasury total public debt outstanding"
  }
];

// V1 static normalized series catalog (metadata only, no storage scanning).
const NORMALIZED_SERIES = [
  {
    canonical_series_id: "FED.WALCL.TOTAL_ASSETS.MONTHLY.BILLIONS_USD",
    frequency: "Monthly",
    label: "Federal Reserve total assets, monthly, billions of U.S. dollars"
  },
  {
    canonical_series_id: "UST.DEBT_TO_PENNY.TOTAL_PUBLIC_DEBT_OUTSTANDING.MONTHLY.TRILLIONS_USD",
    frequency: "Monthly",
    label: "U.S. Treasury total public debt outstanding, monthly, trillions of U.S. dollars"
  }
];

const loadCompositeSeries = () => {
  const registryRaw = fs.readFileSync(COMPOSITE_REGISTRY_PATH, "utf-8");
  const registry = JSON.parse(registryRaw);
  const composites = Array.isArray(registry.composites) ? registry.composites : [];

  return composites.map((item) => ({
    canonical_series_id: item.composite_canonical_id,
    frequency: item.frequency,
    label: item.description
  }));
};

export const getSeriesCatalog = () => ({
  raw_series: RAW_SERIES,
  normalized_series: NORMALIZED_SERIES,
  composite_series: loadCompositeSeries()
});
