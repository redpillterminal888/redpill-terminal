# RedPill Terminal V2 RFC

- **Status:** Draft
- **Target Release Family:** V2
- **Related Baseline:** V1 frozen at `v1.0.0`
- **Last Updated:** 2026-02-10

## 1) Purpose and Non-goals

### Purpose
This RFC defines the formal architecture and product contract for RedPill Terminal V2 as a **new, additive layer** that does not modify V1 behavior. V2 introduces analytical, comparative, and interpretive capabilities while preserving strict separation from V1 canonical, compliance-first outputs.

V2 is intended to:
- Add derived analytics and comparison layers on top of V1 canonical time-series data.
- Introduce explicit assumptions and method metadata for all derived outputs.
- Establish a dedicated V2 API namespace and UI surface that is operationally and semantically distinct from V1.
- Create a phased delivery plan with measurable success criteria.

### Non-goals
This RFC does **not**:
- Change any V1 endpoint, parameter, or response shape.
- Redefine canonical series identifiers, normalization rules, composite definitions, or `time_window` semantics.
- Merge V2-derived outputs into V1 canonical payload contracts.
- Define implementation code, deployment scripts, or storage migrations.
- Provide trading advice, recommendations, or prescriptive instructions.

---

## 2) V1 vs V2 Contract

| Dimension | V1 (Frozen) | V2 (Additive Layer) |
|---|---|---|
| Release status | Frozen at `v1.0.0` | Evolvable under V2 versioning |
| Objective | Canonical, read-only, descriptive access | Derived analytics, comparisons, and interpretive context |
| Data role | Source-of-truth canonical series payloads | Derived views computed from V1 data |
| Namespace | Existing V1 endpoints and UI sections | Dedicated `/v2/*` API and V2-labeled UI sections |
| Response semantics | Canonical payload shape (as defined in V1) | Schema includes assumptions, lineage, and method metadata |
| Allowed language | Neutral/descriptive only | Analytical/interpretive allowed with explicit assumptions |
| Traceability | Required to source observations | Required to V1 lineage + assumptions + method IDs |
| Change policy | No external behavior changes | Backward-compatible within V2 contracts per version policy |
| Exports | V1 raw/canonical exports | V2 derived exports with assumptions header block |
| Compliance stance | Compliance-first, non-advisory | Compliance-first, non-advisory; interpretation must remain non-prescriptive |

### Contract rules
1. V1 behavior remains immutable; V2 cannot alter V1 contracts.
2. V2 must be clearly labeled as derived and assumption-bound.
3. V2 outputs must always include lineage references to V1 source series and windows.
4. Any ambiguity between V1 and V2 semantics resolves in favor of V1 canonical meaning.

---

## 3) V2 Feature Taxonomy

V2 features are grouped by derivation complexity and interpretation level.

### Category A: Deterministic Transform Features
Features computed by explicit deterministic formulas from V1 observations.

Examples:
- Period-over-period deltas (absolute and percent): MoM, QoQ, YoY.
- Rolling windows: rolling mean, rolling standard deviation.
- Index rebasing: normalize to baseline date/index value.

Constraints:
- Formula IDs must be documented.
- Missing-data treatment must be explicit.

### Category B: Comparative Context Features
Features comparing two or more canonical series under a declared comparison frame.

Examples:
- Pairwise spread and ratio comparisons.
- Correlation snapshots over fixed windows.
- Relative acceleration/deceleration states.

Constraints:
- Window alignment rules must be specified.
- Cross-frequency harmonization assumptions must be explicit.

### Category C: Indicator and Regime Features
Features mapping derived statistics into labeled states.

Examples:
- Regime flags (`expanding`, `contracting`, `stable`) based on thresholds.
- Composite V2 indicators with weighted components.
- Volatility regime bands.

Constraints:
- Threshold source and rationale must be declared.
- Labeling policy must avoid advisory framing.

### Category D: Narrative and Explanation Features
Human-readable interpretation of V2 outputs.

Examples:
- Assumption-aware summary paragraphs.
- Structured explanation cards (what changed, where, under which assumptions).

Constraints:
- Must include assumptions and lineage references.
- Must avoid recommendations or predictive directives.

---

## 4) API Namespace Design (Schemas, Not Implementations)

## 4.1 Namespace principles
- All V2 endpoints MUST live under `/v2/`.
- V2 response payloads MUST include `v2_metadata`.
- V2 endpoints MUST NOT alter V1 endpoint behavior.

## 4.2 Proposed endpoint families
- `GET /v2/catalog`
- `GET /v2/series/:canonical_series_id/analytics`
- `GET /v2/series/:canonical_series_id/comparisons`
- `GET /v2/series/:canonical_series_id/indicators`
- `GET /v2/series/:canonical_series_id/narrative`
- `GET /v2/series/:canonical_series_id/export.csv`
- `GET /v2/series/:canonical_series_id/export.json`

## 4.3 Shared V2 response envelope (schema)

```json
{
  "v2_metadata": {
    "v2_schema_version": "2.0.0",
    "generated_at": "ISO-8601",
    "method_id": "string",
    "assumptions_profile_id": "string"
  },
  "lineage": {
    "source_series": [
      {
        "canonical_series_id": "string",
        "source_revision_id": "string|null"
      }
    ],
    "time_window": "12|24|60|all|custom",
    "observation_count": 0
  },
  "assumptions": {
    "lookback_window": "string",
    "alignment_rule": "string",
    "missing_data_policy": "string",
    "threshold_policy": "string|null"
  },
  "data": {}
}
```

## 4.4 Example schema: `/v2/series/:canonical_series_id/analytics`

`data` payload shape (illustrative):

```json
{
  "canonical_series_id": "string",
  "metrics": [
    {
      "metric_id": "mom_delta_pct",
      "date": "YYYY-MM-DD",
      "value": 0.0,
      "unit": "percent"
    }
  ]
}
```

## 4.5 Example schema: `/v2/series/:canonical_series_id/comparisons`

```json
{
  "base_series_id": "string",
  "comparison_series_id": "string",
  "comparison_metrics": [
    {
      "metric_id": "spread",
      "date": "YYYY-MM-DD",
      "value": 0.0,
      "unit": "raw"
    }
  ]
}
```

## 4.6 Example schema: `/v2/series/:canonical_series_id/indicators`

```json
{
  "canonical_series_id": "string",
  "indicators": [
    {
      "indicator_id": "liquidity_regime_v2",
      "date": "YYYY-MM-DD",
      "state": "stable",
      "score": 0.0
    }
  ]
}
```

## 4.7 Example schema: `/v2/series/:canonical_series_id/narrative`

```json
{
  "canonical_series_id": "string",
  "sentences": [
    "Derived metric X moved from A to B under assumptions profile P."
  ],
  "narrative_scope": "analytical_context"
}
```

## 4.8 V2 export schemas
- CSV: first column `date`, remaining columns per metric/series context.
- JSON: must include shared V2 envelope plus `data` payload.
- Exports must include assumption and lineage fields; they are not canonical V1 exports.

---

## 5) Assumptions and Lineage Model

## 5.1 Assumptions model requirements
Every V2 output must carry an explicit assumptions object with, at minimum:
- `lookback_window`
- `alignment_rule`
- `missing_data_policy`
- `threshold_policy` (if applicable)
- `normalization_or_scaling_policy` (if applicable)

Assumptions must be:
- Deterministic and machine-readable.
- Versioned via `assumptions_profile_id`.
- Documented in human-readable form for UI display.

## 5.2 Lineage model requirements
Lineage must support full trace from V2 output back to V1 observations:
- Source canonical series IDs.
- Referenced revision IDs or snapshot IDs where applicable.
- Time window and effective observation count.
- Method identifier and schema version.

## 5.3 Governance rules
- Changes to method logic require new `method_id` versioning.
- Changes to assumptions defaults require new `assumptions_profile_id`.
- Lineage omission is a contract violation for V2 endpoints.

---

## 6) UI Separation Principles

V2 UI must be visually and semantically distinct from V1.

### Principles
1. **Surface separation**
   - V1 and V2 rendered in separate sections/tabs/views.
   - V2 components must be explicitly labeled (e.g., `Derived (V2)`).

2. **Semantic separation**
   - V1 labels emphasize canonical/descriptive outputs.
   - V2 labels emphasize derived/assumption-bound outputs.

3. **Disclosure-first UX**
   - Assumptions must be visible near each V2 analytic artifact.
   - Lineage and method metadata accessible inline or via detail panel.

4. **Non-interference**
   - No V2 control may alter V1 rendering or V1 API requests.
   - V2 state changes must remain in V2 state domains.

5. **Language policy**
   - V2 may interpret trends but must remain non-prescriptive.
   - No recommendation or advisory verbs in any generated text.

---

## 7) Delivery Phases and Success Criteria

## 7.1 Delivery phases

### Phase V2-A: Foundation
Scope:
- `/v2/catalog`
- `/v2/.../analytics` deterministic metrics
- Shared assumptions/lineage envelope
- Initial V2 UI section with assumptions disclosure

Exit criteria:
- Zero regressions in V1 endpoint outputs.
- V2 analytics responses validate against schema.
- Assumptions and lineage fields present in 100% of V2 responses.

### Phase V2-B: Comparative and Indicator Layer
Scope:
- `/v2/.../comparisons`
- `/v2/.../indicators`
- Regime labeling and threshold documentation

Exit criteria:
- Comparison alignment rules documented and testable.
- Indicator state outputs include threshold metadata.
- Compliance review confirms non-advisory language.

### Phase V2-C: Narrative and Export Layer
Scope:
- `/v2/.../narrative`
- `/v2/.../export.csv` and `/v2/.../export.json`
- UI export affordances for V2 artifacts only

Exit criteria:
- Narrative outputs include explicit assumptions references.
- V2 exports include full envelope (metadata + lineage + assumptions).
- End-user docs clearly distinguish V1 canonical exports vs V2 derived exports.

## 7.2 Program-level success criteria
- **Contract integrity:** V1 API/UI snapshots unchanged before and after V2 rollout.
- **Traceability:** 100% of V2 outputs trace back to V1 source series and windows.
- **Transparency:** 100% of V2 responses include assumptions and method metadata.
- **Compliance:** No advisory or predictive directives in V2 generated narratives.
- **Adoption:** Users can distinguish V1 canonical vs V2 derived outputs without ambiguity.

---

## Appendix A: RFC Conformance Checklist

- [ ] V1 endpoint behavior unchanged.
- [ ] All new endpoints under `/v2/*`.
- [ ] Shared V2 metadata envelope implemented.
- [ ] Assumptions profile versioning defined.
- [ ] Method ID versioning defined.
- [ ] Lineage completeness verified.
- [ ] UI labels explicitly distinguish V1 and V2.
- [ ] Documentation includes V1 vs V2 contract table.

