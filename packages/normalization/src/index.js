import fs from "node:fs";
import path from "node:path";
import { createJsonStorage } from "../../storage/src/index.js";

// Deterministic rule: for daily/weekly -> monthly alignment, keep the latest dated
// observation within each calendar month.
const alignToMonthlyLatestObservation = (observations) => {
  const byMonth = new Map();

  for (const observation of observations) {
    const monthKey = observation.date.slice(0, 7); // YYYY-MM
    const existing = byMonth.get(monthKey);

    if (!existing || observation.date > existing.date) {
      byMonth.set(monthKey, observation);
    }
  }

  return Array.from(byMonth.values()).sort((a, b) => a.date.localeCompare(b.date));
};

// Deterministic rule: apply explicit scale factor to each numeric value.
const scaleObservationValues = (observations, scaleFactor) =>
  observations.map((observation) => ({
    ...observation,
    value: observation.value === null ? null : observation.value * scaleFactor
  }));

// Requirement: accepts a raw canonical series payload and returns a normalized payload.
// Requirement: preserve original observations + provenance and include transformation metadata.
export const normalizeCanonicalSeriesPayload = ({
  rawPayload,
  normalizedCanonicalSeriesId,
  targetFrequency,
  targetUnits,
  unitScaleFactor
}) => {
  if (!rawPayload || !Array.isArray(rawPayload.observations)) {
    throw new Error("rawPayload with observations array is required.");
  }

  const sourceFrequency = rawPayload.frequency;
  let alignedObservations = [...rawPayload.observations];

  if ((sourceFrequency === "Weekly" || sourceFrequency === "Daily") && targetFrequency === "Monthly") {
    alignedObservations = alignToMonthlyLatestObservation(alignedObservations);
  }

  const normalizedObservations = scaleObservationValues(alignedObservations, unitScaleFactor).map(
    (observation) => ({
      ...observation,
      provenance: {
        ...(observation.provenance || {}),
        normalization_applied: true
      }
    })
  );

  return {
    canonical_series_id: normalizedCanonicalSeriesId,
    series_type: "derived",
    frequency: targetFrequency,
    units: targetUnits,
    source: rawPayload.source,
    observations: normalizedObservations,
    normalization_metadata: {
      source_canonical_series_id: rawPayload.canonical_series_id,
      frequency_alignment: {
        from: sourceFrequency,
        to: targetFrequency,
        rule: "latest_observation_in_calendar_month"
      },
      unit_normalization: {
        from_units: rawPayload.units,
        to_units: targetUnits,
        scale_factor: unitScaleFactor,
        formula: `normalized_value = source_value * ${unitScaleFactor}`
      },
      deterministic: true,
      performed_at: new Date().toISOString()
    },
    original_series: {
      canonical_series_id: rawPayload.canonical_series_id,
      frequency: rawPayload.frequency,
      units: rawPayload.units,
      provenance: rawPayload.provenance || null,
      observations: rawPayload.observations
    }
  };
};

// Store a normalized payload using existing storage abstraction.
export const storeNormalizedSeriesSnapshot = ({ storage, normalizedPayload }) => {
  const latest = storage.getLatestSeries(normalizedPayload.canonical_series_id);
  const revisionNumber = latest ? latest.revision_number + 1 : 1;
  const revisionId = `norm-${new Date().toISOString().replace(/[^0-9]/g, "").slice(0, 14)}`;

  return storage.writeSeriesSnapshot({
    canonical_series_id: normalizedPayload.canonical_series_id,
    revision_id: revisionId,
    revision_number: revisionNumber,
    series_payload: {
      ...normalizedPayload,
      observations: normalizedPayload.observations.map((observation) => ({
        ...observation,
        revision: {
          revision_id: revisionId,
          revision_number: revisionNumber,
          revision_type: "original",
          released_at: new Date().toISOString(),
          supersedes_revision_id: null
        }
      }))
    }
  });
};

// Example V1 runner using existing storage data from FED WALCL.
export const normalizeFedWalclToMonthlyBillions = ({
  storageBaseDir = "./packages/storage/data",
  outputDir = "./packages/normalization/data"
} = {}) => {
  const storage = createJsonStorage({ baseDir: storageBaseDir });
  const rawSnapshot = storage.getLatestSeries("FED.WALCL.TOTAL_ASSETS");

  if (!rawSnapshot) {
    throw new Error("No source snapshot found for FED.WALCL.TOTAL_ASSETS.");
  }

  const normalizedPayload = normalizeCanonicalSeriesPayload({
    rawPayload: rawSnapshot.series_payload,
    normalizedCanonicalSeriesId: "FED.WALCL.TOTAL_ASSETS.MONTHLY.BILLIONS_USD",
    targetFrequency: "Monthly",
    targetUnits: "Billions of Dollars",
    unitScaleFactor: 0.001
  });

  const storedSnapshot = storeNormalizedSeriesSnapshot({ storage, normalizedPayload });

  fs.mkdirSync(outputDir, { recursive: true });
  const outputPath = path.join(outputDir, "fed-walcl-monthly-billions.json");
  fs.writeFileSync(outputPath, JSON.stringify(normalizedPayload, null, 2));

  return {
    storedSnapshot,
    outputPath
  };
};


// Example V1 runner using existing storage data from U.S. Treasury debt series.
export const normalizeUsTreasuryDebtToMonthlyTrillions = ({
  storageBaseDir = "./packages/storage/data",
  outputDir = "./packages/normalization/data"
} = {}) => {
  const storage = createJsonStorage({ baseDir: storageBaseDir });
  const rawSnapshot = storage.getLatestSeries("UST.DEBT_TO_PENNY.TOTAL_PUBLIC_DEBT_OUTSTANDING");

  if (!rawSnapshot) {
    throw new Error("No source snapshot found for UST.DEBT_TO_PENNY.TOTAL_PUBLIC_DEBT_OUTSTANDING.");
  }

  const normalizedPayload = normalizeCanonicalSeriesPayload({
    rawPayload: rawSnapshot.series_payload,
    normalizedCanonicalSeriesId: "UST.DEBT_TO_PENNY.TOTAL_PUBLIC_DEBT_OUTSTANDING.MONTHLY.TRILLIONS_USD",
    targetFrequency: "Monthly",
    targetUnits: "Trillions of Dollars",
    unitScaleFactor: 0.000000000001
  });

  const storedSnapshot = storeNormalizedSeriesSnapshot({ storage, normalizedPayload });

  fs.mkdirSync(outputDir, { recursive: true });
  const outputPath = path.join(outputDir, "us-treasury-debt-monthly-trillions.json");
  fs.writeFileSync(outputPath, JSON.stringify(normalizedPayload, null, 2));

  return {
    storedSnapshot,
    outputPath
  };
};



// Build a composite payload from multiple normalized series snapshots.
// Deterministic rule: keep only exact date matches across all input series.
export const buildCompositeSeriesPayload = ({
  normalizedSnapshots,
  compositeCanonicalSeriesId,
  compositeLabel
}) => {
  if (!Array.isArray(normalizedSnapshots) || normalizedSnapshots.length < 2) {
    throw new Error("At least two normalized snapshots are required to build a composite series.");
  }

  const sourceSeries = normalizedSnapshots.map((snapshot) => {
    const payload = snapshot.series_payload;
    return {
      canonical_series_id: payload.canonical_series_id,
      source_series_id: payload.source?.source_series_id || null,
      source_provider: payload.source?.provider || null,
      units: payload.units,
      frequency: payload.frequency,
      observations: payload.observations
    };
  });

  const observationMaps = sourceSeries.map((series) => {
    const map = new Map();
    for (const observation of series.observations) {
      map.set(observation.date, observation);
    }
    return map;
  });

  const intersectionDates = [...observationMaps[0].keys()].filter((date) =>
    observationMaps.every((map) => map.has(date))
  );
  intersectionDates.sort((a, b) => a.localeCompare(b));

  const observations = intersectionDates.map((date) => ({
    date,
    values: sourceSeries.map((series, index) => ({
      canonical_series_id: series.canonical_series_id,
      source_series_id: series.source_series_id,
      source_provider: series.source_provider,
      units: series.units,
      value: observationMaps[index].get(date).value,
      provenance: observationMaps[index].get(date).provenance || null
    }))
  }));

  return {
    canonical_series_id: compositeCanonicalSeriesId,
    series_type: "composite",
    frequency: "Monthly",
    units: "multi",
    source: {
      provider: "REDPILL",
      source_series_id: "COMPOSITE",
      source_url: "internal://composite"
    },
    observations,
    source_series_references: sourceSeries.map((series) => ({
      canonical_series_id: series.canonical_series_id,
      source_series_id: series.source_series_id,
      source_provider: series.source_provider,
      units: series.units,
      frequency: series.frequency
    })),
    composite_metadata: {
      label: compositeLabel,
      alignment_rule: "exact_date_match",
      expected_frequency: "Monthly",
      source_series_count: sourceSeries.length,
      deterministic: true,
      built_at: new Date().toISOString()
    }
  };
};

export const buildFedTreasuryMonthlyComposite = ({
  storageBaseDir = "./packages/storage/data",
  outputDir = "./packages/normalization/data"
} = {}) => {
  const storage = createJsonStorage({ baseDir: storageBaseDir });
  const sourceIds = [
    "FED.WALCL.TOTAL_ASSETS.MONTHLY.BILLIONS_USD",
    "UST.DEBT_TO_PENNY.TOTAL_PUBLIC_DEBT_OUTSTANDING.MONTHLY.TRILLIONS_USD"
  ];

  const snapshots = sourceIds.map((id) => {
    const snapshot = storage.getLatestSeries(id);
    if (!snapshot) {
      throw new Error(`No source snapshot found for ${id}.`);
    }
    return snapshot;
  });

  const compositePayload = buildCompositeSeriesPayload({
    normalizedSnapshots: snapshots,
    compositeCanonicalSeriesId: "COMPOSITE.FED_WALCL_AND_UST_DEBT.MONTHLY",
    compositeLabel: "FED WALCL and U.S. Treasury Debt (Monthly)"
  });

  const storedSnapshot = storeNormalizedSeriesSnapshot({
    storage,
    normalizedPayload: compositePayload
  });

  fs.mkdirSync(outputDir, { recursive: true });
  const outputPath = path.join(outputDir, "composite-fed-ust-monthly.json");
  fs.writeFileSync(outputPath, JSON.stringify(compositePayload, null, 2));

  return {
    storedSnapshot,
    outputPath
  };
};

export const normalizationModuleInfo = {
  name: "normalization",
  responsibility: "Canonical schema, units, and deterministic normalization transforms.",
  status: "v1-implemented"
};
