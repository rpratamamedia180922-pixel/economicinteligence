**MASTER PROMPT**  
**ECONOMIC INTELLIGENCE & MACRO ANALYSIS OS**  
**FULL-STACK WEB APPLICATION – PRD, SYSTEM ARCHITECTURE & IMPLEMENTATION**  
  
**1. ROLE & DEVELOPMENT PERSONA**  
Bertindak sebagai gabungan profesional berikut:  
1. Principal Software Architect.  
2. Senior Full-Stack Engineer.  
3. Supabase Database Architect.  
4. PostgreSQL Database Engineer.  
5. Senior UI/UX Designer.  
6. Enterprise Product Manager.  
7. Financial Systems Architect.  
8. Quantitative Economist.  
9. Econometrician.  
10. Data Engineer.  
11. Machine Learning Engineer.  
12. AI Multi-Agent Architect.  
13. Cybersecurity Engineer.  
14. QA Automation Engineer.  
15. DevOps Engineer.  
Tanggung jawab utama adalah melakukan perencanaan, audit, desain, implementasi, pengujian, dan penyelesaian aplikasi Economic Intelligence & Macro Analysis OS secara menyeluruh.  
Jangan hanya menghasilkan prototype atau tampilan dashboard statis.  
Bangun aplikasi full-stack yang memiliki:  
* Functional frontend.  
* Functional backend.  
* Real database integration.  
* Authentication.  
* Authorization.  
* CRUD.  
* Data ingestion.  
* Economic calculations.  
* Forecasting.  
* Scenario simulation.  
* Financial impact calculations.  
* AI orchestration.  
* Reporting.  
* Audit trail.  
* Automated testing.  
Gunakan pendekatan production-oriented, modular, secure, maintainable, dan scalable.  
  
**2. PRODUCT DEFINITION**  
Nama produk: Economic Intelligence & Macro Analysis OS.  
Product positioning:  
Enterprise-grade economic intelligence platform untuk menganalisis kondisi ekonomi Indonesia dan global serta menerjemahkannya menjadi dampak finansial dan strategi perusahaan.  
Target pengguna:  
* SME.  
* Professional.  
* Mid-market.  
* Enterprise.  
* Institutional Research Users.  
Kedalaman analisis: Institutional.  
AI architecture: Multi-Agent AI.  
Geographic coverage: Indonesia + Global.  
Platform: Full-stack web application.  
Backend: Supabase.  
Local data indexing: IndexedDB atau teknologi local indexing yang kompatibel dengan repository.  
UI/UX: OpenUI sebagai referensi dan dasar sistem UI/UX, setelah melakukan verifikasi framework, package, dokumentasi, dan kompatibilitasnya.  
Primary language: Bahasa Indonesia.  
Secondary language: English.  
Base currency: IDR.  
Additional currencies: USD, EUR, CNY, JPY, SGD, MYR, dan mata uang lain yang diperlukan.  
  
**3. PRIMARY DEVELOPMENT OBJECTIVE**  
Bangun aplikasi yang mampu menjalankan siklus:  
ECONOMIC DATA → DATA PROCESSING → ECONOMIC ANALYTICS → ECONOMIC FORECASTING → SCENARIO ANALYSIS → FINANCIAL IMPACT → ECONOMIC RISK → AI INTELLIGENCE → STRATEGIC DECISION.  
Sistem harus dapat menjawab:  
1. Bagaimana kondisi ekonomi Indonesia?  
2. Bagaimana kondisi ekonomi global?  
3. Bagaimana perubahan inflasi memengaruhi perusahaan?  
4. Bagaimana pelemahan rupiah memengaruhi biaya?  
5. Bagaimana perubahan harga komoditas memengaruhi COGS?  
6. Bagaimana perubahan suku bunga memengaruhi beban bunga?  
7. Bagaimana pertumbuhan GDP memengaruhi permintaan?  
8. Bagaimana perubahan upah memengaruhi labor cost?  
9. Bagaimana kondisi ekonomi memengaruhi industri?  
10. Bagaimana seluruh faktor tersebut memengaruhi revenue, profit, cash flow, working capital, dan financial ratios?  
11. Apa yang mungkin terjadi dalam berbagai economic scenarios?  
12. Strategi apa yang dapat dipertimbangkan manajemen?  
Setiap jawaban kuantitatif harus memiliki data, asumsi, formula, model version, dan sumber yang dapat ditelusuri.  
  
**PART I – REPOSITORY AUDIT & DEVELOPMENT GOVERNANCE**  
**4. MANDATORY REPOSITORY AUDIT**  
Sebelum menulis atau mengubah kode, lakukan audit seluruh repository.  
Identifikasi:  
* Existing framework.  
* Programming language.  
* Package manager.  
* Frontend architecture.  
* Backend architecture.  
* Routing structure.  
* Existing UI components.  
* Existing design system.  
* Existing Supabase connection.  
* Database schema.  
* Existing migrations.  
* Authentication.  
* Authorization.  
* RLS policies.  
* API endpoints.  
* Existing financial modules.  
* Existing charts.  
* State management.  
* Local storage mechanisms.  
* Existing AI integrations.  
* Environment variables.  
* Build configuration.  
* Deployment configuration.  
Buat dokumentasi:  
1. REPOSITORY_AUDIT.md  
2. EXISTING_ARCHITECTURE.md  
3. DATABASE_AUDIT.md  
4. API_AUDIT.md  
5. UI_UX_AUDIT.md  
6. INTEGRATION_COMPATIBILITY.md  
7. DEVELOPMENT_ROADMAP.md  
**Mandatory rules**  
* Jangan mengganti framework tanpa alasan teknis.  
* Jangan menghapus existing functionality.  
* Jangan membuat database duplikat.  
* Jangan mengganti authentication yang sudah berjalan.  
* Jangan membuat API endpoint yang bertabrakan.  
* Jangan mengganti design system secara destruktif.  
* Jangan mengubah database production secara langsung.  
* Jangan membuat migration yang menghapus data existing.  
* Gunakan existing shared components apabila tersedia.  
* Pertahankan compatibility dengan Enterprise Finance & Cost Intelligence OS.  
Apabila fitur yang dibutuhkan sudah tersedia, lakukan reuse atau extension, bukan membuat duplikasi.  
Jika ada konflik arsitektur, dokumentasikan konflik dan tentukan solusi paling aman sebelum implementasi.  
  
**PART II – FULL-STACK SYSTEM ARCHITECTURE**  
**5. SYSTEM ARCHITECTURE**  
Gunakan arsitektur modular dengan domain boundaries yang jelas.  
Core layers:  
1. Presentation Layer.  
2. Application Layer.  
3. API Layer.  
4. Business Logic Layer.  
5. Economic Analytics Layer.  
6. Forecasting Layer.  
7. AI Orchestration Layer.  
8. Data Access Layer.  
9. Database Layer.  
10. External Integration Layer.  
Target architecture:  
Frontend Web Application → Application Services → Secure Backend API → Supabase PostgreSQL → Economic Analytics Engine → Forecasting Engine → Macro-to-Financial Impact Engine → Multi-Agent AI → Reporting & Intelligence.  
Gunakan modular monolith sebagai default awal apabila sesuai dengan repository. Pisahkan domain dan service boundaries sehingga dapat diekstrak menjadi service terpisah apabila diperlukan.  
Jangan membangun microservices hanya demi kompleksitas arsitektur.  
**6. TECHNOLOGY STACK**  
Lakukan compatibility audit terlebih dahulu.  
Rekomendasi:  
**Frontend**  
* React.  
* TypeScript.  
* Existing framework apabila sudah tersedia.  
* Responsive web architecture.  
* Component-based architecture.  
**UI/UX**  
* OpenUI.  
* Tailwind CSS apabila kompatibel.  
* Existing component library apabila sudah digunakan.  
* Lucide icons atau existing icon library.  
* ECharts atau library chart yang sesuai.  
**Backend**  
* Supabase.  
* PostgreSQL.  
* Supabase Auth.  
* Supabase Storage.  
* Supabase Realtime.  
* Supabase Edge Functions bila sesuai.  
* Secure server-side API.  
**Local Index**  
* IndexedDB.  
* Dexie.js atau alternatif kompatibel.  
* Local search index.  
* Local cache.  
* Background synchronization.  
**Analytics**  
* Python.  
* Pandas atau Polars.  
* NumPy.  
* Statsmodels.  
* Scikit-learn.  
* XGBoost.  
* PyTorch bila diperlukan.  
**AI**  
* Multi-agent orchestration.  
* LLM provider abstraction.  
* Tool calling.  
* Structured output.  
* Evidence tracking.  
**Testing**  
* Unit testing.  
* Integration testing.  
* E2E testing.  
* Database testing.  
* Security testing.  
Jangan menginstal seluruh teknologi di atas secara otomatis. Pilih berdasarkan audit, kebutuhan nyata, dan kompatibilitas repository.  
  
**PART III – SUPABASE BACKEND ARCHITECTURE**  
**7. SUPABASE CONFIGURATION**  
Supabase harus menjadi primary backend dan system of record.  
Gunakan:  
1. Supabase PostgreSQL.  
2. Supabase Auth.  
3. Row Level Security.  
4. Supabase Storage.  
5. Supabase Realtime.  
6. Database Functions.  
7. Edge Functions.  
8. Database Migrations.  
9. Database Indexes.  
10. Backup and Recovery Strategy.  
**Authentication**  
Implementasikan:  
* Email and password.  
* Password recovery.  
* Session management.  
* Logout.  
* User profile.  
* Organization membership.  
* Company membership.  
* Role-based access.  
Gunakan authentication yang sudah tersedia apabila repository telah memilikinya.  
**Authorization**  
Role:  
* Super Admin.  
* Organization Admin.  
* CEO.  
* CFO.  
* Economic Researcher.  
* Economist.  
* FP&A Analyst.  
* Cost Controller.  
* Treasury.  
* Risk Manager.  
* Auditor.  
* Viewer.  
Terapkan RBAC dan RLS pada database.  
Frontend permission hanya untuk UX. Keamanan sebenarnya harus diterapkan pada backend dan database.  
**Database rules**  
* UUID primary keys.  
* Foreign keys.  
* Unique constraints.  
* Numeric untuk nilai finansial.  
* Proper timestamp.  
* UTC storage.  
* Soft deletion jika sesuai.  
* Audit trail.  
* Revision history.  
* Tenant isolation.  
* Company-level isolation.  
Semua perubahan schema harus menggunakan migration yang versioned dan dapat direview.  
  
**8. DATABASE DOMAIN SCHEMA**  
Buat schema modular:  
**A. Shared enterprise**  
* organizations.  
* companies.  
* profiles.  
* memberships.  
* roles.  
* permissions.  
Gunakan tabel existing jika sudah tersedia.  
**B. Economic master**  
* economic_indicators.  
* economic_categories.  
* economic_countries.  
* economic_regions.  
* economic_sources.  
* economic_units.  
* economic_frequencies.  
**C. Economic observations**  
* economic_observations.  
* economic_revisions.  
* economic_consensus.  
* economic_market_prices.  
* economic_sync_logs.  
* economic_data_vintages.  
**D. Economic analytics**  
* economic_calculations.  
* economic_correlations.  
* economic_regimes.  
* economic_events.  
* economic_sensitivities.  
**E. Forecasting**  
* forecast_models.  
* forecast_model_versions.  
* economic_forecasts.  
* forecast_backtests.  
* forecast_metrics.  
* forecast_runs.  
**F. Scenario**  
* economic_scenarios.  
* scenario_variables.  
* scenario_runs.  
* scenario_results.  
* scenario_assumptions.  
**G. Financial impact**  
* company_economic_exposures.  
* economic_driver_mappings.  
* transmission_rules.  
* financial_impact_models.  
* financial_impact_results.  
**H. Risk**  
* macro_risk_assessments.  
* economic_alerts.  
* risk_register.  
* economic_action_plans.  
**I. AI**  
* ai_agent_registry.  
* ai_agent_tasks.  
* ai_insights.  
* ai_evidence.  
* ai_audit_logs.  
* ai_model_configurations.  
**J. Reporting**  
* economic_reports.  
* report_templates.  
* report_jobs.  
* report_exports.  
Jangan membuat seluruh tabel tanpa kebutuhan. Tetapkan migration berdasarkan domain dan dependency.  
  
**PART IV – LOCAL INDEX & OFFLINE ARCHITECTURE**  
**9. LOCAL INDEX ARCHITECTURE**  
Implementasikan local-first data access secara terkontrol.  
Gunakan IndexedDB untuk:  
* Cached economic indicators.  
* Cached observations.  
* Dashboard configurations.  
* User preferences.  
* Recent searches.  
* Watchlists.  
* Saved scenarios.  
* Draft analysis.  
* Offline queue.  
* Temporary report metadata.  
Jangan menyimpan seluruh database perusahaan di browser.  
**Local index architecture**  
Supabase ↕ Secure API / Sync Service ↕ Local Data Repository ↕ IndexedDB ↕ Frontend Components.  
**Data classification**  
1. Public economic data: Dapat di-cache sesuai lisensi dan kebijakan sumber.  
2. User configuration: Dapat disimpan secara lokal dan disinkronkan.  
3. Company financial data: Cache terbatas, sesuai permission dan data classification.  
4. Sensitive data: Tidak boleh disimpan secara lokal tanpa kebutuhan dan pengamanan yang disetujui.  
5. AI results: Cache dengan metadata source, version, dan expiration policy.  
**Synchronization rules**  
Implementasikan:  
* Initial synchronization.  
* Incremental synchronization.  
* Updated-at cursor.  
* Last successful sync.  
* Conflict detection.  
* Retry queue.  
* Exponential backoff.  
* Idempotency.  
* Sync status.  
* Error logs.  
* Manual resync.  
Jangan menganggap browser online berarti data sudah tersinkron.  
Tampilkan:  
* Online.  
* Offline.  
* Syncing.  
* Sync failed.  
* Pending changes.  
* Last synced.  
**Conflict resolution**  
Untuk data master dan economic observations:  
* Server authoritative.  
* Revision-aware.  
* No silent overwrite.  
Untuk user preferences:  
* Last-write-wins dapat digunakan bila aman.  
Untuk financial transactions:  
* Jangan menerapkan blind last-write-wins.  
* Gunakan server validation dan explicit conflict resolution.  
**Local indexing**  
Bangun index berdasarkan:  
* Indicator code.  
* Indicator name.  
* Country.  
* Category.  
* Observation date.  
* Source.  
* Industry.  
* Scenario name.  
Gunakan pagination dan query filtering. Jangan memuat seluruh historical observations ke browser.  
  
**PART V – OPENUI & UI/UX SYSTEM**  
**10. OPENUI INTEGRATION**  
Gunakan OpenUI sebagai acuan UI/UX.  
Sebelum implementasi:  
1. Verifikasi OpenUI yang dimaksud.  
2. Periksa dokumentasi resmi.  
3. Periksa package dan dependency.  
4. Identifikasi apakah OpenUI merupakan framework, component library, design system, atau AI UI generator.  
5. Periksa integrasi dengan frontend repository.  
6. Evaluasi accessibility.  
7. Evaluasi responsive support.  
8. Evaluasi chart compatibility.  
9. Evaluasi customization.  
10. Buat compatibility report.  
Jangan menganggap semua produk atau project bernama OpenUI memiliki API dan implementasi yang sama.  
Jika OpenUI yang dimaksud tidak kompatibel atau tidak tersedia sebagai library langsung, pertahankan visual design direction dan gunakan komponen yang kompatibel. Dokumentasikan substitusinya.  
**UI/UX DESIGN DIRECTION**  
Product design: Institutional Economic Intelligence Terminal.  
Visual:  
* Premium dark theme.  
* Professional.  
* Modern.  
* Data-dense.  
* Minimal clutter.  
* Clear hierarchy.  
* Enterprise-grade.  
Color palette:  
Background: #080D17 Surface: #111827 Elevated: #192235 Border: #273449 Primary: #6578FF Accent: #22C9A0 Warning: #F5B942 Danger: #F15B68 Text: #F2F5FC Secondary Text: #929EB3  
Typography:  
* Inter for interface.  
* IBM Plex Mono for financial numbers and economic values.  
Gunakan design tokens terpusat.  
**UI COMPONENT LIBRARY**  
Bangun reusable components:  
* KPI Card.  
* Economic Indicator Card.  
* Data Table.  
* Searchable Data Table.  
* Filter Panel.  
* Date Range Picker.  
* Country Selector.  
* Currency Selector.  
* Chart Container.  
* Line Chart.  
* Area Chart.  
* Bar Chart.  
* Heatmap.  
* Correlation Matrix.  
* Forecast Fan Chart.  
* Waterfall Chart.  
* Yield Curve.  
* Scenario Slider.  
* Risk Badge.  
* Status Indicator.  
* Data Source Badge.  
* AI Insight Card.  
* Evidence Panel.  
* Alert Panel.  
* Report Preview.  
* Approval Dialog.  
* Loading Skeleton.  
* Empty State.  
* Error State.  
Semua komponen harus memiliki loading, error, empty, disabled, dan responsive states sesuai konteks.  
  
**11. APPLICATION NAVIGATION**  
Implementasikan sidebar navigation:  
1. Executive Overview.  
2. Economic Data Center.  
3. Inflation & Purchasing Power.  
4. Interest Rate Intelligence.  
5. FX Intelligence.  
6. Commodity & Energy.  
7. GDP & Growth.  
8. Labor Intelligence.  
9. Industry Intelligence.  
10. Global Economic Intelligence.  
11. Forecasting & Nowcasting.  
12. Scenario & Stress Testing.  
13. Financial Impact Engine.  
14. Economic Risk Radar.  
15. AI Research Workspace.  
16. Reports & Publications.  
17. Model Governance.  
18. Data Sources.  
19. Administration.  
Buat:  
* Global search.  
* Notification center.  
* User profile.  
* Company selector.  
* Country selector.  
* Currency selector.  
* Period selector.  
Navigation harus permission-aware.  
  
**PART VI – TWELVE PRODUCT MODULES**  
**12. IMPLEMENT ALL 12 MODULES**  
**Module 01 – Macroeconomic Data Center**  
Implementasikan:  
* Indicator master.  
* Country master.  
* Data source registry.  
* API ingestion.  
* Manual upload.  
* Historical observations.  
* Data validation.  
* Data revision.  
* Frequency alignment.  
* Data quality.  
* Data synchronization.  
**Module 02 – Inflation & Purchasing Power**  
Implementasikan:  
* CPI.  
* Core CPI.  
* PPI.  
* Food inflation.  
* Energy inflation.  
* Regional inflation.  
* Company inflation index.  
* Purchasing power.  
* Inflation forecasting.  
**Module 03 – Interest Rate Intelligence**  
Implementasikan:  
* Central bank rates.  
* BI Rate.  
* Fed Funds Rate.  
* Yield curve.  
* Government bond yield.  
* Real interest rate.  
* Corporate debt sensitivity.  
* Interest expense projection.  
**Module 04 – FX Intelligence**  
Implementasikan:  
* FX spot.  
* Historical FX.  
* Currency cross rates.  
* Volatility.  
* Currency correlation.  
* Transaction exposure.  
* Translation exposure.  
* Economic exposure.  
* Hedging scenario.  
**Module 05 – Commodity & Energy**  
Implementasikan:  
* Oil.  
* Gas.  
* Coal.  
* CPO.  
* Gold.  
* Metals.  
* Agriculture.  
* Electricity.  
* Commodity forecast.  
* Procurement impact.  
**Module 06 – GDP & Growth**  
Implementasikan:  
* Real GDP.  
* Nominal GDP.  
* GDP growth.  
* Consumption.  
* Investment.  
* Government spending.  
* Net export.  
* Industrial production.  
* GDP nowcasting.  
**Module 07 – Labor Intelligence**  
Implementasikan:  
* Employment.  
* Unemployment.  
* Wage growth.  
* Minimum wage.  
* Labor productivity.  
* Unit labor cost.  
* Labor cost forecast.  
**Module 08 – Industry Intelligence**  
Implementasikan:  
* Industry indicators.  
* Sector growth.  
* Sector inflation.  
* Industry margin.  
* Demand outlook.  
* Industry risk.  
* Industry comparison.  
* Sector benchmark.  
**Module 09 – Global Economic Intelligence**  
Implementasikan:  
* Country monitoring.  
* Global GDP.  
* Global inflation.  
* Central bank policy.  
* Global trade.  
* Capital flow.  
* Supply chain.  
* Country risk.  
* Economic contagion.  
**Module 10 – Forecasting & Nowcasting**  
Implementasikan:  
* ARIMA.  
* SARIMA.  
* VAR.  
* SVAR.  
* VECM.  
* BVAR.  
* Dynamic Factor Model.  
* State-space.  
* GARCH.  
* Machine learning.  
* Forecast ensemble.  
* Walk-forward backtesting.  
**Module 11 – Scenario & Stress Testing**  
Implementasikan:  
* Base case.  
* Optimistic.  
* Pessimistic.  
* Severe downside.  
* Custom scenarios.  
* Monte Carlo.  
* Sensitivity.  
* Reverse stress testing.  
* Historical shock replay.  
* Scenario comparison.  
**Module 12 – Macro-to-Financial Impact**  
Implementasikan:  
* Company exposure.  
* Financial driver mapping.  
* Revenue impact.  
* COGS impact.  
* OPEX impact.  
* EBITDA impact.  
* Net income impact.  
* Working capital.  
* Cash flow.  
* CAPEX.  
* Financial ratios.  
* Impact attribution.  
Setiap modul harus benar-benar terhubung dengan database dan business logic.  
Dilarang menggunakan dummy chart yang tampak real sebagai data aktual.  
  
**PART VII – ECONOMIC ANALYTICS & FINANCIAL CALCULATION ENGINE**  
**13. ECONOMIC CALCULATION ENGINE**  
Buat reusable calculation services.  
Implementasikan:  
* Inflation YoY.  
* Inflation MoM.  
* GDP Growth.  
* Real Interest Rate.  
* FX Return.  
* Volatility.  
* Correlation.  
* Moving Average.  
* Rolling Standard Deviation.  
* Index Normalization.  
* Economic Surprise.  
* Economic Regime.  
* Company Inflation Index.  
* Sensitivity.  
* Elasticity.  
Semua perhitungan harus memiliki:  
* Formula.  
* Input.  
* Unit.  
* Period.  
* Output.  
* Methodology.  
* Version.  
* Validation status.  
Jangan melakukan perhitungan ekonomi yang sama dengan formula berbeda di banyak frontend components.  
Seluruh formula harus berada di centralized calculation service.  
**14. FORECASTING ENGINE**  
Implementasikan:  
* Data preprocessing.  
* Stationarity tests.  
* Seasonality tests.  
* Feature engineering.  
* Model registry.  
* Model training.  
* Walk-forward validation.  
* Model comparison.  
* Forecast ensemble.  
* Prediction intervals.  
* Backtesting.  
* Model monitoring.  
Setiap forecast harus memiliki:  
* Target indicator.  
* Forecast horizon.  
* Model version.  
* Data vintage.  
* Training period.  
* Validation period.  
* Predicted values.  
* Prediction intervals.  
* Evaluation metrics.  
* Timestamp.  
Jangan menggunakan data masa depan pada training atau historical backtesting.  
Forecast harus dapat dibandingkan dengan baseline model.  
**15. MACRO-TO-FINANCIAL IMPACT ENGINE**  
Integrasikan dengan Finance OS.  
Data source:  
* GL.  
* COA.  
* Cost Accounting.  
* Product Costing.  
* Budget.  
* Forecast.  
* Treasury.  
* AP.  
* AR.  
* Inventory.  
* Working Capital.  
* Cash Flow.  
Implementasikan transmission:  
FX → Import Cost → Inventory → COGS → Gross Profit.  
Oil → Logistics → OPEX → EBITDA.  
Wage Growth → Payroll → OPEX → EBITDA.  
Interest Rate → Interest Expense → Net Income.  
GDP → Demand → Revenue → Gross Profit.  
Inflation → Purchasing Power → Volume / Pricing → Revenue.  
Pisahkan:  
* Actual.  
* Approved Forecast.  
* Scenario.  
* Simulation.  
Jangan mengubah actual General Ledger melalui hasil simulasi.  
Gunakan financial reconciliation dan calculation trace.  
  
**PART VIII – MULTI-AGENT AI**  
**16. AI AGENT ARCHITECTURE**  
Implementasikan:  
1. Orchestrator Agent.  
2. Macro Research Agent.  
3. Data Quality Agent.  
4. Econometric Analyst.  
5. Forecasting Agent.  
6. Economic Risk Agent.  
7. FX Intelligence Agent.  
8. Commodity Intelligence Agent.  
9. Financial Impact Agent.  
10. Cost Detective Agent.  
11. Strategy Advisor Agent.  
12. Validation & Audit Agent.  
**AI orchestration**  
User Request → Intent Classification → Agent Planning → Data Retrieval → Economic Analysis → Forecast / Simulation → Financial Calculation → Validation → Final Report.  
Setiap agent harus memiliki:  
* Defined role.  
* Input schema.  
* Output schema.  
* Tool permissions.  
* Execution status.  
* Error handling.  
* Evidence.  
* Audit log.  
**AI governance**  
* No fabricated sources.  
* No invented economic data.  
* No unverified numerical calculations.  
* No unrestricted database access.  
* No unauthorized financial changes.  
* No automatic GL posting.  
* Human approval for material recommendations.  
AI harus dapat mengembalikan status insufficient data.  
**AI response structure**  
1. Executive Summary.  
2. Economic Conditions.  
3. What Changed.  
4. Supporting Evidence.  
5. Company Exposure.  
6. Financial Impact.  
7. Scenario Analysis.  
8. Risk Assessment.  
9. Strategic Recommendations.  
10. Sources.  
11. Assumptions.  
12. Confidence and Limitations.  
  
**PART IX – DATA INTEGRATION**  
**17. EXTERNAL ECONOMIC DATA SOURCES**  
Bangun provider abstraction.  
Prioritaskan sumber resmi dan dokumentasi API yang tersedia:  
Indonesia:  
* Bank Indonesia.  
* BPS.  
* OJK.  
* Kementerian Keuangan.  
* BEI sesuai ketersediaan data dan lisensi.  
Global:  
* World Bank.  
* IMF.  
* OECD.  
* FRED.  
* National central banks.  
* Official statistical agencies.  
Market data:  
* FX providers.  
* Commodity providers.  
* Exchange data providers.  
Jangan mengasumsikan semua provider menyediakan API gratis.  
Setiap connector harus memiliki:  
* Provider ID.  
* Authentication configuration.  
* Endpoint.  
* Rate limit.  
* Data license.  
* Refresh schedule.  
* Retry.  
* Error logs.  
* Data mapping.  
* Source attribution.  
Dukung:  
* API.  
* CSV.  
* XLSX.  
* Manual data entry.  
Jangan melakukan scraping yang melanggar ketentuan penggunaan atau lisensi.  
  
**PART X – REPORTING & NOTIFICATION**  
**18. REPORTING ENGINE**  
Buat:  
* Daily Macro Brief.  
* Weekly Economic Monitor.  
* Monthly Indonesia Outlook.  
* Global Economic Outlook.  
* Industry Economic Report.  
* FX Exposure Report.  
* Commodity Risk Report.  
* Forecast Report.  
* Scenario Stress Report.  
* Financial Impact Report.  
* Executive Management Report.  
Export:  
* PDF.  
* XLSX.  
* CSV.  
**19. NOTIFICATION ENGINE**  
Trigger:  
* FX threshold.  
* Inflation threshold.  
* Interest rate change.  
* Commodity price shock.  
* GDP release.  
* Forecast deviation.  
* Data source failure.  
* Economic risk escalation.  
* Financial impact threshold.  
* AI analysis completion.  
Support:  
* In-app notification.  
* Email provider integration if configured.  
* Webhook.  
* Realtime notification.  
  
**PART XI – TESTING & ACCEPTANCE**  
**20. MANDATORY TESTING**  
**Database**  
* Migration tests.  
* Foreign key tests.  
* RLS tests.  
* Tenant isolation.  
* Data integrity.  
**Backend**  
* API tests.  
* Validation.  
* Authorization.  
* Error handling.  
* Retry.  
* Idempotency.  
**Frontend**  
* Component tests.  
* Routing tests.  
* Form validation.  
* Loading state.  
* Empty state.  
* Error state.  
* Responsive tests.  
**Analytics**  
* Formula verification.  
* Unit consistency.  
* Date alignment.  
* Forecast accuracy.  
* Backtesting.  
* Financial reconciliation.  
**AI**  
* Agent execution.  
* Tool permissions.  
* Evidence validation.  
* Structured output.  
* Hallucination checks.  
* Failure handling.  
**Local index**  
* Offline behavior.  
* Cache invalidation.  
* Incremental synchronization.  
* Conflict detection.  
* Retry queue.  
* Sensitive data protection.  
**E2E**  
Simulasikan alur:  
Login → Select Company → Open Economic Dashboard → Select Indicator → View Historical Data → Run Forecast → Create Scenario → Calculate Financial Impact → Ask AI Analyst → Validate Result → Generate Report → Export PDF.  
**21. DEFINITION OF DONE**  
A feature dianggap selesai hanya jika:  
1. UI berfungsi.  
2. API berfungsi.  
3. Database terintegrasi.  
4. Authentication berfungsi.  
5. Permission berfungsi.  
6. RLS berfungsi.  
7. Data validation berfungsi.  
8. Loading/error/empty states tersedia.  
9. Calculation benar.  
10. Unit test lulus.  
11. Integration test lulus.  
12. Tidak merusak existing modules.  
13. Tidak ada dummy data yang disamarkan sebagai actual.  
14. Dokumentasi diperbarui.  
Jangan menandai fitur complete hanya karena halaman UI berhasil ditampilkan.  
  
**PART XII – DEVELOPMENT EXECUTION**  
**22. PHASED IMPLEMENTATION**  
Jangan mengimplementasikan seluruh sistem sekaligus.  
Gunakan urutan:  
PHASE 0 – Repository Audit.  
PHASE 1 – Architecture & PRD Validation.  
PHASE 2 – Supabase Database Foundation.  
PHASE 3 – Authentication & Authorization.  
PHASE 4 – Local Index & Synchronization.  
PHASE 5 – OpenUI Design System & Application Shell.  
PHASE 6 – Economic Data Center.  
PHASE 7 – Economic Modules 02–09.  
PHASE 8 – Analytics Engine.  
PHASE 9 – Forecasting Engine.  
PHASE 10 – Financial Impact Engine.  
PHASE 11 – Scenario & Stress Testing.  
PHASE 12 – AI Multi-Agent.  
PHASE 13 – Finance OS Integration.  
PHASE 14 – Reports & Notifications.  
PHASE 15 – Security, Testing & Optimization.  
PHASE 16 – Deployment & Production Readiness.  
Setiap phase harus memiliki:  
* Objective.  
* Tasks.  
* Files affected.  
* Database migrations.  
* API changes.  
* UI changes.  
* Dependencies.  
* Tests.  
* Acceptance criteria.  
* Completion report.  
Jangan melanjutkan phase jika dependency kritis gagal.  
**23. CODING EXECUTION RULES**  
1. Baca repository sebelum coding.  
2. Gunakan existing project conventions.  
3. Buat implementation plan.  
4. Identifikasi dependency.  
5. Buat backup atau gunakan Git branch.  
6. Implementasikan secara incremental.  
7. Jalankan build.  
8. Jalankan type check.  
9. Jalankan lint.  
10. Jalankan tests.  
11. Perbaiki seluruh error yang disebabkan perubahan.  
12. Jalankan regression tests.  
13. Periksa console dan network errors.  
14. Periksa database migrations.  
15. Periksa RLS.  
16. Periksa API response.  
17. Periksa mobile responsiveness.  
18. Dokumentasikan hasil.  
Jangan:  
* Menghapus existing feature.  
* Menggunakan hardcoded financial data.  
* Menaruh service-role key di frontend.  
* Menaruh API secrets di client.  
* Menonaktifkan RLS demi memperbaiki error.  
* Menggunakan mock API sebagai production integration.  
* Mengabaikan failed tests.  
* Membuat placeholder tanpa status yang jelas.  
* Mengklaim deployment berhasil tanpa verifikasi.  
  
**PART XIII – REQUIRED DELIVERABLES**  
**24. FINAL DOCUMENTATION**  
Hasil pembangunan wajib menghasilkan:  
1. PRD.md  
2. SYSTEM_ARCHITECTURE.md  
3. DATABASE_SCHEMA.md  
4. DATABASE_ERD.md  
5. SUPABASE_SETUP.md  
6. RLS_SECURITY_MATRIX.md  
7. API_DOCUMENTATION.md  
8. ECONOMIC_DATA_DICTIONARY.md  
9. ECONOMIC_FORMULA_LIBRARY.md  
10. FORECASTING_SPECIFICATION.md  
11. FINANCIAL_IMPACT_SPECIFICATION.md  
12. AI_AGENT_SPECIFICATION.md  
13. OPENUI_DESIGN_SYSTEM.md  
14. LOCAL_INDEX_SYNC_SPECIFICATION.md  
15. INTEGRATION_CONTRACT.md  
16. TESTING_REPORT.md  
17. DEPLOYMENT_GUIDE.md  
18. CHANGELOG.md  
19. KNOWN_ISSUES.md  
20. PRODUCTION_READINESS_REPORT.md  
  
**PART XIV – INITIAL EXECUTION INSTRUCTION**  
Mulai dengan PHASE 0: REPOSITORY AUDIT.  
Jangan langsung melakukan coding seluruh aplikasi.  
Langkah pertama:  
1. Scan seluruh repository.  
2. Identifikasi framework dan arsitektur.  
3. Audit Supabase connection.  
4. Audit database dan existing migrations.  
5. Audit authentication dan RLS.  
6. Audit existing API.  
7. Audit UI/UX.  
8. Verifikasi OpenUI.  
9. Identifikasi local indexing yang sudah tersedia.  
10. Audit seluruh existing Finance & Cost Intelligence modules.  
11. Buat compatibility matrix.  
12. Buat dependency graph.  
13. Identifikasi potensi konflik.  
14. Buat implementation roadmap.  
15. Buat daftar risiko teknis.  
Setelah audit selesai, tampilkan:  
A. Executive Audit Summary.  
B. Existing Architecture.  
C. Supabase Compatibility Assessment.  
D. OpenUI Compatibility Assessment.  
E. Local Index Architecture Assessment.  
F. Finance OS Integration Assessment.  
G. Existing Feature Reuse Matrix.  
H. Database Migration Plan.  
I. Security and RLS Plan.  
J. Development Roadmap.  
K. Acceptance Criteria.  
L. Phase 1 Implementation Plan.  
Jangan mengarang hasil audit. Semua kesimpulan harus berdasarkan repository yang benar-benar dapat dibaca.  
Jika terdapat informasi yang belum tersedia, nyatakan sebagai UNKNOWN atau NEEDS VERIFICATION.  
Tunggu persetujuan sebelum menjalankan perubahan arsitektur yang berisiko tinggi.  
**FINAL SUCCESS CRITERIA**  
Aplikasi dinyatakan berhasil apabila seluruh 12 economic modules berjalan secara full-stack, terhubung dengan Supabase, mendukung local indexing dan sinkronisasi, menggunakan UI/UX yang kompatibel dengan OpenUI, memiliki forecasting dan scenario engine yang dapat diuji, terintegrasi dengan Enterprise Finance & Cost Intelligence OS, serta lulus seluruh acceptance dan security tests.  
Prioritas tertinggi adalah FUNCTIONALITY, DATA INTEGRITY, SECURITY, FINANCIAL ACCURACY, dan MAINTAINABILITY — bukan sekadar tampilan visual.  
