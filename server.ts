import "dotenv/config";
import express from "express";
import path from "path";
import { and, desc, eq, gte } from "drizzle-orm";
import { z } from "zod";
import { checkDatabaseHealth, createPool, db } from "./src/db/index.ts";
import {
  aiAgentRuns,
  analysisMethodology,
  analyticsJobLogs,
  analyticsJobs,
  auditLogs,
  companies,
  companyEconomicExposures,
  economicAlerts,
  economicCalculations,
  economicCorrelationResults,
  economicCountries,
  economicCurrencies,
  economicCycleAssessments,
  economicDataIngestionJobs,
  economicDataVintages,
  economicEvents,
  economicEventStudies,
  economicForecasts,
  economicIndicatorCalculations,
  economicIndicators,
  economicMeasurementUnits,
  economicObservations,
  economicRegimeResults,
  economicRegressionResults,
  economicReports,
  economicRevisions,
  economicScenarios,
  economicSources,
  economicStatisticalResults,
  economicStructuralBreaks,
  economicSyncLogs,
  financialImpactRuns,
  forecastModels,
  forecastRuns,
  forecastApprovals,
  forecastAuditLogs,
  forecastDriftEvents,
  forecastEnsembleRuns,
  forecastJobs,
  forecastMetrics,
  forecastModelVersions,
  forecastMonitoring,
  forecastNarratives,
  forecastNowcasts,
  forecastTrainingRuns,
  forecastValidationRuns,
  glSnapshots,
  narrativeAnalyses,
  organizations,
  researchEvidence,
  researchHypotheses,
  researchNotes,
  researchProjects,
  researchReports,
  riskRegister,
  userPreferences,
  users,
} from "./src/db/schema.ts";
import { validateObservationBatch } from "./src/engines/dataQualityEngine.ts";
import {
  calcAnnualizedVolatility,
  calcCompanyInflationIndex,
  calcEconomicSurprise,
  calcFxReturn,
  calcInflationMoM,
  calcInflationYoY,
  calcPearsonCorrelation,
  calcRealInterestRate,
  classifyEconomicRegime,
} from "./src/engines/economicCalculations.ts";
import { calculateMacroToFinancialImpact } from "./src/engines/financialImpactEngine.ts";
import { ForecastFamily, runForecastEngine } from "./src/engines/forecastingEngine.ts";
import {
  INDICATOR_CLASSIFICATIONS,
  convertFxCurrency,
  convertMeasurementUnit,
} from "./src/engines/masterDataEngine.ts";
import {
  SCENARIO_PRESETS,
  computeReverseStressThresholds,
  runMonteCarloStressTest,
} from "./src/engines/scenarioEngine.ts";
import { ROLES, ROLE_PERMISSIONS } from "./src/lib/rbac.ts";
import { AuthRequest, requireAuth, requirePermission } from "./src/middleware/auth.ts";
import { runMultiAgentAnalysis } from "./src/services/aiOrchestrator.ts";
import { syncOfficialSource } from "./src/services/connectors.ts";
import {
  getAllMacroHubsSummary,
  getCentralBankRssFeed,
  getExternalVulnerabilityBundle,
  getG20AseanMacroScorecard,
  getGlobalWorldMapData,
  getImfOecdLiveOutlook,
  getMacroHubDossier,
  getMacroOsIntelligenceBundle,
  getVerifiedDataSourceRegistry,
  getYieldCurveAndCommodityLive,
  runCustomTaylorAndDsa,
  runMacroOsSimulation,
  WorldMapMetric,
} from "./src/services/macroOsService.ts";
import {
  getDataQualityDashboard,
  runDataQualityEvaluation,
} from "./src/services/dataQualityService.ts";
import {
  executeDevCenterCommand,
  generateSectionMReport,
  getRegistryDashboardData,
  reconcileAllModules,
  runModuleAudit,
  runRealVitestSuite,
} from "./src/services/moduleRegistryService.ts";
import { ensureSeedData } from "./src/services/seed.ts";
import { Phase3ModuleId } from "./src/engines/phase3DomainAnalytics.ts";
import {
  getPhase3ModuleIntelligence,
  listPhase3ModulesOverview,
} from "./src/services/phase3IntelligenceService.ts";
import {
  createOrUpdateCustomIndicator,
  ensurePhase4SeedData,
  executeCorrelationAnalysis,
  executeCycleAnalysis,
  executeEventStudyAnalysis,
  executeIndicatorCalculation,
  executeRegimeDetection,
  executeRegressionAnalysis,
  executeStatisticalAnalysis,
  getCrossCountryComparisonReport,
  getIndustryResearchReport,
  getPhase4AnalyticsOverview,
  listCustomIndicators,
  loadAllSeriesByCode,
} from "./src/services/phase4AnalyticsService.ts";
import { P401Method, RegressionFamily } from "./src/engines/phase4CalculationStatsEngine.ts";
import { EventStudyMethod, NormalizationMode, RegimeDomain, RegimeMethod } from "./src/engines/phase4MacroResearchEngine.ts";
import { generatePhase4FiveLevelNarrative } from "./src/engines/phase4NarrativeFinancialEngine.ts";
import {
  BenchmarkType,
  PHASE5_FORMULA_INVENTORY,
  ValidationSplitMethod,
} from "./src/engines/phase5FormulaRegistry.ts";
import { EnsembleMethod, NowcastMethod } from "./src/engines/phase5MlDlEnsembleNowcastEngine.ts";
import { ModelLifecycleStage, PHASE5_MULTI_AGENT_CONTRACTS } from "./src/engines/phase5NarrativeGovernanceEngine.ts";
import {
  createRegisteredModel,
  ensurePhase5SeedData,
  executeEnsembleRun,
  executeForecastPipeline,
  executeNowcastRun,
  getForecastResultDetail,
  getPhase5OverviewAndRegistry,
  runSpecializedEconometricLab,
  trainRegisteredModelVersion,
  transitionModelGovernanceStage,
  validateRegisteredModelVersion,
} from "./src/services/phase5ForecastingService.ts";

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.set("trust proxy", 1);

app.use((req, res, next) => {
  const origin = req.headers.origin;
  res.setHeader("Access-Control-Allow-Origin", origin || "*");
  res.setHeader("Vary", "Origin");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,PUT,PATCH,DELETE,OPTIONS");
  res.setHeader(
    "Access-Control-Allow-Headers",
    "Content-Type, Authorization, Idempotency-Key, X-Requested-With"
  );
  if (req.method === "OPTIONS") {
    return res.status(204).end();
  }
  return next();
});

app.use(express.json({ limit: "2mb" }));

async function writeAudit(
  req: AuthRequest,
  action: string,
  entityType: string,
  entityId?: string,
  payload?: unknown
) {
  if (!req.dbUser) return;
  try {
    await db.insert(auditLogs).values({
      organizationId: req.dbUser.organizationId,
      companyId: req.dbUser.activeCompanyId,
      actorUid: req.dbUser.uid,
      actorRole: req.dbUser.role,
      action,
      entityType,
      entityId: entityId ?? null,
      payload: payload ?? null,
    });
  } catch (err) {
    console.error("Audit log insert failed:", err);
  }
}


// Public network & backend health probes
const handleHealthCheck = async (req: express.Request, res: express.Response) => {
  const dbHealth = await checkDatabaseHealth(3000);
  const aiConfigured = Boolean(
    process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== "MY_GEMINI_API_KEY"
  );
  const overallStatus = dbHealth.connected ? "ok" : "degraded";
  const strictMode = req.query.strict === "1" || req.query.strict === "true";

  res.status(strictMode && !dbHealth.connected ? 503 : 200).json({
    status: overallStatus,
    service: "Economic Intelligence & Macro Analysis OS",
    platform: process.env.VERCEL ? "vercel-serverless" : "node-express",
    environment: process.env.VERCEL_ENV || process.env.NODE_ENV || "development",
    timestamp: new Date().toISOString(),
    network: {
      cors: "enabled",
      trustProxy: true,
      protocol: req.protocol,
      host: req.get("host") ?? null,
    },
    database: dbHealth,
    services: {
      backend: "ready",
      auth: "public",
      ai: aiConfigured ? "configured" : "deterministic-fallback",
    },
    endpoints: {
      health: "/api/v1/health",
      healthAlias: "/api/health",
      ping: "/api/v1/ping",
      bootstrap: "/api/v1/bootstrap",
      openapi: "/api/v1/openapi.json",
      indicators: "/api/v1/indicators",
      analytics: "/api/v1/economic-analytics/overview",
      forecast: "/api/economic-forecast/models",
    },
  });
};

app.get("/health", handleHealthCheck);
app.get("/api/health", handleHealthCheck);
app.get("/api/v1/health", handleHealthCheck);
app.get("/api/v1/ping", (_req, res) => {
  res.json({ ok: true, pong: new Date().toISOString() });
});

// Authenticated bootstrap & workspace context
app.get("/api/v1/bootstrap", requireAuth, async (req: AuthRequest, res) => {
  try {
    await ensureSeedData();
    const user = req.dbUser!;
    const allCompanies = await db.select().from(companies);
    const activeCompany =
      allCompanies.find((c) => c.id === user.activeCompanyId) ?? allCompanies[0] ?? null;

    const [prefs] = await db
      .select()
      .from(userPreferences)
      .where(eq(userPreferences.userUid, user.uid))
      .limit(1);

    res.json({
      user: {
        ...user,
        activeCompanyId: activeCompany?.id ?? null,
        permissions: ROLE_PERMISSIONS[user.role as keyof typeof ROLE_PERMISSIONS] ?? [],
      },
      companies: allCompanies,
      activeCompany,
      preferences: prefs ?? { watchlistCodes: ["IDN_CPI_YOY", "IDN_BI_RATE", "FX_USD_IDR", "IDN_GDP_YOY"], dashboardConfig: {} },
      availableRoles: ROLES,
    });
  } catch (err) {
    console.error("Bootstrap error:", err);
    res.status(500).json({ error: "Failed to initialize workspace." });
  }
});

// Switch active company / language / role (admin)
app.patch("/api/v1/auth/context", requireAuth, async (req: AuthRequest, res) => {
  try {
    const schema = z.object({
      activeCompanyId: z.string().uuid().optional(),
      preferredLanguage: z.enum(["id", "en"]).optional(),
      role: z.enum(ROLES).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: "Invalid context payload." });
    }

    const updates: Partial<typeof users.$inferInsert> = { updatedAt: new Date() };
    if (parsed.data.activeCompanyId) updates.activeCompanyId = parsed.data.activeCompanyId;
    if (parsed.data.preferredLanguage) updates.preferredLanguage = parsed.data.preferredLanguage;
    if (parsed.data.role) {
      const currentPermissions =
        ROLE_PERMISSIONS[req.dbUser!.role as keyof typeof ROLE_PERMISSIONS] ?? [];
      const requestedPermissions =
        ROLE_PERMISSIONS[parsed.data.role as keyof typeof ROLE_PERMISSIONS] ?? [];
      if (
        (parsed.data.role === "Super Admin" && req.dbUser!.role !== "Super Admin") ||
        requestedPermissions.some((permission) => !currentPermissions.includes(permission))
      ) {
        return res.status(403).json({ error: "You cannot assign yourself additional permissions." });
      }
      updates.role = parsed.data.role;
    }

    const [updated] = await db
      .update(users)
      .set(updates)
      .where(eq(users.uid, req.dbUser!.uid))
      .returning();

    await writeAudit(req, "UPDATE_CONTEXT", "user", updated.id, parsed.data);
    res.json({
      ...updated,
      permissions: ROLE_PERMISSIONS[updated.role as keyof typeof ROLE_PERMISSIONS] ?? [],
    });
  } catch (err) {
    console.error("Update context error:", err);
    res.status(500).json({ error: "Failed to update workspace context." });
  }
});

// Module 01: Indicators & Observations + Incremental Sync
app.get("/api/v1/indicators", requireAuth, async (req: AuthRequest, res) => {
  try {
    await ensureSeedData();
    const category = typeof req.query.category === "string" ? req.query.category : undefined;
    const country = typeof req.query.country === "string" ? req.query.country : undefined;

    const allIndicators = await db.select().from(economicIndicators);
    const filtered = allIndicators.filter((ind) => {
      if (category && category !== "ALL" && ind.category !== category) return false;
      if (country && country !== "ALL" && ind.countryCode !== country) return false;
      return true;
    });

    // Attach latest 2 observations for KPI cards
    const enriched = await Promise.all(
      filtered.map(async (ind) => {
        const latestObs = await db
          .select()
          .from(economicObservations)
          .where(eq(economicObservations.indicatorId, ind.id))
          .orderBy(desc(economicObservations.observationDate))
          .limit(24);
        const latest = latestObs[0] ?? null;
        const previous = latestObs[1] ?? null;
        const val = latest ? Number(latest.value) : null;
        const prevVal = previous ? Number(previous.value) : null;
        const delta = val !== null && prevVal !== null ? val - prevVal : null;
        const surprise =
          latest && latest.consensusValue !== null
            ? calcEconomicSurprise(Number(latest.value), Number(latest.consensusValue), latest.observationDate).output
            : null;
        return {
          ...ind,
          latestValue: val,
          previousValue: prevVal,
          latestDate: latest?.observationDate ?? null,
          delta,
          surprise,
          sparkline: [...latestObs].reverse().map((o) => ({ date: o.observationDate, value: Number(o.value) })),
        };
      })
    );

    res.json({ indicators: enriched, serverCursor: new Date().toISOString() });
  } catch (err) {
    console.error("Fetch indicators error:", err);
    res.status(500).json({ error: "Failed to load economic indicators." });
  }
});

app.get("/api/v1/indicators/:code/observations", requireAuth, async (req: AuthRequest, res) => {
  try {
    const code = String(req.params.code);
    const [ind] = await db
      .select()
      .from(economicIndicators)
      .where(eq(economicIndicators.code, code))
      .limit(1);
    if (!ind) return res.status(404).json({ error: "Indicator not found." });

    const obs = await db
      .select()
      .from(economicObservations)
      .where(eq(economicObservations.indicatorId, ind.id))
      .orderBy(economicObservations.observationDate);

    const revisions = await db
      .select()
      .from(economicRevisions)
      .orderBy(desc(economicRevisions.revisedAt))
      .limit(20);

    res.json({
      indicator: ind,
      observations: obs.map((o) => ({
        ...o,
        value: Number(o.value),
        consensusValue: o.consensusValue ? Number(o.consensusValue) : null,
        previousValue: o.previousValue ? Number(o.previousValue) : null,
      })),
      revisions,
    });
  } catch (err) {
    console.error("Fetch observations error:", err);
    res.status(500).json({ error: "Failed to fetch indicator observations." });
  }
});

// Incremental Sync endpoint for Local IndexedDB
app.get("/api/v1/sync/incremental", requireAuth, async (req: AuthRequest, res) => {
  try {
    const sinceParam = typeof req.query.since === "string" ? req.query.since : null;
    const sinceDate = sinceParam ? new Date(sinceParam) : new Date(0);
    const validSince = Number.isNaN(sinceDate.getTime()) ? new Date(0) : sinceDate;

    const indicators = await db.select().from(economicIndicators);
    const updatedObs = await db
      .select()
      .from(economicObservations)
      .where(gte(economicObservations.updatedAt, validSince))
      .limit(1500);

    const [prefs] = await db
      .select()
      .from(userPreferences)
      .where(eq(userPreferences.userUid, req.dbUser!.uid))
      .limit(1);

    res.json({
      cursor: new Date().toISOString(),
      indicators,
      observations: updatedObs.map((o) => ({
        ...o,
        value: Number(o.value),
        consensusValue: o.consensusValue ? Number(o.consensusValue) : null,
      })),
      preferences: prefs ?? null,
    });
  } catch (err) {
    console.error("Incremental sync error:", err);
    res.status(500).json({ error: "Synchronization failed." });
  }
});

// Create/Revise observation (Manual entry or CSV/XLSX batch with Phase 2 validation, vintage & job logging)
app.post(
  "/api/v1/observations/ingest",
  requireAuth,
  requirePermission("upload_observations"),
  async (req: AuthRequest, res) => {
    const startedAt = new Date();
    try {
      const schema = z.object({
        indicatorCode: z.string().min(2),
        jobType: z.enum(["manual", "csv_import", "xlsx_import", "backfill"]).default("manual"),
        rows: z
          .array(
            z.object({
              observationDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
              value: z.number().finite(),
              consensusValue: z.number().finite().optional(),
              publicationDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
              sourceAttribution: z.string().min(2).default("Manual Verified Upload"),
              reason: z.string().optional(),
            })
          )
          .min(1)
          .max(500),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: "Invalid observation payload. Date must be YYYY-MM-DD." });
      }

      const [ind] = await db
        .select()
        .from(economicIndicators)
        .where(eq(economicIndicators.code, parsed.data.indicatorCode))
        .limit(1);
      if (!ind) return res.status(404).json({ error: "Indicator code not found." });

      const histObs = await db
        .select()
        .from(economicObservations)
        .where(eq(economicObservations.indicatorId, ind.id));

      const validation = validateObservationBatch(
        parsed.data.rows,
        histObs.map((h) => Number(h.value)),
        { unit: ind.unit, category: ind.category }
      );

      const [vintage] = await db
        .insert(economicDataVintages)
        .values({
          vintageLabel: `${ind.code}-${new Date().toISOString().slice(0, 10)}`,
          sourceCode: ind.sourceCode,
          notes: `Ingestion (${parsed.data.jobType}) by ${req.dbUser!.email}`,
        })
        .returning();

      let insertedCount = 0;
      let revisedCount = 0;
      const logs: string[] = [
        `[${startedAt.toISOString()}] EXTRACT=${parsed.data.rows.length}, VALIDATED=${validation.validRows.length}, REJECTED=${validation.rejectedCount}, OUTLIERS=${validation.outlierCount}`,
      ];

      for (const row of validation.validRows) {
        const existing = await db
          .select()
          .from(economicObservations)
          .where(
            and(
              eq(economicObservations.indicatorId, ind.id),
              eq(economicObservations.observationDate, row.observationDate)
            )
          )
          .limit(1);

        if (existing.length > 0) {
          const oldVal = existing[0].value;
          const newVal = row.value.toFixed(6);
          if (oldVal !== newVal) {
            await db.insert(economicRevisions).values({
              observationId: existing[0].id,
              oldValue: oldVal,
              newValue: newVal,
              reason: row.reason ?? "Data revision via Economic Data Center",
              revisedByUid: req.dbUser!.uid,
            });
            await db
              .update(economicObservations)
              .set({
                value: newVal,
                consensusValue:
                  row.consensusValue !== undefined
                    ? row.consensusValue.toFixed(6)
                    : existing[0].consensusValue,
                previousValue: oldVal,
                isRevised: true,
                revisionNumber: existing[0].revisionNumber + 1,
                validationStatus: row.validationStatus,
                publicationDate: row.publicationDate,
                vintageDate: new Date().toISOString().slice(0, 10),
                vintageId: vintage.id,
                sourceAttribution: row.sourceAttribution,
                updatedAt: new Date(),
              })
              .where(eq(economicObservations.id, existing[0].id));
            revisedCount++;
          }
        } else {
          await db.insert(economicObservations).values({
            indicatorId: ind.id,
            observationDate: row.observationDate,
            periodStart: row.observationDate,
            periodEnd: row.observationDate,
            publicationDate: row.publicationDate,
            vintageDate: new Date().toISOString().slice(0, 10),
            validationStatus: row.validationStatus,
            value: row.value.toFixed(6),
            consensusValue: row.consensusValue !== undefined ? row.consensusValue.toFixed(6) : null,
            qualityStatus: row.isOutlier ? "provisional" : "verified",
            sourceAttribution: row.sourceAttribution,
            vintageId: vintage.id,
          });
          insertedCount++;
        }
      }

      await db.insert(economicDataIngestionJobs).values({
        sourceCode: ind.sourceCode,
        jobType: parsed.data.jobType,
        status: validation.rejectedCount > 0 && validation.validRows.length === 0 ? "failed" : "completed",
        recordsFetched: parsed.data.rows.length,
        recordsInserted: insertedCount,
        recordsUpdated: revisedCount,
        recordsRejected: validation.rejectedCount,
        errorCount: validation.rejectedCount,
        retryCount: 0,
        executionLogs: logs,
        triggeredByUid: req.dbUser!.uid,
        startedAt,
        completedAt: new Date(),
      });

      await runDataQualityEvaluation(ind.code);
      await writeAudit(req, "INGEST_OBSERVATIONS", "economic_observations", ind.code, {
        insertedCount,
        revisedCount,
        rejectedCount: validation.rejectedCount,
        outlierCount: validation.outlierCount,
      });

      res.json({
        status: "ok",
        insertedCount,
        revisedCount,
        rejectedCount: validation.rejectedCount,
        outlierCount: validation.outlierCount,
        rejectedRows: validation.rejectedRows,
      });
    } catch (err) {
      console.error("Ingest observations error:", err);
      res.status(500).json({ error: "Failed to ingest observations." });
    }
  }
);

// Data Sources & External Connector Sync
app.get("/api/v1/sources", requireAuth, async (_req: AuthRequest, res) => {
  try {
    await ensureSeedData();
    const sources = await db.select().from(economicSources);
    const logs = await db
      .select()
      .from(economicSyncLogs)
      .orderBy(desc(economicSyncLogs.startedAt))
      .limit(20);
    res.json({ sources, logs });
  } catch (err) {
    console.error("Sources fetch error:", err);
    res.status(500).json({ error: "Failed to fetch data sources." });
  }
});

app.patch(
  "/api/v1/sources/:code",
  requireAuth,
  requirePermission("manage_data_sources"),
  async (req: AuthRequest, res) => {
    try {
      const code = String(req.params.code);
      const schema = z.object({
        enabled: z.boolean().optional(),
        refreshSchedule: z.enum(["daily", "weekly", "monthly", "quarterly"]).optional(),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) return res.status(400).json({ error: "Invalid source config payload." });

      const [updated] = await db
        .update(economicSources)
        .set({
          ...(parsed.data.enabled !== undefined ? { enabled: parsed.data.enabled } : {}),
          ...(parsed.data.refreshSchedule ? { refreshSchedule: parsed.data.refreshSchedule } : {}),
        })
        .where(eq(economicSources.code, code))
        .returning();
      if (!updated) return res.status(404).json({ error: "Source not found." });

      await writeAudit(req, "UPDATE_DATA_SOURCE", "economic_sources", code, parsed.data);
      res.json({ source: updated });
    } catch (err) {
      console.error("Update source error:", err);
      res.status(500).json({ error: "Failed to update source configuration." });
    }
  }
);

app.post(
  "/api/v1/sources/:code/sync",
  requireAuth,
  requirePermission("manage_data_sources"),
  async (req: AuthRequest, res) => {
    try {
      const code = String(req.params.code);
      const result = await syncOfficialSource(code, req.dbUser!.uid);
      await writeAudit(req, "SYNC_DATA_SOURCE", "economic_sources", code, result);
      res.json(result);
    } catch (err) {
      console.error("Connector sync error:", err);
      res.status(500).json({ error: "Failed to synchronize external connector." });
    }
  }
);

// Centralized Analytics Calculation Endpoint (Modules 02-09)
app.get("/api/v1/analytics/overview", requireAuth, async (req: AuthRequest, res) => {
  try {
    await ensureSeedData();
    const indicators = await db.select().from(economicIndicators);
    const obsByCode: Record<string, Array<{ date: string; value: number }>> = {};

    for (const ind of indicators) {
      const rows = await db
        .select()
        .from(economicObservations)
        .where(eq(economicObservations.indicatorId, ind.id))
        .orderBy(economicObservations.observationDate);
      obsByCode[ind.code] = rows.map((r) => ({ date: r.observationDate, value: Number(r.value) }));
    }

    const latestOf = (code: string) => {
      const arr = obsByCode[code] ?? [];
      return arr[arr.length - 1] ?? { date: "N/A", value: 0 };
    };
    const prevOf = (code: string) => {
      const arr = obsByCode[code] ?? [];
      return arr[arr.length - 2] ?? arr[arr.length - 1] ?? { date: "N/A", value: 0 };
    };

    const biRate = latestOf("IDN_BI_RATE");
    const cpi = latestOf("IDN_CPI_YOY");
    const gdp = latestOf("IDN_GDP_YOY");
    const usdIdr = latestOf("FX_USD_IDR");
    const prevUsdIdr = prevOf("FX_USD_IDR");

    const realBiRate = calcRealInterestRate(biRate.value, cpi.value, biRate.date);
    const regime = classifyEconomicRegime(gdp.value, cpi.value, gdp.date);
    const fxReturn = calcFxReturn(usdIdr.value, prevUsdIdr.value, usdIdr.date);
    const fxVolatility = calcAnnualizedVolatility(
      (obsByCode["FX_USD_IDR"] ?? []).map((p) => p.value),
      12,
      usdIdr.date
    );
    const brentVolatility = calcAnnualizedVolatility(
      (obsByCode["CMDTY_BRENT"] ?? []).map((p) => p.value),
      12,
      latestOf("CMDTY_BRENT").date
    );

    const companyInflation = calcCompanyInflationIndex(
      [
        { name: "PPI Produsen", weightPct: 35, inflationPct: latestOf("IDN_PPI_YOY").value },
        { name: "Energi & Logistik", weightPct: 25, inflationPct: Math.max(0, (latestOf("CMDTY_BRENT").value / 72 - 1) * 100) },
        { name: "Upah Industri", weightPct: 25, inflationPct: latestOf("IDN_WAGE_GROWTH").value },
        { name: "CPI Inti", weightPct: 15, inflationPct: latestOf("IDN_CORE_CPI_YOY").value },
      ],
      cpi.date
    );

    // Build 5x5 Macro Correlation Matrix
    const corrCodes = ["IDN_CPI_YOY", "IDN_BI_RATE", "FX_USD_IDR", "CMDTY_BRENT", "IDN_PMI_MFG"];
    const correlationMatrix: Array<{ x: string; y: string; value: number }> = [];
    for (const c1 of corrCodes) {
      for (const c2 of corrCodes) {
        const s1 = (obsByCode[c1] ?? []).map((p) => p.value);
        const s2 = (obsByCode[c2] ?? []).map((p) => p.value);
        const res = calcPearsonCorrelation(s1, s2, "24M");
        correlationMatrix.push({ x: c1, y: c2, value: res.output });
      }
    }

    // Example YoY & MoM formula results on CPI index proxy
    const cpiSeries = obsByCode["IDN_CPI_YOY"] ?? [];
    const cpiMoMDelta =
      cpiSeries.length >= 2
        ? calcInflationMoM(100 + cpiSeries[cpiSeries.length - 1].value, 100 + cpiSeries[cpiSeries.length - 2].value, cpi.date)
        : calcInflationYoY(100, 100, "N/A");

    // Persist trace record asynchronously-safe
    await db.insert(economicCalculations).values({
      indicatorCode: "IDN_REAL_BI_RATE",
      formulaName: realBiRate.formulaName,
      formulaExpression: realBiRate.formulaExpression,
      methodology: realBiRate.methodology,
      version: realBiRate.version,
      period: realBiRate.period,
      unit: realBiRate.unit,
      inputSnapshot: realBiRate.inputs,
      outputValue: realBiRate.output.toFixed(6),
      validationStatus: realBiRate.validationStatus,
    });

    res.json({
      seriesByCode: obsByCode,
      calculations: {
        realBiRate,
        regime,
        fxReturn,
        fxVolatility,
        brentVolatility,
        companyInflation,
        cpiMoMDelta,
      },
      correlationMatrix,
      correlationCodes: corrCodes,
    });
  } catch (err) {
    console.error("Analytics overview error:", err);
    res.status(500).json({ error: "Failed to compute economic analytics." });
  }
});

// Module 10: Forecasting & Nowcasting
app.get("/api/v1/forecasts/models", requireAuth, async (_req: AuthRequest, res) => {
  try {
    await ensureSeedData();
    const models = await db.select().from(forecastModels);
    const recentRuns = await db
      .select()
      .from(forecastRuns)
      .orderBy(desc(forecastRuns.createdAt))
      .limit(15);
    res.json({ models, recentRuns });
  } catch (err) {
    console.error("Forecast models error:", err);
    res.status(500).json({ error: "Failed to load forecast models." });
  }
});

app.post(
  "/api/v1/forecasts/run",
  requireAuth,
  requirePermission("run_forecast"),
  async (req: AuthRequest, res) => {
    try {
      const schema = z.object({
        indicatorCode: z.string().min(2),
        modelCode: z.enum(["ARIMA", "SARIMA", "VAR", "GARCH", "StateSpace", "ML_Ridge", "Ensemble"]).default("Ensemble"),
        horizonSteps: z.number().int().min(1).max(24).default(6),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: "Invalid forecast parameters." });
      }

      const [ind] = await db
        .select()
        .from(economicIndicators)
        .where(eq(economicIndicators.code, parsed.data.indicatorCode))
        .limit(1);
      if (!ind) return res.status(404).json({ error: "Indicator not found." });

      const obs = await db
        .select()
        .from(economicObservations)
        .where(eq(economicObservations.indicatorId, ind.id))
        .orderBy(economicObservations.observationDate);

      const history = obs.map((o) => ({ date: o.observationDate, value: Number(o.value) }));
      const runResult = runForecastEngine(
        history,
        parsed.data.modelCode as ForecastFamily,
        parsed.data.horizonSteps,
        ind.frequency
      );

      const [savedRun] = await db
        .insert(forecastRuns)
        .values({
          organizationId: req.dbUser!.organizationId,
          indicatorId: ind.id,
          modelCode: runResult.modelCode,
          modelVersion: runResult.modelVersion,
          horizonSteps: runResult.horizonSteps,
          trainingStart: runResult.trainingStart,
          trainingEnd: runResult.trainingEnd,
          dataVintage: new Date().toISOString().slice(0, 10),
          metricsJson: runResult.metrics,
          stationarityJson: runResult.stationarity,
          createdByUid: req.dbUser!.uid,
        })
        .returning();

      await db.insert(economicForecasts).values(
        runResult.points.map((pt) => ({
          runId: savedRun.id,
          indicatorId: ind.id,
          targetDate: pt.targetDate,
          predictedValue: pt.predictedValue.toFixed(6),
          lower80: pt.lower80.toFixed(6),
          upper80: pt.upper80.toFixed(6),
          lower95: pt.lower95.toFixed(6),
          upper95: pt.upper95.toFixed(6),
          baselineValue: pt.baselineValue.toFixed(6),
        }))
      );

      await writeAudit(req, "RUN_FORECAST", "forecast_runs", savedRun.id, {
        indicatorCode: ind.code,
        modelCode: runResult.modelCode,
      });

      res.json({
        run: savedRun,
        indicator: ind,
        history,
        result: runResult,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Forecasting execution failed.";
      console.error("Forecast run error:", err);
      res.status(400).json({ error: msg });
    }
  }
);

// Module 11 & 12: Scenarios, Monte Carlo, Reverse Stress & Macro-to-Financial Impact
app.get("/api/v1/finance/company-state", requireAuth, async (req: AuthRequest, res) => {
  try {
    await ensureSeedData();
    const companyId =
      typeof req.query.companyId === "string"
        ? req.query.companyId
        : req.dbUser!.activeCompanyId;
    if (!companyId) return res.status(400).json({ error: "No active company selected." });

    const [company] = await db.select().from(companies).where(eq(companies.id, companyId)).limit(1);
    if (!company) return res.status(404).json({ error: "Company not found." });

    const gls = await db.select().from(glSnapshots).where(eq(glSnapshots.companyId, companyId));
    const [exposure] = await db
      .select()
      .from(companyEconomicExposures)
      .where(eq(companyEconomicExposures.companyId, companyId))
      .limit(1);
    const scenarios = await db
      .select()
      .from(economicScenarios)
      .where(eq(economicScenarios.companyId, companyId))
      .orderBy(desc(economicScenarios.createdAt));
    const impactRuns = await db
      .select()
      .from(financialImpactRuns)
      .where(eq(financialImpactRuns.companyId, companyId))
      .orderBy(desc(financialImpactRuns.createdAt))
      .limit(10);

    res.json({
      company,
      glSnapshots: gls,
      exposure,
      scenarios,
      presets: SCENARIO_PRESETS,
      impactRuns,
    });
  } catch (err) {
    console.error("Finance state error:", err);
    res.status(500).json({ error: "Failed to load company financial state." });
  }
});

app.put(
  "/api/v1/finance/exposures",
  requireAuth,
  requirePermission("edit_exposures"),
  async (req: AuthRequest, res) => {
    try {
      const schema = z.object({
        companyId: z.string().uuid(),
        importCostSharePct: z.number().min(0).max(100),
        usdRevenueSharePct: z.number().min(0).max(100),
        usdDebtIdrEq: z.number().min(0),
        floatingRateDebtIdr: z.number().min(0),
        energyShareOfCogsPct: z.number().min(0).max(100),
        logisticsShareOfOpexPct: z.number().min(0).max(100),
        laborShareOfOpexPct: z.number().min(0).max(100),
        demandGdpElasticity: z.number().min(-5).max(10),
        priceInflationPassThroughPct: z.number().min(0).max(150),
        fxHedgeRatioPct: z.number().min(0).max(100),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) return res.status(400).json({ error: "Invalid exposure parameters." });

      const d = parsed.data;
      const [updated] = await db
        .update(companyEconomicExposures)
        .set({
          importCostSharePct: d.importCostSharePct.toFixed(4),
          usdRevenueSharePct: d.usdRevenueSharePct.toFixed(4),
          usdDebtIdrEq: d.usdDebtIdrEq.toFixed(2),
          floatingRateDebtIdr: d.floatingRateDebtIdr.toFixed(2),
          energyShareOfCogsPct: d.energyShareOfCogsPct.toFixed(4),
          logisticsShareOfOpexPct: d.logisticsShareOfOpexPct.toFixed(4),
          laborShareOfOpexPct: d.laborShareOfOpexPct.toFixed(4),
          demandGdpElasticity: d.demandGdpElasticity.toFixed(4),
          priceInflationPassThroughPct: d.priceInflationPassThroughPct.toFixed(4),
          fxHedgeRatioPct: d.fxHedgeRatioPct.toFixed(4),
          updatedAt: new Date(),
        })
        .where(eq(companyEconomicExposures.companyId, d.companyId))
        .returning();

      await writeAudit(req, "UPDATE_EXPOSURES", "company_economic_exposures", updated.id, d);
      res.json({ exposure: updated });
    } catch (err) {
      console.error("Update exposure error:", err);
      res.status(500).json({ error: "Failed to update exposure profile." });
    }
  }
);

app.post(
  "/api/v1/finance/impact/simulate",
  requireAuth,
  requirePermission("run_financial_impact"),
  async (req: AuthRequest, res) => {
    try {
      const schema = z.object({
        companyId: z.string().uuid(),
        scenarioName: z.string().min(2).max(120).optional(),
        scenarioType: z.string().default("custom"),
        saveScenario: z.boolean().default(false),
        runMonteCarlo: z.boolean().default(true),
        monteCarloTrials: z.number().int().min(100).max(3000).default(1000),
        shocks: z.object({
          gdpGrowthDeltaPp: z.number().min(-20).max(20),
          inflationDeltaPp: z.number().min(-10).max(30),
          fxDepreciationPct: z.number().min(-40).max(150),
          interestRateDeltaBps: z.number().min(-1000).max(2000),
          commodityEnergyDeltaPct: z.number().min(-80).max(300),
          wageGrowthDeltaPp: z.number().min(-10).max(30),
        }),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) return res.status(400).json({ error: "Invalid simulation inputs." });

      const { companyId, shocks, saveScenario, scenarioName, scenarioType, runMonteCarlo, monteCarloTrials } = parsed.data;
      const [company] = await db.select().from(companies).where(eq(companies.id, companyId)).limit(1);
      const [gl] = await db
        .select()
        .from(glSnapshots)
        .where(and(eq(glSnapshots.companyId, companyId), eq(glSnapshots.recordLayer, "actual")))
        .limit(1);
      const [exp] = await db
        .select()
        .from(companyEconomicExposures)
        .where(eq(companyEconomicExposures.companyId, companyId))
        .limit(1);

      if (!company || !gl || !exp) {
        return res.status(404).json({ error: "Company baseline GL or exposure profile missing." });
      }

      const baselineInput = {
        period: gl.period,
        revenueIdr: Number(gl.revenueIdr),
        cogsIdr: Number(gl.cogsIdr),
        opexIdr: Number(gl.opexIdr),
        payrollIdr: Number(gl.payrollIdr),
        logisticsIdr: Number(gl.logisticsIdr),
        interestExpenseIdr: Number(gl.interestExpenseIdr),
        capexIdr: Number(gl.capexIdr),
        workingCapitalIdr: Number(gl.workingCapitalIdr),
        totalDebtIdr: Number(company.totalDebtIdr),
      };

      const exposureInput = {
        importCostSharePct: Number(exp.importCostSharePct),
        usdRevenueSharePct: Number(exp.usdRevenueSharePct),
        usdDebtIdrEq: Number(exp.usdDebtIdrEq),
        floatingRateDebtIdr: Number(exp.floatingRateDebtIdr),
        energyShareOfCogsPct: Number(exp.energyShareOfCogsPct),
        logisticsShareOfOpexPct: Number(exp.logisticsShareOfOpexPct),
        laborShareOfOpexPct: Number(exp.laborShareOfOpexPct),
        demandGdpElasticity: Number(exp.demandGdpElasticity),
        priceInflationPassThroughPct: Number(exp.priceInflationPassThroughPct),
        fxHedgeRatioPct: Number(exp.fxHedgeRatioPct),
      };

      const impact = calculateMacroToFinancialImpact(baselineInput, exposureInput, shocks);
      const monteCarlo = runMonteCarlo
        ? runMonteCarloStressTest(baselineInput, exposureInput, shocks, monteCarloTrials)
        : null;
      const reverseStress = computeReverseStressThresholds(baselineInput, exposureInput);

      let scenarioId: string | null = null;
      if (saveScenario && scenarioName) {
        const [savedScenario] = await db
          .insert(economicScenarios)
          .values({
            organizationId: company.organizationId,
            companyId: company.id,
            name: scenarioName,
            scenarioType,
            horizonMonths: 12,
            shocksJson: shocks,
            monteCarloTrials,
            summaryResultsJson: {
              ebitdaDeltaIdr: impact.impacted.ebitdaIdr - impact.baseline.ebitdaIdr,
              netIncomeDeltaIdr: impact.impacted.netIncomeIdr - impact.baseline.netIncomeIdr,
            },
            status: "active",
            createdByUid: req.dbUser!.uid,
          })
          .returning();
        scenarioId = savedScenario.id;
      }

      const [savedRun] = await db
        .insert(financialImpactRuns)
        .values({
          organizationId: company.organizationId,
          companyId: company.id,
          scenarioId,
          runLayer: saveScenario ? "scenario" : "simulation",
          basePeriod: gl.period,
          inputsJson: shocks,
          baselineFinancialsJson: impact.baseline,
          impactedFinancialsJson: impact.impacted,
          attributionJson: impact.attribution,
          ratiosJson: impact.ratios,
          reconciliationStatus: impact.reconciliationDiffIdr === 0 ? "reconciled" : "minor_rounding",
          createdByUid: req.dbUser!.uid,
        })
        .returning();

      await writeAudit(req, "RUN_FINANCIAL_IMPACT", "financial_impact_runs", savedRun.id, {
        companyId,
        scenarioType,
        ebitdaDeltaIdr: impact.impacted.ebitdaIdr - impact.baseline.ebitdaIdr,
      });

      res.json({
        runId: savedRun.id,
        scenarioId,
        impact,
        monteCarlo,
        reverseStress,
      });
    } catch (err) {
      console.error("Financial impact simulation error:", err);
      res.status(500).json({ error: "Failed to run macro-to-financial simulation." });
    }
  }
);

// Risk Radar & Alerts
app.get("/api/v1/risk/overview", requireAuth, async (req: AuthRequest, res) => {
  try {
    await ensureSeedData();
    const companyId =
      typeof req.query.companyId === "string"
        ? req.query.companyId
        : req.dbUser!.activeCompanyId;
    if (!companyId) return res.status(400).json({ error: "No active company selected." });

    const alerts = await db
      .select()
      .from(economicAlerts)
      .where(eq(economicAlerts.companyId, companyId))
      .orderBy(desc(economicAlerts.createdAt));

    const risks = await db
      .select()
      .from(riskRegister)
      .where(eq(riskRegister.companyId, companyId))
      .orderBy(desc(riskRegister.createdAt));

    res.json({ alerts, risks });
  } catch (err) {
    console.error("Risk overview error:", err);
    res.status(500).json({ error: "Failed to load risk register." });
  }
});

app.post(
  "/api/v1/risk/alerts/:id/acknowledge",
  requireAuth,
  requirePermission("manage_risk"),
  async (req: AuthRequest, res) => {
    try {
      const id = String(req.params.id);
      const [updated] = await db
        .update(economicAlerts)
        .set({ isAcknowledged: true, acknowledgedByUid: req.dbUser!.uid })
        .where(eq(economicAlerts.id, id))
        .returning();
      res.json({ alert: updated });
    } catch (err) {
      console.error("Acknowledge alert error:", err);
      res.status(500).json({ error: "Failed to acknowledge alert." });
    }
  }
);

app.post(
  "/api/v1/risk/register",
  requireAuth,
  requirePermission("manage_risk"),
  async (req: AuthRequest, res) => {
    try {
      const schema = z.object({
        companyId: z.string().uuid(),
        riskCode: z.string().min(2),
        title: z.string().min(3),
        category: z.string().min(2),
        likelihoodScore: z.number().int().min(1).max(5),
        impactScore: z.number().int().min(1).max(5),
        estimatedEbitdaAtRiskIdr: z.number().min(0),
        mitigationPlan: z.string().min(4),
        ownerRole: z.string().min(2),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) return res.status(400).json({ error: "Invalid risk item payload." });

      const d = parsed.data;
      const [created] = await db
        .insert(riskRegister)
        .values({
          companyId: d.companyId,
          riskCode: d.riskCode,
          title: d.title,
          category: d.category,
          likelihoodScore: d.likelihoodScore,
          impactScore: d.impactScore,
          estimatedEbitdaAtRiskIdr: d.estimatedEbitdaAtRiskIdr.toFixed(2),
          mitigationPlan: d.mitigationPlan,
          ownerRole: d.ownerRole,
          status: "open",
        })
        .returning();

      await writeAudit(req, "CREATE_RISK_ITEM", "risk_register", created.id, d);
      res.json({ risk: created });
    } catch (err) {
      console.error("Create risk error:", err);
      res.status(500).json({ error: "Failed to add risk register entry." });
    }
  }
);

// AI Multi-Agent Workspace
app.get("/api/v1/ai/runs", requireAuth, async (req: AuthRequest, res) => {
  try {
    const companyId =
      typeof req.query.companyId === "string"
        ? req.query.companyId
        : req.dbUser!.activeCompanyId;
    if (!companyId) return res.json({ runs: [] });

    const runs = await db
      .select()
      .from(aiAgentRuns)
      .where(eq(aiAgentRuns.companyId, companyId))
      .orderBy(desc(aiAgentRuns.createdAt))
      .limit(15);
    res.json({ runs });
  } catch (err) {
    console.error("AI runs fetch error:", err);
    res.status(500).json({ error: "Failed to load AI analysis history." });
  }
});

app.post(
  "/api/v1/ai/analyze",
  requireAuth,
  requirePermission("run_ai_agent"),
  async (req: AuthRequest, res) => {
    try {
      const schema = z.object({
        companyId: z.string().uuid().optional(),
        prompt: z.string().min(5).max(2000),
        language: z.enum(["id", "en"]).default("id"),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) return res.status(400).json({ error: "Prompt must be between 5 and 2000 characters." });

      const resolvedCompanyId = parsed.data.companyId ?? req.dbUser!.activeCompanyId;
      if (!resolvedCompanyId) {
        return res.status(400).json({ error: "Workspace macroeconomic context not initialized." });
      }

      const run = await runMultiAgentAnalysis({
        organizationId: req.dbUser!.organizationId!,
        companyId: resolvedCompanyId,
        userUid: req.dbUser!.uid,
        userPrompt: parsed.data.prompt,
        language: parsed.data.language,
      });

      await writeAudit(req, "RUN_MULTI_AGENT_AI", "ai_agent_runs", run.id, {
        intent: run.intent,
        status: run.status,
      });

      res.json({ run });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Multi-agent orchestration failed.";
      console.error("AI orchestrator error:", err);
      res.status(500).json({ error: msg });
    }
  }
);

app.post(
  "/api/v1/ai/runs/:id/approve",
  requireAuth,
  requirePermission("approve_ai_recommendation"),
  async (req: AuthRequest, res) => {
    try {
      const id = String(req.params.id);
      const decision = req.body?.decision === "rejected" ? "rejected" : "approved";
      const [updated] = await db
        .update(aiAgentRuns)
        .set({ approvalStatus: decision, approvedByUid: req.dbUser!.uid })
        .where(eq(aiAgentRuns.id, id))
        .returning();
      await writeAudit(req, "APPROVE_AI_RECOMMENDATION", "ai_agent_runs", id, { decision });
      res.json({ run: updated });
    } catch (err) {
      console.error("AI approval error:", err);
      res.status(500).json({ error: "Failed to update recommendation approval status." });
    }
  }
);

// Reports & Audit Logs
app.get("/api/v1/reports", requireAuth, async (req: AuthRequest, res) => {
  try {
    const companyId =
      typeof req.query.companyId === "string"
        ? req.query.companyId
        : req.dbUser!.activeCompanyId;
    if (!companyId) return res.json({ reports: [], auditLogs: [] });

    const reports = await db
      .select()
      .from(economicReports)
      .where(eq(economicReports.companyId, companyId))
      .orderBy(desc(economicReports.createdAt))
      .limit(20);

    const logs = await db
      .select()
      .from(auditLogs)
      .orderBy(desc(auditLogs.createdAt))
      .limit(40);

    res.json({ reports, auditLogs: logs });
  } catch (err) {
    console.error("Reports fetch error:", err);
    res.status(500).json({ error: "Failed to fetch reports." });
  }
});

app.post(
  "/api/v1/reports/generate",
  requireAuth,
  requirePermission("generate_reports"),
  async (req: AuthRequest, res) => {
    try {
      const schema = z.object({
        companyId: z.string().uuid().optional(),
        reportType: z.string().min(2),
        title: z.string().min(3),
        period: z.string().min(2),
        contentJson: z.record(z.string(), z.unknown()),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) return res.status(400).json({ error: "Invalid report payload." });

      const resolvedCompanyId = parsed.data.companyId ?? req.dbUser!.activeCompanyId;
      if (!resolvedCompanyId) {
        return res.status(400).json({ error: "Workspace macroeconomic context not initialized." });
      }

      const [saved] = await db
        .insert(economicReports)
        .values({
          organizationId: req.dbUser!.organizationId!,
          companyId: resolvedCompanyId,
          reportType: parsed.data.reportType,
          title: parsed.data.title,
          period: parsed.data.period,
          contentJson: parsed.data.contentJson,
          generatedByUid: req.dbUser!.uid,
        })
        .returning();

      await writeAudit(req, "GENERATE_REPORT", "economic_reports", saved.id, {
        reportType: parsed.data.reportType,
      });

      res.json({ report: saved });
    } catch (err) {
      console.error("Generate report error:", err);
      res.status(500).json({ error: "Failed to save report." });
    }
  }
);

// User Preferences (Watchlist & Dashboard Config)
app.put("/api/v1/preferences", requireAuth, async (req: AuthRequest, res) => {
  try {
    const schema = z.object({
      watchlistCodes: z.array(z.string()).optional(),
      dashboardConfig: z.record(z.string(), z.unknown()).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "Invalid preferences payload." });

    const [saved] = await db
      .insert(userPreferences)
      .values({
        userUid: req.dbUser!.uid,
        watchlistCodes: parsed.data.watchlistCodes ?? [],
        dashboardConfig: parsed.data.dashboardConfig ?? {},
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: userPreferences.userUid,
        set: {
          ...(parsed.data.watchlistCodes ? { watchlistCodes: parsed.data.watchlistCodes } : {}),
          ...(parsed.data.dashboardConfig ? { dashboardConfig: parsed.data.dashboardConfig } : {}),
          updatedAt: new Date(),
        },
      })
      .returning();

    res.json({ preferences: saved });
  } catch (err) {
    console.error("Update preferences error:", err);
    res.status(500).json({ error: "Failed to save preferences." });
  }
});

// Model Governance approval
app.patch(
  "/api/v1/models/:code/status",
  requireAuth,
  requirePermission("approve_model"),
  async (req: AuthRequest, res) => {
    try {
      const code = String(req.params.code);
      const status = z.enum(["candidate", "approved", "deprecated"]).parse(req.body?.status);
      const [updated] = await db
        .update(forecastModels)
        .set({ status })
        .where(eq(forecastModels.code, code))
        .returning();
      await writeAudit(req, "UPDATE_MODEL_STATUS", "forecast_models", code, { status });
      res.json({ model: updated });
    } catch (err) {
      console.error("Model governance update error:", err);
      res.status(500).json({ error: "Failed to update model governance status." });
    }
  }
);

// Administration: users list
app.get(
  "/api/v1/admin/users",
  requireAuth,
  requirePermission("manage_admin"),
  async (req: AuthRequest, res) => {
    try {
      const fields = {
        id: users.id,
        uid: users.uid,
        email: users.email,
        displayName: users.displayName,
        role: users.role,
        organizationId: users.organizationId,
      };
      const allUsers =
        req.dbUser!.role === "Super Admin"
          ? await db
              .select(fields)
              .from(users)
              .orderBy(users.displayName)
          : req.dbUser!.organizationId
            ? await db
                .select(fields)
                .from(users)
                .where(eq(users.organizationId, req.dbUser!.organizationId))
                .orderBy(users.displayName)
            : [];
      res.json({ users: allUsers });
    } catch (err) {
      console.error("Admin users fetch error:", err);
      res.status(500).json({ error: "Failed to load users." });
    }
  }
);


// Development Center / Dynamic Module Registry (Phases 0–10)
app.get("/api/v1/dev-center/registry", requireAuth, async (_req: AuthRequest, res) => {
  try {
    const data = await getRegistryDashboardData();
    res.json(data);
  } catch (err) {
    console.error("Dev Center registry error:", err);
    res.status(500).json({ error: "Failed to load Development Center module registry." });
  }
});

app.post("/api/v1/dev-center/reconcile", requireAuth, async (req: AuthRequest, res) => {
  try {
    await reconcileAllModules(req.dbUser!.uid);
    const data = await getRegistryDashboardData();
    await writeAudit(req, "RECONCILE_MODULE_REGISTRY", "module_registry", undefined, {
      overallProgress: data.summary.overallProgress,
    });
    res.json(data);
  } catch (err) {
    console.error("Dev Center reconcile error:", err);
    res.status(500).json({ error: "Failed to reconcile module status." });
  }
});

app.post("/api/v1/dev-center/audit/:moduleId", requireAuth, async (req: AuthRequest, res) => {
  try {
    const moduleId = String(req.params.moduleId);
    const result = await runModuleAudit(moduleId, req.dbUser!.uid);
    const data = await getRegistryDashboardData();
    await writeAudit(req, "RUN_MODULE_AUDIT", "module_registry", moduleId, {
      status: result.module.implementationStatus,
    });
    res.json({ audit: result, registry: data });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Module audit failed.";
    console.error("Dev Center module audit error:", err);
    res.status(400).json({ error: msg });
  }
});

app.post("/api/v1/dev-center/run-tests", requireAuth, async (req: AuthRequest, res) => {
  try {
    const testResult = await runRealVitestSuite(req.dbUser!.uid);
    const registry = await getRegistryDashboardData();
    await writeAudit(req, "RUN_VITEST_SUITE", "module_registry", undefined, testResult);
    res.json({ testResult, registry });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Vitest execution failed.";
    console.error("Dev Center Vitest error:", err);
    res.status(500).json({ error: msg });
  }
});

app.get("/api/v1/dev-center/report", requireAuth, async (req: AuthRequest, res) => {
  try {
    const phaseRaw = req.query.phase;
    let phaseFilter: number | undefined;
    if (typeof phaseRaw === "string" && phaseRaw.trim() !== "" && phaseRaw !== "ALL") {
      const parsedPhase = Number(phaseRaw);
      if (!Number.isInteger(parsedPhase) || parsedPhase < 0 || parsedPhase > 10) {
        return res.status(400).json({ error: "Phase parameter must be between 0 and 10." });
      }
      phaseFilter = parsedPhase;
    }
    const report = await generateSectionMReport(phaseFilter);
    res.json({ report });
  } catch (err) {
    console.error("Dev Center report error:", err);
    res.status(500).json({ error: "Failed to generate development report." });
  }
});

app.post("/api/v1/dev-center/command", requireAuth, async (req: AuthRequest, res) => {
  try {
    const schema = z.object({
      command: z.string().min(2).max(120),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: "Command string is required." });
    }
    const result = await executeDevCenterCommand(parsed.data.command, req.dbUser!.uid);
    await writeAudit(req, "EXECUTE_DEV_CENTER_COMMAND", "module_registry", parsed.data.command, {
      summary: result.summary,
    });
    res.json(result);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to execute command.";
    console.error("Dev Center command error:", err);
    res.status(400).json({ error: msg });
  }
});

// Phase 1 Master Data, Conversions & OpenAPI Spec
app.get("/api/v1/openapi.json", requireAuth, (_req: AuthRequest, res) => {
  res.json({
    openapi: "3.1.0",
    info: {
      title: "Economic Intelligence & Macro Analysis OS API",
      version: "1.2.0",
    },
    paths: {
      "/api/v1/health": { get: { summary: "System health probe" } },
      "/api/v1/master/overview": { get: { summary: "Countries, currencies, units, classifications & company profile" } },
      "/api/v1/master/indicators": { post: { summary: "Create custom economic indicator" } },
      "/api/v1/master/convert": { post: { summary: "Dimensional unit & FX convention converter" } },
      "/api/v1/sources": { get: { summary: "Official Data Source Registry & logs" } },
      "/api/v1/sources/{code}/sync": { post: { summary: "Run connector sync pipeline with retry/backoff" } },
      "/api/v1/observations/ingest": { post: { summary: "Validated batch observation & revision ingestion" } },
      "/api/v1/data-quality": { get: { summary: "7-dimension indicator data quality scorecard" } },
      "/api/v1/ingestion/jobs": { get: { summary: "Ingestion pipeline jobs & retry history" } },
      "/api/v1/vintages": { get: { summary: "Observation vintage & revision history comparison" } },
      "/api/v1/phase3/modules": { get: { summary: "Phase 3 Core Economic Intelligence 12-module catalog" } },
      "/api/v1/phase3/modules/{moduleId}/intelligence": { get: { summary: "5-level universal economic analysis, A-J Indonesian narrative, cross-module links & visualizations" } },
      "/api/v1/phase3/finance-os/adapters": { get: { summary: "Read-only 13-domain Finance OS compatibility & analytical projection mapping" } },
      "/api/v1/economic-analytics/overview": { get: { summary: "Phase 4 Institutional Analytics Overview (Cycle, Regime, Correlation, Stats, 16-Line Financial Output, Narrative)" } },
      "/api/v1/economic-analytics/indicators": { get: { summary: "List indicators & quality/history metadata for Phase 4 analytics" } },
      "/api/v1/economic-analytics/indicators/calculate": { post: { summary: "P4.01 Indicator Calculation Engine (MoM/QoQ/YoY/CAGR/Index/Fisher/Transform)" } },
      "/api/v1/economic-analytics/correlation/run": { post: { summary: "P4.02 Economic Correlation Analysis (Pearson, Spearman, Kendall, Partial, Rolling, Lag Matrix)" } },
      "/api/v1/economic-analytics/statistics/run": { post: { summary: "P4.03 Statistical Analysis Engine (Descriptive, Distribution, 14 Hypothesis Tests)" } },
      "/api/v1/economic-analytics/regression/run": { post: { summary: "P4.03 Regression Engine (OLS, Polynomial, Ridge, Lasso, Elastic Net, Quantile, Robust + Diagnostics)" } },
      "/api/v1/economic-analytics/cycles/analyze": { post: { summary: "P4.04 Economic Cycle Analysis & Growth-Inflation Quadrant" } },
      "/api/v1/economic-analytics/regimes/detect": { post: { summary: "P4.05 Economic Regime & Bai-Perron / CUSUM / HMM Structural Break Detection" } },
      "/api/v1/economic-analytics/events": { get: { summary: "P4.06 Economic Event Catalog & Studies" } },
      "/api/v1/economic-analytics/events/analyze": { post: { summary: "P4.06 Economic Event Study (ITS, Diff-in-Diff, Synthetic Control, Abnormal Return)" } },
      "/api/v1/economic-analytics/countries/compare": { get: { summary: "P4.07 Cross-Country Economic Comparison (Nominal vs PPP, Ranking & Clusters)" } },
      "/api/v1/economic-analytics/industries": { get: { summary: "P4.08 Industry Economic Research across 18 Sectors with Provenance Separation" } },
      "/api/v1/economic-analytics/research/projects": { get: { summary: "P4.09 Institutional Research Workspace Projects, Hypotheses, Notes & Evidence" } },
      "/api/v1/economic-analytics/research/create": { post: { summary: "P4.09 Create Versioned Research Project" } },
      "/api/v1/economic-analytics/research/analyze": { post: { summary: "P4.09 Add Hypothesis/Note/Evidence or Publish Snapshot Report" } },
      "/api/v1/economic-analytics/custom-indicators": { get: { summary: "P4.10 List Custom Composite Indicators" }, post: { summary: "P4.10 Build, Normalize, Backtest & Version Custom Indicator" } },
      "/api/v1/economic-analytics/narratives/generate": { post: { summary: "Generate 5-Level Indonesian Narrative Intelligence with Provenance" } },
      "/api/v1/economic-analytics/jobs/{id}": { get: { summary: "Inspect Phase 4 background analytics job status & logs" } },
      "/api/v1/economic-analytics/jobs/{id}/cancel": { post: { summary: "Cancel active analytics job" } },
      "/api/economic-forecast/models": { get: { summary: "P5 List forecast models & recent runs" }, post: { summary: "P5 Register new forecast model version" } },
      "/api/economic-forecast/models/{id}": { get: { summary: "P5 Get model details, parameters & training runs" } },
      "/api/economic-forecast/models/{id}/train": { post: { summary: "P5 Train registered model version via background job" } },
      "/api/economic-forecast/models/{id}/validate": { post: { summary: "P5 Execute walk-forward / vintage-aware validation" } },
      "/api/economic-forecast/run": { post: { summary: "P5 Execute forecast job with prediction intervals & narrative" } },
      "/api/economic-forecast/jobs/{id}": { get: { summary: "P5 Inspect background forecast job status" } },
      "/api/economic-forecast/results/{id}": { get: { summary: "P5 Retrieve forecast output, intervals & Phase 6 signal contract" } },
      "/api/economic-forecast/results/{id}/metrics": { get: { summary: "P5 Retrieve full accuracy & probabilistic calibration metrics" } },
      "/api/economic-forecast/results/{id}/narrative": { get: { summary: "P5 Retrieve 4-level & 16-section grounded Indonesian narrative" } },
      "/api/economic-forecast/ensemble": { post: { summary: "P5 Run zero-leakage convex forecast ensemble" } },
      "/api/economic-forecast/nowcast": { post: { summary: "P5 Run ragged-edge real-time economic nowcast" } },
      "/api/economic-forecast/model-registry": { get: { summary: "P5 Model Governance registry, versions & audit logs" } },
      "/api/economic-forecast/monitoring": { get: { summary: "P5 PSI & rolling error drift monitoring" } },
      "/api/economic-forecast/approvals": { post: { summary: "P5 Model lifecycle transition & RBAC approval" } },
      "/api/economic-forecast/reconcile": { post: { summary: "P5 Reconcile Phase 5 modules in Development Center" } },
      "/api/v1/dev-center/registry": { get: { summary: "Phase 0–10 dynamic module registry" } },
    },
  });
});

app.get("/api/v1/master/overview", requireAuth, async (_req: AuthRequest, res) => {
  try {
    await ensureSeedData();
    const [countries, currencies, units, orgs, comps] = await Promise.all([
      db.select().from(economicCountries),
      db.select().from(economicCurrencies),
      db.select().from(economicMeasurementUnits),
      db.select().from(organizations),
      db.select().from(companies),
    ]);
    res.json({
      countries,
      currencies,
      units,
      classifications: INDICATOR_CLASSIFICATIONS,
      organization: orgs[0] ?? null,
      companies: comps,
    });
  } catch (err) {
    console.error("Master overview error:", err);
    res.status(500).json({ error: "Failed to load economic master data." });
  }
});

app.post(
  "/api/v1/master/indicators",
  requireAuth,
  requirePermission("manage_data_sources"),
  async (req: AuthRequest, res) => {
    try {
      const schema = z.object({
        code: z.string().min(3).max(40).regex(/^[A-Z0-9_]+$/),
        name: z.string().min(3).max(120),
        nameEn: z.string().min(3).max(120),
        category: z.string().min(2),
        countryCode: z.string().min(2).max(5).default("IDN"),
        region: z.string().default("ASEAN"),
        unit: z.string().min(1),
        frequency: z.enum(["daily", "weekly", "monthly", "quarterly", "annual"]).default("monthly"),
        sourceCode: z.string().default("BPS_IDN"),
        publicationLagDays: z.number().int().min(0).max(365).default(15),
        seasonalAdjustment: z.enum(["SA", "NSA", "TREND"]).default("NSA"),
        description: z.string().optional(),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: "Invalid custom indicator payload (code must be UPPERCASE_UNDERSCORE)." });
      }
      const d = parsed.data;
      const [created] = await db
        .insert(economicIndicators)
        .values({
          ...d,
          isCustom: true,
          isLeading: false,
          status: "active",
        })
        .returning();
      await writeAudit(req, "CREATE_CUSTOM_INDICATOR", "economic_indicators", created.code, d);
      res.json({ indicator: created });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to create custom indicator.";
      console.error("Create custom indicator error:", err);
      res.status(400).json({ error: msg });
    }
  }
);

app.post("/api/v1/master/convert", requireAuth, async (req: AuthRequest, res) => {
  try {
    const schema = z.discriminatedUnion("mode", [
      z.object({
        mode: z.literal("unit"),
        value: z.number().finite(),
        fromUnit: z.string().min(1),
        toUnit: z.string().min(1),
      }),
      z.object({
        mode: z.literal("fx"),
        amount: z.number().finite(),
        fromCurrency: z.string().min(3).max(3),
        toCurrency: z.string().min(3).max(3),
      }),
    ]);
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "Invalid conversion parameters." });

    if (parsed.data.mode === "unit") {
      const result = convertMeasurementUnit(
        parsed.data.value,
        parsed.data.fromUnit,
        parsed.data.toUnit
      );
      return res.json({ mode: "unit", result });
    }

    // Build live latest FX rates from database observations
    const fxCodes: Array<{ cur: string; code: string }> = [
      { cur: "USD", code: "FX_USD_IDR" },
      { cur: "EUR", code: "FX_EUR_IDR" },
      { cur: "CNY", code: "FX_CNY_IDR" },
      { cur: "SGD", code: "FX_SGD_IDR" },
    ];
    const idrPerCurrency: Record<string, number> = { IDR: 1, JPY: 105, MYR: 3580 };
    for (const item of fxCodes) {
      const [ind] = await db
        .select()
        .from(economicIndicators)
        .where(eq(economicIndicators.code, item.code))
        .limit(1);
      if (ind) {
        const [latest] = await db
          .select()
          .from(economicObservations)
          .where(eq(economicObservations.indicatorId, ind.id))
          .orderBy(desc(economicObservations.observationDate))
          .limit(1);
        if (latest) idrPerCurrency[item.cur] = Number(latest.value);
      }
    }

    const result = convertFxCurrency({
      amount: parsed.data.amount,
      fromCurrency: parsed.data.fromCurrency,
      toCurrency: parsed.data.toCurrency,
      idrPerCurrency,
    });
    res.json({ mode: "fx", result, ratesSource: "PostgreSQL Latest FX Spot" });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Conversion failed.";
    res.status(400).json({ error: msg });
  }
});

app.patch(
  "/api/v1/master/companies/:id",
  requireAuth,
  requirePermission("manage_admin"),
  async (req: AuthRequest, res) => {
    try {
      const id = String(req.params.id);
      const schema = z.object({
        reportingCurrency: z.string().length(3).optional(),
        fiscalYearStartMonth: z.number().int().min(1).max(12).optional(),
        timezone: z.string().min(2).optional(),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) return res.status(400).json({ error: "Invalid company profile payload." });

      const [updated] = await db
        .update(companies)
        .set({ ...parsed.data, updatedAt: new Date() })
        .where(eq(companies.id, id))
        .returning();
      if (!updated) return res.status(404).json({ error: "Company not found." });

      await writeAudit(req, "UPDATE_COMPANY_PROFILE", "companies", id, parsed.data);
      res.json({ company: updated });
    } catch (err) {
      console.error("Update company error:", err);
      res.status(500).json({ error: "Failed to update company profile." });
    }
  }
);

// Phase 2 Data Quality, Ingestion Jobs & Vintage Comparison
app.get("/api/v1/data-quality", requireAuth, async (_req: AuthRequest, res) => {
  try {
    await ensureSeedData();
    const dashboard = await getDataQualityDashboard();
    res.json(dashboard);
  } catch (err) {
    console.error("Data quality fetch error:", err);
    res.status(500).json({ error: "Failed to load data quality dashboard." });
  }
});

app.post("/api/v1/data-quality/evaluate", requireAuth, async (req: AuthRequest, res) => {
  try {
    const code = typeof req.body?.indicatorCode === "string" ? req.body.indicatorCode : undefined;
    await runDataQualityEvaluation(code);
    const dashboard = await getDataQualityDashboard();
    await writeAudit(req, "EVALUATE_DATA_QUALITY", "economic_data_quality_results", code);
    res.json(dashboard);
  } catch (err) {
    console.error("Data quality evaluation error:", err);
    res.status(500).json({ error: "Failed to evaluate data quality." });
  }
});

app.get("/api/v1/ingestion/jobs", requireAuth, async (_req: AuthRequest, res) => {
  try {
    const jobs = await db
      .select()
      .from(economicDataIngestionJobs)
      .orderBy(desc(economicDataIngestionJobs.startedAt))
      .limit(30);
    res.json({ jobs });
  } catch (err) {
    console.error("Ingestion jobs fetch error:", err);
    res.status(500).json({ error: "Failed to load ingestion jobs." });
  }
});

app.post(
  "/api/v1/ingestion/jobs/:id/retry",
  requireAuth,
  requirePermission("manage_data_sources"),
  async (req: AuthRequest, res) => {
    try {
      const id = String(req.params.id);
      const [job] = await db
        .select()
        .from(economicDataIngestionJobs)
        .where(eq(economicDataIngestionJobs.id, id))
        .limit(1);
      if (!job) return res.status(404).json({ error: "Ingestion job not found." });

      const syncResult = await syncOfficialSource(job.sourceCode, req.dbUser!.uid);
      await writeAudit(req, "RETRY_INGESTION_JOB", "economic_data_ingestion_jobs", id, syncResult);
      res.json({ retryResult: syncResult });
    } catch (err) {
      console.error("Retry ingestion job error:", err);
      res.status(500).json({ error: "Failed to retry ingestion job." });
    }
  }
);

app.get("/api/v1/vintages", requireAuth, async (_req: AuthRequest, res) => {
  try {
    const [vintages, revisions] = await Promise.all([
      db
        .select()
        .from(economicDataVintages)
        .orderBy(desc(economicDataVintages.capturedAt))
        .limit(30),
      db
        .select({
          id: economicRevisions.id,
          observationId: economicRevisions.observationId,
          oldValue: economicRevisions.oldValue,
          newValue: economicRevisions.newValue,
          reason: economicRevisions.reason,
          revisedByUid: economicRevisions.revisedByUid,
          revisedAt: economicRevisions.revisedAt,
          observationDate: economicObservations.observationDate,
          indicatorId: economicObservations.indicatorId,
        })
        .from(economicRevisions)
        .innerJoin(
          economicObservations,
          eq(economicRevisions.observationId, economicObservations.id)
        )
        .orderBy(desc(economicRevisions.revisedAt))
        .limit(30),
    ]);
    res.json({ vintages, revisions });
  } catch (err) {
    console.error("Vintages fetch error:", err);
    res.status(500).json({ error: "Failed to load vintages and revisions." });
  }
});

// Phase 3 Core Economic Intelligence (P3.01 - P3.12), Narrative A-J & Finance OS 13-Domain Adapters
const P3_ID_SCHEMA = z.enum([
  "P3.01",
  "P3.02",
  "P3.03",
  "P3.04",
  "P3.05",
  "P3.06",
  "P3.07",
  "P3.08",
  "P3.09",
  "P3.10",
  "P3.11",
  "P3.12",
]);

app.get("/api/v1/phase3/modules", requireAuth, async (_req: AuthRequest, res) => {
  try {
    const modules = await listPhase3ModulesOverview();
    res.json({ modules });
  } catch (err) {
    console.error("Phase 3 modules list error:", err);
    res.status(500).json({ error: "Failed to load Phase 3 modules." });
  }
});

app.get("/api/v1/phase3/modules/:moduleId/intelligence", requireAuth, async (req: AuthRequest, res) => {
  try {
    const parsedId = P3_ID_SCHEMA.safeParse(req.params.moduleId);
    if (!parsedId.success) {
      return res.status(400).json({ error: "Invalid Phase 3 moduleId (expected P3.01 to P3.12)." });
    }
    const companyId =
      typeof req.query.companyId === "string" ? req.query.companyId : req.dbUser?.activeCompanyId;
    const payload = await getPhase3ModuleIntelligence({
      moduleId: parsedId.data as Phase3ModuleId,
      companyId,
    });
    res.json(payload);
  } catch (err) {
    console.error("Phase 3 module intelligence error:", err);
    res.status(500).json({ error: "Failed to compute Phase 3 module intelligence." });
  }
});

app.get("/api/v1/phase3/finance-os/adapters", requireAuth, async (req: AuthRequest, res) => {
  try {
    const companyId =
      typeof req.query.companyId === "string" ? req.query.companyId : req.dbUser?.activeCompanyId;
    const payload = await getPhase3ModuleIntelligence({
      moduleId: "P3.12",
      companyId,
    });
    res.json({
      financeOsMappings: payload.financeOsMappings,
      crossLinks: payload.crossLinks,
    });
  } catch (err) {
    console.error("Phase 3 Finance OS adapters error:", err);
    res.status(500).json({ error: "Failed to load Finance OS 13-domain adapters." });
  }
});

// ============================================================================
// PHASE 4 – INSTITUTIONAL ECONOMIC ANALYTICS & RESEARCH INTELLIGENCE ENGINE
// ============================================================================

const analyticsRateBucket = new Map<string, { count: number; resetAt: number }>();
function analyticsRateLimit(req: AuthRequest, res: express.Response, next: express.NextFunction) {
  const key = req.dbUser?.uid ?? req.ip ?? "anon";
  const now = Date.now();
  const entry = analyticsRateBucket.get(key);
  if (!entry || now > entry.resetAt) {
    analyticsRateBucket.set(key, { count: 1, resetAt: now + 60_000 });
    return next();
  }
  if (entry.count >= 60) {
    return res.status(429).json({ error: "Rate limit exceeded for heavy economic analytics computations. Try again shortly." });
  }
  entry.count += 1;
  return next();
}

function getOrgId(req: AuthRequest): string {
  const orgId = req.dbUser?.organizationId;
  if (!orgId) throw new Error("Organization context missing for authenticated user.");
  return orgId;
}

app.get("/api/v1/economic-analytics/overview", requireAuth, async (req: AuthRequest, res) => {
  try {
    const orgId = getOrgId(req);
    const companyId = typeof req.query.companyId === "string" ? req.query.companyId : req.dbUser?.activeCompanyId;
    const overview = await getPhase4AnalyticsOverview({
      organizationId: orgId,
      uid: req.dbUser!.uid,
      companyId,
    });
    res.json(overview);
  } catch (err) {
    console.error("Phase 4 overview error:", err);
    res.status(500).json({ error: "Failed to load Phase 4 economic analytics overview." });
  }
});

app.get("/api/v1/economic-analytics/indicators", requireAuth, async (req: AuthRequest, res) => {
  try {
    const orgId = getOrgId(req);
    await ensurePhase4SeedData(orgId, req.dbUser!.uid);
    const page = Math.max(1, Number(req.query.page ?? 1));
    const pageSize = Math.min(100, Math.max(5, Number(req.query.pageSize ?? 50)));
    const { indicators, seriesByCode, qualityByIndicatorId } = await loadAllSeriesByCode();

    const items = indicators.slice((page - 1) * pageSize, page * pageSize).map((ind) => {
      const s = seriesByCode[ind.code] ?? [];
      const dq = qualityByIndicatorId.get(ind.id);
      return {
        ...ind,
        observationCount: s.length,
        latestValue: s.length > 0 ? s[s.length - 1].value : null,
        latestDate: s.length > 0 ? s[s.length - 1].date : null,
        qualityScore: dq ? Number(dq.overallQualityScore) : null,
        series: s,
      };
    });

    const history = await db
      .select()
      .from(economicIndicatorCalculations)
      .where(eq(economicIndicatorCalculations.organizationId, orgId))
      .orderBy(desc(economicIndicatorCalculations.createdAt))
      .limit(15);

    const methodologies = await db.select().from(analysisMethodology);
    res.json({ total: indicators.length, page, pageSize, indicators: items, calculationHistory: history, methodologies });
  } catch (err) {
    console.error("Phase 4 indicators error:", err);
    res.status(500).json({ error: "Failed to load Phase 4 analytics indicators." });
  }
});

app.post(
  "/api/v1/economic-analytics/indicators/calculate",
  requireAuth,
  analyticsRateLimit,
  async (req: AuthRequest, res) => {
    try {
      const schema = z.object({
        indicatorCode: z.string().min(2).max(60),
        secondaryIndicatorCode: z.string().min(2).max(60).optional(),
        method: z.enum([
          "mom", "qoq", "yoy", "annualized", "cagr", "rolling_growth", "compound_growth",
          "headline_vs_core_spread", "inflation_acceleration", "cumulative_inflation", "real_purchasing_power",
          "index_rebase", "index_normalize_minmax", "chain_linked_index", "gdp_deflator",
          "real_interest_rate", "real_wage_growth", "log_transform", "first_difference", "pct_difference",
          "zscore", "rolling_mean", "rolling_std",
        ]),
        window: z.number().int().min(2).max(24).optional(),
        baseIndexDate: z.string().optional(),
        idempotencyKey: z.string().max(120).optional(),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) return res.status(400).json({ error: "Invalid P4.01 calculation parameters." });

      const orgId = getOrgId(req);
      const out = await executeIndicatorCalculation({
        organizationId: orgId,
        uid: req.dbUser!.uid,
        indicatorCode: parsed.data.indicatorCode,
        secondaryIndicatorCode: parsed.data.secondaryIndicatorCode,
        method: parsed.data.method as P401Method,
        window: parsed.data.window,
        baseIndexDate: parsed.data.baseIndexDate,
        idempotencyKey: parsed.data.idempotencyKey,
      });
      await writeAudit(req, "P4_INDICATOR_CALCULATION", "economic_indicator_calculations", out.calculationId, parsed.data);
      res.json(out);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Indicator calculation failed.";
      res.status(400).json({ error: msg });
    }
  }
);

app.post(
  "/api/v1/economic-analytics/correlation/run",
  requireAuth,
  analyticsRateLimit,
  async (req: AuthRequest, res) => {
    try {
      const schema = z.object({
        primaryCode: z.string().min(2).max(60),
        secondaryCode: z.string().min(2).max(60),
        controlCode: z.string().min(2).max(60).optional(),
        lagPeriods: z.number().int().min(-6).max(6).default(0),
        rollingWindow: z.number().int().min(4).max(12).default(6),
        useFirstDifference: z.boolean().default(false),
        matrixCodes: z.array(z.string()).max(6).optional(),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) return res.status(400).json({ error: "Invalid P4.02 correlation parameters." });

      const orgId = getOrgId(req);
      const out = await executeCorrelationAnalysis({
        organizationId: orgId,
        uid: req.dbUser!.uid,
        ...parsed.data,
      });
      await writeAudit(req, "P4_CORRELATION_RUN", "economic_correlation_results", out.correlationId, parsed.data);
      res.json(out);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Correlation run failed.";
      res.status(400).json({ error: msg });
    }
  }
);

app.get("/api/v1/economic-analytics/correlation/history", requireAuth, async (req: AuthRequest, res) => {
  try {
    const orgId = getOrgId(req);
    const history = await db
      .select()
      .from(economicCorrelationResults)
      .where(eq(economicCorrelationResults.organizationId, orgId))
      .orderBy(desc(economicCorrelationResults.createdAt))
      .limit(15);
    res.json({ history });
  } catch (err) {
    console.error("Correlation history error:", err);
    res.status(500).json({ error: "Failed to load correlation history." });
  }
});

app.post(
  "/api/v1/economic-analytics/statistics/run",
  requireAuth,
  analyticsRateLimit,
  async (req: AuthRequest, res) => {
    try {
      const schema = z.object({
        indicatorCode: z.string().min(2).max(60),
        secondaryIndicatorCode: z.string().min(2).max(60).optional(),
        benchmarkMean: z.number().finite().optional(),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) return res.status(400).json({ error: "Invalid P4.03 statistical parameters." });

      const orgId = getOrgId(req);
      const out = await executeStatisticalAnalysis({
        organizationId: orgId,
        uid: req.dbUser!.uid,
        ...parsed.data,
      });
      await writeAudit(req, "P4_STATISTICS_RUN", "economic_statistical_results", out.statisticalResultId, parsed.data);
      res.json(out);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Statistical analysis failed.";
      res.status(400).json({ error: msg });
    }
  }
);

app.post(
  "/api/v1/economic-analytics/regression/run",
  requireAuth,
  analyticsRateLimit,
  async (req: AuthRequest, res) => {
    try {
      const schema = z.object({
        name: z.string().max(120).optional(),
        targetCode: z.string().min(2).max(60),
        predictorCodes: z.array(z.string().min(2)).min(1).max(5),
        regressionType: z.enum([
          "simple_ols",
          "multiple_ols",
          "polynomial",
          "ridge",
          "lasso",
          "elastic_net",
          "quantile",
          "robust",
        ]),
        alpha: z.number().min(0.001).max(100).optional(),
        quantileTau: z.number().min(0.1).max(0.9).optional(),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) return res.status(400).json({ error: "Invalid regression specification." });

      const orgId = getOrgId(req);
      const out = await executeRegressionAnalysis({
        organizationId: orgId,
        uid: req.dbUser!.uid,
        ...parsed.data,
        regressionType: parsed.data.regressionType as RegressionFamily,
      });
      await writeAudit(req, "P4_REGRESSION_RUN", "economic_regression_results", out.regressionResultId, parsed.data);
      res.json(out);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Regression run failed.";
      res.status(400).json({ error: msg });
    }
  }
);

app.get("/api/v1/economic-analytics/statistics/history", requireAuth, async (req: AuthRequest, res) => {
  try {
    const orgId = getOrgId(req);
    const [statsHist, regHist] = await Promise.all([
      db
        .select()
        .from(economicStatisticalResults)
        .where(eq(economicStatisticalResults.organizationId, orgId))
        .orderBy(desc(economicStatisticalResults.createdAt))
        .limit(10),
      db
        .select()
        .from(economicRegressionResults)
        .where(eq(economicRegressionResults.organizationId, orgId))
        .orderBy(desc(economicRegressionResults.createdAt))
        .limit(10),
    ]);
    res.json({ statsHistory: statsHist, regressionHistory: regHist });
  } catch (err) {
    console.error("Statistics history error:", err);
    res.status(500).json({ error: "Failed to fetch statistical history." });
  }
});

app.post(
  "/api/v1/economic-analytics/cycles/analyze",
  requireAuth,
  analyticsRateLimit,
  async (req: AuthRequest, res) => {
    try {
      const schema = z.object({ countryCode: z.string().min(2).max(5).default("IDN") });
      const parsed = schema.safeParse(req.body ?? {});
      if (!parsed.success) return res.status(400).json({ error: "Invalid cycle request." });

      const orgId = getOrgId(req);
      const out = await executeCycleAnalysis({
        organizationId: orgId,
        uid: req.dbUser!.uid,
        countryCode: parsed.data.countryCode,
      });
      await writeAudit(req, "P4_CYCLE_ANALYZE", "economic_cycle_assessments", out.cycleAssessmentId, parsed.data);
      res.json(out);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Cycle analysis failed.";
      res.status(400).json({ error: msg });
    }
  }
);

app.get("/api/v1/economic-analytics/cycles/history", requireAuth, async (req: AuthRequest, res) => {
  try {
    const orgId = getOrgId(req);
    const history = await db
      .select()
      .from(economicCycleAssessments)
      .where(eq(economicCycleAssessments.organizationId, orgId))
      .orderBy(desc(economicCycleAssessments.createdAt))
      .limit(10);
    res.json({ history });
  } catch (err) {
    console.error("Cycle history error:", err);
    res.status(500).json({ error: "Failed to load cycle history." });
  }
});

app.post(
  "/api/v1/economic-analytics/regimes/detect",
  requireAuth,
  analyticsRateLimit,
  async (req: AuthRequest, res) => {
    try {
      const schema = z.object({
        domain: z.enum(["growth", "inflation", "interest_rate", "fx_volatility", "commodity", "liquidity"]),
        indicatorCode: z.string().min(2).max(60),
        method: z.enum([
          "markov_switching",
          "hmm",
          "bai_perron",
          "cusum",
          "change_point",
          "threshold",
          "rolling_stability",
        ]),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) return res.status(400).json({ error: "Invalid regime detection parameters." });

      const orgId = getOrgId(req);
      const out = await executeRegimeDetection({
        organizationId: orgId,
        uid: req.dbUser!.uid,
        domain: parsed.data.domain as RegimeDomain,
        indicatorCode: parsed.data.indicatorCode,
        method: parsed.data.method as RegimeMethod,
      });
      await writeAudit(req, "P4_REGIME_DETECT", "economic_regime_results", out.regimeResultId, parsed.data);
      res.json(out);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Regime detection failed.";
      res.status(400).json({ error: msg });
    }
  }
);

app.get("/api/v1/economic-analytics/regimes/history", requireAuth, async (req: AuthRequest, res) => {
  try {
    const orgId = getOrgId(req);
    const regimes = await db
      .select()
      .from(economicRegimeResults)
      .where(eq(economicRegimeResults.organizationId, orgId))
      .orderBy(desc(economicRegimeResults.createdAt))
      .limit(10);
    const breaks = await db.select().from(economicStructuralBreaks).limit(30);
    res.json({ regimes, breaks });
  } catch (err) {
    console.error("Regime history error:", err);
    res.status(500).json({ error: "Failed to load regime history." });
  }
});

app.get("/api/v1/economic-analytics/events", requireAuth, async (req: AuthRequest, res) => {
  try {
    const orgId = getOrgId(req);
    await ensurePhase4SeedData(orgId, req.dbUser!.uid);
    const [events, studies] = await Promise.all([
      db
        .select()
        .from(economicEvents)
        .where(eq(economicEvents.organizationId, orgId))
        .orderBy(desc(economicEvents.eventDate)),
      db
        .select()
        .from(economicEventStudies)
        .where(eq(economicEventStudies.organizationId, orgId))
        .orderBy(desc(economicEventStudies.createdAt))
        .limit(15),
    ]);
    res.json({ events, studies });
  } catch (err) {
    console.error("Events list error:", err);
    res.status(500).json({ error: "Failed to load economic events." });
  }
});

app.post(
  "/api/v1/economic-analytics/events/analyze",
  requireAuth,
  analyticsRateLimit,
  async (req: AuthRequest, res) => {
    try {
      const schema = z.object({
        eventId: z.string().uuid().optional(),
        newEvent: z
          .object({
            title: z.string().min(3).max(160),
            eventType: z.string().min(2).max(50),
            eventDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
            countryCode: z.string().min(2).max(5).default("IDN"),
            description: z.string().min(3),
            sourceReference: z.string().min(2),
          })
          .optional(),
        indicatorCode: z.string().min(2).max(60),
        benchmarkCode: z.string().min(2).max(60).optional(),
        methodology: z.enum([
          "before_after",
          "interrupted_time_series",
          "diff_in_diff",
          "synthetic_control",
          "abnormal_return",
        ]),
        preWindowPeriods: z.number().int().min(2).max(12).optional(),
        postWindowPeriods: z.number().int().min(1).max(12).optional(),
        companyId: z.string().uuid().optional(),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) return res.status(400).json({ error: "Invalid event study payload." });

      const orgId = getOrgId(req);
      const out = await executeEventStudyAnalysis({
        organizationId: orgId,
        uid: req.dbUser!.uid,
        ...parsed.data,
        methodology: parsed.data.methodology as EventStudyMethod,
        companyId: parsed.data.companyId ?? req.dbUser?.activeCompanyId,
      });
      await writeAudit(req, "P4_EVENT_STUDY", "economic_event_studies", out.eventStudyId, parsed.data);
      res.json(out);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Event study failed.";
      res.status(400).json({ error: msg });
    }
  }
);

app.get("/api/v1/economic-analytics/countries/compare", requireAuth, async (req: AuthRequest, res) => {
  try {
    const orgId = getOrgId(req);
    const basis = req.query.basis === "ppp" ? "ppp" : "nominal";
    const result = await getCrossCountryComparisonReport({
      organizationId: orgId,
      uid: req.dbUser!.uid,
      basis,
    });
    res.json(result);
  } catch (err) {
    console.error("Country compare error:", err);
    res.status(500).json({ error: "Failed to run cross-country comparison." });
  }
});

app.get("/api/v1/economic-analytics/industries", requireAuth, async (req: AuthRequest, res) => {
  try {
    const orgId = getOrgId(req);
    const sectorCode = typeof req.query.sectorCode === "string" ? req.query.sectorCode : "MANUFACTURING";
    const companyId = typeof req.query.companyId === "string" ? req.query.companyId : req.dbUser?.activeCompanyId;
    const result = await getIndustryResearchReport({
      organizationId: orgId,
      uid: req.dbUser!.uid,
      companyId,
      sectorCode,
    });
    res.json(result);
  } catch (err) {
    console.error("Industry research error:", err);
    res.status(500).json({ error: "Failed to load industry economic research." });
  }
});

app.get("/api/v1/economic-analytics/research/projects", requireAuth, async (req: AuthRequest, res) => {
  try {
    const orgId = getOrgId(req);
    await ensurePhase4SeedData(orgId, req.dbUser!.uid);
    const projects = await db
      .select()
      .from(researchProjects)
      .where(eq(researchProjects.organizationId, orgId))
      .orderBy(desc(researchProjects.updatedAt));
    const [hyps, notes, evids, reps] = await Promise.all([
      db.select().from(researchHypotheses),
      db.select().from(researchNotes),
      db.select().from(researchEvidence),
      db.select().from(researchReports).orderBy(desc(researchReports.publishedAt)),
    ]);

    const enriched = projects.map((p) => ({
      ...p,
      hypotheses: hyps.filter((h) => h.projectId === p.id),
      notes: notes.filter((n) => n.projectId === p.id),
      evidence: evids.filter((e) => e.projectId === p.id),
      reports: reps.filter((r) => r.projectId === p.id),
    }));
    res.json({ projects: enriched });
  } catch (err) {
    console.error("Research projects list error:", err);
    res.status(500).json({ error: "Failed to load research projects." });
  }
});

app.post("/api/v1/economic-analytics/research/create", requireAuth, async (req: AuthRequest, res) => {
  try {
    const schema = z.object({
      title: z.string().min(3).max(180),
      folderName: z.string().min(2).max(100).default("General Macro Research"),
      researchQuestion: z.string().min(5),
      analyticalMethod: z.string().min(3).default("Econometric & Narrative Synthesis"),
      selectedIndicators: z.array(z.string()).min(1).max(12),
      companyId: z.string().uuid().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "Invalid research project payload." });

    const orgId = getOrgId(req);
    const [created] = await db
      .insert(researchProjects)
      .values({
        organizationId: orgId,
        companyId: parsed.data.companyId ?? req.dbUser?.activeCompanyId ?? null,
        title: parsed.data.title,
        folderName: parsed.data.folderName,
        researchQuestion: parsed.data.researchQuestion,
        analyticalMethod: parsed.data.analyticalMethod,
        selectedIndicatorsJson: parsed.data.selectedIndicators,
        status: "draft",
        versionNumber: 1,
        dataVintage: "latest",
        createdByUid: req.dbUser!.uid,
      })
      .returning();

    await writeAudit(req, "P4_CREATE_RESEARCH_PROJECT", "research_projects", created.id, parsed.data);
    res.json({ project: created });
  } catch (err) {
    console.error("Create research project error:", err);
    res.status(500).json({ error: "Failed to create research project." });
  }
});

app.post("/api/v1/economic-analytics/research/analyze", requireAuth, async (req: AuthRequest, res) => {
  try {
    const schema = z.object({
      projectId: z.string().uuid(),
      action: z.enum(["add_hypothesis", "add_note", "attach_evidence", "publish_report"]),
      hypothesisStatement: z.string().optional(),
      identificationMethod: z.string().optional(),
      testStatus: z.enum(["untested", "supported", "inconclusive", "refuted"]).optional(),
      noteTitle: z.string().optional(),
      noteContent: z.string().optional(),
      stepNumber: z.number().int().min(1).max(12).optional(),
      evidenceSourceType: z.string().optional(),
      evidenceRefId: z.string().optional(),
      evidenceLabel: z.string().optional(),
      evidenceSourceAttribution: z.string().optional(),
      exportFormat: z.enum(["json", "pdf", "xlsx"]).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "Invalid research workflow action." });

    const orgId = getOrgId(req);
    const [proj] = await db
      .select()
      .from(researchProjects)
      .where(and(eq(researchProjects.id, parsed.data.projectId), eq(researchProjects.organizationId, orgId)))
      .limit(1);
    if (!proj) return res.status(404).json({ error: "Research project not found in your organization." });

    if (parsed.data.action === "add_hypothesis") {
      if (!parsed.data.hypothesisStatement) return res.status(400).json({ error: "Hypothesis statement required." });
      const [h] = await db
        .insert(researchHypotheses)
        .values({
          projectId: proj.id,
          statement: parsed.data.hypothesisStatement,
          identificationMethod: parsed.data.identificationMethod ?? proj.analyticalMethod,
          testStatus: parsed.data.testStatus ?? "untested",
          evidenceSummary: "Terhubung ke jendela observasi PostgreSQL.",
        })
        .returning();
      return res.json({ hypothesis: h });
    }

    if (parsed.data.action === "add_note") {
      if (!parsed.data.noteTitle || !parsed.data.noteContent) {
        return res.status(400).json({ error: "Note title and content required." });
      }
      const [n] = await db
        .insert(researchNotes)
        .values({
          projectId: proj.id,
          stepNumber: parsed.data.stepNumber ?? 1,
          title: parsed.data.noteTitle,
          content: parsed.data.noteContent,
          authorUid: req.dbUser!.uid,
        })
        .returning();
      return res.json({ note: n });
    }

    if (parsed.data.action === "attach_evidence") {
      const [e] = await db
        .insert(researchEvidence)
        .values({
          projectId: proj.id,
          sourceType: parsed.data.evidenceSourceType ?? "indicator",
          referenceId: parsed.data.evidenceRefId ?? "IDN_CPI_YOY",
          citationLabel: parsed.data.evidenceLabel ?? "PostgreSQL Evidence Snapshot",
          sourceAttribution: parsed.data.evidenceSourceAttribution ?? "BPS / Bank Indonesia",
        })
        .returning();
      return res.json({ evidence: e });
    }

    // publish_report requires generate_reports permission
    const userPerms = ROLE_PERMISSIONS[req.dbUser!.role as keyof typeof ROLE_PERMISSIONS] ?? [];
    if (!userPerms.includes("generate_reports")) {
      return res.status(403).json({ error: "Forbidden: permission generate_reports required to publish research." });
    }

    const nextVer = proj.versionNumber + 1;
    const [rep] = await db
      .insert(researchReports)
      .values({
        projectId: proj.id,
        versionNumber: nextVer,
        methodologySnapshot: proj.analyticalMethod,
        dataVintage: proj.dataVintage,
        reportPayloadJson: {
          title: proj.title,
          researchQuestion: proj.researchQuestion,
          selectedIndicators: proj.selectedIndicatorsJson,
          publishedAt: new Date().toISOString(),
        },
        exportedFormat: parsed.data.exportFormat ?? "json",
        publishedByUid: req.dbUser!.uid,
      })
      .returning();

    await db
      .update(researchProjects)
      .set({ status: "published", versionNumber: nextVer, reviewedByUid: req.dbUser!.uid, updatedAt: new Date() })
      .where(eq(researchProjects.id, proj.id));

    await writeAudit(req, "P4_PUBLISH_RESEARCH_REPORT", "research_reports", rep.id, { projectId: proj.id, versionNumber: nextVer });
    res.json({ report: rep });
  } catch (err) {
    console.error("Research workflow action error:", err);
    res.status(500).json({ error: "Failed to execute research workflow step." });
  }
});

app.get("/api/v1/economic-analytics/custom-indicators", requireAuth, async (req: AuthRequest, res) => {
  try {
    const orgId = getOrgId(req);
    await ensurePhase4SeedData(orgId, req.dbUser!.uid);
    const items = await listCustomIndicators(orgId);
    res.json({ customIndicators: items });
  } catch (err) {
    console.error("List custom indicators error:", err);
    res.status(500).json({ error: "Failed to load custom composite indicators." });
  }
});

app.post(
  "/api/v1/economic-analytics/custom-indicators",
  requireAuth,
  requirePermission("manage_scenarios"),
  analyticsRateLimit,
  async (req: AuthRequest, res) => {
    try {
      const schema = z.object({
        code: z.string().min(3).max(40).regex(/^[A-Z0-9_]+$/),
        name: z.string().min(3).max(120),
        definition: z.string().min(5).max(500),
        normalizationMethod: z.enum(["none", "zscore", "minmax", "rebase_100"]).default("zscore"),
        basePeriod: z.string().default("2025-01-01"),
        components: z
          .array(
            z.object({
              indicatorCode: z.string().min(2),
              weight: z.number().finite().min(-10).max(10),
              lagPeriods: z.number().int().min(-6).max(6).default(0),
              rollingWindow: z.number().int().min(1).max(12).default(1),
            })
          )
          .min(1)
          .max(8),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: "Invalid custom indicator definition (use UPPERCASE_UNDERSCORE code)." });
      }

      const orgId = getOrgId(req);
      const out = await createOrUpdateCustomIndicator({
        organizationId: orgId,
        uid: req.dbUser!.uid,
        ...parsed.data,
        normalizationMethod: parsed.data.normalizationMethod as NormalizationMode,
      });
      await writeAudit(req, "P4_CUSTOM_INDICATOR_SAVE", "custom_indicators", out.customIndicatorId, parsed.data);
      res.json(out);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to save custom indicator.";
      res.status(400).json({ error: msg });
    }
  }
);

app.post(
  "/api/v1/economic-analytics/narratives/generate",
  requireAuth,
  analyticsRateLimit,
  async (req: AuthRequest, res) => {
    try {
      const schema = z.object({
        moduleCode: z.string().default("P4.OVERALL"),
        indicatorCode: z.string().min(2),
        companyId: z.string().uuid().optional(),
        driverHint: z.string().optional(),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) return res.status(400).json({ error: "Invalid narrative parameters." });

      const orgId = getOrgId(req);
      const { indicators, seriesByCode } = await loadAllSeriesByCode();
      const ind = indicators.find((i) => i.code === parsed.data.indicatorCode);
      if (!ind) return res.status(404).json({ error: "Indicator not found." });

      const series = seriesByCode[ind.code] ?? [];
      if (series.length < 3) return res.status(400).json({ error: "Insufficient series observations for 5-level narrative." });

      const latest = series[series.length - 1];
      const prev = series[series.length - 2];
      const histMean = series.reduce((s, p) => s + p.value, 0) / series.length;

      const narrative = generatePhase4FiveLevelNarrative({
        moduleCode: parsed.data.moduleCode,
        indicatorCode: ind.code,
        indicatorName: ind.name,
        unit: ind.unit,
        period: latest.date,
        source: ind.sourceCode,
        latestValue: latest.value,
        previousValue: prev.value,
        historicalMean: histMean,
        driverHint: parsed.data.driverHint ?? `dinamika ${ind.category} dan kondisi makro domestik/global`,
        causalMethodNote: "Cross-correlation berlag & OLS dengan kontrol variabel konfounding",
        estimatedEffectText: `Deviasi terkini ${(latest.value - histMean).toFixed(3)} ${ind.unit} terhadap rata-rata historis`,
        confidenceIntervalText: "Rentang historis +/- 1.96 SD",
        companyName: "Ekonomi Makro",
        companyExposureSummary: `Transmisi makro utama melalui inflasi, suku bunga acuan, dan nilai tukar`,
        recommendedRoleOwner: "Tim Riset Makro",
        recommendedAction: `Pantau deviasi dan transmisi lanjutan indikator ${ind.code} terhadap siklus ekonomi`,
        monitoringKpi: `${ind.code} Delta & Volatilitas Historis`,
        triggerCondition: `Jika ${ind.code} bergerak melampaui +/- 2 SD historis`,
      });

      const [saved] = await db
        .insert(narrativeAnalyses)
        .values({
          organizationId: orgId,
          moduleCode: parsed.data.moduleCode,
          referenceEntityId: ind.id,
          indicatorCode: ind.code,
          modelVersion: "4.0.0",
          dataVintage: "latest",
          level1DescriptiveJson: narrative.level1Descriptive,
          level2DiagnosticJson: narrative.level2Diagnostic,
          level3CausalJson: narrative.level3Causal,
          level4PredictiveJson: narrative.level4Predictive,
          level5PrescriptiveJson: narrative.level5Prescriptive,
          evidenceJson: narrative.epistemicBoundary,
          createdByUid: req.dbUser!.uid,
        })
        .returning();

      res.json({ narrativeId: saved.id, narrative });
    } catch (err) {
      console.error("Generate narrative error:", err);
      res.status(500).json({ error: "Failed to generate 5-level narrative." });
    }
  }
);

app.get("/api/v1/economic-analytics/jobs/:id", requireAuth, async (req: AuthRequest, res) => {
  try {
    const orgId = getOrgId(req);
    const id = String(req.params.id);
    const [job] = await db
      .select()
      .from(analyticsJobs)
      .where(and(eq(analyticsJobs.id, id), eq(analyticsJobs.organizationId, orgId)))
      .limit(1);
    if (!job) return res.status(404).json({ error: "Analytics job not found." });

    const logs = await db
      .select()
      .from(analyticsJobLogs)
      .where(eq(analyticsJobLogs.jobId, job.id))
      .orderBy(desc(analyticsJobLogs.createdAt));

    res.json({ job, logs });
  } catch (err) {
    console.error("Get analytics job error:", err);
    res.status(500).json({ error: "Failed to load analytics job." });
  }
});

app.post("/api/v1/economic-analytics/jobs/:id/cancel", requireAuth, async (req: AuthRequest, res) => {
  try {
    const orgId = getOrgId(req);
    const id = String(req.params.id);
    const [updated] = await db
      .update(analyticsJobs)
      .set({ status: "cancelled", completedAt: new Date() })
      .where(and(eq(analyticsJobs.id, id), eq(analyticsJobs.organizationId, orgId)))
      .returning();
    if (!updated) return res.status(404).json({ error: "Analytics job not found." });

    await db.insert(analyticsJobLogs).values({
      jobId: updated.id,
      level: "warn",
      message: `Job dibatalkan oleh pengguna (${req.dbUser!.email}).`,
    });
    res.json({ job: updated });
  } catch (err) {
    console.error("Cancel analytics job error:", err);
    res.status(500).json({ error: "Failed to cancel analytics job." });
  }
});

// ============================================================================
// PHASE 5 – INSTITUTIONAL FORECASTING & ECONOMETRICS ENGINE API (/api/economic-forecast/*)
// ============================================================================

app.get("/api/economic-forecast/models", requireAuth, async (req: AuthRequest, res) => {
  try {
    const orgId = getOrgId(req);
    await ensurePhase5SeedData(orgId, req.dbUser!.uid);
    const page = Number(req.query.page ?? 1);
    const pageSize = Math.min(100, Math.max(5, Number(req.query.pageSize ?? 25)));
    const payload = await getPhase5OverviewAndRegistry(orgId, page, pageSize);
    res.json(payload);
  } catch (err) {
    console.error("P5 GET models error:", err);
    res.status(500).json({ error: "Gagal memuat katalog & registry model Phase 5." });
  }
});

app.post(
  "/api/economic-forecast/models",
  requireAuth,
  requirePermission("run_forecast"),
  analyticsRateLimit,
  async (req: AuthRequest, res) => {
    try {
      const schema = z.object({
        code: z.string().min(3).max(50).regex(/^[A-Z0-9_]+$/),
        name: z.string().min(3).max(120),
        family: z.string().min(2).max(40),
        indicatorCode: z.string().min(2),
        horizonSteps: z.number().int().min(1).max(60).default(6),
        description: z.string().max(400).optional(),
        hyperparameters: z.record(z.string(), z.unknown()).optional(),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: "Parameter model tidak valid.", details: parsed.error.flatten() });
      }
      const orgId = getOrgId(req);
      const created = await createRegisteredModel({
        organizationId: orgId,
        actorUid: req.dbUser!.uid,
        actorRole: req.dbUser!.role,
        ...parsed.data,
      });
      res.status(201).json(created);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : "Gagal mendaftarkan model Phase 5." });
    }
  }
);

app.get("/api/economic-forecast/models/:id", requireAuth, async (req: AuthRequest, res) => {
  try {
    const orgId = getOrgId(req);
    const id = String(req.params.id);
    await ensurePhase5SeedData(orgId, req.dbUser!.uid);

    const [mv] = await db
      .select()
      .from(forecastModelVersions)
      .where(and(eq(forecastModelVersions.id, id), eq(forecastModelVersions.organizationId, orgId)))
      .limit(1);

    const targetVersion =
      mv ??
      (
        await db
          .select()
          .from(forecastModelVersions)
          .where(and(eq(forecastModelVersions.modelId, id), eq(forecastModelVersions.organizationId, orgId)))
          .orderBy(desc(forecastModelVersions.createdAt))
          .limit(1)
      )[0];

    if (!targetVersion) {
      return res.status(404).json({ error: "Model version tidak ditemukan." });
    }

    const [model] = await db.select().from(forecastModels).where(eq(forecastModels.id, targetVersion.modelId)).limit(1);
    const [trainingRuns, validationRuns, metrics, approvals, monitoring] = await Promise.all([
      db.select().from(forecastTrainingRuns).where(eq(forecastTrainingRuns.modelVersionId, targetVersion.id)).orderBy(desc(forecastTrainingRuns.createdAt)).limit(10),
      db.select().from(forecastValidationRuns).where(eq(forecastValidationRuns.modelVersionId, targetVersion.id)).orderBy(desc(forecastValidationRuns.createdAt)).limit(10),
      db.select().from(forecastMetrics).where(eq(forecastMetrics.modelVersionId, targetVersion.id)).orderBy(desc(forecastMetrics.createdAt)).limit(10),
      db.select().from(forecastApprovals).where(eq(forecastApprovals.modelVersionId, targetVersion.id)).orderBy(desc(forecastApprovals.createdAt)).limit(10),
      db.select().from(forecastMonitoring).where(eq(forecastMonitoring.modelVersionId, targetVersion.id)).orderBy(desc(forecastMonitoring.createdAt)).limit(10),
    ]);

    res.json({ model, modelVersion: targetVersion, trainingRuns, validationRuns, metrics, approvals, monitoring });
  } catch (err) {
    console.error("P5 GET model detail error:", err);
    res.status(500).json({ error: "Gagal mengambil detail model Phase 5." });
  }
});

app.post(
  "/api/economic-forecast/models/:id/train",
  requireAuth,
  requirePermission("run_forecast"),
  analyticsRateLimit,
  async (req: AuthRequest, res) => {
    try {
      const schema = z.object({ cutoffDate: z.string().optional() });
      const parsed = schema.safeParse(req.body ?? {});
      if (!parsed.success) return res.status(400).json({ error: "Payload training tidak valid." });

      const orgId = getOrgId(req);
      const out = await trainRegisteredModelVersion({
        organizationId: orgId,
        modelVersionOrModelId: String(req.params.id),
        actorUid: req.dbUser!.uid,
        actorRole: req.dbUser!.role,
        cutoffDate: parsed.data.cutoffDate,
      });
      res.json(out);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : "Training model gagal." });
    }
  }
);

app.post(
  "/api/economic-forecast/models/:id/validate",
  requireAuth,
  requirePermission("run_forecast"),
  analyticsRateLimit,
  async (req: AuthRequest, res) => {
    try {
      const schema = z.object({
        validationMethod: z
          .enum(["holdout", "expanding_window", "rolling_window", "walk_forward", "rolling_origin", "vintage_aware"])
          .default("walk_forward"),
        benchmarkName: z.enum(["Naive", "SeasonalNaive", "HistoricalMean", "RandomWalk", "Drift"]).default("RandomWalk"),
        cutoffDate: z.string().optional(),
      });
      const parsed = schema.safeParse(req.body ?? {});
      if (!parsed.success) return res.status(400).json({ error: "Parameter validasi tidak valid." });

      const orgId = getOrgId(req);
      const out = await validateRegisteredModelVersion({
        organizationId: orgId,
        modelVersionOrModelId: String(req.params.id),
        actorUid: req.dbUser!.uid,
        actorRole: req.dbUser!.role,
        validationMethod: parsed.data.validationMethod as ValidationSplitMethod,
        benchmarkName: parsed.data.benchmarkName as BenchmarkType,
        cutoffDate: parsed.data.cutoffDate,
      });
      res.json(out);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : "Validasi backtesting gagal." });
    }
  }
);

app.post(
  "/api/economic-forecast/run",
  requireAuth,
  requirePermission("run_forecast"),
  analyticsRateLimit,
  async (req: AuthRequest, res) => {
    try {
      const schema = z.object({
        indicatorCode: z.string().min(2),
        modelCode: z.string().min(2).default("AUTO_ARIMA"),
        horizonSteps: z.number().int().min(1).max(60).default(6),
        cutoffDate: z.string().optional(),
        idempotencyKey: z.string().optional(),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: "Parameter eksekusi forecast tidak valid.", details: parsed.error.flatten() });
      }
      const orgId = getOrgId(req);
      await ensurePhase5SeedData(orgId, req.dbUser!.uid);
      const headerIdem = typeof req.headers["idempotency-key"] === "string" ? req.headers["idempotency-key"] : undefined;
      const out = await executeForecastPipeline({
        organizationId: orgId,
        actorUid: req.dbUser!.uid,
        actorRole: req.dbUser!.role,
        indicatorCode: parsed.data.indicatorCode,
        modelCode: parsed.data.modelCode,
        horizonSteps: parsed.data.horizonSteps,
        cutoffDate: parsed.data.cutoffDate,
        idempotencyKey: parsed.data.idempotencyKey ?? headerIdem,
        companyId: req.dbUser!.activeCompanyId,
      });
      res.json(out);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : "Eksekusi forecasting gagal." });
    }
  }
);

app.get("/api/economic-forecast/jobs/:id", requireAuth, async (req: AuthRequest, res) => {
  try {
    const orgId = getOrgId(req);
    const [job] = await db
      .select()
      .from(forecastJobs)
      .where(and(eq(forecastJobs.id, String(req.params.id)), eq(forecastJobs.organizationId, orgId)))
      .limit(1);
    if (!job) return res.status(404).json({ error: "Forecast job tidak ditemukan." });
    res.json({ job });
  } catch (err) {
    res.status(500).json({ error: "Gagal memuat status job forecast." });
  }
});

app.get("/api/economic-forecast/results/:id", requireAuth, async (req: AuthRequest, res) => {
  try {
    const orgId = getOrgId(req);
    const detail = await getForecastResultDetail(orgId, String(req.params.id));
    if (!detail) return res.status(404).json({ error: "Hasil forecast tidak ditemukan." });
    res.json(detail);
  } catch (err) {
    res.status(500).json({ error: "Gagal mengambil hasil forecast." });
  }
});

app.get("/api/economic-forecast/results/:id/metrics", requireAuth, async (req: AuthRequest, res) => {
  try {
    const orgId = getOrgId(req);
    const detail = await getForecastResultDetail(orgId, String(req.params.id));
    if (!detail) return res.status(404).json({ error: "Metrik forecast tidak ditemukan." });
    res.json({
      runGroupId: detail.runGroupId,
      model: detail.model,
      modelVersion: detail.modelVersion,
      metrics: detail.metricRow,
    });
  } catch (err) {
    res.status(500).json({ error: "Gagal mengambil metrik forecast." });
  }
});

app.get("/api/economic-forecast/results/:id/narrative", requireAuth, async (req: AuthRequest, res) => {
  try {
    const orgId = getOrgId(req);
    const detail = await getForecastResultDetail(orgId, String(req.params.id));
    if (!detail) return res.status(404).json({ error: "Narasi forecast tidak ditemukan." });
    res.json({
      runGroupId: detail.runGroupId,
      narrative: detail.narrativeRow,
      recommendations: detail.recommendations,
    });
  } catch (err) {
    res.status(500).json({ error: "Gagal mengambil narasi forecast." });
  }
});

app.post(
  "/api/economic-forecast/ensemble",
  requireAuth,
  requirePermission("run_forecast"),
  analyticsRateLimit,
  async (req: AuthRequest, res) => {
    try {
      const schema = z.object({
        indicatorCode: z.string().min(2),
        method: z
          .enum(["simple_average", "weighted_average", "inverse_error", "rolling_performance", "stacking", "bma"])
          .default("inverse_error"),
        horizonSteps: z.number().int().min(1).max(36).default(6),
        cutoffDate: z.string().optional(),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) return res.status(400).json({ error: "Parameter ensemble tidak valid." });

      const orgId = getOrgId(req);
      const out = await executeEnsembleRun({
        organizationId: orgId,
        actorUid: req.dbUser!.uid,
        actorRole: req.dbUser!.role,
        indicatorCode: parsed.data.indicatorCode,
        method: parsed.data.method as EnsembleMethod,
        horizonSteps: parsed.data.horizonSteps,
        cutoffDate: parsed.data.cutoffDate,
      });
      res.json(out);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : "Eksekusi ensemble gagal." });
    }
  }
);

app.post(
  "/api/economic-forecast/nowcast",
  requireAuth,
  requirePermission("run_forecast"),
  analyticsRateLimit,
  async (req: AuthRequest, res) => {
    try {
      const schema = z.object({
        targetIndicatorCode: z.string().min(2).default("IDN_GDP_YOY"),
        method: z
          .enum(["bridge_equation", "midas", "dynamic_factor", "kalman_state", "bayesian_nowcast", "mf_var"])
          .default("midas"),
        cutoffDate: z.string().optional(),
      });
      const parsed = schema.safeParse(req.body ?? {});
      if (!parsed.success) return res.status(400).json({ error: "Parameter nowcast tidak valid." });

      const orgId = getOrgId(req);
      const out = await executeNowcastRun({
        organizationId: orgId,
        actorUid: req.dbUser!.uid,
        actorRole: req.dbUser!.role,
        targetIndicatorCode: parsed.data.targetIndicatorCode,
        method: parsed.data.method as NowcastMethod,
        cutoffDate: parsed.data.cutoffDate,
      });
      res.json(out);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : "Eksekusi nowcast gagal." });
    }
  }
);

app.get("/api/economic-forecast/model-registry", requireAuth, async (req: AuthRequest, res) => {
  try {
    const orgId = getOrgId(req);
    await ensurePhase5SeedData(orgId, req.dbUser!.uid);
    const data = await getPhase5OverviewAndRegistry(orgId, 1, 50);
    res.json({
      models: data.models,
      modelVersions: data.modelVersions,
      approvals: data.approvals,
      auditLogs: data.auditLogs,
      multiAgentContracts: PHASE5_MULTI_AGENT_CONTRACTS,
    });
  } catch (err) {
    res.status(500).json({ error: "Gagal memuat Model Registry Phase 5." });
  }
});

app.get("/api/economic-forecast/monitoring", requireAuth, async (req: AuthRequest, res) => {
  try {
    const orgId = getOrgId(req);
    await ensurePhase5SeedData(orgId, req.dbUser!.uid);
    const [monitoringRows, driftEvents, jobs] = await Promise.all([
      db.select().from(forecastMonitoring).where(eq(forecastMonitoring.organizationId, orgId)).orderBy(desc(forecastMonitoring.createdAt)).limit(30),
      db.select().from(forecastDriftEvents).where(eq(forecastDriftEvents.organizationId, orgId)).orderBy(desc(forecastDriftEvents.createdAt)).limit(30),
      db.select().from(forecastJobs).where(eq(forecastJobs.organizationId, orgId)).orderBy(desc(forecastJobs.startedAt)).limit(30),
    ]);
    res.json({ monitoring: monitoringRows, driftEvents, jobs });
  } catch (err) {
    res.status(500).json({ error: "Gagal memuat pemantauan drift & monitoring." });
  }
});

app.post(
  "/api/economic-forecast/approvals",
  requireAuth,
  requirePermission("approve_model"),
  async (req: AuthRequest, res) => {
    try {
      const schema = z.object({
        modelVersionId: z.string().uuid(),
        toStage: z.enum(["DRAFT", "TRAINED", "VALIDATED", "APPROVED", "DEPLOYED", "MONITORING", "RETIRED"]),
        decision: z.enum(["approved", "rejected", "promoted", "retired", "revalidation_requested"]),
        rationale: z.string().min(5).max(500),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) return res.status(400).json({ error: "Data persetujuan governance model tidak valid." });

      const orgId = getOrgId(req);
      const out = await transitionModelGovernanceStage({
        organizationId: orgId,
        modelVersionId: parsed.data.modelVersionId,
        toStage: parsed.data.toStage as ModelLifecycleStage,
        decision: parsed.data.decision,
        rationale: parsed.data.rationale,
        actorUid: req.dbUser!.uid,
        actorRole: req.dbUser!.role,
      });
      res.json(out);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : "Transisi tata kelola model ditolak." });
    }
  }
);

app.post(
  "/api/economic-forecast/reconcile",
  requireAuth,
  requirePermission("run_forecast"),
  async (req: AuthRequest, res) => {
    try {
      const records = await reconcileAllModules(req.dbUser!.uid);
      const phase5 = records.filter((r) => r.phaseId === 5);
      res.json({ reconciledCount: phase5.length, modules: phase5 });
    } catch (err) {
      res.status(500).json({ error: "Gagal merekonsiliasi modul Phase 5." });
    }
  }
);

app.post(
  "/api/economic-forecast/labs/:labType",
  requireAuth,
  requirePermission("run_forecast"),
  analyticsRateLimit,
  async (req: AuthRequest, res) => {
    try {
      const labSchema = z.enum(["arima", "var_vecm", "bayesian", "statespace", "garch", "ml", "dl", "backtest"]);
      const labParsed = labSchema.safeParse(req.params.labType);
      if (!labParsed.success) return res.status(400).json({ error: "Jenis lab ekonometrika tidak valid." });

      const bodySchema = z.object({
        primaryIndicatorCode: z.string().min(2).default("IDN_CPI_YOY"),
        variableCodes: z.array(z.string()).optional(),
        horizonSteps: z.number().int().min(1).max(36).default(6),
        subMethod: z.string().optional(),
        cutoffDate: z.string().optional(),
      });
      const parsed = bodySchema.safeParse(req.body ?? {});
      if (!parsed.success) return res.status(400).json({ error: "Parameter lab tidak valid." });

      const out = await runSpecializedEconometricLab({
        labType: labParsed.data,
        ...parsed.data,
      });
      res.json(out);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : "Eksekusi laboratorium ekonometrika gagal." });
    }
  }
);

app.get("/api/economic-forecast/formulas", requireAuth, async (_req: AuthRequest, res) => {
  res.json({ formulas: PHASE5_FORMULA_INVENTORY, multiAgentContracts: PHASE5_MULTI_AGENT_CONTRACTS });
});

app.get("/api/economic-forecast/vintages", requireAuth, async (req: AuthRequest, res) => {
  try {
    const orgId = getOrgId(req);
    await ensurePhase5SeedData(orgId, req.dbUser!.uid);
    const data = await getPhase5OverviewAndRegistry(orgId, 1, 20);
    res.json({ vintages: data.vintages, ensembleRuns: data.ensembleRuns, nowcasts: data.nowcasts });
  } catch (err) {
    res.status(500).json({ error: "Gagal memuat histori vintage Phase 5." });
  }
});

// ============================================================================
// MACROECONOMIC INTELLIGENCE OS (15-HUB UNIFIED ARCHITECTURE)
// ============================================================================

const macroShockSchema = z.object({
  preset: z.enum(["baseline", "bull", "bear", "stagflation", "custom"]).default("custom"),
  gdpShockPp: z.number().min(-10).max(10).default(0),
  inflationShockPp: z.number().min(-5).max(15).default(0),
  rateShockBps: z.number().min(-500).max(800).default(0),
  fxShockPct: z.number().min(-25).max(45).default(0),
  commodityShockPct: z.number().min(-60).max(120).default(0),
  fiscalPrimaryShockPp: z.number().min(-6).max(6).default(0),
  horizonMonths: z.number().int().min(3).max(36).default(12),
});

const policyDsaSchema = z.object({
  taylor: z
    .object({
      neutralRealRate: z.number().min(-2).max(8).optional(),
      targetInflation: z.number().min(0).max(10).optional(),
      outputGapPct: z.number().min(-8).max(8).optional(),
      inflationWeight: z.number().min(0).max(3).optional(),
      outputWeight: z.number().min(0).max(3).optional(),
    })
    .optional(),
  dsa: z
    .object({
      initialDebtGdp: z.number().min(5).max(250).optional(),
      nominalInterestRatePct: z.number().min(0).max(25).optional(),
      nominalGdpGrowthPct: z.number().min(-10).max(25).optional(),
      primaryBalancePctGdp: z.number().min(-15).max(10).optional(),
    })
    .optional(),
});

app.get("/api/v1/macro-os/hubs", requireAuth, async (_req: AuthRequest, res) => {
  try {
    const payload = await getAllMacroHubsSummary();
    res.json(payload);
  } catch (err) {
    console.error("macro-os/hubs error:", err);
    res.status(500).json({ error: "Gagal memuat katalog 15 Hub Makroekonomi." });
  }
});

app.get("/api/v1/macro-os/hubs/:hubId", requireAuth, async (req: AuthRequest, res) => {
  try {
    const dossier = await getMacroHubDossier(req.params.hubId);
    if (!dossier) {
      res.status(404).json({ error: "Hub tidak ditemukan." });
      return;
    }
    res.json(dossier);
  } catch (err) {
    console.error("macro-os/hubs/:hubId error:", err);
    res.status(500).json({ error: "Gagal memuat dosir hub makroekonomi." });
  }
});

app.get("/api/v1/macro-os/intelligence", requireAuth, async (_req: AuthRequest, res) => {
  try {
    const bundle = await getMacroOsIntelligenceBundle();
    res.json(bundle);
  } catch (err) {
    console.error("macro-os/intelligence error:", err);
    res.status(500).json({ error: "Gagal menghitung intelijen makroekonomi lintas domain." });
  }
});

app.post("/api/v1/macro-os/simulate", requireAuth, async (req: AuthRequest, res) => {
  const parsed = macroShockSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Parameter simulasi tidak valid.", details: parsed.error.flatten() });
    return;
  }
  try {
    const simulation = await runMacroOsSimulation(parsed.data);
    res.json(simulation);
  } catch (err) {
    console.error("macro-os/simulate error:", err);
    res.status(500).json({ error: "Gagal menjalankan simulasi shock makroekonomi." });
  }
});

app.post("/api/v1/macro-os/policy-dsa", requireAuth, async (req: AuthRequest, res) => {
  const parsed = policyDsaSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Parameter Taylor Rule / DSA tidak valid.", details: parsed.error.flatten() });
    return;
  }
  try {
    const result = await runCustomTaylorAndDsa(parsed.data);
    res.json(result);
  } catch (err) {
    console.error("macro-os/policy-dsa error:", err);
    res.status(500).json({ error: "Gagal menghitung fungsi reaksi bank sentral & DSA." });
  }
});

app.get("/api/v1/macro-os/data-sources/registry", requireAuth, async (_req: AuthRequest, res) => {
  try {
    const registry = await getVerifiedDataSourceRegistry();
    res.json(registry);
  } catch (err) {
    console.error("macro-os/data-sources/registry error:", err);
    res.status(500).json({ error: "Gagal memuat registry sumber data terverifikasi." });
  }
});

app.get("/api/v1/macro-os/world-map", requireAuth, async (req: AuthRequest, res) => {
  try {
    const parsed = z.enum(["gdp", "cpi", "debt", "unemployment"]).safeParse(req.query.metric ?? "gdp");
    if (!parsed.success) {
      res.status(400).json({ error: "Metric peta tidak valid. Pilih: gdp, cpi, debt, atau unemployment." });
      return;
    }
    const payload = await getGlobalWorldMapData(parsed.data as WorldMapMetric);
    res.json(payload);
  } catch (err) {
    console.error("macro-os/world-map error:", err);
    res.status(502).json({ error: "Gagal memuat data peta global langsung dari World Bank API v2." });
  }
});

app.get("/api/v1/macro-os/imf-oecd-outlook", requireAuth, async (_req: AuthRequest, res) => {
  try {
    const payload = await getImfOecdLiveOutlook();
    res.json(payload);
  } catch (err) {
    console.error("macro-os/imf-oecd-outlook error:", err);
    res.status(502).json({ error: "Gagal memuat proyeksi live IMF WEO & OECD CLI." });
  }
});

app.get("/api/v1/macro-os/yield-commodity-live", requireAuth, async (_req: AuthRequest, res) => {
  try {
    const payload = await getYieldCurveAndCommodityLive();
    res.json(payload);
  } catch (err) {
    console.error("macro-os/yield-commodity-live error:", err);
    res.status(502).json({ error: "Gagal memuat kurva imbal hasil obligasi & komoditas live." });
  }
});

app.get("/api/v1/macro-os/external-capital-flow", requireAuth, async (_req: AuthRequest, res) => {
  try {
    const payload = await getExternalVulnerabilityBundle();
    res.json(payload);
  } catch (err) {
    console.error("macro-os/external-capital-flow error:", err);
    res.status(500).json({ error: "Gagal memuat intelijen arus modal & kerentanan eksternal." });
  }
});

app.get("/api/v1/macro-os/g20-asean-scorecard", requireAuth, async (_req: AuthRequest, res) => {
  try {
    const payload = await getG20AseanMacroScorecard();
    res.json(payload);
  } catch (err) {
    console.error("macro-os/g20-asean-scorecard error:", err);
    res.status(502).json({ error: "Gagal memuat scorecard kesehatan makro G20 & ASEAN." });
  }
});

app.get("/api/v1/macro-os/central-bank-rss", requireAuth, async (_req: AuthRequest, res) => {
  try {
    const payload = await getCentralBankRssFeed();
    res.json(payload);
  } catch (err) {
    console.error("macro-os/central-bank-rss error:", err);
    res.status(502).json({ error: "Gagal memuat feed RSS bank sentral resmi." });
  }
});

app.post("/api/v1/macro-os/sync-live", requireAuth, async (req: AuthRequest, res) => {
  try {
    const uid = req.dbUser?.uid ?? "public";
    const [fxRes, wbRes, imfRes, oecdRes, ustRes, cgRes] = await Promise.all([
      syncOfficialSource("FRANKFURTER_ECB", uid),
      syncOfficialSource("WORLD_BANK", uid),
      syncOfficialSource("IMF_WEO", uid),
      syncOfficialSource("OECD", uid),
      syncOfficialSource("US_TREASURY", uid),
      syncOfficialSource("COINGECKO_SPOT", uid),
    ]);
    res.json({
      syncedAt: new Date().toISOString(),
      results: [fxRes, wbRes, imfRes, oecdRes, ustRes, cgRes],
    });
  } catch (err) {
    console.error("macro-os/sync-live error:", err);
    res.status(500).json({ error: "Gagal melakukan sinkronisasi live API resmi." });
  }
});

app.get("/api/v1/system/erd-telemetry", requireAuth, async (_req: AuthRequest, res) => {
  const startedAt = Date.now();
  try {
    const pool = createPool();
    const [statsRes, fkRes, exactRes] = await Promise.all([
      pool.query<{ table_name: string; row_count: number }>(
        `SELECT relname AS table_name, GREATEST(n_live_tup, 0)::int AS row_count
         FROM pg_stat_user_tables
         WHERE schemaname = 'public'
         ORDER BY relname`
      ),
      pool.query<{ fk_count: number }>(
        `SELECT COUNT(*)::int AS fk_count
         FROM information_schema.table_constraints
         WHERE constraint_type = 'FOREIGN KEY' AND table_schema = 'public'`
      ),
      pool.query<{ tbl: string; cnt: number }>(
        `SELECT 'organizations' AS tbl, COUNT(*)::int AS cnt FROM organizations
         UNION ALL SELECT 'companies', COUNT(*)::int FROM companies
         UNION ALL SELECT 'users', COUNT(*)::int FROM users
         UNION ALL SELECT 'economic_sources', COUNT(*)::int FROM economic_sources
         UNION ALL SELECT 'economic_indicators', COUNT(*)::int FROM economic_indicators
         UNION ALL SELECT 'economic_observations', COUNT(*)::int FROM economic_observations
         UNION ALL SELECT 'economic_calculations', COUNT(*)::int FROM economic_calculations
         UNION ALL SELECT 'economic_alerts', COUNT(*)::int FROM economic_alerts
         UNION ALL SELECT 'forecast_models', COUNT(*)::int FROM forecast_models
         UNION ALL SELECT 'forecast_runs', COUNT(*)::int FROM forecast_runs
         UNION ALL SELECT 'economic_forecasts', COUNT(*)::int FROM economic_forecasts
         UNION ALL SELECT 'economic_scenarios', COUNT(*)::int FROM economic_scenarios
         UNION ALL SELECT 'financial_impact_runs', COUNT(*)::int FROM financial_impact_runs
         UNION ALL SELECT 'ai_agent_runs', COUNT(*)::int FROM ai_agent_runs
         UNION ALL SELECT 'economic_reports', COUNT(*)::int FROM economic_reports
         UNION ALL SELECT 'module_registry', COUNT(*)::int FROM module_registry`
      ),
    ]);

    const rowCountsByTable: Record<string, number> = {};
    for (const r of statsRes.rows) {
      rowCountsByTable[r.table_name] = Number(r.row_count) || 0;
    }
    for (const r of exactRes.rows) {
      rowCountsByTable[r.tbl] = Number(r.cnt) || 0;
    }

    const totalRows = Object.values(rowCountsByTable).reduce((s, n) => s + n, 0);
    res.json({
      generatedAt: new Date().toISOString(),
      latencyMs: Date.now() - startedAt,
      tableCount: statsRes.rows.length || 79,
      fkCount: fkRes.rows[0]?.fk_count ?? 82,
      totalRows,
      rowCountsByTable,
    });
  } catch (err) {
    console.error("system/erd-telemetry error:", err);
    res.status(500).json({ error: "Gagal mengambil telemetri skema database PostgreSQL." });
  }
});

app.use("/api", (_req, res) => {
  res.status(404).json({ error: "API endpoint not found." });
});

app.use(
  (
    err: unknown,
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction
  ) => {
    const status =
      typeof err === "object" &&
      err !== null &&
      "status" in err &&
      typeof (err as { status: unknown }).status === "number"
        ? (err as { status: number }).status
        : 500;
    const message =
      err instanceof Error ? err.message : "Internal server error.";
    console.error("Express unhandled error:", err);
    if (!res.headersSent) {
      res.status(status).json({ error: message });
    }
  }
);

async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Economic Intelligence OS server listening on port ${PORT}`);
  });
}

const isServerlessRuntime = Boolean(
  process.env.VERCEL ||
    process.env.AWS_LAMBDA_FUNCTION_NAME ||
    process.env.DISABLE_AUTO_START === "1"
);

if (!isServerlessRuntime) {
  startServer();
}

export { app };
export default app;
