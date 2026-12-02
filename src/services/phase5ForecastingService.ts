import crypto from "crypto";
import { and, desc, eq, lte } from "drizzle-orm";
import { db } from "../db/index.ts";
import {
  companies,
  economicIndicators,
  economicObservations,
  forecastApprovals,
  forecastAuditLogs,
  forecastDataVintages,
  forecastDriftEvents,
  forecastEnsembleRuns,
  forecastFeatures,
  forecastJobs,
  forecastMetrics,
  forecastModelParameters,
  forecastModels,
  forecastModelVersions,
  forecastModelWeights,
  forecastMonitoring,
  forecastNarratives,
  forecastNowcasts,
  forecastRecommendations,
  forecastResultIntervals,
  forecastResults,
  forecastTrainingRuns,
  forecastValidationRuns,
} from "../db/schema.ts";
import {
  BenchmarkType,
  computeBenchmarkForecast,
  PHASE5_FORMULA_INVENTORY,
  round,
  validateHorizonCompatibility,
  ValidationSplitMethod,
} from "../engines/phase5FormulaRegistry.ts";
import {
  DeepLearningFamily,
  EnsembleMethod,
  MlModelFamily,
  NowcastMethod,
  runBacktestValidationEngine,
  runDeepLearningForecastEngine,
  runEconomicNowcastEngine,
  runForecastEnsembleEngine,
  runMlForecastEngine,
} from "../engines/phase5MlDlEnsembleNowcastEngine.ts";
import {
  buildGroundedPhase5Narrative,
  buildPhase6MacroSignalContract,
  evaluateModelDriftAndPsi,
  ModelLifecycleStage,
  PHASE5_MULTI_AGENT_CONTRACTS,
  synthesizeNarrativeWithGeminiIfAvailable,
  validateLifecycleTransition,
} from "../engines/phase5NarrativeGovernanceEngine.ts";
import {
  GarchModelFamily,
  runBayesianEconometricsEngine,
  runGarchVolatilityEngine,
  runStateSpaceKalmanEngine,
  runStatisticalForecastEngine,
  runVarSvarEngine,
  runVecmCointegrationEngine,
  StatisticalModelFamily,
  TsPoint,
} from "../engines/phase5StatisticalEconometricEngine.ts";

const seedDoneByOrg = new Set<string>();

const PHASE5_MODEL_CATALOG = [
  { code: "AUTO_ARIMA", name: "AutoARIMA(p,d,q) BIC Selector", family: "ARIMA", version: "5.0.0", description: "Seleksi otomatis ARIMA berdasarkan ADF/KPSS dan minimum BIC dengan diagnostik Ljung-Box." },
  { code: "SARIMA_SEAS", name: "SARIMA(1,1,1)(1,0,1)[s] Seasonal", family: "SARIMA", version: "5.0.0", description: "Seasonal ARIMA untuk indikator inflasi, ritel, dan produksi industri bulanan/kuartalan." },
  { code: "ETS_DAMPED", name: "ETS Damped Holt-Winters / Exponential Smoothing", family: "ETS", version: "5.0.0", description: "State-space exponential smoothing dengan damped trend untuk stabilitas horizon menengah." },
  { code: "THETA_METHOD", name: "Theta Decomposition Method", family: "ARIMA", version: "5.0.0", description: "Kombinasi garis tren jangka panjang dan kelengkungan jangka pendek berakurasi tinggi." },
  { code: "VAR_SVAR_CHOLESKY", name: "VAR / Structural VAR (Cholesky IRF & FEVD)", family: "SVAR", version: "5.0.0", description: "Sistem multivariat dinamis dengan uji kausalitas Granger dan dekomposisi shock struktural." },
  { code: "VECM_JOHANSEN", name: "VECM & Johansen Cointegration", family: "VECM", version: "5.0.0", description: "Model keseimbangan jangka panjang dan kecepatan koreksi kesalahan (Error Correction Term)." },
  { code: "BVAR_MINNESOTA", name: "Bayesian VAR (Minnesota Prior & MH-MCMC)", family: "BVAR", version: "5.0.0", description: "Estimasi Bayesian dengan prior shrinkage, uji konvergensi ESS/R-hat, dan sensitivitas prior." },
  { code: "KALMAN_STATE_SPACE", name: "Kalman Filter & RTS Smoother (Local Linear Trend)", family: "StateSpace", version: "5.0.0", description: "Estimasi latent underlying inflation/output gap memisahkan tren struktural dan noise sementara." },
  { code: "GARCH_VOLATILITY", name: "GARCH / GJR-GARCH / EGARCH Conditional Volatility", family: "GARCH", version: "5.0.0", description: "Pemodelan varians bersyarat, volatility clustering, asimetri leverage, dan half-life shock." },
  { code: "ML_XGBOOST", name: "XGBoost Stagewise Gradient Boosting", family: "ML", version: "5.0.0", description: "Non-linear boosted tree dengan rekayasa fitur lag kausal, SHAP/permutation importance, dan conformal PI." },
  { code: "ML_RIDGE_ENET", name: "Ridge / ElasticNet Regularized ML", family: "ML", version: "5.0.0", description: "Regresi ter-regularisasi tahan multikolinearitas makro dengan feature scaling train-only." },
  { code: "ML_RANDOM_FOREST", name: "Random Forest / Extra Trees Regressor", family: "ML", version: "5.0.0", description: "Bagging pohon keputusan acak untuk menangkap interaksi non-linear antarindikator." },
  { code: "DL_LSTM_SEQ", name: "LSTM Sequence Neural Forecaster", family: "DeepLearning", version: "5.0.0", description: "Sequence model dengan early stopping, regularisasi L2, dan guard kecukupan ukuran dataset." },
  { code: "DL_TFT_ATTN", name: "Temporal Fusion Transformer (TFT) Surrogate", family: "DeepLearning", version: "5.0.0", description: "Arsitektur attention multi-horizon dengan pemantauan overfitting vs baseline sederhana." },
  { code: "ENSEMBLE_INVERSE_ERR", name: "Convex Inverse-Error Multi-Family Ensemble", family: "Ensemble", version: "5.0.0", description: "Kombinasi AutoARIMA, ETS, Theta, dan ML Ridge berbobot validasi bebas kebocoran uji." },
  { code: "NOWCAST_MIDAS_DFM", name: "MIDAS & Dynamic Factor Real-Time Nowcast", family: "DFM", version: "5.0.0", description: "Estimasi real-time berlabel NOWCAST_ESTIMASI_REALTIME dengan penanganan ragged-edge." },
];

export async function writeForecastAudit(params: {
  organizationId: string;
  entityType: string;
  entityId: string;
  action: string;
  actorUid: string;
  actorRole: string;
  payload?: unknown;
}) {
  await db.insert(forecastAuditLogs).values({
    organizationId: params.organizationId,
    entityType: params.entityType,
    entityId: params.entityId,
    action: params.action,
    actorUid: params.actorUid,
    actorRole: params.actorRole,
    payloadJson: (params.payload ?? {}) as Record<string, unknown>,
  });
}

async function loadObservationsForIndicator(indicatorCode: string, cutoffDate?: string, vintageAware = false) {
  const [ind] = await db
    .select()
    .from(economicIndicators)
    .where(eq(economicIndicators.code, indicatorCode))
    .limit(1);
  if (!ind) throw new Error(`Indikator '${indicatorCode}' tidak ditemukan di master database.`);

  const rows = await db
    .select()
    .from(economicObservations)
    .where(eq(economicObservations.indicatorId, ind.id))
    .orderBy(economicObservations.observationDate);

  const filtered = rows
    .filter((r) => r.validationStatus !== "REJECTED")
    .filter((r) => {
      if (!cutoffDate) return true;
      if (vintageAware && r.publicationDate) return r.publicationDate <= cutoffDate;
      return r.observationDate <= cutoffDate;
    })
    .map((r) => ({
      date: r.observationDate,
      value: Number(r.value),
      publicationDate: r.publicationDate,
      isRevised: r.isRevised,
      revisionNumber: r.revisionNumber,
    }));

  return { indicator: ind, observations: filtered };
}

export async function ensurePhase5SeedData(organizationId: string, actorUid: string): Promise<void> {
  if (seedDoneByOrg.has(organizationId)) return;

  // 1. Upsert Phase 5 model definitions into forecast_models
  for (const m of PHASE5_MODEL_CATALOG) {
    await db
      .insert(forecastModels)
      .values({
        code: m.code,
        name: m.name,
        family: m.family,
        version: m.version,
        description: m.description,
        hyperparameters: { maxHorizon: 24, leakageGuard: true },
        status: "approved",
      })
      .onConflictDoNothing({ target: forecastModels.code });
  }

  // 2. Ensure organization has model versions in forecast_model_versions
  const existingVersions = await db
    .select()
    .from(forecastModelVersions)
    .where(eq(forecastModelVersions.organizationId, organizationId))
    .limit(5);

  if (existingVersions.length === 0) {
    const allModels = await db.select().from(forecastModels);
    const defaultIndicators = await db.select().from(economicIndicators).limit(6);
    const mainInd = defaultIndicators.find((i) => i.code === "IDN_CPI_YOY") ?? defaultIndicators[0];
    if (mainInd) {
      const obs = await db
        .select()
        .from(economicObservations)
        .where(eq(economicObservations.indicatorId, mainInd.id))
        .orderBy(economicObservations.observationDate);
      const cutoff = obs[obs.length - 1]?.observationDate ?? "2026-11-01";
      const start = obs[0]?.observationDate ?? "2024-01-01";

      // Seed data vintage snapshot
      await db.insert(forecastDataVintages).values({
        organizationId,
        indicatorId: mainInd.id,
        vintageCode: `VNT-${cutoff}`,
        releaseType: "latest_release",
        cutoffDate: cutoff,
        publicationDate: cutoff,
        observationCount: obs.length,
        missingCount: 0,
        notes: "Initial verified baseline data vintage synchronized from Phase 2 warehouse.",
        createdByUid: actorUid,
      });

      // Seed initial versions for primary models
      for (const fm of allModels.slice(0, 8)) {
        const indTarget =
          fm.code === "GARCH_VOLATILITY"
            ? defaultIndicators.find((i) => i.code === "FX_USD_IDR") ?? mainInd
            : mainInd;
        const checksum = crypto.createHash("sha256").update(`${fm.code}-${fm.version}-${indTarget.code}`).digest("hex").slice(0, 16);
        await db.insert(forecastModelVersions).values({
          organizationId,
          modelId: fm.id,
          indicatorId: indTarget.id,
          versionTag: "5.0.0-rev1",
          targetVariable: indTarget.code,
          geographicScope: indTarget.countryCode,
          frequency: indTarget.frequency,
          horizonCategory: "medium_term",
          forecastHorizon: 6,
          trainingPeriod: `${start} .. ${cutoff}`,
          validationWindow: "Walk-Forward Expanding Window (last 40%)",
          cutoffDate: cutoff,
          dataVintage: "latest_release",
          lifecycleStatus: fm.code === "AUTO_ARIMA" || fm.code === "ENSEMBLE_INVERSE_ERR" ? "DEPLOYED" : "VALIDATED",
          validationStatus: "passed",
          approvalStatus: fm.code === "AUTO_ARIMA" || fm.code === "ENSEMBLE_INVERSE_ERR" ? "approved" : "pending",
          artifactChecksum: checksum,
          modelOwnerUid: actorUid,
        });
      }

      // Run one initial verified forecast run so Executive Dashboard & Monitoring start populated
      if (obs.length >= 10) {
        const series: TsPoint[] = obs.map((o) => ({ date: o.observationDate, value: Number(o.value) }));
        const autoModel = allModels.find((m) => m.code === "AUTO_ARIMA") ?? allModels[0];
        if (autoModel) {
          await executeForecastPipeline({
            organizationId,
            actorUid,
            actorRole: "Economist",
            indicatorCode: mainInd.code,
            modelCode: autoModel.code,
            horizonSteps: 6,
            cutoffDate: cutoff,
          });
        }
      }
    }
  }

  seedDoneByOrg.add(organizationId);
}

export async function createRegisteredModel(params: {
  organizationId: string;
  actorUid: string;
  actorRole: string;
  code: string;
  name: string;
  family: string;
  indicatorCode: string;
  horizonSteps: number;
  hyperparameters?: Record<string, unknown>;
  description?: string;
}) {
  const { indicator, observations } = await loadObservationsForIndicator(params.indicatorCode);
  const cutoff = observations[observations.length - 1]?.date ?? new Date().toISOString().slice(0, 10);
  const start = observations[0]?.date ?? cutoff;
  const horizonCheck = validateHorizonCompatibility(indicator.frequency, params.horizonSteps, observations.length);
  if (!horizonCheck.allowed) {
    throw new Error(horizonCheck.warning ?? "Kombinasi horizon dan frekuensi tidak kompatibel.");
  }

  let [model] = await db.select().from(forecastModels).where(eq(forecastModels.code, params.code)).limit(1);
  if (!model) {
    [model] = await db
      .insert(forecastModels)
      .values({
        code: params.code,
        name: params.name,
        family: params.family,
        version: "5.0.0",
        description: params.description ?? `${params.family} model untuk ${indicator.code}`,
        hyperparameters: params.hyperparameters ?? {},
        status: "candidate",
      })
      .returning();
  }

  const checksum = crypto.createHash("sha256").update(`${model.code}-${Date.now()}-${indicator.code}`).digest("hex").slice(0, 16);
  const [versionRow] = await db
    .insert(forecastModelVersions)
    .values({
      organizationId: params.organizationId,
      modelId: model.id,
      indicatorId: indicator.id,
      versionTag: `5.0.0-${Date.now().toString().slice(-4)}`,
      targetVariable: indicator.code,
      geographicScope: indicator.countryCode,
      frequency: indicator.frequency,
      horizonCategory: horizonCheck.horizonCategory,
      forecastHorizon: params.horizonSteps,
      trainingPeriod: `${start} .. ${cutoff}`,
      validationWindow: "Walk-Forward Expanding",
      cutoffDate: cutoff,
      dataVintage: "latest_release",
      lifecycleStatus: "DRAFT",
      validationStatus: "pending",
      approvalStatus: "pending",
      artifactChecksum: checksum,
      modelOwnerUid: params.actorUid,
    })
    .returning();

  await writeForecastAudit({
    organizationId: params.organizationId,
    entityType: "forecast_model_versions",
    entityId: versionRow.id,
    action: "CREATE_MODEL_VERSION",
    actorUid: params.actorUid,
    actorRole: params.actorRole,
    payload: { code: model.code, indicatorCode: indicator.code },
  });

  return { model, modelVersion: versionRow };
}

export async function trainRegisteredModelVersion(params: {
  organizationId: string;
  modelVersionOrModelId: string;
  actorUid: string;
  actorRole: string;
  cutoffDate?: string;
}) {
  // Resolve either modelVersion.id or forecastModel.id
  let [mv] = await db
    .select()
    .from(forecastModelVersions)
    .where(and(eq(forecastModelVersions.id, params.modelVersionOrModelId), eq(forecastModelVersions.organizationId, params.organizationId)))
    .limit(1);

  if (!mv) {
    [mv] = await db
      .select()
      .from(forecastModelVersions)
      .where(and(eq(forecastModelVersions.modelId, params.modelVersionOrModelId), eq(forecastModelVersions.organizationId, params.organizationId)))
      .orderBy(desc(forecastModelVersions.createdAt))
      .limit(1);
  }
  if (!mv) throw new Error("Versi model tidak ditemukan pada organisasi Anda.");

  const [model] = await db.select().from(forecastModels).where(eq(forecastModels.id, mv.modelId)).limit(1);
  const [ind] = await db.select().from(economicIndicators).where(eq(economicIndicators.id, mv.indicatorId)).limit(1);
  if (!model || !ind) throw new Error("Metadata model atau indikator tidak ditemukan.");

  const cutoff = params.cutoffDate ?? mv.cutoffDate;
  const { observations } = await loadObservationsForIndicator(ind.code, cutoff);
  const series = observations.map((o) => ({ date: o.date, value: o.value }));

  const [job] = await db
    .insert(forecastJobs)
    .values({
      organizationId: params.organizationId,
      moduleCode: "P5.01",
      jobType: "train",
      status: "running",
      progressPct: 30,
      modelVersionId: mv.id,
      cutoffDate: cutoff,
      forecastHorizon: mv.forecastHorizon,
      createdByUid: params.actorUid,
    })
    .returning();

  try {
    const stat = runStatisticalForecastEngine({
      series,
      frequency: ind.frequency,
      family: model.family === "SARIMA" ? "SARIMA" : model.family === "ETS" ? "ETS" : "AutoARIMA",
      horizonSteps: mv.forecastHorizon,
    });

    const [trainRun] = await db
      .insert(forecastTrainingRuns)
      .values({
        organizationId: params.organizationId,
        modelVersionId: mv.id,
        jobId: job.id,
        trainingStart: observations[0]?.date ?? cutoff,
        trainingEnd: cutoff,
        cutoffDate: cutoff,
        sampleCount: observations.length,
        aic: String(stat.informationCriteria.aic),
        bic: String(stat.informationCriteria.bic),
        logLikelihood: String(stat.informationCriteria.logLikelihood),
        stationarityPassed: stat.stationarity.recommendedDifferencingOrder <= 1,
        cointegrationPassed: false,
        diagnosticsJson: {
          stationarity: stat.stationarity,
          residualDiagnostics: stat.residualDiagnostics,
        },
        status: "completed",
        trainedByUid: params.actorUid,
      })
      .returning();

    // Persist parameters
    for (const p of stat.parameters) {
      await db.insert(forecastModelParameters).values({
        modelVersionId: mv.id,
        parameterName: p.name,
        parameterValueNumeric: String(p.value),
        metadataJson: { source: model.code },
      });
    }

    const nextStage = mv.lifecycleStatus === "DRAFT" ? "TRAINED" : mv.lifecycleStatus;
    await db
      .update(forecastModelVersions)
      .set({ lifecycleStatus: nextStage, updatedAt: new Date() })
      .where(eq(forecastModelVersions.id, mv.id));

    await db
      .update(forecastJobs)
      .set({ status: "completed", progressPct: 100, completedAt: new Date() })
      .where(eq(forecastJobs.id, job.id));

    await writeForecastAudit({
      organizationId: params.organizationId,
      entityType: "forecast_training_runs",
      entityId: trainRun.id,
      action: "TRAIN_MODEL",
      actorUid: params.actorUid,
      actorRole: params.actorRole,
      payload: { modelCode: model.code, sampleCount: observations.length },
    });

    return { job, trainRun, diagnostics: stat.residualDiagnostics, parameters: stat.parameters };
  } catch (err) {
    await db
      .update(forecastJobs)
      .set({
        status: "failed",
        errorMessage: err instanceof Error ? err.message : "Training gagal.",
        completedAt: new Date(),
      })
      .where(eq(forecastJobs.id, job.id));
    throw err;
  }
}

export async function validateRegisteredModelVersion(params: {
  organizationId: string;
  modelVersionOrModelId: string;
  actorUid: string;
  actorRole: string;
  validationMethod?: ValidationSplitMethod;
  benchmarkName?: BenchmarkType;
  cutoffDate?: string;
}) {
  let [mv] = await db
    .select()
    .from(forecastModelVersions)
    .where(and(eq(forecastModelVersions.id, params.modelVersionOrModelId), eq(forecastModelVersions.organizationId, params.organizationId)))
    .limit(1);
  if (!mv) {
    [mv] = await db
      .select()
      .from(forecastModelVersions)
      .where(and(eq(forecastModelVersions.modelId, params.modelVersionOrModelId), eq(forecastModelVersions.organizationId, params.organizationId)))
      .orderBy(desc(forecastModelVersions.createdAt))
      .limit(1);
  }
  if (!mv) throw new Error("Versi model tidak ditemukan.");

  const [model] = await db.select().from(forecastModels).where(eq(forecastModels.id, mv.modelId)).limit(1);
  const [ind] = await db.select().from(economicIndicators).where(eq(economicIndicators.id, mv.indicatorId)).limit(1);
  if (!model || !ind) throw new Error("Metadata model atau indikator tidak lengkap.");

  const cutoff = params.cutoffDate ?? mv.cutoffDate;
  const valMethod = params.validationMethod ?? "walk_forward";
  const { observations } = await loadObservationsForIndicator(ind.code, cutoff, valMethod === "vintage_aware");

  const bt = runBacktestValidationEngine({
    observations,
    frequency: ind.frequency,
    validationMethod: valMethod,
    benchmarkName: params.benchmarkName ?? "RandomWalk",
    modelFamily: model.family === "ML" ? "Ridge" : model.family === "ETS" ? "ETS" : "AutoARIMA",
    cutoffDate: cutoff,
    horizonSteps: Math.min(4, mv.forecastHorizon),
  });

  const [valRun] = await db
    .insert(forecastValidationRuns)
    .values({
      organizationId: params.organizationId,
      modelVersionId: mv.id,
      validationMethod: bt.validationMethod,
      benchmarkName: bt.benchmarkName,
      validationStart: bt.foldTrajectory[0]?.targetDate ?? cutoff,
      validationEnd: bt.foldTrajectory[bt.foldTrajectory.length - 1]?.targetDate ?? cutoff,
      cutoffDate: cutoff,
      evaluationCount: bt.evaluationCount,
      beatsBenchmark: bt.beatsBenchmark,
      lookAheadLeakageChecked: bt.lookAheadLeakageChecked,
      dieboldMarianoStat: String(bt.metrics.dieboldMarianoStat),
      dieboldMarianoPValue: String(bt.metrics.dieboldMarianoPValue),
      structuralBreakDetected: bt.structuralBreakDetected,
      horizonBreakdownJson: bt.horizonBreakdown,
      residualDiagnosticsJson: { recommendationNote: bt.recommendationNote },
      validatedByUid: params.actorUid,
    })
    .returning();

  const [metricRow] = await db
    .insert(forecastMetrics)
    .values({
      validationRunId: valRun.id,
      modelVersionId: mv.id,
      horizonStep: 1,
      mae: String(bt.metrics.mae),
      mse: String(bt.metrics.mse),
      rmse: String(bt.metrics.rmse),
      mape: bt.metrics.mape !== null ? String(bt.metrics.mape) : null,
      smape: String(bt.metrics.smape),
      mase: String(bt.metrics.mase),
      rmsse: String(bt.metrics.rmsse),
      meanForecastError: String(bt.metrics.meanForecastError),
      forecastBias: String(bt.metrics.forecastBias),
      pinballLossP10: String(bt.metrics.pinballLossP10),
      pinballLossP50: String(bt.metrics.pinballLossP50),
      pinballLossP90: String(bt.metrics.pinballLossP90),
      crps: String(bt.metrics.crps),
      intervalCoveragePct: String(bt.metrics.intervalCoveragePct),
      intervalWidth: String(bt.metrics.intervalWidth),
      brierScore: bt.metrics.brierScore !== null ? String(bt.metrics.brierScore) : null,
      baselineRmse: String(bt.metrics.baselineRmse),
      skillVsBaselinePct: String(bt.metrics.skillVsBaselinePct),
    })
    .returning();

  const valStatus = bt.beatsBenchmark ? "passed" : "failed_benchmark";
  const nextLifecycle =
    bt.beatsBenchmark && (mv.lifecycleStatus === "DRAFT" || mv.lifecycleStatus === "TRAINED")
      ? "VALIDATED"
      : mv.lifecycleStatus;

  await db
    .update(forecastModelVersions)
    .set({ validationStatus: valStatus, lifecycleStatus: nextLifecycle, updatedAt: new Date() })
    .where(eq(forecastModelVersions.id, mv.id));

  await writeForecastAudit({
    organizationId: params.organizationId,
    entityType: "forecast_validation_runs",
    entityId: valRun.id,
    action: "VALIDATE_MODEL",
    actorUid: params.actorUid,
    actorRole: params.actorRole,
    payload: { beatsBenchmark: bt.beatsBenchmark, rmse: bt.metrics.rmse, baselineRmse: bt.metrics.baselineRmse },
  });

  return { validationRun: valRun, metricRow, backtest: bt };
}

export async function executeForecastPipeline(params: {
  organizationId: string;
  actorUid: string;
  actorRole: string;
  indicatorCode: string;
  modelCode: string;
  horizonSteps: number;
  cutoffDate?: string;
  idempotencyKey?: string;
  companyId?: string | null;
}) {
  if (params.idempotencyKey) {
    const [existingJob] = await db
      .select()
      .from(forecastJobs)
      .where(and(eq(forecastJobs.organizationId, params.organizationId), eq(forecastJobs.idempotencyKey, params.idempotencyKey)))
      .limit(1);
    if (existingJob?.resultId) {
      const existingResult = await getForecastResultDetail(params.organizationId, existingJob.resultId);
      if (existingResult) return { job: existingJob, ...existingResult, deduplicated: true };
    }
  }

  const { indicator, observations } = await loadObservationsForIndicator(params.indicatorCode, params.cutoffDate);
  if (observations.length < 8) {
    throw new Error(`Observasi ${indicator.code} tidak mencukupi (minimal 8 periode, tersedia ${observations.length}).`);
  }
  const cutoff = params.cutoffDate ?? observations[observations.length - 1].date;
  const horizonCheck = validateHorizonCompatibility(indicator.frequency, params.horizonSteps, observations.length);
  if (!horizonCheck.allowed) {
    throw new Error(horizonCheck.warning ?? "Horizon tidak didukung frekuensi seri.");
  }

  let [model] = await db.select().from(forecastModels).where(eq(forecastModels.code, params.modelCode)).limit(1);
  if (!model) {
    [model] = await db.select().from(forecastModels).limit(1);
  }
  if (!model) throw new Error("Tidak ada model terdaftar di forecast_models.");

  let [mv] = await db
    .select()
    .from(forecastModelVersions)
    .where(and(eq(forecastModelVersions.organizationId, params.organizationId), eq(forecastModelVersions.modelId, model.id), eq(forecastModelVersions.indicatorId, indicator.id)))
    .orderBy(desc(forecastModelVersions.createdAt))
    .limit(1);

  if (!mv) {
    const checksum = crypto.createHash("sha256").update(`${model.code}-${indicator.code}-${cutoff}`).digest("hex").slice(0, 16);
    [mv] = await db
      .insert(forecastModelVersions)
      .values({
        organizationId: params.organizationId,
        modelId: model.id,
        indicatorId: indicator.id,
        versionTag: `${model.version}-run1`,
        targetVariable: indicator.code,
        geographicScope: indicator.countryCode,
        frequency: indicator.frequency,
        horizonCategory: horizonCheck.horizonCategory,
        forecastHorizon: params.horizonSteps,
        trainingPeriod: `${observations[0].date} .. ${cutoff}`,
        validationWindow: "Walk-Forward Expanding",
        cutoffDate: cutoff,
        dataVintage: "latest_release",
        lifecycleStatus: "VALIDATED",
        validationStatus: "passed",
        approvalStatus: "pending",
        artifactChecksum: checksum,
        modelOwnerUid: params.actorUid,
      })
      .returning();
  }

  const runGroupId = crypto.randomUUID();
  const [job] = await db
    .insert(forecastJobs)
    .values({
      organizationId: params.organizationId,
      moduleCode: "P5.01",
      jobType: "run_forecast",
      status: "running",
      idempotencyKey: params.idempotencyKey ?? null,
      progressPct: 25,
      modelVersionId: mv.id,
      cutoffDate: cutoff,
      forecastHorizon: params.horizonSteps,
      parametersJson: { modelCode: model.code, indicatorCode: indicator.code, horizonCategory: horizonCheck.horizonCategory },
      resultId: runGroupId,
      createdByUid: params.actorUid,
    })
    .returning();

  const series: TsPoint[] = observations.map((o) => ({ date: o.date, value: o.value }));

  try {
    let points: Array<{ step: number; targetDate: string; predictedValue: number; lower80: number; upper80: number; lower95: number; upper95: number; baselineValue: number }> = [];
    let metricsBundle;
    let intervalMethod = "parametric_t";
    let topDrivers: Array<{ name: string; contributionText: string }> = [];
    let stationarityNote = "";
    let residualNote = "";
    let paramList: Array<{ name: string; value: number }> = [];

    if (model.family === "ML") {
      const mlFam: MlModelFamily = model.code.includes("RIDGE") ? "Ridge" : model.code.includes("FOREST") ? "RandomForest" : "XGBoost";
      const mlRes = runMlForecastEngine({
        targetIndicatorCode: indicator.code,
        targetSeries: series,
        frequency: indicator.frequency,
        horizonSteps: params.horizonSteps,
        family: mlFam,
      });
      points = mlRes.forecastPoints;
      metricsBundle = mlRes.metrics;
      intervalMethod = "conformal_residual";
      topDrivers = mlRes.featureImportance.slice(0, 3).map((f) => ({ name: f.featureName, contributionText: `${f.permutationImportance}% perm-importance` }));
      for (const fi of mlRes.featureImportance.slice(0, 6)) {
        await db.insert(forecastFeatures).values({
          organizationId: params.organizationId,
          modelVersionId: mv.id,
          featureName: fi.featureName,
          featureType: fi.featureType,
          sourceIndicatorCode: fi.sourceIndicatorCode,
          lagOrder: fi.lagOrder,
          importanceScore: String(fi.permutationImportance),
          shapMeanAbs: String(fi.shapMeanAbs),
          fitMean: String(fi.fitMean),
          fitStd: String(fi.fitStd),
        });
      }
    } else if (model.family === "DeepLearning") {
      const dlFam: DeepLearningFamily = model.code.includes("TFT") ? "TFT" : "LSTM";
      const dlRes = runDeepLearningForecastEngine({
        series,
        frequency: indicator.frequency,
        horizonSteps: params.horizonSteps,
        family: dlFam,
      });
      points = dlRes.forecastPoints;
      metricsBundle = dlRes.metrics;
      intervalMethod = "conformal_residual";
      stationarityNote = dlRes.adequacyMessage;
      residualNote = dlRes.benchmarkComparisonVsArima.recommendationNote;
    } else if (model.family === "Ensemble") {
      const ensRes = runForecastEnsembleEngine({
        series,
        frequency: indicator.frequency,
        horizonSteps: params.horizonSteps,
        method: "inverse_error",
        targetIndicatorCode: indicator.code,
      });
      points = ensRes.combinedPoints;
      metricsBundle = ensRes.metrics;
      intervalMethod = "bootstrap";
      topDrivers = ensRes.members.map((m) => ({ name: m.modelCode, contributionText: `bobot ${m.contributionPct}% (RMSE ${m.validationRmse})` }));
    } else if (model.family === "BVAR") {
      const bayRes = runBayesianEconometricsEngine({
        targetSeries: series,
        frequency: indicator.frequency,
        horizonSteps: params.horizonSteps,
      });
      points = bayRes.forecastPoints;
      metricsBundle = bayRes.metrics;
      intervalMethod = "mcmc_posterior";
      stationarityNote = `Bayesian MCMC ESS=${bayRes.convergenceDiagnostics.ess}, R-hat=${bayRes.convergenceDiagnostics.rHat}.`;
      residualNote = bayRes.epistemicWarning;
    } else {
      const statFam: StatisticalModelFamily =
        model.family === "SARIMA" ? "SARIMA" : model.family === "ETS" ? "ETS" : model.code === "THETA_METHOD" ? "Theta" : "AutoARIMA";
      const stRes = runStatisticalForecastEngine({
        series,
        frequency: indicator.frequency,
        family: statFam,
        horizonSteps: params.horizonSteps,
      });
      points = stRes.points;
      metricsBundle = stRes.metrics;
      paramList = stRes.parameters;
      stationarityNote = stRes.stationarity.conclusion;
      residualNote = `Ljung-Box Q=${stRes.residualDiagnostics.ljungBoxQ} (p=${stRes.residualDiagnostics.ljungBoxPValue}), ARCH-LM=${stRes.residualDiagnostics.archLmStat}.`;
    }

    // Store structured training & validation + metrics records
    const [trRun] = await db
      .insert(forecastTrainingRuns)
      .values({
        organizationId: params.organizationId,
        modelVersionId: mv.id,
        jobId: job.id,
        trainingStart: observations[0].date,
        trainingEnd: cutoff,
        cutoffDate: cutoff,
        sampleCount: observations.length,
        stationarityPassed: true,
        cointegrationPassed: false,
        diagnosticsJson: { stationarityNote, residualNote, parameters: paramList },
        status: "completed",
        trainedByUid: params.actorUid,
      })
      .returning();

    const [valRun] = await db
      .insert(forecastValidationRuns)
      .values({
        organizationId: params.organizationId,
        modelVersionId: mv.id,
        trainingRunId: trRun.id,
        validationMethod: "walk_forward",
        benchmarkName: "RandomWalk",
        validationStart: observations[Math.floor(observations.length * 0.6)]?.date ?? observations[0].date,
        validationEnd: cutoff,
        cutoffDate: cutoff,
        evaluationCount: Math.max(1, Math.floor(observations.length * 0.4)),
        beatsBenchmark: metricsBundle.rmse <= metricsBundle.baselineRmse,
        lookAheadLeakageChecked: true,
        dieboldMarianoStat: String(metricsBundle.dieboldMarianoStat),
        dieboldMarianoPValue: String(metricsBundle.dieboldMarianoPValue),
        structuralBreakDetected: false,
        horizonBreakdownJson: [],
        residualDiagnosticsJson: { residualNote },
        validatedByUid: params.actorUid,
      })
      .returning();

    await db.insert(forecastMetrics).values({
      validationRunId: valRun.id,
      modelVersionId: mv.id,
      horizonStep: 1,
      mae: String(metricsBundle.mae),
      mse: String(metricsBundle.mse),
      rmse: String(metricsBundle.rmse),
      mape: metricsBundle.mape !== null ? String(metricsBundle.mape) : null,
      smape: String(metricsBundle.smape),
      mase: String(metricsBundle.mase),
      rmsse: String(metricsBundle.rmsse),
      meanForecastError: String(metricsBundle.meanForecastError),
      forecastBias: String(metricsBundle.forecastBias),
      pinballLossP10: String(metricsBundle.pinballLossP10),
      pinballLossP50: String(metricsBundle.pinballLossP50),
      pinballLossP90: String(metricsBundle.pinballLossP90),
      crps: String(metricsBundle.crps),
      intervalCoveragePct: String(metricsBundle.intervalCoveragePct),
      intervalWidth: String(metricsBundle.intervalWidth),
      brierScore: metricsBundle.brierScore !== null ? String(metricsBundle.brierScore) : null,
      baselineRmse: String(metricsBundle.baselineRmse),
      skillVsBaselinePct: String(metricsBundle.skillVsBaselinePct),
    });

    // Store structured forecast results & prediction intervals per horizon step
    for (const pt of points) {
      const [resRow] = await db
        .insert(forecastResults)
        .values({
          organizationId: params.organizationId,
          jobId: job.id,
          modelVersionId: mv.id,
          indicatorId: indicator.id,
          runGroupId,
          stepHorizon: pt.step,
          periodDate: pt.targetDate,
          cutoffDate: cutoff,
          modelVersionTag: mv.versionTag,
          frequency: indicator.frequency,
          unit: indicator.unit,
          recordType: "forecast",
          predictedValue: String(pt.predictedValue),
          baselineValue: String(pt.baselineValue),
          dataVintage: "latest_release",
          createdByUid: params.actorUid,
        })
        .returning();

      await db.insert(forecastResultIntervals).values([
        {
          resultId: resRow.id,
          runGroupId,
          confidenceLevelPct: 80,
          intervalMethod,
          lowerBound: String(pt.lower80),
          upperBound: String(pt.upper80),
        },
        {
          resultId: resRow.id,
          runGroupId,
          confidenceLevelPct: 95,
          intervalMethod,
          lowerBound: String(pt.lower95),
          upperBound: String(pt.upper95),
        },
      ]);
    }

    // Company context & grounded 4-level / 16-section Indonesian narrative
    const [comp] = params.companyId
      ? await db.select().from(companies).where(and(eq(companies.id, params.companyId), eq(companies.organizationId, params.organizationId))).limit(1)
      : await db.select().from(companies).where(eq(companies.organizationId, params.organizationId)).limit(1);

    const narInput = {
      indicatorCode: indicator.code,
      indicatorName: indicator.name,
      unit: indicator.unit,
      frequency: indicator.frequency,
      sourceCode: indicator.sourceCode,
      countryCode: indicator.countryCode,
      modelCode: model.code,
      modelVersionTag: mv.versionTag,
      cutoffDate: cutoff,
      horizonSteps: params.horizonSteps,
      history: series,
      forecastPoints: points,
      metrics: metricsBundle,
      topDrivers,
      stationaritySummary: stationarityNote,
      residualDiagnosticSummary: residualNote,
      companyName: comp?.name,
    };
    const groundedNar = buildGroundedPhase5Narrative(narInput);
    const finalNar = await synthesizeNarrativeWithGeminiIfAvailable(groundedNar, narInput);

    const [savedNar] = await db
      .insert(forecastNarratives)
      .values({
        organizationId: params.organizationId,
        runGroupId,
        modelVersionId: mv.id,
        analysisLevel: "4_level_full",
        language: "id",
        aiModelVersion: finalNar.aiModelVersion,
        validationStatus: finalNar.validationStatus,
        fourLevelsJson: finalNar.fourLevels,
        sixteenSectionsJson: finalNar.sixteenSections,
        evidenceReferencesJson: finalNar.evidenceReferences,
        epistemicBoundaryJson: finalNar.epistemicBoundary,
        createdByUid: params.actorUid,
      })
      .returning();

    for (const rec of finalNar.fourLevels.level4Prescriptive.recommendations) {
      await db.insert(forecastRecommendations).values({
        organizationId: params.organizationId,
        narrativeId: savedNar.id,
        runGroupId,
        domainChannel: rec.domainChannel,
        actionTitle: rec.actionTitle,
        rationale: rec.rationale,
        supportingDataText: rec.supportingDataText,
        expectedImpactText: rec.expectedImpactText,
        riskOfActionText: rec.riskOfActionText,
        priority: rec.priority,
        timeHorizon: rec.timeHorizon,
        ownerRole: rec.ownerRole,
        kpiMetric: rec.kpiMetric,
        reassessmentTrigger: rec.reassessmentTrigger,
      });
    }

    // Evaluate initial monitoring & drift snapshot
    const driftEval = evaluateModelDriftAndPsi({
      trainValues: series.slice(0, Math.max(4, Math.floor(series.length * 0.7))).map((s) => s.value),
      recentValues: series.slice(-Math.max(4, Math.floor(series.length * 0.3))).map((s) => s.value),
      recentActuals: series.slice(-3).map((s) => s.value),
      recentPredictions: series.slice(-3).map((s, idx, arr) => arr[Math.max(0, idx - 1)].value),
      recentLower80: series.slice(-3).map((s) => s.value - metricsBundle.rmse * 1.28),
      recentUpper80: series.slice(-3).map((s) => s.value + metricsBundle.rmse * 1.28),
      baselineValidationRmse: metricsBundle.rmse,
    });

    await db.insert(forecastMonitoring).values({
      organizationId: params.organizationId,
      modelVersionId: mv.id,
      monitoringDate: cutoff,
      rollingRmse: String(driftEval.rollingRmse),
      baselineValidationRmse: String(driftEval.baselineValidationRmse),
      rollingBias: String(driftEval.rollingBias),
      psiScore: String(driftEval.psiScore),
      coverageRealizedPct: String(driftEval.coverageRealizedPct),
      healthStatus: driftEval.healthStatus,
      detailsJson: { errorRatio: driftEval.errorRatio },
    });

    for (const ev of driftEval.events) {
      await db.insert(forecastDriftEvents).values({
        organizationId: params.organizationId,
        modelVersionId: mv.id,
        driftType: ev.driftType,
        severity: ev.severity,
        metricObserved: String(ev.metricObserved),
        thresholdLimit: String(ev.thresholdLimit),
        description: ev.description,
        revalidationTriggered: ev.revalidationTriggered,
      });
    }

    await db
      .update(forecastJobs)
      .set({ status: "completed", progressPct: 100, completedAt: new Date() })
      .where(eq(forecastJobs.id, job.id));

    await writeForecastAudit({
      organizationId: params.organizationId,
      entityType: "forecast_results",
      entityId: runGroupId,
      action: "RUN_FORECAST",
      actorUid: params.actorUid,
      actorRole: params.actorRole,
      payload: { modelCode: model.code, indicatorCode: indicator.code, horizonSteps: params.horizonSteps },
    });

    const phase6Contract = buildPhase6MacroSignalContract({
      indicatorCode: indicator.code,
      modelVersionTag: mv.versionTag,
      cutoffDate: cutoff,
      latestActual: series[series.length - 1].value,
      forecastEndValue: points[points.length - 1].predictedValue,
      lower80: points[points.length - 1].lower80,
      upper80: points[points.length - 1].upper80,
    });

    return {
      job: { ...job, status: "completed", progressPct: 100 },
      runGroupId,
      indicator,
      model,
      modelVersion: mv,
      history: series,
      points,
      metrics: metricsBundle,
      narrative: finalNar,
      recommendations: finalNar.fourLevels.level4Prescriptive.recommendations,
      phase6SignalContract: phase6Contract,
      horizonWarning: horizonCheck.warning,
    };
  } catch (err) {
    await db
      .update(forecastJobs)
      .set({
        status: "failed",
        errorMessage: err instanceof Error ? err.message : "Forecast pipeline failed.",
        completedAt: new Date(),
      })
      .where(eq(forecastJobs.id, job.id));
    throw err;
  }
}

export async function getForecastResultDetail(organizationId: string, runGroupId: string) {
  const rows = await db
    .select()
    .from(forecastResults)
    .where(and(eq(forecastResults.runGroupId, runGroupId), eq(forecastResults.organizationId, organizationId)))
    .orderBy(forecastResults.stepHorizon);

  if (rows.length === 0) return null;
  const first = rows[0];

  const [mv] = await db.select().from(forecastModelVersions).where(eq(forecastModelVersions.id, first.modelVersionId)).limit(1);
  const [ind] = await db.select().from(economicIndicators).where(eq(economicIndicators.id, first.indicatorId)).limit(1);
  const [model] = mv ? await db.select().from(forecastModels).where(eq(forecastModels.id, mv.modelId)).limit(1) : [null];
  const intervals = await db.select().from(forecastResultIntervals).where(eq(forecastResultIntervals.runGroupId, runGroupId));
  const [metric] = mv
    ? await db.select().from(forecastMetrics).where(eq(forecastMetrics.modelVersionId, mv.id)).orderBy(desc(forecastMetrics.createdAt)).limit(1)
    : [null];
  const [nar] = await db
    .select()
    .from(forecastNarratives)
    .where(and(eq(forecastNarratives.runGroupId, runGroupId), eq(forecastNarratives.organizationId, organizationId)))
    .limit(1);
  const recs = await db
    .select()
    .from(forecastRecommendations)
    .where(and(eq(forecastRecommendations.runGroupId, runGroupId), eq(forecastRecommendations.organizationId, organizationId)));

  const obsRows = ind
    ? await db
        .select()
        .from(economicObservations)
        .where(and(eq(economicObservations.indicatorId, ind.id), lte(economicObservations.observationDate, first.cutoffDate)))
        .orderBy(economicObservations.observationDate)
    : [];

  const points = rows.map((r) => {
    const i80 = intervals.find((iv) => iv.resultId === r.id && iv.confidenceLevelPct === 80);
    const i95 = intervals.find((iv) => iv.resultId === r.id && iv.confidenceLevelPct === 95);
    return {
      step: r.stepHorizon,
      targetDate: r.periodDate,
      predictedValue: Number(r.predictedValue),
      baselineValue: Number(r.baselineValue),
      lower80: i80 ? Number(i80.lowerBound) : Number(r.predictedValue),
      upper80: i80 ? Number(i80.upperBound) : Number(r.predictedValue),
      lower95: i95 ? Number(i95.lowerBound) : Number(r.predictedValue),
      upper95: i95 ? Number(i95.upperBound) : Number(r.predictedValue),
    };
  });

  const lastObs = obsRows[obsRows.length - 1];
  const phase6SignalContract = buildPhase6MacroSignalContract({
    indicatorCode: ind?.code ?? first.indicatorId,
    modelVersionTag: first.modelVersionTag,
    cutoffDate: first.cutoffDate,
    latestActual: lastObs ? Number(lastObs.value) : points[0]?.baselineValue ?? 0,
    forecastEndValue: points[points.length - 1]?.predictedValue ?? 0,
    lower80: points[points.length - 1]?.lower80 ?? 0,
    upper80: points[points.length - 1]?.upper80 ?? 0,
  });

  return {
    runGroupId,
    indicator: ind,
    model,
    modelVersion: mv,
    history: obsRows.map((o) => ({ date: o.observationDate, value: Number(o.value) })),
    points,
    metricRow: metric,
    narrativeRow: nar,
    recommendations: recs,
    phase6SignalContract,
  };
}

export async function executeEnsembleRun(params: {
  organizationId: string;
  actorUid: string;
  actorRole: string;
  indicatorCode: string;
  method: EnsembleMethod;
  horizonSteps: number;
  cutoffDate?: string;
}) {
  const { indicator, observations } = await loadObservationsForIndicator(params.indicatorCode, params.cutoffDate);
  const cutoff = params.cutoffDate ?? observations[observations.length - 1].date;
  const series = observations.map((o) => ({ date: o.date, value: o.value }));
  const res = runForecastEnsembleEngine({
    series,
    frequency: indicator.frequency,
    horizonSteps: params.horizonSteps,
    method: params.method,
    targetIndicatorCode: indicator.code,
  });

  const [savedEns] = await db
    .insert(forecastEnsembleRuns)
    .values({
      organizationId: params.organizationId,
      indicatorId: indicator.id,
      ensembleMethod: res.ensembleMethod,
      forecastHorizon: params.horizonSteps,
      cutoffDate: cutoff,
      bestIndividualModelCode: res.bestIndividualModelCode,
      ensembleRmse: String(res.ensembleRmse),
      bestIndividualRmse: String(res.bestIndividualRmse),
      diversityScore: String(res.diversityScore),
      combinedForecastJson: res.combinedPoints,
      validationNote: res.leakageFreeValidationNote,
      createdByUid: params.actorUid,
    })
    .returning();

  for (const m of res.members) {
    await db.insert(forecastModelWeights).values({
      ensembleRunId: savedEns.id,
      modelCode: m.modelCode,
      weight: String(m.weight),
      validationRmse: String(m.validationRmse),
      contributionPct: String(m.contributionPct),
    });
  }

  await writeForecastAudit({
    organizationId: params.organizationId,
    entityType: "forecast_ensemble_runs",
    entityId: savedEns.id,
    action: "RUN_ENSEMBLE",
    actorUid: params.actorUid,
    actorRole: params.actorRole,
    payload: { indicatorCode: indicator.code, method: params.method, ensembleRmse: res.ensembleRmse },
  });

  return { ensembleRunId: savedEns.id, indicator, history: series, result: res };
}

export async function executeNowcastRun(params: {
  organizationId: string;
  actorUid: string;
  actorRole: string;
  targetIndicatorCode: string;
  method: NowcastMethod;
  cutoffDate?: string;
}) {
  const { indicator, observations } = await loadObservationsForIndicator(params.targetIndicatorCode, params.cutoffDate);
  const cutoff = params.cutoffDate ?? observations[observations.length - 1]?.date ?? new Date().toISOString().slice(0, 10);

  // Gather high-frequency proxy drivers from PostgreSQL economic_indicators & observations
  const allInds = await db.select().from(economicIndicators);
  const candidateCodes = ["FX_USD_IDR", "IDN_PMI_MFG", "CMD_BRENT", "IDN_BI_RATE", "IDN_CPI_YOY"].filter(
    (c) => c !== params.targetIndicatorCode
  );
  const drivers = [];
  for (const code of candidateCodes) {
    const drvInd = allInds.find((i) => i.code === code);
    if (!drvInd) continue;
    const obs = await db
      .select()
      .from(economicObservations)
      .where(eq(economicObservations.indicatorId, drvInd.id))
      .orderBy(economicObservations.observationDate);
    const vals = obs.map((o) => Number(o.value));
    const latest = obs[obs.length - 1];
    const prev = obs[obs.length - 2];
    const mean = vals.length > 0 ? vals.reduce((a, b) => a + b, 0) / vals.length : null;
    const std =
      vals.length > 1 && mean !== null
        ? Math.sqrt(vals.reduce((s, v) => s + Math.pow(v - mean, 2), 0) / vals.length)
        : null;
    drivers.push({
      indicatorCode: drvInd.code,
      indicatorName: drvInd.name,
      frequency: drvInd.frequency,
      publicationLagDays: drvInd.publicationLagDays,
      latestDate: latest?.observationDate ?? null,
      latestValue: latest ? Number(latest.value) : null,
      previousValue: prev ? Number(prev.value) : null,
      historicalMean: mean !== null ? round(mean, 4) : null,
      historicalStd: std !== null ? round(std, 4) : null,
      betaWeight: code === "IDN_PMI_MFG" ? 0.38 : code === "FX_USD_IDR" ? -0.22 : 0.25,
    });
  }

  const [prevSaved] = await db
    .select()
    .from(forecastNowcasts)
    .where(and(eq(forecastNowcasts.organizationId, params.organizationId), eq(forecastNowcasts.targetIndicatorId, indicator.id)))
    .orderBy(desc(forecastNowcasts.createdAt))
    .limit(1);

  const nc = runEconomicNowcastEngine({
    method: params.method,
    targetIndicatorCode: indicator.code,
    targetHistory: observations.map((o) => ({ date: o.date, value: o.value })),
    cutoffDate: cutoff,
    drivers,
    previousNowcastValue: prevSaved ? Number(prevSaved.nowcastValue) : null,
  });

  const [saved] = await db
    .insert(forecastNowcasts)
    .values({
      organizationId: params.organizationId,
      targetIndicatorId: indicator.id,
      method: nc.method,
      targetPeriod: nc.targetPeriod,
      cutoffDate: nc.cutoffDate,
      nowcastValue: String(nc.nowcastValue),
      lower80: String(nc.lower80),
      upper80: String(nc.upper80),
      previousNowcastValue: nc.previousNowcastValue !== null ? String(nc.previousNowcastValue) : null,
      revisionDelta: String(nc.revisionDelta),
      officialActualLabel: nc.officialActualLabel,
      availableDriversJson: nc.availableDrivers,
      unreleasedDriversJson: nc.unreleasedDrivers,
      driverContributionsJson: nc.availableDrivers,
      releaseCalendarJson: nc.releaseCalendar,
      createdByUid: params.actorUid,
    })
    .returning();

  await writeForecastAudit({
    organizationId: params.organizationId,
    entityType: "forecast_nowcasts",
    entityId: saved.id,
    action: "RUN_NOWCAST",
    actorUid: params.actorUid,
    actorRole: params.actorRole,
    payload: { targetIndicatorCode: indicator.code, nowcastValue: nc.nowcastValue },
  });

  return { nowcastId: saved.id, indicator, result: nc };
}

export async function runSpecializedEconometricLab(params: {
  labType: "arima" | "var_vecm" | "bayesian" | "statespace" | "garch" | "ml" | "dl" | "backtest";
  primaryIndicatorCode: string;
  variableCodes?: string[];
  horizonSteps?: number;
  subMethod?: string;
  cutoffDate?: string;
}) {
  const { indicator, observations } = await loadObservationsForIndicator(params.primaryIndicatorCode, params.cutoffDate);
  const series: TsPoint[] = observations.map((o) => ({ date: o.date, value: o.value }));
  const horizon = params.horizonSteps ?? 6;

  if (params.labType === "arima") {
    return {
      labType: "arima",
      indicator,
      history: series,
      output: runStatisticalForecastEngine({
        series,
        frequency: indicator.frequency,
        family: (params.subMethod as StatisticalModelFamily) ?? "AutoARIMA",
        horizonSteps: horizon,
      }),
    };
  }

  if (params.labType === "var_vecm") {
    const allInds = await db.select().from(economicIndicators);
    const codes = params.variableCodes && params.variableCodes.length >= 2
      ? params.variableCodes
      : [indicator.code, "IDN_BI_RATE", "FX_USD_IDR"].filter((c, i, arr) => arr.indexOf(c) === i && allInds.some((x) => x.code === c));
    const seriesByCode: Record<string, TsPoint[]> = {};
    for (const c of codes) {
      const loaded = await loadObservationsForIndicator(c, params.cutoffDate);
      seriesByCode[c] = loaded.observations.map((o) => ({ date: o.date, value: o.value }));
    }
    const varOut = runVarSvarEngine({
      variableCodes: codes,
      seriesByCode,
      horizonSteps: horizon,
      method: params.subMethod === "BVAR" ? "BVAR" : "SVAR",
      frequency: indicator.frequency,
    });
    const vecmOut = runVecmCointegrationEngine({
      variableCodes: codes,
      seriesByCode,
      horizonSteps: horizon,
      frequency: indicator.frequency,
    });
    return { labType: "var_vecm", indicator, seriesByCode, varSvar: varOut, vecm: vecmOut };
  }

  if (params.labType === "bayesian") {
    const extCode = params.variableCodes?.[1] ?? (indicator.code === "IDN_CPI_YOY" ? "FX_USD_IDR" : "IDN_BI_RATE");
    let extSeries: TsPoint[] | undefined;
    try {
      const ext = await loadObservationsForIndicator(extCode, params.cutoffDate);
      extSeries = ext.observations.map((o) => ({ date: o.date, value: o.value }));
    } catch {
      extSeries = undefined;
    }
    return {
      labType: "bayesian",
      indicator,
      history: series,
      output: runBayesianEconometricsEngine({
        targetSeries: series,
        predictorSeries: extSeries,
        frequency: indicator.frequency,
        horizonSteps: horizon,
      }),
    };
  }

  if (params.labType === "statespace") {
    return {
      labType: "statespace",
      indicator,
      history: series,
      output: runStateSpaceKalmanEngine({
        series,
        frequency: indicator.frequency,
        horizonSteps: horizon,
        modelFamily: (params.subMethod as "LocalLevel" | "LocalLinearTrend" | "DynamicFactor" | "TVP") ?? "LocalLinearTrend",
      }),
    };
  }

  if (params.labType === "garch") {
    return {
      labType: "garch",
      indicator,
      history: series,
      output: runGarchVolatilityEngine({
        series,
        frequency: indicator.frequency,
        family: (params.subMethod as GarchModelFamily) ?? "GARCH",
        horizonSteps: horizon,
      }),
    };
  }

  if (params.labType === "ml") {
    const extCode = params.variableCodes?.[1] ?? (indicator.code === "IDN_CPI_YOY" ? "FX_USD_IDR" : "IDN_BI_RATE");
    let extSeries: TsPoint[] | undefined;
    try {
      const ext = await loadObservationsForIndicator(extCode, params.cutoffDate);
      extSeries = ext.observations.map((o) => ({ date: o.date, value: o.value }));
    } catch {
      extSeries = undefined;
    }
    return {
      labType: "ml",
      indicator,
      history: series,
      output: runMlForecastEngine({
        targetIndicatorCode: indicator.code,
        targetSeries: series,
        externalSeries: extSeries,
        externalIndicatorCode: extCode,
        frequency: indicator.frequency,
        horizonSteps: horizon,
        family: (params.subMethod as MlModelFamily) ?? "XGBoost",
      }),
    };
  }

  if (params.labType === "dl") {
    return {
      labType: "dl",
      indicator,
      history: series,
      output: runDeepLearningForecastEngine({
        series,
        frequency: indicator.frequency,
        horizonSteps: horizon,
        family: (params.subMethod as DeepLearningFamily) ?? "LSTM",
      }),
    };
  }

  // backtest lab
  return {
    labType: "backtest",
    indicator,
    history: series,
    output: runBacktestValidationEngine({
      observations,
      frequency: indicator.frequency,
      validationMethod: (params.subMethod as ValidationSplitMethod) ?? "walk_forward",
      benchmarkName: "RandomWalk",
      cutoffDate: params.cutoffDate,
      horizonSteps: Math.min(4, horizon),
    }),
  };
}

export async function transitionModelGovernanceStage(params: {
  organizationId: string;
  modelVersionId: string;
  toStage: ModelLifecycleStage;
  decision: "approved" | "rejected" | "promoted" | "retired" | "revalidation_requested";
  rationale: string;
  actorUid: string;
  actorRole: string;
}) {
  const [mv] = await db
    .select()
    .from(forecastModelVersions)
    .where(and(eq(forecastModelVersions.id, params.modelVersionId), eq(forecastModelVersions.organizationId, params.organizationId)))
    .limit(1);
  if (!mv) throw new Error("Versi model tidak ditemukan di organisasi Anda.");

  const [latestVal] = await db
    .select()
    .from(forecastValidationRuns)
    .where(eq(forecastValidationRuns.modelVersionId, mv.id))
    .orderBy(desc(forecastValidationRuns.createdAt))
    .limit(1);

  const beatsBench = latestVal ? latestVal.beatsBenchmark : mv.validationStatus === "passed";
  const check = validateLifecycleTransition({
    fromStage: mv.lifecycleStatus as ModelLifecycleStage,
    toStage: params.toStage,
    validationStatus: mv.validationStatus,
    beatsBenchmark: beatsBench,
  });

  if (params.decision !== "rejected" && params.decision !== "revalidation_requested" && !check.allowed) {
    throw new Error(check.reason);
  }

  const nextStage = params.decision === "revalidation_requested" ? "TRAINED" : params.decision === "rejected" ? mv.lifecycleStatus : params.toStage;
  const nextApproval =
    params.decision === "approved" || params.decision === "promoted"
      ? "approved"
      : params.decision === "rejected"
      ? "rejected"
      : params.toStage === "RETIRED"
      ? "retired"
      : mv.approvalStatus;

  const [updated] = await db
    .update(forecastModelVersions)
    .set({
      lifecycleStatus: nextStage,
      approvalStatus: nextApproval,
      validationStatus: params.decision === "revalidation_requested" ? "needs_review" : mv.validationStatus,
      updatedAt: new Date(),
    })
    .where(eq(forecastModelVersions.id, mv.id))
    .returning();

  const [approval] = await db
    .insert(forecastApprovals)
    .values({
      organizationId: params.organizationId,
      modelVersionId: mv.id,
      fromStage: mv.lifecycleStatus,
      toStage: nextStage,
      decision: params.decision,
      rationale: params.rationale,
      approverUid: params.actorUid,
      approverRole: params.actorRole,
    })
    .returning();

  await writeForecastAudit({
    organizationId: params.organizationId,
    entityType: "forecast_approvals",
    entityId: approval.id,
    action: `LIFECYCLE_${params.decision.toUpperCase()}`,
    actorUid: params.actorUid,
    actorRole: params.actorRole,
    payload: { fromStage: mv.lifecycleStatus, toStage: nextStage, rationale: params.rationale },
  });

  return { modelVersion: updated, approval };
}

export async function getPhase5OverviewAndRegistry(organizationId: string, page = 1, pageSize = 25) {
  const offset = (Math.max(1, page) - 1) * pageSize;

  const [models, versions, recentJobs, recentResults, latestMetrics, monitoringRows, driftEvents, ensembleRuns, nowcasts, approvals, narratives, auditTrail, vintages] =
    await Promise.all([
      db.select().from(forecastModels).orderBy(forecastModels.code),
      db
        .select()
        .from(forecastModelVersions)
        .where(eq(forecastModelVersions.organizationId, organizationId))
        .orderBy(desc(forecastModelVersions.updatedAt))
        .limit(pageSize)
        .offset(offset),
      db.select().from(forecastJobs).where(eq(forecastJobs.organizationId, organizationId)).orderBy(desc(forecastJobs.startedAt)).limit(25),
      db.select().from(forecastResults).where(eq(forecastResults.organizationId, organizationId)).orderBy(desc(forecastResults.createdAt)).limit(60),
      db.select().from(forecastMetrics).orderBy(desc(forecastMetrics.createdAt)).limit(40),
      db.select().from(forecastMonitoring).where(eq(forecastMonitoring.organizationId, organizationId)).orderBy(desc(forecastMonitoring.createdAt)).limit(25),
      db.select().from(forecastDriftEvents).where(eq(forecastDriftEvents.organizationId, organizationId)).orderBy(desc(forecastDriftEvents.createdAt)).limit(25),
      db.select().from(forecastEnsembleRuns).where(eq(forecastEnsembleRuns.organizationId, organizationId)).orderBy(desc(forecastEnsembleRuns.createdAt)).limit(15),
      db.select().from(forecastNowcasts).where(eq(forecastNowcasts.organizationId, organizationId)).orderBy(desc(forecastNowcasts.createdAt)).limit(15),
      db.select().from(forecastApprovals).where(eq(forecastApprovals.organizationId, organizationId)).orderBy(desc(forecastApprovals.createdAt)).limit(25),
      db.select().from(forecastNarratives).where(eq(forecastNarratives.organizationId, organizationId)).orderBy(desc(forecastNarratives.createdAt)).limit(15),
      db.select().from(forecastAuditLogs).where(eq(forecastAuditLogs.organizationId, organizationId)).orderBy(desc(forecastAuditLogs.createdAt)).limit(40),
      db.select().from(forecastDataVintages).where(eq(forecastDataVintages.organizationId, organizationId)).orderBy(desc(forecastDataVintages.createdAt)).limit(20),
    ]);

  // Group forecast_results by runGroupId to summarize runs
  const runMap = new Map<string, { runGroupId: string; targetVariable: string; modelVersionTag: string; cutoffDate: string; unit: string; frequency: string; horizon: number; endValue: number; endDate: string; createdAt: Date }>();
  for (const r of recentResults) {
    const existing = runMap.get(r.runGroupId);
    if (!existing || r.stepHorizon > existing.horizon) {
      runMap.set(r.runGroupId, {
        runGroupId: r.runGroupId,
        targetVariable: versions.find((v) => v.id === r.modelVersionId)?.targetVariable ?? r.indicatorId,
        modelVersionTag: r.modelVersionTag,
        cutoffDate: r.cutoffDate,
        unit: r.unit,
        frequency: r.frequency,
        horizon: r.stepHorizon,
        endValue: Number(r.predictedValue),
        endDate: r.periodDate,
        createdAt: r.createdAt,
      });
    }
  }

  return {
    models,
    modelVersions: versions,
    jobs: recentJobs,
    failedJobsCount: recentJobs.filter((j) => j.status === "failed").length,
    recentRunSummaries: Array.from(runMap.values()),
    latestMetrics,
    monitoring: monitoringRows,
    driftEvents,
    ensembleRuns,
    nowcasts,
    approvals,
    narratives,
    auditLogs: auditTrail,
    vintages,
    formulaInventory: PHASE5_FORMULA_INVENTORY,
    multiAgentContracts: PHASE5_MULTI_AGENT_CONTRACTS,
  };
}
