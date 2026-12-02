# API_AUDIT.md
**Phase:** PHASE 0 – Repository Audit  

## 1. Existing API Audit
- **Existing Server File:** Tidak ada (`server.ts` belum dibuat).
- **Existing API Endpoints:** `0` endpoint.
- **Collision Risk:** Rendah/Nihil (greenfield). Seluruh namespace `/api/v1/*` dapat dirancang bersih tanpa konflik.
- **Dev Server Constraint:** Dev server wajib berjalan pada port `3000` dengan `server.ts` menjalankan Express dan mounting `vite.middlewares` (`"dev": "tsx server.ts"`).

## 2. Planned API Surface (`/api/v1/*`)
- `/api/v1/health` — Readiness & dependency health check.
- `/api/v1/auth/*` — Session validation, profile, organization/company switch, RBAC claims.
- `/api/v1/indicators/*` & `/api/v1/observations/*` — Master indicators, time-series observations, data revisions, frequency alignment, CSV/XLSX import, sync cursor.
- `/api/v1/connectors/*` — External provider sync (World Bank, IMF, FRED, BI/BPS adapters).
- `/api/v1/analytics/*` — Centralized economic calculations (YoY, MoM, Real Rate, Volatility, Correlation, Regime, Elasticity).
- `/api/v1/forecasts/*` — Model training, walk-forward backtest, prediction intervals, ensemble forecasts.
- `/api/v1/scenarios/*` — Base/Optimistic/Pessimistic/Severe/Custom scenarios, Monte Carlo, reverse stress testing, historical shock replay.
- `/api/v1/financial-impact/*` — Macro-to-financial transmission (Revenue, COGS, OPEX, EBITDA, Net Income, Working Capital, Cash Flow, Ratios) dengan pemisahan ketat Actual vs Approved Forecast vs Scenario vs Simulation.
- `/api/v1/risk/*` — Risk radar, alerts, risk register, action plans.
- `/api/v1/ai/*` — Multi-agent orchestration pipeline, evidence retrieval, audit trace, human approval gates.
- `/api/v1/reports/*` — Report generation & PDF/XLSX/CSV export.
