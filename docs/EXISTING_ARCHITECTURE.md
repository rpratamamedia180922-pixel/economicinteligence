# EXISTING_ARCHITECTURE.md
**Phase:** PHASE 0 – Repository Audit  

## 1. Current System Topology
Saat ini repository berada pada kondisi **clean starter template** (greenfield):
- **Client Entry:** `index.html` → `/src/main.tsx` → `/src/App.tsx` (kosong).
- **Styling Pipeline:** `/src/index.css` menggunakan Tailwind CSS v4 via `@tailwindcss/vite`.
- **Build & Dev Tooling:** `vite.config.ts` dengan `react()`, `tailwindcss()`, alias `@/*` ke root, dan `DISABLE_HMR` support.
- **Pre-installed Server Dependencies:** `express@^4.21.2`, `dotenv@^17.2.3`, `tsx@^4.21.0`, `@types/express@^4.17.21` sudah tersedia di `package.json`, menandakan kesiapan pola **Full-Stack Express + Vite Middleware (`server.ts`)** pada port `3000`.
- **Pre-installed AI SDK:** `@google/genai@^2.4.0` tersedia dengan capability `MAJOR_CAPABILITY_SERVER_SIDE_GEMINI_API` di `metadata.json`.

## 2. Proposed Target Architecture (Modular Monolith)
Sesuai batasan arsitektur pada Master Prompt Section 5:
```
[Browser SPA: React 19 + OpenUI-aligned Institutional Terminal + ECharts]
    ↕ (Local-First Sync Engine)
[IndexedDB (Dexie.js): Indicators, Watchlists, Draft Scenarios, Offline Queue]
    ↕ (HTTPS / Bearer Auth / REST + SSE)
[Express Backend API (server.ts on Port 3000)]
    ├── Auth & RBAC Middleware (JWT + Tenant/Company Guard)
    ├── Economic Analytics & Calculation Engine (Centralized TS Quantitative Lib)
    ├── Forecasting & Nowcasting Engine (ARIMA/VAR/GARCH/Ensemble + Backtesting)
    ├── Scenario & Macro-to-Financial Impact Engine (GL/COA/Costing Reconciliation)
    ├── Multi-Agent AI Orchestrator (@google/genai + Structured Output + Evidence)
    ├── External Data Provider Connectors (BI, BPS, World Bank, IMF, FRED, FX)
    └── Reporting & Notification Services
    ↕
[PostgreSQL / Supabase (Auth, RLS, Storage, Realtime, Versioned Migrations)]
```

## 3. Architectural Decisions Pending Approval
1. **Database & Auth Provider:** External Supabase (`@supabase/supabase-js` + user-provided Supabase project) vs AI Studio provisioned Cloud SQL PostgreSQL + Firebase Auth.
2. **Econometric Execution Runtime:** Pure TypeScript/Node.js quantitative engine (terintegrasi penuh dalam `server.ts` & Web Workers, zero external runtime failure) vs hybrid Python microservice.
