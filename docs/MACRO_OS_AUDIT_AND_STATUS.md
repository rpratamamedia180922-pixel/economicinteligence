# Economic Intelligence OS — Repository Audit, Architecture Map & Feature Status Matrix

**Audit Date:** 2026-12-22
**Repository:** `https://github.com/rpratamamedia180922-pixel/economicinteligence.git`
**Live URL:** `https://economicinteligence.vercel.app/`

---

## 1. Repository & Stack Audit Summary

- **Frontend:** React 19, Vite 8, TypeScript, Tailwind CSS v4 (*The Economist* dense light newsprint + frosted glass Bento + crimson gradient accents), Zustand state store, ECharts 6 visualization, Dexie IndexedDB offline cache.
- **Backend:** Express (`server.ts`, 99+ REST endpoints including `/api/v1/macro-os/*`), Zod request validation, PostgreSQL via Drizzle ORM (Cloud SQL), `@google/genai` (`gemini-4-hydrogen`) for grounded macro research synthesis.
- **Access Model:** Direct public access via `src/middleware/auth.ts` (no login wall blocks manual resync or analytical views).
- **Existing Analytical Engines Reused (Zero Duplication):**
  - `src/engines/economicCalculations.ts` — YoY/MoM, Fisher real interest rate, FX return, volatility, Pearson correlation, surprise, regime classification.
  - `src/engines/phase4CalculationStatsEngine.ts` — Pearson/Spearman/Kendall/partial/rolling/cross-correlation, descriptive stats, hypothesis tests, OLS/Ridge/Lasso/ElasticNet/Quantile regression.
  - `src/engines/phase4MacroResearchEngine.ts` — Cycle assessment, structural breaks, event studies, cross-country comparison, custom composite indicators.
  - `src/engines/phase5StatisticalEconometricEngine.ts` & `phase5MlDlEnsembleNowcastEngine.ts` — ARIMA, SARIMA, VAR, VECM, Bayesian, State-Space Kalman, GARCH, ML, DL, Ensemble, Nowcasting, Backtesting.
  - `src/engines/macroOsIntelligenceEngine.ts` *(Added)* — Transmission Graph (lead-lag correlations), Growth-Inflation Regime Matrix, Recession Probability Proxy, Taylor Rule Reaction Function, Sovereign Debt Sustainability Analysis (DSA), Pure-Macro Shock Simulator, Cross-Asset Sensitivity.

---

## 2. Live Runtime Verification of External Data Providers

| Provider Code | Name | Actual Endpoint | Runtime Status (2026-12-22) | Auth Required | Notes |
|---|---|---|---|---|---|
| `WORLD_BANK` | World Bank Open Data API v2 (WDI) | `https://api.worldbank.org/v2/country/{iso3}/indicator/{code}?format=json` | **LIVE VERIFIED (HTTP 200)** | No | Syncs 16 WDI series across IDN, USA, CHN, SGP, MYS, JPN (GDP, CPI, Unemployment, Govt Debt, CA, Reserves, Credit, Trade, FDI). |
| `FRANKFURTER_ECB` | ECB / Frankfurter FX Reference | `https://api.frankfurter.dev/v1/latest?base=USD&symbols=IDR,EUR,CNY,SGD,JPY,MYR` | **LIVE VERIFIED (HTTP 200)** | No | Live daily FX reference rates persisted into PostgreSQL. |
| `FRED_US` | FRED / ALFRED | `https://api.stlouisfed.org/fred/series/observations` | `auth_required` | Yes (`FRED_API_KEY`) | Connector implemented; activates automatically when server key is configured. |
| `IMF_WEO` | IMF DataMapper API v1 | `https://www.imf.org/external/datamapper/api/v1` | **WAF BLOCKED (HTTP 403)** | No | Honestly flagged blocked from this server IP; use CSV/XLSX import or World Bank WDI mirror. |
| `BPS_IDN` | Badan Pusat Statistik | `https://webapi.bps.go.id` | `auth_required` | Yes | Reference/cached baselines in DB + CSV/XLSX import supported. |
| `BANK_INDONESIA` | Bank Indonesia | `https://www.bi.go.id` | `manual_csv_reference` | No | Reference/cached series in DB; FX complemented by live Frankfurter ECB API. |
| `KEMENKEU_IDN` | Kemenkeu RI (APBN / DJPPR) | `https://www.kemenkeu.go.id` | `manual_csv_reference` | No | Debt-to-GDP complemented by live World Bank `GC.DOD.TOTL.GD.ZS`. |
| `OJK_IDN` | Otoritas Jasa Keuangan | `https://www.ojk.go.id` | `manual_csv_reference` | No | Private credit complemented by live World Bank `FS.AST.PRVT.GD.ZS`. |
| `IDX_IDN` | Bursa Efek Indonesia | `https://www.idx.co.id` | `manual_csv_reference` | Yes | Proxy reference series for cross-asset correlation only. |
| `BIS`, `OECD`, `UNCTAD`, `ILOSTAT`, `FAOSTAT`, `MARKET_COMMODITY` | Institutional Portals | Documented in `src/lib/macroHubRegistry.ts` | `manual_csv_reference` | No/Optional | Compatible with CSV/XLSX ingestion pipeline. |
| `UN_COMTRADE`, `WTO`, `USDA_PSD`, `EIA` | Specialized APIs | Documented in `src/lib/macroHubRegistry.ts` | `auth_required` | Yes | Documented in Data Source Registry; no mock live claims. |

---

## 3. Target 15-Hub Architecture & Status Matrix

All 15 domains are registered canonically in `src/lib/macroHubRegistry.ts`, served via `/api/v1/macro-os/hubs` and `/api/v1/macro-os/hubs/:hubId`, and rendered inside `src/views/MacroOsIntelligenceView.tsx` (`Semua 15 Hub` tab inside Hub Indikator Makro).

| Hub | Domain | Canonical Indicators | Live API Support | Provenance Label | Status |
|---|---|---|---|---|---|
| HUB 01 | Global Macro Economic Intelligence | 7 (`GLB`, `USA`, `CHN`, `SGP`, `MYS`, `JPN`, `IDN` GDP) | World Bank `NY.GDP.MKTP.KD.ZG` | LIVE API + OFFICIAL DB | Operational |
| HUB 02 | Inflation & Cost of Living | 7 (IDN CPI, Core, Food, PPI, Exp, USA/CHN CPI) | World Bank `FP.CPI.TOTL.ZG` | LIVE API + OFFICIAL DB | Operational |
| HUB 03 | Monetary Policy & Central Bank | 5 (BI Rate, SBN 2Y/10Y, Fed, UST 10Y) | FRED (when keyed) | OFFICIAL DB + MODEL (Taylor) | Operational |
| HUB 04 | Labor Market & Employment | 2 (Unemployment, Wage Growth) | World Bank `SL.UEM.TOTL.ZS` | LIVE API + OFFICIAL DB | Operational |
| HUB 05 | Financial Conditions & Credit | 4 (Credit Growth, Private Credit % GDP, NPL, SBN 10Y) | World Bank `FS.AST.PRVT.GD.ZS` | LIVE API + OFFICIAL DB | Operational |
| HUB 06 | Fiscal Policy & Sovereign Debt | 4 (Fiscal Balance, Govt Debt, Primary Balance, SBN 10Y) | World Bank `GC.DOD.TOTL.GD.ZS` | LIVE API + MODEL (DSA) | Operational |
| HUB 07 | Global Trade & Supply Chain | 5 (Trade Balance, CA % GDP, Openness, FDI, PMI) | World Bank `BN.CAB.XOKA.GD.ZS`, `NE.TRD.GNFS.ZS`, `BX.KLT.DINV.WD.GD.ZS` | LIVE API + OFFICIAL DB | Operational |
| HUB 08 | Currency, FX & Global Liquidity | 6 (USD/EUR/CNY/SGD IDR, Reserves, Import Months) | Frankfurter ECB + World Bank `FI.RES.TOTL.CD` | LIVE API + OFFICIAL DB | Operational |
| HUB 09 | Commodities, Energy & Resource | 5 (Brent, Coal, CPO, Gold, Copper) | CSV/XLSX import | OFFICIAL DB | Operational |
| HUB 10 | Economic Sentiment & Expectations | 3 (PMI Mfg, Consumer Confidence, Inflation Exp) | Reference/Proxy | OFFICIAL DB + PROXY | Operational |
| HUB 11 | Geopolitical & Economic Risk | 4 (EPU Proxy, CDS 5Y Proxy, Sovereign Spread, NPL) | Reference/Proxy | PROXY + ALERTS | Operational |
| HUB 12 | Economic Forecasting & Nowcasting | Shared across macro series | Reuses Phase 5 Suite | MODEL + FORECAST | Operational |
| HUB 13 | Economic Regime & Business Cycle | Growth-Inflation Matrix & Recession Proxy | Derived from DB series | MODEL + PROXY | Operational |
| HUB 14 | Cross-Asset Macro Intelligence | 7 (IHSG Proxy, S&P 500 Proxy, Bonds, FX, Gold, Brent) | FX live, Equity proxy | MODEL + PROXY | Operational |
| HUB 15 | Indonesia Economic Intelligence | 13 core IDN indicators unified dossier | World Bank + Frankfurter ECB | LIVE API + OFFICIAL DB | Operational |

---

## 4. Key Gaps Identified & Remediations Implemented

1. **Disconnected Phase 5 Econometrics/ML Suite:** `Phase5ForecastingSuiteView.tsx` existed on disk but was unreachable in `App.tsx`. **Fixed:** mounted cleanly as the `Suite Ekonometrika & ML` tab inside `Proyeksi & Risiko`.
2. **Narrow World Bank Connector:** Previously synced only 3 WDI series sequentially. **Fixed:** expanded `src/services/connectors.ts` to 16 verified WDI series concurrently across 6 countries with proper unit scaling (reserves in USD Billions) and revision metadata.
3. **Missing Macro Domains (Credit, Fiscal, Trade, Liquidity, Sentiment, Risk, Cross-Asset):** Previously only 27 indicators across 8 basic categories were seeded. **Fixed:** added idempotent `ensureExpandedMacroIndicators()` (+24 indicators = **51 canonical indicators total**) with zero destructive schema changes.
4. **Honest IMF Endpoint Status:** Runtime check returned HTTP 403 WAF Access Denied for `www.imf.org/external/datamapper/api/v1`. **Documented honestly** as `waf_blocked_403` in `DATA_SOURCE_REGISTRY` instead of faking live responses.
5. **Out-of-the-Box Intelligence Features:** Added `MacroOsIntelligenceView.tsx` (`Intelligence Lab` tab inside `Hub Analitik Makro`) implementing interactive ECharts Transmission Network (lead-lag correlations with explicit non-causality disclosure), Growth-Inflation Regime Matrix, Recession Probability Proxy, Taylor Rule Reaction Function, Sovereign Debt Sustainability Analysis (5Y chart + `r−g` vs PB sensitivity matrix), Pure-Macro Shock Simulator, Cross-Asset Sensitivity Matrix, and the Verified Data Source Registry.

---

## 5. Verification Checklist

- [x] Idempotent indicator expansion preserves existing PostgreSQL data.
- [x] Direct public access preserved across all `/api/v1/macro-os/*` endpoints.
- [x] All user-provided simulation/policy parameters validated with Zod.
- [x] Strict provenance tagging distinguishes `LIVE API`, `OFFICIAL DB`, `MODEL`, `PROXY`, and `FORECAST`.
- [x] Unit tests added in `tests/macroOsEngine.test.ts`.
- [x] `compile_applet`, `lint_applet`, `npm test`, and live API endpoint checks executed.
