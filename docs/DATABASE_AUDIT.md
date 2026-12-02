# DATABASE_AUDIT.md
**Phase:** PHASE 0 – Repository Audit  

## 1. Existing Database & Migrations Audit
- **Existing SQL Migrations:** Tidak ditemukan (`0` file `.sql`).
- **Existing ORM / Client:** Tidak ada (`drizzle`, `prisma`, `@supabase/supabase-js`, `pg`, `firebase` tidak terpasang).
- **Existing RLS Policies:** Tidak ditemukan.
- **Existing Shared Enterprise Tables (`organizations`, `companies`, `profiles`, `memberships`, `roles`):** Belum ada di repository.
- **Existing Finance OS Tables (GL, COA, Budget, Treasury, AP/AR, Inventory):** Belum ada di repository (**NEEDS VERIFICATION** apakah ada database eksternal yang akan dihubungkan).

## 2. Database Design Readiness & Rules Compliance
Untuk memenuhi Master Prompt Section 7 & 8:
- Wajib menggunakan `UUID` primary keys (`gen_random_uuid()`), foreign keys eksplisit, `NUMERIC(20,6)` untuk nilai finansial/ekonomi presisi tinggi (hindari `FLOAT` untuk akuntansi), `TIMESTAMPTZ` UTC, soft deletion (`deleted_at`), revision/vintage tracking, dan `organization_id` / `company_id` isolation.
- Domain schema terbagi dalam 10 modul migration bertahap:
  1. **001_shared_enterprise:** `organizations`, `companies`, `profiles`, `roles`, `permissions`, `memberships`, `audit_logs`
  2. **002_economic_master:** `economic_regions`, `economic_countries`, `economic_categories`, `economic_units`, `economic_frequencies`, `economic_sources`, `economic_indicators`
  3. **003_economic_observations:** `economic_data_vintages`, `economic_observations`, `economic_revisions`, `economic_consensus`, `economic_market_prices`, `economic_sync_logs`
  4. **004_economic_analytics:** `economic_calculations`, `economic_correlations`, `economic_regimes`, `economic_events`, `economic_sensitivities`
  5. **005_forecasting:** `forecast_models`, `forecast_model_versions`, `forecast_runs`, `economic_forecasts`, `forecast_backtests`, `forecast_metrics`
  6. **006_scenarios:** `economic_scenarios`, `scenario_variables`, `scenario_assumptions`, `scenario_runs`, `scenario_results`
  7. **007_finance_os_and_impact:** `coa_accounts`, `gl_entries_snapshot`, `company_budgets`, `company_economic_exposures`, `economic_driver_mappings`, `transmission_rules`, `financial_impact_models`, `financial_impact_results`
  8. **008_risk_governance:** `macro_risk_assessments`, `economic_alerts`, `risk_register`, `economic_action_plans`
  9. **009_ai_orchestration:** `ai_model_configurations`, `ai_agent_registry`, `ai_agent_tasks`, `ai_insights`, `ai_evidence`, `ai_audit_logs`
  10. **010_reporting_notifications:** `report_templates`, `economic_reports`, `report_jobs`, `report_exports`, `notifications`, `alert_subscriptions`
