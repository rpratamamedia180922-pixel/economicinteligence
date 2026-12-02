import { relations } from "drizzle-orm";
import {
  boolean,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

// ============================================================================
// A. SHARED ENTERPRISE & RBAC
// ============================================================================

export const organizations = pgTable("organizations", {
  id: uuid("id").defaultRandom().primaryKey(),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  tier: text("tier").notNull().default("enterprise"),
  baseCurrency: text("base_currency").notNull().default("IDR"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const companies = pgTable("companies", {
  id: uuid("id").defaultRandom().primaryKey(),
  organizationId: uuid("organization_id")
    .references(() => organizations.id, { onDelete: "cascade" })
    .notNull(),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  industry: text("industry").notNull(),
  countryCode: text("country_code").notNull().default("IDN"),
  baseCurrency: text("base_currency").notNull().default("IDR"),
  annualRevenueIdr: numeric("annual_revenue_idr", { precision: 20, scale: 2 }).notNull().default("0"),
  ebitdaMarginPct: numeric("ebitda_margin_pct", { precision: 8, scale: 4 }).notNull().default("18.5000"),
  totalDebtIdr: numeric("total_debt_idr", { precision: 20, scale: 2 }).notNull().default("0"),
  reportingCurrency: text("reporting_currency").notNull().default("IDR"),
  fiscalYearStartMonth: integer("fiscal_year_start_month").notNull().default(1),
  timezone: text("timezone").notNull().default("Asia/Jakarta"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
});

export const users = pgTable("users", {
  id: uuid("id").defaultRandom().primaryKey(),
  uid: text("uid").notNull().unique(), // Firebase Auth UID
  email: text("email").notNull(),
  displayName: text("display_name"),
  role: text("role").notNull().default("CFO"), // 12-role RBAC
  organizationId: uuid("organization_id").references(() => organizations.id),
  activeCompanyId: uuid("active_company_id").references(() => companies.id),
  preferredLanguage: text("preferred_language").notNull().default("id"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const memberships = pgTable(
  "memberships",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .references(() => users.id, { onDelete: "cascade" })
      .notNull(),
    organizationId: uuid("organization_id")
      .references(() => organizations.id, { onDelete: "cascade" })
      .notNull(),
    companyId: uuid("company_id").references(() => companies.id, { onDelete: "cascade" }),
    role: text("role").notNull(),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("memberships_user_org_company_idx").on(
      table.userId,
      table.organizationId,
      table.companyId
    ),
  ]
);

export const auditLogs = pgTable("audit_logs", {
  id: uuid("id").defaultRandom().primaryKey(),
  organizationId: uuid("organization_id").references(() => organizations.id),
  companyId: uuid("company_id").references(() => companies.id),
  actorUid: text("actor_uid").notNull(),
  actorRole: text("actor_role").notNull(),
  action: text("action").notNull(),
  entityType: text("entity_type").notNull(),
  entityId: text("entity_id"),
  payload: jsonb("payload"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

// ============================================================================
// B. ECONOMIC MASTER & DATA SOURCES
// ============================================================================

export const economicCountries = pgTable("economic_countries", {
  id: uuid("id").defaultRandom().primaryKey(),
  countryCode: text("country_code").notNull().unique(), // ISO 3166-1 alpha-3
  iso2Code: text("iso2_code").notNull(),
  name: text("name").notNull(),
  region: text("region").notNull(), // ASEAN | NORTH_AMERICA | EAST_ASIA | EUROPE | GLOBAL
  currencyCode: text("currency_code").notNull(),
  classification: text("classification").notNull().default("Emerging Market"),
  timezone: text("timezone").notNull().default("Asia/Jakarta"),
  status: text("status").notNull().default("active"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const economicCurrencies = pgTable("economic_currencies", {
  id: uuid("id").defaultRandom().primaryKey(),
  currencyCode: text("currency_code").notNull().unique(),
  name: text("name").notNull(),
  symbol: text("symbol").notNull(),
  decimalPrecision: integer("decimal_precision").notNull().default(2),
  fxBaseCurrency: text("fx_base_currency").notNull().default("USD"),
  fxQuoteConvention: text("fx_quote_convention").notNull().default("IDR_PER_UNIT"),
  status: text("status").notNull().default("active"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const economicMeasurementUnits = pgTable("economic_measurement_units", {
  id: uuid("id").defaultRandom().primaryKey(),
  unitCode: text("unit_code").notNull().unique(),
  unitName: text("unit_name").notNull(),
  dimension: text("dimension").notNull(), // ratio | index | currency_rate | volume_energy | mass | energy | labor | count
  baseUnitCode: text("base_unit_code").notNull(),
  conversionFactorToBase: numeric("conversion_factor_to_base", { precision: 20, scale: 8 })
    .notNull()
    .default("1"),
  description: text("description"),
});

export const economicSources = pgTable("economic_sources", {
  id: uuid("id").defaultRandom().primaryKey(),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  providerType: text("provider_type").notNull(), // official_api | market_feed | manual_upload
  jurisdiction: text("jurisdiction").notNull().default("GLOBAL"),
  baseUrl: text("base_url"),
  licenseType: text("license_type").notNull().default("Public Open Data"),
  refreshSchedule: text("refresh_schedule").notNull().default("daily"),
  status: text("status").notNull().default("active"),
  providerStatus: text("provider_status").notNull().default("connected"), // connected | disconnected | auth_required | rate_limited | error | not_configured
  enabled: boolean("enabled").notNull().default(true),
  dataQualityRating: numeric("data_quality_rating", { precision: 5, scale: 2 }).notNull().default("92.00"),
  lastErrorMessage: text("last_error_message"),
  lastSyncedAt: timestamp("last_synced_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const economicIndicators = pgTable("economic_indicators", {
  id: uuid("id").defaultRandom().primaryKey(),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  nameEn: text("name_en").notNull(),
  category: text("category").notNull(), // inflation | interest_rate | fx | commodity | gdp | labor | industry | global
  subCategory: text("sub_category"),
  countryCode: text("country_code").notNull().default("IDN"),
  region: text("region").notNull().default("ASEAN"),
  unit: text("unit").notNull(),
  frequency: text("frequency").notNull().default("monthly"), // daily | weekly | monthly | quarterly | annual
  sourceCode: text("source_code").notNull(),
  externalSeriesId: text("external_series_id"),
  publicationLagDays: integer("publication_lag_days").notNull().default(15),
  seasonalAdjustment: text("seasonal_adjustment").notNull().default("NSA"),
  isCustom: boolean("is_custom").notNull().default(false),
  status: text("status").notNull().default("active"),
  isLeading: boolean("is_leading").notNull().default(false),
  description: text("description"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

// ============================================================================
// C. ECONOMIC OBSERVATIONS, VINTAGES, INGESTION JOBS & DATA QUALITY
// ============================================================================

export const economicDataVintages = pgTable("economic_data_vintages", {
  id: uuid("id").defaultRandom().primaryKey(),
  vintageLabel: text("vintage_label").notNull(),
  sourceCode: text("source_code").notNull(),
  capturedAt: timestamp("captured_at", { withTimezone: true }).defaultNow().notNull(),
  notes: text("notes"),
});

export const economicObservations = pgTable(
  "economic_observations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    indicatorId: uuid("indicator_id")
      .references(() => economicIndicators.id, { onDelete: "cascade" })
      .notNull(),
    observationDate: text("observation_date").notNull(), // YYYY-MM-DD
    periodStart: text("period_start"),
    periodEnd: text("period_end"),
    publicationDate: text("publication_date"),
    vintageDate: text("vintage_date"),
    revisionNumber: integer("revision_number").notNull().default(0),
    missingTreatment: text("missing_treatment").notNull().default("none"), // none | missing | not_published | not_applicable | discontinued | estimated
    validationStatus: text("validation_status").notNull().default("VALID"), // VALID | WARNING | REJECTED | NEEDS_REVIEW
    value: numeric("value", { precision: 20, scale: 6 }).notNull(),
    consensusValue: numeric("consensus_value", { precision: 20, scale: 6 }),
    previousValue: numeric("previous_value", { precision: 20, scale: 6 }),
    isRevised: boolean("is_revised").notNull().default(false),
    qualityStatus: text("quality_status").notNull().default("verified"), // verified | provisional | flagged
    sourceAttribution: text("source_attribution").notNull(),
    vintageId: uuid("vintage_id").references(() => economicDataVintages.id),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("obs_indicator_date_idx").on(table.indicatorId, table.observationDate),
  ]
);

export const economicRevisions = pgTable("economic_revisions", {
  id: uuid("id").defaultRandom().primaryKey(),
  observationId: uuid("observation_id")
    .references(() => economicObservations.id, { onDelete: "cascade" })
    .notNull(),
  oldValue: numeric("old_value", { precision: 20, scale: 6 }).notNull(),
  newValue: numeric("new_value", { precision: 20, scale: 6 }).notNull(),
  reason: text("reason").notNull(),
  revisedByUid: text("revised_by_uid").notNull(),
  revisedAt: timestamp("revised_at", { withTimezone: true }).defaultNow().notNull(),
});

export const economicSyncLogs = pgTable("economic_sync_logs", {
  id: uuid("id").defaultRandom().primaryKey(),
  sourceCode: text("source_code").notNull(),
  status: text("status").notNull(), // success | partial | failed
  recordsIngested: integer("records_ingested").notNull().default(0),
  recordsUpdated: integer("records_updated").notNull().default(0),
  errorMessage: text("error_message"),
  startedAt: timestamp("started_at", { withTimezone: true }).defaultNow().notNull(),
  completedAt: timestamp("completed_at", { withTimezone: true }),
});

export const economicDataIngestionJobs = pgTable("economic_data_ingestion_jobs", {
  id: uuid("id").defaultRandom().primaryKey(),
  sourceCode: text("source_code").notNull(),
  jobType: text("job_type").notNull(), // api_sync | csv_import | xlsx_import | manual | backfill
  status: text("status").notNull().default("completed"), // pending | running | completed | partial | failed
  recordsFetched: integer("records_fetched").notNull().default(0),
  recordsInserted: integer("records_inserted").notNull().default(0),
  recordsUpdated: integer("records_updated").notNull().default(0),
  recordsRejected: integer("records_rejected").notNull().default(0),
  errorCount: integer("error_count").notNull().default(0),
  retryCount: integer("retry_count").notNull().default(0),
  executionLogs: jsonb("execution_logs").notNull().default([]),
  triggeredByUid: text("triggered_by_uid").notNull().default("system"),
  startedAt: timestamp("started_at", { withTimezone: true }).defaultNow().notNull(),
  completedAt: timestamp("completed_at", { withTimezone: true }),
});

export const economicDataQualityResults = pgTable("economic_data_quality_results", {
  id: uuid("id").defaultRandom().primaryKey(),
  indicatorId: uuid("indicator_id")
    .references(() => economicIndicators.id, { onDelete: "cascade" })
    .notNull()
    .unique(),
  completenessPct: numeric("completeness_pct", { precision: 5, scale: 2 }).notNull().default("100.00"),
  accuracyEvidenceScore: numeric("accuracy_evidence_score", { precision: 5, scale: 2 }).notNull().default("95.00"),
  timelinessScore: numeric("timeliness_score", { precision: 5, scale: 2 }).notNull().default("90.00"),
  consistencyScore: numeric("consistency_score", { precision: 5, scale: 2 }).notNull().default("100.00"),
  validityScore: numeric("validity_score", { precision: 5, scale: 2 }).notNull().default("100.00"),
  uniquenessScore: numeric("uniqueness_score", { precision: 5, scale: 2 }).notNull().default("100.00"),
  sourceReliabilityScore: numeric("source_reliability_score", { precision: 5, scale: 2 }).notNull().default("92.00"),
  overallQualityScore: numeric("overall_quality_score", { precision: 5, scale: 2 }).notNull().default("95.00"),
  missingPeriodsCount: integer("missing_periods_count").notNull().default(0),
  duplicateCount: integer("duplicate_count").notNull().default(0),
  outlierCount: integer("outlier_count").notNull().default(0),
  staleFlag: boolean("stale_flag").notNull().default(false),
  detailsJson: jsonb("details_json").notNull().default({}),
  evaluatedAt: timestamp("evaluated_at", { withTimezone: true }).defaultNow().notNull(),
});

// ============================================================================
// D. ECONOMIC ANALYTICS
// ============================================================================

export const economicCalculations = pgTable("economic_calculations", {
  id: uuid("id").defaultRandom().primaryKey(),
  indicatorCode: text("indicator_code").notNull(),
  formulaName: text("formula_name").notNull(),
  formulaExpression: text("formula_expression").notNull(),
  methodology: text("methodology").notNull(),
  version: text("version").notNull().default("1.0.0"),
  period: text("period").notNull(),
  unit: text("unit").notNull(),
  inputSnapshot: jsonb("input_snapshot").notNull(),
  outputValue: numeric("output_value", { precision: 20, scale: 6 }).notNull(),
  validationStatus: text("validation_status").notNull().default("validated"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

// ============================================================================
// E. FORECASTING & BACKTESTING
// ============================================================================

export const forecastModels = pgTable("forecast_models", {
  id: uuid("id").defaultRandom().primaryKey(),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  family: text("family").notNull(), // ARIMA | SARIMA | VAR | SVAR | VECM | BVAR | DFM | StateSpace | GARCH | ML | Ensemble
  version: text("version").notNull().default("1.0.0"),
  description: text("description").notNull(),
  hyperparameters: jsonb("hyperparameters").notNull(),
  status: text("status").notNull().default("approved"), // candidate | approved | deprecated
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const forecastRuns = pgTable("forecast_runs", {
  id: uuid("id").defaultRandom().primaryKey(),
  organizationId: uuid("organization_id").references(() => organizations.id),
  indicatorId: uuid("indicator_id")
    .references(() => economicIndicators.id, { onDelete: "cascade" })
    .notNull(),
  modelCode: text("model_code").notNull(),
  modelVersion: text("model_version").notNull(),
  horizonSteps: integer("horizon_steps").notNull(),
  trainingStart: text("training_start").notNull(),
  trainingEnd: text("training_end").notNull(),
  dataVintage: text("data_vintage").notNull(),
  metricsJson: jsonb("metrics_json").notNull(), // MAE, RMSE, MAPE, DirectionalAccuracy, BaselineComparison
  stationarityJson: jsonb("stationarity_json"),
  createdByUid: text("created_by_uid").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const economicForecasts = pgTable("economic_forecasts", {
  id: uuid("id").defaultRandom().primaryKey(),
  runId: uuid("run_id")
    .references(() => forecastRuns.id, { onDelete: "cascade" })
    .notNull(),
  indicatorId: uuid("indicator_id")
    .references(() => economicIndicators.id, { onDelete: "cascade" })
    .notNull(),
  targetDate: text("target_date").notNull(),
  predictedValue: numeric("predicted_value", { precision: 20, scale: 6 }).notNull(),
  lower80: numeric("lower_80", { precision: 20, scale: 6 }).notNull(),
  upper80: numeric("upper_80", { precision: 20, scale: 6 }).notNull(),
  lower95: numeric("lower_95", { precision: 20, scale: 6 }).notNull(),
  upper95: numeric("upper_95", { precision: 20, scale: 6 }).notNull(),
  baselineValue: numeric("baseline_value", { precision: 20, scale: 6 }).notNull(),
});

// ============================================================================
// F. SCENARIO & STRESS TESTING
// ============================================================================

export const economicScenarios = pgTable("economic_scenarios", {
  id: uuid("id").defaultRandom().primaryKey(),
  organizationId: uuid("organization_id")
    .references(() => organizations.id, { onDelete: "cascade" })
    .notNull(),
  companyId: uuid("company_id").references(() => companies.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  scenarioType: text("scenario_type").notNull(), // base | optimistic | pessimistic | severe_downside | custom | historical_replay
  horizonMonths: integer("horizon_months").notNull().default(12),
  shocksJson: jsonb("shocks_json").notNull(), // inflationDeltaPct, fxShockPct, rateShockBps, oilShockPct, gdpShockPct, wageShockPct
  monteCarloTrials: integer("monte_carlo_trials").notNull().default(1000),
  summaryResultsJson: jsonb("summary_results_json"),
  status: text("status").notNull().default("draft"), // draft | active | approved
  createdByUid: text("created_by_uid").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

// ============================================================================
// G. FINANCE OS & MACRO-TO-FINANCIAL IMPACT ENGINE
// ============================================================================

export const coaAccounts = pgTable("coa_accounts", {
  id: uuid("id").defaultRandom().primaryKey(),
  companyId: uuid("company_id")
    .references(() => companies.id, { onDelete: "cascade" })
    .notNull(),
  accountCode: text("account_code").notNull(),
  accountName: text("account_name").notNull(),
  statementType: text("statement_type").notNull(), // PL | BS | CF
  category: text("category").notNull(), // revenue | cogs | opex | interest | tax | working_capital | capex | debt
  macroDriverCode: text("macro_driver_code"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const glSnapshots = pgTable("gl_snapshots", {
  id: uuid("id").defaultRandom().primaryKey(),
  companyId: uuid("company_id")
    .references(() => companies.id, { onDelete: "cascade" })
    .notNull(),
  period: text("period").notNull(), // YYYY-MM
  recordLayer: text("record_layer").notNull().default("actual"), // actual | approved_forecast (never overwritten by simulation)
  revenueIdr: numeric("revenue_idr", { precision: 20, scale: 2 }).notNull(),
  cogsIdr: numeric("cogs_idr", { precision: 20, scale: 2 }).notNull(),
  opexIdr: numeric("opex_idr", { precision: 20, scale: 2 }).notNull(),
  payrollIdr: numeric("payroll_idr", { precision: 20, scale: 2 }).notNull(),
  logisticsIdr: numeric("logistics_idr", { precision: 20, scale: 2 }).notNull(),
  interestExpenseIdr: numeric("interest_expense_idr", { precision: 20, scale: 2 }).notNull(),
  netIncomeIdr: numeric("net_income_idr", { precision: 20, scale: 2 }).notNull(),
  operatingCashFlowIdr: numeric("operating_cash_flow_idr", { precision: 20, scale: 2 }).notNull(),
  workingCapitalIdr: numeric("working_capital_idr", { precision: 20, scale: 2 }).notNull(),
  capexIdr: numeric("capex_idr", { precision: 20, scale: 2 }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const companyEconomicExposures = pgTable("company_economic_exposures", {
  id: uuid("id").defaultRandom().primaryKey(),
  companyId: uuid("company_id")
    .references(() => companies.id, { onDelete: "cascade" })
    .notNull()
    .unique(),
  importCostSharePct: numeric("import_cost_share_pct", { precision: 8, scale: 4 }).notNull().default("32.0000"),
  usdRevenueSharePct: numeric("usd_revenue_share_pct", { precision: 8, scale: 4 }).notNull().default("12.0000"),
  usdDebtIdrEq: numeric("usd_debt_idr_eq", { precision: 20, scale: 2 }).notNull().default("0"),
  floatingRateDebtIdr: numeric("floating_rate_debt_idr", { precision: 20, scale: 2 }).notNull().default("0"),
  energyShareOfCogsPct: numeric("energy_share_of_cogs_pct", { precision: 8, scale: 4 }).notNull().default("14.0000"),
  logisticsShareOfOpexPct: numeric("logistics_share_of_opex_pct", { precision: 8, scale: 4 }).notNull().default("18.0000"),
  laborShareOfOpexPct: numeric("labor_share_of_opex_pct", { precision: 8, scale: 4 }).notNull().default("42.0000"),
  demandGdpElasticity: numeric("demand_gdp_elasticity", { precision: 8, scale: 4 }).notNull().default("1.2500"),
  priceInflationPassThroughPct: numeric("price_inflation_pass_through_pct", { precision: 8, scale: 4 }).notNull().default("55.0000"),
  fxHedgeRatioPct: numeric("fx_hedge_ratio_pct", { precision: 8, scale: 4 }).notNull().default("35.0000"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const financialImpactRuns = pgTable("financial_impact_runs", {
  id: uuid("id").defaultRandom().primaryKey(),
  organizationId: uuid("organization_id").references(() => organizations.id).notNull(),
  companyId: uuid("company_id")
    .references(() => companies.id, { onDelete: "cascade" })
    .notNull(),
  scenarioId: uuid("scenario_id").references(() => economicScenarios.id),
  runLayer: text("run_layer").notNull().default("simulation"), // approved_forecast | scenario | simulation
  basePeriod: text("base_period").notNull(),
  inputsJson: jsonb("inputs_json").notNull(),
  baselineFinancialsJson: jsonb("baseline_financials_json").notNull(),
  impactedFinancialsJson: jsonb("impacted_financials_json").notNull(),
  attributionJson: jsonb("attribution_json").notNull(),
  ratiosJson: jsonb("ratios_json").notNull(),
  reconciliationStatus: text("reconciliation_status").notNull().default("reconciled"),
  createdByUid: text("created_by_uid").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

// ============================================================================
// H. RISK & ALERTS
// ============================================================================

export const economicAlerts = pgTable("economic_alerts", {
  id: uuid("id").defaultRandom().primaryKey(),
  organizationId: uuid("organization_id").references(() => organizations.id),
  companyId: uuid("company_id").references(() => companies.id),
  indicatorCode: text("indicator_code").notNull(),
  alertType: text("alert_type").notNull(),
  severity: text("severity").notNull(), // info | warning | high | critical
  title: text("title").notNull(),
  message: text("message").notNull(),
  thresholdValue: numeric("threshold_value", { precision: 20, scale: 6 }),
  observedValue: numeric("observed_value", { precision: 20, scale: 6 }),
  isAcknowledged: boolean("is_acknowledged").notNull().default(false),
  acknowledgedByUid: text("acknowledged_by_uid"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const riskRegister = pgTable("risk_register", {
  id: uuid("id").defaultRandom().primaryKey(),
  companyId: uuid("company_id")
    .references(() => companies.id, { onDelete: "cascade" })
    .notNull(),
  riskCode: text("risk_code").notNull(),
  title: text("title").notNull(),
  category: text("category").notNull(), // inflation | fx | interest_rate | commodity | growth | labor | supply_chain
  likelihoodScore: integer("likelihood_score").notNull(), // 1-5
  impactScore: integer("impact_score").notNull(), // 1-5
  estimatedEbitdaAtRiskIdr: numeric("estimated_ebitda_at_risk_idr", { precision: 20, scale: 2 }).notNull(),
  mitigationPlan: text("mitigation_plan").notNull(),
  ownerRole: text("owner_role").notNull(),
  status: text("status").notNull().default("open"), // open | mitigating | monitored | closed
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

// ============================================================================
// I. AI MULTI-AGENT ORCHESTRATION & EVIDENCE
// ============================================================================

export const aiAgentRuns = pgTable("ai_agent_runs", {
  id: uuid("id").defaultRandom().primaryKey(),
  organizationId: uuid("organization_id").references(() => organizations.id).notNull(),
  companyId: uuid("company_id").references(() => companies.id).notNull(),
  userUid: text("user_uid").notNull(),
  userPrompt: text("user_prompt").notNull(),
  intent: text("intent").notNull(),
  status: text("status").notNull().default("completed"), // running | completed | insufficient_data | failed
  executiveReportJson: jsonb("executive_report_json"),
  agentTraceJson: jsonb("agent_trace_json").notNull(),
  evidenceJson: jsonb("evidence_json").notNull(),
  approvalStatus: text("approval_status").notNull().default("pending_review"), // pending_review | approved | rejected
  approvedByUid: text("approved_by_uid"),
  modelUsed: text("model_used").notNull().default("gemini-4-hydrogen"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

// ============================================================================
// J. REPORTING & USER PREFERENCES
// ============================================================================

export const economicReports = pgTable("economic_reports", {
  id: uuid("id").defaultRandom().primaryKey(),
  organizationId: uuid("organization_id").references(() => organizations.id).notNull(),
  companyId: uuid("company_id").references(() => companies.id).notNull(),
  reportType: text("report_type").notNull(),
  title: text("title").notNull(),
  period: text("period").notNull(),
  contentJson: jsonb("content_json").notNull(),
  generatedByUid: text("generated_by_uid").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const userPreferences = pgTable("user_preferences", {
  id: uuid("id").defaultRandom().primaryKey(),
  userUid: text("user_uid").notNull().unique(),
  watchlistCodes: jsonb("watchlist_codes").notNull().default([]),
  dashboardConfig: jsonb("dashboard_config").notNull().default({}),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

// ============================================================================
// K. DEVELOPMENT CENTER & DYNAMIC MODULE REGISTRY (PHASE 0 - PHASE 10)
// ============================================================================

export const moduleRegistry = pgTable("module_registry", {
  id: uuid("id").defaultRandom().primaryKey(),
  moduleId: text("module_id").notNull().unique(),
  phaseId: integer("phase_id").notNull(),
  phaseName: text("phase_name").notNull(),
  moduleName: text("module_name").notNull(),
  moduleDescription: text("module_description").notNull(),
  priority: text("priority").notNull().default("high"), // critical | high | medium
  dependencies: jsonb("dependencies").notNull().default([]),
  implementationStatus: text("implementation_status").notNull().default("NOT_STARTED"),
  dbStatus: text("db_status").notNull().default("NOT_STARTED"),
  backendStatus: text("backend_status").notNull().default("NOT_STARTED"),
  apiStatus: text("api_status").notNull().default("NOT_STARTED"),
  frontendStatus: text("frontend_status").notNull().default("NOT_STARTED"),
  businessLogicStatus: text("business_logic_status").notNull().default("NOT_STARTED"),
  integrationStatus: text("integration_status").notNull().default("NOT_STARTED"),
  testingStatus: text("testing_status").notNull().default("NOT_STARTED"),
  documentationStatus: text("documentation_status").notNull().default("NOT_STARTED"),
  completionPercentage: numeric("completion_percentage", { precision: 5, scale: 2 }).notNull().default("0.00"),
  featureList: jsonb("feature_list").notNull().default([]),
  dbTables: jsonb("db_tables").notNull().default([]),
  apiEndpoints: jsonb("api_endpoints").notNull().default([]),
  frontendComponents: jsonb("frontend_components").notNull().default([]),
  businessLogicFiles: jsonb("business_logic_files").notNull().default([]),
  fileReferences: jsonb("file_references").notNull().default([]),
  acceptanceCriteria: jsonb("acceptance_criteria").notNull().default([]),
  blockingIssues: jsonb("blocking_issues").notNull().default([]),
  testSummary: jsonb("test_summary").notNull().default({ passed: 0, failed: 0, skipped: 0, notRun: 0, lastRunAt: null }),
  assignedOwner: text("assigned_owner").notNull().default("Core Architecture Team"),
  lastUpdated: timestamp("last_updated", { withTimezone: true }).defaultNow().notNull(),
});

export const moduleSubmodules = pgTable(
  "module_submodules",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    moduleId: text("module_id")
      .references(() => moduleRegistry.moduleId, { onDelete: "cascade" })
      .notNull(),
    submoduleCode: text("submodule_code").notNull(),
    name: text("name").notNull(),
    description: text("description").notNull(),
    status: text("status").notNull().default("NOT_STARTED"),
    completionPercentage: numeric("completion_percentage", { precision: 5, scale: 2 }).notNull().default("0.00"),
    evidenceFiles: jsonb("evidence_files").notNull().default([]),
    missingItems: jsonb("missing_items").notNull().default([]),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("submodule_module_code_idx").on(table.moduleId, table.submoduleCode),
  ]
);

export const moduleAuditLogs = pgTable("module_audit_logs", {
  id: uuid("id").defaultRandom().primaryKey(),
  moduleId: text("module_id"),
  eventType: text("event_type").notNull(), // RECONCILE | TEST_RUN | PHASE_AUDIT | COMMAND | STATUS_CHANGE
  previousStatus: text("previous_status"),
  newStatus: text("new_status"),
  evidenceSummary: text("evidence_summary").notNull(),
  errorLogs: jsonb("error_logs").notNull().default([]),
  actorUid: text("actor_uid").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

// ============================================================================
// L. PHASE 4 – INSTITUTIONAL ECONOMIC ANALYTICS & RESEARCH INTELLIGENCE
// ============================================================================

export const analysisModelVersions = pgTable("analysis_model_versions", {
  id: uuid("id").defaultRandom().primaryKey(),
  moduleCode: text("module_code").notNull(),
  methodCode: text("method_code").notNull(),
  version: text("version").notNull().default("4.0.0"),
  description: text("description").notNull(),
  assumptionsJson: jsonb("assumptions_json").notNull().default([]),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const analysisMethodology = pgTable("analysis_methodology", {
  id: uuid("id").defaultRandom().primaryKey(),
  moduleCode: text("module_code").notNull().unique(),
  title: text("title").notNull(),
  mathematicalFormulation: text("mathematical_formulation").notNull(),
  identificationAssumptions: jsonb("identification_assumptions").notNull().default([]),
  limitations: jsonb("limitations").notNull().default([]),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const analyticsJobs = pgTable("analytics_jobs", {
  id: uuid("id").defaultRandom().primaryKey(),
  organizationId: uuid("organization_id")
    .references(() => organizations.id, { onDelete: "cascade" })
    .notNull(),
  moduleCode: text("module_code").notNull(), // P4.01 .. P4.10
  jobType: text("job_type").notNull(),
  status: text("status").notNull().default("queued"), // queued | running | completed | cancelled | failed
  idempotencyKey: text("idempotency_key"),
  progressPct: integer("progress_pct").notNull().default(0),
  parametersJson: jsonb("parameters_json").notNull().default({}),
  resultRefId: text("result_ref_id"),
  errorMessage: text("error_message"),
  createdByUid: text("created_by_uid").notNull(),
  startedAt: timestamp("started_at", { withTimezone: true }).defaultNow().notNull(),
  completedAt: timestamp("completed_at", { withTimezone: true }),
});

export const analyticsJobLogs = pgTable("analytics_job_logs", {
  id: uuid("id").defaultRandom().primaryKey(),
  jobId: uuid("job_id")
    .references(() => analyticsJobs.id, { onDelete: "cascade" })
    .notNull(),
  level: text("level").notNull().default("info"), // info | warn | error
  message: text("message").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const economicIndicatorCalculations = pgTable("economic_indicator_calculations", {
  id: uuid("id").defaultRandom().primaryKey(),
  organizationId: uuid("organization_id")
    .references(() => organizations.id, { onDelete: "cascade" })
    .notNull(),
  indicatorCode: text("indicator_code").notNull(),
  secondaryIndicatorCode: text("secondary_indicator_code"),
  operationType: text("operation_type").notNull(), // growth | inflation | index | real_vs_nominal | transform
  methodName: text("method_name").notNull(),
  modelVersion: text("model_version").notNull().default("4.0.0"),
  observationPeriod: text("observation_period").notNull(),
  dataVintage: text("data_vintage").notNull().default("latest"),
  unit: text("unit").notNull(),
  latestValue: numeric("latest_value", { precision: 20, scale: 6 }),
  parametersJson: jsonb("parameters_json").notNull().default({}),
  seriesOutputJson: jsonb("series_output_json").notNull().default([]),
  qualitySummaryJson: jsonb("quality_summary_json").notNull().default({}),
  validationStatus: text("validation_status").notNull().default("validated"),
  sourceReferencesJson: jsonb("source_references_json").notNull().default([]),
  createdByUid: text("created_by_uid").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const economicCorrelationResults = pgTable("economic_correlation_results", {
  id: uuid("id").defaultRandom().primaryKey(),
  organizationId: uuid("organization_id")
    .references(() => organizations.id, { onDelete: "cascade" })
    .notNull(),
  primaryIndicatorCode: text("primary_indicator_code").notNull(),
  secondaryIndicatorCode: text("secondary_indicator_code").notNull(),
  controlIndicatorCode: text("control_indicator_code"),
  method: text("method").notNull(), // pearson | spearman | kendall | partial | rolling | cross | matrix
  modelVersion: text("model_version").notNull().default("4.0.0"),
  observationPeriod: text("observation_period").notNull(),
  dataVintage: text("data_vintage").notNull().default("latest"),
  lagPeriods: integer("lag_periods").notNull().default(0),
  sampleSize: integer("sample_size").notNull().default(0),
  correlationValue: numeric("correlation_value", { precision: 10, scale: 6 }).notNull(),
  pValue: numeric("p_value", { precision: 10, scale: 6 }),
  confidenceLow: numeric("confidence_low", { precision: 10, scale: 6 }),
  confidenceHigh: numeric("confidence_high", { precision: 10, scale: 6 }),
  useFirstDifference: boolean("use_first_difference").notNull().default(false),
  stabilityClassification: text("stability_classification").notNull().default("moderate"),
  detailsJson: jsonb("details_json").notNull().default({}),
  validationStatus: text("validation_status").notNull().default("validated"),
  createdByUid: text("created_by_uid").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const economicStatisticalResults = pgTable("economic_statistical_results", {
  id: uuid("id").defaultRandom().primaryKey(),
  organizationId: uuid("organization_id")
    .references(() => organizations.id, { onDelete: "cascade" })
    .notNull(),
  indicatorCode: text("indicator_code").notNull(),
  secondaryIndicatorCode: text("secondary_indicator_code"),
  observationPeriod: text("observation_period").notNull(),
  dataVintage: text("data_vintage").notNull().default("latest"),
  modelVersion: text("model_version").notNull().default("4.0.0"),
  unit: text("unit").notNull(),
  sampleSize: integer("sample_size").notNull(),
  descriptiveStatsJson: jsonb("descriptive_stats_json").notNull(),
  distributionStatsJson: jsonb("distribution_stats_json").notNull(),
  hypothesisTestsJson: jsonb("hypothesis_tests_json").notNull(),
  validationStatus: text("validation_status").notNull().default("validated"),
  createdByUid: text("created_by_uid").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const economicRegressionModels = pgTable("economic_regression_models", {
  id: uuid("id").defaultRandom().primaryKey(),
  organizationId: uuid("organization_id")
    .references(() => organizations.id, { onDelete: "cascade" })
    .notNull(),
  name: text("name").notNull(),
  regressionType: text("regression_type").notNull(), // simple_ols | multiple_ols | polynomial | ridge | lasso | elastic_net | quantile | robust
  targetIndicatorCode: text("target_indicator_code").notNull(),
  predictorCodesJson: jsonb("predictor_codes_json").notNull(),
  modelVersion: text("model_version").notNull().default("4.0.0"),
  parametersJson: jsonb("parameters_json").notNull().default({}),
  createdByUid: text("created_by_uid").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const economicRegressionResults = pgTable("economic_regression_results", {
  id: uuid("id").defaultRandom().primaryKey(),
  organizationId: uuid("organization_id")
    .references(() => organizations.id, { onDelete: "cascade" })
    .notNull(),
  modelId: uuid("model_id")
    .references(() => economicRegressionModels.id, { onDelete: "cascade" })
    .notNull(),
  observationPeriod: text("observation_period").notNull(),
  dataVintage: text("data_vintage").notNull().default("latest"),
  sampleSize: integer("sample_size").notNull(),
  rSquared: numeric("r_squared", { precision: 10, scale: 6 }).notNull(),
  adjustedRSquared: numeric("adjusted_r_squared", { precision: 10, scale: 6 }).notNull(),
  rmse: numeric("rmse", { precision: 20, scale: 6 }).notNull(),
  coefficientsJson: jsonb("coefficients_json").notNull(),
  diagnosticsJson: jsonb("diagnostics_json").notNull(),
  residualsJson: jsonb("residuals_json").notNull(),
  economicInterpretation: text("economic_interpretation").notNull(),
  validationStatus: text("validation_status").notNull().default("validated"),
  createdByUid: text("created_by_uid").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const economicCycleAssessments = pgTable("economic_cycle_assessments", {
  id: uuid("id").defaultRandom().primaryKey(),
  organizationId: uuid("organization_id")
    .references(() => organizations.id, { onDelete: "cascade" })
    .notNull(),
  countryCode: text("country_code").notNull().default("IDN"),
  observationPeriod: text("observation_period").notNull(),
  dataVintage: text("data_vintage").notNull().default("latest"),
  modelVersion: text("model_version").notNull().default("4.0.0"),
  phase: text("phase").notNull(), // Expansion | Peak | Contraction | Trough | Recovery
  quadrant: text("quadrant").notNull(),
  momentumIndex: numeric("momentum_index", { precision: 10, scale: 4 }).notNull(),
  growthAcceleration: numeric("growth_acceleration", { precision: 10, scale: 4 }).notNull(),
  inflationAcceleration: numeric("inflation_acceleration", { precision: 10, scale: 4 }).notNull(),
  cycleDetailsJson: jsonb("cycle_details_json").notNull(),
  validationStatus: text("validation_status").notNull().default("validated"),
  createdByUid: text("created_by_uid").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const economicRegimeResults = pgTable("economic_regime_results", {
  id: uuid("id").defaultRandom().primaryKey(),
  organizationId: uuid("organization_id")
    .references(() => organizations.id, { onDelete: "cascade" })
    .notNull(),
  domain: text("domain").notNull(), // growth | inflation | interest_rate | fx_volatility | commodity | liquidity
  indicatorCode: text("indicator_code").notNull(),
  method: text("method").notNull(), // threshold | markov_switching | hmm | change_point | bai_perron | cusum | rolling_stability
  modelVersion: text("model_version").notNull().default("4.0.0"),
  observationPeriod: text("observation_period").notNull(),
  dataVintage: text("data_vintage").notNull().default("latest"),
  currentRegime: text("current_regime").notNull(),
  previousRegime: text("previous_regime").notNull(),
  regimeProbability: numeric("regime_probability", { precision: 8, scale: 4 }).notNull(),
  durationPeriods: integer("duration_periods").notNull().default(1),
  regimeSeriesJson: jsonb("regime_series_json").notNull().default([]),
  forecastImpactNote: text("forecast_impact_note").notNull(),
  validationStatus: text("validation_status").notNull().default("validated"),
  createdByUid: text("created_by_uid").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const economicStructuralBreaks = pgTable("economic_structural_breaks", {
  id: uuid("id").defaultRandom().primaryKey(),
  regimeResultId: uuid("regime_result_id")
    .references(() => economicRegimeResults.id, { onDelete: "cascade" })
    .notNull(),
  breakType: text("break_type").notNull(), // mean_shift | variance_shift | trend_break | parameter_instability | relationship_breakdown
  breakDate: text("break_date").notNull(),
  testStatistic: numeric("test_statistic", { precision: 14, scale: 6 }).notNull(),
  pValue: numeric("p_value", { precision: 10, scale: 6 }),
  preMean: numeric("pre_mean", { precision: 20, scale: 6 }).notNull(),
  postMean: numeric("post_mean", { precision: 20, scale: 6 }).notNull(),
  preStd: numeric("pre_std", { precision: 20, scale: 6 }).notNull(),
  postStd: numeric("post_std", { precision: 20, scale: 6 }).notNull(),
  detectedByMethod: text("detected_by_method").notNull(),
});

export const economicEvents = pgTable("economic_events", {
  id: uuid("id").defaultRandom().primaryKey(),
  organizationId: uuid("organization_id")
    .references(() => organizations.id, { onDelete: "cascade" })
    .notNull(),
  title: text("title").notNull(),
  eventType: text("event_type").notNull(), // monetary_policy | fiscal_policy | inflation_release | gdp_release | fx_shock | commodity_shock | geopolitical | trade_policy | supply_chain | financial_crisis
  eventDate: text("event_date").notNull(), // YYYY-MM-DD
  countryCode: text("country_code").notNull().default("IDN"),
  description: text("description").notNull(),
  sourceReference: text("source_reference").notNull(),
  createdByUid: text("created_by_uid").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const economicEventStudies = pgTable("economic_event_studies", {
  id: uuid("id").defaultRandom().primaryKey(),
  organizationId: uuid("organization_id")
    .references(() => organizations.id, { onDelete: "cascade" })
    .notNull(),
  eventId: uuid("event_id")
    .references(() => economicEvents.id, { onDelete: "cascade" })
    .notNull(),
  companyId: uuid("company_id").references(() => companies.id, { onDelete: "set null" }),
  indicatorCode: text("indicator_code").notNull(),
  benchmarkIndicatorCode: text("benchmark_indicator_code"),
  methodology: text("methodology").notNull(), // before_after | interrupted_time_series | diff_in_diff | synthetic_control | abnormal_return
  modelVersion: text("model_version").notNull().default("4.0.0"),
  preWindowPeriods: integer("pre_window_periods").notNull().default(4),
  postWindowPeriods: integer("post_window_periods").notNull().default(4),
  estimatedEffect: numeric("estimated_effect", { precision: 20, scale: 6 }).notNull(),
  persistenceType: text("persistence_type").notNull(), // temporary | persistent
  studyResultsJson: jsonb("study_results_json").notNull(),
  financialOutcomeJson: jsonb("financial_outcome_json").notNull().default({}),
  dataVintage: text("data_vintage").notNull().default("latest"),
  validationStatus: text("validation_status").notNull().default("validated"),
  createdByUid: text("created_by_uid").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const countryComparisons = pgTable("country_comparisons", {
  id: uuid("id").defaultRandom().primaryKey(),
  organizationId: uuid("organization_id")
    .references(() => organizations.id, { onDelete: "cascade" })
    .notNull(),
  baseCountryCode: text("base_country_code").notNull().default("IDN"),
  comparisonBasis: text("comparison_basis").notNull().default("nominal"), // nominal | ppp
  observationPeriod: text("observation_period").notNull(),
  dataVintage: text("data_vintage").notNull().default("latest"),
  rankingsJson: jsonb("rankings_json").notNull(),
  clustersJson: jsonb("clusters_json").notNull(),
  normalizationNotes: text("normalization_notes").notNull(),
  sourceReferencesJson: jsonb("source_references_json").notNull(),
  createdByUid: text("created_by_uid").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const industryBenchmarks = pgTable("industry_benchmarks", {
  id: uuid("id").defaultRandom().primaryKey(),
  sectorCode: text("sector_code").notNull().unique(),
  sectorName: text("sector_name").notNull(),
  benchmarkGrowthPct: numeric("benchmark_growth_pct", { precision: 8, scale: 3 }).notNull(),
  benchmarkEbitdaMarginPct: numeric("benchmark_ebitda_margin_pct", { precision: 8, scale: 3 }).notNull(),
  laborIntensityScore: numeric("labor_intensity_score", { precision: 6, scale: 2 }).notNull(),
  energyIntensityScore: numeric("energy_intensity_score", { precision: 6, scale: 2 }).notNull(),
  capitalIntensityScore: numeric("capital_intensity_score", { precision: 6, scale: 2 }).notNull(),
  importIntensityScore: numeric("import_intensity_score", { precision: 6, scale: 2 }).notNull(),
  demandElasticity: numeric("demand_elasticity", { precision: 6, scale: 3 }).notNull(),
  pricingPowerLabel: text("pricing_power_label").notNull(),
  sourceReference: text("source_reference").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const industryResearch = pgTable("industry_research", {
  id: uuid("id").defaultRandom().primaryKey(),
  organizationId: uuid("organization_id")
    .references(() => organizations.id, { onDelete: "cascade" })
    .notNull(),
  companyId: uuid("company_id").references(() => companies.id, { onDelete: "set null" }),
  sectorCode: text("sector_code").notNull(),
  observationPeriod: text("observation_period").notNull(),
  dataVintage: text("data_vintage").notNull().default("latest"),
  officialIndicatorsJson: jsonb("official_indicators_json").notNull(),
  companyComparisonJson: jsonb("company_comparison_json").notNull(),
  modelEstimatesJson: jsonb("model_estimates_json").notNull(),
  assumptionsJson: jsonb("assumptions_json").notNull(),
  riskScoresJson: jsonb("risk_scores_json").notNull(),
  createdByUid: text("created_by_uid").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const researchProjects = pgTable("research_projects", {
  id: uuid("id").defaultRandom().primaryKey(),
  organizationId: uuid("organization_id")
    .references(() => organizations.id, { onDelete: "cascade" })
    .notNull(),
  companyId: uuid("company_id").references(() => companies.id, { onDelete: "set null" }),
  title: text("title").notNull(),
  folderName: text("folder_name").notNull().default("General Macro Research"),
  researchQuestion: text("research_question").notNull(),
  analyticalMethod: text("analytical_method").notNull().default("Mixed Econometric & Event Study"),
  selectedIndicatorsJson: jsonb("selected_indicators_json").notNull().default([]),
  status: text("status").notNull().default("draft"), // draft | in_review | approved | published
  versionNumber: integer("version_number").notNull().default(1),
  dataVintage: text("data_vintage").notNull().default("latest"),
  createdByUid: text("created_by_uid").notNull(),
  reviewedByUid: text("reviewed_by_uid"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const researchHypotheses = pgTable("research_hypotheses", {
  id: uuid("id").defaultRandom().primaryKey(),
  projectId: uuid("project_id")
    .references(() => researchProjects.id, { onDelete: "cascade" })
    .notNull(),
  statement: text("statement").notNull(),
  identificationMethod: text("identification_method").notNull(),
  testStatus: text("test_status").notNull().default("untested"), // untested | supported | inconclusive | refuted
  evidenceSummary: text("evidence_summary"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const researchNotes = pgTable("research_notes", {
  id: uuid("id").defaultRandom().primaryKey(),
  projectId: uuid("project_id")
    .references(() => researchProjects.id, { onDelete: "cascade" })
    .notNull(),
  stepNumber: integer("step_number").notNull().default(1),
  title: text("title").notNull(),
  content: text("content").notNull(),
  authorUid: text("author_uid").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const researchEvidence = pgTable("research_evidence", {
  id: uuid("id").defaultRandom().primaryKey(),
  projectId: uuid("project_id")
    .references(() => researchProjects.id, { onDelete: "cascade" })
    .notNull(),
  sourceType: text("source_type").notNull(), // indicator | calculation | correlation | statistics | regression | cycle | regime | event_study | country | industry
  referenceId: text("reference_id").notNull(),
  citationLabel: text("citation_label").notNull(),
  sourceAttribution: text("source_attribution").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const researchReports = pgTable("research_reports", {
  id: uuid("id").defaultRandom().primaryKey(),
  projectId: uuid("project_id")
    .references(() => researchProjects.id, { onDelete: "cascade" })
    .notNull(),
  versionNumber: integer("version_number").notNull().default(1),
  methodologySnapshot: text("methodology_snapshot").notNull(),
  dataVintage: text("data_vintage").notNull().default("latest"),
  reportPayloadJson: jsonb("report_payload_json").notNull(),
  exportedFormat: text("exported_format").notNull().default("json"), // json | pdf | xlsx
  publishedByUid: text("published_by_uid").notNull(),
  publishedAt: timestamp("published_at", { withTimezone: true }).defaultNow().notNull(),
});

export const customIndicators = pgTable(
  "custom_indicators",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id")
      .references(() => organizations.id, { onDelete: "cascade" })
      .notNull(),
    code: text("code").notNull(),
    name: text("name").notNull(),
    definition: text("definition").notNull(),
    formulaExpression: text("formula_expression").notNull(),
    unit: text("unit").notNull().default("Index (100=Base)"),
    frequency: text("frequency").notNull().default("monthly"),
    basePeriod: text("base_period").notNull().default("2025-01-01"),
    normalizationMethod: text("normalization_method").notNull().default("zscore"), // none | zscore | minmax | rebase_100
    version: integer("version").notNull().default(1),
    ownerUid: text("owner_uid").notNull(),
    approvalStatus: text("approval_status").notNull().default("draft"), // draft | validated | approved
    isUnofficialLabel: text("is_unofficial_label").notNull().default("CUSTOM_INTERNAL_NON_OFFICIAL"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [uniqueIndex("custom_ind_org_code_idx").on(table.organizationId, table.code)]
);

export const customIndicatorComponents = pgTable("custom_indicator_components", {
  id: uuid("id").defaultRandom().primaryKey(),
  customIndicatorId: uuid("custom_indicator_id")
    .references(() => customIndicators.id, { onDelete: "cascade" })
    .notNull(),
  indicatorCode: text("indicator_code").notNull(),
  weight: numeric("weight", { precision: 10, scale: 6 }).notNull(),
  lagPeriods: integer("lag_periods").notNull().default(0),
  rollingWindow: integer("rolling_window").notNull().default(1),
});

export const customIndicatorVersions = pgTable("custom_indicator_versions", {
  id: uuid("id").defaultRandom().primaryKey(),
  customIndicatorId: uuid("custom_indicator_id")
    .references(() => customIndicators.id, { onDelete: "cascade" })
    .notNull(),
  versionNumber: integer("version_number").notNull(),
  formulaExpression: text("formula_expression").notNull(),
  weightsSnapshotJson: jsonb("weights_snapshot_json").notNull(),
  validationMetricsJson: jsonb("validation_metrics_json").notNull(),
  createdByUid: text("created_by_uid").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const customIndicatorResults = pgTable("custom_indicator_results", {
  id: uuid("id").defaultRandom().primaryKey(),
  customIndicatorId: uuid("custom_indicator_id")
    .references(() => customIndicators.id, { onDelete: "cascade" })
    .notNull(),
  versionNumber: integer("version_number").notNull(),
  periodDate: text("period_date").notNull(),
  computedValue: numeric("computed_value", { precision: 20, scale: 6 }).notNull(),
  componentsSnapshotJson: jsonb("components_snapshot_json").notNull().default({}),
  dataVintage: text("data_vintage").notNull().default("latest"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const narrativeAnalyses = pgTable("narrative_analyses", {
  id: uuid("id").defaultRandom().primaryKey(),
  organizationId: uuid("organization_id")
    .references(() => organizations.id, { onDelete: "cascade" })
    .notNull(),
  moduleCode: text("module_code").notNull(),
  referenceEntityId: text("reference_entity_id").notNull(),
  indicatorCode: text("indicator_code").notNull(),
  modelVersion: text("model_version").notNull().default("4.0.0"),
  dataVintage: text("data_vintage").notNull().default("latest"),
  level1DescriptiveJson: jsonb("level1_descriptive_json").notNull(),
  level2DiagnosticJson: jsonb("level2_diagnostic_json").notNull(),
  level3CausalJson: jsonb("level3_causal_json").notNull(),
  level4PredictiveJson: jsonb("level4_predictive_json").notNull(),
  level5PrescriptiveJson: jsonb("level5_prescriptive_json").notNull(),
  evidenceJson: jsonb("evidence_json").notNull(),
  createdByUid: text("created_by_uid").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

// ============================================================================
// M. PHASE 5 – INSTITUTIONAL FORECASTING & ECONOMETRICS ENGINE
// ============================================================================

export const forecastDataVintages = pgTable(
  "forecast_data_vintages",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id")
      .references(() => organizations.id, { onDelete: "cascade" })
      .notNull(),
    indicatorId: uuid("indicator_id")
      .references(() => economicIndicators.id, { onDelete: "cascade" })
      .notNull(),
    vintageCode: text("vintage_code").notNull(),
    releaseType: text("release_type").notNull().default("latest_release"), // historical_observation | first_release | revised_release | latest_release
    cutoffDate: text("cutoff_date").notNull(),
    publicationDate: text("publication_date").notNull(),
    observationCount: integer("observation_count").notNull().default(0),
    missingCount: integer("missing_count").notNull().default(0),
    notes: text("notes"),
    createdByUid: text("created_by_uid").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("fc_vintages_org_ind_idx").on(t.organizationId, t.indicatorId)]
);

export const forecastModelVersions = pgTable(
  "forecast_model_versions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id")
      .references(() => organizations.id, { onDelete: "cascade" })
      .notNull(),
    modelId: uuid("model_id")
      .references(() => forecastModels.id, { onDelete: "cascade" })
      .notNull(),
    indicatorId: uuid("indicator_id")
      .references(() => economicIndicators.id, { onDelete: "cascade" })
      .notNull(),
    versionTag: text("version_tag").notNull(), // e.g. 5.0.0-rev1
    targetVariable: text("target_variable").notNull(),
    geographicScope: text("geographic_scope").notNull().default("IDN"),
    frequency: text("frequency").notNull().default("monthly"),
    horizonCategory: text("horizon_category").notNull().default("medium_term"), // very_short | short_term | medium_term | long_term | strategic
    forecastHorizon: integer("forecast_horizon").notNull().default(6),
    trainingPeriod: text("training_period").notNull(),
    validationWindow: text("validation_window").notNull(),
    cutoffDate: text("cutoff_date").notNull(),
    dataVintage: text("data_vintage").notNull().default("latest_release"),
    lifecycleStatus: text("lifecycle_status").notNull().default("DRAFT"), // DRAFT | TRAINED | VALIDATED | APPROVED | DEPLOYED | MONITORING | RETIRED
    validationStatus: text("validation_status").notNull().default("pending"), // pending | passed | failed_benchmark | needs_review
    approvalStatus: text("approval_status").notNull().default("pending"), // pending | approved | rejected | retired
    artifactChecksum: text("artifact_checksum").notNull(),
    modelOwnerUid: text("model_owner_uid").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("fc_mv_org_mod_idx").on(t.organizationId, t.modelId)]
);

export const forecastModelParameters = pgTable("forecast_model_parameters", {
  id: uuid("id").defaultRandom().primaryKey(),
  modelVersionId: uuid("model_version_id")
    .references(() => forecastModelVersions.id, { onDelete: "cascade" })
    .notNull(),
  parameterName: text("parameter_name").notNull(),
  parameterValueNumeric: numeric("parameter_value_numeric", { precision: 20, scale: 8 }),
  parameterValueText: text("parameter_value_text"),
  standardError: numeric("standard_error", { precision: 20, scale: 8 }),
  pValue: numeric("p_value", { precision: 12, scale: 8 }),
  metadataJson: jsonb("metadata_json").notNull().default({}),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const forecastFeatures = pgTable("forecast_features", {
  id: uuid("id").defaultRandom().primaryKey(),
  organizationId: uuid("organization_id")
    .references(() => organizations.id, { onDelete: "cascade" })
    .notNull(),
  modelVersionId: uuid("model_version_id")
    .references(() => forecastModelVersions.id, { onDelete: "cascade" })
    .notNull(),
  featureName: text("feature_name").notNull(),
  featureType: text("feature_type").notNull(), // lag | rolling_mean | rolling_std | momentum | growth | seasonal | spread | interaction | external_regressor
  sourceIndicatorCode: text("source_indicator_code").notNull(),
  lagOrder: integer("lag_order").notNull().default(0),
  importanceScore: numeric("importance_score", { precision: 12, scale: 6 }).notNull().default("0"),
  shapMeanAbs: numeric("shap_mean_abs", { precision: 12, scale: 6 }).notNull().default("0"),
  fitMean: numeric("fit_mean", { precision: 20, scale: 6 }),
  fitStd: numeric("fit_std", { precision: 20, scale: 6 }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const forecastJobs = pgTable(
  "forecast_jobs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id")
      .references(() => organizations.id, { onDelete: "cascade" })
      .notNull(),
    moduleCode: text("module_code").notNull(), // P5.01 .. P5.14
    jobType: text("job_type").notNull(), // train | validate | run_forecast | ensemble | nowcast | reconcile
    status: text("status").notNull().default("queued"), // queued | running | completed | failed | cancelled
    idempotencyKey: text("idempotency_key"),
    progressPct: integer("progress_pct").notNull().default(0),
    modelVersionId: uuid("model_version_id").references(() => forecastModelVersions.id, { onDelete: "set null" }),
    cutoffDate: text("cutoff_date").notNull(),
    forecastHorizon: integer("forecast_horizon").notNull().default(6),
    parametersJson: jsonb("parameters_json").notNull().default({}),
    resultId: uuid("result_id"),
    errorMessage: text("error_message"),
    createdByUid: text("created_by_uid").notNull(),
    startedAt: timestamp("started_at", { withTimezone: true }).defaultNow().notNull(),
    completedAt: timestamp("completed_at", { withTimezone: true }),
  },
  (t) => [index("fc_jobs_org_status_idx").on(t.organizationId, t.status)]
);

export const forecastTrainingRuns = pgTable("forecast_training_runs", {
  id: uuid("id").defaultRandom().primaryKey(),
  organizationId: uuid("organization_id")
    .references(() => organizations.id, { onDelete: "cascade" })
    .notNull(),
  modelVersionId: uuid("model_version_id")
    .references(() => forecastModelVersions.id, { onDelete: "cascade" })
    .notNull(),
  jobId: uuid("job_id").references(() => forecastJobs.id, { onDelete: "set null" }),
  trainingStart: text("training_start").notNull(),
  trainingEnd: text("training_end").notNull(),
  cutoffDate: text("cutoff_date").notNull(),
  sampleCount: integer("sample_count").notNull(),
  aic: numeric("aic", { precision: 18, scale: 6 }),
  bic: numeric("bic", { precision: 18, scale: 6 }),
  logLikelihood: numeric("log_likelihood", { precision: 18, scale: 6 }),
  stationarityPassed: boolean("stationarity_passed").notNull().default(true),
  cointegrationPassed: boolean("cointegration_passed").notNull().default(false),
  diagnosticsJson: jsonb("diagnostics_json").notNull().default({}),
  status: text("status").notNull().default("completed"),
  trainedByUid: text("trained_by_uid").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const forecastValidationRuns = pgTable("forecast_validation_runs", {
  id: uuid("id").defaultRandom().primaryKey(),
  organizationId: uuid("organization_id")
    .references(() => organizations.id, { onDelete: "cascade" })
    .notNull(),
  modelVersionId: uuid("model_version_id")
    .references(() => forecastModelVersions.id, { onDelete: "cascade" })
    .notNull(),
  trainingRunId: uuid("training_run_id").references(() => forecastTrainingRuns.id, { onDelete: "set null" }),
  validationMethod: text("validation_method").notNull().default("walk_forward"), // holdout | expanding_window | rolling_window | walk_forward | rolling_origin | vintage_aware
  benchmarkName: text("benchmark_name").notNull().default("RandomWalk"),
  validationStart: text("validation_start").notNull(),
  validationEnd: text("validation_end").notNull(),
  cutoffDate: text("cutoff_date").notNull(),
  evaluationCount: integer("evaluation_count").notNull(),
  beatsBenchmark: boolean("beats_benchmark").notNull().default(false),
  lookAheadLeakageChecked: boolean("look_ahead_leakage_checked").notNull().default(true),
  dieboldMarianoStat: numeric("diebold_mariano_stat", { precision: 12, scale: 6 }),
  dieboldMarianoPValue: numeric("diebold_mariano_p_value", { precision: 12, scale: 6 }),
  structuralBreakDetected: boolean("structural_break_detected").notNull().default(false),
  horizonBreakdownJson: jsonb("horizon_breakdown_json").notNull().default([]),
  residualDiagnosticsJson: jsonb("residual_diagnostics_json").notNull().default({}),
  validatedByUid: text("validated_by_uid").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const forecastMetrics = pgTable("forecast_metrics", {
  id: uuid("id").defaultRandom().primaryKey(),
  validationRunId: uuid("validation_run_id")
    .references(() => forecastValidationRuns.id, { onDelete: "cascade" })
    .notNull(),
  modelVersionId: uuid("model_version_id")
    .references(() => forecastModelVersions.id, { onDelete: "cascade" })
    .notNull(),
  horizonStep: integer("horizon_step").notNull().default(1),
  mae: numeric("mae", { precision: 20, scale: 6 }).notNull(),
  mse: numeric("mse", { precision: 24, scale: 6 }).notNull(),
  rmse: numeric("rmse", { precision: 20, scale: 6 }).notNull(),
  mape: numeric("mape", { precision: 12, scale: 6 }),
  smape: numeric("smape", { precision: 12, scale: 6 }).notNull(),
  mase: numeric("mase", { precision: 12, scale: 6 }).notNull(),
  rmsse: numeric("rmsse", { precision: 12, scale: 6 }).notNull(),
  meanForecastError: numeric("mean_forecast_error", { precision: 20, scale: 6 }).notNull(),
  forecastBias: numeric("forecast_bias", { precision: 20, scale: 6 }).notNull(),
  pinballLossP10: numeric("pinball_loss_p10", { precision: 20, scale: 6 }).notNull(),
  pinballLossP50: numeric("pinball_loss_p50", { precision: 20, scale: 6 }).notNull(),
  pinballLossP90: numeric("pinball_loss_p90", { precision: 20, scale: 6 }).notNull(),
  crps: numeric("crps", { precision: 20, scale: 6 }).notNull(),
  intervalCoveragePct: numeric("interval_coverage_pct", { precision: 8, scale: 3 }).notNull(),
  intervalWidth: numeric("interval_width", { precision: 20, scale: 6 }).notNull(),
  brierScore: numeric("brier_score", { precision: 10, scale: 6 }),
  baselineRmse: numeric("baseline_rmse", { precision: 20, scale: 6 }).notNull(),
  skillVsBaselinePct: numeric("skill_vs_baseline_pct", { precision: 10, scale: 4 }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const forecastResults = pgTable(
  "forecast_results",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id")
      .references(() => organizations.id, { onDelete: "cascade" })
      .notNull(),
    jobId: uuid("job_id").references(() => forecastJobs.id, { onDelete: "set null" }),
    modelVersionId: uuid("model_version_id")
      .references(() => forecastModelVersions.id, { onDelete: "cascade" })
      .notNull(),
    indicatorId: uuid("indicator_id")
      .references(() => economicIndicators.id, { onDelete: "cascade" })
      .notNull(),
    runGroupId: uuid("run_group_id").notNull(),
    stepHorizon: integer("step_horizon").notNull(),
    periodDate: text("period_date").notNull(),
    cutoffDate: text("cutoff_date").notNull(),
    modelVersionTag: text("model_version_tag").notNull(),
    frequency: text("frequency").notNull(),
    unit: text("unit").notNull(),
    recordType: text("record_type").notNull().default("forecast"), // forecast | fitted_in_sample | nowcast | scenario_input
    predictedValue: numeric("predicted_value", { precision: 20, scale: 6 }).notNull(),
    baselineValue: numeric("baseline_value", { precision: 20, scale: 6 }).notNull(),
    conditionalVolatility: numeric("conditional_volatility", { precision: 20, scale: 6 }),
    dataVintage: text("data_vintage").notNull().default("latest_release"),
    createdByUid: text("created_by_uid").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("fc_results_group_step_idx").on(t.runGroupId, t.stepHorizon)]
);

export const forecastResultIntervals = pgTable(
  "forecast_result_intervals",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    resultId: uuid("result_id")
      .references(() => forecastResults.id, { onDelete: "cascade" })
      .notNull(),
    runGroupId: uuid("run_group_id").notNull(),
    confidenceLevelPct: integer("confidence_level_pct").notNull(), // 50 | 80 | 95
    intervalMethod: text("interval_method").notNull(), // parametric_t | conformal_residual | garch_conditional | mcmc_posterior | bootstrap
    lowerBound: numeric("lower_bound", { precision: 20, scale: 6 }).notNull(),
    upperBound: numeric("upper_bound", { precision: 20, scale: 6 }).notNull(),
  },
  (t) => [index("fc_intervals_group_idx").on(t.runGroupId)]
);

export const forecastEnsembleRuns = pgTable("forecast_ensemble_runs", {
  id: uuid("id").defaultRandom().primaryKey(),
  organizationId: uuid("organization_id")
    .references(() => organizations.id, { onDelete: "cascade" })
    .notNull(),
  indicatorId: uuid("indicator_id")
    .references(() => economicIndicators.id, { onDelete: "cascade" })
    .notNull(),
  ensembleMethod: text("ensemble_method").notNull(), // simple_average | weighted_average | inverse_error | rolling_performance | stacking | bma
  forecastHorizon: integer("forecast_horizon").notNull(),
  cutoffDate: text("cutoff_date").notNull(),
  bestIndividualModelCode: text("best_individual_model_code").notNull(),
  ensembleRmse: numeric("ensemble_rmse", { precision: 20, scale: 6 }).notNull(),
  bestIndividualRmse: numeric("best_individual_rmse", { precision: 20, scale: 6 }).notNull(),
  diversityScore: numeric("diversity_score", { precision: 10, scale: 6 }).notNull(),
  combinedForecastJson: jsonb("combined_forecast_json").notNull(),
  validationNote: text("validation_note").notNull(),
  createdByUid: text("created_by_uid").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const forecastModelWeights = pgTable("forecast_model_weights", {
  id: uuid("id").defaultRandom().primaryKey(),
  ensembleRunId: uuid("ensemble_run_id")
    .references(() => forecastEnsembleRuns.id, { onDelete: "cascade" })
    .notNull(),
  modelVersionId: uuid("model_version_id")
    .references(() => forecastModelVersions.id, { onDelete: "set null" }),
  modelCode: text("model_code").notNull(),
  weight: numeric("weight", { precision: 10, scale: 6 }).notNull(),
  validationRmse: numeric("validation_rmse", { precision: 20, scale: 6 }).notNull(),
  contributionPct: numeric("contribution_pct", { precision: 10, scale: 4 }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const forecastNowcasts = pgTable(
  "forecast_nowcasts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id")
      .references(() => organizations.id, { onDelete: "cascade" })
      .notNull(),
    targetIndicatorId: uuid("target_indicator_id")
      .references(() => economicIndicators.id, { onDelete: "cascade" })
      .notNull(),
    method: text("method").notNull(), // bridge_equation | midas | dynamic_factor | kalman_state | bayesian_nowcast | mf_var
    targetPeriod: text("target_period").notNull(),
    cutoffDate: text("cutoff_date").notNull(),
    nowcastValue: numeric("nowcast_value", { precision: 20, scale: 6 }).notNull(),
    lower80: numeric("lower_80", { precision: 20, scale: 6 }).notNull(),
    upper80: numeric("upper_80", { precision: 20, scale: 6 }).notNull(),
    previousNowcastValue: numeric("previous_nowcast_value", { precision: 20, scale: 6 }),
    revisionDelta: numeric("revision_delta", { precision: 20, scale: 6 }),
    officialActualLabel: text("official_actual_label").notNull().default("NOWCAST_ESTIMASI_REALTIME"),
    availableDriversJson: jsonb("available_drivers_json").notNull(),
    unreleasedDriversJson: jsonb("unreleased_drivers_json").notNull(),
    driverContributionsJson: jsonb("driver_contributions_json").notNull(),
    releaseCalendarJson: jsonb("release_calendar_json").notNull(),
    createdByUid: text("created_by_uid").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("fc_nowcasts_org_period_idx").on(t.organizationId, t.targetPeriod)]
);

export const forecastApprovals = pgTable("forecast_approvals", {
  id: uuid("id").defaultRandom().primaryKey(),
  organizationId: uuid("organization_id")
    .references(() => organizations.id, { onDelete: "cascade" })
    .notNull(),
  modelVersionId: uuid("model_version_id")
    .references(() => forecastModelVersions.id, { onDelete: "cascade" })
    .notNull(),
  fromStage: text("from_stage").notNull(),
  toStage: text("to_stage").notNull(), // DRAFT | TRAINED | VALIDATED | APPROVED | DEPLOYED | MONITORING | RETIRED
  decision: text("decision").notNull(), // approved | rejected | promoted | retired | revalidation_requested
  rationale: text("rationale").notNull(),
  approverUid: text("approver_uid").notNull(),
  approverRole: text("approver_role").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const forecastMonitoring = pgTable("forecast_monitoring", {
  id: uuid("id").defaultRandom().primaryKey(),
  organizationId: uuid("organization_id")
    .references(() => organizations.id, { onDelete: "cascade" })
    .notNull(),
  modelVersionId: uuid("model_version_id")
    .references(() => forecastModelVersions.id, { onDelete: "cascade" })
    .notNull(),
  monitoringDate: text("monitoring_date").notNull(),
  rollingRmse: numeric("rolling_rmse", { precision: 20, scale: 6 }).notNull(),
  baselineValidationRmse: numeric("baseline_validation_rmse", { precision: 20, scale: 6 }).notNull(),
  rollingBias: numeric("rolling_bias", { precision: 20, scale: 6 }).notNull(),
  psiScore: numeric("psi_score", { precision: 10, scale: 4 }).notNull(),
  coverageRealizedPct: numeric("coverage_realized_pct", { precision: 8, scale: 3 }).notNull(),
  healthStatus: text("health_status").notNull().default("healthy"), // healthy | watch | drift_alert | retrain_required
  detailsJson: jsonb("details_json").notNull().default({}),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const forecastDriftEvents = pgTable("forecast_drift_events", {
  id: uuid("id").defaultRandom().primaryKey(),
  organizationId: uuid("organization_id")
    .references(() => organizations.id, { onDelete: "cascade" })
    .notNull(),
  modelVersionId: uuid("model_version_id")
    .references(() => forecastModelVersions.id, { onDelete: "cascade" })
    .notNull(),
  driftType: text("drift_type").notNull(), // error_spike | data_distribution_psi | residual_bias | structural_break | coverage_collapse
  severity: text("severity").notNull().default("warning"), // info | warning | critical
  metricObserved: numeric("metric_observed", { precision: 14, scale: 6 }).notNull(),
  thresholdLimit: numeric("threshold_limit", { precision: 14, scale: 6 }).notNull(),
  description: text("description").notNull(),
  revalidationTriggered: boolean("revalidation_triggered").notNull().default(false),
  resolvedAt: timestamp("resolved_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const forecastNarratives = pgTable("forecast_narratives", {
  id: uuid("id").defaultRandom().primaryKey(),
  organizationId: uuid("organization_id")
    .references(() => organizations.id, { onDelete: "cascade" })
    .notNull(),
  runGroupId: uuid("run_group_id").notNull(),
  modelVersionId: uuid("model_version_id")
    .references(() => forecastModelVersions.id, { onDelete: "cascade" })
    .notNull(),
  analysisLevel: text("analysis_level").notNull().default("4_level_full"),
  language: text("language").notNull().default("id"),
  aiModelVersion: text("ai_model_version").notNull().default("deterministic+gemini-4-hydrogen"),
  validationStatus: text("validation_status").notNull().default("evidence_verified"),
  fourLevelsJson: jsonb("four_levels_json").notNull(),
  sixteenSectionsJson: jsonb("sixteen_sections_json").notNull(),
  evidenceReferencesJson: jsonb("evidence_references_json").notNull(),
  epistemicBoundaryJson: jsonb("epistemic_boundary_json").notNull(),
  createdByUid: text("created_by_uid").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const forecastRecommendations = pgTable("forecast_recommendations", {
  id: uuid("id").defaultRandom().primaryKey(),
  organizationId: uuid("organization_id")
    .references(() => organizations.id, { onDelete: "cascade" })
    .notNull(),
  narrativeId: uuid("narrative_id")
    .references(() => forecastNarratives.id, { onDelete: "cascade" })
    .notNull(),
  runGroupId: uuid("run_group_id").notNull(),
  domainChannel: text("domain_channel").notNull(), // budget | procurement | inventory | pricing | fx_hedging | cash_flow | capex | debt
  actionTitle: text("action_title").notNull(),
  rationale: text("rationale").notNull(),
  supportingDataText: text("supporting_data_text").notNull(),
  expectedImpactText: text("expected_impact_text").notNull(),
  riskOfActionText: text("risk_of_action_text").notNull(),
  priority: text("priority").notNull().default("high"), // critical | high | medium | low
  timeHorizon: text("time_horizon").notNull(),
  ownerRole: text("owner_role").notNull(),
  kpiMetric: text("kpi_metric").notNull(),
  reassessmentTrigger: text("reassessment_trigger").notNull(),
  approvalStatus: text("approval_status").notNull().default("advisory_pending"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const forecastAuditLogs = pgTable(
  "forecast_audit_logs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id")
      .references(() => organizations.id, { onDelete: "cascade" })
      .notNull(),
    entityType: text("entity_type").notNull(),
    entityId: text("entity_id").notNull(),
    action: text("action").notNull(),
    actorUid: text("actor_uid").notNull(),
    actorRole: text("actor_role").notNull(),
    payloadJson: jsonb("payload_json").notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("fc_audit_org_created_idx").on(t.organizationId, t.createdAt)]
);

// ============================================================================
// RELATIONS
// ============================================================================

export const organizationsRelations = relations(organizations, ({ many }) => ({
  companies: many(companies),
  users: many(users),
}));

export const companiesRelations = relations(companies, ({ one, many }) => ({
  organization: one(organizations, {
    fields: [companies.organizationId],
    references: [organizations.id],
  }),
  glSnapshots: many(glSnapshots),
  exposure: one(companyEconomicExposures, {
    fields: [companies.id],
    references: [companyEconomicExposures.companyId],
  }),
}));

export const economicIndicatorsRelations = relations(economicIndicators, ({ many }) => ({
  observations: many(economicObservations),
}));

export const economicObservationsRelations = relations(economicObservations, ({ one }) => ({
  indicator: one(economicIndicators, {
    fields: [economicObservations.indicatorId],
    references: [economicIndicators.id],
  }),
}));
