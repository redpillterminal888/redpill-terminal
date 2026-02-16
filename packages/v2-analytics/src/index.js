const VALID_TIME_WINDOWS = new Set(["12", "24", "60", "all"]);

const METHOD_ID = "delta.mom_yoy_rolling_regime_momentum.v4";
const COMPARISON_METHOD_ID = "comparison.spread_ratio_rolling.v1";
const VERSION = "v2.0.0-alpha";

const ROLLING_WINDOW_SIZE = 12;
const REGIME_THRESHOLD_Z = 2;
const NEUTRAL_BAND_MIN = -1;
const NEUTRAL_BAND_MAX = 1;
const MOMENTUM_THRESHOLD_Z = 2;

const getWindowedObservations = (observations, timeWindow) => {
  if (timeWindow === "all") {
    return observations;
  }

  const limit = Number.parseInt(timeWindow, 10);
  return observations.slice(-limit);
};

const toPercentDelta = (current, previous) => {
  if (previous === null || previous === undefined || previous === 0) {
    return null;
  }

  return ((current - previous) / previous) * 100;
};

const getObservationValue = (observation) => {
  if (typeof observation?.value !== "number" || Number.isNaN(observation.value)) {
    return null;
  }

  return observation.value;
};

const computeDelta = (currentValue, previousValue) => {
  if (currentValue === null || previousValue === null) {
    return {
      absolute: null,
      percent: null
    };
  }

  return {
    absolute: currentValue - previousValue,
    percent: toPercentDelta(currentValue, previousValue)
  };
};

const computePopulationStd = (values, mean) => {
  const variance = values.reduce((accumulator, value) => {
    const distance = value - mean;
    return accumulator + distance * distance;
  }, 0) / values.length;

  return Math.sqrt(variance);
};

const emptyRollingStats = () => ({
  rolling_mean_12: null,
  rolling_std_12: null,
  z_score_12: null
});

const computeRollingStats = (observations, index) => {
  if (index < ROLLING_WINDOW_SIZE) {
    return emptyRollingStats();
  }

  const priorWindowObservations = observations.slice(index - ROLLING_WINDOW_SIZE, index);
  const priorValues = priorWindowObservations.map((observation) => getObservationValue(observation));

  if (priorValues.some((value) => value === null)) {
    return emptyRollingStats();
  }

  const currentValue = getObservationValue(observations[index]);
  if (currentValue === null) {
    return emptyRollingStats();
  }

  const rollingMean = priorValues.reduce((accumulator, value) => accumulator + value, 0) / priorValues.length;
  const rollingStd = computePopulationStd(priorValues, rollingMean);

  return {
    rolling_mean_12: rollingMean,
    rolling_std_12: rollingStd,
    z_score_12: rollingStd === 0 ? null : (currentValue - rollingMean) / rollingStd
  };
};

const emptyRatioRollingStats = () => ({
  ratio_rolling_mean_12: null,
  ratio_rolling_std_12: null,
  ratio_z_score_12: null
});

const computeRatioRollingStats = (alignedRows, index) => {
  if (index < ROLLING_WINDOW_SIZE) {
    return emptyRatioRollingStats();
  }

  const priorWindowRows = alignedRows.slice(index - ROLLING_WINDOW_SIZE, index);
  const priorRatios = priorWindowRows.map((row) => row.ratio);

  if (priorRatios.some((ratio) => ratio === null)) {
    return emptyRatioRollingStats();
  }

  const currentRatio = alignedRows[index].ratio;
  if (currentRatio === null) {
    return emptyRatioRollingStats();
  }

  const rollingMean = priorRatios.reduce((accumulator, value) => accumulator + value, 0) / priorRatios.length;
  const rollingStd = computePopulationStd(priorRatios, rollingMean);

  return {
    ratio_rolling_mean_12: rollingMean,
    ratio_rolling_std_12: rollingStd,
    ratio_z_score_12: rollingStd === 0 ? null : (currentRatio - rollingMean) / rollingStd
  };
};

const computeWindowedMeanStd = (values, index) => {
  if (index < ROLLING_WINDOW_SIZE) {
    return { mean: null, std: null };
  }

  const priorWindowValues = values.slice(index - ROLLING_WINDOW_SIZE, index);
  if (priorWindowValues.some((value) => typeof value !== "number" || Number.isNaN(value))) {
    return { mean: null, std: null };
  }

  const mean = priorWindowValues.reduce((accumulator, value) => accumulator + value, 0) / priorWindowValues.length;
  const std = computePopulationStd(priorWindowValues, mean);

  return { mean, std };
};

const computeRateZScore = (currentValue, rollingMean, rollingStd) => {
  if (typeof currentValue !== "number" || Number.isNaN(currentValue)) {
    return null;
  }

  if (rollingMean === null || rollingStd === null || rollingStd === 0) {
    return null;
  }

  return (currentValue - rollingMean) / rollingStd;
};

const computeRegimeLevel = (zScore) => {
  if (zScore === null || zScore === undefined) {
    return null;
  }

  if (zScore > REGIME_THRESHOLD_Z) {
    return "elevated";
  }

  if (zScore < -REGIME_THRESHOLD_Z) {
    return "compressed";
  }

  if (zScore >= NEUTRAL_BAND_MIN && zScore <= NEUTRAL_BAND_MAX) {
    return "neutral";
  }

  return null;
};

const computeRegimeTrend = ({ momPercent, yoyPercent }) => {
  if (typeof momPercent === "number" && typeof yoyPercent === "number") {
    if (momPercent > 0 && yoyPercent > 0) {
      return "expansion";
    }

    if (momPercent < 0 && yoyPercent < 0) {
      return "contraction";
    }
  }

  return "mixed";
};

const computeRegimeMomentumLevel = (momZScore) => {
  if (typeof momZScore !== "number" || Number.isNaN(momZScore)) {
    return "stable";
  }

  if (momZScore > MOMENTUM_THRESHOLD_Z) {
    return "accelerating";
  }

  if (momZScore < -MOMENTUM_THRESHOLD_Z) {
    return "decelerating";
  }

  return "stable";
};

const buildAlignedRows = ({ baseObservations, comparisonObservations }) => {
  const comparisonByDate = new Map(
    comparisonObservations.map((observation) => [observation.date, getObservationValue(observation)])
  );

  return baseObservations
    .filter((baseObservation) => comparisonByDate.has(baseObservation.date))
    .map((baseObservation) => {
      const baseValue = getObservationValue(baseObservation);
      const comparisonValue = comparisonByDate.get(baseObservation.date);

      if (baseValue === null || comparisonValue === null || comparisonValue === 0) {
        return {
          date: baseObservation.date,
          base_value: baseValue,
          comparison_value: comparisonValue,
          spread_absolute: baseValue === null || comparisonValue === null ? null : baseValue - comparisonValue,
          spread_percent: null,
          ratio: null
        };
      }

      const spread = baseValue - comparisonValue;
      return {
        date: baseObservation.date,
        base_value: baseValue,
        comparison_value: comparisonValue,
        spread_absolute: spread,
        spread_percent: (spread / comparisonValue) * 100,
        ratio: baseValue / comparisonValue
      };
    });
};

export const buildMomYoyDeltaAnalytics = ({ latestSnapshot, timeWindow = "all" }) => {
  if (!latestSnapshot || !latestSnapshot.series_payload) {
    throw new Error("latestSnapshot with series_payload is required.");
  }

  if (!VALID_TIME_WINDOWS.has(timeWindow)) {
    throw new Error("Invalid time_window. Expected one of: 12, 24, 60, all.");
  }

  const { series_payload: seriesPayload } = latestSnapshot;
  const canonicalSeriesId = seriesPayload.canonical_series_id;
  const filteredObservations = getWindowedObservations(seriesPayload.observations || [], timeWindow);

  const preliminary = filteredObservations.map((observation, index) => {
    const currentValue = getObservationValue(observation);
    const priorMomValue = index > 0 ? getObservationValue(filteredObservations[index - 1]) : null;
    const priorYoyValue = index >= 12 ? getObservationValue(filteredObservations[index - 12]) : null;

    const mom = computeDelta(currentValue, priorMomValue);
    const yoy = computeDelta(currentValue, priorYoyValue);
    const rollingStats = computeRollingStats(filteredObservations, index);

    return {
      date: observation.date,
      value: currentValue,
      mom_absolute: mom.absolute,
      mom_percent: mom.percent,
      yoy_absolute: yoy.absolute,
      yoy_percent: yoy.percent,
      rolling_mean_12: rollingStats.rolling_mean_12,
      rolling_std_12: rollingStats.rolling_std_12,
      z_score_12: rollingStats.z_score_12
    };
  });

  const momPercentSeries = preliminary.map((row) => row.mom_percent);
  const yoyPercentSeries = preliminary.map((row) => row.yoy_percent);

  const deltas = preliminary.map((row, index) => {
    const momStats = computeWindowedMeanStd(momPercentSeries, index);
    const yoyStats = computeWindowedMeanStd(yoyPercentSeries, index);

    const momZScore12 = computeRateZScore(row.mom_percent, momStats.mean, momStats.std);
    const yoyZScore12 = computeRateZScore(row.yoy_percent, yoyStats.mean, yoyStats.std);

    const regimeLevel = computeRegimeLevel(row.z_score_12);
    const regimeTrend = computeRegimeTrend({ momPercent: row.mom_percent, yoyPercent: row.yoy_percent });
    const regimeMomentumLevel = computeRegimeMomentumLevel(momZScore12);

    return {
      ...row,
      mom_z_score_12: momZScore12,
      yoy_z_score_12: yoyZScore12,
      regime_level: regimeLevel,
      regime_trend: regimeTrend,
      regime_momentum_level: regimeMomentumLevel
    };
  });

  return {
    v2_metadata: {
      version: VERSION,
      method: METHOD_ID,
      generated_at: new Date().toISOString()
    },
    derived_from: {
      canonical_series_id: canonicalSeriesId,
      time_window: timeWindow
    },
    assumptions: {
      lookback_method:
        "index-based lookback using filtered observations (MoM=1 step, YoY=12 steps, rolling stats use prior 12 observations)",
      missing_data_handling:
        "If current or prior observation value is missing/non-numeric, delta and rolling fields are null. Percent deltas are null when prior value is 0. z_score_12 is null when rolling_std_12 is 0.",
      ordering: "Observations are processed in payload order and assumed chronological.",
      regime_threshold_z: REGIME_THRESHOLD_Z,
      neutral_band: [NEUTRAL_BAND_MIN, NEUTRAL_BAND_MAX],
      trend_rule: "mom/yoy sign agreement",
      momentum_rule: "mom_z_score_12 threshold classification"
    },
    deltas
  };
};

export const buildSeriesComparisonAnalytics = ({ baseSeriesPayload, comparisonSeriesPayload }) => {
  if (!baseSeriesPayload || !comparisonSeriesPayload) {
    throw new Error("baseSeriesPayload and comparisonSeriesPayload are required.");
  }

  const baseCanonicalId = baseSeriesPayload.canonical_series_id;
  const comparisonCanonicalId = comparisonSeriesPayload.canonical_series_id;

  const alignedRows = buildAlignedRows({
    baseObservations: baseSeriesPayload.observations || [],
    comparisonObservations: comparisonSeriesPayload.observations || []
  });

  const comparisons = alignedRows.map((row, index) => {
    const ratioRollingStats = computeRatioRollingStats(alignedRows, index);

    return {
      date: row.date,
      base_value: row.base_value,
      comparison_value: row.comparison_value,
      spread_absolute: row.spread_absolute,
      spread_percent: row.spread_percent,
      ratio: row.ratio,
      ratio_rolling_mean_12: ratioRollingStats.ratio_rolling_mean_12,
      ratio_rolling_std_12: ratioRollingStats.ratio_rolling_std_12,
      ratio_z_score_12: ratioRollingStats.ratio_z_score_12
    };
  });

  return {
    v2_metadata: {
      version: VERSION,
      method: COMPARISON_METHOD_ID,
      generated_at: new Date().toISOString()
    },
    derived_from: {
      base_canonical_series_id: baseCanonicalId,
      comparison_canonical_series_id: comparisonCanonicalId
    },
    assumptions: {
      alignment_rule: "Exact date intersection only between base and comparison series.",
      null_semantics:
        "spread_percent and ratio are null when comparison value is null or 0. ratio rolling fields are null if fewer than 12 prior aligned ratios exist, if any prior ratio is null, or if ratio rolling std is 0.",
      rolling_window: "Fixed 12 prior aligned observations (excluding current) with population standard deviation.",
      ordering: "Aligned observations preserve base series payload order."
    },
    comparisons
  };
};

export default {
  buildMomYoyDeltaAnalytics,
  buildSeriesComparisonAnalytics
};
