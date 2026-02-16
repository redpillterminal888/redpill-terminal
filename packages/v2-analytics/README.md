# V2 Analytics Package

## Purpose
`packages/v2-analytics` provides deterministic, read-only analytics derived from V1 canonical snapshots.

This package is part of the V2 layer and does not modify V1 code or storage.

## Scope (V2-A)
Implemented methods:
- `delta.mom_yoy_rolling_regime_momentum.v4`
  - computes period-over-period deltas for a **single canonical series**
  - appends rolling statistics for each observation
  - supports:
    - MoM absolute and percent
    - YoY absolute and percent
    - 12-observation rolling mean
    - 12-observation rolling population standard deviation
    - 12-observation z-score (level-based)
    - 12-observation MoM percent z-score
    - 12-observation YoY percent z-score
    - deterministic momentum regime classification
- `comparison.spread_ratio_rolling.v1`
  - computes deterministic comparison analytics between two canonical series
  - aligns observations by exact date intersection only
  - supports:
    - spread absolute and percent
    - ratio
    - ratio rolling mean/std/z-score over a fixed prior 12-observation window

## API exposure contract
This package is designed to be exposed only through `/v2/*` API namespaces.

## Inputs
### Single-series function
`buildMomYoyDeltaAnalytics({ latestSnapshot, timeWindow })`

- `latestSnapshot`: latest V1 snapshot object containing `series_payload`
- `timeWindow`: optional; one of `12 | 24 | 60 | all`

### Comparison function
`buildSeriesComparisonAnalytics({ baseSeriesPayload, comparisonSeriesPayload })`

- `baseSeriesPayload`: canonical payload with scalar `observations[].value`
- `comparisonSeriesPayload`: canonical payload with scalar `observations[].value`

## Formula definitions

### A) Single-series deltas and rolling
Given observation value `x_t`:

- MoM absolute: `mom_absolute_t = x_t - x_{t-1}`
- MoM percent: `mom_percent_t = ((x_t - x_{t-1}) / x_{t-1}) * 100`
- YoY absolute: `yoy_absolute_t = x_t - x_{t-12}`
- YoY percent: `yoy_percent_t = ((x_t - x_{t-12}) / x_{t-12}) * 100`

For rolling metrics, let the prior 12-value set be:
`W_t = {x_{t-12}, x_{t-11}, ..., x_{t-1}}`

- Rolling mean: `rolling_mean_12_t = (1/12) * Σ(x in W_t) x`
- Rolling population variance:
  `rolling_var_12_t = (1/12) * Σ(x in W_t) (x - rolling_mean_12_t)^2`
- Rolling population standard deviation:
  `rolling_std_12_t = sqrt(rolling_var_12_t)`
- Z-score:
  `z_score_12_t = (x_t - rolling_mean_12_t) / rolling_std_12_t`


### B) Single-series deterministic regime classification
Regime classification is additive and derived from existing numeric fields (`z_score_12`, `mom_percent`, `yoy_percent`).

| Condition | Output field | Value |
|---|---|---|
| `z_score_12 > 2` | `regime_level` | `elevated` |
| `z_score_12 < -2` | `regime_level` | `compressed` |
| `-1 <= z_score_12 <= 1` | `regime_level` | `neutral` |
| otherwise | `regime_level` | `null` |
| `mom_percent > 0` and `yoy_percent > 0` | `regime_trend` | `expansion` |
| `mom_percent < 0` and `yoy_percent < 0` | `regime_trend` | `contraction` |
| otherwise | `regime_trend` | `mixed` |

Deterministic-only notice:
- These regime fields are rule-based classifications only.
- They provide no predictive signal, recommendation, or advisory output.


### C) Rate-of-change z-score normalization
In addition to level-based z-score (`z_score_12`), the package computes z-scores on **rate-of-change series**:

- `mom_z_score_12`: z-score of `mom_percent` relative to prior 12 `mom_percent` values
- `yoy_z_score_12`: z-score of `yoy_percent` relative to prior 12 `yoy_percent` values

Formally, for a generic rate series `r_t` (either `mom_percent_t` or `yoy_percent_t`) with prior window:
`Q_t = {r_{t-12}, r_{t-11}, ..., r_{t-1}}`

- `rate_mean_12_t = (1/12) * Σ(q in Q_t) q`
- `rate_var_12_t = (1/12) * Σ(q in Q_t) (q - rate_mean_12_t)^2`
- `rate_std_12_t = sqrt(rate_var_12_t)`
- `rate_z_score_12_t = (r_t - rate_mean_12_t) / rate_std_12_t`

Difference between z-score types:
- `z_score_12` is computed on the **level** (`value`).
- `mom_z_score_12` and `yoy_z_score_12` are computed on **rate-of-change** series (`mom_percent`, `yoy_percent`).

Statistical rationale (descriptive):
- Rate-of-change series are often closer to stationarity than raw levels for macroeconomic time series.
- This can improve comparability of standardized deviations across time windows.

Momentum regime rule (deterministic):
- If `mom_z_score_12 > 2` => `regime_momentum_level = "accelerating"`
- If `mom_z_score_12 < -2` => `regime_momentum_level = "decelerating"`
- Otherwise => `regime_momentum_level = "stable"`

### D) Comparison spreads, ratio, and rolling ratio
For aligned date `t` with values `b_t` (base) and `c_t` (comparison):

- Alignment rule: exact date intersection only.
- Spread absolute: `spread_absolute_t = b_t - c_t`
- Spread percent: `spread_percent_t = ((b_t - c_t) / c_t) * 100`
- Ratio: `ratio_t = b_t / c_t`

If `c_t` is `0` or `null`, then:
- `spread_percent_t = null`
- `ratio_t = null`

For ratio rolling metrics, let the prior aligned 12-ratio set be:
`R_t = {ratio_{t-12}, ratio_{t-11}, ..., ratio_{t-1}}`

- Ratio rolling mean:
  `ratio_rolling_mean_12_t = (1/12) * Σ(r in R_t) r`
- Ratio rolling population variance:
  `ratio_rolling_var_12_t = (1/12) * Σ(r in R_t) (r - ratio_rolling_mean_12_t)^2`
- Ratio rolling population std:
  `ratio_rolling_std_12_t = sqrt(ratio_rolling_var_12_t)`
- Ratio z-score:
  `ratio_z_score_12_t = (ratio_t - ratio_rolling_mean_12_t) / ratio_rolling_std_12_t`

## Null semantics
- Rolling fields are `null` if fewer than 12 prior observations exist.
- Any metric requiring missing/non-numeric input values returns `null`.
- Percent deltas/spreads are `null` when denominator is `0` or `null`.
- Z-scores are `null` when corresponding rolling std is `0`.
- `mom_z_score_12` / `yoy_z_score_12` are `null` when fewer than 12 prior rate observations exist, prior window contains null/non-numeric rates, or rolling rate std is `0`.
- `regime_level` is `null` when z-score is outside the neutral band and does not breach elevated/compressed thresholds, or when z-score is null.
- `regime_trend` defaults to `mixed` when MoM/YoY sign agreement is not both positive or both negative.

## Output metadata contracts
### Single-series payload
- `v2_metadata.version = "v2.0.0-alpha"`
- `v2_metadata.method = "delta.mom_yoy_rolling_regime_momentum.v4"`
- `derived_from.canonical_series_id`

### Comparison payload
- `v2_metadata.version = "v2.0.0-alpha"`
- `v2_metadata.method = "comparison.spread_ratio_rolling.v1"`
- `derived_from.base_canonical_series_id`
- `derived_from.comparison_canonical_series_id`

## Example comparison output JSON
```json
{
  "v2_metadata": {
    "version": "v2.0.0-alpha",
    "method": "comparison.spread_ratio_rolling.v1",
    "generated_at": "2026-02-10T20:00:00.000Z"
  },
  "derived_from": {
    "base_canonical_series_id": "SERIES.BASE",
    "comparison_canonical_series_id": "SERIES.COMP"
  },
  "assumptions": {
    "alignment_rule": "Exact date intersection only between base and comparison series.",
    "null_semantics": "spread_percent and ratio are null when comparison value is null or 0. ratio rolling fields are null if fewer than 12 prior aligned ratios exist, if any prior ratio is null, or if ratio rolling std is 0.",
    "rolling_window": "Fixed 12 prior aligned observations (excluding current) with population standard deviation.",
    "ordering": "Aligned observations preserve base series payload order."
  },
  "comparisons": [
    {
      "date": "2024-01-31",
      "base_value": 110,
      "comparison_value": 100,
      "spread_absolute": 10,
      "spread_percent": 10,
      "ratio": 1.1,
      "ratio_rolling_mean_12": null,
      "ratio_rolling_std_12": null,
      "ratio_z_score_12": null
    }
  ]
}
```

## Determinism and constraints
- Deterministic math only.
- Classification labels are deterministic outputs of fixed numeric rules.
- No predictive or advisory semantics are implied by regime labels.
- No AI synthesis.
- Read-only derived payload generation only.
