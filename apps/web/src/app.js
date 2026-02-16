const API_BASE_URL = "http://localhost:4000";

const WINDOW_OPTIONS = {
  "12": 12,
  "24": 24,
  "60": 60,
  all: null
};

const statusEl = document.querySelector("[data-status]");
const seriesNameEl = document.querySelector("[data-series-name]");
const frequencyEl = document.querySelector("[data-frequency]");
const sourceSeriesListEl = document.querySelector("[data-source-series]");
const compositeSelectEl = document.querySelector("[data-composite-select]");
const timeWindowSelectEl = document.querySelector("[data-time-window-select]");
const tableHeadEl = document.querySelector("[data-observations-head]");
const tableBodyEl = document.querySelector("[data-observations]");
const summarySectionEl = document.querySelector("[data-summary-section]");
const summaryTextEl = document.querySelector("[data-summary-text]");
const exportSectionEl = document.querySelector("[data-export-section]");
const exportCsvEl = document.querySelector("[data-export-csv]");
const exportJsonEl = document.querySelector("[data-export-json]");

let currentSeriesPayload = null;

const setStatus = (message) => {
  statusEl.textContent = message;
};

const clearTable = () => {
  tableHeadEl.innerHTML = "";
  tableBodyEl.innerHTML = "";
};

const hideSummary = () => {
  summarySectionEl.style.display = "none";
  summaryTextEl.innerHTML = "";
};

const hideExports = () => {
  exportSectionEl.style.display = "none";
  exportCsvEl.removeAttribute("href");
  exportJsonEl.removeAttribute("href");
};

const renderSummary = (sentences) => {
  if (!Array.isArray(sentences) || sentences.length === 0) {
    hideSummary();
    return;
  }

  summarySectionEl.style.display = "block";
  summaryTextEl.innerHTML = "";

  sentences.forEach((sentence) => {
    const line = document.createElement("p");
    line.textContent = sentence;
    summaryTextEl.appendChild(line);
  });
};

const renderSourceSeries = (sourceSeriesReferences) => {
  sourceSeriesListEl.innerHTML = "";

  sourceSeriesReferences.forEach((series) => {
    const item = document.createElement("li");
    item.textContent = series.canonical_series_id;
    sourceSeriesListEl.appendChild(item);
  });
};

const getWindowedObservations = (observations) => {
  const selectedWindow = WINDOW_OPTIONS[timeWindowSelectEl.value] ?? null;
  if (selectedWindow === null) {
    return observations;
  }

  return observations.slice(-selectedWindow);
};

const renderExportLinks = (canonicalSeriesId, observations) => {
  if (!canonicalSeriesId || !Array.isArray(observations) || observations.length === 0) {
    hideExports();
    return;
  }

  const timeWindow = encodeURIComponent(timeWindowSelectEl.value);
  const encodedSeriesId = encodeURIComponent(canonicalSeriesId);

  exportCsvEl.href = `${API_BASE_URL}/series/${encodedSeriesId}/export.csv?time_window=${timeWindow}`;
  exportJsonEl.href = `${API_BASE_URL}/series/${encodedSeriesId}/export.json?time_window=${timeWindow}`;
  exportSectionEl.style.display = "block";
};

const renderCompositeTable = (observations, sourceSeriesReferences) => {
  clearTable();

  const headerRow = document.createElement("tr");
  const dateHeader = document.createElement("th");
  dateHeader.textContent = "Date";
  headerRow.appendChild(dateHeader);

  sourceSeriesReferences.forEach((series) => {
    const header = document.createElement("th");
    header.textContent = series.canonical_series_id;
    headerRow.appendChild(header);
  });

  tableHeadEl.appendChild(headerRow);

  const visibleObservations = getWindowedObservations(observations);

  visibleObservations.forEach((observation) => {
    const row = document.createElement("tr");
    const dateCell = document.createElement("td");
    dateCell.textContent = observation.date;
    row.appendChild(dateCell);

    sourceSeriesReferences.forEach((series) => {
      const cell = document.createElement("td");
      const valueEntry = observation.values.find(
        (entry) => entry.canonical_series_id === series.canonical_series_id
      );
      cell.textContent = valueEntry?.value ?? "null";
      row.appendChild(cell);
    });

    tableBodyEl.appendChild(row);
  });

  renderExportLinks(currentSeriesPayload?.canonical_series_id, visibleObservations);
};

const rerenderCurrentSeries = () => {
  if (!currentSeriesPayload) {
    return;
  }

  renderCompositeTable(
    currentSeriesPayload.observations || [],
    currentSeriesPayload.source_series_references || []
  );
  setStatus("Composite snapshot loaded.");
};

const loadCatalog = async () => {
  const response = await fetch(`${API_BASE_URL}/catalog`);
  if (!response.ok) {
    throw new Error("Catalog endpoint unavailable.");
  }

  return response.json();
};

const loadSeriesSummary = async (canonicalSeriesId) => {
  const response = await fetch(
    `${API_BASE_URL}/series/${encodeURIComponent(canonicalSeriesId)}/summary?time_window=${encodeURIComponent(timeWindowSelectEl.value)}`
  );

  if (!response.ok) {
    hideSummary();
    return;
  }

  const payload = await response.json();
  renderSummary(payload.sentences || []);
};

const loadCompositeSeries = async (canonicalSeriesId) => {
  const response = await fetch(
    `${API_BASE_URL}/series/${encodeURIComponent(canonicalSeriesId)}/latest`
  );

  if (!response.ok) {
    throw new Error("Composite series unavailable.");
  }

  const payload = await response.json();
  const snapshot = payload.latest_snapshot;
  const seriesPayload = snapshot.series_payload;
  currentSeriesPayload = seriesPayload;

  seriesNameEl.textContent = seriesPayload.canonical_series_id;
  frequencyEl.textContent = seriesPayload.frequency;

  const sourceSeriesReferences = seriesPayload.source_series_references || [];
  renderSourceSeries(sourceSeriesReferences);
  renderCompositeTable(seriesPayload.observations || [], sourceSeriesReferences);
  await loadSeriesSummary(canonicalSeriesId);
  setStatus("Composite snapshot loaded.");
};

const populateCompositeSelector = (compositeSeries) => {
  compositeSelectEl.innerHTML = "";

  compositeSeries.forEach((series, index) => {
    const option = document.createElement("option");
    option.value = series.canonical_series_id;
    option.textContent = series.canonical_series_id;
    if (index === 0) {
      option.selected = true;
    }
    compositeSelectEl.appendChild(option);
  });
};

const initialize = async () => {
  setStatus("Loading catalog...");
  hideSummary();
  hideExports();

  const catalog = await loadCatalog();
  const compositeSeries = Array.isArray(catalog.composite_series) ? catalog.composite_series : [];

  if (compositeSeries.length === 0) {
    setStatus("No composite series available.");
    return;
  }

  populateCompositeSelector(compositeSeries);
  await loadCompositeSeries(compositeSelectEl.value);

  compositeSelectEl.addEventListener("change", async () => {
    setStatus("Loading composite snapshot...");
    await loadCompositeSeries(compositeSelectEl.value);
  });

  timeWindowSelectEl.addEventListener("change", async () => {
    rerenderCurrentSeries();
    await loadSeriesSummary(compositeSelectEl.value);
  });
};

initialize().catch(() => {
  setStatus("Unable to load composite data.");
  hideSummary();
  hideExports();
  clearTable();
});
