import {
  buildMomYoyDeltaAnalytics,
  buildSeriesComparisonAnalytics
} from "../../../../packages/v2-analytics/src/index.js";

const VALID_TIME_WINDOWS = new Set(["12", "24", "60", "all"]);
const CANONICAL_ID_PATTERN = /^[A-Z0-9._-]+$/;

const respondJson = (response, statusCode, payload) => {
  response.writeHead(statusCode, { "Content-Type": "application/json" });
  response.end(JSON.stringify(payload, null, 2));
};

const respondV2Error = ({
  response,
  statusCode,
  code,
  message,
  canonicalSeriesId = null,
  againstSeriesId = null
}) => {
  respondJson(response, statusCode, {
    v2_error: {
      code,
      message
    },
    request_context: {
      canonical_series_id: canonicalSeriesId,
      against: againstSeriesId
    }
  });
};

const getRequestedWindow = (url) => {
  const requestedWindow = url.searchParams.get("time_window") || "all";
  if (!VALID_TIME_WINDOWS.has(requestedWindow)) {
    return null;
  }

  return requestedWindow;
};

const getWindowedObservations = (observations, timeWindow) => {
  if (timeWindow === "all") {
    return observations;
  }

  const limit = Number.parseInt(timeWindow, 10);
  return observations.slice(-limit);
};

const getFilteredSnapshot = ({ latestSnapshot, timeWindow }) => {
  const sourcePayload = latestSnapshot.series_payload;
  const filteredObservations = getWindowedObservations(sourcePayload.observations || [], timeWindow);

  return {
    ...latestSnapshot,
    series_payload: {
      ...sourcePayload,
      observations: filteredObservations
    }
  };
};

const isValidCanonicalId = (seriesId) => CANONICAL_ID_PATTERN.test(seriesId);

const validateBaseRequest = ({ request, response, canonicalSeriesId, againstSeriesId = null }) => {
  if (!isValidCanonicalId(canonicalSeriesId)) {
    respondV2Error({
      response,
      statusCode: 400,
      code: "invalid_canonical_series_id",
      message: "Invalid canonical series identifier.",
      canonicalSeriesId,
      againstSeriesId
    });
    return false;
  }

  if (request.method !== "GET") {
    respondV2Error({
      response,
      statusCode: 405,
      code: "method_not_allowed",
      message: "Only GET is supported for this endpoint.",
      canonicalSeriesId,
      againstSeriesId
    });
    return false;
  }

  return true;
};

const loadLatestOrRespond = ({ storage, response, canonicalSeriesId, againstSeriesId = null }) => {
  const latestSnapshot = storage.getLatestSeries(canonicalSeriesId);
  if (!latestSnapshot) {
    respondV2Error({
      response,
      statusCode: 404,
      code: "snapshot_not_found",
      message: "No latest snapshot is available for the requested canonical series.",
      canonicalSeriesId,
      againstSeriesId
    });
    return null;
  }

  return latestSnapshot;
};

const handleV2SingleSeriesAnalyticsRoute = ({ request, response, url, parts, storage }) => {
  if (parts.length !== 4 || parts[0] !== "v2" || parts[1] !== "series" || parts[3] !== "analytics") {
    return false;
  }

  const canonicalSeriesId = decodeURIComponent(parts[2]);
  if (!validateBaseRequest({ request, response, canonicalSeriesId })) {
    return true;
  }

  const requestedWindow = getRequestedWindow(url);
  if (!requestedWindow) {
    respondV2Error({
      response,
      statusCode: 400,
      code: "invalid_time_window",
      message: "Invalid time_window. Expected one of: 12, 24, 60, all.",
      canonicalSeriesId
    });
    return true;
  }

  try {
    const latestSnapshot = loadLatestOrRespond({ storage, response, canonicalSeriesId });
    if (!latestSnapshot) {
      return true;
    }

    const filteredSnapshot = getFilteredSnapshot({
      latestSnapshot,
      timeWindow: requestedWindow
    });

    const analyticsPayload = buildMomYoyDeltaAnalytics({
      latestSnapshot: filteredSnapshot,
      timeWindow: requestedWindow
    });

    respondJson(response, 200, analyticsPayload);
    return true;
  } catch (error) {
    respondV2Error({
      response,
      statusCode: 500,
      code: "analytics_generation_error",
      message: "Unable to generate V2 analytics payload.",
      canonicalSeriesId
    });
    return true;
  }
};

const handleV2ComparisonRoute = ({ request, response, url, parts, storage }) => {
  if (parts.length !== 4 || parts[0] !== "v2" || parts[1] !== "series" || parts[3] !== "comparison") {
    return false;
  }

  const canonicalSeriesId = decodeURIComponent(parts[2]);
  const againstSeriesId = decodeURIComponent(url.searchParams.get("against") || "");

  if (!validateBaseRequest({ request, response, canonicalSeriesId, againstSeriesId })) {
    return true;
  }

  if (!againstSeriesId || !isValidCanonicalId(againstSeriesId)) {
    respondV2Error({
      response,
      statusCode: 400,
      code: "comparison_series_missing",
      message: "Query parameter 'against' must be a valid canonical series identifier.",
      canonicalSeriesId,
      againstSeriesId
    });
    return true;
  }

  const requestedWindow = getRequestedWindow(url);
  if (!requestedWindow) {
    respondV2Error({
      response,
      statusCode: 400,
      code: "invalid_time_window",
      message: "Invalid time_window. Expected one of: 12, 24, 60, all.",
      canonicalSeriesId,
      againstSeriesId
    });
    return true;
  }

  try {
    const baseLatestSnapshot = loadLatestOrRespond({
      storage,
      response,
      canonicalSeriesId,
      againstSeriesId
    });
    if (!baseLatestSnapshot) {
      return true;
    }

    const comparisonLatestSnapshot = loadLatestOrRespond({
      storage,
      response,
      canonicalSeriesId: againstSeriesId,
      againstSeriesId: canonicalSeriesId
    });
    if (!comparisonLatestSnapshot) {
      return true;
    }

    const filteredBaseSnapshot = getFilteredSnapshot({
      latestSnapshot: baseLatestSnapshot,
      timeWindow: requestedWindow
    });
    const filteredComparisonSnapshot = getFilteredSnapshot({
      latestSnapshot: comparisonLatestSnapshot,
      timeWindow: requestedWindow
    });

    const comparisonPayload = buildSeriesComparisonAnalytics({
      baseSeriesPayload: filteredBaseSnapshot.series_payload,
      comparisonSeriesPayload: filteredComparisonSnapshot.series_payload
    });

    const responsePayload = {
      ...comparisonPayload,
      observations: comparisonPayload.comparisons || []
    };

    respondJson(response, 200, responsePayload);
    return true;
  } catch (error) {
    respondV2Error({
      response,
      statusCode: 500,
      code: "analytics_generation_error",
      message: "Unable to generate V2 analytics payload.",
      canonicalSeriesId,
      againstSeriesId
    });
    return true;
  }
};

export const handleV2AnalyticsRoute = ({ request, response, url, parts, storage }) => {
  if (handleV2SingleSeriesAnalyticsRoute({ request, response, url, parts, storage })) {
    return true;
  }

  if (handleV2ComparisonRoute({ request, response, url, parts, storage })) {
    return true;
  }

  return false;
};
