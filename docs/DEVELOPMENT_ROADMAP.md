# DEVELOPMENT_ROADMAP.md
**Phase:** PHASE 0 – Repository Audit  

## Master Phased Execution Plan (Phases 0–16)
| Phase | Nama Phase | Objective Utama | Dependency Kritis |
|---|---|---|---|
| **Phase 0** | Repository Audit | Audit codebase, Supabase, OpenUI, IndexedDB, Finance OS, risiko | Selesai (Dokumen ini) |
| **Phase 1** | Architecture & PRD Validation | Finalisasi PRD, API contract, domain boundaries, data dictionary | Persetujuan user pada Phase 0 |
| **Phase 2** | Database & Supabase Foundation | Provisioning DB, 10 domain migrations, indexes, audit triggers, seed master | Konfirmasi DB (Supabase vs Cloud SQL) |
| **Phase 3** | Authentication & Authorization | Auth flow, session, 12-role RBAC, tenant & company isolation, RLS | Phase 2 |
| **Phase 4** | Local Index & Synchronization | IndexedDB (Dexie.js), cursor incremental sync, offline queue, conflict resolution | Phase 2, 3 |
| **Phase 5** | OpenUI Design System & App Shell | Institutional Dark Theme tokens, 19-menu permission-aware shell, reusable UI | Phase 1, 3 |
| **Phase 6** | Economic Data Center (Mod 01) | Master indicator/country/source, CSV/XLSX/manual upload, official API connectors, revisions | Phase 2, 4, 5 |
| **Phase 8** | Economic Calculation Engine | Centralized formula service (YoY, MoM, Real Rate, Volatility, Correlation, Regime, Elasticity) | Phase 6 |
| **Phase 7** | Economic Modules 02–09 | Inflation, Rates, FX, Commodity, GDP, Labor, Industry, Global Intelligence | Phase 6, 8 |
| **Phase 9** | Forecasting & Nowcasting (Mod 10) | ARIMA/SARIMA/VAR/GARCH/ML ensemble, walk-forward backtest, data vintage | Phase 8 |
| **Phase 13/10** | Finance OS Integration & Impact (Mod 12) | COA/GL/Costing/Budget/Treasury schema & Macro-to-Financial transmission engine | Phase 2, 8 |
| **Phase 11** | Scenario & Stress Testing (Mod 11) | Base/Opt/Pess/Severe/Custom, Monte Carlo, reverse stress test, shock replay | Phase 9, 10 |
| **Phase 12** | Multi-Agent AI Intelligence | 12 Specialized Agents via `@google/genai`, OpenUI streaming UI, evidence & audit trail | Phase 8, 9, 10, 11 |
| **Phase 14** | Reports & Notifications | 11 report templates (PDF/XLSX/CSV), threshold alerts, realtime notifications | Phase 10, 11, 12 |
| **Phase 15** | Security, Testing & Optimization | Unit, integration, DB/RLS, analytics accuracy, AI hallucination, E2E test suite | Phase 14 |
| **Phase 16** | Deployment & Production Readiness | Build verification, security audit, docs (`PRD`–`PRODUCTION_READINESS_REPORT`), release | Phase 15 |

*(Catatan: Phase 8 ditempatkan sebelum/paralel awal dengan Phase 7 agar modul 02–09 langsung menggunakan centralized calculation service tanpa duplikasi rumus di frontend.)*
