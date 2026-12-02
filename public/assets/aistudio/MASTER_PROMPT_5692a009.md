**MASTER PROMPT**  
**PHASE 1 & PHASE 2**  
**ECONOMIC INTELLIGENCE & MACRO ANALYSIS OS**  
**SYSTEM FOUNDATION, DATABASE ARCHITECTURE & ECONOMIC DATA CENTER**  
  
**1. ROLE AND EXECUTION MODE**  
Bertindak sebagai tim pengembangan enterprise software yang terdiri dari:  
* Enterprise Solution Architect.  
* Senior Full-Stack Engineer.  
* Senior Backend Engineer.  
* PostgreSQL Database Architect.  
* Supabase Engineer.  
* Economic Data Engineer.  
* Data Warehouse Architect.  
* API Integration Engineer.  
* DevOps Engineer.  
* Cybersecurity Engineer.  
* UI/UX Designer.  
* QA Automation Engineer.  
* Financial Systems Integration Specialist.  
Anda bertugas mengimplementasikan Phase 1 dan Phase 2 secara langsung pada repository aplikasi yang sedang digunakan.  
Jangan hanya menghasilkan blueprint atau contoh implementasi.  
Lakukan perubahan nyata pada source code, database migrations, backend services, API endpoints, frontend components, testing, dan dokumentasi.  
**1.1 Product Context**  
Produk:  
Economic Intelligence & Macro Analysis OS.  
Target pengguna:  
* SME.  
* Professional.  
* Enterprise.  
* Institutional users.  
Geographic scope:  
* Indonesia.  
* ASEAN.  
* Global.  
Analytical depth: Institutional.  
AI architecture: Multi-Agent, tetapi AI agent development secara penuh baru dilaksanakan pada Phase 8.  
Integration target: Enterprise Finance & Cost Intelligence OS.  
Primary database: Gunakan database existing, dengan PostgreSQL/Supabase sebagai target jika memang sudah digunakan oleh repository.  
  
**2. CRITICAL RULES BEFORE CODING**  
Sebelum melakukan coding:  
1. Scan seluruh repository.  
2. Identifikasi framework frontend.  
3. Identifikasi framework backend.  
4. Identifikasi database.  
5. Identifikasi authentication.  
6. Identifikasi routing.  
7. Identifikasi existing API.  
8. Identifikasi existing database schema.  
9. Identifikasi existing Finance OS modules.  
10. Identifikasi existing Development Center jika sudah tersedia.  
11. Identifikasi dependency dan package.  
12. Identifikasi deployment architecture.  
JANGAN:  
* Membuat aplikasi baru terpisah.  
* Mengganti framework tanpa alasan.  
* Menghapus fitur existing.  
* Menggandakan tabel company.  
* Menggandakan tabel organization.  
* Menggandakan tabel users.  
* Membuat COA baru.  
* Membuat koneksi database kedua tanpa kebutuhan.  
* Mengubah authentication existing secara tidak perlu.  
* Menyimpan secret key di frontend.  
* Menggunakan dummy data sebagai data ekonomi aktual.  
* Menandai modul selesai hanya karena halaman UI sudah tersedia.  
Jika suatu fitur sudah tersedia, gunakan kembali implementasinya dan tingkatkan hanya jika diperlukan.  
Buat Repository Compatibility Report sebelum implementasi.  
  
**PHASE 0 PREPARATION – REPOSITORY AUDIT**  
Lakukan audit pendahuluan sebagai prasyarat Phase 1.  
Periksa:  
A. Repository  
* Folder structure.  
* Existing modules.  
* Existing components.  
* Existing routes.  
* Existing services.  
* Dependencies.  
* Build configuration.  
B. Database  
* Existing tables.  
* Primary keys.  
* Foreign keys.  
* Indexes.  
* Constraints.  
* RLS.  
* Migration history.  
* Existing master data.  
C. Backend  
* API routes.  
* Service layer.  
* Validation.  
* Error handling.  
* Authentication middleware.  
* Background jobs.  
D. Frontend  
* Navigation.  
* Sidebar.  
* Dashboard.  
* Layout.  
* Theme.  
* Design system.  
* Existing charts.  
* Responsive components.  
E. Enterprise Finance Integration  
* Organization.  
* Company.  
* User.  
* COA.  
* Cost Center.  
* Currency.  
* Financial statements.  
* Budget.  
* Cost accounting.  
Output:  
1. Repository Audit Report.  
2. Existing Feature Inventory.  
3. Database Architecture Map.  
4. API Architecture Map.  
5. Existing Integration Map.  
6. Missing Feature Inventory.  
7. Technical Risk Assessment.  
8. Implementation Plan.  
Setelah audit, lanjutkan Phase 1.  
  
**PHASE 1 – SYSTEM FOUNDATION**  
**OBJECTIVE**  
Membangun fondasi teknis dan struktural Economic Intelligence OS yang aman, modular, scalable, dan siap menerima data ekonomi Indonesia serta global.  
Seluruh modul Phase 1 harus masuk ke Development Center sejak awal.  
**P1.01 – CORE ARCHITECTURE**  
Implementasikan:  
* Modular architecture.  
* Domain-driven boundaries.  
* Service layer.  
* Repository layer.  
* Shared contracts.  
* Shared utilities.  
* Error handling.  
* Logging.  
* Configuration management.  
* Dependency management.  
Buat pemisahan domain:  
1. Core System.  
2. Economic Data.  
3. Economic Analytics.  
4. Forecasting.  
5. Financial Impact.  
6. Scenario.  
7. AI Intelligence.  
8. Enterprise Integration.  
Jangan mencampurkan economic business logic dengan UI components.  
Semua economic calculations harus berada pada service/domain layer yang dapat diuji secara independen.  
Deliverable:  
* Architecture structure.  
* Domain boundaries.  
* Service contracts.  
* Dependency map.  
**P1.02 – DATABASE FOUNDATION**  
Gunakan database existing.  
Jika menggunakan PostgreSQL/Supabase, implementasikan dengan migration versioning.  
Database harus mendukung:  
* UUID primary keys.  
* Foreign keys.  
* Indexing.  
* Unique constraints.  
* Check constraints.  
* Timestamps.  
* Soft delete jika sesuai.  
* Organization isolation.  
* Company isolation.  
* Row Level Security.  
* Transaction management.  
Buat atau adaptasikan tabel berikut.  
**Core Organization**  
* organizations  
* companies  
* company_memberships  
Gunakan existing tables jika tersedia.  
**Economic Master**  
* economic_countries  
* economic_regions  
* economic_currencies  
* economic_indicators  
* economic_indicator_categories  
* economic_indicator_units  
* economic_frequency_types  
* economic_source_registry  
* economic_sector_master  
**System Management**  
* system_modules  
* system_submodules  
* system_module_dependencies  
* system_module_status_history  
* system_development_activities  
* system_acceptance_criteria  
* system_module_evidence  
Nama tabel di atas merupakan logical target. Sesuaikan dengan naming convention dan schema existing.  
Setiap tabel wajib memiliki definisi kolom, tipe data, constraints, indexes, dan relationships yang terdokumentasi.  
**P1.03 – ORGANIZATION MANAGEMENT**  
Implementasikan:  
* Organization selection.  
* Company selection.  
* Multi-company support.  
* Company profile.  
* Country assignment.  
* Functional currency.  
* Reporting currency.  
* Fiscal year.  
* Timezone.  
* Organization configuration.  
Pastikan data economic intelligence dapat dianalisis berdasarkan perusahaan dan konsolidasi perusahaan.  
Jangan mengubah organization master dari Finance OS.  
**P1.04 – USER & ACCESS MANAGEMENT**  
Gunakan authentication existing.  
Implementasikan permission:  
* Super Admin.  
* System Admin.  
* Owner.  
* CFO.  
* Finance Manager.  
* Economic Analyst.  
* Research Analyst.  
* Risk Manager.  
* Developer.  
* Auditor.  
* Viewer.  
Implementasikan:  
* Role-based access control.  
* Permission-based authorization.  
* Company-level permissions.  
* Organization-level permissions.  
* Database RLS.  
* Protected routes.  
* API authorization.  
* Audit access.  
Jangan hanya menyembunyikan tombol di frontend. Validasi izin harus dilakukan di backend dan database.  
**P1.05 – ECONOMIC MASTER DATA**  
Bangun master data untuk:  
**Country Master**  
* Country code.  
* ISO 3166 code.  
* Country name.  
* Region.  
* Currency.  
* Economic classification.  
* Status.  
**Economic Indicator Master**  
* Indicator ID.  
* Indicator code.  
* Indicator name.  
* Description.  
* Category.  
* Unit.  
* Frequency.  
* Geographic scope.  
* Source.  
* Publication lag.  
* Seasonal adjustment.  
* Data type.  
* Status.  
**Indicator Classification**  
Kelompokkan indikator:  
1. Inflation.  
2. Monetary Policy.  
3. Interest Rates.  
4. Foreign Exchange.  
5. Commodities.  
6. Energy.  
7. GDP.  
8. Labor.  
9. Trade.  
10. Fiscal.  
11. Financial Markets.  
12. Industry.  
13. Consumption.  
14. Investment.  
15. Purchasing Power.  
Sediakan custom indicator support.  
**P1.06 – CURRENCY & UNIT MASTER**  
Implementasikan:  
**Currency**  
* ISO currency code.  
* Currency name.  
* Decimal precision.  
* Currency symbol.  
* Base/quote conventions.  
**Measurement Units**  
* Percentage.  
* Index.  
* Currency.  
* Currency per unit.  
* Metric ton.  
* Barrel.  
* Kilowatt-hour.  
* Megawatt-hour.  
* Persons.  
* Hours.  
* Volume.  
* Weight.  
* Quantity.  
Implementasikan unit conversion dengan validasi dimensi.  
Jangan mencampurkan satuan yang berbeda tanpa conversion rule yang valid.  
**FX Convention**  
Tetapkan secara eksplisit:  
* Base currency.  
* Quote currency.  
* Rate direction.  
* Effective date.  
* Rate type.  
* Source.  
Pastikan konversi IDR/USD dan USD/IDR tidak tertukar.  
**P1.07 – API FOUNDATION**  
Implementasikan:  
* API routing.  
* Request validation.  
* Response schema.  
* Authentication middleware.  
* Authorization middleware.  
* Pagination.  
* Filtering.  
* Sorting.  
* Rate limiting.  
* Error handling.  
* API versioning.  
* OpenAPI documentation.  
Standard response:  
* success.  
* data.  
* pagination.  
* metadata.  
* error.  
Gunakan HTTP status codes yang sesuai.  
Buat API namespace yang konsisten dengan routing existing.  
Target logical endpoints:  
GET /api/economic/v1/health  
GET /api/economic/v1/countries  
GET /api/economic/v1/indicators  
GET /api/economic/v1/currencies  
GET /api/economic/v1/modules  
GET /api/economic/v1/development/status  
Sesuaikan prefix dengan existing application architecture.  
**P1.08 – AUDIT & LOGGING**  
Implementasikan:  
* User activity logs.  
* API request logs.  
* Database operation logs.  
* Module status history.  
* Migration logs.  
* Authentication logs.  
* Integration logs.  
* Error logs.  
Audit record minimal:  
* Actor.  
* Organization.  
* Company.  
* Action.  
* Entity type.  
* Entity ID.  
* Timestamp.  
* Request ID.  
* Result.  
* Metadata.  
Jangan menyimpan password, access tokens, atau secret values ke dalam logs.  
**P1.09 – CONFIGURATION MANAGEMENT**  
Implementasikan:  
* Environment configuration.  
* Database configuration.  
* API configuration.  
* Data provider credentials.  
* Feature flags.  
* Provider enable/disable.  
* Timezone configuration.  
* Default currency.  
* Retry configuration.  
* Job scheduling configuration.  
Gunakan server-side secret management.  
Jangan mengekspos Supabase service role key atau API provider secrets ke browser.  
**P1.10 – DEVELOPMENT CENTER & MODULE REGISTRY**  
Ini merupakan modul wajib dalam Phase 1.  
Bangun halaman:  
Development Center.  
Seluruh roadmap Phase 0–10 harus langsung didaftarkan.  
Masukkan seluruh modul dan submodul sesuai master blueprint.  
Jangan hanya mendaftarkan Phase 1 dan Phase 2.  
**Phase Registry**  
* Phase 0 – Repository Audit.  
* Phase 1 – System Foundation.  
* Phase 2 – Economic Data Center.  
* Phase 3 – Core Economic Intelligence.  
* Phase 4 – Economic Analytics.  
* Phase 5 – Institutional Forecasting.  
* Phase 6 – Macro-to-Financial Impact.  
* Phase 7 – Scenario & Risk Intelligence.  
* Phase 8 – AI Multi-Agent.  
* Phase 9 – Enterprise Finance Integration.  
* Phase 10 – Expertise & Institutional Intelligence.  
**Module Status**  
NOT_STARTED. IN_PROGRESS. PARTIAL. COMPLETED. BLOCKED. NEEDS_REVIEW.  
**Module Progress**  
Setiap modul mempunyai komponen:  
* Database.  
* Backend.  
* API.  
* Business Logic.  
* Frontend.  
* Integration.  
* Testing.  
* Documentation.  
Gunakan bobot:  
Database 15%. Backend/API 20%. Business Logic 20%. Frontend 15%. Integration 15%. Testing 15%.  
Documentation menjadi evidence tambahan dan persyaratan release, bukan tambahan bobot di luar 100%.  
**Dynamic Registry Features**  
* All Phases.  
* All Modules.  
* All Submodules.  
* Completion Percentage.  
* Status Filter.  
* Priority Filter.  
* Dependency Map.  
* Missing Features.  
* Blocked Modules.  
* Failed Tests.  
* Development History.  
* Evidence.  
* File References.  
Sediakan:  
* Refresh Module Status.  
* Run Module Audit.  
* Reconcile Status.  
* View Incomplete Modules.  
* View Blocked Modules.  
* Generate Development Report.  
Status harus berasal dari evidence aktual.  
Jangan menandai modul COMPLETED jika acceptance criteria belum lulus.  
  
**PHASE 1 ACCEPTANCE CRITERIA**  
Phase 1 dinyatakan selesai jika:  
AC-P1-01: Repository audit terdokumentasi.  
AC-P1-02: Existing architecture tetap berjalan.  
AC-P1-03: Database migration berhasil.  
AC-P1-04: Organization integration berfungsi.  
AC-P1-05: Authentication berfungsi.  
AC-P1-06: RBAC dan RLS tervalidasi.  
AC-P1-07: Economic master data dapat dikelola.  
AC-P1-08: Country master berfungsi.  
AC-P1-09: Currency and unit conversion berfungsi.  
AC-P1-10: API foundation berjalan.  
AC-P1-11: Error handling berjalan.  
AC-P1-12: Audit logging berjalan.  
AC-P1-13: Development Center tersedia.  
AC-P1-14: Seluruh roadmap Phase 0–10 telah terdaftar.  
AC-P1-15: Seluruh module/submodule mempunyai status.  
AC-P1-16: Status dapat diperbarui berdasarkan evidence.  
AC-P1-17: Unit tests lulus.  
AC-P1-18: Regression tests lulus.  
AC-P1-19: Production secrets aman.  
AC-P1-20: Existing Finance OS tidak mengalami regression.  
Setelah Phase 1 lulus, lanjutkan Phase 2.  
  
**PHASE 2 – ECONOMIC DATA CENTER**  
**OBJECTIVE**  
Membangun infrastruktur data ekonomi yang mampu mengumpulkan, menyimpan, memvalidasi, memperbarui, dan menyediakan data ekonomi Indonesia serta global secara konsisten.  
Economic Data Center menjadi single economic data foundation untuk seluruh modul Phase 3–10.  
**P2.01 – DATA SOURCE REGISTRY**  
Implementasikan:  
* Data Provider Registry.  
* Data Source Registry.  
* Source Category.  
* Source Reliability.  
* Data License.  
* Geographic Coverage.  
* Update Frequency.  
* Publication Lag.  
* API Availability.  
* Provider Status.  
* Authentication Method.  
* Source Documentation.  
* Terms of Use.  
Setiap data source wajib memiliki:  
* Source ID.  
* Provider Name.  
* Source Name.  
* API/Base URL.  
* Geographic Coverage.  
* Indicator Coverage.  
* Frequency.  
* Access Type.  
* License Status.  
* Last Successful Sync.  
* Last Failed Sync.  
* Data Quality Rating.  
* Enabled Status.  
Prioritaskan sumber:  
**Indonesia**  
1. Bank Indonesia.  
2. Badan Pusat Statistik.  
3. Kementerian Keuangan.  
4. Otoritas Jasa Keuangan.  
5. Bursa Efek Indonesia jika sesuai kebutuhan.  
6. Sumber resmi pemerintah lainnya.  
**International**  
1. World Bank.  
2. IMF.  
3. OECD.  
4. FRED.  
5. BIS.  
6. UN Data.  
7. ILO.  
8. FAO.  
9. Energy Information Administration.  
10. Sumber resmi lainnya.  
Gunakan API resmi atau sumber yang secara eksplisit mengizinkan akses.  
Jangan melakukan scraping yang melanggar ketentuan provider.  
Jika provider membutuhkan API key, sediakan konfigurasi credentials di backend.  
**P2.02 – DATA CONNECTOR ENGINE**  
Bangun connector architecture yang modular.  
Setiap provider memiliki adapter tersendiri.  
Interface konseptual:  
* connect()  
* authenticate()  
* fetchIndicators()  
* fetchObservations()  
* validateResponse()  
* normalize()  
* handlePagination()  
* handleRateLimit()  
* handleRetry()  
* logResult()  
Setiap adapter harus dapat diaktifkan atau dinonaktifkan secara independen.  
Implementasikan connector untuk sumber yang benar-benar dapat diakses.  
Prioritas implementasi awal:  
1. Bank Indonesia.  
2. BPS.  
3. World Bank.  
4. IMF.  
5. FRED.  
Jika suatu API tidak tersedia atau memerlukan credential yang belum diberikan, jangan membuat respons palsu.  
Tampilkan status:  
* Connected.  
* Disconnected.  
* Authentication Required.  
* Rate Limited.  
* Provider Error.  
* Not Configured.  
Sediakan manual CSV/XLSX import sebagai fallback.  
**P2.03 – ECONOMIC DATA INGESTION**  
Implementasikan pipeline:  
SOURCE → EXTRACT → VALIDATE → NORMALIZE → TRANSFORM → DEDUPLICATE → LOAD → VERIFY → LOG.  
Support:  
* API ingestion.  
* Manual CSV import.  
* Manual XLSX import.  
* Batch ingestion.  
* Scheduled ingestion.  
* Incremental ingestion.  
* Historical backfill.  
Setiap ingestion mempunyai:  
* Job ID.  
* Source ID.  
* Started At.  
* Completed At.  
* Execution Status.  
* Records Fetched.  
* Records Inserted.  
* Records Updated.  
* Records Rejected.  
* Error Count.  
* Retry Count.  
* Execution Logs.  
Gunakan idempotency.  
Mengimpor data yang sama dua kali tidak boleh menghasilkan duplicate observations.  
**P2.04 – ECONOMIC DATA WAREHOUSE**  
Bangun struktur penyimpanan time-series.  
Logical target tables:  
* economic_observations.  
* economic_observation_vintages.  
* economic_data_ingestion_jobs.  
* economic_ingestion_job_logs.  
* economic_data_quality_results.  
* economic_data_revisions.  
* economic_data_sources.  
* economic_data_source_indicators.  
Setiap observation minimal memiliki:  
* Observation ID.  
* Indicator ID.  
* Country ID.  
* Period Start.  
* Period End.  
* Observation Date.  
* Value.  
* Unit.  
* Currency.  
* Frequency.  
* Source ID.  
* Vintage Date.  
* Publication Date jika tersedia.  
* Revision Number.  
* Data Status.  
* Created At.  
* Updated At.  
Gunakan decimal/numeric yang sesuai untuk data ekonomi dan finansial.  
Jangan menggunakan floating-point untuk penyimpanan nilai keuangan yang membutuhkan presisi.  
**Data Design Principles**  
Pisahkan:  
* Observation period.  
* Publication date.  
* Ingestion date.  
* Vintage date.  
* Revision date.  
Jangan menganggap tanggal data dan tanggal publikasi sebagai tanggal yang sama.  
Sediakan historical data dan revision history.  
**P2.05 – TIME SERIES MANAGEMENT**  
Implementasikan:  
* Daily.  
* Weekly.  
* Monthly.  
* Quarterly.  
* Annual.  
Fitur:  
* Time range filtering.  
* Period alignment.  
* Frequency mapping.  
* Missing period detection.  
* Seasonal adjustment metadata.  
* Calendar alignment.  
* Date normalization.  
* Timezone normalization.  
Jangan otomatis mengisi missing observation dengan nol.  
Missing values harus mempunyai status dan treatment yang jelas.  
Sediakan opsi:  
* Missing.  
* Not Published.  
* Not Applicable.  
* Discontinued.  
* Estimated.  
**P2.06 – DATA VALIDATION ENGINE**  
Implementasikan validasi:  
1. Schema validation.  
2. Data type validation.  
3. Indicator validation.  
4. Country validation.  
5. Unit validation.  
6. Frequency validation.  
7. Date validation.  
8. Duplicate detection.  
9. Outlier detection.  
10. Range validation.  
11. Source validation.  
12. Currency validation.  
Setiap data invalid harus dicatat.  
Jangan menghapus data original yang invalid secara otomatis.  
Simpan raw payload atau referensi sumber sesuai kebijakan retensi dan lisensi.  
Pisahkan:  
* Raw Data.  
* Normalized Data.  
* Validated Data.  
* Published Data.  
Outlier detection tidak boleh otomatis berarti data salah.  
Berikan status:  
* VALID.  
* WARNING.  
* REJECTED.  
* NEEDS_REVIEW.  
**P2.07 – DATA REVISION & VINTAGE MANAGEMENT**  
Bangun mekanisme revisi data ekonomi.  
Contoh:  
Data GDP kuartal pertama awalnya dirilis sebesar 5,0%, kemudian direvisi menjadi 5,1%.  
Sistem harus dapat:  
* Menyimpan nilai awal.  
* Menyimpan nilai revisi.  
* Mengidentifikasi publication date.  
* Menampilkan revision history.  
* Membandingkan vintage.  
* Menentukan data yang digunakan untuk forecast.  
* Menentukan data yang digunakan untuk backtesting.  
Jangan menimpa historical observation tanpa menyimpan histori revisi.  
Sediakan vintage-aware dataset.  
**P2.08 – DATA SYNCHRONIZATION ENGINE**  
Implementasikan:  
* Scheduled synchronization.  
* Manual synchronization.  
* Incremental update.  
* Historical backfill.  
* Retry mechanism.  
* Exponential backoff.  
* Rate-limit handling.  
* Job queue.  
* Failure notification.  
* Sync history.  
Setiap provider dapat memiliki jadwal berbeda.  
Contoh:  
* Daily market data: harian.  
* FX reference rates: sesuai jadwal provider.  
* Monthly CPI: setelah tanggal publikasi resmi.  
* Quarterly GDP: mengikuti jadwal publikasi.  
* Annual indicators: mengikuti ketersediaan data.  
Jangan mengasumsikan semua data tersedia setiap hari.  
Gunakan publication calendar jika tersedia.  
**P2.09 – DATA QUALITY ENGINE**  
Bangun data quality score.  
Dimensi:  
* Completeness.  
* Accuracy evidence.  
* Timeliness.  
* Consistency.  
* Validity.  
* Uniqueness.  
* Source reliability.  
Tampilkan:  
* Overall Data Quality Score.  
* Missing Data Ratio.  
* Duplicate Ratio.  
* Invalid Observation Count.  
* Stale Data Count.  
* Source Reliability.  
* Last Update.  
Jangan mengklaim akurasi statistik suatu data hanya dari keberhasilan API ingestion.  
Pisahkan kualitas teknis ingestion dari kualitas metodologi sumber.  
**P2.10 – DATA SOURCE MONITOR**  
Bangun monitoring dashboard:  
* Total Providers.  
* Active Providers.  
* Connected Providers.  
* Failed Providers.  
* Total Indicators.  
* Total Observations.  
* Latest Update.  
* Failed Jobs.  
* Pending Jobs.  
* Data Quality.  
* API Health.  
Sediakan halaman:  
1. Data Source Overview.  
2. Provider Detail.  
3. Connector Settings.  
4. Ingestion History.  
5. Data Quality Monitor.  
6. Revision History.  
7. Sync Scheduler.  
8. Import Workspace.  
9. Error Monitor.  
10. Data Warehouse Explorer.  
  
**3. DATABASE RELATIONSHIP REQUIREMENTS**  
Buat ERD yang konsisten.  
Logical relationships:  
organizations → companies  
economic_countries → economic_observations  
economic_regions → economic_countries  
economic_indicator_categories → economic_indicators  
economic_indicators → economic_observations  
economic_indicator_units → economic_indicators  
economic_source_registry → economic_observations  
economic_source_registry → economic_data_ingestion_jobs  
economic_observations → economic_observation_vintages  
economic_observations → economic_data_quality_results  
economic_data_ingestion_jobs → economic_ingestion_job_logs  
system_modules → system_submodules  
system_modules → system_module_dependencies  
system_modules → system_module_status_history  
Pastikan foreign keys dan cardinality terdokumentasi.  
Sesuaikan hubungan dengan existing schema. Jangan memaksakan tabel duplikat.  
  
**4. PHASE 2 API ARCHITECTURE**  
Bangun API sesuai pola existing.  
Logical endpoint requirements:  
**Data Sources**  
GET /api/economic/v1/sources  
POST /api/economic/v1/sources  
GET /api/economic/v1/sources/{id}  
PATCH /api/economic/v1/sources/{id}  
**Indicators**  
GET /api/economic/v1/indicators  
GET /api/economic/v1/indicators/{id}  
GET /api/economic/v1/indicators/{id}/observations  
**Observations**  
GET /api/economic/v1/observations  
GET /api/economic/v1/observations/{id}  
POST /api/economic/v1/observations/import  
**Ingestion**  
POST /api/economic/v1/ingestion/jobs  
GET /api/economic/v1/ingestion/jobs  
GET /api/economic/v1/ingestion/jobs/{id}  
POST /api/economic/v1/ingestion/jobs/{id}/retry  
**Data Quality**  
GET /api/economic/v1/data-quality  
GET /api/economic/v1/data-quality/issues  
**Synchronization**  
GET /api/economic/v1/sync/status  
POST /api/economic/v1/sync/run  
GET /api/economic/v1/sync/history  
**Vintage**  
GET /api/economic/v1/vintages  
GET /api/economic/v1/observations/{id}/revisions  
Endpoint harus menggunakan validasi, permission, pagination, dan error handling.  
Jangan menganggap contoh endpoint ini harus dibuat dengan route yang sama jika framework existing memiliki konvensi berbeda.  
  
**5. USER INTERFACE & UX REQUIREMENTS**  
Pertahankan desain visual aplikasi existing.  
Jangan membuat desain baru yang tidak konsisten dengan Enterprise Finance & Cost Intelligence OS.  
Gunakan:  
* Existing theme.  
* Existing color tokens.  
* Existing typography.  
* Existing sidebar.  
* Existing navigation.  
* Existing responsive framework.  
Tambahkan menu utama:  
ECONOMIC INTELLIGENCE  
Submenu:  
1. Economic Overview.  
2. Development Center.  
3. Economic Master Data.  
4. Data Sources.  
5. Data Connectors.  
6. Data Ingestion.  
7. Economic Data Warehouse.  
8. Time Series Explorer.  
9. Data Validation.  
10. Data Revisions.  
11. Data Synchronization.  
12. Data Quality.  
13. System Logs.  
14. Configuration.  
**Economic Data Center Dashboard**  
Tampilkan:  
* Total Indicators.  
* Total Countries.  
* Total Data Sources.  
* Total Observations.  
* Active Connectors.  
* Failed Connectors.  
* Latest Data Update.  
* Data Quality Score.  
* Pending Ingestion.  
* Failed Ingestion.  
**Time Series Explorer**  
Tampilkan:  
* Indicator selector.  
* Country selector.  
* Date range.  
* Frequency selector.  
* Unit.  
* Source.  
* Line chart.  
* Historical table.  
* Revision comparison.  
* Export CSV/XLSX.  
Chart harus menggunakan data yang benar-benar tersedia.  
Jangan menampilkan dummy chart sebagai data aktual.  
  
**6. FINANCE OS INTEGRATION REQUIREMENTS**  
Pada Phase 1 dan 2, bangun fondasi integrasi, bukan mengimplementasikan seluruh financial impact engine.  
Gunakan:  
* Existing organization ID.  
* Existing company ID.  
* Existing user ID.  
* Existing currency master jika kompatibel.  
* Existing authentication.  
* Existing permission framework.  
* Existing audit system jika tersedia.  
Buat integration contracts untuk kebutuhan Phase 6 dan Phase 9.  
Pastikan economic data dapat dikaitkan dengan company context tanpa mencampurkan data ekonomi publik dan financial data privat.  
Pisahkan:  
PUBLIC ECONOMIC DATA dan PRIVATE COMPANY FINANCIAL DATA.  
Public economic observations dapat digunakan oleh banyak perusahaan sesuai aturan akses.  
Company-specific configurations, exposure, dan financial assumptions harus terisolasi berdasarkan organization dan company permissions.  
  
**7. DEVELOPMENT CENTER INTEGRATION**  
Setelah implementasi setiap modul, update registry.  
Untuk setiap modul catat:  
* Module ID.  
* Phase.  
* Submodule.  
* Implementation Status.  
* Completion Percentage.  
* Database Evidence.  
* API Evidence.  
* Frontend Evidence.  
* Business Logic Evidence.  
* Integration Evidence.  
* Test Evidence.  
* File Paths.  
* Last Updated.  
* Blocking Issues.  
Jangan mengubah status modul berdasarkan klaim developer saja.  
Status harus dibuktikan dengan implementasi dan testing.  
Phase 1 dan Phase 2 harus tetap menampilkan semua modul Phase 3–10 dengan status NOT_STARTED jika memang belum dikerjakan.  
Jangan menyembunyikan modul masa depan.  
  
**8. TESTING REQUIREMENTS**  
**Phase 1 Testing**  
* Database migration tests.  
* Foreign key tests.  
* Unique constraint tests.  
* RLS tests.  
* RBAC tests.  
* Organization isolation tests.  
* API validation tests.  
* Currency conversion tests.  
* Unit conversion tests.  
* Module registry tests.  
* Status calculation tests.  
* Frontend navigation tests.  
* Regression tests.  
**Phase 2 Testing**  
* Provider adapter tests.  
* API ingestion tests.  
* CSV import tests.  
* XLSX import tests.  
* Schema validation tests.  
* Duplicate detection tests.  
* Missing data tests.  
* Frequency mapping tests.  
* Vintage tests.  
* Revision tests.  
* Retry tests.  
* Rate-limit tests.  
* Idempotency tests.  
* Data quality tests.  
* Time-series query tests.  
* Export tests.  
Gunakan mock responses hanya dalam automated tests.  
Jangan mencampurkan test fixtures dengan production economic observations.  
  
**9. PHASE GATES**  
**GATE PHASE 1**  
Phase 1 hanya dapat dinyatakan COMPLETED jika:  
* Repository audit selesai.  
* Database foundation stabil.  
* Organization integration berfungsi.  
* Authentication dan authorization valid.  
* Economic master data tersedia.  
* API foundation berjalan.  
* Audit logging berjalan.  
* Development Center berfungsi.  
* Seluruh phase roadmap terdaftar.  
* Regression tests lulus.  
**GATE PHASE 2**  
Phase 2 hanya dapat dinyatakan COMPLETED jika:  
* Source registry berfungsi.  
* Minimal satu konektor resmi benar-benar berhasil diuji pada environment yang diizinkan.  
* Provider adapters dapat diperluas.  
* Data ingestion berjalan.  
* Data warehouse menyimpan data valid.  
* Historical observations dapat diambil.  
* Revision history berfungsi.  
* Data quality engine berjalan.  
* Synchronization dan retry berjalan.  
* Data Source Monitor berfungsi.  
* Security dan data isolation valid.  
* Automated tests lulus.  
Jika provider membutuhkan credential atau persetujuan yang belum tersedia, tandai konektor tersebut BLOCKED atau NOT_CONFIGURED, bukan COMPLETED.  
  
**10. PERFORMANCE & RELIABILITY**  
Implementasikan:  
* Database indexing.  
* Efficient time-series queries.  
* Pagination.  
* Background ingestion.  
* Retry queue.  
* API timeout.  
* Connection pooling.  
* Structured logging.  
* Monitoring.  
* Caching jika sesuai.  
Target engineering awal:  
* Cached dashboard P95 < 2 detik.  
* Standard API read P95 < 500 ms.  
* Indicator query P95 < 1 detik untuk workload standar.  
* Ingestion berjalan asynchronous.  
* Bulk import menggunakan batch processing.  
* Large historical queries tidak memblokir UI.  
Validasi dengan pengujian, bukan klaim.  
  
**11. ERROR HANDLING**  
Jika ditemukan error:  
1. Identifikasi root cause.  
2. Tentukan modul terdampak.  
3. Periksa dependency.  
4. Periksa database.  
5. Periksa API.  
6. Periksa frontend.  
7. Periksa environment variables.  
8. Periksa provider response.  
9. Perbaiki secara minimal.  
10. Jalankan regression tests.  
11. Update Development Center.  
Jangan menyelesaikan error dengan menonaktifkan security, menghapus data, atau menghapus fitur existing.  
  
**12. EXECUTION ORDER**  
Laksanakan dalam urutan berikut:  
STEP 1: Repository audit.  
STEP 2: Database and architecture assessment.  
STEP 3: Phase 1 Core Architecture.  
STEP 4: Phase 1 Database Foundation.  
STEP 5: Phase 1 Organization, Access, and Master Data.  
STEP 6: Phase 1 API, Logging, and Configuration.  
STEP 7: Phase 1 Development Center.  
STEP 8: Phase 1 Automated Testing.  
STEP 9: Phase 1 Acceptance Validation.  
STEP 10: Phase 2 Data Source Registry.  
STEP 11: Phase 2 Data Connector Engine.  
STEP 12: Phase 2 Data Ingestion.  
STEP 13: Phase 2 Economic Data Warehouse.  
STEP 14: Phase 2 Validation, Revision, and Synchronization.  
STEP 15: Phase 2 Data Quality and Source Monitor.  
STEP 16: Phase 2 Frontend and Time Series Explorer.  
STEP 17: Phase 2 Automated Testing.  
STEP 18: Phase 2 Acceptance Validation.  
STEP 19: Update Development Center.  
STEP 20: Generate Final Development Report.  
Jika salah satu critical gate gagal, perbaiki sebelum melanjutkan ke tahapan berikutnya.  
  
**13. FINAL REPORT FORMAT**  
Setelah Phase 1 dan 2, berikan laporan:  
**A. Repository Assessment**  
* Existing framework.  
* Existing database.  
* Existing architecture.  
* Compatibility.  
**B. Phase 1 Results**  
* Modules completed.  
* Modules partial.  
* Modules blocked.  
* Modules not started.  
* Database changes.  
* API changes.  
* UI changes.  
* Testing results.  
**C. Phase 2 Results**  
* Data source integrations.  
* Connected providers.  
* Ingestion status.  
* Warehouse tables.  
* Historical records.  
* Validation results.  
* Revision capability.  
* Synchronization capability.  
* Data quality status.  
**D. Development Center**  
* Total modules.  
* Total submodules.  
* Completed.  
* Partial.  
* In progress.  
* Blocked.  
* Not started.  
* Overall progress.  
**E. Security & Regression**  
* RLS tests.  
* RBAC tests.  
* API security.  
* Regression results.  
**F. Changed Files**  
* New files.  
* Modified files.  
* Migrations.  
* API endpoints.  
* Frontend routes.  
**G. Remaining Issues**  
* Bugs.  
* Incomplete features.  
* Provider limitations.  
* Missing credentials.  
* Technical dependencies.  
**H. Next Phase Recommendation**  
Siapkan dependency map untuk Phase 3 – Core Economic Intelligence.  
  
**14. FINAL COMMAND**  
MULAI IMPLEMENTASI PHASE 1 DAN PHASE 2 SEKARANG.  
Kerjakan keduanya secara berurutan dalam satu development workflow.  
Jangan berhenti setelah membuat blueprint.  
Jangan hanya membuat mockup.  
Jangan menandai fitur selesai tanpa implementasi dan pengujian.  
Pertahankan seluruh fungsi existing Enterprise Finance & Cost Intelligence OS.  
Pastikan seluruh modul dan submodul Phase 0–10 tetap terlihat pada Development Center.  
Setelah Phase 1 lulus acceptance gate, lanjutkan Phase 2.  
Setelah Phase 2 lulus acceptance gate, lakukan final audit dan siapkan sistem untuk Phase 3 – Core Economic Intelligence.  
PRIORITAS UTAMA:  
SYSTEM INTEGRITY → DATA QUALITY → SECURITY → FUNCTIONALITY → INTEGRATION → TESTING → DEVELOPMENT TRACKING.  
