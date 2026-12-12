# ADR-0001: 10 Unified Hubs & Read-Only General Ledger Isolation

- **Status:** Accepted
- **Date:** 2026-12-12

## Context

The early codebase grew across five development phases into 34 separate sidebar menu items with overlapping destinations (e.g., duplicate Data Center entries, duplicate Industry and Global Macro views, three separate financial impact views, and two AI research workspaces). At the same time, executive users need absolute assurance that running macroeconomic stress tests or Monte Carlo simulations never corrupts actual corporate accounting baselines.

## Decision

1. **34 → 10 Unified Hubs:** Consolidate all navigation into 10 non-overlapping **Unified Hubs** (`src/lib/moduleCatalog.ts`) aligned to a 6-stage **Logical Thinking Flow**. Legacy `NavSectionId` identifiers remain resolvable via `resolveHubAndTab()` so internal deep links never break, while sub-modules render as accessible single-row tabs (`ModuleGuideBanner`).
2. **Read-Only General Ledger Isolation:** Treat baseline corporate financial records as **Actual General Ledger (Read-Only GL)**. All deterministic shocks, 1,000-trial Monte Carlo runs, and 16-line financial transmission projections execute inside an isolated **Scenario Simulation Layer** with explicit reconciliation checks (`Reconciliation Diff = Rp 0`).

## Consequences

- Zero duplicate menus in the sidebar while preserving 100% of analytical engines.
- CFOs and analysts can run aggressive stress tests freely without risk of mutating baseline actuals.
