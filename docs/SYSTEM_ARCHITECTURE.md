# Economic Intelligence & Macro Analysis OS — Architecture & Deliverables Summary

## 1. System Architecture
- **Frontend SPA:** React 19 + TypeScript + Tailwind CSS v4 (Institutional Dark Theme `#080D17` / `#111827` / `#6578FF` / `#22C9A0`) + Apache ECharts + OpenUI-compatible structured reports.
- **Local Indexing & Offline Sync:** Dexie.js (`MacroIntelligenceLocalDB`) with incremental `updated_at` cursor synchronization, offline mutation queue, and server-authoritative conflict resolution.
- **Backend API:** Modular Monolith Express server (`server.ts`, Port 3000) with direct public workspace access and database-backed application context.
- **Database:** Cloud SQL PostgreSQL (`asia-southeast1`) managed with Drizzle ORM (`src/db/schema.ts`, 25 relational tables covering Enterprise, Economic Master, Observations/Revisions, Analytics, Forecasting, Scenarios, Finance OS/GL/Exposures, Risk, AI Runs, and Reports).
- **Quantitative Engines (`src/engines/`):**
  - `economicCalculations.ts`: Centralized formulas with explicit expression, inputs, unit, methodology, and validation status.
  - `forecastingEngine.ts`: ARIMA, SARIMA, VAR, GARCH, State-Space, Ridge ML, and Ensemble with zero-leakage expanding-window walk-forward backtest.
  - `financialImpactEngine.ts`: Macro-to-P&L/Cash Flow/Working Capital transmission with 0.00 IDR attribution reconciliation and strict separation from Actual GL.
  - `scenarioEngine.ts`: Preset & custom shocks, 1,000-trial correlated Monte Carlo simulation, and Reverse Stress Testing.
- **Multi-Agent AI (`src/services/aiOrchestrator.ts`):** 12 specialized agents orchestrated server-side via `@google/genai` (`gemini-4-hydrogen`) with structured 12-section institutional report, database provenance evidence, and human approval gate.
- **External Data Connectors (`src/services/connectors.ts`):** Live ECB/Frankfurter FX API, World Bank Open Data API v2, FRED API adapter, and CSV/XLSX/Manual ingestion with revision audit log.
