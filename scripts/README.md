# Scripts

Operational helpers for local setup, data checks, and automation.

## V1 local scripts
- `node scripts/seed-local.js`: seed local JSON storage with FED and U.S. Treasury snapshots.
- `node scripts/start-local.js`: start API (`:4000`) and web dashboard (`:3000`).
- `npm --workspace packages/normalization run normalize:fed-walcl`: deterministic weekly->monthly + units normalization for FED WALCL.

- `npm --workspace packages/normalization run normalize:us-treasury-debt`: deterministic daily->monthly + units normalization for U.S. Treasury debt.

- `npm --workspace packages/normalization run build:composite-fed-ust`: build monthly side-by-side composite from normalized FED and U.S. Treasury series.
