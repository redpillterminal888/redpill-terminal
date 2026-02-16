import http from "node:http";
import { getSeriesCatalog } from "./series-catalog.js";
import { generateDescriptiveSummary } from "../../../packages/ai-synthesis/src/index.js";
import { handleV2AnalyticsRoute } from "./v2/analytics-route.js";

const VALID_TIME_WINDOWS = new Set(["12", "24", "60", "all"]);

const respondJson = (response, statusCode, payload) => {
  response.writeHead(statusCode, { "Content-Type": "application/json" });
  response.end(JSON.stringify(payload, null, 2));
};

const errorResponse = (response, statusCode, errorCode, errorMessage, canonicalSeriesId = null) => {
  respondJson(response, statusCode, {
    error_code: errorCode,
    error_message: errorMessage,
    canonical_series_id: canonicalSeriesId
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

const getTrace = (observations) => {
  if (!observations || observations.length === 0) {
    return {
      observation_count: 0,
      start_date: null,
      end_date: null
    };
  }

  return {
    observation_count: observations.length,
    start_date: observations[0].date,
    end_date: observations[observations.length - 1].date
  };
};

const getLatestSnapshot = ({ storage, response, canonicalSeriesId }) => {
  const latest = storage.getLatestSeries(canonicalSeriesId);

  if (!latest) {
    errorResponse(
      response,
      404,
      "series_not_found",
      "No snapshots found for the requested series.",
      canonicalSeriesId
    );
    return null;
  }

  return latest;
};

const getFilteredPayload = ({ latestSnapshot, requestedWindow }) => {
  const sourcePayload = latestSnapshot.series_payload;
  const filteredObservations = getWindowedObservations(sourcePayload.observations || [], requestedWindow);

  return {
    ...sourcePayload,
    observations: filteredObservations
  };
};

const toCsvValue = (value) => {
  if (value === null || value === undefined) {
    return "";
  }

  const asString = String(value);
  if (/[",\n]/.test(asString)) {
    return `"${asString.replace(/"/g, '""')}"`;
  }

  return asString;
};

const buildExportCsv = (seriesPayload) => {
  const observations = seriesPayload.observations || [];
  const sourceSeriesReferences = seriesPayload.source_series_references || [];

  if (sourceSeriesReferences.length > 0) {
    const headers = ["date", ...sourceSeriesReferences.map((series) => series.canonical_series_id)];
    const rows = observations.map((observation) => {
      const valuesBySeries = new Map(
        (observation.values || []).map((entry) => [entry.canonical_series_id, entry.value])
      );

      const columns = sourceSeriesReferences.map((series) => toCsvValue(valuesBySeries.get(series.canonical_series_id)));
      return [toCsvValue(observation.date), ...columns].join(",");
    });

    return [headers.join(","), ...rows].join("\n");
  }

  const headers = ["date", seriesPayload.canonical_series_id];
  const rows = observations.map((observation) => [toCsvValue(observation.date), toCsvValue(observation.value)].join(","));

  return [headers.join(","), ...rows].join("\n");
};

const sendExportCsv = ({ response, canonicalSeriesId, timeWindow, seriesPayload }) => {
  const csv = buildExportCsv(seriesPayload);
  response.writeHead(200, {
    "Content-Type": "text/csv",
    "Content-Disposition": `attachment; filename="${canonicalSeriesId}.${timeWindow}.csv"`
  });
  response.end(csv);
};

const sendExportJson = ({ response, canonicalSeriesId, timeWindow, seriesPayload }) => {
  response.writeHead(200, {
    "Content-Type": "application/json",
    "Content-Disposition": `attachment; filename="${canonicalSeriesId}.${timeWindow}.json"`
  });
  response.end(JSON.stringify(seriesPayload, null, 2));
};

export const createApiServer = ({ storage }) =>
  http.createServer((request, response) => {
    const url = new URL(request.url, `http://${request.headers.host}`);
    const parts = url.pathname.split("/").filter(Boolean);

    const handledV2Route = handleV2AnalyticsRoute({ request, response, url, parts, storage });
    if (handledV2Route) {
      return;
    }

    if (parts.length === 0) {
      respondJson(response, 200, {
        service: "redpill-terminal-api",
        status: "ok",
        message: "Read-only API service.",
        endpoints: [
          "/series/:canonical_series_id/latest",
          "/series/:canonical_series_id/history",
          "/series/:canonical_series_id/summary",
          "/series/:canonical_series_id/export.csv",
          "/series/:canonical_series_id/export.json",
          "/v2/series/:canonical_series_id/analytics",
          "/catalog"
        ]
      });
      return;
    }

    if (parts.length === 1 && parts[0] === "catalog") {
      try {
        respondJson(response, 200, getSeriesCatalog());
      } catch (error) {
        errorResponse(response, 500, "catalog_error", "Catalog access error.", null);
      }
      return;
    }

    if (parts[0] !== "series" || parts.length !== 3) {
      errorResponse(response, 404, "not_found", "Unknown endpoint.", null);
      return;
    }

    const canonicalSeriesId = decodeURIComponent(parts[1]);
    const action = parts[2];
    const isValidCanonicalId = /^[A-Z0-9._-]+$/.test(canonicalSeriesId);

    if (!isValidCanonicalId) {
      errorResponse(
        response,
        400,
        "invalid_canonical_series_id",
        "Invalid canonical series identifier.",
        canonicalSeriesId
      );
      return;
    }

    if (action === "latest") {
      try {
        const latest = getLatestSnapshot({ storage, response, canonicalSeriesId });
        if (!latest) {
          return;
        }

        respondJson(response, 200, {
          canonical_series_id: canonicalSeriesId,
          latest_snapshot: latest
        });
        return;
      } catch (error) {
        errorResponse(response, 500, "storage_error", "Storage access error.", canonicalSeriesId);
        return;
      }
    }

    if (action === "history") {
      try {
        const history = storage.getSeriesHistory(canonicalSeriesId);
        if (history.length === 0) {
          errorResponse(
            response,
            404,
            "series_not_found",
            "No snapshots found for the requested series.",
            canonicalSeriesId
          );
          return;
        }
        respondJson(response, 200, {
          canonical_series_id: canonicalSeriesId,
          snapshots: history
        });
        return;
      } catch (error) {
        errorResponse(response, 500, "storage_error", "Storage access error.", canonicalSeriesId);
        return;
      }
    }

    if (action === "summary") {
      const requestedWindow = getRequestedWindow(url);
      if (!requestedWindow) {
        errorResponse(response, 400, "invalid_time_window", "Invalid time window.", canonicalSeriesId);
        return;
      }

      try {
        const latest = getLatestSnapshot({ storage, response, canonicalSeriesId });
        if (!latest) {
          return;
        }

        const summaryPayload = getFilteredPayload({ latestSnapshot: latest, requestedWindow });
        const trace = getTrace(summaryPayload.observations);

        if (summaryPayload.observations.length < 2) {
          respondJson(response, 200, {
            canonical_series_id: canonicalSeriesId,
            time_window: requestedWindow,
            sentences: [],
            trace
          });
          return;
        }

        const sentences = generateDescriptiveSummary({
          seriesPayload: summaryPayload,
          maxSentences: 3
        });

        respondJson(response, 200, {
          canonical_series_id: canonicalSeriesId,
          time_window: requestedWindow,
          sentences,
          trace
        });
        return;
      } catch (error) {
        errorResponse(response, 500, "summary_error", "Summary generation error.", canonicalSeriesId);
        return;
      }
    }

    if (action === "export.csv" || action === "export.json") {
      const requestedWindow = getRequestedWindow(url);
      if (!requestedWindow) {
        errorResponse(response, 400, "invalid_time_window", "Invalid time window.", canonicalSeriesId);
        return;
      }

      try {
        const latest = getLatestSnapshot({ storage, response, canonicalSeriesId });
        if (!latest) {
          return;
        }

        const exportPayload = getFilteredPayload({ latestSnapshot: latest, requestedWindow });

        if (action === "export.csv") {
          sendExportCsv({
            response,
            canonicalSeriesId,
            timeWindow: requestedWindow,
            seriesPayload: exportPayload
          });
          return;
        }

        sendExportJson({
          response,
          canonicalSeriesId,
          timeWindow: requestedWindow,
          seriesPayload: exportPayload
        });
        return;
      } catch (error) {
        errorResponse(response, 500, "storage_error", "Storage access error.", canonicalSeriesId);
        return;
      }
    }

    errorResponse(response, 404, "not_found", "Unknown action.", canonicalSeriesId);
  });
