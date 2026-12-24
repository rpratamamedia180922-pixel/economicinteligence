import { NavSectionId } from "../store/useAppStore";

export type ErdDomainId =
  | "enterprise_rbac"
  | "master_ingestion"
  | "finance_scenarios"
  | "phase4_econometrics"
  | "research_custom"
  | "phase5_forecasting"
  | "risk_ai_reports"
  | "module_registry";

export interface ErdColumn {
  name: string;
  type: string;
  key?: "PK" | "FK" | "UQ" | "PK+FK";
  fkTarget?: { table: string; column: string; onDelete?: "cascade" | "set null" | "restrict" };
  note?: string;
}

export interface ErdTableDef {
  id: string;
  varName: string;
  domain: ErdDomainId;
  titleId: string;
  descriptionId: string;
  totalColumnCount: number;
  coreBlueprint?: boolean;
  blueprintPos?: { x: number; y: number };
  columns: ErdColumn[];
  usedByViews: Array<{ nav: NavSectionId; label: string }>;
}

export interface ErdRelationDef {
  id: string;
  fromTable: string; // Child / referencing table OR source in flow
  fromCol: string;
  toTable: string; // Parent / referenced table OR target in flow
  toCol: string;
  cardinality: "1:N" | "1:1" | "N:1" | "LOGICAL";
  onDelete: "cascade" | "set null" | "restrict" | "logical";
  labelId: string;
  isLogical?: boolean;
}

export interface ErdDomainMeta {
  id: ErdDomainId;
  labelId: string;
  shortLabel: string;
  color: string;
  descriptionId: string;
}

export const ERD_DOMAINS: ErdDomainMeta[] = [
  {
    id: "enterprise_rbac",
    labelId: "A. Enterprise, Tenant & RBAC",
    shortLabel: "Enterprise & RBAC",
    color: "#334155",
    descriptionId: "Isolasi multi-organisasi, entitas perusahaan, pengguna Firebase Auth, keanggotaan 12-peran, preferensi, dan audit trail.",
  },
  {
    id: "master_ingestion",
    labelId: "B–C. Master Data, Sumber API & Observasi",
    shortLabel: "Master & Observasi",
    color: "#006BA2",
    descriptionId: "Negara, mata uang, satuan ukur, 19 konektor sumber data resmi, indikator makro, data vintage, revisi, job ingesti, dan kualitas 7-dimensi.",
  },
  {
    id: "finance_scenarios",
    labelId: "F–G. Skenario Stres & Finance OS Perusahaan",
    shortLabel: "Finance OS & Skenario",
    color: "#146C43",
    descriptionId: "Pemetaan Chart of Accounts, General Ledger snapshot, eksposur makro perusahaan, simulasi Monte Carlo, dan dampak P&L / arus kas.",
  },
  {
    id: "phase4_econometrics",
    labelId: "L1. Ekonometrika Fase 4 (Korelasi, Regresi & Rezim)",
    shortLabel: "Ekonometrika P4",
    color: "#B45309",
    descriptionId: "Kalkulasi indeks, korelasi Pearson/Spearman/Rolling, statistik distribusi, regresi OLS/Ridge/Lasso, siklus bisnis, rezim HMM & structural breaks.",
  },
  {
    id: "research_custom",
    labelId: "L2. Event Study, Riset Proyek & Indikator Kustom",
    shortLabel: "Riset & Indikator Kustom",
    color: "#6D28D9",
    descriptionId: "Kajian peristiwa kebijakan, benchmark industri, perbandingan lintas negara, proyek riset hipotesis-bukti, indikator komposit kustom, dan narasi 5-level.",
  },
  {
    id: "phase5_forecasting",
    labelId: "E & M. Forecasting Institusional & Drift Governance (P5)",
    shortLabel: "Forecasting & Governance P5",
    color: "#E3120B",
    descriptionId: "Model ARIMA/VAR/BVAR/ML/Ensemble/Nowcast, versioning, fitur SHAP, walk-forward backtesting, interval konformal, monitoring PSI/drift, & rekomendasi aksi.",
  },
  {
    id: "risk_ai_reports",
    labelId: "H–J. Radar Risiko, Multi-Agen AI & Pelaporan",
    shortLabel: "Risiko, AI & Laporan",
    color: "#B91C1C",
    descriptionId: "Peringatan dini makroekonomi, register risiko EBITDA-at-risk, orkestrasi multi-agen Gemini dengan jejak bukti, dan laporan publikasi berkala.",
  },
  {
    id: "module_registry",
    labelId: "K. Registri Modul Dinamis (Development Center)",
    shortLabel: "Registri Modul",
    color: "#0F766E",
    descriptionId: "Katalog status implementasi Fase 0–10, sub-modul, bukti file kode, dan log audit rekonsiliasi otomatis.",
  },
];

export const ERD_TABLES: ErdTableDef[] = [
  // ========================================================================
  // 1. ENTERPRISE & RBAC
  // ========================================================================
  {
    id: "organizations",
    varName: "organizations",
    domain: "enterprise_rbac",
    titleId: "Organisasi / Tenant Induk",
    descriptionId: "Entitas root multi-tenant yang mengisolasi seluruh riset, proyeksi, skenario, dan perusahaan anak.",
    totalColumnCount: 7,
    coreBlueprint: true,
    blueprintPos: { x: 60, y: 60 },
    usedByViews: [{ nav: "administration", label: "Administrasi & RBAC" }],
    columns: [
      { name: "id", type: "uuid", key: "PK" },
      { name: "code", type: "text", key: "UQ" },
      { name: "name", type: "text" },
      { name: "tier", type: "text" },
      { name: "base_currency", type: "text" },
    ],
  },
  {
    id: "companies",
    varName: "companies",
    domain: "enterprise_rbac",
    titleId: "Profil Perusahaan Target",
    descriptionId: "Profil keuangan korporasi (pendapatan, EBITDA margin, utang) yang menjadi dasar simulasi Finance OS & Risk Register.",
    totalColumnCount: 15,
    coreBlueprint: true,
    blueprintPos: { x: 60, y: 310 },
    usedByViews: [{ nav: "p4_industry_research", label: "Riset Industri & Finansial" }],
    columns: [
      { name: "id", type: "uuid", key: "PK" },
      { name: "organization_id", type: "uuid", key: "FK", fkTarget: { table: "organizations", column: "id", onDelete: "cascade" } },
      { name: "code", type: "text", key: "UQ" },
      { name: "name", type: "text" },
      { name: "industry", type: "text" },
      { name: "country_code", type: "text" },
      { name: "annual_revenue_idr", type: "numeric" },
    ],
  },
  {
    id: "users",
    varName: "users",
    domain: "enterprise_rbac",
    titleId: "Pengguna & Peran RBAC",
    descriptionId: "Identitas pengguna terhubung Firebase Auth UID dengan 12 peran (CFO, Econometrician, Risk Officer, dll.).",
    totalColumnCount: 10,
    coreBlueprint: true,
    blueprintPos: { x: 60, y: 580 },
    usedByViews: [{ nav: "administration", label: "Manajemen Pengguna" }],
    columns: [
      { name: "id", type: "uuid", key: "PK" },
      { name: "uid", type: "text", key: "UQ" },
      { name: "email", type: "text" },
      { name: "role", type: "text" },
      { name: "organization_id", type: "uuid", key: "FK", fkTarget: { table: "organizations", column: "id", onDelete: "restrict" } },
      { name: "active_company_id", type: "uuid", key: "FK", fkTarget: { table: "companies", column: "id", onDelete: "restrict" } },
    ],
  },
  {
    id: "memberships",
    varName: "memberships",
    domain: "enterprise_rbac",
    titleId: "Matriks Keanggotaan Tenant",
    descriptionId: "Relasi N:M antara user, organisasi, dan perusahaan dengan peran spesifik per entitas.",
    totalColumnCount: 7,
    usedByViews: [{ nav: "administration", label: "Administrasi & RBAC" }],
    columns: [
      { name: "id", type: "uuid", key: "PK" },
      { name: "user_id", type: "uuid", key: "FK", fkTarget: { table: "users", column: "id", onDelete: "cascade" } },
      { name: "organization_id", type: "uuid", key: "FK", fkTarget: { table: "organizations", column: "id", onDelete: "cascade" } },
      { name: "company_id", type: "uuid", key: "FK", fkTarget: { table: "companies", column: "id", onDelete: "cascade" } },
      { name: "role", type: "text" },
      { name: "is_active", type: "boolean" },
    ],
  },
  {
    id: "audit_logs",
    varName: "auditLogs",
    domain: "enterprise_rbac",
    titleId: "Log Audit Keamanan Sistem",
    descriptionId: "Rekam jejak immutable atas seluruh mutasi data, persetujuan model, dan ekspor laporan.",
    totalColumnCount: 10,
    usedByViews: [{ nav: "administration", label: "Audit Trail" }],
    columns: [
      { name: "id", type: "uuid", key: "PK" },
      { name: "organization_id", type: "uuid", key: "FK", fkTarget: { table: "organizations", column: "id", onDelete: "restrict" } },
      { name: "company_id", type: "uuid", key: "FK", fkTarget: { table: "companies", column: "id", onDelete: "restrict" } },
      { name: "actor_uid", type: "text" },
      { name: "action", type: "text" },
      { name: "entity_type", type: "text" },
    ],
  },
  {
    id: "user_preferences",
    varName: "userPreferences",
    domain: "enterprise_rbac",
    titleId: "Preferensi Watchlist & Tata Letak",
    descriptionId: "Menyimpan daftar KPI tersemat dan konfigurasi personalisasi dasbor per user UID.",
    totalColumnCount: 5,
    usedByViews: [{ nav: "executive_overview", label: "Beranda Eksekutif" }],
    columns: [
      { name: "id", type: "uuid", key: "PK" },
      { name: "user_uid", type: "text", key: "UQ" },
      { name: "watchlist_codes", type: "jsonb" },
      { name: "dashboard_config", type: "jsonb" },
    ],
  },

  // ========================================================================
  // 2. MASTER DATA & INGESTION
  // ========================================================================
  {
    id: "economic_countries",
    varName: "economicCountries",
    domain: "master_ingestion",
    titleId: "Master Negara Ekonomi",
    descriptionId: "Katalog negara (ISO alpha-3, kawasan ASEAN/G20, mata uang resmi, dan klasifikasi pasar).",
    totalColumnCount: 10,
    coreBlueprint: true,
    blueprintPos: { x: 430, y: 60 },
    usedByViews: [{ nav: "p4_country_compare", label: "Perbandingan Negara" }],
    columns: [
      { name: "id", type: "uuid", key: "PK" },
      { name: "country_code", type: "text", key: "UQ" },
      { name: "name", type: "text" },
      { name: "region", type: "text" },
      { name: "currency_code", type: "text" },
    ],
  },
  {
    id: "economic_currencies",
    varName: "economicCurrencies",
    domain: "master_ingestion",
    titleId: "Master Mata Uang & Konvensi FX",
    descriptionId: "Definisi mata uang (IDR, USD, EUR, CNY, JPY, SGD, MYR) dan konvensi kuotasi kurs.",
    totalColumnCount: 8,
    usedByViews: [{ nav: "fx_intelligence", label: "Kurs & Valas" }],
    columns: [
      { name: "id", type: "uuid", key: "PK" },
      { name: "currency_code", type: "text", key: "UQ" },
      { name: "name", type: "text" },
      { name: "symbol", type: "text" },
      { name: "fx_quote_convention", type: "text" },
    ],
  },
  {
    id: "economic_measurement_units",
    varName: "economicMeasurementUnits",
    domain: "master_ingestion",
    titleId: "Master Satuan & Faktor Konversi",
    descriptionId: "Dimensi satuan ukur (% YoY, bps, USD/bbl, indeks) untuk konversi antar-indikator.",
    totalColumnCount: 7,
    usedByViews: [{ nav: "data_center", label: "Pusat Data Ekonomi" }],
    columns: [
      { name: "id", type: "uuid", key: "PK" },
      { name: "unit_code", type: "text", key: "UQ" },
      { name: "dimension", type: "text" },
      { name: "conversion_factor_to_base", type: "numeric" },
    ],
  },
  {
    id: "economic_sources",
    varName: "economicSources",
    domain: "master_ingestion",
    titleId: "Registri Sumber Data Resmi (19 Provider)",
    descriptionId: "Katalog konektor API live (World Bank, ECB Frankfurter, IMF WEO, OECD, US Treasury, CoinGecko, BPS, BI, OJK).",
    totalColumnCount: 16,
    coreBlueprint: true,
    blueprintPos: { x: 430, y: 270 },
    usedByViews: [{ nav: "data_sources", label: "Sumber Data & API" }],
    columns: [
      { name: "id", type: "uuid", key: "PK" },
      { name: "code", type: "text", key: "UQ" },
      { name: "name", type: "text" },
      { name: "provider_type", type: "text" },
      { name: "provider_status", type: "text" },
      { name: "last_synced_at", type: "timestamp" },
    ],
  },
  {
    id: "economic_indicators",
    varName: "economicIndicators",
    domain: "master_ingestion",
    titleId: "Katalog Indikator Makro Kanonis",
    descriptionId: "Entitas sentral platform: menyimpan metadata 48+ seri makroekonomi (kode, kategori, negara, frekuensi, sumber resmi).",
    totalColumnCount: 21,
    coreBlueprint: true,
    blueprintPos: { x: 430, y: 500 },
    usedByViews: [
      { nav: "executive_overview", label: "Beranda Eksekutif" },
      { nav: "hub_15_explorer", label: "Semua 15 Hub" },
    ],
    columns: [
      { name: "id", type: "uuid", key: "PK" },
      { name: "code", type: "text", key: "UQ" },
      { name: "name", type: "text" },
      { name: "category", type: "text" },
      { name: "country_code", type: "text" },
      { name: "source_code", type: "text" },
      { name: "frequency", type: "text" },
    ],
  },
  {
    id: "economic_data_vintages",
    varName: "economicDataVintages",
    domain: "master_ingestion",
    titleId: "Snapshot Vintage Data Historis",
    descriptionId: "Mencatat titik potong rilis data (point-in-time vintage) untuk mencegah kebocoran data pada backtesting.",
    totalColumnCount: 5,
    usedByViews: [{ nav: "data_center", label: "Pusat Data Ekonomi" }],
    columns: [
      { name: "id", type: "uuid", key: "PK" },
      { name: "vintage_label", type: "text" },
      { name: "source_code", type: "text" },
      { name: "captured_at", type: "timestamp" },
    ],
  },
  {
    id: "economic_observations",
    varName: "economicObservations",
    domain: "master_ingestion",
    titleId: "Seri Waktu Observasi Makro",
    descriptionId: "Tabel fakta utama berisi seluruh titik observasi historis, nilai konsensus, nilai sebelumnya, dan status validasi.",
    totalColumnCount: 19,
    coreBlueprint: true,
    blueprintPos: { x: 430, y: 760 },
    usedByViews: [{ nav: "data_center", label: "Pusat Data Ekonomi" }],
    columns: [
      { name: "id", type: "uuid", key: "PK" },
      { name: "indicator_id", type: "uuid", key: "FK", fkTarget: { table: "economic_indicators", column: "id", onDelete: "cascade" } },
      { name: "observation_date", type: "text" },
      { name: "value", type: "numeric" },
      { name: "consensus_value", type: "numeric" },
      { name: "vintage_id", type: "uuid", key: "FK", fkTarget: { table: "economic_data_vintages", column: "id", onDelete: "set null" } },
      { name: "validation_status", type: "text" },
    ],
  },
  {
    id: "economic_revisions",
    varName: "economicRevisions",
    domain: "master_ingestion",
    titleId: "Riwayat Revisi Angka Resmi",
    descriptionId: "Melacak perubahan angka revisi (mis. revisi PDB/IHK BPS) dari nilai lama ke nilai baru beserta alasan revisi.",
    totalColumnCount: 7,
    usedByViews: [{ nav: "macro_os_lab", label: "Macro Intelligence Lab" }],
    columns: [
      { name: "id", type: "uuid", key: "PK" },
      { name: "observation_id", type: "uuid", key: "FK", fkTarget: { table: "economic_observations", column: "id", onDelete: "cascade" } },
      { name: "old_value", type: "numeric" },
      { name: "new_value", type: "numeric" },
      { name: "reason", type: "text" },
    ],
  },
  {
    id: "economic_sync_logs",
    varName: "economicSyncLogs",
    domain: "master_ingestion",
    titleId: "Log Sinkronisasi Konektor",
    descriptionId: "Mencatat setiap eksekusi penarikan API eksternal beserta jumlah baris baru/diperbarui dan status error.",
    totalColumnCount: 7,
    usedByViews: [{ nav: "data_sources", label: "Sumber Data & API" }],
    columns: [
      { name: "id", type: "uuid", key: "PK" },
      { name: "source_code", type: "text" },
      { name: "status", type: "text" },
      { name: "records_ingested", type: "integer" },
      { name: "started_at", type: "timestamp" },
    ],
  },
  {
    id: "economic_data_ingestion_jobs",
    varName: "economicDataIngestionJobs",
    domain: "master_ingestion",
    titleId: "Antrean Job Ingesti Batch",
    descriptionId: "Pipeline ETL untuk sinkronisasi API, unggah CSV/XLSX, backfill, dan pencatatan retry eksekusi.",
    totalColumnCount: 13,
    usedByViews: [{ nav: "data_center", label: "Pusat Data Ekonomi" }],
    columns: [
      { name: "id", type: "uuid", key: "PK" },
      { name: "source_code", type: "text" },
      { name: "job_type", type: "text" },
      { name: "status", type: "text" },
      { name: "records_inserted", type: "integer" },
      { name: "execution_logs", type: "jsonb" },
    ],
  },
  {
    id: "economic_data_quality_results",
    varName: "economicDataQualityResults",
    domain: "master_ingestion",
    titleId: "Skor Kualitas Data 7-Dimensi",
    descriptionId: "Evaluasi completeness, accuracy, timeliness, consistency, validity, uniqueness, dan reliabilitas per indikator.",
    totalColumnCount: 16,
    coreBlueprint: true,
    blueprintPos: { x: 430, y: 1030 },
    usedByViews: [{ nav: "data_center", label: "Audit Kualitas Data" }],
    columns: [
      { name: "id", type: "uuid", key: "PK" },
      { name: "indicator_id", type: "uuid", key: "FK", fkTarget: { table: "economic_indicators", column: "id", onDelete: "cascade" } },
      { name: "overall_quality_score", type: "numeric" },
      { name: "completeness_pct", type: "numeric" },
      { name: "outlier_count", type: "integer" },
      { name: "stale_flag", type: "boolean" },
    ],
  },

  // ========================================================================
  // 3. FINANCE OS & SCENARIOS
  // ========================================================================
  {
    id: "economic_scenarios",
    varName: "economicScenarios",
    domain: "finance_scenarios",
    titleId: "Skenario Stres Makro & Monte Carlo",
    descriptionId: "Menyimpan skenario Bull/Base/Bear/Stagflation/Kustom beserta parameter kejutan dan 1.000 simulasi Monte Carlo.",
    totalColumnCount: 13,
    coreBlueprint: true,
    blueprintPos: { x: 800, y: 60 },
    usedByViews: [{ nav: "macro_os_lab", label: "Shock Simulator" }],
    columns: [
      { name: "id", type: "uuid", key: "PK" },
      { name: "organization_id", type: "uuid", key: "FK", fkTarget: { table: "organizations", column: "id", onDelete: "cascade" } },
      { name: "company_id", type: "uuid", key: "FK", fkTarget: { table: "companies", column: "id", onDelete: "cascade" } },
      { name: "name", type: "text" },
      { name: "scenario_type", type: "text" },
      { name: "shocks_json", type: "jsonb" },
    ],
  },
  {
    id: "coa_accounts",
    varName: "coaAccounts",
    domain: "finance_scenarios",
    titleId: "Chart of Accounts (COA) Makro-Terpetakan",
    descriptionId: "Akun Laba Rugi, Neraca, dan Arus Kas perusahaan yang ditautkan ke penggerak makroekonomi spesifik.",
    totalColumnCount: 8,
    usedByViews: [{ nav: "analytics_overview", label: "Finance OS Impact" }],
    columns: [
      { name: "id", type: "uuid", key: "PK" },
      { name: "company_id", type: "uuid", key: "FK", fkTarget: { table: "companies", column: "id", onDelete: "cascade" } },
      { name: "account_code", type: "text" },
      { name: "statement_type", type: "text" },
      { name: "macro_driver_code", type: "text" },
    ],
  },
  {
    id: "gl_snapshots",
    varName: "glSnapshots",
    domain: "finance_scenarios",
    titleId: "Snapshot General Ledger (P&L & CF)",
    descriptionId: "Data aktual/forecast keuangan korporasi (Pendapatan, COGS, Opex, Beban Bunga, Laba Bersih, Capex).",
    totalColumnCount: 15,
    coreBlueprint: true,
    blueprintPos: { x: 800, y: 290 },
    usedByViews: [{ nav: "analytics_overview", label: "Finance OS Snapshot" }],
    columns: [
      { name: "id", type: "uuid", key: "PK" },
      { name: "company_id", type: "uuid", key: "FK", fkTarget: { table: "companies", column: "id", onDelete: "cascade" } },
      { name: "period", type: "text" },
      { name: "revenue_idr", type: "numeric" },
      { name: "interest_expense_idr", type: "numeric" },
      { name: "net_income_idr", type: "numeric" },
    ],
  },
  {
    id: "company_economic_exposures",
    varName: "companyEconomicExposures",
    domain: "finance_scenarios",
    titleId: "Parameter Eksposur Sensitivitas Perusahaan",
    descriptionId: "Porsi biaya impor, utang USD, utang suku bunga mengambang, intensitas energi/logistik, & rasio lindung nilai FX.",
    totalColumnCount: 13,
    coreBlueprint: true,
    blueprintPos: { x: 800, y: 520 },
    usedByViews: [{ nav: "analytics_overview", label: "Eksposur Korporasi" }],
    columns: [
      { name: "id", type: "uuid", key: "PK" },
      { name: "company_id", type: "uuid", key: "FK", fkTarget: { table: "companies", column: "id", onDelete: "cascade" } },
      { name: "import_cost_share_pct", type: "numeric" },
      { name: "floating_rate_debt_idr", type: "numeric" },
      { name: "fx_hedge_ratio_pct", type: "numeric" },
    ],
  },
  {
    id: "financial_impact_runs",
    varName: "financialImpactRuns",
    domain: "finance_scenarios",
    titleId: "Hasil Simulasi Dampak Makro-ke-Keuangan",
    descriptionId: "Menghitung atribusi dampak inflasi, kurs, suku bunga, dan PDB terhadap EBITDA & arus kas perusahaan.",
    totalColumnCount: 14,
    coreBlueprint: true,
    blueprintPos: { x: 1170, y: 290 },
    usedByViews: [{ nav: "analytics_overview", label: "Dampak Finansial" }],
    columns: [
      { name: "id", type: "uuid", key: "PK" },
      { name: "organization_id", type: "uuid", key: "FK", fkTarget: { table: "organizations", column: "id", onDelete: "restrict" } },
      { name: "company_id", type: "uuid", key: "FK", fkTarget: { table: "companies", column: "id", onDelete: "cascade" } },
      { name: "scenario_id", type: "uuid", key: "FK", fkTarget: { table: "economic_scenarios", column: "id", onDelete: "restrict" } },
      { name: "impacted_financials_json", type: "jsonb" },
      { name: "attribution_json", type: "jsonb" },
    ],
  },

  // ========================================================================
  // 4. PHASE 4 ECONOMETRICS
  // ========================================================================
  {
    id: "economic_calculations",
    varName: "economicCalculations",
    domain: "phase4_econometrics",
    titleId: "Kalkulasi Rumus Ekonomi Deterministik",
    descriptionId: "Menyimpan hasil perhitungan suku bunga riil Fisher, spread yield, volatilitas tahunan, dan rezim makro.",
    totalColumnCount: 12,
    coreBlueprint: true,
    blueprintPos: { x: 800, y: 760 },
    usedByViews: [{ nav: "executive_overview", label: "Beranda Eksekutif" }],
    columns: [
      { name: "id", type: "uuid", key: "PK" },
      { name: "indicator_code", type: "text" },
      { name: "formula_name", type: "text" },
      { name: "output_value", type: "numeric" },
      { name: "input_snapshot", type: "jsonb" },
    ],
  },
  {
    id: "analysis_model_versions",
    varName: "analysisModelVersions",
    domain: "phase4_econometrics",
    titleId: "Versi Model Analitik Fase 4",
    descriptionId: "Registri versi metodologi statistik/ekonometrika P4.01–P4.10.",
    totalColumnCount: 7,
    usedByViews: [{ nav: "analytics_overview", label: "Hub Analitik Makro" }],
    columns: [
      { name: "id", type: "uuid", key: "PK" },
      { name: "module_code", type: "text" },
      { name: "method_code", type: "text" },
      { name: "version", type: "text" },
    ],
  },
  {
    id: "analysis_methodology",
    varName: "analysisMethodology",
    domain: "phase4_econometrics",
    titleId: "Dokumentasi Formulasi Matematis P4",
    descriptionId: "Menyimpan rumus matematis, asumsi identifikasi, dan batasan setiap modul ekonometrika.",
    totalColumnCount: 7,
    usedByViews: [{ nav: "analytics_overview", label: "Hub Analitik Makro" }],
    columns: [
      { name: "id", type: "uuid", key: "PK" },
      { name: "module_code", type: "text", key: "UQ" },
      { name: "title", type: "text" },
      { name: "mathematical_formulation", type: "text" },
    ],
  },
  {
    id: "analytics_jobs",
    varName: "analyticsJobs",
    domain: "phase4_econometrics",
    titleId: "Antrean Job Komputasi Fase 4",
    descriptionId: "Menjalankan tugas kalkulasi statistik, korelasi, regresi, dan event study secara idempoten.",
    totalColumnCount: 13,
    usedByViews: [{ nav: "analytics_overview", label: "Hub Analitik Makro" }],
    columns: [
      { name: "id", type: "uuid", key: "PK" },
      { name: "organization_id", type: "uuid", key: "FK", fkTarget: { table: "organizations", column: "id", onDelete: "cascade" } },
      { name: "module_code", type: "text" },
      { name: "status", type: "text" },
      { name: "result_ref_id", type: "text" },
    ],
  },
  {
    id: "analytics_job_logs",
    varName: "analyticsJobLogs",
    domain: "phase4_econometrics",
    titleId: "Log Eksekusi Job Fase 4",
    descriptionId: "Rincian pesan info/peringatan/error untuk setiap eksekusi job analitik.",
    totalColumnCount: 5,
    usedByViews: [{ nav: "analytics_overview", label: "Hub Analitik Makro" }],
    columns: [
      { name: "id", type: "uuid", key: "PK" },
      { name: "job_id", type: "uuid", key: "FK", fkTarget: { table: "analytics_jobs", column: "id", onDelete: "cascade" } },
      { name: "level", type: "text" },
      { name: "message", type: "text" },
    ],
  },
  {
    id: "economic_indicator_calculations",
    varName: "economicIndicatorCalculations",
    domain: "phase4_econometrics",
    titleId: "Transformasi Seri Indikator (P4.01)",
    descriptionId: "Menyimpan hasil transformasi pertumbuhan YoY/MoM, deflasi riil vs nominal, dan rebasing indeks.",
    totalColumnCount: 18,
    usedByViews: [{ nav: "p4_indicator_calc", label: "Kalkulasi Indikator" }],
    columns: [
      { name: "id", type: "uuid", key: "PK" },
      { name: "organization_id", type: "uuid", key: "FK", fkTarget: { table: "organizations", column: "id", onDelete: "cascade" } },
      { name: "indicator_code", type: "text" },
      { name: "operation_type", type: "text" },
      { name: "latest_value", type: "numeric" },
    ],
  },
  {
    id: "economic_correlation_results",
    varName: "economicCorrelationResults",
    domain: "phase4_econometrics",
    titleId: "Hasil Korelasi & Lead-Lag (P4.02)",
    descriptionId: "Korelasi Pearson, Spearman, Kendall, Parsial, Rolling, dan Cross-Correlation dengan uji signifikansi p-value.",
    totalColumnCount: 21,
    coreBlueprint: true,
    blueprintPos: { x: 800, y: 1000 },
    usedByViews: [{ nav: "p4_correlation", label: "Matriks Korelasi" }],
    columns: [
      { name: "id", type: "uuid", key: "PK" },
      { name: "organization_id", type: "uuid", key: "FK", fkTarget: { table: "organizations", column: "id", onDelete: "cascade" } },
      { name: "primary_indicator_code", type: "text" },
      { name: "secondary_indicator_code", type: "text" },
      { name: "method", type: "text" },
      { name: "correlation_value", type: "numeric" },
    ],
  },
  {
    id: "economic_statistical_results",
    varName: "economicStatisticalResults",
    domain: "phase4_econometrics",
    titleId: "Statistik Deskriptif & Uji Hipotesis",
    descriptionId: "Mean, median, skewness, kurtosis, uji normalitas, dan stasioneritas seri waktu indikator.",
    totalColumnCount: 15,
    usedByViews: [{ nav: "p4_statistics", label: "Statistik Ekonomi" }],
    columns: [
      { name: "id", type: "uuid", key: "PK" },
      { name: "organization_id", type: "uuid", key: "FK", fkTarget: { table: "organizations", column: "id", onDelete: "cascade" } },
      { name: "indicator_code", type: "text" },
      { name: "sample_size", type: "integer" },
      { name: "descriptive_stats_json", type: "jsonb" },
    ],
  },
  {
    id: "economic_regression_models",
    varName: "economicRegressionModels",
    domain: "phase4_econometrics",
    titleId: "Definisi Model Regresi Multivariat",
    descriptionId: "Spesifikasi model OLS, Ridge, Lasso, Elastic Net, Quantile, dan Robust beserta variabel prediktornya.",
    totalColumnCount: 10,
    usedByViews: [{ nav: "analytics_overview", label: "Regresi Ekonometrika" }],
    columns: [
      { name: "id", type: "uuid", key: "PK" },
      { name: "organization_id", type: "uuid", key: "FK", fkTarget: { table: "organizations", column: "id", onDelete: "cascade" } },
      { name: "name", type: "text" },
      { name: "regression_type", type: "text" },
      { name: "target_indicator_code", type: "text" },
    ],
  },
  {
    id: "economic_regression_results",
    varName: "economicRegressionResults",
    domain: "phase4_econometrics",
    titleId: "Estimasi Koefisien & Diagnostik Regresi",
    descriptionId: "Menyimpan R-squared, RMSE, t-stat koefisien, uji residual, dan interpretasi ekonomi terstruktur.",
    totalColumnCount: 16,
    usedByViews: [{ nav: "analytics_overview", label: "Regresi Ekonometrika" }],
    columns: [
      { name: "id", type: "uuid", key: "PK" },
      { name: "organization_id", type: "uuid", key: "FK", fkTarget: { table: "organizations", column: "id", onDelete: "cascade" } },
      { name: "model_id", type: "uuid", key: "FK", fkTarget: { table: "economic_regression_models", column: "id", onDelete: "cascade" } },
      { name: "r_squared", type: "numeric" },
      { name: "rmse", type: "numeric" },
    ],
  },
  {
    id: "economic_cycle_assessments",
    varName: "economicCycleAssessments",
    domain: "phase4_econometrics",
    titleId: "Penilaian Fase Siklus Bisnis",
    descriptionId: "Mengklasifikasikan fase ekspansi, puncak, kontraksi, atau pemulihan berdasarkan akselerasi pertumbuhan & inflasi.",
    totalColumnCount: 15,
    usedByViews: [{ nav: "p4_cycle", label: "Siklus Ekonomi" }],
    columns: [
      { name: "id", type: "uuid", key: "PK" },
      { name: "organization_id", type: "uuid", key: "FK", fkTarget: { table: "organizations", column: "id", onDelete: "cascade" } },
      { name: "country_code", type: "text" },
      { name: "phase", type: "text" },
      { name: "momentum_index", type: "numeric" },
    ],
  },
  {
    id: "economic_regime_results",
    varName: "economicRegimeResults",
    domain: "phase4_econometrics",
    titleId: "Deteksi Rezim Markov-Switching / HMM",
    descriptionId: "Mengidentifikasi probabilitas transisi rezim ekonomi (Goldilocks, Overheating, Stagflasi, Disinflasi).",
    totalColumnCount: 17,
    coreBlueprint: true,
    blueprintPos: { x: 1170, y: 540 },
    usedByViews: [{ nav: "p4_regime", label: "Rezim & Break" }],
    columns: [
      { name: "id", type: "uuid", key: "PK" },
      { name: "organization_id", type: "uuid", key: "FK", fkTarget: { table: "organizations", column: "id", onDelete: "cascade" } },
      { name: "indicator_code", type: "text" },
      { name: "current_regime", type: "text" },
      { name: "regime_probability", type: "numeric" },
    ],
  },
  {
    id: "economic_structural_breaks",
    varName: "economicStructuralBreaks",
    domain: "phase4_econometrics",
    titleId: "Titik Patah Struktural (Bai-Perron/CUSUM)",
    descriptionId: "Menandai tanggal pergeseran rata-rata dan varians jangka panjang akibat guncangan kebijakan/krisis.",
    totalColumnCount: 11,
    usedByViews: [{ nav: "p4_regime", label: "Rezim & Break" }],
    columns: [
      { name: "id", type: "uuid", key: "PK" },
      { name: "regime_result_id", type: "uuid", key: "FK", fkTarget: { table: "economic_regime_results", column: "id", onDelete: "cascade" } },
      { name: "break_type", type: "text" },
      { name: "break_date", type: "text" },
      { name: "test_statistic", type: "numeric" },
    ],
  },

  // ========================================================================
  // 5. RESEARCH, EVENT STUDIES & CUSTOM INDICATORS
  // ========================================================================
  {
    id: "economic_events",
    varName: "economicEvents",
    domain: "research_custom",
    titleId: "Katalog Peristiwa Makro & Kebijakan",
    descriptionId: "Tanggal historis keputusan BI Rate, FOMC, kebijakan fiskal, dan guncangan komoditas untuk event study.",
    totalColumnCount: 10,
    usedByViews: [{ nav: "p4_event_study", label: "Event Study" }],
    columns: [
      { name: "id", type: "uuid", key: "PK" },
      { name: "organization_id", type: "uuid", key: "FK", fkTarget: { table: "organizations", column: "id", onDelete: "cascade" } },
      { name: "title", type: "text" },
      { name: "event_type", type: "text" },
      { name: "event_date", type: "text" },
    ],
  },
  {
    id: "economic_event_studies",
    varName: "economicEventStudies",
    domain: "research_custom",
    titleId: "Hasil Kajian Dampak Peristiwa (DiD / ITS)",
    descriptionId: "Estimasi efek kausal sebelum-sesudah peristiwa kebijakan pada indikator makro maupun kinerja perusahaan.",
    totalColumnCount: 18,
    usedByViews: [{ nav: "p4_event_study", label: "Event Study" }],
    columns: [
      { name: "id", type: "uuid", key: "PK" },
      { name: "organization_id", type: "uuid", key: "FK", fkTarget: { table: "organizations", column: "id", onDelete: "cascade" } },
      { name: "event_id", type: "uuid", key: "FK", fkTarget: { table: "economic_events", column: "id", onDelete: "cascade" } },
      { name: "company_id", type: "uuid", key: "FK", fkTarget: { table: "companies", column: "id", onDelete: "set null" } },
      { name: "estimated_effect", type: "numeric" },
    ],
  },
  {
    id: "country_comparisons",
    varName: "countryComparisons",
    domain: "research_custom",
    titleId: "Matriks Perbandingan Lintas Negara",
    descriptionId: "Peringkat dan klasterisasi performa makro Indonesia vs ASEAN & G20 (basis nominal maupun PPP).",
    totalColumnCount: 12,
    usedByViews: [{ nav: "p4_country_compare", label: "Perbandingan Negara" }],
    columns: [
      { name: "id", type: "uuid", key: "PK" },
      { name: "organization_id", type: "uuid", key: "FK", fkTarget: { table: "organizations", column: "id", onDelete: "cascade" } },
      { name: "base_country_code", type: "text" },
      { name: "rankings_json", type: "jsonb" },
    ],
  },
  {
    id: "industry_benchmarks",
    varName: "industryBenchmarks",
    domain: "research_custom",
    titleId: "Benchmark Sektoral Nasional",
    descriptionId: "Referensi margin EBITDA, elastisitas permintaan, intensitas energi/impor/tenaga kerja per sektor industri.",
    totalColumnCount: 13,
    usedByViews: [{ nav: "p4_industry_research", label: "Riset Industri" }],
    columns: [
      { name: "id", type: "uuid", key: "PK" },
      { name: "sector_code", type: "text", key: "UQ" },
      { name: "sector_name", type: "text" },
      { name: "benchmark_ebitda_margin_pct", type: "numeric" },
    ],
  },
  {
    id: "industry_research",
    varName: "industryResearch",
    domain: "research_custom",
    titleId: "Riset Sektor & Positioning Korporasi",
    descriptionId: "Membandingkan posisi keuangan perusahaan terhadap benchmark sektor dan risiko makroekonomi terkait.",
    totalColumnCount: 13,
    usedByViews: [{ nav: "p4_industry_research", label: "Riset Industri" }],
    columns: [
      { name: "id", type: "uuid", key: "PK" },
      { name: "organization_id", type: "uuid", key: "FK", fkTarget: { table: "organizations", column: "id", onDelete: "cascade" } },
      { name: "company_id", type: "uuid", key: "FK", fkTarget: { table: "companies", column: "id", onDelete: "set null" } },
      { name: "sector_code", type: "text" },
      { name: "risk_scores_json", type: "jsonb" },
    ],
  },
  {
    id: "research_projects",
    varName: "researchProjects",
    domain: "research_custom",
    titleId: "Workspace Proyek Riset Ekonomi",
    descriptionId: "Wadah proyek riset tim ekonom yang menggabungkan hipotesis, catatan analisis, kutipan bukti, dan laporan.",
    totalColumnCount: 15,
    coreBlueprint: true,
    blueprintPos: { x: 1540, y: 60 },
    usedByViews: [{ nav: "p4_research_workspace", label: "Workspace Riset" }],
    columns: [
      { name: "id", type: "uuid", key: "PK" },
      { name: "organization_id", type: "uuid", key: "FK", fkTarget: { table: "organizations", column: "id", onDelete: "cascade" } },
      { name: "company_id", type: "uuid", key: "FK", fkTarget: { table: "companies", column: "id", onDelete: "set null" } },
      { name: "title", type: "text" },
      { name: "status", type: "text" },
    ],
  },
  {
    id: "research_hypotheses",
    varName: "researchHypotheses",
    domain: "research_custom",
    titleId: "Hipotesis Proyek Riset",
    descriptionId: "Pernyataan hipotesis kausal beserta metode identifikasi dan status pengujiannya.",
    totalColumnCount: 7,
    usedByViews: [{ nav: "p4_research_workspace", label: "Workspace Riset" }],
    columns: [
      { name: "id", type: "uuid", key: "PK" },
      { name: "project_id", type: "uuid", key: "FK", fkTarget: { table: "research_projects", column: "id", onDelete: "cascade" } },
      { name: "statement", type: "text" },
      { name: "test_status", type: "text" },
    ],
  },
  {
    id: "research_notes",
    varName: "researchNotes",
    domain: "research_custom",
    titleId: "Catatan Langkah Riset",
    descriptionId: "Catatan berurutan per langkah analisis dalam satu proyek riset.",
    totalColumnCount: 7,
    usedByViews: [{ nav: "p4_research_workspace", label: "Workspace Riset" }],
    columns: [
      { name: "id", type: "uuid", key: "PK" },
      { name: "project_id", type: "uuid", key: "FK", fkTarget: { table: "research_projects", column: "id", onDelete: "cascade" } },
      { name: "step_number", type: "integer" },
      { name: "title", type: "text" },
    ],
  },
  {
    id: "research_evidence",
    varName: "researchEvidence",
    domain: "research_custom",
    titleId: "Jejak Bukti & Sitasi Riset",
    descriptionId: "Menautkan proyek riset ke entitas sumber (indikator, regresi, korelasi, atau event study).",
    totalColumnCount: 7,
    usedByViews: [{ nav: "p4_research_workspace", label: "Workspace Riset" }],
    columns: [
      { name: "id", type: "uuid", key: "PK" },
      { name: "project_id", type: "uuid", key: "FK", fkTarget: { table: "research_projects", column: "id", onDelete: "cascade" } },
      { name: "source_type", type: "text" },
      { name: "reference_id", type: "text" },
    ],
  },
  {
    id: "research_reports",
    varName: "researchReports",
    domain: "research_custom",
    titleId: "Publikasi Laporan Proyek Riset",
    descriptionId: "Snapshot laporan akhir proyek riset beserta format ekspor (JSON/PDF/XLSX) dan versi data.",
    totalColumnCount: 9,
    usedByViews: [{ nav: "p4_research_workspace", label: "Workspace Riset" }],
    columns: [
      { name: "id", type: "uuid", key: "PK" },
      { name: "project_id", type: "uuid", key: "FK", fkTarget: { table: "research_projects", column: "id", onDelete: "cascade" } },
      { name: "version_number", type: "integer" },
      { name: "exported_format", type: "text" },
    ],
  },
  {
    id: "custom_indicators",
    varName: "customIndicators",
    domain: "research_custom",
    titleId: "Indikator Komposit Kustom",
    descriptionId: "Indeks komposit buatan analis (mis. Indeks Tekanan Eksternal) dengan rumus berbobot & normalisasi.",
    totalColumnCount: 16,
    usedByViews: [{ nav: "p4_custom_indicator", label: "Indikator Kustom" }],
    columns: [
      { name: "id", type: "uuid", key: "PK" },
      { name: "organization_id", type: "uuid", key: "FK", fkTarget: { table: "organizations", column: "id", onDelete: "cascade" } },
      { name: "code", type: "text" },
      { name: "formula_expression", type: "text" },
      { name: "approval_status", type: "text" },
    ],
  },
  {
    id: "custom_indicator_components",
    varName: "customIndicatorComponents",
    domain: "research_custom",
    titleId: "Komponen Pembentuk Indikator Kustom",
    descriptionId: "Bobot, lag periode, dan rolling window setiap seri resmi penyusun indikator komposit.",
    totalColumnCount: 6,
    usedByViews: [{ nav: "p4_custom_indicator", label: "Indikator Kustom" }],
    columns: [
      { name: "id", type: "uuid", key: "PK" },
      { name: "custom_indicator_id", type: "uuid", key: "FK", fkTarget: { table: "custom_indicators", column: "id", onDelete: "cascade" } },
      { name: "indicator_code", type: "text" },
      { name: "weight", type: "numeric" },
    ],
  },
  {
    id: "custom_indicator_versions",
    varName: "customIndicatorVersions",
    domain: "research_custom",
    titleId: "Versi Rumus Indikator Kustom",
    descriptionId: "Audit versi rumus, snapshot bobot, dan metrik validasi setiap revisi indikator kustom.",
    totalColumnCount: 8,
    usedByViews: [{ nav: "p4_custom_indicator", label: "Indikator Kustom" }],
    columns: [
      { name: "id", type: "uuid", key: "PK" },
      { name: "custom_indicator_id", type: "uuid", key: "FK", fkTarget: { table: "custom_indicators", column: "id", onDelete: "cascade" } },
      { name: "version_number", type: "integer" },
      { name: "formula_expression", type: "text" },
    ],
  },
  {
    id: "custom_indicator_results",
    varName: "customIndicatorResults",
    domain: "research_custom",
    titleId: "Seri Waktu Hasil Indikator Kustom",
    descriptionId: "Nilai historis terhitung dari indikator komposit kustom beserta snapshot komponen per tanggal.",
    totalColumnCount: 8,
    usedByViews: [{ nav: "p4_custom_indicator", label: "Indikator Kustom" }],
    columns: [
      { name: "id", type: "uuid", key: "PK" },
      { name: "custom_indicator_id", type: "uuid", key: "FK", fkTarget: { table: "custom_indicators", column: "id", onDelete: "cascade" } },
      { name: "period_date", type: "text" },
      { name: "computed_value", type: "numeric" },
    ],
  },
  {
    id: "narrative_analyses",
    varName: "narrativeAnalyses",
    domain: "research_custom",
    titleId: "Analisis Narasi 5-Level Terstruktur",
    descriptionId: "Sintesis deskriptif, diagnostik, kausal, prediktif, dan preskriptif yang terikat ke evidence JSON.",
    totalColumnCount: 15,
    usedByViews: [{ nav: "p4_narrative", label: "Narasi Makro" }],
    columns: [
      { name: "id", type: "uuid", key: "PK" },
      { name: "organization_id", type: "uuid", key: "FK", fkTarget: { table: "organizations", column: "id", onDelete: "cascade" } },
      { name: "module_code", type: "text" },
      { name: "indicator_code", type: "text" },
      { name: "level1_descriptive_json", type: "jsonb" },
    ],
  },

  // ========================================================================
  // 6. PHASE 5 INSTITUTIONAL FORECASTING & GOVERNANCE
  // ========================================================================
  {
    id: "forecast_models",
    varName: "forecastModels",
    domain: "phase5_forecasting",
    titleId: "Katalog Model Ekonometrika & ML",
    descriptionId: "Registri keluarga model (ARIMA, SARIMA, VAR, BVAR, StateSpace, GARCH, ML, Ensemble) & status persetujuan.",
    totalColumnCount: 9,
    coreBlueprint: true,
    blueprintPos: { x: 1170, y: 760 },
    usedByViews: [{ nav: "p5_model_library", label: "Pustaka Model P5" }],
    columns: [
      { name: "id", type: "uuid", key: "PK" },
      { name: "code", type: "text", key: "UQ" },
      { name: "family", type: "text" },
      { name: "status", type: "text" },
      { name: "hyperparameters", type: "jsonb" },
    ],
  },
  {
    id: "forecast_runs",
    varName: "forecastRuns",
    domain: "phase5_forecasting",
    titleId: "Eksekusi Run Proyeksi Inti",
    descriptionId: "Mencatat horizon, rentang training, vintage data, dan metrik akurasi (MAE, RMSE, MAPE) per indikator.",
    totalColumnCount: 13,
    coreBlueprint: true,
    blueprintPos: { x: 800, y: 1230 },
    usedByViews: [{ nav: "forecasting", label: "Proyeksi & Nowcasting" }],
    columns: [
      { name: "id", type: "uuid", key: "PK" },
      { name: "organization_id", type: "uuid", key: "FK", fkTarget: { table: "organizations", column: "id", onDelete: "restrict" } },
      { name: "indicator_id", type: "uuid", key: "FK", fkTarget: { table: "economic_indicators", column: "id", onDelete: "cascade" } },
      { name: "model_code", type: "text" },
      { name: "horizon_steps", type: "integer" },
      { name: "metrics_json", type: "jsonb" },
    ],
  },
  {
    id: "economic_forecasts",
    varName: "economicForecasts",
    domain: "phase5_forecasting",
    titleId: "Titik Proyeksi & Fan Chart 80%/95%",
    descriptionId: "Nilai prediksi per tanggal target beserta batas kepercayaan lower/upper 80% dan 95%.",
    totalColumnCount: 10,
    coreBlueprint: true,
    blueprintPos: { x: 1170, y: 1230 },
    usedByViews: [{ nav: "forecasting", label: "Fan Chart Proyeksi" }],
    columns: [
      { name: "id", type: "uuid", key: "PK" },
      { name: "run_id", type: "uuid", key: "FK", fkTarget: { table: "forecast_runs", column: "id", onDelete: "cascade" } },
      { name: "indicator_id", type: "uuid", key: "FK", fkTarget: { table: "economic_indicators", column: "id", onDelete: "cascade" } },
      { name: "target_date", type: "text" },
      { name: "predicted_value", type: "numeric" },
    ],
  },
  {
    id: "forecast_data_vintages",
    varName: "forecastDataVintages",
    domain: "phase5_forecasting",
    titleId: "Vintage Data Proyeksi P5",
    descriptionId: "Mengontrol jenis rilis (first release vs revised) & cutoff date untuk mencegah look-ahead leakage.",
    totalColumnCount: 12,
    usedByViews: [{ nav: "p5_dashboard", label: "Suite P5" }],
    columns: [
      { name: "id", type: "uuid", key: "PK" },
      { name: "organization_id", type: "uuid", key: "FK", fkTarget: { table: "organizations", column: "id", onDelete: "cascade" } },
      { name: "indicator_id", type: "uuid", key: "FK", fkTarget: { table: "economic_indicators", column: "id", onDelete: "cascade" } },
      { name: "vintage_code", type: "text" },
      { name: "cutoff_date", type: "text" },
    ],
  },
  {
    id: "forecast_model_versions",
    varName: "forecastModelVersions",
    domain: "phase5_forecasting",
    titleId: "Versi Siklus Hidup Model P5",
    descriptionId: "Entitas pusat Suite P5 (DRAFT → TRAINED → VALIDATED → APPROVED → DEPLOYED → MONITORING) beserta checksum artifak.",
    totalColumnCount: 21,
    coreBlueprint: true,
    blueprintPos: { x: 1170, y: 980 },
    usedByViews: [
      { nav: "p5_dashboard", label: "Suite P5" },
      { nav: "model_governance", label: "Tata Kelola Model" },
    ],
    columns: [
      { name: "id", type: "uuid", key: "PK" },
      { name: "organization_id", type: "uuid", key: "FK", fkTarget: { table: "organizations", column: "id", onDelete: "cascade" } },
      { name: "model_id", type: "uuid", key: "FK", fkTarget: { table: "forecast_models", column: "id", onDelete: "cascade" } },
      { name: "indicator_id", type: "uuid", key: "FK", fkTarget: { table: "economic_indicators", column: "id", onDelete: "cascade" } },
      { name: "version_tag", type: "text" },
      { name: "lifecycle_status", type: "text" },
    ],
  },
  {
    id: "forecast_model_parameters",
    varName: "forecastModelParameters",
    domain: "phase5_forecasting",
    titleId: "Parameter Terestimasi Model P5",
    descriptionId: "Koefisien AR/MA/GARCH, standard error, dan p-value setiap versi model terlatih.",
    totalColumnCount: 9,
    usedByViews: [{ nav: "p5_workspace", label: "Workspace P5" }],
    columns: [
      { name: "id", type: "uuid", key: "PK" },
      { name: "model_version_id", type: "uuid", key: "FK", fkTarget: { table: "forecast_model_versions", column: "id", onDelete: "cascade" } },
      { name: "parameter_name", type: "text" },
      { name: "parameter_value_numeric", type: "numeric" },
    ],
  },
  {
    id: "forecast_features",
    varName: "forecastFeatures",
    domain: "phase5_forecasting",
    titleId: "Rekayasa Fitur & Nilai SHAP",
    descriptionId: "Menyimpan fitur lag, rolling mean/std, momentum, dan skor atribusi SHAP model ML/DL.",
    totalColumnCount: 12,
    usedByViews: [{ nav: "p5_workspace", label: "Feature Importance" }],
    columns: [
      { name: "id", type: "uuid", key: "PK" },
      { name: "organization_id", type: "uuid", key: "FK", fkTarget: { table: "organizations", column: "id", onDelete: "cascade" } },
      { name: "model_version_id", type: "uuid", key: "FK", fkTarget: { table: "forecast_model_versions", column: "id", onDelete: "cascade" } },
      { name: "feature_name", type: "text" },
      { name: "shap_mean_abs", type: "numeric" },
    ],
  },
  {
    id: "forecast_jobs",
    varName: "forecastJobs",
    domain: "phase5_forecasting",
    titleId: "Antrean Job Training & Nowcast P5",
    descriptionId: "Melacak progress eksekusi training, validasi, ensemble, maupun nowcasting.",
    totalColumnCount: 16,
    usedByViews: [{ nav: "p5_dashboard", label: "Suite P5" }],
    columns: [
      { name: "id", type: "uuid", key: "PK" },
      { name: "organization_id", type: "uuid", key: "FK", fkTarget: { table: "organizations", column: "id", onDelete: "cascade" } },
      { name: "model_version_id", type: "uuid", key: "FK", fkTarget: { table: "forecast_model_versions", column: "id", onDelete: "set null" } },
      { name: "job_type", type: "text" },
      { name: "status", type: "text" },
    ],
  },
  {
    id: "forecast_training_runs",
    varName: "forecastTrainingRuns",
    domain: "phase5_forecasting",
    titleId: "Rekam Latih Model (AIC/BIC)",
    descriptionId: "Mencatat AIC, BIC, log-likelihood, uji stasioneritas ADF, dan kointegrasi Johansen.",
    totalColumnCount: 17,
    usedByViews: [{ nav: "p5_workspace", label: "Diagnostik Training" }],
    columns: [
      { name: "id", type: "uuid", key: "PK" },
      { name: "organization_id", type: "uuid", key: "FK", fkTarget: { table: "organizations", column: "id", onDelete: "cascade" } },
      { name: "model_version_id", type: "uuid", key: "FK", fkTarget: { table: "forecast_model_versions", column: "id", onDelete: "cascade" } },
      { name: "job_id", type: "uuid", key: "FK", fkTarget: { table: "forecast_jobs", column: "id", onDelete: "set null" } },
      { name: "aic", type: "numeric" },
    ],
  },
  {
    id: "forecast_validation_runs",
    varName: "forecastValidationRuns",
    domain: "phase5_forecasting",
    titleId: "Backtesting & Uji Diebold-Mariano",
    descriptionId: "Validasi walk-forward/rolling-origin melawan benchmark RandomWalk + deteksi leakage & structural break.",
    totalColumnCount: 19,
    usedByViews: [{ nav: "p5_model_comparison", label: "Komparasi & Backtest" }],
    columns: [
      { name: "id", type: "uuid", key: "PK" },
      { name: "organization_id", type: "uuid", key: "FK", fkTarget: { table: "organizations", column: "id", onDelete: "cascade" } },
      { name: "model_version_id", type: "uuid", key: "FK", fkTarget: { table: "forecast_model_versions", column: "id", onDelete: "cascade" } },
      { name: "training_run_id", type: "uuid", key: "FK", fkTarget: { table: "forecast_training_runs", column: "id", onDelete: "set null" } },
      { name: "beats_benchmark", type: "boolean" },
    ],
  },
  {
    id: "forecast_metrics",
    varName: "forecastMetrics",
    domain: "phase5_forecasting",
    titleId: "Metrik Akurasi & Kalibrasi Kuantil",
    descriptionId: "MAE, RMSE, sMAPE, MASE, Pinball Loss P10/P50/P90, CRPS, dan persentase cakupan interval.",
    totalColumnCount: 23,
    usedByViews: [{ nav: "p5_model_comparison", label: "Metrik Backtest" }],
    columns: [
      { name: "id", type: "uuid", key: "PK" },
      { name: "validation_run_id", type: "uuid", key: "FK", fkTarget: { table: "forecast_validation_runs", column: "id", onDelete: "cascade" } },
      { name: "model_version_id", type: "uuid", key: "FK", fkTarget: { table: "forecast_model_versions", column: "id", onDelete: "cascade" } },
      { name: "rmse", type: "numeric" },
      { name: "crps", type: "numeric" },
    ],
  },
  {
    id: "forecast_results",
    varName: "forecastResults",
    domain: "phase5_forecasting",
    titleId: "Output Proyeksi Terversi P5",
    descriptionId: "Menyimpan proyeksi per langkah horizon beserta volatilitas kondisional GARCH dan group run ID.",
    totalColumnCount: 19,
    usedByViews: [{ nav: "p5_dashboard", label: "Output Proyeksi P5" }],
    columns: [
      { name: "id", type: "uuid", key: "PK" },
      { name: "organization_id", type: "uuid", key: "FK", fkTarget: { table: "organizations", column: "id", onDelete: "cascade" } },
      { name: "job_id", type: "uuid", key: "FK", fkTarget: { table: "forecast_jobs", column: "id", onDelete: "set null" } },
      { name: "model_version_id", type: "uuid", key: "FK", fkTarget: { table: "forecast_model_versions", column: "id", onDelete: "cascade" } },
      { name: "indicator_id", type: "uuid", key: "FK", fkTarget: { table: "economic_indicators", column: "id", onDelete: "cascade" } },
      { name: "predicted_value", type: "numeric" },
    ],
  },
  {
    id: "forecast_result_intervals",
    varName: "forecastResultIntervals",
    domain: "phase5_forecasting",
    titleId: "Interval Ketidakpastian Konformal / MCMC",
    descriptionId: "Batas bawah & atas pada tingkat kepercayaan 50%, 80%, dan 95% per titik proyeksi.",
    totalColumnCount: 7,
    usedByViews: [{ nav: "p5_dashboard", label: "Interval Proyeksi" }],
    columns: [
      { name: "id", type: "uuid", key: "PK" },
      { name: "result_id", type: "uuid", key: "FK", fkTarget: { table: "forecast_results", column: "id", onDelete: "cascade" } },
      { name: "confidence_level_pct", type: "integer" },
      { name: "lower_bound", type: "numeric" },
      { name: "upper_bound", type: "numeric" },
    ],
  },
  {
    id: "forecast_ensemble_runs",
    varName: "forecastEnsembleRuns",
    domain: "phase5_forecasting",
    titleId: "Kombinasi Model Ensemble & BMA",
    descriptionId: "Menggabungkan proyeksi berbagai model via Inverse-Error, Stacking, atau Bayesian Model Averaging.",
    totalColumnCount: 14,
    usedByViews: [{ nav: "p5_dashboard", label: "Ensemble Center" }],
    columns: [
      { name: "id", type: "uuid", key: "PK" },
      { name: "organization_id", type: "uuid", key: "FK", fkTarget: { table: "organizations", column: "id", onDelete: "cascade" } },
      { name: "indicator_id", type: "uuid", key: "FK", fkTarget: { table: "economic_indicators", column: "id", onDelete: "cascade" } },
      { name: "ensemble_method", type: "text" },
      { name: "ensemble_rmse", type: "numeric" },
    ],
  },
  {
    id: "forecast_model_weights",
    varName: "forecastModelWeights",
    domain: "phase5_forecasting",
    titleId: "Bobot Kontribusi Model Ensemble",
    descriptionId: "Menyimpan bobot dan kontribusi (%) setiap versi model dalam satu run ensemble.",
    totalColumnCount: 8,
    usedByViews: [{ nav: "p5_dashboard", label: "Bobot Ensemble" }],
    columns: [
      { name: "id", type: "uuid", key: "PK" },
      { name: "ensemble_run_id", type: "uuid", key: "FK", fkTarget: { table: "forecast_ensemble_runs", column: "id", onDelete: "cascade" } },
      { name: "model_version_id", type: "uuid", key: "FK", fkTarget: { table: "forecast_model_versions", column: "id", onDelete: "set null" } },
      { name: "weight", type: "numeric" },
    ],
  },
  {
    id: "forecast_nowcasts",
    varName: "forecastNowcasts",
    domain: "phase5_forecasting",
    titleId: "Nowcasting Real-Time PDB & Inflasi",
    descriptionId: "Estimasi kuartal berjalan berbasis Bridge/MIDAS/Dynamic Factor dari indikator berfrekuensi lebih tinggi.",
    totalColumnCount: 18,
    usedByViews: [{ nav: "forecasting", label: "Nowcasting Center" }],
    columns: [
      { name: "id", type: "uuid", key: "PK" },
      { name: "organization_id", type: "uuid", key: "FK", fkTarget: { table: "organizations", column: "id", onDelete: "cascade" } },
      { name: "target_indicator_id", type: "uuid", key: "FK", fkTarget: { table: "economic_indicators", column: "id", onDelete: "cascade" } },
      { name: "method", type: "text" },
      { name: "nowcast_value", type: "numeric" },
    ],
  },
  {
    id: "forecast_approvals",
    varName: "forecastApprovals",
    domain: "phase5_forecasting",
    titleId: "Alur Persetujuan Tata Kelola Model",
    descriptionId: "Mencatat transisi tahap validasi dan persetujuan promosi model oleh pejabat berwenang.",
    totalColumnCount: 10,
    usedByViews: [{ nav: "model_governance", label: "Tata Kelola Model" }],
    columns: [
      { name: "id", type: "uuid", key: "PK" },
      { name: "organization_id", type: "uuid", key: "FK", fkTarget: { table: "organizations", column: "id", onDelete: "cascade" } },
      { name: "model_version_id", type: "uuid", key: "FK", fkTarget: { table: "forecast_model_versions", column: "id", onDelete: "cascade" } },
      { name: "to_stage", type: "text" },
      { name: "decision", type: "text" },
    ],
  },
  {
    id: "forecast_monitoring",
    varName: "forecastMonitoring",
    domain: "phase5_forecasting",
    titleId: "Pemantauan Kesehatan & PSI Model",
    descriptionId: "Mengukur rolling RMSE, bias, Population Stability Index (PSI), dan realisasi cakupan interval.",
    totalColumnCount: 12,
    usedByViews: [{ nav: "model_governance", label: "Monitoring Model" }],
    columns: [
      { name: "id", type: "uuid", key: "PK" },
      { name: "organization_id", type: "uuid", key: "FK", fkTarget: { table: "organizations", column: "id", onDelete: "cascade" } },
      { name: "model_version_id", type: "uuid", key: "FK", fkTarget: { table: "forecast_model_versions", column: "id", onDelete: "cascade" } },
      { name: "psi_score", type: "numeric" },
      { name: "health_status", type: "text" },
    ],
  },
  {
    id: "forecast_drift_events",
    varName: "forecastDriftEvents",
    domain: "phase5_forecasting",
    titleId: "Deteksi Drift & Pemicu Latih Ulang",
    descriptionId: "Mencatat lonjakan error atau pergeseran distribusi data dan menandai kapan revalidasi diperlukan.",
    totalColumnCount: 11,
    usedByViews: [{ nav: "model_governance", label: "Drift Governance" }],
    columns: [
      { name: "id", type: "uuid", key: "PK" },
      { name: "organization_id", type: "uuid", key: "FK", fkTarget: { table: "organizations", column: "id", onDelete: "cascade" } },
      { name: "model_version_id", type: "uuid", key: "FK", fkTarget: { table: "forecast_model_versions", column: "id", onDelete: "cascade" } },
      { name: "drift_type", type: "text" },
      { name: "revalidation_triggered", type: "boolean" },
    ],
  },
  {
    id: "forecast_narratives",
    varName: "forecastNarratives",
    domain: "phase5_forecasting",
    titleId: "Narasi 16-Seksi Terverifikasi Bukti P5",
    descriptionId: "Sintesis 4-level dan 16 seksi analisis proyeksi yang mengunci batas epistemik agar bebas halusinasi.",
    totalColumnCount: 14,
    usedByViews: [{ nav: "p5_dashboard", label: "Narasi Proyeksi" }],
    columns: [
      { name: "id", type: "uuid", key: "PK" },
      { name: "organization_id", type: "uuid", key: "FK", fkTarget: { table: "organizations", column: "id", onDelete: "cascade" } },
      { name: "model_version_id", type: "uuid", key: "FK", fkTarget: { table: "forecast_model_versions", column: "id", onDelete: "cascade" } },
      { name: "validation_status", type: "text" },
    ],
  },
  {
    id: "forecast_recommendations",
    varName: "forecastRecommendations",
    domain: "phase5_forecasting",
    titleId: "Rekomendasi Aksi Bisnis Preskriptif",
    descriptionId: "Menurunkan hasil proyeksi menjadi rencana lindung nilai FX, pengadaan, utang, dan penetapan harga.",
    totalColumnCount: 17,
    coreBlueprint: true,
    blueprintPos: { x: 1540, y: 980 },
    usedByViews: [{ nav: "p5_dashboard", label: "Rekomendasi Aksi" }],
    columns: [
      { name: "id", type: "uuid", key: "PK" },
      { name: "organization_id", type: "uuid", key: "FK", fkTarget: { table: "organizations", column: "id", onDelete: "cascade" } },
      { name: "narrative_id", type: "uuid", key: "FK", fkTarget: { table: "forecast_narratives", column: "id", onDelete: "cascade" } },
      { name: "domain_channel", type: "text" },
      { name: "priority", type: "text" },
    ],
  },
  {
    id: "forecast_audit_logs",
    varName: "forecastAuditLogs",
    domain: "phase5_forecasting",
    titleId: "Jejak Audit Mesin Forecasting P5",
    descriptionId: "Mencatat seluruh aksi pembuatan model, pelatihan, validasi, dan promosi versi di Suite P5.",
    totalColumnCount: 9,
    usedByViews: [{ nav: "model_governance", label: "Audit P5" }],
    columns: [
      { name: "id", type: "uuid", key: "PK" },
      { name: "organization_id", type: "uuid", key: "FK", fkTarget: { table: "organizations", column: "id", onDelete: "cascade" } },
      { name: "entity_type", type: "text" },
      { name: "action", type: "text" },
    ],
  },

  // ========================================================================
  // 7. RISK, ALERTS, AI MULTI-AGENT & REPORTS
  // ========================================================================
  {
    id: "economic_alerts",
    varName: "economicAlerts",
    domain: "risk_ai_reports",
    titleId: "Peringatan Dini Makroekonomi",
    descriptionId: "Menyimpan sinyal pelanggaran ambang batas inflasi, depresiasi kurs, spread yield, dan risiko resesi.",
    totalColumnCount: 13,
    coreBlueprint: true,
    blueprintPos: { x: 1540, y: 540 },
    usedByViews: [{ nav: "risk_radar", label: "Radar Risiko Ekonomi" }],
    columns: [
      { name: "id", type: "uuid", key: "PK" },
      { name: "organization_id", type: "uuid", key: "FK", fkTarget: { table: "organizations", column: "id", onDelete: "restrict" } },
      { name: "company_id", type: "uuid", key: "FK", fkTarget: { table: "companies", column: "id", onDelete: "restrict" } },
      { name: "indicator_code", type: "text" },
      { name: "severity", type: "text" },
      { name: "is_acknowledged", type: "boolean" },
    ],
  },
  {
    id: "risk_register",
    varName: "riskRegister",
    domain: "risk_ai_reports",
    titleId: "Register Risiko Korporasi (EBITDA-at-Risk)",
    descriptionId: "Skor probabilitas & dampak risiko makro beserta estimasi EBITDA berisiko dan rencana mitigasi.",
    totalColumnCount: 13,
    coreBlueprint: true,
    blueprintPos: { x: 1540, y: 760 },
    usedByViews: [{ nav: "risk_radar", label: "Register Risiko" }],
    columns: [
      { name: "id", type: "uuid", key: "PK" },
      { name: "company_id", type: "uuid", key: "FK", fkTarget: { table: "companies", column: "id", onDelete: "cascade" } },
      { name: "risk_code", type: "text" },
      { name: "category", type: "text" },
      { name: "estimated_ebitda_at_risk_idr", type: "numeric" },
    ],
  },
  {
    id: "ai_agent_runs",
    varName: "aiAgentRuns",
    domain: "risk_ai_reports",
    titleId: "Eksekusi Riset Multi-Agen AI (Gemini)",
    descriptionId: "Menyimpan prompt riset, jejak multi-agen, kutipan bukti DB, laporan eksekutif, dan status review.",
    totalColumnCount: 14,
    coreBlueprint: true,
    blueprintPos: { x: 1540, y: 310 },
    usedByViews: [{ nav: "ai_workspace", label: "Riset AI Makro" }],
    columns: [
      { name: "id", type: "uuid", key: "PK" },
      { name: "organization_id", type: "uuid", key: "FK", fkTarget: { table: "organizations", column: "id", onDelete: "restrict" } },
      { name: "company_id", type: "uuid", key: "FK", fkTarget: { table: "companies", column: "id", onDelete: "restrict" } },
      { name: "intent", type: "text" },
      { name: "evidence_json", type: "jsonb" },
      { name: "approval_status", type: "text" },
    ],
  },
  {
    id: "economic_reports",
    varName: "economicReports",
    domain: "risk_ai_reports",
    titleId: "Arsip Publikasi & Laporan Eksekutif",
    descriptionId: "Menyimpan laporan PDF/brief berkala hasil gabungan indikator makro, skenario, dan Finance OS.",
    totalColumnCount: 9,
    coreBlueprint: true,
    blueprintPos: { x: 1540, y: 1230 },
    usedByViews: [{ nav: "reports", label: "Laporan & Publikasi" }],
    columns: [
      { name: "id", type: "uuid", key: "PK" },
      { name: "organization_id", type: "uuid", key: "FK", fkTarget: { table: "organizations", column: "id", onDelete: "restrict" } },
      { name: "company_id", type: "uuid", key: "FK", fkTarget: { table: "companies", column: "id", onDelete: "restrict" } },
      { name: "report_type", type: "text" },
      { name: "period", type: "text" },
    ],
  },

  // ========================================================================
  // 8. MODULE REGISTRY (DEV CENTER)
  // ========================================================================
  {
    id: "module_registry",
    varName: "moduleRegistry",
    domain: "module_registry",
    titleId: "Registri Modul Arsitektur (Fase 0–10)",
    descriptionId: "Melacak status kelengkapan DB, API, backend, frontend, dan pengujian untuk setiap modul platform.",
    totalColumnCount: 29,
    coreBlueprint: true,
    blueprintPos: { x: 60, y: 850 },
    usedByViews: [{ nav: "development_center", label: "Development Center" }],
    columns: [
      { name: "id", type: "uuid", key: "PK" },
      { name: "module_id", type: "text", key: "UQ" },
      { name: "phase_id", type: "integer" },
      { name: "module_name", type: "text" },
      { name: "completion_percentage", type: "numeric" },
    ],
  },
  {
    id: "module_submodules",
    varName: "moduleSubmodules",
    domain: "module_registry",
    titleId: "Sub-Modul & Bukti Implementasi",
    descriptionId: "Rincian sub-modul di bawah setiap modul utama beserta daftar berkas bukti kode sumber.",
    totalColumnCount: 10,
    usedByViews: [{ nav: "development_center", label: "Development Center" }],
    columns: [
      { name: "id", type: "uuid", key: "PK" },
      { name: "module_id", type: "text", key: "FK", fkTarget: { table: "module_registry", column: "module_id", onDelete: "cascade" } },
      { name: "submodule_code", type: "text" },
      { name: "status", type: "text" },
    ],
  },
  {
    id: "module_audit_logs",
    varName: "moduleAuditLogs",
    domain: "module_registry",
    titleId: "Log Rekonsiliasi & Test Audit Modul",
    descriptionId: "Mencatat setiap pemindaian otomatis, hasil eksekusi Vitest, dan transisi status modul.",
    totalColumnCount: 9,
    usedByViews: [{ nav: "development_center", label: "Development Center" }],
    columns: [
      { name: "id", type: "uuid", key: "PK" },
      { name: "module_id", type: "text" },
      { name: "event_type", type: "text" },
      { name: "evidence_summary", type: "text" },
    ],
  },
];

// Logical cross-domain relationships (code-based joins & semantic flows where PostgreSQL uses text codes or JSONB references)
const LOGICAL_RELATIONS: ErdRelationDef[] = [
  {
    id: "log-ind-source",
    fromTable: "economic_indicators",
    fromCol: "source_code",
    toTable: "economic_sources",
    toCol: "code",
    cardinality: "LOGICAL",
    onDelete: "logical",
    labelId: "Asal Provider Resmi (source_code = code)",
    isLogical: true,
  },
  {
    id: "log-ind-country",
    fromTable: "economic_indicators",
    fromCol: "country_code",
    toTable: "economic_countries",
    toCol: "country_code",
    cardinality: "LOGICAL",
    onDelete: "logical",
    labelId: "Negara Indikator (country_code)",
    isLogical: true,
  },
  {
    id: "log-calc-ind",
    fromTable: "economic_calculations",
    fromCol: "indicator_code",
    toTable: "economic_indicators",
    toCol: "code",
    cardinality: "LOGICAL",
    onDelete: "logical",
    labelId: "Input Indikator Rumus (indicator_code)",
    isLogical: true,
  },
  {
    id: "log-corr-ind",
    fromTable: "economic_correlation_results",
    fromCol: "primary_indicator_code",
    toTable: "economic_indicators",
    toCol: "code",
    cardinality: "LOGICAL",
    onDelete: "logical",
    labelId: "Korelasi Lintas Indikator (code)",
    isLogical: true,
  },
  {
    id: "log-regime-ind",
    fromTable: "economic_regime_results",
    fromCol: "indicator_code",
    toTable: "economic_indicators",
    toCol: "code",
    cardinality: "LOGICAL",
    onDelete: "logical",
    labelId: "Deteksi Rezim Seri (indicator_code)",
    isLogical: true,
  },
  {
    id: "log-alert-ind",
    fromTable: "economic_alerts",
    fromCol: "indicator_code",
    toTable: "economic_indicators",
    toCol: "code",
    cardinality: "LOGICAL",
    onDelete: "logical",
    labelId: "Pemicu Ambang Batas (indicator_code)",
    isLogical: true,
  },
  {
    id: "log-coa-ind",
    fromTable: "coa_accounts",
    fromCol: "macro_driver_code",
    toTable: "economic_indicators",
    toCol: "code",
    cardinality: "LOGICAL",
    onDelete: "logical",
    labelId: "Driver Makro Akun COA",
    isLogical: true,
  },
  {
    id: "log-fcrun-model",
    fromTable: "forecast_runs",
    fromCol: "model_code",
    toTable: "forecast_models",
    toCol: "code",
    cardinality: "LOGICAL",
    onDelete: "logical",
    labelId: "Spesifikasi Algoritma Model",
    isLogical: true,
  },
  {
    id: "log-pref-user",
    fromTable: "user_preferences",
    fromCol: "user_uid",
    toTable: "users",
    toCol: "uid",
    cardinality: "1:1",
    onDelete: "logical",
    labelId: "Preferensi Personal User UID",
    isLogical: true,
  },
  {
    id: "log-ai-obs",
    fromTable: "ai_agent_runs",
    fromCol: "evidence_json",
    toTable: "economic_observations",
    toCol: "id",
    cardinality: "LOGICAL",
    onDelete: "logical",
    labelId: "Grounding Bukti Multi-Agen AI",
    isLogical: true,
  },
  {
    id: "log-ai-impact",
    fromTable: "ai_agent_runs",
    fromCol: "evidence_json",
    toTable: "financial_impact_runs",
    toCol: "id",
    cardinality: "LOGICAL",
    onDelete: "logical",
    labelId: "Konteks Simulasi Keuangan AI",
    isLogical: true,
  },
  {
    id: "log-report-impact",
    fromTable: "economic_reports",
    fromCol: "content_json",
    toTable: "financial_impact_runs",
    toCol: "id",
    cardinality: "LOGICAL",
    onDelete: "logical",
    labelId: "Kompilasi Dampak Laporan",
    isLogical: true,
  },
  {
    id: "log-modaudit-mod",
    fromTable: "module_audit_logs",
    fromCol: "module_id",
    toTable: "module_registry",
    toCol: "module_id",
    cardinality: "LOGICAL",
    onDelete: "logical",
    labelId: "Audit Status Modul",
    isLogical: true,
  },
];

export const ERD_RELATIONS: ErdRelationDef[] = (() => {
  const rels: ErdRelationDef[] = [];
  for (const tbl of ERD_TABLES) {
    for (const col of tbl.columns) {
      if (col.fkTarget) {
        rels.push({
          id: `fk-${tbl.id}-${col.name}-${col.fkTarget.table}`,
          fromTable: tbl.id,
          fromCol: col.name,
          toTable: col.fkTarget.table,
          toCol: col.fkTarget.column,
          cardinality: "1:N",
          onDelete: col.fkTarget.onDelete ?? "restrict",
          labelId: `FK ${tbl.id}.${col.name} → ${col.fkTarget.table}.${col.fkTarget.column}`,
          isLogical: false,
        });
      }
    }
  }
  return [...rels, ...LOGICAL_RELATIONS];
})();

export interface ArchitecturePipelineNode {
  id: string;
  layer: "external" | "storage" | "engine" | "ui";
  title: string;
  subtitle: string;
  tables: string[];
  nav?: NavSectionId;
}

export interface ArchitecturePipelineEdge {
  from: string;
  to: string;
  label: string;
}

export const WEB_PIPELINE_NODES: ArchitecturePipelineNode[] = [
  // Layer 1: External Data Feeds
  {
    id: "ext_world_bank",
    layer: "external",
    title: "World Bank & IMF WEO API",
    subtitle: "PDB, Inflasi, Utang, CAD, Kredit Swasta",
    tables: ["economic_sources", "economic_indicators"],
  },
  {
    id: "ext_fx_rates",
    layer: "external",
    title: "ECB Frankfurter & US Treasury",
    subtitle: "Kurs Spot 180D & Kurva Yield UST",
    tables: ["economic_sources", "economic_observations"],
  },
  {
    id: "ext_oecd_commodities",
    layer: "external",
    title: "OECD CLI, CoinGecko & Bank Sentral RSS",
    subtitle: "Leading Indicator, Emas/BTC, Rilis FED/ECB/BOJ/BIS",
    tables: ["economic_sources", "economic_sync_logs"],
  },
  {
    id: "ext_idn_official",
    layer: "external",
    title: "Referensi BPS, BI, Kemenkeu APBN & OJK",
    subtitle: "IHK, BI Rate, SBN, APBN, Kredit & NPL",
    tables: ["economic_indicators", "economic_data_vintages"],
  },

  // Layer 2: Canonical PostgreSQL Storage
  {
    id: "db_master",
    layer: "storage",
    title: "Katalog Kanonis & Master Data",
    subtitle: "economic_indicators · economic_countries · economic_sources",
    tables: ["economic_indicators", "economic_countries", "economic_sources"],
    nav: "data_center",
  },
  {
    id: "db_timeseries",
    layer: "storage",
    title: "Seri Waktu, Vintage & Kualitas 7D",
    subtitle: "economic_observations · economic_revisions · quality_results",
    tables: ["economic_observations", "economic_revisions", "economic_data_quality_results"],
    nav: "data_center",
  },
  {
    id: "db_corporate",
    layer: "storage",
    title: "Tenant, COA & General Ledger Finance OS",
    subtitle: "organizations · companies · gl_snapshots · company_exposures",
    tables: ["organizations", "companies", "gl_snapshots", "company_economic_exposures"],
    nav: "administration",
  },

  // Layer 3: Computation & AI Engines
  {
    id: "eng_macro_os",
    layer: "engine",
    title: "Macro OS Intelligence & Transmission Engine",
    subtitle: "Taylor Rule, DSA 5Y, Shock Sim, Transmisi Moneter, APBN",
    tables: ["economic_calculations", "economic_scenarios"],
    nav: "macro_os_lab",
  },
  {
    id: "eng_phase4",
    layer: "engine",
    title: "Phase 4 Econometric & Research Suite",
    subtitle: "Korelasi, Regresi OLS/Ridge, HMM Rezim, Event Study DiD",
    tables: ["economic_correlation_results", "economic_regression_results", "economic_regime_results", "research_projects"],
    nav: "analytics_overview",
  },
  {
    id: "eng_phase5",
    layer: "engine",
    title: "Phase 5 Forecasting, Ensemble & Drift Engine",
    subtitle: "ARIMA/VAR/BVAR/GARCH/ML, Walk-Forward Backtest, Nowcast",
    tables: ["forecast_model_versions", "forecast_runs", "forecast_results", "forecast_monitoring"],
    nav: "p5_dashboard",
  },
  {
    id: "eng_finance_risk_ai",
    layer: "engine",
    title: "Finance Impact, Early Warning & Gemini Multi-Agent",
    subtitle: "Dampak P&L/EBITDA, Alert Threshold, Sintesis Bukti AI",
    tables: ["financial_impact_runs", "economic_alerts", "risk_register", "ai_agent_runs"],
    nav: "ai_workspace",
  },

  // Layer 4: Presentation & Decision Hubs
  {
    id: "ui_overview_hub",
    layer: "ui",
    title: "Ringkasan Eksekutif, Ticker & Peta Dunia",
    subtitle: "KPI Utama, Watchlist Tersemat, Salin WA/Slack, Peta Koroplet",
    tables: ["economic_indicators", "economic_calculations", "user_preferences"],
    nav: "executive_overview",
  },
  {
    id: "ui_15_hubs_lab",
    layer: "ui",
    title: "15 Hub Makro & Intelligence Lab (18 Modul)",
    subtitle: "APBN/SBN, RDG/FOMC, M2/NPL, Durasi/Beta, Arus Modal, G20",
    tables: ["economic_observations", "economic_scenarios", "economic_calculations"],
    nav: "macro_os_lab",
  },
  {
    id: "ui_forecast_risk",
    layer: "ui",
    title: "Proyeksi Suite P5, Tata Kelola & Radar Risiko",
    subtitle: "Fan Chart, Drift Alert, Kalender Rilis, Builder Aturan Risiko",
    tables: ["forecast_runs", "economic_forecasts", "economic_alerts", "risk_register"],
    nav: "risk_radar",
  },
  {
    id: "ui_ai_reports",
    layer: "ui",
    title: "Workspace Riset AI & Publikasi Laporan",
    subtitle: "Multi-Agen Gemini, Policy Brief Cetak, Ekspor Laporan",
    tables: ["ai_agent_runs", "economic_reports", "research_reports"],
    nav: "reports",
  },
];

export const WEB_PIPELINE_EDGES: ArchitecturePipelineEdge[] = [
  { from: "ext_world_bank", to: "db_master", label: "Katalog & Metadata Seri" },
  { from: "ext_world_bank", to: "db_timeseries", label: "Ingesti Historis Tahunan" },
  { from: "ext_fx_rates", to: "db_timeseries", label: "Kurs 180D & Yield Curve" },
  { from: "ext_oecd_commodities", to: "db_timeseries", label: "CLI, Emas, BTC & RSS Feed" },
  { from: "ext_idn_official", to: "db_timeseries", label: "Rilis Resmi & Vintage IDN" },
  { from: "db_master", to: "db_timeseries", label: "FK indicator_id (1:N)" },
  { from: "db_master", to: "eng_macro_os", label: "15 Hub & Hubungan Kausal" },
  { from: "db_timeseries", to: "eng_macro_os", label: "Seri Waktu Tervalidasi" },
  { from: "db_timeseries", to: "eng_phase4", label: "Matriks Korelasi & Regresi" },
  { from: "db_timeseries", to: "eng_phase5", label: "Training & Walk-Forward CV" },
  { from: "db_corporate", to: "eng_finance_risk_ai", label: "GL Snapshot & Eksposur" },
  { from: "eng_macro_os", to: "eng_finance_risk_ai", label: "Skenario Shock -> Dampak P&L" },
  { from: "eng_phase5", to: "eng_finance_risk_ai", label: "Baseline Proyeksi & Drift" },
  { from: "eng_macro_os", to: "ui_overview_hub", label: "Rezim & Real Rate Fisher" },
  { from: "eng_macro_os", to: "ui_15_hubs_lab", label: "18 Lab Simulasi & Sensitivitas" },
  { from: "eng_phase4", to: "ui_15_hubs_lab", label: "Ekonometrika & Siklus" },
  { from: "eng_phase5", to: "ui_forecast_risk", label: "Fan Chart & Governance" },
  { from: "eng_finance_risk_ai", to: "ui_forecast_risk", label: "Alert & EBITDA-at-Risk" },
  { from: "eng_finance_risk_ai", to: "ui_ai_reports", label: "Evidence-Bound AI & PDF" },
];

export interface JoinPathStep {
  relation: ErdRelationDef;
  direction: "forward" | "reverse";
  fromTable: string;
  toTable: string;
}

/** Breadth-first search shortest join path across both physical FKs and logical links */
export function findJoinPath(
  startTable: string,
  endTable: string,
  relations: ErdRelationDef[] = ERD_RELATIONS
): JoinPathStep[] | null {
  if (startTable === endTable) return [];
  const adj = new Map<string, JoinPathStep[]>();
  for (const rel of relations) {
    if (!adj.has(rel.fromTable)) adj.set(rel.fromTable, []);
    if (!adj.has(rel.toTable)) adj.set(rel.toTable, []);
    adj.get(rel.fromTable)!.push({
      relation: rel,
      direction: "forward",
      fromTable: rel.fromTable,
      toTable: rel.toTable,
    });
    adj.get(rel.toTable)!.push({
      relation: rel,
      direction: "reverse",
      fromTable: rel.toTable,
      toTable: rel.fromTable,
    });
  }

  const visited = new Set<string>([startTable]);
  const queue: Array<{ node: string; path: JoinPathStep[] }> = [{ node: startTable, path: [] }];

  while (queue.length > 0) {
    const curr = queue.shift()!;
    const neighbors = adj.get(curr.node) ?? [];
    for (const edge of neighbors) {
      if (visited.has(edge.toTable)) continue;
      const nextPath = [...curr.path, edge];
      if (edge.toTable === endTable) return nextPath;
      visited.add(edge.toTable);
      queue.push({ node: edge.toTable, path: nextPath });
    }
  }
  return null;
}

export function generateSqlJoinQuery(startTable: string, path: JoinPathStep[]): string {
  if (!path.length) {
    return `SELECT *\nFROM ${startTable}\nLIMIT 50;`;
  }
  const lines = [`SELECT t0.*`, `FROM ${startTable} t0`];
  const aliasMap = new Map<string, string>([[startTable, "t0"]]);
  path.forEach((step, idx) => {
    const nextAlias = `t${idx + 1}`;
    const prevAlias = aliasMap.get(step.fromTable) ?? `t${idx}`;
    aliasMap.set(step.toTable, nextAlias);
    const leftCol = step.direction === "forward" ? step.relation.fromCol : step.relation.toCol;
    const rightCol = step.direction === "forward" ? step.relation.toCol : step.relation.fromCol;
    const joinType = step.relation.isLogical ? "LEFT JOIN" : "INNER JOIN";
    lines.push(`${joinType} ${step.toTable} ${nextAlias} ON ${prevAlias}.${leftCol} = ${nextAlias}.${rightCol}`);
  });
  lines.push("LIMIT 50;");
  return lines.join("\n");
}

export function generateMermaidErd(tables: ErdTableDef[], relations: ErdRelationDef[]): string {
  const tableSet = new Set(tables.map((t) => t.id));
  const lines: string[] = ["erDiagram"];
  for (const rel of relations) {
    if (!tableSet.has(rel.fromTable) || !tableSet.has(rel.toTable)) continue;
    const symbol = rel.isLogical ? "}o..||" : rel.cardinality === "1:1" ? "||--||" : "}o--||";
    lines.push(`  ${rel.fromTable} ${symbol} ${rel.toTable} : "${rel.fromCol}"`);
  }
  for (const t of tables) {
    lines.push(`  ${t.id} {`);
    for (const c of t.columns) {
      const k = c.key ? ` ${c.key.replace("+FK", "")}` : "";
      lines.push(`    ${c.type} ${c.name}${k}`);
    }
    lines.push("  }");
  }
  return lines.join("\n");
}
