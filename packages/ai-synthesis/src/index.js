// Compliance-first language guardrails for V1 summaries.
const ALLOWED_VERBS = new Set(["increased", "decreased", "remained stable", "fluctuated"]);

const formatValue = (value) => {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return "null";
  }
  return Number(value).toLocaleString("en-US", { maximumFractionDigits: 4 });
};

const getDirectionChanges = (values) => {
  let changes = 0;
  let previousSign = 0;

  for (let index = 1; index < values.length; index += 1) {
    const delta = values[index] - values[index - 1];
    const sign = Math.sign(delta);
    if (sign !== 0 && previousSign !== 0 && sign !== previousSign) {
      changes += 1;
    }
    if (sign !== 0) {
      previousSign = sign;
    }
  }

  return changes;
};

const classifySeriesVerb = (values) => {
  if (values.length < 2) {
    return "remained stable";
  }

  const first = values[0];
  const last = values[values.length - 1];
  const directionChanges = getDirectionChanges(values);

  if (directionChanges >= 2) {
    return "fluctuated";
  }

  const denominator = Math.abs(first) > 0 ? Math.abs(first) : 1;
  const relativeChange = (last - first) / denominator;

  if (Math.abs(relativeChange) <= 0.005) {
    return "remained stable";
  }

  return relativeChange > 0 ? "increased" : "decreased";
};

const createSeriesSentence = ({ canonicalSeriesId, observations }) => {
  const cleanObservations = observations.filter(
    (observation) => observation && observation.value !== null && observation.value !== undefined
  );

  if (cleanObservations.length === 0) {
    return `${canonicalSeriesId} had no observable values in the provided window.`;
  }

  const values = cleanObservations.map((observation) => observation.value);
  const verb = classifySeriesVerb(values);

  // Guardrail: ensure sentence verbs remain in the allowed list.
  if (!ALLOWED_VERBS.has(verb)) {
    throw new Error("Generated verb is outside allowed descriptive vocabulary.");
  }

  const start = cleanObservations[0];
  const end = cleanObservations[cleanObservations.length - 1];

  return `${canonicalSeriesId} ${verb} from ${formatValue(start.value)} on ${start.date} to ${formatValue(end.value)} on ${end.date}.`;
};

const createCompositeSentences = (seriesPayload) => {
  const sourceSeries = Array.isArray(seriesPayload.source_series_references)
    ? seriesPayload.source_series_references
    : [];

  return sourceSeries.map((sourceSeriesItem) => {
    const sourceObservations = (seriesPayload.observations || [])
      .map((observation) => {
        const valueEntry = (observation.values || []).find(
          (entry) => entry.canonical_series_id === sourceSeriesItem.canonical_series_id
        );

        return valueEntry
          ? {
              date: observation.date,
              value: valueEntry.value
            }
          : null;
      })
      .filter(Boolean);

    return createSeriesSentence({
      canonicalSeriesId: sourceSeriesItem.canonical_series_id,
      observations: sourceObservations
    });
  });
};

// V1 descriptive-only synthesis for one canonical series payload (raw/normalized/composite).
// Input observations are treated as the provided data window.
export const generateDescriptiveSummary = ({ seriesPayload, maxSentences = 3 }) => {
  if (!seriesPayload || !Array.isArray(seriesPayload.observations)) {
    throw new Error("seriesPayload with observations array is required.");
  }

  let sentences = [];

  if (seriesPayload.series_type === "composite") {
    sentences = createCompositeSentences(seriesPayload);
  } else {
    sentences = [
      createSeriesSentence({
        canonicalSeriesId: seriesPayload.canonical_series_id,
        observations: seriesPayload.observations
      })
    ];
  }

  return sentences.slice(0, maxSentences);
};

export const aiSynthesisModuleInfo = {
  name: "ai-synthesis",
  responsibility: "Descriptive summaries with mandatory data citations.",
  status: "v1-implemented"
};
