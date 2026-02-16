(() => {
  const API_BASE_URL = "http://localhost:4000";

  const modeButtons = document.querySelectorAll("[data-mode]");
  const v1OnlyEls = document.querySelectorAll(".v1-only");
  const v2PanelEl = document.querySelector("[data-v2-panel]");

  const compositeSelectEl = document.querySelector("[data-composite-select]");
  const timeWindowSelectEl = document.querySelector("[data-time-window-select]");

  const methodEl = document.querySelector("[data-v2-method]");
  const lookbackEl = document.querySelector("[data-v2-lookback]");
  const derivedFromEl = document.querySelector("[data-v2-derived-from]");

  const analyticsHeadEl = document.querySelector("[data-v2-analytics-head]");
  const analyticsBodyEl = document.querySelector("[data-v2-analytics-body]");

  const againstInputEl = document.querySelector("[data-v2-against-input]");
  const loadComparisonBtnEl = document.querySelector("[data-v2-load-comparison]");
  const comparisonHeadEl = document.querySelector("[data-v2-comparison-head]");
  const comparisonBodyEl = document.querySelector("[data-v2-comparison-body]");

  let activeMode = "v1";

  const clearTable = (headEl, bodyEl) => {
    headEl.innerHTML = "";
    bodyEl.innerHTML = "";
  };

  const formatValue = (value) => (value === null || value === undefined ? "null" : String(value));

  const currentSeriesId = () => compositeSelectEl?.value || "";
  const currentWindow = () => timeWindowSelectEl?.value || "all";

  const setMode = (mode) => {
    activeMode = mode;

    modeButtons.forEach((button) => {
      button.classList.toggle("active", button.getAttribute("data-mode") === mode);
    });

    const v1Visible = mode === "v1";
    v1OnlyEls.forEach((el) => {
      el.style.display = v1Visible ? "" : "none";
    });

    v2PanelEl.style.display = v1Visible ? "none" : "block";

    if (!v1Visible) {
      loadV2Analytics();
    }
  };

  const renderAssumptions = (payload) => {
    methodEl.textContent = payload?.v2_metadata?.method ?? "—";
    lookbackEl.textContent = payload?.assumptions?.lookback_method ?? "—";

    const derived = payload?.derived_from?.canonical_series_id || currentSeriesId();
    derivedFromEl.textContent = derived || "—";
  };

  const renderAnalytics = (payload) => {
    clearTable(analyticsHeadEl, analyticsBodyEl);

    const headerRow = document.createElement("tr");
    ["Date", "MoM %", "YoY %", "Rolling mean 12", "Z-score 12"].forEach((label) => {
      const th = document.createElement("th");
      th.textContent = label;
      headerRow.appendChild(th);
    });
    analyticsHeadEl.appendChild(headerRow);

    const rows = Array.isArray(payload?.deltas) ? payload.deltas : [];
    rows.forEach((row) => {
      const tr = document.createElement("tr");
      [
        row.date,
        formatValue(row.mom_percent),
        formatValue(row.yoy_percent),
        formatValue(row.rolling_mean_12),
        formatValue(row.z_score_12)
      ].forEach((cellValue) => {
        const td = document.createElement("td");
        td.textContent = cellValue;
        tr.appendChild(td);
      });
      analyticsBodyEl.appendChild(tr);
    });
  };

  const renderComparison = (payload) => {
    clearTable(comparisonHeadEl, comparisonBodyEl);

    const headerRow = document.createElement("tr");
    ["Date", "Spread", "Ratio", "Ratio z-score 12"].forEach((label) => {
      const th = document.createElement("th");
      th.textContent = label;
      headerRow.appendChild(th);
    });
    comparisonHeadEl.appendChild(headerRow);

    const rows = Array.isArray(payload?.observations) ? payload.observations : [];
    rows.forEach((row) => {
      const tr = document.createElement("tr");
      [row.date, formatValue(row.spread_absolute), formatValue(row.ratio), formatValue(row.ratio_z_score_12)].forEach(
        (cellValue) => {
          const td = document.createElement("td");
          td.textContent = cellValue;
          tr.appendChild(td);
        }
      );
      comparisonBodyEl.appendChild(tr);
    });
  };

  const loadV2Analytics = async () => {
    if (activeMode !== "v2") {
      return;
    }

    const seriesId = currentSeriesId();
    if (!seriesId) {
      return;
    }

    const response = await fetch(
      `${API_BASE_URL}/v2/series/${encodeURIComponent(seriesId)}/analytics?time_window=${encodeURIComponent(currentWindow())}`
    );

    if (!response.ok) {
      renderAssumptions(null);
      clearTable(analyticsHeadEl, analyticsBodyEl);
      return;
    }

    const payload = await response.json();
    renderAssumptions(payload);
    renderAnalytics(payload);
  };

  const loadV2Comparison = async () => {
    if (activeMode !== "v2") {
      return;
    }

    const baseSeriesId = currentSeriesId();
    const comparisonSeriesId = againstInputEl.value.trim();

    if (!baseSeriesId || !comparisonSeriesId) {
      clearTable(comparisonHeadEl, comparisonBodyEl);
      return;
    }

    const response = await fetch(
      `${API_BASE_URL}/v2/series/${encodeURIComponent(baseSeriesId)}/comparison?against=${encodeURIComponent(comparisonSeriesId)}&time_window=${encodeURIComponent(currentWindow())}`
    );

    if (!response.ok) {
      clearTable(comparisonHeadEl, comparisonBodyEl);
      return;
    }

    const payload = await response.json();
    renderComparison(payload);
  };

  modeButtons.forEach((button) => {
    button.addEventListener("click", () => {
      setMode(button.getAttribute("data-mode"));
    });
  });

  compositeSelectEl?.addEventListener("change", () => {
    if (activeMode === "v2") {
      loadV2Analytics();
      loadV2Comparison();
    }
  });

  timeWindowSelectEl?.addEventListener("change", () => {
    if (activeMode === "v2") {
      loadV2Analytics();
      loadV2Comparison();
    }
  });

  loadComparisonBtnEl?.addEventListener("click", () => {
    loadV2Comparison();
  });

  setMode("v1");
})();
