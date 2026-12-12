# GLOSSARY.md — Economic Intelligence OS Ubiquitous Language

Canonical domain terminology for **Economic Intelligence OS**. Coding agents and contributors should use these exact terms in code, specs, tickets, tests, and UI copy rather than inventing synonyms.

## Core Architecture & Navigation

- **Unified Hub** (`UnifiedHubSpec` in `src/lib/moduleCatalog.ts`): One of the **10** top-level sidebar destinations that groups related analytical workflows under single-row accessible sub-module tabs. *Avoid:* "Phase 4 menu", "legacy sidebar section", or adding top-level duplicate routes.
- **Consolidation Ledger** (`CONSOLIDATION_LEDGER`): The explicit 34-to-10 mapping documenting how legacy overlapping menus were merged into the 10 Unified Hubs without losing any analytical engine.
- **Logical Thinking Flow** (`LOGICAL_FLOW_STAGES`): The 6-stage decision pipeline connecting raw data to executive action: (1) Data & Trust → (2) Macro Observation → (3) Econometric Diagnosis & Forecasting → (4) Corporate P&L Transmission → (5) Risk Radar & AI Synthesis → (6) Publication & PIN Governance.
- **Module Guide Banner** (`ModuleGuideBanner`): The contextual header rendered at the top of each Unified Hub explaining the hub's purpose in plain, persuasive Indonesian/English alongside sub-module tabs and upstream/downstream jump links.

## Financial & Macroeconomic Engines

- **Actual General Ledger (Read-Only GL)**: The company's baseline financial truth (`annualRevenueIdr`, `ebitdaMarginPct`, `totalDebtIdr`, and 16-line baseline positions). Strictly read-only during forecasting and stress testing.
- **Corporate Exposure Profile**: Calibrated sensitivity parameters (`importCostSharePct`, `fxHedgeRatioPct`, `floatingRateDebtIdr`, `energyShareOfCogsPct`, `demandGdpElasticity`, `priceInflationPassThroughPct`) that govern how macro shocks transmit into corporate P&L.
- **Scenario Simulation Layer**: Isolated write layer where deterministic macro shocks, **1,000-trial Monte Carlo** correlated simulations, and **Waterfall EBITDA Attribution** are computed and saved without mutating the Read-Only GL.
- **Reverse Stress Test**: Solver routine that finds the exact single-factor macro breakeven threshold (FX depreciation %, BI Rate bps, energy shock %, or GDP contraction pp) at which Net Income turns negative or Interest Coverage drops below `1,5x`.
- **Reconciliation Diff**: Accounting identity check ensuring summed driver attributions equal total EBITDA delta (`Rp 0` target variance).
- **Walk-Forward Backtest**: Out-of-sample time-series validation across the 7 forecast model families (`ARIMA`, `SARIMA`, `VAR`, `GARCH`, `StateSpace`, `ML_Ridge`, `Ensemble`) with zero future data leakage.
- **Human Approval Gate**: Governance checkpoint required before promoting forecast models to production or publishing AI-generated executive narratives.

## Infrastructure, Security & UI Standards

- **Embedded PGlite Mode**: Zero-configuration local PostgreSQL runtime (`@electric-sql/pglite`) used automatically when external `DATABASE_URL` / `SQL_HOST` credentials are absent (persisting to `%APPDATA%\Economic Intelligence OS\pgdata` on Windows desktop and running in-memory under Vitest).
- **Workspace PIN Security**: Server-enforced (`requirePinSession`) salted-`scrypt` 4–8 digit PIN gate stored in `user_preferences` (`user_uid = "__workspace_pin_security__"`), enabled by default (`123456`) with 5-attempt / 30-second lockout and optional inactivity auto-lock.
- **Rupiah Nominal Standard**: Mandatory `id-ID` number formatting rule (`src/lib/formatters.ts`) requiring every IDR monetary value to carry the `Rp ` prefix and dot (`.`) thousand separators (`Rp 4.850.000.000.000`, `Rp 15.890`, `-Rp 156.371.139.200`), compact `Rp ... M` on tight chart axes with full nominals in tooltips, and comma (`,`) decimals (`2,76%`).
- **Binance Financial Terminal Design System** (`DESIGN.md`): Visual token standard anchored on flat carbon-black canvas (`#0B0E11`), flat card surfaces (`#1E2329`), surface-step hairlines (`#2B3139`), single primary brand accent **Binance Yellow** (`#FCD535` with `#181A20` dark ink), and directional **Trading Up** (`#0ECB81`) / **Trading Down** (`#F6465D`) telemetry signals.
