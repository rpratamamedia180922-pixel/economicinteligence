import { and, desc, eq } from "drizzle-orm";
import { db } from "../db/index.ts";
import {
  analysisMethodology,
  analysisModelVersions,
  analyticsJobLogs,
  analyticsJobs,
  companies,
  companyEconomicExposures,
  countryComparisons,
  customIndicatorComponents,
  customIndicatorResults,
  customIndicators,
  customIndicatorVersions,
  economicCorrelationResults,
  economicCountries,
  economicCycleAssessments,
  economicDataQualityResults,
  economicEvents,
  economicEventStudies,
  economicIndicatorCalculations,
  economicIndicators,
  economicObservations,
  economicRegimeResults,
  economicRegressionModels,
  economicRegressionResults,
  economicStatisticalResults,
  economicStructuralBreaks,
  glSnapshots,
  industryBenchmarks,
  industryResearch,
  narrativeAnalyses,
  researchEvidence,
  researchHypotheses,
  researchNotes,
  researchProjects,
  researchReports,
} from "../db/schema.ts";
import {
  buildCorrelationMatrix,
  computeDescriptiveAndTests,
  P401Method,
  RegressionFamily,
  runCorrelationAnalysis,
  runP401Calculation,
  runRegressionModel,
  TimeSeriesPoint,
} from "../engines/phase4CalculationStatsEngine.ts";
import {
  analyzeEconomicCycle,
  analyzeIndustryResearch,
  buildCrossCountryComparison,
  computeCustomCompositeIndicator,
  CustomComponentInput,
  detectRegimeAndBreaks,
  EventStudyMethod,
  INDUSTRY_18_PROFILES,
  NormalizationMode,
  RegimeDomain,
  RegimeMethod,
  runEconomicEventStudy,
} from "../engines/phase4MacroResearchEngine.ts";
import {
  buildPhase4FinancialOutput16Lines,
  generatePhase4FiveLevelNarrative,
} from "../engines/phase4NarrativeFinancialEngine.ts";
import { ensureSeedData } from "./seed.ts";

let phase4SeedPromise: Promise<void> | null = null;

export async function ensurePhase4SeedData(organizationId: string, uid: string): Promise<void> {
  await ensureSeedData();
  if (!phase4SeedPromise) {
    phase4SeedPromise = seedPhase4Metadata(organizationId, uid).catch((err) => {
      phase4SeedPromise = null;
      throw err;
    });
  }
  return phase4SeedPromise;
}

async function seedPhase4Metadata(organizationId: string, uid: string): Promise<void> {
  // 1. Seed 18 industry benchmarks
  const existingBench = await db.select().from(industryBenchmarks).limit(1);
  if (existingBench.length === 0) {
    await db.insert(industryBenchmarks).values(
      INDUSTRY_18_PROFILES.map((s) => ({
        sectorCode: s.sectorCode,
        sectorName: s.sectorName,
        benchmarkGrowthPct: s.growth.toFixed(3),
        benchmarkEbitdaMarginPct: s.margin.toFixed(3),
        laborIntensityScore: s.labor.toFixed(2),
        energyIntensityScore: s.energy.toFixed(2),
        capitalIntensityScore: s.capital.toFixed(2),
        importIntensityScore: s.importInt.toFixed(2),
        demandElasticity: s.elasticity.toFixed(3),
        pricingPowerLabel: s.pricing,
        sourceReference: "BPS Statistik Industri & Benchmark Sektoral Referensi",
      }))
    );
  }

  // 2. Seed methodology & model version governance metadata
  const existingMeth = await db.select().from(analysisMethodology).limit(1);
  if (existingMeth.length === 0) {
    const methSpecs = [
      { moduleCode: "P4.01", title: "Indicator Growth, Inflation, Index & Real-vs-Nominal Transformations", mathematicalFormulation: "MoM=(x_t/x_{t-1}-1)*100; YoY=(x_t/x_{t-ppy}-1)*100; Fisher Real=(1+i)/(1+pi)-1", identificationAssumptions: ["Frekuensi seri konsisten", "Tanpa zero-filling untuk missing period"], limitations: ["CAGR tidak akurat pada seri persentase/rate"] },
      { moduleCode: "P4.02", title: "Pairwise, Partial, Rolling & Lagged Correlation Matrix", mathematicalFormulation: "r=Cov(X,Y)/(SD(X)SD(Y)); Spearman rank; Kendall tau-b; Fisher z-CI", identificationAssumptions: ["Timestamp diselaraskan", "Opsi first-difference mengurangi spurious trend correlation"], limitations: ["Korelasi tinggi bukan pembuktian kausalitas"] },
      { moduleCode: "P4.03", title: "Descriptive Statistics, Hypothesis Testing & Regularized Regression", mathematicalFormulation: "OLS/Ridge/Lasso/ElasticNet/Quantile IRLS + Jarque-Bera + ADF + KPSS + Breusch-Pagan + Durbin-Watson + VIF", identificationAssumptions: ["Asumsi linearitas & ketiadaan autokorelasi residual kuat untuk OLS standar"], limitations: ["Ukuran sampel makro historis terbatas"] },
      { moduleCode: "P4.04", title: "Multi-Indicator Business Cycle Phase & Momentum Classifier", mathematicalFormulation: "Composite(GDP, PMI, Consumption, Unemployment) + Growth/Inflation Quadrant", identificationAssumptions: ["Kombinasi indikator leading, coincident, dan lagging"], limitations: ["Revisi PDB kuartalan dapat menggeser batas fase"] },
      { moduleCode: "P4.05", title: "Markov Switching Posterior, Bai-Perron Structural Break & CUSUM", mathematicalFormulation: "2-State Gaussian EM Posterior + Sup-F Break Segmentation + Recursive CUSUM", identificationAssumptions: ["Distribusi kondisional rezim stabil di dalam jendela rezim"], limitations: ["Periode transisi sangat singkat meningkatkan ketidakpastian posterior"] },
      { moduleCode: "P4.06", title: "Economic Event Study (ITS, Diff-in-Diff, Synthetic Counterfactual)", mathematicalFormulation: "tau_hat = (Y_post - Y_pre) - Counterfactual_trend(pre) [- Diff_benchmark]", identificationAssumptions: ["Parallel trend antara seri terpapar dan benchmark pembanding"], limitations: ["Guncangan bersamaan (confounding shock) dapat memengaruhi jendela pasca-event"] },
      { moduleCode: "P4.07", title: "Cross-Country Normalized Comparison & Clustering", mathematicalFormulation: "Z-Weighted Composite Score across Growth, Inflation, Debt, Fiscal, FX Stability", identificationAssumptions: ["Penyesuaian eksplisit nominal vs PPP dan periode sinkron"], limitations: ["Definisi fiskal lokal antar otoritas bisa berbeda tipis"] },
      { moduleCode: "P4.08", title: "18-Sector Industry Sensitivity & Provenance Research", mathematicalFormulation: "Margin = Base - (PPI - CPI)*alpha + PMI_adj + Exposure Stress", identificationAssumptions: ["Pemisahan data resmi, aktual GL perusahaan, estimasi model, dan asumsi"], limitations: ["Benchmark sektoral rata-rata dapat berbeda dengan struktur kontrak unik perusahaan"] },
      { moduleCode: "P4.09", title: "Reproducible Institutional Research Workspace (12-Step)", mathematicalFormulation: "Hypothesis -> Evidence Registry -> Method Snapshot -> Versioned Publication", identificationAssumptions: ["Setiap temuan tertaut pada data vintage & ID kalkulasi teraudit"], limitations: ["Membutuhkan tinjauan reviewer sebelum publikasi eksekutif"] },
      { moduleCode: "P4.10", title: "Custom Composite Economic Indicator Builder", mathematicalFormulation: "I_t = Normalize(Sum w_i * Z(X_{i,t-lag}, MA_k)) [Non-Official Internal Index]", identificationAssumptions: ["Standarisasi Z-score komponen agar satuan beragam dapat digabungkan"], limitations: ["Bukan indikator statistik resmi pemerintah"] },
    ];
    await db.insert(analysisMethodology).values(methSpecs);
    await db.insert(analysisModelVersions).values(
      methSpecs.map((m) => ({
        moduleCode: m.moduleCode,
        methodCode: `${m.moduleCode}-CORE`,
        version: "4.0.0",
        description: m.title,
        assumptionsJson: m.identificationAssumptions,
      }))
    );
  }

  // 3. Seed economic events for Event Study if empty
  const existingEv = await db
    .select()
    .from(economicEvents)
    .where(eq(economicEvents.organizationId, organizationId))
    .limit(1);
  if (existingEv.length === 0) {
    await db.insert(economicEvents).values([
      {
        organizationId,
        title: "Keputusan Pemangkasan BI Rate ke 5.25% & Pelonggaran Likuiditas",
        eventType: "monetary_policy",
        eventDate: "2026-05-01",
        countryCode: "IDN",
        description: "Penurunan suku bunga acuan Bank Indonesia untuk menopang ekspansi kredit sektor riil.",
        sourceReference: "Rapat Dewan Gubernur Bank Indonesia",
        createdByUid: uid,
      },
      {
        organizationId,
        title: "Gelombang Volatilitas USD/IDR & Tekanan Arus Modal Global",
        eventType: "fx_shock",
        eventDate: "2025-11-01",
        countryCode: "IDN",
        description: "Penguatan Dolar AS terhadap mata uang emerging markets menjelang pergantian siklus kebijakan moneter global.",
        sourceReference: "Bank Indonesia JISDOR & Pasar Valas Domestik",
        createdByUid: uid,
      },
      {
        organizationId,
        title: "Normalisasi Harga Pangan Bergejolak & Penurunan Inflasi Volatile Food",
        eventType: "inflation_release",
        eventDate: "2025-07-01",
        countryCode: "IDN",
        description: "Panen raya dan intervensi pasokan logistik menurunkan tekanan inflasi pangan tahunan.",
        sourceReference: "Badan Pusat Statistik (BPS)",
        createdByUid: uid,
      },
    ]);
  }

  // 4. Seed 1 default Institutional Research Project so Workspace opens ready for collaboration
  const existingProj = await db
    .select()
    .from(researchProjects)
    .where(eq(researchProjects.organizationId, organizationId))
    .limit(1);
  if (existingProj.length === 0) {
    const [comp] = await db
      .select()
      .from(companies)
      .where(eq(companies.organizationId, organizationId))
      .limit(1);
    const [proj] = await db
      .insert(researchProjects)
      .values({
        organizationId,
        companyId: comp?.id ?? null,
        title: "Evaluasi Transmisi Kurs USD/IDR & Harga Energi terhadap Margin Manufaktur",
        folderName: "Cost & Margin Intelligence",
        researchQuestion: "Seberapa persisten dampak pelemahan USD/IDR dan fluktuasi Brent terhadap struktur COGS impor setelah memperhitungkan rasio hedging?",
        analyticalMethod: "Pearson/Partial Correlation + Multiple OLS + Bai-Perron Structural Break",
        selectedIndicatorsJson: ["FX_USD_IDR", "IDN_PPI_YOY", "IDN_CPI_YOY", "CMDTY_BRENT", "IDN_BI_RATE"],
        status: "in_review",
        versionNumber: 1,
        dataVintage: "latest",
        createdByUid: uid,
      })
      .returning();

    await db.insert(researchHypotheses).values({
      projectId: proj.id,
      statement: "Pelemahan USD/IDR berlag 1-2 bulan memengaruhi Indeks Harga Produsen (PPI) lebih kuat dibanding IHK Konsumen.",
      identificationMethod: "Lagged Cross-Correlation & First-Difference OLS",
      testStatus: "supported",
      evidenceSummary: "Korelasi empiris dan model regresi menunjukkan pass-through parsial pada tingkat produsen.",
    });

    await db.insert(researchNotes).values({
      projectId: proj.id,
      stepNumber: 1,
      title: "Desain Riset & Kontrol Konfounding",
      content: "Pengujian memisahkan seri level dan first-difference untuk mencegah korelasi semu akibat tren makro bersama.",
      authorUid: uid,
    });
  }
}

export async function loadAllSeriesByCode(): Promise<{
  indicators: Array<typeof economicIndicators.$inferSelect>;
  seriesByCode: Record<string, TimeSeriesPoint[]>;
  qualityByIndicatorId: Map<string, typeof economicDataQualityResults.$inferSelect>;
}> {
  const inds = await db.select().from(economicIndicators);
  const obs = await db.select().from(economicObservations);
  const dqs = await db.select().from(economicDataQualityResults);

  const codeById = new Map<string, string>();
  for (const ind of inds) codeById.set(ind.id, ind.code);

  const seriesByCode: Record<string, TimeSeriesPoint[]> = {};
  for (const ind of inds) seriesByCode[ind.code] = [];

  for (const o of obs) {
    const code = codeById.get(o.indicatorId);
    if (!code) continue;
    seriesByCode[code].push({
      date: o.observationDate,
      value: Number(o.value),
      validationStatus: o.validationStatus,
      revisionNumber: o.revisionNumber,
    });
  }
  for (const code of Object.keys(seriesByCode)) {
    seriesByCode[code].sort((a, b) => a.date.localeCompare(b.date));
  }

  const qualityByIndicatorId = new Map<string, typeof economicDataQualityResults.$inferSelect>();
  for (const dq of dqs) qualityByIndicatorId.set(dq.indicatorId, dq);

  return { indicators: inds, seriesByCode, qualityByIndicatorId };
}

export async function createAndTrackJob(params: {
  organizationId: string;
  moduleCode: string;
  jobType: string;
  parameters: Record<string, unknown>;
  createdByUid: string;
  idempotencyKey?: string;
}) {
  if (params.idempotencyKey) {
    const [existing] = await db
      .select()
      .from(analyticsJobs)
      .where(
        and(
          eq(analyticsJobs.organizationId, params.organizationId),
          eq(analyticsJobs.idempotencyKey, params.idempotencyKey)
        )
      )
      .limit(1);
    if (existing) return existing;
  }

  const [job] = await db
    .insert(analyticsJobs)
    .values({
      organizationId: params.organizationId,
      moduleCode: params.moduleCode,
      jobType: params.jobType,
      status: "running",
      idempotencyKey: params.idempotencyKey ?? null,
      progressPct: 25,
      parametersJson: params.parameters,
      createdByUid: params.createdByUid,
    })
    .returning();

  await db.insert(analyticsJobLogs).values({
    jobId: job.id,
    level: "info",
    message: `Memulai eksekusi job ${params.moduleCode} (${params.jobType}).`,
  });

  return job;
}

export async function finalizeJob(jobId: string, resultRefId: string, summaryMsg: string) {
  const [cur] = await db.select().from(analyticsJobs).where(eq(analyticsJobs.id, jobId)).limit(1);
  if (cur?.status === "cancelled") return cur;

  const [updated] = await db
    .update(analyticsJobs)
    .set({
      status: "completed",
      progressPct: 100,
      resultRefId,
      completedAt: new Date(),
    })
    .where(eq(analyticsJobs.id, jobId))
    .returning();

  await db.insert(analyticsJobLogs).values({
    jobId,
    level: "info",
    message: summaryMsg,
  });

  return updated;
}

export async function failJob(jobId: string, errorMsg: string) {
  await db
    .update(analyticsJobs)
    .set({ status: "failed", errorMessage: errorMsg, completedAt: new Date() })
    .where(eq(analyticsJobs.id, jobId));
  await db.insert(analyticsJobLogs).values({ jobId, level: "error", message: errorMsg });
}

export async function executeIndicatorCalculation(params: {
  organizationId: string;
  uid: string;
  indicatorCode: string;
  secondaryIndicatorCode?: string;
  method: P401Method;
  window?: number;
  baseIndexDate?: string;
  idempotencyKey?: string;
}) {
  await ensurePhase4SeedData(params.organizationId, params.uid);
  const job = await createAndTrackJob({
    organizationId: params.organizationId,
    moduleCode: "P4.01",
    jobType: `calc_${params.method}`,
    parameters: params,
    createdByUid: params.uid,
    idempotencyKey: params.idempotencyKey,
  });

  try {
    const { indicators, seriesByCode } = await loadAllSeriesByCode();
    const ind = indicators.find((i) => i.code === params.indicatorCode);
    if (!ind) throw new Error(`Indikator ${params.indicatorCode} tidak ditemukan.`);

    const result = runP401Calculation({
      indicatorCode: params.indicatorCode,
      series: seriesByCode[params.indicatorCode] ?? [],
      frequency: ind.frequency,
      originalUnit: ind.unit,
      method: params.method,
      secondaryIndicatorCode: params.secondaryIndicatorCode,
      secondarySeries: params.secondaryIndicatorCode ? seriesByCode[params.secondaryIndicatorCode] : undefined,
      window: params.window,
      baseIndexDate: params.baseIndexDate,
    });

    const periodSpan =
      result.series.length > 0
        ? `${result.series[0].date} to ${result.series[result.series.length - 1].date}`
        : "N/A";

    const [saved] = await db
      .insert(economicIndicatorCalculations)
      .values({
        organizationId: params.organizationId,
        indicatorCode: params.indicatorCode,
        secondaryIndicatorCode: params.secondaryIndicatorCode ?? null,
        operationType: params.method,
        methodName: params.method,
        modelVersion: "4.0.0",
        observationPeriod: periodSpan,
        dataVintage: "latest",
        unit: result.unit,
        latestValue: result.latestValue !== null ? result.latestValue.toFixed(6) : null,
        parametersJson: { window: params.window ?? 3, baseIndexDate: params.baseIndexDate ?? null },
        seriesOutputJson: result.series,
        qualitySummaryJson: result.qualityAudit,
        validationStatus: result.qualityAudit.missingDatesCount > 0 ? "warning" : "validated",
        sourceReferencesJson: [ind.sourceCode],
        createdByUid: params.uid,
      })
      .returning();

    await finalizeJob(job.id, saved.id, `Perhitungan ${params.method} selesai (${result.series.length} titik).`);
    return { jobId: job.id, calculationId: saved.id, result };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Calculation failed.";
    await failJob(job.id, msg);
    throw err;
  }
}

export async function executeCorrelationAnalysis(params: {
  organizationId: string;
  uid: string;
  primaryCode: string;
  secondaryCode: string;
  controlCode?: string;
  lagPeriods?: number;
  rollingWindow?: number;
  useFirstDifference?: boolean;
  matrixCodes?: string[];
}) {
  await ensurePhase4SeedData(params.organizationId, params.uid);
  const job = await createAndTrackJob({
    organizationId: params.organizationId,
    moduleCode: "P4.02",
    jobType: "correlation_analysis",
    parameters: params,
    createdByUid: params.uid,
  });

  try {
    const { seriesByCode } = await loadAllSeriesByCode();
    const res = runCorrelationAnalysis({
      primaryCode: params.primaryCode,
      secondaryCode: params.secondaryCode,
      controlCode: params.controlCode,
      primarySeries: seriesByCode[params.primaryCode] ?? [],
      secondarySeries: seriesByCode[params.secondaryCode] ?? [],
      controlSeries: params.controlCode ? seriesByCode[params.controlCode] : undefined,
      lagPeriods: params.lagPeriods,
      rollingWindow: params.rollingWindow,
      useFirstDifference: params.useFirstDifference,
    });

    const mCodes =
      params.matrixCodes && params.matrixCodes.length >= 2
        ? params.matrixCodes.slice(0, 6)
        : ["IDN_CPI_YOY", "IDN_PPI_YOY", "IDN_BI_RATE", "FX_USD_IDR", "CMDTY_BRENT", "IDN_PMI_MFG"];
    const matrix = buildCorrelationMatrix(mCodes, seriesByCode, Boolean(params.useFirstDifference));

    const periodRange =
      res.scatterPairs.length > 0
        ? `${res.scatterPairs[0].date} to ${res.scatterPairs[res.scatterPairs.length - 1].date}`
        : "N/A";

    const [saved] = await db
      .insert(economicCorrelationResults)
      .values({
        organizationId: params.organizationId,
        primaryIndicatorCode: params.primaryCode,
        secondaryIndicatorCode: params.secondaryCode,
        controlIndicatorCode: params.controlCode ?? null,
        method: params.controlCode ? "partial" : "pearson_spearman_kendall_rolling",
        modelVersion: "4.0.0",
        observationPeriod: periodRange,
        dataVintage: "latest",
        lagPeriods: res.lagPeriods,
        sampleSize: res.sampleSize,
        correlationValue: res.metrics.pearson.toFixed(6),
        pValue: res.metrics.pValue.toFixed(6),
        confidenceLow: res.metrics.confidenceInterval95[0].toFixed(6),
        confidenceHigh: res.metrics.confidenceInterval95[1].toFixed(6),
        useFirstDifference: res.useFirstDifference,
        stabilityClassification: res.metrics.stabilityClassification,
        detailsJson: { ...res, matrixCodes: mCodes, matrix },
        validationStatus: res.sampleSize >= 6 ? "validated" : "warning",
        createdByUid: params.uid,
      })
      .returning();

    await finalizeJob(job.id, saved.id, `Korelasi r=${res.metrics.pearson} (n=${res.sampleSize}) tersimpan.`);
    return { jobId: job.id, correlationId: saved.id, result: res, matrixCodes: mCodes, matrix };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Correlation analysis failed.";
    await failJob(job.id, msg);
    throw err;
  }
}

export async function executeStatisticalAnalysis(params: {
  organizationId: string;
  uid: string;
  indicatorCode: string;
  secondaryIndicatorCode?: string;
  benchmarkMean?: number;
}) {
  await ensurePhase4SeedData(params.organizationId, params.uid);
  const { indicators, seriesByCode } = await loadAllSeriesByCode();
  const ind = indicators.find((i) => i.code === params.indicatorCode);
  if (!ind) throw new Error(`Indikator ${params.indicatorCode} tidak ditemukan.`);

  const stats = computeDescriptiveAndTests({
    indicatorCode: params.indicatorCode,
    series: seriesByCode[params.indicatorCode] ?? [],
    secondarySeries: params.secondaryIndicatorCode ? seriesByCode[params.secondaryIndicatorCode] : undefined,
    benchmarkMean: params.benchmarkMean,
  });

  const sArr = seriesByCode[params.indicatorCode] ?? [];
  const obsPeriod = sArr.length > 0 ? `${sArr[0].date} to ${sArr[sArr.length - 1].date}` : "N/A";

  const [saved] = await db
    .insert(economicStatisticalResults)
    .values({
      organizationId: params.organizationId,
      indicatorCode: params.indicatorCode,
      secondaryIndicatorCode: params.secondaryIndicatorCode ?? null,
      observationPeriod: obsPeriod,
      dataVintage: "latest",
      modelVersion: "4.0.0",
      unit: ind.unit,
      sampleSize: stats.sampleSize,
      descriptiveStatsJson: stats.descriptive,
      distributionStatsJson: stats.distribution,
      hypothesisTestsJson: stats.tests,
      validationStatus: "validated",
      createdByUid: params.uid,
    })
    .returning();

  return { statisticalResultId: saved.id, result: stats };
}

export async function executeRegressionAnalysis(params: {
  organizationId: string;
  uid: string;
  name?: string;
  targetCode: string;
  predictorCodes: string[];
  regressionType: RegressionFamily;
  alpha?: number;
  quantileTau?: number;
}) {
  await ensurePhase4SeedData(params.organizationId, params.uid);
  const job = await createAndTrackJob({
    organizationId: params.organizationId,
    moduleCode: "P4.03",
    jobType: `regression_${params.regressionType}`,
    parameters: params,
    createdByUid: params.uid,
  });

  try {
    const { seriesByCode } = await loadAllSeriesByCode();
    const res = runRegressionModel({
      targetCode: params.targetCode,
      predictorCodes: params.predictorCodes,
      seriesByCode,
      regressionType: params.regressionType,
      alpha: params.alpha,
      quantileTau: params.quantileTau,
    });

    const [model] = await db
      .insert(economicRegressionModels)
      .values({
        organizationId: params.organizationId,
        name: params.name ?? `${params.regressionType.toUpperCase()} (${params.targetCode})`,
        regressionType: params.regressionType,
        targetIndicatorCode: params.targetCode,
        predictorCodesJson: res.predictorCodes,
        modelVersion: "4.0.0",
        parametersJson: { alpha: params.alpha ?? 0.5, quantileTau: params.quantileTau ?? 0.5 },
        createdByUid: params.uid,
      })
      .returning();

    const [saved] = await db
      .insert(economicRegressionResults)
      .values({
        organizationId: params.organizationId,
        modelId: model.id,
        observationPeriod: res.observationPeriod,
        dataVintage: "latest",
        sampleSize: res.sampleSize,
        rSquared: res.rSquared.toFixed(6),
        adjustedRSquared: res.adjustedRSquared.toFixed(6),
        rmse: res.rmse.toFixed(6),
        coefficientsJson: res.coefficients,
        diagnosticsJson: res.diagnostics,
        residualsJson: res.points,
        economicInterpretation: res.economicInterpretation,
        validationStatus: "validated",
        createdByUid: params.uid,
      })
      .returning();

    await finalizeJob(job.id, saved.id, `Regresi ${params.regressionType} selesai (R2=${res.rSquared}).`);
    return { jobId: job.id, modelId: model.id, regressionResultId: saved.id, result: res };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Regression execution failed.";
    await failJob(job.id, msg);
    throw err;
  }
}

export async function executeCycleAnalysis(params: {
  organizationId: string;
  uid: string;
  countryCode?: string;
}) {
  await ensurePhase4SeedData(params.organizationId, params.uid);
  const { seriesByCode } = await loadAllSeriesByCode();
  const res = analyzeEconomicCycle({
    countryCode: params.countryCode ?? "IDN",
    seriesByCode,
  });

  const [saved] = await db
    .insert(economicCycleAssessments)
    .values({
      organizationId: params.organizationId,
      countryCode: res.countryCode,
      observationPeriod: res.observationPeriod,
      dataVintage: "latest",
      modelVersion: "4.0.0",
      phase: res.currentPhase,
      quadrant: res.quadrant,
      momentumIndex: res.momentumIndex.toFixed(4),
      growthAcceleration: res.growthAcceleration.toFixed(4),
      inflationAcceleration: res.inflationAcceleration.toFixed(4),
      cycleDetailsJson: res,
      validationStatus: "validated",
      createdByUid: params.uid,
    })
    .returning();

  return { cycleAssessmentId: saved.id, result: res };
}

export async function executeRegimeDetection(params: {
  organizationId: string;
  uid: string;
  domain: RegimeDomain;
  indicatorCode: string;
  method: RegimeMethod;
}) {
  await ensurePhase4SeedData(params.organizationId, params.uid);
  const { seriesByCode } = await loadAllSeriesByCode();
  const res = detectRegimeAndBreaks({
    domain: params.domain,
    indicatorCode: params.indicatorCode,
    method: params.method,
    series: seriesByCode[params.indicatorCode] ?? [],
  });

  const [savedRegime] = await db
    .insert(economicRegimeResults)
    .values({
      organizationId: params.organizationId,
      domain: res.domain,
      indicatorCode: res.indicatorCode,
      method: res.method,
      modelVersion: "4.0.0",
      observationPeriod: res.observationPeriod,
      dataVintage: "latest",
      currentRegime: res.currentRegime,
      previousRegime: res.previousRegime,
      regimeProbability: res.regimeProbabilityPct.toFixed(4),
      durationPeriods: res.durationPeriods,
      regimeSeriesJson: res.regimeSeries,
      forecastImpactNote: res.forecastImpactNote,
      validationStatus: "validated",
      createdByUid: params.uid,
    })
    .returning();

  if (res.structuralBreaks.length > 0) {
    await db.insert(economicStructuralBreaks).values(
      res.structuralBreaks.map((b) => ({
        regimeResultId: savedRegime.id,
        breakType: b.breakType,
        breakDate: b.breakDate,
        testStatistic: b.testStatistic.toFixed(6),
        pValue: b.pValue !== null ? b.pValue.toFixed(6) : null,
        preMean: b.preMean.toFixed(6),
        postMean: b.postMean.toFixed(6),
        preStd: b.preStd.toFixed(6),
        postStd: b.postStd.toFixed(6),
        detectedByMethod: b.detectedByMethod,
      }))
    );
  }

  return { regimeResultId: savedRegime.id, result: res };
}

export async function executeEventStudyAnalysis(params: {
  organizationId: string;
  uid: string;
  eventId?: string;
  newEvent?: {
    title: string;
    eventType: string;
    eventDate: string;
    countryCode: string;
    description: string;
    sourceReference: string;
  };
  indicatorCode: string;
  benchmarkCode?: string;
  methodology: EventStudyMethod;
  preWindowPeriods?: number;
  postWindowPeriods?: number;
  companyId?: string | null;
}) {
  await ensurePhase4SeedData(params.organizationId, params.uid);

  let eventRow: typeof economicEvents.$inferSelect | undefined;
  if (params.newEvent) {
    const [created] = await db
      .insert(economicEvents)
      .values({
        organizationId: params.organizationId,
        ...params.newEvent,
        createdByUid: params.uid,
      })
      .returning();
    eventRow = created;
  } else if (params.eventId) {
    const [found] = await db
      .select()
      .from(economicEvents)
      .where(and(eq(economicEvents.id, params.eventId), eq(economicEvents.organizationId, params.organizationId)))
      .limit(1);
    eventRow = found;
  } else {
    const [first] = await db
      .select()
      .from(economicEvents)
      .where(eq(economicEvents.organizationId, params.organizationId))
      .orderBy(desc(economicEvents.createdAt))
      .limit(1);
    eventRow = first;
  }

  if (!eventRow) throw new Error("Event ekonomi tidak ditemukan untuk organisasi ini.");

  const { seriesByCode } = await loadAllSeriesByCode();
  const res = runEconomicEventStudy({
    eventTitle: eventRow.title,
    eventType: eventRow.eventType,
    eventDate: eventRow.eventDate,
    indicatorCode: params.indicatorCode,
    indicatorSeries: seriesByCode[params.indicatorCode] ?? [],
    benchmarkCode: params.benchmarkCode,
    benchmarkSeries: params.benchmarkCode ? seriesByCode[params.benchmarkCode] : undefined,
    methodology: params.methodology,
    preWindowPeriods: params.preWindowPeriods,
    postWindowPeriods: params.postWindowPeriods,
  });

  const [savedStudy] = await db
    .insert(economicEventStudies)
    .values({
      organizationId: params.organizationId,
      eventId: eventRow.id,
      companyId: params.companyId ?? null,
      indicatorCode: params.indicatorCode,
      benchmarkIndicatorCode: params.benchmarkCode ?? null,
      methodology: params.methodology,
      modelVersion: "4.0.0",
      preWindowPeriods: res.preWindowPeriods,
      postWindowPeriods: res.postWindowPeriods,
      estimatedEffect: res.estimatedEffect.toFixed(6),
      persistenceType: res.persistenceType,
      studyResultsJson: res,
      financialOutcomeJson: {
        channelNote: `Dampak event ${eventRow.eventType} terhadap ${params.indicatorCode} diteruskan ke Finance OS sesuai eksposur perusahaan.`,
      },
      dataVintage: "latest",
      validationStatus: "validated",
      createdByUid: params.uid,
    })
    .returning();

  return { eventStudyId: savedStudy.id, event: eventRow, result: res };
}

export async function getCrossCountryComparisonReport(params: {
  organizationId: string;
  uid: string;
  basis?: "nominal" | "ppp";
}) {
  await ensurePhase4SeedData(params.organizationId, params.uid);
  const countries = await db.select().from(economicCountries);
  const { indicators, seriesByCode } = await loadAllSeriesByCode();

  const latestByIndicator: Record<string, { value: number; date: string; sourceCode: string; unit: string }> = {};
  for (const ind of indicators) {
    const arr = seriesByCode[ind.code] ?? [];
    if (arr.length > 0) {
      const last = arr[arr.length - 1];
      latestByIndicator[ind.code] = { value: last.value, date: last.date, sourceCode: ind.sourceCode, unit: ind.unit };
    }
  }

  const comparison = buildCrossCountryComparison({
    countries,
    latestByIndicator,
    basis: params.basis ?? "nominal",
  });

  await db.insert(countryComparisons).values({
    organizationId: params.organizationId,
    baseCountryCode: "IDN",
    comparisonBasis: comparison.basis,
    observationPeriod: comparison.observationPeriod,
    dataVintage: "latest",
    rankingsJson: comparison.rankings,
    clustersJson: Array.from(new Set(comparison.rankings.map((r) => r.cluster))),
    normalizationNotes: comparison.normalizationNotes,
    sourceReferencesJson: ["BPS", "Bank Indonesia", "FRED US", "World Bank", "IMF WEO"],
    createdByUid: params.uid,
  });

  return comparison;
}

export async function getIndustryResearchReport(params: {
  organizationId: string;
  uid: string;
  companyId?: string | null;
  sectorCode?: string;
}) {
  await ensurePhase4SeedData(params.organizationId, params.uid);
  const allComps = await db
    .select()
    .from(companies)
    .where(eq(companies.organizationId, params.organizationId));
  const comp = (params.companyId ? allComps.find((c) => c.id === params.companyId) : allComps[0]) ?? allComps[0];
  const [exp] = comp
    ? await db
        .select()
        .from(companyEconomicExposures)
        .where(eq(companyEconomicExposures.companyId, comp.id))
        .limit(1)
    : [];

  const { seriesByCode } = await loadAllSeriesByCode();
  const lastOf = (c: string, def: number) => {
    const s = seriesByCode[c];
    return s && s.length > 0 ? s[s.length - 1].value : def;
  };

  const result = analyzeIndustryResearch({
    sectorCode: params.sectorCode ?? "MANUFACTURING",
    companyName: comp?.name ?? "Perusahaan Aktif",
    companyEbitdaMarginPct: comp ? Number(comp.ebitdaMarginPct) : 19.2,
    companyExposures: {
      importCostSharePct: exp ? Number(exp.importCostSharePct) : 44,
      energyShareOfCogsPct: exp ? Number(exp.energyShareOfCogsPct) : 19.5,
      laborShareOfOpexPct: exp ? Number(exp.laborShareOfOpexPct) : 42,
      demandGdpElasticity: exp ? Number(exp.demandGdpElasticity) : 1.35,
      priceInflationPassThroughPct: exp ? Number(exp.priceInflationPassThroughPct) : 52,
      fxHedgeRatioPct: exp ? Number(exp.fxHedgeRatioPct) : 38,
    },
    macroSnapshot: {
      pmi: lastOf("IDN_PMI_MFG", 53.4),
      gdpGrowth: lastOf("IDN_GDP_YOY", 5.21),
      ppi: lastOf("IDN_PPI_YOY", 3.4),
      cpi: lastOf("IDN_CPI_YOY", 2.76),
      brent: lastOf("CMDTY_BRENT", 73.9),
      wageGrowth: lastOf("IDN_WAGE_GROWTH", 5.85),
    },
  });

  await db.insert(industryResearch).values({
    organizationId: params.organizationId,
    companyId: comp?.id ?? null,
    sectorCode: result.selectedSector.sectorCode,
    observationPeriod: "latest",
    dataVintage: "latest",
    officialIndicatorsJson: result.provenanceSeparation.officialData,
    companyComparisonJson: result.provenanceSeparation.companyActual,
    modelEstimatesJson: result.provenanceSeparation.modelEstimates,
    assumptionsJson: result.provenanceSeparation.assumptions,
    riskScoresJson: {
      fxRisk: result.selectedSector.fxRisk,
      infRisk: result.selectedSector.infRisk,
      irRisk: result.selectedSector.irRisk,
      cmdRisk: result.selectedSector.cmdRisk,
      demRisk: result.selectedSector.demRisk,
      regRisk: result.selectedSector.regRisk,
    },
    createdByUid: params.uid,
  });

  return result;
}

export async function createOrUpdateCustomIndicator(params: {
  organizationId: string;
  uid: string;
  code: string;
  name: string;
  definition: string;
  normalizationMethod: NormalizationMode;
  basePeriod: string;
  components: CustomComponentInput[];
}) {
  await ensurePhase4SeedData(params.organizationId, params.uid);
  const { seriesByCode } = await loadAllSeriesByCode();

  const computed = computeCustomCompositeIndicator({
    code: params.code,
    name: params.name,
    components: params.components,
    seriesByCode,
    normalizationMethod: params.normalizationMethod,
    basePeriod: params.basePeriod,
  });

  const existing = await db
    .select()
    .from(customIndicators)
    .where(and(eq(customIndicators.organizationId, params.organizationId), eq(customIndicators.code, params.code)))
    .limit(1);

  let customIndId: string;
  let versionNum = 1;

  if (existing.length > 0) {
    versionNum = existing[0].version + 1;
    const [upd] = await db
      .update(customIndicators)
      .set({
        name: params.name,
        definition: params.definition,
        formulaExpression: computed.formulaExpression,
        normalizationMethod: params.normalizationMethod,
        basePeriod: params.basePeriod,
        version: versionNum,
        approvalStatus: "validated",
        updatedAt: new Date(),
      })
      .where(eq(customIndicators.id, existing[0].id))
      .returning();
    customIndId = upd.id;
    await db.delete(customIndicatorComponents).where(eq(customIndicatorComponents.customIndicatorId, customIndId));
  } else {
    const [ins] = await db
      .insert(customIndicators)
      .values({
        organizationId: params.organizationId,
        code: params.code,
        name: params.name,
        definition: params.definition,
        formulaExpression: computed.formulaExpression,
        unit: params.normalizationMethod === "zscore" ? "Z-Score" : "Index (Base=100)",
        frequency: "monthly",
        basePeriod: params.basePeriod,
        normalizationMethod: params.normalizationMethod,
        version: 1,
        ownerUid: params.uid,
        approvalStatus: "validated",
        isUnofficialLabel: "CUSTOM_INTERNAL_NON_OFFICIAL",
      })
      .returning();
    customIndId = ins.id;
  }

  await db.insert(customIndicatorComponents).values(
    params.components.map((c) => ({
      customIndicatorId: customIndId,
      indicatorCode: c.indicatorCode,
      weight: c.weight.toFixed(6),
      lagPeriods: c.lagPeriods ?? 0,
      rollingWindow: c.rollingWindow ?? 1,
    }))
  );

  await db.insert(customIndicatorVersions).values({
    customIndicatorId: customIndId,
    versionNumber: versionNum,
    formulaExpression: computed.formulaExpression,
    weightsSnapshotJson: params.components,
    validationMetricsJson: computed.validationMetrics,
    createdByUid: params.uid,
  });

  if (computed.series.length > 0) {
    await db.insert(customIndicatorResults).values(
      computed.series.map((s) => ({
        customIndicatorId: customIndId,
        versionNumber: versionNum,
        periodDate: s.date,
        computedValue: s.value.toFixed(6),
        componentsSnapshotJson: s.componentsSnapshot,
        dataVintage: "latest",
      }))
    );
  }

  return { customIndicatorId: customIndId, version: versionNum, computed };
}

export async function listCustomIndicators(organizationId: string) {
  const defs = await db
    .select()
    .from(customIndicators)
    .where(eq(customIndicators.organizationId, organizationId))
    .orderBy(desc(customIndicators.updatedAt));
  const comps = await db.select().from(customIndicatorComponents);
  const results = await db
    .select()
    .from(customIndicatorResults)
    .orderBy(desc(customIndicatorResults.periodDate));

  return defs.map((d) => ({
    ...d,
    components: comps.filter((c) => c.customIndicatorId === d.id),
    series: results
      .filter((r) => r.customIndicatorId === d.id && r.versionNumber === d.version)
      .reverse()
      .map((r) => ({ date: r.periodDate, value: Number(r.computedValue) })),
  }));
}

export async function getPhase4AnalyticsOverview(params: {
  organizationId: string;
  uid: string;
  companyId?: string | null;
}) {
  await ensurePhase4SeedData(params.organizationId, params.uid);
  const { indicators, seriesByCode, qualityByIndicatorId } = await loadAllSeriesByCode();

  const cycle = analyzeEconomicCycle({ countryCode: "IDN", seriesByCode });
  const cpiRegime = detectRegimeAndBreaks({
    domain: "inflation",
    indicatorCode: "IDN_CPI_YOY",
    method: "markov_switching",
    series: seriesByCode.IDN_CPI_YOY ?? [],
  });
  const fxCorr = runCorrelationAnalysis({
    primaryCode: "FX_USD_IDR",
    secondaryCode: "IDN_PPI_YOY",
    primarySeries: seriesByCode.FX_USD_IDR ?? [],
    secondarySeries: seriesByCode.IDN_PPI_YOY ?? [],
  });

  const cpiStats = computeDescriptiveAndTests({
    indicatorCode: "IDN_CPI_YOY",
    series: seriesByCode.IDN_CPI_YOY ?? [],
  });

  const allComps = await db.select().from(companies).where(eq(companies.organizationId, params.organizationId));
  const comp = (params.companyId ? allComps.find((c) => c.id === params.companyId) : allComps[0]) ?? allComps[0];
  let financial16 = null;

  if (comp) {
    const [gl] = await db
      .select()
      .from(glSnapshots)
      .where(and(eq(glSnapshots.companyId, comp.id), eq(glSnapshots.recordLayer, "actual")))
      .limit(1);
    const [exp] = await db
      .select()
      .from(companyEconomicExposures)
      .where(eq(companyEconomicExposures.companyId, comp.id))
      .limit(1);

    if (gl && exp) {
      financial16 = buildPhase4FinancialOutput16Lines({
        period: gl.period,
        revenueIdr: Number(gl.revenueIdr),
        cogsIdr: Number(gl.cogsIdr),
        opexIdr: Number(gl.opexIdr),
        payrollIdr: Number(gl.payrollIdr),
        logisticsIdr: Number(gl.logisticsIdr),
        interestExpenseIdr: Number(gl.interestExpenseIdr),
        workingCapitalIdr: Number(gl.workingCapitalIdr),
        capexIdr: Number(gl.capexIdr),
        totalDebtIdr: Number(comp.totalDebtIdr),
        exposure: {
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
        },
        baseShocks: {
          gdpGrowthDeltaPp: -0.3,
          inflationDeltaPp: 0.4,
          fxDepreciationPct: 3.0,
          interestRateDeltaBps: 25,
          commodityEnergyDeltaPct: 5.0,
          wageGrowthDeltaPp: 0.5,
        },
      });
    }
  }

  const events = await db
    .select()
    .from(economicEvents)
    .where(eq(economicEvents.organizationId, params.organizationId))
    .orderBy(desc(economicEvents.eventDate))
    .limit(5);

  const projects = await db
    .select()
    .from(researchProjects)
    .where(eq(researchProjects.organizationId, params.organizationId))
    .orderBy(desc(researchProjects.updatedAt))
    .limit(5);

  const recentJobs = await db
    .select()
    .from(analyticsJobs)
    .where(eq(analyticsJobs.organizationId, params.organizationId))
    .orderBy(desc(analyticsJobs.startedAt))
    .limit(8);

  const avgDq =
    Array.from(qualityByIndicatorId.values()).reduce((s, q) => s + Number(q.overallQualityScore), 0) /
    Math.max(1, qualityByIndicatorId.size);

  const fiveLevelNarrative = generatePhase4FiveLevelNarrative({
    moduleCode: "P4.OVERALL",
    indicatorCode: "IDN_CPI_YOY",
    indicatorName: "Inflasi IHK Indonesia (YoY)",
    unit: "% YoY",
    period: seriesByCode.IDN_CPI_YOY?.slice(-1)[0]?.date ?? "2026-11-01",
    source: "BPS_IDN (PostgreSQL)",
    latestValue: seriesByCode.IDN_CPI_YOY?.slice(-1)[0]?.value ?? 2.76,
    previousValue: seriesByCode.IDN_CPI_YOY?.slice(-2)[0]?.value ?? 2.81,
    historicalMean: cpiStats.descriptive.mean,
    driverHint: "komponen pangan bergejolak, harga produsen (PPI), dan kurs USD/IDR",
    causalMethodNote: "Korelasi bergulir & analisis regresi diferensial pertama dengan kontrol suku bunga",
    estimatedEffectText: `r(USD/IDR, PPI) = ${fxCorr.metrics.pearson} (${fxCorr.metrics.direction})`,
    confidenceIntervalText: `[${fxCorr.metrics.confidenceInterval95[0]}, ${fxCorr.metrics.confidenceInterval95[1]}]`,
    companyName: comp?.name ?? "PT Nusantara Manufaktur Industri",
    companyExposureSummary: "Transmisi utama melalui bahan baku impor, energi produksi, dan biaya utang mengambang",
    recommendedRoleOwner: "CFO & Procurement Director",
    recommendedAction: "Optimalkan rasio lindung nilai FX impor dan kunci kontrak pemasok strategis kuartal berjalan",
    monitoringKpi: "Gross Margin %, Net FX Exposure Ratio, & PPI-CPI Spread",
    triggerCondition: "Jika USD/IDR menembus Rp 16.200 atau spread PPI-CPI melebar > +100 bps",
  });

  return {
    indicatorCount: indicators.length,
    averageDataQualityPct: Number(avgDq.toFixed(1)),
    cycleSummary: cycle,
    regimeSummary: cpiRegime,
    correlationHighlight: fxCorr,
    statisticalHighlight: cpiStats,
    recentEvents: events,
    recentProjects: projects,
    recentJobs,
    financial16,
    fiveLevelNarrative,
  };
}
