# Ingestion Package

## Responsibility
- Source adapters for FED, Treasury, ECB, Eurostat, and BEA.
- Scheduling and ingestion workflows.
- Validation of source schema and completeness.

## V1 Ingested Series

### 1) FED
- **Series**: WALCL (Federal Reserve Total Assets)
- **Source URL**: https://fred.stlouisfed.org/graph/fredgraph.csv?id=WALCL
- **Canonical Series ID**: `FED.WALCL.TOTAL_ASSETS`
- **Why chosen**: Stable, well-known balance sheet total assets series aligned with V1 scope.

### 2) U.S. Treasury
- **Series**: Total Public Debt Outstanding (`tot_pub_debt_out_amt`)
- **Source URL**: https://api.fiscaldata.treasury.gov/services/api/fiscal_service/v2/accounting/od/debt_to_penny?fields=record_date,tot_pub_debt_out_amt&sort=record_date&page[size]=5000
- **Canonical Series ID**: `UST.DEBT_TO_PENNY.TOTAL_PUBLIC_DEBT_OUTSTANDING`
- **Why chosen**: Official Treasury debt series aligned with V1 debt tracking requirements.

## Run V1 Ingestion Scripts
```bash
npm --workspace packages/ingestion run ingest:fed-walcl
npm --workspace packages/ingestion run ingest:us-treasury-debt
```

### Output and storage behavior
- FED script writes normalized JSON to `packages/ingestion/data/fed-walcl.json`.
- Treasury script writes normalized JSON to `packages/ingestion/data/us-treasury-debt.json` and stores a snapshot via `packages/storage` JSON storage.

## Boundaries
- No normalization or derived series logic.
- No analytics or AI synthesis.
- No presentation/UI code.
