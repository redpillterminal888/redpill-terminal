# RedPill Terminal

## V1 – Frozen (Effective Release v1.0.0)
RedPill Terminal is now **frozen at V1.0.0** for API/UI/export behavior stability and compliance consistency.

What is frozen:
- Existing V1 API endpoints, request parameters, and response shapes
- Canonical series identifiers, normalization rules, composite definitions, and `time_window` semantics
- Read-only and compliance-first product behavior (descriptive only, no advisory output)

Why it is frozen:
- Preserve downstream integration reliability for subscribers
- Maintain auditability and traceability commitments
- Prevent accidental scope expansion into non-V1 behavior

Any net-new functionality must be designed and released as **V2** without modifying V1 external behavior.

## Product Vision (V1 Scope)
RedPill Terminal is a subscription-based market intelligence platform that delivers structured access to public monetary, fiscal, and macroeconomic data. The platform is compliance-first, neutral, and strictly descriptive—no trading signals, forecasts, or financial advice. Users purchase clarity and context, not predictions.

V1 scope is focused on U.S. and Euro Area data from:
- Federal Reserve (FED)
- U.S. Treasury
- European Central Bank (ECB)
- Eurostat
- U.S. Bureau of Economic Analysis (BEA)

Core V1 capabilities:
- Institutional data ingestion and normalization
- Central bank balance sheet tracking
- Liquidity and debt time-series visualization
- Basic AI-assisted descriptive summaries (fully traceable)
- Read-only, decision-oriented dashboards

Non-goals for V1:
- Alerts and notifications
- Real-time or intraday data
- Predictive or advisory features
- Multilingual UX (architectural readiness only)

## Architectural Principles
- **Compliance-first**: neutral language, no advisory framing, strict traceability.
- **Data integrity**: immutable versioning and revision history for official data.
- **Transparency**: all AI outputs must cite exact series and data points.
- **Scalability**: SaaS-ready multi-tenant architecture with future enterprise add-ons.

## High-Level System Components

### 1) Data Ingestion & Source Management
- Source registry with metadata: provider, cadence, licensing, and release calendar.
- ETL pipelines per institution with scheduled daily/monthly ingestion.
- Validation checks for schema, completeness, and revision detection.

### 2) Normalization & Canonical Data Model
- Canonical series identifiers and consistent units/scales.
- Frequency alignment (monthly/quarterly/daily) with documented transforms.
- Derived series computation (limited set of ratios/growth rates).

### 3) Data Integrity & Revision Tracking
- Immutable versioning of all official revisions (original vs revised values).
- Full audit trail of changes with timestamps and source references.

### 4) Time-Series Storage & Query Layer
- Optimized time-series datastore for multi-frequency macro data.
- Query service for slicing, aggregation, and dashboard datasets.

### 5) Analytics & Structural Change Detection
- Statistical detection of significant deviations and sustained shifts.
- Historical comparability via data-driven similarity metrics (no curated narratives).

### 6) AI-Assisted Synthesis (Descriptive Only)
- Strictly factual summaries (e.g., “X increased by Y over Z period”).
- Mandatory citation of series IDs and data points used.
- Guardrails to prevent forward-looking or advisory language.

### 7) Dashboards & Visualization
- Read-only, neutral dashboards oriented to macro context.
- Views for balance sheets, liquidity, debt, and structural changes.
- Clear provenance markers and revision visibility.

### 8) Platform Services
- Authentication, billing, and subscription tiering.
- Tenant-aware access controls and audit logging (enterprise-ready later).

## Key Architectural Challenges & Mitigations

1) **Data heterogeneity & normalization debt**
   - Mitigation: canonical schema, source-specific ETL adapters, strict metadata.

2) **Revision tracking complexity**
   - Mitigation: versioned series storage with immutable snapshots and diffs.

3) **Compliance-first AI**
   - Mitigation: controlled templates, lexical guardrails, and enforced citations.

4) **Historical comparability accuracy**
   - Mitigation: transparent similarity metrics with documented parameters.

5) **Performance at scale**
   - Mitigation: time-series optimized storage, caching, and pre-aggregations.

## V1 Architecture Blueprint (Logical)

```
[Institutional Sources]
        |
        v
[ETL & Validation] -> [Normalization & Canonical Model] -> [Versioned Time-Series Store]
        |                                                   |
        v                                                   v
[Revision Tracking & Audit]                        [Analytics & Similarity Engine]
        |                                                   |
        v                                                   v
              [AI Descriptive Synthesis + Traceability]
                                |
                                v
                       [Read-Only Dashboards]
```

## V1 Roadmap (Phased)

### Phase 1: Foundations
- Source registry and ingestion pipelines for FED, Treasury, ECB, Eurostat, BEA.
- Canonical schema, unit normalization, and series ID strategy.
- Versioned storage with revision history.

### Phase 2: Core Analytics
- Balance sheet tracking, liquidity/debt visualizations.
- Basic statistical anomaly detection and similarity scoring.

### Phase 3: AI Synthesis & Dashboards
- Traceable descriptive summaries.
- Read-only dashboard views with provenance and revision visibility.

### Phase 4: SaaS Readiness
- Subscription tiering, tenant isolation, and usage tracking.

## Open Decisions (Post-V1 Considerations)
- Cloud provider selection (AWS vs GCP).
- Enterprise features (SSO, audit exports).
- Multilingual UX rollout.

## Compliance & Language Guidance
- Always descriptive and factual.
- No imperatives (e.g., “should,” “buy,” “sell”).
- No predictive language (e.g., “will,” “likely,” “expect”).
- Ensure every narrative is traceable to data.

## Repository Structure (V1)

```
redpill-terminal/
├── apps/
│   ├── api/
│   │   ├── README.md
│   │   └── src/
│   └── web/
│       ├── README.md
│       └── src/
├── packages/
│   ├── ingestion/
│   │   ├── README.md
│   │   └── src/
│   ├── normalization/
│   │   ├── README.md
│   │   └── src/
│   ├── storage/
│   │   ├── README.md
│   │   └── src/
│   ├── analytics/
│   │   ├── README.md
│   │   └── src/
│   ├── ai-synthesis/
│   │   ├── README.md
│   │   └── src/
│   └── ui/
│       ├── README.md
│       └── src/
├── docs/
│   ├── architecture/
│   │   ├── overview.md
│   │   ├── data-pipeline.md
│   │   ├── data-model.md
│   │   └── versioning.md
│   ├── compliance/
│   │   ├── language-guidelines.md
│   │   ├── data-provenance.md
│   │   └── revision-policy.md
│   ├── product/
│   │   ├── v1-scope.md
│   │   └── roadmap.md
│   └── README.md
├── infra/
│   ├── README.md
│   └── environments/
├── scripts/
│   └── README.md
├── .github/
│   ├── workflows/
│   └── pull_request_template.md
├── LICENSE
└── README.md
```

### Folder & File Responsibilities

#### `apps/`
- **`apps/api/`**: API service entrypoint that orchestrates data retrieval, analytics, and AI synthesis for the frontend. Keep business logic in packages.
- **`apps/web/`**: Frontend application (read-only dashboards) consuming the API.

#### `packages/`
- **`packages/ingestion/`**: Source adapters, schedules, and ingestion workflows for FED, Treasury, ECB, Eurostat, and BEA.
- **`packages/normalization/`**: Canonical schema, unit normalization, frequency alignment, and derived series rules.
- **`packages/storage/`**: Time-series storage abstraction, revision versioning, and query helpers.
- **`packages/analytics/`**: Statistical anomaly detection and historical comparability logic.
- **`packages/ai-synthesis/`**: Descriptive-only summarization with mandatory citations.
- **`packages/ui/`**: Shared UI components and design primitives for compliance-first dashboards.

#### `docs/`
- **`docs/architecture/overview.md`**: System overview and module boundaries.
- **`docs/architecture/data-pipeline.md`**: Ingestion → normalization → storage flow.
- **`docs/architecture/data-model.md`**: Canonical series identifiers, units, metadata.
- **`docs/architecture/versioning.md`**: Revision tracking, immutability, and audit strategy.
- **`docs/compliance/language-guidelines.md`**: Neutral, non-advisory language standards.
- **`docs/compliance/data-provenance.md`**: Traceability and citation expectations.
- **`docs/compliance/revision-policy.md`**: Handling official revisions and user visibility.
- **`docs/product/v1-scope.md`**: Approved V1 scope and non-goals.
- **`docs/product/roadmap.md`**: Phased roadmap beyond V1.
- **`docs/README.md`**: Documentation index and navigation.

#### `infra/`
- Deployment and environment configuration (cloud-agnostic), isolated from application code.

#### `scripts/`
- Operational utilities (data checks, local setup), kept minimal for a small team.

#### `.github/`
- CI workflows and PR template (compliance and documentation checklist).

## Getting Started (Placeholder)

```bash
npm install
npm run dev
```

The placeholder API runs on `http://localhost:4000` and the placeholder web UI runs on `http://localhost:3000`.

## Local Development (V1)

### Single Command
```bash
npm run dev
```

This command:
1. Seeds local JSON storage with two canonical series snapshots (FED and U.S. Treasury).
2. Starts the API (`http://localhost:4000`) and the web dashboard (`http://localhost:3000`).

Optional normalization examples:
```bash
npm --workspace packages/normalization run normalize:fed-walcl
npm --workspace packages/normalization run normalize:us-treasury-debt
npm --workspace packages/normalization run build:composite-fed-ust
```

### Assumptions & Limitations
- Local JSON storage is used for V1 development only.
- Seeded series:
  - `FED.WALCL.TOTAL_ASSETS`
  - `UST.DEBT_TO_PENNY.TOTAL_PUBLIC_DEBT_OUTSTANDING`
- No authentication, pagination, analytics, or AI synthesis in V1.
