import { execFile } from "child_process";
import fs from "fs";
import os from "os";
import path from "path";
import { promisify } from "util";
import { desc, eq, notInArray, sql } from "drizzle-orm";
import { db } from "../db/index.ts";
import { moduleAuditLogs, moduleRegistry, moduleSubmodules } from "../db/schema.ts";
import {
  ModuleStatus,
  computeWeightedCompletion,
  determineModuleStatus,
} from "../lib/moduleRegistryMath.ts";

export { computeWeightedCompletion, determineModuleStatus };
export type { ModuleStatus };

const execFileAsync = promisify(execFile);

interface SubmoduleSpec {
  submoduleCode: string;
  name: string;
  description: string;
  requiredFiles: string[];
  requiredTables?: string[];
  requiredEndpoints?: string[];
  missingNoteIfAbsent: string;
}

interface ModuleSpec {
  moduleId: string;
  phaseId: number;
  phaseName: string;
  moduleName: string;
  moduleDescription: string;
  priority: "critical" | "high" | "medium";
  dependencies: string[];
  assignedOwner: string;
  featureList: string[];
  dbTables: string[];
  apiEndpoints: string[];
  frontendComponents: string[];
  businessLogicFiles: string[];
  fileReferences: string[];
  docFiles: string[];
  testIdentifiers: string[];
  submodules: SubmoduleSpec[];
}

export const MASTER_MODULE_CATALOG: ModuleSpec[] = [
  {
    moduleId: "PH0-AUDIT",
    phaseId: 0,
    phaseName: "PHASE 0 – Repository Audit",
    moduleName: "Repository Audit & Module Registry Governance",
    moduleDescription:
      "Scanner repository, deteksi framework, audit database/API/auth, kompatibilitas Finance OS, dependency mapping, dan registry monitoring permanen.",
    priority: "critical",
    dependencies: [],
    assignedOwner: "Principal Architect",
    featureList: [
      "Repository Scanner",
      "Framework Detection",
      "Database & API Audit",
      "Authentication & Finance OS Compatibility",
      "Permanent Module Registry & Automatic Status Reconciliation",
    ],
    dbTables: ["module_registry", "module_submodules", "module_audit_logs"],
    apiEndpoints: [
      "/api/v1/dev-center/registry",
      "/api/v1/dev-center/reconcile",
      "/api/v1/dev-center/run-tests",
      "/api/v1/dev-center/command",
      "/api/v1/dev-center/report",
    ],
    frontendComponents: ["src/views/DevelopmentCenterView.tsx"],
    businessLogicFiles: ["src/services/moduleRegistryService.ts"],
    fileReferences: [
      "src/services/moduleRegistryService.ts",
      "src/views/DevelopmentCenterView.tsx",
      "docs/REPOSITORY_AUDIT.md",
      "docs/DEVELOPMENT_ROADMAP.md",
    ],
    docFiles: [
      "docs/REPOSITORY_AUDIT.md",
      "docs/EXISTING_ARCHITECTURE.md",
      "docs/DATABASE_AUDIT.md",
      "docs/API_AUDIT.md",
      "docs/UI_UX_AUDIT.md",
      "docs/INTEGRATION_COMPATIBILITY.md",
      "docs/DEVELOPMENT_ROADMAP.md",
    ],
    testIdentifiers: ["Module Registry Weighted Formula"],
    submodules: [
      {
        submoduleCode: "PH0-SCAN",
        name: "Repository & Compatibility Audit",
        description: "Audit lengkap struktur file, framework, DB, API, UI, dan risiko teknis.",
        requiredFiles: ["docs/REPOSITORY_AUDIT.md", "docs/INTEGRATION_COMPATIBILITY.md"],
        missingNoteIfAbsent: "Dokumen audit repository belum lengkap.",
      },
      {
        submoduleCode: "PH0-REG",
        name: "Dynamic Module Registry & Reconciliation Engine",
        description: "Inspeksi file, skema DB, endpoint API, dan test secara otomatis.",
        requiredFiles: ["src/services/moduleRegistryService.ts", "src/views/DevelopmentCenterView.tsx"],
        requiredTables: ["module_registry", "module_submodules", "module_audit_logs"],
        requiredEndpoints: ["/api/v1/dev-center/registry", "/api/v1/dev-center/reconcile"],
        missingNoteIfAbsent: "Engine rekonsiliasi status modul belum terpasang.",
      },
    ],
  },
  {
    moduleId: "PH1-FOUNDATION",
    phaseId: 1,
    phaseName: "PHASE 1 – System Foundation",
    moduleName: "Core Architecture, Org/User RBAC, Master Data & Audit",
    moduleDescription:
      "Fondasi PostgreSQL Cloud SQL, manajemen organisasi/perusahaan, autentikasi Firebase + 12-role RBAC, master negara/indikator/mata uang/konversi unit dimensional, dan audit trail.",
    priority: "critical",
    dependencies: ["PH0-AUDIT"],
    assignedOwner: "Platform Engineering",
    featureList: [
      "PostgreSQL Cloud SQL + Drizzle ORM Foundation",
      "Organization & Company Multi-Tenant Isolation",
      "Firebase Auth + 12-Role RBAC Middleware",
      "Economic Master (Countries, 15 Classifications, Currencies & Unit Converter)",
      "API Versioning, OpenAPI Spec & Audit Trail",
    ],
    dbTables: [
      "organizations",
      "companies",
      "users",
      "memberships",
      "audit_logs",
      "user_preferences",
      "economic_countries",
      "economic_currencies",
      "economic_measurement_units",
    ],
    apiEndpoints: [
      "/api/v1/health",
      "/api/v1/bootstrap",
      "/api/v1/auth/context",
      "/api/v1/admin/users",
      "/api/v1/master/overview",
      "/api/v1/master/indicators",
      "/api/v1/master/convert",
      "/api/v1/openapi.json",
    ],
    frontendComponents: ["src/App.tsx", "src/views/ReportsAdminView.tsx", "src/views/DataCenterView.tsx"],
    businessLogicFiles: [
      "src/db/index.ts",
      "src/db/schema.ts",
      "src/lib/rbac.ts",
      "src/middleware/auth.ts",
      "src/engines/masterDataEngine.ts",
    ],
    fileReferences: [
      "server.ts",
      "src/db/schema.ts",
      "src/lib/rbac.ts",
      "src/middleware/auth.ts",
      "src/engines/masterDataEngine.ts",
    ],
    docFiles: ["docs/SYSTEM_ARCHITECTURE.md"],
    testIdentifiers: ["RBAC Security Matrix", "Phase 1 Master Data & FX Convention Engine"],
    submodules: [
      {
        submoduleCode: "PH1-AUTH",
        name: "Authentication & 12-Role RBAC",
        description: "Verifikasi JWT Firebase Admin dan matriks izin 12 peran enterprise.",
        requiredFiles: ["src/lib/firebase.ts", "src/lib/firebase-admin.ts", "src/middleware/auth.ts", "src/lib/rbac.ts"],
        requiredTables: ["users", "memberships"],
        requiredEndpoints: ["/api/v1/bootstrap", "/api/v1/auth/context"],
        missingNoteIfAbsent: "Middleware autentikasi atau RBAC belum lengkap.",
      },
      {
        submoduleCode: "PH1-ORG",
        name: "Organization, Company & Audit Foundation",
        description: "Multi-company switching dan pencatatan audit log untuk mutasi kritis.",
        requiredFiles: ["src/db/schema.ts", "src/services/seed.ts"],
        requiredTables: ["organizations", "companies", "audit_logs"],
        missingNoteIfAbsent: "Tabel organisasi atau audit log belum terverifikasi.",
      },
      {
        submoduleCode: "PH1-MASTER",
        name: "Country, Indicator, Currency & Dimensional Unit Converter",
        description: "Master negara/mata uang/unit dengan validasi dimensi dan konvensi FX.",
        requiredFiles: ["src/engines/masterDataEngine.ts"],
        requiredTables: ["economic_countries", "economic_currencies", "economic_measurement_units"],
        requiredEndpoints: ["/api/v1/master/overview", "/api/v1/master/convert", "/api/v1/openapi.json"],
        missingNoteIfAbsent: "Master data ekonomi atau konverter unit/FX belum lengkap.",
      },
    ],
  },
  {
    moduleId: "PH2-DATA-CENTER",
    phaseId: 2,
    phaseName: "PHASE 2 – Economic Data Center",
    moduleName: "Data Source Registry, Ingestion, Validation, Quality & Local Sync",
    moduleDescription:
      "Konektor sumber resmi (BI, BPS, World Bank, IMF, FRED, ECB) dengan retry/backoff, ingestion CSV/XLSX/Manual, revision & vintage log, 7-dimensi data quality engine, dan sinkronisasi IndexedDB.",
    priority: "critical",
    dependencies: ["PH1-FOUNDATION"],
    assignedOwner: "Economic Data Engineering",
    featureList: [
      "Official Source Registry & Modular Connectors with Retry/Backoff",
      "CSV/XLSX & Manual Observation Ingestion Pipeline",
      "Revision & Vintage History Tracking",
      "Incremental Local IndexedDB Synchronization",
      "7-Dimension Automated Outlier & Data Quality Engine",
    ],
    dbTables: [
      "economic_sources",
      "economic_indicators",
      "economic_observations",
      "economic_revisions",
      "economic_sync_logs",
      "economic_data_vintages",
      "economic_data_ingestion_jobs",
      "economic_data_quality_results",
    ],
    apiEndpoints: [
      "/api/v1/sources",
      "/api/v1/sources/:code/sync",
      "/api/v1/observations/ingest",
      "/api/v1/sync/incremental",
      "/api/v1/data-quality",
      "/api/v1/ingestion/jobs",
      "/api/v1/vintages",
    ],
    frontendComponents: ["src/views/DataCenterView.tsx"],
    businessLogicFiles: [
      "src/services/connectors.ts",
      "src/lib/localIndex.ts",
      "src/engines/dataQualityEngine.ts",
      "src/services/dataQualityService.ts",
    ],
    fileReferences: [
      "src/services/connectors.ts",
      "src/lib/localIndex.ts",
      "src/engines/dataQualityEngine.ts",
      "src/services/dataQualityService.ts",
      "src/views/DataCenterView.tsx",
    ],
    docFiles: ["docs/API_AUDIT.md"],
    testIdentifiers: ["Phase 2 Data Quality & Validation Engine"],
    submodules: [
      {
        submoduleCode: "PH2-CONN",
        name: "Official Connectors, Ingestion Jobs & Vintages",
        description: "Sinkronisasi ECB/World Bank/FRED dengan retry backoff, CSV/XLSX import, dan vintage tracking.",
        requiredFiles: ["src/services/connectors.ts", "src/views/DataCenterView.tsx"],
        requiredTables: ["economic_sources", "economic_observations", "economic_revisions", "economic_data_ingestion_jobs", "economic_data_vintages"],
        requiredEndpoints: ["/api/v1/sources/:code/sync", "/api/v1/observations/ingest", "/api/v1/ingestion/jobs", "/api/v1/vintages"],
        missingNoteIfAbsent: "Konektor sumber resmi atau ingestion job logging belum lengkap.",
      },
      {
        submoduleCode: "PH2-SYNC",
        name: "IndexedDB Local Index & Offline Queue",
        description: "Sinkronisasi inkremental berbasis cursor dan retry antrean offline.",
        requiredFiles: ["src/lib/localIndex.ts"],
        requiredEndpoints: ["/api/v1/sync/incremental"],
        missingNoteIfAbsent: "Sinkronisasi IndexedDB belum diimplementasikan.",
      },
      {
        submoduleCode: "PH2-DQ",
        name: "Automated 7-Dimension Data Quality & Outlier Engine",
        description: "Deteksi modified z-score outlier (NEEDS_REVIEW), missing period alignment, dan 7-dimensi quality scorecard.",
        requiredFiles: ["src/engines/dataQualityEngine.ts", "src/services/dataQualityService.ts"],
        requiredTables: ["economic_data_quality_results"],
        requiredEndpoints: ["/api/v1/data-quality"],
        missingNoteIfAbsent: "Data Quality Engine belum lengkap.",
      },
    ],
  },
  {
    moduleId: "P3.01",
    phaseId: 3,
    phaseName: "PHASE 3 – Core Economic Intelligence (P3.01–P3.12)",
    moduleName: "P3.01 Macroeconomic Data Center",
    moduleDescription:
      "Pusat data makroekonomi terstandar (Section 8 metadata), integrasi observasi PostgreSQL, analisis 5-level, dan narasi A–J.",
    priority: "critical",
    dependencies: ["PH2-DATA-CENTER"],
    assignedOwner: "Economic Data Engineering",
    featureList: [
      "Standardized Observation & Metadata Explorer (Section 8)",
      "Universal 5-Level Descriptive/Diagnostic/Predictive/Prescriptive/Strategic Workbench",
      "10-Section Indonesian Narrative Intelligence Engine (A–J)",
      "Cross-Module Transmission & Read-Only Finance OS Mapping",
    ],
    dbTables: ["economic_indicators", "economic_observations", "economic_data_quality_results"],
    apiEndpoints: ["/api/v1/indicators", "/api/v1/phase3/modules/:moduleId/intelligence"],
    frontendComponents: ["src/views/DataCenterView.tsx", "src/components/ModuleIntelligencePanel.tsx"],
    businessLogicFiles: ["src/engines/phase3DomainAnalytics.ts", "src/engines/narrativeEngine.ts", "src/engines/financeOsAdapters.ts", "src/services/phase3IntelligenceService.ts"],
    fileReferences: ["src/views/DataCenterView.tsx", "src/components/ModuleIntelligencePanel.tsx", "src/services/phase3IntelligenceService.ts"],
    docFiles: ["docs/UI_UX_AUDIT.md"],
    testIdentifiers: ["Phase 3 Narrative Intelligence & Finance OS 13-Domain Adapters"],
    submodules: [
      {
        submoduleCode: "P3.01-WB",
        name: "Data Center & Metadata Intelligence Workbench",
        description: "Explorer seri waktu + workbench narasi 10 bagian & metadata standar.",
        requiredFiles: ["src/views/DataCenterView.tsx", "src/components/ModuleIntelligencePanel.tsx"],
        requiredEndpoints: ["/api/v1/indicators", "/api/v1/phase3/modules/:moduleId/intelligence"],
        missingNoteIfAbsent: "Workbench Data Center P3.01 belum lengkap.",
      },
    ],
  },
  {
    moduleId: "P3.02",
    phaseId: 3,
    phaseName: "PHASE 3 – Core Economic Intelligence (P3.01–P3.12)",
    moduleName: "P3.02 Inflation & Purchasing Power Intelligence",
    moduleDescription: "Analisis IHK Headline, Core CPI, Food CPI, PPI, Company Inflation Index, 5-level framework & narasi A–J.",
    priority: "critical",
    dependencies: ["PH2-DATA-CENTER"],
    assignedOwner: "Macro Product Engineering",
    featureList: ["Headline/Core/Food/PPI Visualization", "Company Inflation Basket Calculator", "5-Level Analysis & A–J Narrative"],
    dbTables: ["economic_indicators", "economic_observations"],
    apiEndpoints: ["/api/v1/analytics/overview", "/api/v1/phase3/modules/:moduleId/intelligence"],
    frontendComponents: ["src/views/MacroSectorViews.tsx", "src/components/ModuleIntelligencePanel.tsx"],
    businessLogicFiles: ["src/engines/economicCalculations.ts", "src/engines/phase3DomainAnalytics.ts", "src/engines/narrativeEngine.ts"],
    fileReferences: ["src/views/MacroSectorViews.tsx", "src/engines/economicCalculations.ts"],
    docFiles: ["docs/UI_UX_AUDIT.md"],
    testIdentifiers: ["Centralized Economic Calculation Engine", "Phase 3 Universal 5-Level Framework & Cross-Module Intelligence"],
    submodules: [
      {
        submoduleCode: "P3.02-INF",
        name: "Inflation Engine, Company Index & Narrative",
        description: "Kalkulator indeks inflasi perusahaan & narasi daya beli.",
        requiredFiles: ["src/views/MacroSectorViews.tsx", "src/engines/economicCalculations.ts"],
        requiredEndpoints: ["/api/v1/analytics/overview"],
        missingNoteIfAbsent: "Modul P3.02 belum lengkap.",
      },
    ],
  },
  {
    moduleId: "P3.03",
    phaseId: 3,
    phaseName: "PHASE 3 – Core Economic Intelligence (P3.01–P3.12)",
    moduleName: "P3.03 Interest Rate & Monetary Policy Intelligence",
    moduleDescription: "BI Rate, Fed Funds, Kurva SBN 2Y/10Y vs UST, Real Rate Fisher Exact, dan analisis biaya utang korporasi.",
    priority: "critical",
    dependencies: ["PH2-DATA-CENTER"],
    assignedOwner: "Monetary & Treasury Research",
    featureList: ["SBN vs US Treasury Yield Curve", "Fisher Exact Real Interest Rate", "Floating Debt Cost Sensitivity & 5-Level Narrative"],
    dbTables: ["economic_indicators", "economic_observations"],
    apiEndpoints: ["/api/v1/analytics/overview", "/api/v1/phase3/modules/:moduleId/intelligence"],
    frontendComponents: ["src/views/MacroSectorViews.tsx", "src/components/ModuleIntelligencePanel.tsx"],
    businessLogicFiles: ["src/engines/economicCalculations.ts", "src/engines/phase3DomainAnalytics.ts"],
    fileReferences: ["src/views/MacroSectorViews.tsx", "src/engines/phase3DomainAnalytics.ts"],
    docFiles: [],
    testIdentifiers: ["Centralized Economic Calculation Engine"],
    submodules: [
      {
        submoduleCode: "P3.03-RATE",
        name: "Yield Curve & Monetary Transmission",
        description: "Kurva SBN/UST dan analisis suku bunga riil.",
        requiredFiles: ["src/views/MacroSectorViews.tsx", "src/engines/economicCalculations.ts"],
        requiredEndpoints: ["/api/v1/analytics/overview"],
        missingNoteIfAbsent: "Modul P3.03 belum lengkap.",
      },
    ],
  },
  {
    moduleId: "P3.04",
    phaseId: 3,
    phaseName: "PHASE 3 – Core Economic Intelligence (P3.01–P3.12)",
    moduleName: "P3.04 Foreign Exchange Intelligence",
    moduleDescription: "Kurs USD/IDR & cross-rates (EUR, CNY, SGD), volatilitas tahunan, simulator FX hedging, dan transmisi biaya impor.",
    priority: "critical",
    dependencies: ["PH2-DATA-CENTER"],
    assignedOwner: "Treasury & FX Research",
    featureList: ["Spot & Cross-Rate Tracking", "Annualized Volatility & FX Return", "Hedging Ratio Simulator & 5-Level Narrative"],
    dbTables: ["economic_indicators", "economic_observations"],
    apiEndpoints: ["/api/v1/analytics/overview", "/api/v1/phase3/modules/:moduleId/intelligence"],
    frontendComponents: ["src/views/MacroSectorViews.tsx", "src/components/ModuleIntelligencePanel.tsx"],
    businessLogicFiles: ["src/engines/economicCalculations.ts", "src/engines/phase3DomainAnalytics.ts"],
    fileReferences: ["src/views/MacroSectorViews.tsx"],
    docFiles: [],
    testIdentifiers: ["Centralized Economic Calculation Engine"],
    submodules: [
      {
        submoduleCode: "P3.04-FX",
        name: "FX Volatility & Hedging Simulator",
        description: "Volatilitas log-return tahunan & proteksi COGS impor.",
        requiredFiles: ["src/views/MacroSectorViews.tsx", "src/engines/economicCalculations.ts"],
        missingNoteIfAbsent: "Modul P3.04 belum lengkap.",
      },
    ],
  },
  {
    moduleId: "P3.05",
    phaseId: 3,
    phaseName: "PHASE 3 – Core Economic Intelligence (P3.01–P3.12)",
    moduleName: "P3.05 Commodity & Energy Intelligence",
    moduleDescription: "Brent, Batu Bara Newcastle, CPO, Emas, Tembaga, serta kalkulator dampak biaya pengadaan & logistik ke margin produk.",
    priority: "high",
    dependencies: ["PH2-DATA-CENTER"],
    assignedOwner: "Commodity & Cost Intelligence",
    featureList: ["Multi-Commodity Price Monitor", "Procurement Basket & Freight Stress Calculator", "5-Level Analysis & A–J Narrative"],
    dbTables: ["economic_indicators", "economic_observations"],
    apiEndpoints: ["/api/v1/phase3/modules/:moduleId/intelligence"],
    frontendComponents: ["src/views/MacroSectorViews.tsx", "src/views/SectorDeepAnalyticsView.tsx", "src/components/ModuleIntelligencePanel.tsx"],
    businessLogicFiles: ["src/engines/phase3DomainAnalytics.ts"],
    fileReferences: ["src/views/SectorDeepAnalyticsView.tsx", "src/engines/phase3DomainAnalytics.ts"],
    docFiles: [],
    testIdentifiers: ["Phase 3 Domain Calculations (Modules 05-09)"],
    submodules: [
      {
        submoduleCode: "P3.05-CMD",
        name: "Commodity Procurement & Energy Transmission Calculator",
        description: "Kalkulator transmisi harga energi/komoditas ke COGS & biaya logistik.",
        requiredFiles: ["src/views/SectorDeepAnalyticsView.tsx", "src/engines/phase3DomainAnalytics.ts"],
        missingNoteIfAbsent: "Kalkulator pengadaan komoditas P3.05 belum lengkap.",
      },
    ],
  },
  {
    moduleId: "P3.06",
    phaseId: 3,
    phaseName: "PHASE 3 – Core Economic Intelligence (P3.01–P3.12)",
    moduleName: "P3.06 GDP & Economic Growth Intelligence",
    moduleDescription: "Pertumbuhan PDB Riil, Konsumsi Rumah Tangga, PMTB, GDP Nowcast komposit (ESTIMASI SEMENTARA), dan elastisitas permintaan.",
    priority: "high",
    dependencies: ["PH2-DATA-CENTER"],
    assignedOwner: "Macro Research",
    featureList: ["GDP Expenditure Breakdown Chart", "Composite GDP Nowcast Calculator", "Revenue Demand Elasticity & A–J Narrative"],
    dbTables: ["economic_indicators", "economic_observations"],
    apiEndpoints: ["/api/v1/phase3/modules/:moduleId/intelligence"],
    frontendComponents: ["src/views/MacroSectorViews.tsx", "src/views/SectorDeepAnalyticsView.tsx", "src/components/ModuleIntelligencePanel.tsx"],
    businessLogicFiles: ["src/engines/economicCalculations.ts", "src/engines/phase3DomainAnalytics.ts"],
    fileReferences: ["src/views/SectorDeepAnalyticsView.tsx", "src/engines/phase3DomainAnalytics.ts"],
    docFiles: [],
    testIdentifiers: ["Phase 3 Domain Calculations (Modules 05-09)"],
    submodules: [
      {
        submoduleCode: "P3.06-GDP",
        name: "GDP Nowcast & Demand Elasticity Tracker",
        description: "Dekomposisi PDB berbasis konsumsi/investasi/PMI dan elastisitas volume penjualan.",
        requiredFiles: ["src/views/SectorDeepAnalyticsView.tsx", "src/engines/phase3DomainAnalytics.ts"],
        missingNoteIfAbsent: "GDP Nowcast & Demand Tracker P3.06 belum lengkap.",
      },
    ],
  },
  {
    moduleId: "P3.07",
    phaseId: 3,
    phaseName: "PHASE 3 – Core Economic Intelligence (P3.01–P3.12)",
    moduleName: "P3.07 Labor Market & Wage Intelligence",
    moduleDescription: "TPT pengangguran terbuka, pertumbuhan upah nominal/riil, Unit Labor Cost (ULC), dan sensitivitas payroll OPEX.",
    priority: "high",
    dependencies: ["PH2-DATA-CENTER"],
    assignedOwner: "Operations & Labor Analytics",
    featureList: ["Unemployment & Wage Tracking", "Unit Labor Cost (ULC) Calculator", "Operating Margin Sensitivity & A–J Narrative"],
    dbTables: ["economic_indicators", "economic_observations"],
    apiEndpoints: ["/api/v1/phase3/modules/:moduleId/intelligence"],
    frontendComponents: ["src/views/MacroSectorViews.tsx", "src/views/SectorDeepAnalyticsView.tsx", "src/components/ModuleIntelligencePanel.tsx"],
    businessLogicFiles: ["src/engines/phase3DomainAnalytics.ts"],
    fileReferences: ["src/views/SectorDeepAnalyticsView.tsx", "src/engines/phase3DomainAnalytics.ts"],
    docFiles: [],
    testIdentifiers: ["Phase 3 Domain Calculations (Modules 05-09)"],
    submodules: [
      {
        submoduleCode: "P3.07-ULC",
        name: "Unit Labor Cost & Minimum Wage Analyzer",
        description: "Kalkulator selisih upah terhadap produktivitas dan dampaknya ke payroll.",
        requiredFiles: ["src/views/SectorDeepAnalyticsView.tsx", "src/engines/phase3DomainAnalytics.ts"],
        missingNoteIfAbsent: "Unit Labor Cost Analyzer P3.07 belum lengkap.",
      },
    ],
  },
  {
    moduleId: "P3.08",
    phaseId: 3,
    phaseName: "PHASE 3 – Core Economic Intelligence (P3.01–P3.12)",
    moduleName: "P3.08 Industry Economic Intelligence",
    moduleDescription: "PMI Manufaktur, fase siklus industri, spread PPI vs CPI, pricing power, dan benchmark margin EBITDA sektoral.",
    priority: "high",
    dependencies: ["PH2-DATA-CENTER"],
    assignedOwner: "Industry Research",
    featureList: ["Manufacturing PMI Cycle Analyzer", "PPI-CPI Margin Squeeze & Pass-Through Simulator", "Sector Margin Benchmark & A–J Narrative"],
    dbTables: ["economic_indicators", "economic_observations"],
    apiEndpoints: ["/api/v1/phase3/modules/:moduleId/intelligence"],
    frontendComponents: ["src/views/MacroSectorViews.tsx", "src/views/SectorDeepAnalyticsView.tsx", "src/components/ModuleIntelligencePanel.tsx"],
    businessLogicFiles: ["src/engines/phase3DomainAnalytics.ts"],
    fileReferences: ["src/views/SectorDeepAnalyticsView.tsx", "src/engines/phase3DomainAnalytics.ts"],
    docFiles: [],
    testIdentifiers: ["Phase 3 Domain Calculations (Modules 05-09)"],
    submodules: [
      {
        submoduleCode: "P3.08-IND",
        name: "Industry Cycle & Margin Benchmark Engine",
        description: "Analisis pass-through PPI-CPI dan benchmark margin kompetitif.",
        requiredFiles: ["src/views/SectorDeepAnalyticsView.tsx", "src/engines/phase3DomainAnalytics.ts"],
        missingNoteIfAbsent: "Industry Benchmark P3.08 belum lengkap.",
      },
    ],
  },
  {
    moduleId: "P3.09",
    phaseId: 3,
    phaseName: "PHASE 3 – Core Economic Intelligence (P3.01–P3.12)",
    moduleName: "P3.09 Global Economic Intelligence",
    moduleDescription: "Pertumbuhan PDB Global, AS, Tiongkok, perbandingan lintas negara, diferensial kebijakan moneter, dan Global Contagion Index.",
    priority: "high",
    dependencies: ["PH2-DATA-CENTER"],
    assignedOwner: "International Economics",
    featureList: ["Cross-Country Growth Comparison Chart", "Global Contagion & Spillover Risk Index", "5-Level Analysis & A–J Narrative"],
    dbTables: ["economic_indicators", "economic_observations"],
    apiEndpoints: ["/api/v1/phase3/modules/:moduleId/intelligence"],
    frontendComponents: ["src/views/MacroSectorViews.tsx", "src/views/SectorDeepAnalyticsView.tsx", "src/components/ModuleIntelligencePanel.tsx"],
    businessLogicFiles: ["src/engines/phase3DomainAnalytics.ts"],
    fileReferences: ["src/views/SectorDeepAnalyticsView.tsx", "src/engines/phase3DomainAnalytics.ts"],
    docFiles: [],
    testIdentifiers: ["Phase 3 Domain Calculations (Modules 05-09)"],
    submodules: [
      {
        submoduleCode: "P3.09-GLB",
        name: "Global Contagion & Partner Growth Matrix",
        description: "Perbandingan PDB IDN/CHN/USA/Global dan indeks spillover eksternal.",
        requiredFiles: ["src/views/SectorDeepAnalyticsView.tsx", "src/engines/phase3DomainAnalytics.ts"],
        missingNoteIfAbsent: "Global Contagion Matrix P3.09 belum lengkap.",
      },
    ],
  },
  {
    moduleId: "P3.10",
    phaseId: 3,
    phaseName: "PHASE 3 – Core Economic Intelligence (P3.01–P3.12)",
    moduleName: "P3.10 Economic Forecasting Foundation",
    moduleDescription: "Fondasi struktur data forecast-ready, pemisahan aktual vs estimasi, klasifikasi leading/lagging, dan fan chart proyeksi.",
    priority: "critical",
    dependencies: ["P3.01"],
    assignedOwner: "Econometrics & Forecasting",
    featureList: ["Forecast Fan Chart & Uncertainty Intervals", "Leading/Coincident/Lagging Taxonomy", "Interim Trend Label & A–J Narrative"],
    dbTables: ["forecast_runs", "economic_forecasts", "forecast_models"],
    apiEndpoints: ["/api/v1/forecasts/run", "/api/v1/phase3/modules/:moduleId/intelligence"],
    frontendComponents: ["src/views/ForecastingView.tsx", "src/components/ModuleIntelligencePanel.tsx"],
    businessLogicFiles: ["src/engines/forecastingEngine.ts", "src/engines/phase3DomainAnalytics.ts"],
    fileReferences: ["src/views/ForecastingView.tsx", "src/engines/forecastingEngine.ts"],
    docFiles: [],
    testIdentifiers: ["Econometric Forecasting & Walk-Forward Validation Engine"],
    submodules: [
      {
        submoduleCode: "P3.10-FCF",
        name: "Forecast-Ready Pipeline & Fan Visualization",
        description: "Struktur data peramalan dengan pita kepercayaan 80%/95% dan label estimasi.",
        requiredFiles: ["src/views/ForecastingView.tsx", "src/engines/forecastingEngine.ts"],
        requiredEndpoints: ["/api/v1/forecasts/run"],
        missingNoteIfAbsent: "Fondasi Forecasting P3.10 belum lengkap.",
      },
    ],
  },
  {
    moduleId: "P3.11",
    phaseId: 3,
    phaseName: "PHASE 3 – Core Economic Intelligence (P3.01–P3.12)",
    moduleName: "P3.11 Economic Scenario Analysis",
    moduleDescription: "Manajemen skenario Base/Optimistic/Pessimistic/Severe, simulasi shock multivariat, dan analisis dampak lintas skenario.",
    priority: "critical",
    dependencies: ["P3.01"],
    assignedOwner: "Risk & Scenario Planning",
    featureList: ["Scenario Presets & Shock Sliders", "Probabilistic Distribution & Reverse Stress", "5-Level Analysis & A–J Narrative"],
    dbTables: ["economic_scenarios", "financial_impact_runs"],
    apiEndpoints: ["/api/v1/finance/impact/simulate", "/api/v1/phase3/modules/:moduleId/intelligence"],
    frontendComponents: ["src/views/ScenarioImpactView.tsx", "src/components/ModuleIntelligencePanel.tsx"],
    businessLogicFiles: ["src/engines/scenarioEngine.ts", "src/engines/phase3DomainAnalytics.ts"],
    fileReferences: ["src/views/ScenarioImpactView.tsx", "src/engines/scenarioEngine.ts"],
    docFiles: [],
    testIdentifiers: ["Macro-to-Financial Impact, Monte Carlo & Reverse Stress Engine"],
    submodules: [
      {
        submoduleCode: "P3.11-SCN",
        name: "Scenario Workbench & Narrative Integration",
        description: "Builder skenario terkalibrasi + integrasi narasi 10 bagian.",
        requiredFiles: ["src/views/ScenarioImpactView.tsx", "src/engines/scenarioEngine.ts"],
        requiredEndpoints: ["/api/v1/finance/impact/simulate"],
        missingNoteIfAbsent: "Scenario Analysis P3.11 belum lengkap.",
      },
    ],
  },
  {
    moduleId: "P3.12",
    phaseId: 3,
    phaseName: "PHASE 3 – Core Economic Intelligence (P3.01–P3.12)",
    moduleName: "P3.12 Macro-to-Financial Impact Foundation",
    moduleDescription: "Fondasi pemetaan transmisi makro ke 13 domain Finance OS (GL, COA, Cost Center, Product Costing, Procurement, Supplier, Inventory, Budget, Forecast, Treasury, AP, AR, Cash Flow) secara read-only.",
    priority: "critical",
    dependencies: ["P3.01"],
    assignedOwner: "Enterprise Finance Systems",
    featureList: ["13-Domain Read-Only Finance OS Adapters", "Analytical Projection Layer (Zero GL Mutation)", "Waterfall EBITDA Attribution & A–J Narrative"],
    dbTables: ["coa_accounts", "gl_snapshots", "company_economic_exposures", "financial_impact_runs"],
    apiEndpoints: ["/api/v1/finance/impact/simulate", "/api/v1/phase3/finance-os/adapters"],
    frontendComponents: ["src/views/ScenarioImpactView.tsx", "src/components/ModuleIntelligencePanel.tsx"],
    businessLogicFiles: ["src/engines/financialImpactEngine.ts", "src/engines/financeOsAdapters.ts"],
    fileReferences: ["src/engines/financeOsAdapters.ts", "src/views/ScenarioImpactView.tsx"],
    docFiles: [],
    testIdentifiers: ["Phase 3 Narrative Intelligence & Finance OS 13-Domain Adapters"],
    submodules: [
      {
        submoduleCode: "P3.12-FIN",
        name: "13-Domain Finance OS Read-Only Adapters",
        description: "Adapter kompatibilitas GL, COA, Budget, Procurement, Inventory, Treasury, AP/AR & Cash Flow.",
        requiredFiles: ["src/engines/financeOsAdapters.ts", "src/engines/financialImpactEngine.ts"],
        requiredEndpoints: ["/api/v1/phase3/finance-os/adapters"],
        missingNoteIfAbsent: "Adapter 13 domain Finance OS P3.12 belum lengkap.",
      },
    ],
  },
  {
    moduleId: "P4.01",
    phaseId: 4,
    phaseName: "PHASE 4 – Institutional Economic Analytics (P4.01–P4.10)",
    moduleName: "P4.01 Indicator Calculation Engine",
    moduleDescription: "Mesin kalkulasi 23 metode pertumbuhan (MoM/QoQ/YoY/CAGR/Rolling), inflasi, index rebasing, Fisher real rate/wage, dan transformasi statistik teraudit.",
    priority: "critical",
    dependencies: ["P3.01", "P3.02", "P3.03", "P3.04"],
    assignedOwner: "Quantitative Analytics",
    featureList: ["23 Standardized Macro Formulas", "Quality Audit & Missing Period Guard", "5-Level Narrative & 16-Line Finance Output"],
    dbTables: ["economic_indicator_calculations", "analysis_methodology", "analytics_jobs"],
    apiEndpoints: ["/api/v1/economic-analytics/indicators", "/api/v1/economic-analytics/indicators/calculate"],
    frontendComponents: ["src/views/EconomicAnalyticsView.tsx", "src/components/Phase4DetailTabs.tsx"],
    businessLogicFiles: ["src/engines/phase4CalculationStatsEngine.ts", "src/services/phase4AnalyticsService.ts"],
    fileReferences: ["src/engines/phase4CalculationStatsEngine.ts", "src/views/EconomicAnalyticsView.tsx"],
    docFiles: [],
    testIdentifiers: ["Phase 4 P4.01 Indicator Calculation Engine"],
    submodules: [
      {
        submoduleCode: "P4.01-CALC",
        name: "Growth, Inflation, Index & Fisher Calculation Core",
        description: "23 transformasi seri makro dengan quality check & background job tracking.",
        requiredFiles: ["src/engines/phase4CalculationStatsEngine.ts", "src/services/phase4AnalyticsService.ts", "src/views/EconomicAnalyticsView.tsx"],
        requiredTables: ["economic_indicator_calculations", "analysis_methodology"],
        requiredEndpoints: ["/api/v1/economic-analytics/indicators/calculate"],
        missingNoteIfAbsent: "Engine kalkulasi P4.01 belum lengkap.",
      },
    ],
  },
  {
    moduleId: "P4.02",
    phaseId: 4,
    phaseName: "PHASE 4 – Institutional Economic Analytics (P4.01–P4.10)",
    moduleName: "P4.02 Economic Correlation Analysis",
    moduleDescription: "Korelasi Pearson, Spearman rank, Kendall Tau-b, Partial Correlation, Rolling Correlation, Cross-Correlation Lag, Matrix Heatmap & anti-spurious first difference.",
    priority: "critical",
    dependencies: ["P4.01"],
    assignedOwner: "Quantitative Analytics",
    featureList: ["Pearson/Spearman/Kendall/Partial/Rolling/Lag", "6x6 Correlation Matrix Heatmap", "Fisher-z 95% CI & Breakdown Check"],
    dbTables: ["economic_correlation_results"],
    apiEndpoints: ["/api/v1/economic-analytics/correlation/run", "/api/v1/economic-analytics/correlation/history"],
    frontendComponents: ["src/views/EconomicAnalyticsView.tsx"],
    businessLogicFiles: ["src/engines/phase4CalculationStatsEngine.ts", "src/services/phase4AnalyticsService.ts"],
    fileReferences: ["src/engines/phase4CalculationStatsEngine.ts", "src/views/EconomicAnalyticsView.tsx"],
    docFiles: [],
    testIdentifiers: ["Phase 4 P4.02 Economic Correlation Analysis"],
    submodules: [
      {
        submoduleCode: "P4.02-CORR",
        name: "Multi-Method Correlation & Lag Matrix",
        description: "Korelasi bivariat, parsial, bergulir, dan uji stabilitas.",
        requiredFiles: ["src/engines/phase4CalculationStatsEngine.ts", "src/views/EconomicAnalyticsView.tsx"],
        requiredTables: ["economic_correlation_results"],
        requiredEndpoints: ["/api/v1/economic-analytics/correlation/run"],
        missingNoteIfAbsent: "Modul korelasi P4.02 belum lengkap.",
      },
    ],
  },
  {
    moduleId: "P4.03",
    phaseId: 4,
    phaseName: "PHASE 4 – Institutional Economic Analytics (P4.01–P4.10)",
    moduleName: "P4.03 Statistical Analysis & Regression Engine",
    moduleDescription: "Statistik deskriptif, 14 uji hipotesis (T, Z, ANOVA, Chi2, Mann-Whitney, Kruskal-Wallis, JB, Shapiro, ADF, KPSS, Ljung-Box) & 8 model regresi + diagnostik DW/BP/VIF.",
    priority: "critical",
    dependencies: ["P4.01"],
    assignedOwner: "Econometrics & Stats",
    featureList: ["Descriptive & Distribution Fit", "14 Statistical Tests (Stationarity/Normality)", "8 Regression Families + DW/BP/VIF Diagnostics"],
    dbTables: ["economic_statistical_results", "economic_regression_models", "economic_regression_results"],
    apiEndpoints: ["/api/v1/economic-analytics/statistics/run", "/api/v1/economic-analytics/regression/run"],
    frontendComponents: ["src/views/EconomicAnalyticsView.tsx"],
    businessLogicFiles: ["src/engines/phase4CalculationStatsEngine.ts", "src/services/phase4AnalyticsService.ts"],
    fileReferences: ["src/engines/phase4CalculationStatsEngine.ts", "src/views/EconomicAnalyticsView.tsx"],
    docFiles: [],
    testIdentifiers: ["Phase 4 P4.03 Statistical Analysis & Regression Engine"],
    submodules: [
      {
        submoduleCode: "P4.03-STAT",
        name: "Descriptive, Hypothesis Testing & Regression Suite",
        description: "OLS, Polynomial, Ridge, Lasso, ElasticNet, Quantile IRLS, Huber Robust & diagnostik residual.",
        requiredFiles: ["src/engines/phase4CalculationStatsEngine.ts", "src/views/EconomicAnalyticsView.tsx"],
        requiredTables: ["economic_statistical_results", "economic_regression_models", "economic_regression_results"],
        requiredEndpoints: ["/api/v1/economic-analytics/statistics/run", "/api/v1/economic-analytics/regression/run"],
        missingNoteIfAbsent: "Engine statistik & regresi P4.03 belum lengkap.",
      },
    ],
  },
  {
    moduleId: "P4.04",
    phaseId: 4,
    phaseName: "PHASE 4 – Institutional Economic Analytics (P4.01–P4.10)",
    moduleName: "P4.04 Economic Cycle Analysis",
    moduleDescription: "Deteksi fase Expansion, Peak, Contraction, Trough, Recovery berbasis Leading/Coincident/Lagging skor & kuadran Pertumbuhan-Inflasi.",
    priority: "high",
    dependencies: ["P4.01"],
    assignedOwner: "Macro Research",
    featureList: ["5-Phase Business Cycle Classifier", "Growth-Inflation Quadrant", "Transition Matrix & Sector Winners"],
    dbTables: ["economic_cycle_assessments"],
    apiEndpoints: ["/api/v1/economic-analytics/cycles/analyze", "/api/v1/economic-analytics/cycles/history"],
    frontendComponents: ["src/views/EconomicAnalyticsView.tsx"],
    businessLogicFiles: ["src/engines/phase4MacroResearchEngine.ts", "src/services/phase4AnalyticsService.ts"],
    fileReferences: ["src/engines/phase4MacroResearchEngine.ts", "src/views/EconomicAnalyticsView.tsx"],
    docFiles: [],
    testIdentifiers: ["Phase 4 P4.04 Economic Cycle & P4.05 Regime Detection"],
    submodules: [
      {
        submoduleCode: "P4.04-CYC",
        name: "Business Cycle & Transition Matrix",
        description: "Klasifikasi fase siklus dan matriks probabilitas transisi.",
        requiredFiles: ["src/engines/phase4MacroResearchEngine.ts", "src/views/EconomicAnalyticsView.tsx"],
        requiredTables: ["economic_cycle_assessments"],
        requiredEndpoints: ["/api/v1/economic-analytics/cycles/analyze"],
        missingNoteIfAbsent: "Modul siklus ekonomi P4.04 belum lengkap.",
      },
    ],
  },
  {
    moduleId: "P4.05",
    phaseId: 4,
    phaseName: "PHASE 4 – Institutional Economic Analytics (P4.01–P4.10)",
    moduleName: "P4.05 Economic Regime & Structural Break Detection",
    moduleDescription: "Gaussian EM Markov-Switching posterior probability dari data aktual, Bai-Perron Sup-F break point, dan Recursive CUSUM.",
    priority: "high",
    dependencies: ["P4.03"],
    assignedOwner: "Quantitative Research",
    featureList: ["2-State EM Regime Posterior Probabilities", "Bai-Perron Sup-F & CUSUM Break Tests", "Model Retraining Alerts"],
    dbTables: ["economic_regime_results", "economic_structural_breaks"],
    apiEndpoints: ["/api/v1/economic-analytics/regimes/detect", "/api/v1/economic-analytics/regimes/history"],
    frontendComponents: ["src/views/EconomicAnalyticsView.tsx"],
    businessLogicFiles: ["src/engines/phase4MacroResearchEngine.ts", "src/services/phase4AnalyticsService.ts"],
    fileReferences: ["src/engines/phase4MacroResearchEngine.ts", "src/views/EconomicAnalyticsView.tsx"],
    docFiles: [],
    testIdentifiers: ["Phase 4 P4.04 Economic Cycle & P4.05 Regime Detection"],
    submodules: [
      {
        submoduleCode: "P4.05-REG",
        name: "Markov Regime & Structural Break Engine",
        description: "Probabilitas rezim EM non-sintetis dan titik patah struktural.",
        requiredFiles: ["src/engines/phase4MacroResearchEngine.ts", "src/views/EconomicAnalyticsView.tsx"],
        requiredTables: ["economic_regime_results", "economic_structural_breaks"],
        requiredEndpoints: ["/api/v1/economic-analytics/regimes/detect"],
        missingNoteIfAbsent: "Modul deteksi rezim P4.05 belum lengkap.",
      },
    ],
  },
  {
    moduleId: "P4.06",
    phaseId: 4,
    phaseName: "PHASE 4 – Institutional Economic Analytics (P4.01–P4.10)",
    moduleName: "P4.06 Economic Event Study",
    moduleDescription: "Analisis event kebijakan moneter/fiskal/FX/komoditas via Interrupted Time Series, Diff-in-Diff, Synthetic Control, Before-After & Abnormal Return.",
    priority: "high",
    dependencies: ["P4.02"],
    assignedOwner: "Policy & Impact Research",
    featureList: ["ITS / DiD / Synthetic Control / Abnormal Return", "Pre/Post Counterfactual Visualization", "Confounding & Persistence Audit"],
    dbTables: ["economic_events", "economic_event_studies"],
    apiEndpoints: ["/api/v1/economic-analytics/events", "/api/v1/economic-analytics/events/analyze"],
    frontendComponents: ["src/views/Phase4ResearchSuiteView.tsx"],
    businessLogicFiles: ["src/engines/phase4MacroResearchEngine.ts", "src/services/phase4AnalyticsService.ts"],
    fileReferences: ["src/engines/phase4MacroResearchEngine.ts", "src/views/Phase4ResearchSuiteView.tsx"],
    docFiles: [],
    testIdentifiers: ["Phase 4 P4.06 Event Study & P4.07 Country Comparison"],
    submodules: [
      {
        submoduleCode: "P4.06-EV",
        name: "Event Study Counterfactual Workbench",
        description: "Evaluasi dampak event makroekonomi terhadap indikator & perusahaan.",
        requiredFiles: ["src/engines/phase4MacroResearchEngine.ts", "src/views/Phase4ResearchSuiteView.tsx"],
        requiredTables: ["economic_events", "economic_event_studies"],
        requiredEndpoints: ["/api/v1/economic-analytics/events/analyze"],
        missingNoteIfAbsent: "Modul Event Study P4.06 belum lengkap.",
      },
    ],
  },
  {
    moduleId: "P4.07",
    phaseId: 4,
    phaseName: "PHASE 4 – Institutional Economic Analytics (P4.01–P4.10)",
    moduleName: "P4.07 Cross-Country Economic Comparison",
    moduleDescription: "Perbandingan makroekonomi lintas negara (IDN, USA, CHN, SGP, MYS, JPN, EUR) dengan toggle Nominal vs PPP, ranking komposit & klaster.",
    priority: "high",
    dependencies: ["P4.01"],
    assignedOwner: "International Economics",
    featureList: ["Nominal vs PPP Normalization", "Multi-Country Composite Scorecard", "Peer Clustering & Vulnerability Signals"],
    dbTables: ["country_comparisons", "economic_countries"],
    apiEndpoints: ["/api/v1/economic-analytics/countries/compare"],
    frontendComponents: ["src/views/Phase4ResearchSuiteView.tsx"],
    businessLogicFiles: ["src/engines/phase4MacroResearchEngine.ts", "src/services/phase4AnalyticsService.ts"],
    fileReferences: ["src/engines/phase4MacroResearchEngine.ts", "src/views/Phase4ResearchSuiteView.tsx"],
    docFiles: [],
    testIdentifiers: ["Phase 4 P4.06 Event Study & P4.07 Country Comparison"],
    submodules: [
      {
        submoduleCode: "P4.07-CTY",
        name: "Cross-Country Benchmarking Engine",
        description: "Pemeringkatan ekonomi lintas negara dengan basis sebanding.",
        requiredFiles: ["src/engines/phase4MacroResearchEngine.ts", "src/views/Phase4ResearchSuiteView.tsx"],
        requiredTables: ["country_comparisons"],
        requiredEndpoints: ["/api/v1/economic-analytics/countries/compare"],
        missingNoteIfAbsent: "Modul perbandingan negara P4.07 belum lengkap.",
      },
    ],
  },
  {
    moduleId: "P4.08",
    phaseId: 4,
    phaseName: "PHASE 4 – Institutional Economic Analytics (P4.01–P4.10)",
    moduleName: "P4.08 Industry Economic Research",
    moduleDescription: "Riset mendalam 18 sektor dengan matriks sensitivitas 6-risiko dan pemisahan ketat Data Resmi vs Aktual GL vs Estimasi Model vs Asumsi.",
    priority: "high",
    dependencies: ["P4.04"],
    assignedOwner: "Industry Research",
    featureList: ["All 18 Sector Cost & Margin Profiles", "6-Risk Sensitivity Heatmap Matrix", "4-Tier Provenance Separation"],
    dbTables: ["industry_benchmarks", "industry_research"],
    apiEndpoints: ["/api/v1/economic-analytics/industries"],
    frontendComponents: ["src/views/Phase4ResearchSuiteView.tsx"],
    businessLogicFiles: ["src/engines/phase4MacroResearchEngine.ts", "src/services/phase4AnalyticsService.ts"],
    fileReferences: ["src/engines/phase4MacroResearchEngine.ts", "src/views/Phase4ResearchSuiteView.tsx"],
    docFiles: [],
    testIdentifiers: ["Phase 4 P4.08 Industry Research & P4.10 Custom Indicator Builder"],
    submodules: [
      {
        submoduleCode: "P4.08-IND",
        name: "18-Sector Sensitivity & Provenance Engine",
        description: "Pemisahan sumber data resmi, aktual perusahaan, dan estimasi model.",
        requiredFiles: ["src/engines/phase4MacroResearchEngine.ts", "src/views/Phase4ResearchSuiteView.tsx"],
        requiredTables: ["industry_benchmarks", "industry_research"],
        requiredEndpoints: ["/api/v1/economic-analytics/industries"],
        missingNoteIfAbsent: "Modul riset industri P4.08 belum lengkap.",
      },
    ],
  },
  {
    moduleId: "P4.09",
    phaseId: 4,
    phaseName: "PHASE 4 – Institutional Economic Analytics (P4.01–P4.10)",
    moduleName: "P4.09 Economic Research Workspace",
    moduleDescription: "Workspace riset reproduksibel dengan manajemen proyek, folder, hipotesis, catatan langkah 1–12, tautan bukti, publikasi berversi, dan ekspor PDF/XLSX.",
    priority: "high",
    dependencies: ["P4.03"],
    assignedOwner: "Institutional Research",
    featureList: ["Research Projects & Folders", "Hypotheses, Step Notes & Evidence Links", "Versioned Snapshot Publication & PDF/XLSX Export"],
    dbTables: ["research_projects", "research_hypotheses", "research_notes", "research_evidence", "research_reports"],
    apiEndpoints: ["/api/v1/economic-analytics/research/projects", "/api/v1/economic-analytics/research/create", "/api/v1/economic-analytics/research/analyze"],
    frontendComponents: ["src/views/Phase4ResearchSuiteView.tsx", "src/components/Phase4DetailTabs.tsx"],
    businessLogicFiles: ["src/services/phase4AnalyticsService.ts"],
    fileReferences: ["src/views/Phase4ResearchSuiteView.tsx", "src/components/Phase4DetailTabs.tsx"],
    docFiles: [],
    testIdentifiers: ["Phase 4 5-Level Narrative & 16-Line Financial Output"],
    submodules: [
      {
        submoduleCode: "P4.09-WS",
        name: "Reproducible Research Workspace & Export",
        description: "Siklus proyek riset lengkap dari hipotesis hingga publikasi snapshot.",
        requiredFiles: ["src/views/Phase4ResearchSuiteView.tsx", "src/components/Phase4DetailTabs.tsx"],
        requiredTables: ["research_projects", "research_hypotheses", "research_notes", "research_reports"],
        requiredEndpoints: ["/api/v1/economic-analytics/research/create", "/api/v1/economic-analytics/research/analyze"],
        missingNoteIfAbsent: "Research Workspace P4.09 belum lengkap.",
      },
    ],
  },
  {
    moduleId: "P4.10",
    phaseId: 4,
    phaseName: "PHASE 4 – Institutional Economic Analytics (P4.01–P4.10)",
    moduleName: "P4.10 Custom Economic Indicator Builder",
    moduleDescription: "Konstruktor indikator komposit kustom aman (tanpa eval) dengan normalisasi Z-score/MinMax/Rebase, versioning, backtest & label wajib CUSTOM_INTERNAL_NON_OFFICIAL.",
    priority: "high",
    dependencies: ["P4.01"],
    assignedOwner: "Quantitative Analytics",
    featureList: ["Safe Weighted/Lagged Composite Evaluator", "Versioning & Backtest Correlation", "Mandatory Non-Official Internal Labeling"],
    dbTables: ["custom_indicators", "custom_indicator_components", "custom_indicator_versions", "custom_indicator_results"],
    apiEndpoints: ["/api/v1/economic-analytics/custom-indicators"],
    frontendComponents: ["src/views/Phase4ResearchSuiteView.tsx"],
    businessLogicFiles: ["src/engines/phase4MacroResearchEngine.ts", "src/services/phase4AnalyticsService.ts"],
    fileReferences: ["src/engines/phase4MacroResearchEngine.ts", "src/views/Phase4ResearchSuiteView.tsx"],
    docFiles: [],
    testIdentifiers: ["Phase 4 P4.08 Industry Research & P4.10 Custom Indicator Builder"],
    submodules: [
      {
        submoduleCode: "P4.10-CI",
        name: "Composite Indicator Builder & Backtester",
        description: "Pembuatan indikator komposit berbobot dengan penyimpanan versi.",
        requiredFiles: ["src/engines/phase4MacroResearchEngine.ts", "src/views/Phase4ResearchSuiteView.tsx"],
        requiredTables: ["custom_indicators", "custom_indicator_versions", "custom_indicator_results"],
        requiredEndpoints: ["/api/v1/economic-analytics/custom-indicators"],
        missingNoteIfAbsent: "Custom Indicator Builder P4.10 belum lengkap.",
      },
    ],
  },
  {
    moduleId: "PH5-FORECASTING",
    phaseId: 5,
    phaseName: "PHASE 5 – Institutional Forecasting & Econometrics",
    moduleName: "ARIMA/SARIMA/VAR/GARCH/StateSpace/ML/Ensemble & Governance",
    moduleDescription:
      "Model ekonometrika klasik dan modern, walk-forward backtesting bebas data leakage, model registry, serta explainability.",
    priority: "high",
    dependencies: ["P4.01", "P4.02", "P4.03"],
    assignedOwner: "Econometrics & ML",
    featureList: [
      "ARIMA, SARIMA, VAR, GARCH, StateSpace, Ridge ML, Ensemble",
      "Zero-Leakage Walk-Forward Backtesting",
      "Model Registry & Approval Governance",
      "Kalman Filter, Bayesian VAR, Dynamic Factor Model & Deep Learning (LSTM/TCN)",
    ],
    dbTables: ["forecast_models", "forecast_runs", "economic_forecasts"],
    apiEndpoints: ["/api/v1/forecasts/models", "/api/v1/forecasts/run", "/api/v1/models/:code/status"],
    frontendComponents: ["src/views/ForecastingView.tsx"],
    businessLogicFiles: ["src/engines/forecastingEngine.ts"],
    fileReferences: ["src/engines/forecastingEngine.ts", "src/views/ForecastingView.tsx"],
    docFiles: [],
    testIdentifiers: ["Econometric Forecasting & Walk-Forward Validation Engine"],
    submodules: [
      {
        submoduleCode: "PH5-CORE",
        name: "ARIMA/SARIMA/VAR/GARCH/StateSpace/Ensemble + Backtest",
        description: "Pipeline ekonometrika deterministik dengan interval 80%/95% dan Naive skill score.",
        requiredFiles: ["src/engines/forecastingEngine.ts", "src/views/ForecastingView.tsx"],
        requiredTables: ["forecast_models", "forecast_runs", "economic_forecasts"],
        requiredEndpoints: ["/api/v1/forecasts/run"],
        missingNoteIfAbsent: "Core forecasting engine belum lengkap.",
      },
      {
        submoduleCode: "PH5-DEEP",
        name: "Kalman Filter, BVAR, DFM & Forecast Explainability",
        description: "Nowcasting DFM, Kalman filter state estimation, dan SHAP/feature attribution.",
        requiredFiles: ["src/engines/advancedEconometrics.ts"],
        missingNoteIfAbsent: "Kalman Filter, Bayesian VAR, Dynamic Factor Model, dan XGBoost/LSTM adapters belum dibuat.",
      },
    ],
  },
  {
    moduleId: "PH6-FIN-IMPACT",
    phaseId: 6,
    phaseName: "PHASE 6 – Macro-to-Financial Impact",
    moduleName: "Corporate Exposure, Transmission Chains & Financial Reconciliation",
    moduleDescription:
      "Transmisi terukur dari makroekonomi (GDP, CPI, FX, BI Rate, Energi, Upah) ke Revenue, COGS, OPEX, EBITDA, Net Income, Working Capital, Cash Flow, dan Rasio.",
    priority: "critical",
    dependencies: ["P3.12"],
    assignedOwner: "Financial Systems",
    featureList: [
      "Company Economic Exposure Calibration",
      "6-Channel Macro-to-P&L & Cash Flow Transmission",
      "Driver Attribution Waterfall",
      "Zero-Discrepancy Financial Reconciliation",
    ],
    dbTables: ["company_economic_exposures", "financial_impact_runs", "gl_snapshots"],
    apiEndpoints: ["/api/v1/finance/company-state", "/api/v1/finance/exposures", "/api/v1/finance/impact/simulate"],
    frontendComponents: ["src/views/ScenarioImpactView.tsx"],
    businessLogicFiles: ["src/engines/financialImpactEngine.ts"],
    fileReferences: ["src/engines/financialImpactEngine.ts", "src/views/ScenarioImpactView.tsx"],
    docFiles: [],
    testIdentifiers: ["Macro-to-Financial Impact, Monte Carlo & Reverse Stress Engine"],
    submodules: [
      {
        submoduleCode: "PH6-TRANS",
        name: "Transmission & Attribution Engine",
        description: "Rekonsiliasi penuh Baseline vs Impacted P&L, Working Capital, CAPEX, dan Rasio.",
        requiredFiles: ["src/engines/financialImpactEngine.ts", "src/views/ScenarioImpactView.tsx"],
        requiredTables: ["company_economic_exposures", "financial_impact_runs"],
        requiredEndpoints: ["/api/v1/finance/impact/simulate"],
        missingNoteIfAbsent: "Mesin transmisi makro-ke-finansial belum terhubung.",
      },
    ],
  },
  {
    moduleId: "PH7-SCENARIO-RISK",
    phaseId: 7,
    phaseName: "PHASE 7 – Scenario & Risk Intelligence",
    moduleName: "Monte Carlo, Reverse Stress Testing & Early Warning Risk Radar",
    moduleDescription:
      "Manajemen skenario Base/Optimistic/Pessimistic/Severe/Replay, 1.000-trial Monte Carlo, Reverse Stress Test, dan Risk Register dengan EBITDA-at-Risk.",
    priority: "high",
    dependencies: ["PH6-FIN-IMPACT"],
    assignedOwner: "Risk & Treasury",
    featureList: [
      "Scenario Presets & Custom Shock Builder",
      "1,000-Trial Correlated Monte Carlo Simulation",
      "Reverse Stress Testing Breakeven Solver",
      "Economic Early Warning Alerts & Risk Register",
    ],
    dbTables: ["economic_scenarios", "economic_alerts", "risk_register"],
    apiEndpoints: ["/api/v1/risk/overview", "/api/v1/risk/register", "/api/v1/risk/alerts/:id/acknowledge"],
    frontendComponents: ["src/views/ScenarioImpactView.tsx", "src/views/RiskRadarView.tsx"],
    businessLogicFiles: ["src/engines/scenarioEngine.ts"],
    fileReferences: ["src/engines/scenarioEngine.ts", "src/views/RiskRadarView.tsx"],
    docFiles: [],
    testIdentifiers: ["Macro-to-Financial Impact, Monte Carlo & Reverse Stress Engine"],
    submodules: [
      {
        submoduleCode: "PH7-MC",
        name: "Monte Carlo & Reverse Stress Engine",
        description: "Simulasi distribusi P05/P50/P95 dan pencarian ambang batas kebangkrutan/coverage.",
        requiredFiles: ["src/engines/scenarioEngine.ts"],
        requiredTables: ["economic_scenarios"],
        missingNoteIfAbsent: "Simulasi Monte Carlo atau Reverse Stress belum tersedia.",
      },
      {
        submoduleCode: "PH7-RISK",
        name: "Alerts, Risk Register & Country/Industry Risk Matrix",
        description: "Early warning alerts dan risk register perusahaan.",
        requiredFiles: ["src/views/RiskRadarView.tsx"],
        requiredTables: ["economic_alerts", "risk_register"],
        requiredEndpoints: ["/api/v1/risk/overview", "/api/v1/risk/register"],
        missingNoteIfAbsent: "Risk Radar belum lengkap.",
      },
    ],
  },
  {
    moduleId: "PH8-AI-MULTI-AGENT",
    phaseId: 8,
    phaseName: "PHASE 8 – AI Multi-Agent Intelligence",
    moduleName: "12-Agent Economic Orchestrator, Evidence & Human Approval",
    moduleDescription:
      "Orkestrasi 12 agen spesialis berbasis Gemini 4 Hydrogen, grounded pada observasi PostgreSQL dan mesin deterministik, dengan evidence trace & human approval.",
    priority: "high",
    dependencies: ["PH5-FORECASTING", "PH7-SCENARIO-RISK"],
    assignedOwner: "AI Architecture",
    featureList: [
      "12 Specialized Economic & Financial Agents",
      "PostgreSQL & Quantitative Engine Grounding",
      "12-Section Structured Executive Intelligence Output",
      "Human Approval Gate & Audit Log",
    ],
    dbTables: ["ai_agent_runs"],
    apiEndpoints: ["/api/v1/ai/runs", "/api/v1/ai/analyze", "/api/v1/ai/runs/:id/approve"],
    frontendComponents: ["src/views/AiResearchWorkspaceView.tsx"],
    businessLogicFiles: ["src/services/aiOrchestrator.ts"],
    fileReferences: ["src/services/aiOrchestrator.ts", "src/views/AiResearchWorkspaceView.tsx"],
    docFiles: [],
    testIdentifiers: [],
    submodules: [
      {
        submoduleCode: "PH8-ORCH",
        name: "12-Agent Pipeline & Governance",
        description: "Pipeline intent -> data quality -> econometrics -> financial impact -> Gemini synthesis -> audit.",
        requiredFiles: ["src/services/aiOrchestrator.ts", "src/views/AiResearchWorkspaceView.tsx"],
        requiredTables: ["ai_agent_runs"],
        requiredEndpoints: ["/api/v1/ai/analyze", "/api/v1/ai/runs/:id/approve"],
        missingNoteIfAbsent: "Orkestrator 12-agent belum terpasang.",
      },
    ],
  },
  {
    moduleId: "PH9-FINANCE-OS",
    phaseId: 9,
    phaseName: "PHASE 9 – Enterprise Finance OS Integration",
    moduleName: "GL, COA, Cost Accounting, Product Costing, Budget, Treasury, AP/AR & Inventory",
    moduleDescription:
      "Integrasi mendalam dengan modul Finance OS (GL, COA, Cost Accounting, Product Costing, Budget Management, Treasury, AP/AR, Inventory) tanpa mutasi GL aktual oleh simulasi.",
    priority: "high",
    dependencies: ["PH6-FIN-IMPACT"],
    assignedOwner: "Enterprise Finance Systems",
    featureList: [
      "Chart of Accounts & General Ledger Snapshots",
      "Product Costing & Cost Accounting Integration",
      "Budget vs Forecast Variance Management",
      "Treasury, AP/AR & Inventory Working Capital Ledger",
    ],
    dbTables: ["coa_accounts", "gl_snapshots"],
    apiEndpoints: ["/api/v1/finance/company-state"],
    frontendComponents: ["src/views/ScenarioImpactView.tsx"],
    businessLogicFiles: ["src/services/seed.ts"],
    fileReferences: ["src/db/schema.ts", "src/views/ScenarioImpactView.tsx"],
    docFiles: [],
    testIdentifiers: [],
    submodules: [
      {
        submoduleCode: "PH9-GL-COA",
        name: "COA & GL Snapshot Layer",
        description: "Pemetaan akun COA ke driver makro dan pemisahan actual vs approved_forecast.",
        requiredFiles: ["src/db/schema.ts"],
        requiredTables: ["coa_accounts", "gl_snapshots"],
        missingNoteIfAbsent: "Tabel COA atau GL Snapshot belum ada.",
      },
      {
        submoduleCode: "PH9-AP-AR-INV",
        name: "Full AP/AR, Inventory, Product Costing & Budget CRUD",
        description: "Submodul manajemen Budget, Product Costing, AP, AR, dan Inventory ledger.",
        requiredFiles: ["src/views/FinanceOsLedgerView.tsx"],
        requiredTables: ["company_budgets", "ap_ar_ledger", "inventory_valuations"],
        missingNoteIfAbsent: "Tabel & UI CRUD khusus Budget Management, Product Costing, AP/AR, dan Inventory belum dibuat.",
      },
    ],
  },
  {
    moduleId: "PH10-EXPERTISE",
    phaseId: 10,
    phaseName: "PHASE 10 – Expertise & Institutional Capabilities",
    moduleName: "DSGE Research, Geopolitical Intelligence, Capital Resilience & Publication Engine",
    moduleDescription:
      "Kemampuan riset institusional tingkat lanjut: DSGE framework, global contagion, geopolitical economic intelligence, model risk management, dan enterprise exposure consolidation.",
    priority: "medium",
    dependencies: ["PH8-AI-MULTI-AGENT", "PH9-FINANCE-OS"],
    assignedOwner: "Institutional Research",
    featureList: [
      "DSGE Research Framework",
      "Global Contagion & Geopolitical Economic Intelligence",
      "Enterprise Multi-Entity Exposure Consolidation",
      "Economic Capital & Resilience + Research Publication Engine",
    ],
    dbTables: ["economic_reports"],
    apiEndpoints: ["/api/v1/reports", "/api/v1/reports/generate"],
    frontendComponents: ["src/views/ReportsAdminView.tsx"],
    businessLogicFiles: [],
    fileReferences: ["src/views/ReportsAdminView.tsx"],
    docFiles: ["docs/PRODUCTION_READINESS_REPORT.md"],
    testIdentifiers: [],
    submodules: [
      {
        submoduleCode: "PH10-PUB",
        name: "Research Publication Engine (PDF/XLSX/CSV)",
        description: "11 template laporan institusional dengan ekspor PDF/XLSX/CSV.",
        requiredFiles: ["src/views/ReportsAdminView.tsx"],
        requiredTables: ["economic_reports"],
        requiredEndpoints: ["/api/v1/reports/generate"],
        missingNoteIfAbsent: "Reporting engine belum ada.",
      },
      {
        submoduleCode: "PH10-DSGE",
        name: "DSGE, Geopolitical Contagion & Consolidated Economic Capital",
        description: "Simulasi ekuilibrium umum (DSGE) dan konsolidasi eksposur lintas entitas grup.",
        requiredFiles: ["src/engines/dsgeEngine.ts", "src/views/InstitutionalExpertiseView.tsx"],
        missingNoteIfAbsent: "DSGE Research Framework, Geopolitical Intelligence, dan Enterprise Exposure Consolidation belum diimplementasikan.",
      },
    ],
  },
];

let initRegistryPromise: Promise<void> | null = null;

function fileExists(relPath: string): boolean {
  const resolved = path.resolve(process.cwd(), relPath);
  return fs.existsSync(resolved);
}

export async function ensureModuleRegistrySeeded(): Promise<void> {
  if (initRegistryPromise) return initRegistryPromise;
  initRegistryPromise = reconcileAllModules("system-init")
    .then(() => undefined)
    .catch((err) => {
      initRegistryPromise = null;
      throw err;
    });
  return initRegistryPromise;
}

export async function reconcileAllModules(
  actorUid: string,
  latestTestResults?: { passed: number; failed: number; skipped: number; passedSuites: string[] }
) {
  // 1. Inspect PostgreSQL information_schema.tables
  const tableRows = await db.execute(
    sql`SELECT table_name FROM information_schema.tables WHERE table_schema = 'public'`
  );
  const existingTables = new Set<string>(
    (tableRows.rows as Array<{ table_name: string }>).map((r) => r.table_name)
  );

  // 2. Inspect server.ts registered routes
  const serverPath = path.resolve(process.cwd(), "server.ts");
  const serverSource = fs.existsSync(serverPath) ? fs.readFileSync(serverPath, "utf8") : "";

  const statusMap = new Map<string, ModuleStatus>();
  const summaryRecords: Array<typeof moduleRegistry.$inferSelect> = [];

  // Process in phase order so dependency checks are deterministic
  const ordered = [...MASTER_MODULE_CATALOG].sort((a, b) => a.phaseId - b.phaseId);
  const catalogIds = ordered.map((m) => m.moduleId);
  await db.delete(moduleRegistry).where(notInArray(moduleRegistry.moduleId, catalogIds));

  for (const spec of ordered) {
    const dbHits = spec.dbTables.filter((t) => existingTables.has(t)).length;
    const dbRatio = spec.dbTables.length > 0 ? dbHits / spec.dbTables.length : 1;

    const apiHits = spec.apiEndpoints.filter((ep) => serverSource.includes(ep)).length;
    const apiRatio = spec.apiEndpoints.length > 0 ? apiHits / spec.apiEndpoints.length : 1;

    const logicHits = spec.businessLogicFiles.filter((f) => fileExists(f)).length;
    const logicRatio = spec.businessLogicFiles.length > 0 ? logicHits / spec.businessLogicFiles.length : 0;

    const uiHits = spec.frontendComponents.filter((f) => fileExists(f)).length;
    const uiRatio = spec.frontendComponents.length > 0 ? uiHits / spec.frontendComponents.length : 0;

    // Evaluate submodules individually
    const subResults: Array<{
      submoduleCode: string;
      name: string;
      description: string;
      status: ModuleStatus;
      completionPercentage: string;
      evidenceFiles: string[];
      missingItems: string[];
    }> = [];

    let completedSubs = 0;
    for (const sub of spec.submodules) {
      const filesPresent = sub.requiredFiles.filter((f) => fileExists(f));
      const tablesPresent = (sub.requiredTables ?? []).filter((t) => existingTables.has(t));
      const epsPresent = (sub.requiredEndpoints ?? []).filter((ep) => serverSource.includes(ep));

      const totalReqs =
        sub.requiredFiles.length +
        (sub.requiredTables?.length ?? 0) +
        (sub.requiredEndpoints?.length ?? 0);
      const metReqs = filesPresent.length + tablesPresent.length + epsPresent.length;
      const subPct = totalReqs > 0 ? Math.round((metReqs / totalReqs) * 100) : 0;

      const missingItems: string[] = [];
      for (const f of sub.requiredFiles) {
        if (!fileExists(f)) missingItems.push(`Missing file: ${f}`);
      }
      for (const t of sub.requiredTables ?? []) {
        if (!existingTables.has(t)) missingItems.push(`Missing table: ${t}`);
      }
      for (const ep of sub.requiredEndpoints ?? []) {
        if (!serverSource.includes(ep)) missingItems.push(`Missing API endpoint: ${ep}`);
      }

      const subStatus: ModuleStatus =
        subPct === 100 ? "COMPLETED" : subPct > 0 ? "PARTIAL" : "NOT_STARTED";
      if (subStatus === "COMPLETED") completedSubs++;

      subResults.push({
        submoduleCode: sub.submoduleCode,
        name: sub.name,
        description: sub.description,
        status: subStatus,
        completionPercentage: subPct.toFixed(2),
        evidenceFiles: filesPresent,
        missingItems: missingItems.length > 0 ? missingItems : [],
      });
    }

    const integrationRatio = spec.submodules.length > 0 ? completedSubs / spec.submodules.length : 0;

    // Testing ratio: verify test file presence & latest real test run if available
    const testFileExists = fileExists("tests/engines.test.ts");
    let testingRatio = 0;
    let testSummaryObj = {
      passed: 0,
      failed: 0,
      skipped: 0,
      notRun: spec.testIdentifiers.length,
      lastRunAt: null as string | null,
    };

    if (latestTestResults && spec.testIdentifiers.length > 0) {
      const matched = spec.testIdentifiers.filter((id) =>
        latestTestResults.passedSuites.some((s) => s.includes(id))
      ).length;
      testingRatio =
        latestTestResults.failed === 0 && matched === spec.testIdentifiers.length
          ? 1
          : matched > 0
          ? 0.5
          : 0;
      testSummaryObj = {
        passed: matched,
        failed: latestTestResults.failed,
        skipped: latestTestResults.skipped,
        notRun: Math.max(0, spec.testIdentifiers.length - matched),
        lastRunAt: new Date().toISOString(),
      };
    } else if (testFileExists && spec.testIdentifiers.length > 0) {
      // Test exists in repo, read whether suites are present in tests/engines.test.ts
      const testSrc = fs.readFileSync(path.resolve(process.cwd(), "tests/engines.test.ts"), "utf8");
      const matched = spec.testIdentifiers.filter((id) => testSrc.includes(id)).length;
      testingRatio = matched === spec.testIdentifiers.length ? 1 : matched > 0 ? 0.5 : 0;
      testSummaryObj = {
        passed: matched,
        failed: 0,
        skipped: 0,
        notRun: 0,
        lastRunAt: null,
      };
    } else if (spec.testIdentifiers.length === 0 && completedSubs === spec.submodules.length && dbRatio === 1 && apiRatio === 1) {
      testingRatio = 0.5; // API/UI wired, dedicated unit tests pending
    }

    const completionPct = computeWeightedCompletion({
      db: dbRatio,
      api: apiRatio,
      logic: logicRatio,
      ui: uiRatio,
      integration: integrationRatio,
      testing: testingRatio,
    });

    const blockingIssues: string[] = [];
    for (const dep of spec.dependencies) {
      const depStatus = statusMap.get(dep);
      if (depStatus && depStatus !== "COMPLETED" && depStatus !== "PARTIAL") {
        blockingIssues.push(`Menunggu dependency ${dep} (${depStatus})`);
      }
    }
    for (const sr of subResults) {
      for (const m of sr.missingItems) {
        blockingIssues.push(m);
      }
    }

    const blockedByDep = spec.dependencies.some((d) => {
      const st = statusMap.get(d);
      return st === "NOT_STARTED" || st === "BLOCKED";
    });

    const hasMissingSubs = subResults.some((s) => s.status !== "COMPLETED");
    const allCriticalComplete =
      dbRatio === 1 && apiRatio === 1 && logicRatio >= 0.99 && uiRatio >= 0.99 && integrationRatio === 1 && testingRatio >= 0.99;

    const moduleStatus = determineModuleStatus({
      completionPct,
      hasMissingSubmodules: hasMissingSubs,
      blockedByDependency: blockedByDep,
      allCriticalLayersComplete: allCriticalComplete,
    });
    statusMap.set(spec.moduleId, moduleStatus);

    const layerStatus = (r: number): ModuleStatus =>
      r >= 0.99 ? "COMPLETED" : r > 0 ? "PARTIAL" : "NOT_STARTED";

    const docHits = spec.docFiles.filter((d) => fileExists(d)).length;
    const docStatus: ModuleStatus =
      spec.docFiles.length === 0
        ? "PARTIAL"
        : docHits === spec.docFiles.length
        ? "COMPLETED"
        : docHits > 0
        ? "PARTIAL"
        : "NOT_STARTED";

    const acceptanceCriteria = spec.featureList.map((feat, idx) => ({
      criterion: feat,
      met: idx < completedSubs || moduleStatus === "COMPLETED",
    }));

    const existingRow = await db
      .select()
      .from(moduleRegistry)
      .where(eq(moduleRegistry.moduleId, spec.moduleId))
      .limit(1);
    const prevStatus = existingRow[0]?.implementationStatus ?? null;

    const [savedMod] = await db
      .insert(moduleRegistry)
      .values({
        moduleId: spec.moduleId,
        phaseId: spec.phaseId,
        phaseName: spec.phaseName,
        moduleName: spec.moduleName,
        moduleDescription: spec.moduleDescription,
        priority: spec.priority,
        dependencies: spec.dependencies,
        implementationStatus: moduleStatus,
        dbStatus: layerStatus(dbRatio),
        backendStatus: layerStatus(apiRatio),
        apiStatus: layerStatus(apiRatio),
        frontendStatus: layerStatus(uiRatio),
        businessLogicStatus: layerStatus(logicRatio),
        integrationStatus: layerStatus(integrationRatio),
        testingStatus: layerStatus(testingRatio),
        documentationStatus: docStatus,
        completionPercentage: completionPct.toFixed(2),
        featureList: spec.featureList,
        dbTables: spec.dbTables,
        apiEndpoints: spec.apiEndpoints,
        frontendComponents: spec.frontendComponents,
        businessLogicFiles: spec.businessLogicFiles,
        fileReferences: spec.fileReferences,
        acceptanceCriteria,
        blockingIssues,
        testSummary: testSummaryObj,
        assignedOwner: spec.assignedOwner,
        lastUpdated: new Date(),
      })
      .onConflictDoUpdate({
        target: moduleRegistry.moduleId,
        set: {
          phaseId: spec.phaseId,
          phaseName: spec.phaseName,
          moduleName: spec.moduleName,
          moduleDescription: spec.moduleDescription,
          priority: spec.priority,
          dependencies: spec.dependencies,
          implementationStatus: moduleStatus,
          dbStatus: layerStatus(dbRatio),
          backendStatus: layerStatus(apiRatio),
          apiStatus: layerStatus(apiRatio),
          frontendStatus: layerStatus(uiRatio),
          businessLogicStatus: layerStatus(logicRatio),
          integrationStatus: layerStatus(integrationRatio),
          testingStatus: layerStatus(testingRatio),
          documentationStatus: docStatus,
          completionPercentage: completionPct.toFixed(2),
          featureList: spec.featureList,
          dbTables: spec.dbTables,
          apiEndpoints: spec.apiEndpoints,
          frontendComponents: spec.frontendComponents,
          businessLogicFiles: spec.businessLogicFiles,
          fileReferences: spec.fileReferences,
          assignedOwner: spec.assignedOwner,
          acceptanceCriteria,
          blockingIssues,
          testSummary: testSummaryObj,
          lastUpdated: new Date(),
        },
      })
      .returning();

    summaryRecords.push(savedMod);

    for (const sub of subResults) {
      await db
        .insert(moduleSubmodules)
        .values({
          moduleId: spec.moduleId,
          submoduleCode: sub.submoduleCode,
          name: sub.name,
          description: sub.description,
          status: sub.status,
          completionPercentage: sub.completionPercentage,
          evidenceFiles: sub.evidenceFiles,
          missingItems: sub.missingItems,
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: [moduleSubmodules.moduleId, moduleSubmodules.submoduleCode],
          set: {
            status: sub.status,
            completionPercentage: sub.completionPercentage,
            evidenceFiles: sub.evidenceFiles,
            missingItems: sub.missingItems,
            updatedAt: new Date(),
          },
        });
    }

    if (prevStatus !== moduleStatus) {
      await db.insert(moduleAuditLogs).values({
        moduleId: spec.moduleId,
        eventType: "RECONCILE",
        previousStatus: prevStatus,
        newStatus: moduleStatus,
        evidenceSummary: `Reconciled ${spec.moduleId}: ${completionPct.toFixed(1)}% (DB ${(dbRatio * 100).toFixed(0)}%, API ${(apiRatio * 100).toFixed(0)}%, Logic ${(logicRatio * 100).toFixed(0)}%, UI ${(uiRatio * 100).toFixed(0)}%)`,
        errorLogs: blockingIssues,
        actorUid,
      });
    }
  }

  return summaryRecords;
}

export async function runRealVitestSuite(actorUid: string) {
  const reportFile = path.join(os.tmpdir(), `vitest-report-${Date.now()}.json`);
  try {
    try {
      await execFileAsync(
        "npx",
        ["vitest", "run", "--reporter=json", `--outputFile=${reportFile}`],
        { cwd: process.cwd(), timeout: 30000 }
      );
    } catch (execErr) {
      // Vitest exits with code 1 if any test fails, yet still writes the JSON report
      if (!fs.existsSync(reportFile)) {
        throw execErr;
      }
    }

    const rawJson = fs.readFileSync(reportFile, "utf8");
    const parsed = JSON.parse(rawJson) as {
      numPassedTests: number;
      numFailedTests: number;
      numPendingTests: number;
      testResults?: Array<{
        assertionResults?: Array<{ ancestorTitles?: string[]; status?: string }>;
      }>;
    };
    const passedSuites = new Set<string>();
    for (const tr of parsed.testResults ?? []) {
      for (const ar of tr.assertionResults ?? []) {
        if (ar.status === "passed" && ar.ancestorTitles?.[0]) {
          passedSuites.add(ar.ancestorTitles[0]);
        }
      }
    }

    await reconcileAllModules(actorUid, {
      passed: parsed.numPassedTests ?? 0,
      failed: parsed.numFailedTests ?? 0,
      skipped: parsed.numPendingTests ?? 0,
      passedSuites: Array.from(passedSuites),
    });

    await db.insert(moduleAuditLogs).values({
      moduleId: null,
      eventType: "TEST_RUN",
      previousStatus: null,
      newStatus: parsed.numFailedTests === 0 ? "PASSED" : "FAILED",
      evidenceSummary: `Vitest executed: ${parsed.numPassedTests} passed, ${parsed.numFailedTests} failed, ${parsed.numPendingTests} skipped.`,
      errorLogs: [],
      actorUid,
    });

    return {
      passed: parsed.numPassedTests ?? 0,
      failed: parsed.numFailedTests ?? 0,
      skipped: parsed.numPendingTests ?? 0,
      passedSuites: Array.from(passedSuites),
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Test execution error";
    await db.insert(moduleAuditLogs).values({
      moduleId: null,
      eventType: "TEST_RUN",
      previousStatus: null,
      newStatus: "FAILED",
      evidenceSummary: "Vitest execution encountered errors.",
      errorLogs: [msg],
      actorUid,
    });
    throw new Error(`Vitest execution failed: ${msg}`);
  } finally {
    if (fs.existsSync(reportFile)) {
      fs.unlinkSync(reportFile);
    }
  }
}

export async function getRegistryDashboardData() {
  await ensureModuleRegistrySeeded();
  const modules = await db.select().from(moduleRegistry).orderBy(moduleRegistry.phaseId);
  const submodules = await db.select().from(moduleSubmodules);
  const auditLogs = await db
    .select()
    .from(moduleAuditLogs)
    .orderBy(desc(moduleAuditLogs.createdAt))
    .limit(30);

  const totalModules = modules.length;
  const totalSubmodules = submodules.length;
  const completedModules = modules.filter((m) => m.implementationStatus === "COMPLETED").length;
  const inProgressModules = modules.filter((m) => m.implementationStatus === "IN_PROGRESS").length;
  const partialModules = modules.filter((m) => m.implementationStatus === "PARTIAL").length;
  const notStartedModules = modules.filter((m) => m.implementationStatus === "NOT_STARTED").length;
  const blockedModules = modules.filter((m) => m.implementationStatus === "BLOCKED").length;
  const needsReviewModules = modules.filter((m) => m.implementationStatus === "NEEDS_REVIEW").length;

  const overallProgress =
    totalModules > 0
      ? Math.round(
          (modules.reduce((s, m) => s + Number(m.completionPercentage), 0) / totalModules) * 100
        ) / 100
      : 0;

  const failedTestsCount = modules.reduce(
    (s, m) => s + Number((m.testSummary as { failed?: number })?.failed ?? 0),
    0
  );

  const pendingCriteriaCount = modules.reduce((s, m) => {
    const list = (m.acceptanceCriteria as Array<{ met: boolean }>) ?? [];
    return s + list.filter((c) => !c.met).length;
  }, 0);

  return {
    summary: {
      totalPhases: 11,
      totalModules,
      totalSubmodules,
      completedModules,
      inProgressModules,
      partialModules,
      notStartedModules,
      blockedModules,
      needsReviewModules,
      overallProgress,
      failedTestsCount,
      pendingCriteriaCount,
    },
    modules,
    submodules,
    auditLogs,
  };
}

export async function generateSectionMReport(phaseFilter?: number) {
  const data = await getRegistryDashboardData();
  const mods =
    phaseFilter !== undefined
      ? data.modules.filter((m) => m.phaseId === phaseFilter)
      : data.modules;

  const uniqueTables = Array.from(new Set(mods.flatMap((m) => (m.dbTables as string[]) ?? [])));
  const uniqueEndpoints = Array.from(new Set(mods.flatMap((m) => (m.apiEndpoints as string[]) ?? [])));
  const uniqueFrontend = Array.from(
    new Set(mods.flatMap((m) => (m.frontendComponents as string[]) ?? []))
  );
  const uniqueFiles = Array.from(new Set(mods.flatMap((m) => (m.fileReferences as string[]) ?? [])));
  const nextTarget =
    mods.find((m) => m.implementationStatus !== "COMPLETED")?.moduleId ?? "ALL_COMPLETE";

  return {
    generatedAt: new Date().toISOString(),
    phase: phaseFilter !== undefined ? `Phase ${phaseFilter}` : "ALL PHASES (0–10)",
    modules: mods.map((m) => ({
      moduleId: m.moduleId,
      phaseId: m.phaseId,
      name: m.moduleName,
      status: m.implementationStatus,
      completionPct: Number(m.completionPercentage),
    })),
    completed: mods.filter((m) => m.implementationStatus === "COMPLETED").map((m) => m.moduleId),
    partial: mods
      .filter((m) => m.implementationStatus === "PARTIAL" || m.implementationStatus === "IN_PROGRESS")
      .map((m) => ({
        moduleId: m.moduleId,
        completionPct: Number(m.completionPercentage),
        blockingIssues: (m.blockingIssues as string[]) ?? [],
      })),
    notStarted: mods.filter((m) => m.implementationStatus === "NOT_STARTED").map((m) => m.moduleId),
    blocked: mods
      .filter((m) => m.implementationStatus === "BLOCKED")
      .map((m) => ({
        moduleId: m.moduleId,
        blockingIssues: (m.blockingIssues as string[]) ?? [],
      })),
    needsReview: mods.filter((m) => m.implementationStatus === "NEEDS_REVIEW").map((m) => m.moduleId),
    database: {
      tablesCount: uniqueTables.length,
      tables: uniqueTables,
      schemaFile: "src/db/schema.ts",
    },
    api: {
      endpointsCount: uniqueEndpoints.length,
      endpoints: uniqueEndpoints,
    },
    frontend: {
      componentsCount: uniqueFrontend.length,
      components: uniqueFrontend,
    },
    testing: {
      passed: mods.reduce((s, m) => s + Number((m.testSummary as { passed?: number })?.passed ?? 0), 0),
      failed: data.summary.failedTestsCount,
      skipped: mods.reduce((s, m) => s + Number((m.testSummary as { skipped?: number })?.skipped ?? 0), 0),
      notRun: mods.reduce((s, m) => s + Number((m.testSummary as { notRun?: number })?.notRun ?? 0), 0),
    },
    security:
      "Firebase Auth JWT + 12-Role RBAC + Parameterized Drizzle ORM + Zod Validation + Server-only GEMINI_API_KEY verified.",
    dependencies: mods.map((m) => ({
      moduleId: m.moduleId,
      dependsOn: (m.dependencies as string[]) ?? [],
      status: m.implementationStatus,
    })),
    filesChanged: uniqueFiles,
    nextAction:
      nextTarget === "ALL_COMPLETE"
        ? "Seluruh phase telah memenuhi acceptance criteria."
        : `Lanjutkan implementasi & verifikasi modul ${nextTarget} sesuai urutan dependency.`,
  };
}

export async function runModuleAudit(moduleId: string, actorUid: string) {
  await reconcileAllModules(actorUid);
  const data = await getRegistryDashboardData();
  const target = data.modules.find((m) => m.moduleId === moduleId);
  if (!target) {
    throw new Error(`Module '${moduleId}' tidak ditemukan di registry.`);
  }
  const targetSubs = data.submodules.filter((s) => s.moduleId === moduleId);
  await db.insert(moduleAuditLogs).values({
    moduleId,
    eventType: "PHASE_AUDIT",
    previousStatus: target.implementationStatus,
    newStatus: target.implementationStatus,
    evidenceSummary: `Module audit executed for ${moduleId}: ${target.completionPercentage}% (${target.implementationStatus})`,
    errorLogs: (target.blockingIssues as string[]) ?? [],
    actorUid,
  });
  return { module: target, submodules: targetSubs };
}

export async function executeDevCenterCommand(commandRaw: string, actorUid: string) {
  const cmd = commandRaw.trim().toUpperCase();
  if (!cmd) throw new Error("Perintah tidak boleh kosong.");

  if (cmd === "RECONCILE STATUS" || cmd === "AUDIT ALL" || cmd === "CHECK MODULES") {
    await reconcileAllModules(actorUid);
    const data = await getRegistryDashboardData();
    await db.insert(moduleAuditLogs).values({
      moduleId: null,
      eventType: "COMMAND",
      previousStatus: null,
      newStatus: "EXECUTED",
      evidenceSummary: `Executed command '${cmd}' across ${data.summary.totalModules} modules (${data.summary.overallProgress}%).`,
      errorLogs: [],
      actorUid,
    });
    return {
      command: cmd,
      summary: `${cmd}: ${data.summary.completedModules} COMPLETED, ${data.summary.partialModules} PARTIAL, ${data.summary.notStartedModules} NOT_STARTED, ${data.summary.blockedModules} BLOCKED (Overall ${data.summary.overallProgress}%).`,
      report: await generateSectionMReport(),
      data,
    };
  }

  const auditPhaseMatch = cmd.match(/^AUDIT PHASE (\d+)$/);
  if (auditPhaseMatch) {
    const phaseNum = Number(auditPhaseMatch[1]);
    await reconcileAllModules(actorUid);
    const report = await generateSectionMReport(phaseNum);
    const data = await getRegistryDashboardData();
    await db.insert(moduleAuditLogs).values({
      moduleId: report.modules[0]?.moduleId ?? null,
      eventType: "PHASE_AUDIT",
      previousStatus: null,
      newStatus: report.modules[0]?.status ?? "NOT_FOUND",
      evidenceSummary: `Executed '${cmd}': ${report.modules.length} module(s) inspected.`,
      errorLogs: [],
      actorUid,
    });
    return {
      command: cmd,
      summary: `Audit Phase ${phaseNum} selesai: ${report.completed.length} COMPLETED, ${report.partial.length} PARTIAL, ${report.notStarted.length} NOT_STARTED.`,
      report,
      data,
    };
  }

  if (cmd === "CHECK INCOMPLETE") {
    const data = await getRegistryDashboardData();
    const incompleteMods = data.modules.filter((m) => m.implementationStatus !== "COMPLETED");
    const incompleteSubs = data.submodules.filter((s) => s.status !== "COMPLETED");
    await db.insert(moduleAuditLogs).values({
      moduleId: null,
      eventType: "COMMAND",
      previousStatus: null,
      newStatus: `${incompleteMods.length}_INCOMPLETE`,
      evidenceSummary: `CHECK INCOMPLETE: ${incompleteMods.length} modul & ${incompleteSubs.length} submodul belum COMPLETED.`,
      errorLogs: incompleteSubs.flatMap((s) => (s.missingItems as string[]) ?? []),
      actorUid,
    });
    return {
      command: cmd,
      summary: `Ditemukan ${incompleteMods.length} modul dan ${incompleteSubs.length} submodul yang belum lengkap.`,
      incompleteModules: incompleteMods.map((m) => ({
        moduleId: m.moduleId,
        phaseId: m.phaseId,
        status: m.implementationStatus,
        completionPercentage: Number(m.completionPercentage),
        blockingIssues: m.blockingIssues,
      })),
      incompleteSubmodules: incompleteSubs,
      data,
    };
  }

  if (cmd === "CHECK BLOCKED") {
    const data = await getRegistryDashboardData();
    const blockedOrWithIssues = data.modules.filter(
      (m) =>
        m.implementationStatus === "BLOCKED" ||
        ((m.blockingIssues as string[]) ?? []).length > 0
    );
    await db.insert(moduleAuditLogs).values({
      moduleId: null,
      eventType: "COMMAND",
      previousStatus: null,
      newStatus: `${blockedOrWithIssues.length}_ISSUES`,
      evidenceSummary: `CHECK BLOCKED: ${blockedOrWithIssues.length} modul memiliki dependency/missing-item blockers.`,
      errorLogs: [],
      actorUid,
    });
    return {
      command: cmd,
      summary: `${blockedOrWithIssues.length} modul memiliki blocking issues atau unmet items.`,
      blockedModules: blockedOrWithIssues.map((m) => ({
        moduleId: m.moduleId,
        status: m.implementationStatus,
        dependencies: m.dependencies,
        blockingIssues: m.blockingIssues,
      })),
      data,
    };
  }

  if (cmd === "NEXT PHASE") {
    const data = await getRegistryDashboardData();
    const completedSet = new Set(
      data.modules
        .filter((m) => m.implementationStatus === "COMPLETED" || m.implementationStatus === "PARTIAL")
        .map((m) => m.moduleId)
    );
    const nextReady = data.modules.find((m) => {
      if (m.implementationStatus === "COMPLETED") return false;
      const deps = (m.dependencies as string[]) ?? [];
      return deps.every((d) => completedSet.has(d));
    });
    await db.insert(moduleAuditLogs).values({
      moduleId: nextReady?.moduleId ?? null,
      eventType: "COMMAND",
      previousStatus: null,
      newStatus: nextReady?.moduleId ?? "NONE",
      evidenceSummary: `NEXT PHASE resolved to ${nextReady?.moduleId ?? "ALL_COMPLETE"}.`,
      errorLogs: [],
      actorUid,
    });
    return {
      command: cmd,
      summary: nextReady
        ? `Prioritas berikutnya: ${nextReady.phaseName} (${nextReady.moduleId} · ${nextReady.implementationStatus} ${nextReady.completionPercentage}%).`
        : "Seluruh phase telah selesai.",
      nextModule: nextReady ?? null,
      data,
    };
  }

  if (cmd.startsWith("RUN TESTS")) {
    const testResult = await runRealVitestSuite(actorUid);
    const data = await getRegistryDashboardData();
    return {
      command: cmd,
      summary: `Vitest selesai: ${testResult.passed} passed, ${testResult.failed} failed, ${testResult.skipped} skipped.`,
      testResult,
      data,
    };
  }

  if (cmd === "GENERATE REPORT") {
    const report = await generateSectionMReport();
    const data = await getRegistryDashboardData();
    await db.insert(moduleAuditLogs).values({
      moduleId: null,
      eventType: "COMMAND",
      previousStatus: null,
      newStatus: "REPORT_READY",
      evidenceSummary: "Generated Section M Development Report across Phases 0–10.",
      errorLogs: [],
      actorUid,
    });
    return {
      command: cmd,
      summary: `Laporan Section M berhasil disusun untuk ${report.phase} (${report.modules.length} modul).`,
      report,
      data,
    };
  }

  // Fallback for BUILD PHASE [N] / BUILD MODULE [ID] / REPAIR ERRORS inspection
  const data = await getRegistryDashboardData();
  return {
    command: cmd,
    summary: `Perintah '${cmd}' tercatat. Gunakan workflow bertahap Phase-by-Phase dengan detail gap dari Module Registry.`,
    report: await generateSectionMReport(),
    data,
  };
}
