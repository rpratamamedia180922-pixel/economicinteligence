# INTEGRATION_COMPATIBILITY.md
**Phase:** PHASE 0 – Repository Audit  

## 1. Compatibility Matrix
| Komponen / Teknologi | Target di Master Prompt | Status Repo Saat Ini | Kompatibilitas | Keputusan / Catatan |
|---|---|---|---|---|
| React 19 + TypeScript + Vite 8 | React + TS | Terpasang (`19.0.1`, `TS 7.0.2`, `Vite 8.3.0`) | **HIGH** | Pertahankan stack inti; tambahkan `server.ts` Express di port 3000. |
| Tailwind CSS v4 (`@tailwindcss/vite`) | Tailwind CSS | Terpasang (`4.3.3`) | **HIGH** | Definisikan `@theme` tokens sesuai palet dark institutional. |
| OpenUI (`@openuidev/react-ui`) | OpenUI UI/UX | Belum terpasang | **MEDIUM-HIGH** | Peer dep `react >= 19.0.0` cocok; verifikasi CSS layering dengan Tailwind v4 & lengkapi chart kuantitatif via ECharts. |
| Apache ECharts | ECharts | Belum terpasang | **HIGH** | Ideal untuk Yield Curve, Fan Chart, Waterfall, Heatmap, Matrix. |
| Supabase (PostgreSQL, Auth, RLS) | Supabase Backend | Belum terpasang / belum dikonfigurasi | **NEEDS VERIFICATION** | Membutuhkan project Supabase user (`URL`, `ANON_KEY`, `SERVICE_ROLE_KEY`) ATAU opsi Cloud SQL PostgreSQL + Auth. |
| IndexedDB (`dexie`) | IndexedDB / Dexie.js | Belum terpasang | **HIGH** | Sepenuhnya kompatibel di browser untuk local index, watchlist, draft scenarios, sync queue. |
| `@google/genai` | Multi-Agent AI | Terpasang (`2.4.0`) | **HIGH** | Gunakan server-side di `server.ts` dengan structured output & tool calling. |
| Python Analytics (`pandas`, `statsmodels`, `xgboost`) | Analytics Engine | Tidak tersedia di `package.json` | **CONFLICT / NEEDS VERIFICATION** | Container runtime berbasis Node.js. Solusi aman: bangun Deterministic Quantitative & Econometric Engine berbasis TypeScript murni (ARIMA/VAR/GARCH/Monte Carlo/Sensitivity) di backend agar berjalan native tanpa dependency Python eksternal, dengan interface adapter jika Python service dihubungkan kemudian. |
| Enterprise Finance & Cost Intelligence OS | Existing Finance OS | Tidak ada di repository | **NEEDS VERIFICATION** | Bangun schema & adapter internal yang kompatibel (`COA`, `GL`, `Costing`, `Budget`, `Treasury`, `AP/AR`, `Inventory`) tanpa asumsi tabel eksternal yang belum terverifikasi. |

## 2. Dependency Graph (Domain Execution Order)
```
[Phase 1: PRD & Architecture Contract]
       ↓
[Phase 2: Database Schema & RLS] ──→ [Phase 3: Auth & RBAC]
       ↓                                     ↓
[Phase 5: Design System & App Shell] ←───────┘
       ↓
[Phase 4: IndexedDB & Sync Engine]
       ↓
[Phase 6: Module 01 Economic Data Center + Connectors]
       ↓
[Phase 8: Centralized Economic Calculation Engine]
       ↓
[Phase 7: Modules 02–09 (Inflation, Rates, FX, Commodity, GDP, Labor, Industry, Global)]
       ↓
[Phase 9: Module 10 Forecasting Engine] ──→ [Phase 11: Module 11 Scenario & Stress Testing]
                                                  ↓
[Phase 13: Finance OS Domain Layer] ───────→ [Phase 10: Module 12 Macro-to-Financial Impact]
                                                  ↓
[Phase 12: Multi-Agent AI Orchestration (12 Agents + Evidence)]
       ↓
[Phase 14: Reports (PDF/XLSX/CSV) & Notifications]
       ↓
[Phase 15: Security, Automated Testing, Optimization] → [Phase 16: Production Readiness]
```

## 3. Daftar Risiko Teknis & Mitigasi
1. **Ketiadaan Kredensial Supabase / Database Aktif (HIGH):** Tanpa kredensial Supabase atau provisioning database, fitur persistence dan RLS tidak bisa live-tested. *Mitigasi:* Minta konfirmasi user di akhir Phase 0 (gunakan Supabase eksternal via Secrets atau Cloud SQL PostgreSQL yang diprovision).
2. **Ketidaksediaan Python Runtime (MEDIUM):** Library `statsmodels`/`xgboost` tidak berjalan langsung di Node.js. *Mitigasi:* Implementasikan modul ekonometrika terverifikasi (OLS, Ridge, VAR, AR/ARIMA/SARIMA, Exponential Smoothing, EWMA/GARCH volatility, Cholesky Monte Carlo) secara deterministik dalam TypeScript dengan unit test matematika ketat.
3. **Konflik CSS OpenUI vs Tailwind v4 (LOW-MEDIUM):** Paket UI eksternal kadang membawa CSS reset. *Mitigasi:* Audit import stylesheet saat instalasi dan bungkus dengan CSS layer isolation.
4. **Data Source Licensing & Rate Limits (MEDIUM):** API BI/BPS/IMF/World Bank memiliki format berbeda (SDMX, REST JSON, CSV). *Mitigasi:* Gunakan Provider Abstraction + adapter resmi yang aman (World Bank API, FRED API, IMF/BPS/BI connectors dengan manual CSV/XLSX fallback yang tervalidasi dan berlabel sumber jelas, tanpa scraping ilegal atau data fiktif yang disamarkan sebagai aktual).
5. **Security Leakage (HIGH):** `SERVICE_ROLE_KEY` atau `GEMINI_API_KEY` tidak boleh bocor ke bundle client. *Mitigasi:* Seluruh AI calls, database privileged queries, dan external API keys dijalankan eksklusif di `server.ts`.
