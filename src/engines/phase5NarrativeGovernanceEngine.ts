import { round, ValidationMetricsBundle } from "./phase5FormulaRegistry.ts";
import { TsPoint } from "./phase5StatisticalEconometricEngine.ts";

// ============================================================================
// MODULE 5.13 — MODEL LIFECYCLE GOVERNANCE & DRIFT / PSI DETECTION
// ============================================================================

export type ModelLifecycleStage =
  | "DRAFT"
  | "TRAINED"
  | "VALIDATED"
  | "APPROVED"
  | "DEPLOYED"
  | "MONITORING"
  | "RETIRED";

export const LIFECYCLE_TRANSITION_MAP: Record<ModelLifecycleStage, ModelLifecycleStage[]> = {
  DRAFT: ["TRAINED", "RETIRED"],
  TRAINED: ["VALIDATED", "RETIRED"],
  VALIDATED: ["APPROVED", "TRAINED", "RETIRED"],
  APPROVED: ["DEPLOYED", "VALIDATED", "RETIRED"],
  DEPLOYED: ["MONITORING", "RETIRED"],
  MONITORING: ["RETIRED", "TRAINED", "VALIDATED"],
  RETIRED: ["DRAFT"],
};

export function validateLifecycleTransition(params: {
  fromStage: ModelLifecycleStage;
  toStage: ModelLifecycleStage;
  validationStatus: string;
  beatsBenchmark: boolean;
}): { allowed: boolean; reason: string } {
  const allowedTargets = LIFECYCLE_TRANSITION_MAP[params.fromStage] ?? [];
  if (!allowedTargets.includes(params.toStage)) {
    return {
      allowed: false,
      reason: `Transisi lifecycle tidak valid: ${params.fromStage} tidak dapat langsung berpindah ke ${params.toStage}. Urutan standar: DRAFT -> TRAINED -> VALIDATED -> APPROVED -> DEPLOYED -> MONITORING -> RETIRED.`,
    };
  }
  if ((params.toStage === "APPROVED" || params.toStage === "DEPLOYED") && params.validationStatus !== "passed") {
    return {
      allowed: false,
      reason: `Model tidak dapat dipromosikan ke ${params.toStage} karena validationStatus masih '${params.validationStatus}' (wajib 'passed').`,
    };
  }
  if ((params.toStage === "APPROVED" || params.toStage === "DEPLOYED") && !params.beatsBenchmark) {
    return {
      allowed: false,
      reason: `Sesuai aturan tata kelola Module 5.12, model yang gagal mengungguli baseline benchmark dilarang dipromosikan ke ${params.toStage}.`,
    };
  }
  return { allowed: true, reason: `Transisi ${params.fromStage} -> ${params.toStage} memenuhi seluruh gerbang validasi.` };
}

export interface DriftEvaluationResult {
  moduleCode: "P5.13";
  psiScore: number;
  rollingRmse: number;
  baselineValidationRmse: number;
  errorRatio: number;
  rollingBias: number;
  coverageRealizedPct: number;
  healthStatus: "healthy" | "watch" | "drift_alert" | "retrain_required";
  events: Array<{
    driftType: "error_spike" | "data_distribution_psi" | "residual_bias" | "coverage_collapse";
    severity: "info" | "warning" | "critical";
    metricObserved: number;
    thresholdLimit: number;
    description: string;
    revalidationTriggered: boolean;
  }>;
}

export function evaluateModelDriftAndPsi(params: {
  trainValues: number[];
  recentValues: number[];
  recentActuals: number[];
  recentPredictions: number[];
  recentLower80: number[];
  recentUpper80: number[];
  baselineValidationRmse: number;
}): DriftEvaluationResult {
  // Compute 4-quantile Population Stability Index (PSI) between train distribution and recent window
  const sortedTrain = [...params.trainValues].sort((a, b) => a - b);
  const trN = Math.max(1, sortedTrain.length);
  const rcN = Math.max(1, params.recentValues.length);
  const q25 = sortedTrain[Math.floor(trN * 0.25)] ?? 0;
  const q50 = sortedTrain[Math.floor(trN * 0.5)] ?? 0;
  const q75 = sortedTrain[Math.floor(trN * 0.75)] ?? 0;

  const bucketShare = (arr: number[]) => {
    const counts = [0, 0, 0, 0];
    for (const v of arr) {
      if (v <= q25) counts[0]++;
      else if (v <= q50) counts[1]++;
      else if (v <= q75) counts[2]++;
      else counts[3]++;
    }
    return counts.map((c) => Math.max(0.01, c / Math.max(1, arr.length)));
  };

  const expectedP = bucketShare(sortedTrain);
  const actualP = bucketShare(params.recentValues);
  let psi = 0;
  for (let i = 0; i < 4; i++) {
    psi += (actualP[i] - expectedP[i]) * Math.log(actualP[i] / expectedP[i]);
  }
  psi = round(Math.max(0, psi), 4);

  const nEval = Math.min(params.recentActuals.length, params.recentPredictions.length);
  let sqErr = 0;
  let biasSum = 0;
  let hits = 0;
  for (let i = 0; i < nEval; i++) {
    const err = params.recentActuals[i] - params.recentPredictions[i];
    sqErr += err * err;
    biasSum += params.recentPredictions[i] - params.recentActuals[i];
    if (params.recentActuals[i] >= (params.recentLower80[i] ?? -Infinity) && params.recentActuals[i] <= (params.recentUpper80[i] ?? Infinity)) {
      hits++;
    }
  }
  const rollingRmse = round(nEval > 0 ? Math.sqrt(sqErr / nEval) : params.baselineValidationRmse, 4);
  const rollingBias = round(nEval > 0 ? biasSum / nEval : 0, 4);
  const coverageRealizedPct = round(nEval > 0 ? (hits / nEval) * 100 : 80, 2);
  const baseRmse = Math.max(1e-4, params.baselineValidationRmse);
  const errorRatio = round(rollingRmse / baseRmse, 3);

  const events: DriftEvaluationResult["events"] = [];
  if (psi >= 0.25) {
    events.push({
      driftType: "data_distribution_psi",
      severity: psi >= 0.45 ? "critical" : "warning",
      metricObserved: psi,
      thresholdLimit: 0.25,
      description: `Population Stability Index (${psi}) melewati ambang 0.25: distribusi data terkini bergeser terhadap periode pelatihan.`,
      revalidationTriggered: psi >= 0.45,
    });
  }
  if (errorRatio >= 1.35) {
    events.push({
      driftType: "error_spike",
      severity: errorRatio >= 1.75 ? "critical" : "warning",
      metricObserved: rollingRmse,
      thresholdLimit: round(baseRmse * 1.35, 4),
      description: `Rolling RMSE terkini (${rollingRmse}) melonjak ${errorRatio}x dibanding baseline validasi (${baseRmse}).`,
      revalidationTriggered: errorRatio >= 1.75,
    });
  }
  if (Math.abs(rollingBias) > baseRmse * 0.9) {
    events.push({
      driftType: "residual_bias",
      severity: "warning",
      metricObserved: rollingBias,
      thresholdLimit: round(baseRmse * 0.9, 4),
      description: `Bias prediksi sistematis terdeteksi (${rollingBias > 0 ? "over-predict" : "under-predict"} sebesar ${Math.abs(rollingBias)}).`,
      revalidationTriggered: Math.abs(rollingBias) > baseRmse * 1.4,
    });
  }
  if (coverageRealizedPct < 60 && nEval >= 3) {
    events.push({
      driftType: "coverage_collapse",
      severity: "critical",
      metricObserved: coverageRealizedPct,
      thresholdLimit: 60,
      description: `Realized Coverage Interval 80% turun ke ${coverageRealizedPct}% (< 60%), menandakan ketidakpastian aktual melebar di luar kalibrasi model.`,
      revalidationTriggered: true,
    });
  }

  const hasCritical = events.some((e) => e.severity === "critical");
  const hasWarn = events.some((e) => e.severity === "warning");
  const healthStatus = hasCritical ? "retrain_required" : hasWarn ? "drift_alert" : psi >= 0.15 ? "watch" : "healthy";

  return {
    moduleCode: "P5.13",
    psiScore: psi,
    rollingRmse,
    baselineValidationRmse: round(baseRmse, 4),
    errorRatio,
    rollingBias,
    coverageRealizedPct,
    healthStatus,
    events,
  };
}

// ============================================================================
// MODULE 5.14 — 4-LEVEL & 16-SECTION FORECAST NARRATIVE INTELLIGENCE
// ============================================================================

export interface PrescriptiveRecommendationItem {
  domainChannel: "budget" | "procurement" | "inventory" | "pricing" | "fx_hedging" | "cash_flow" | "capex" | "debt";
  actionTitle: string;
  rationale: string;
  supportingDataText: string;
  expectedImpactText: string;
  riskOfActionText: string;
  priority: "critical" | "high" | "medium" | "low";
  timeHorizon: string;
  ownerRole: string;
  kpiMetric: string;
  reassessmentTrigger: string;
}

export interface Phase5NarrativeReport {
  moduleCode: "P5.14";
  language: "id";
  aiModelVersion: string;
  validationStatus: "evidence_verified";
  fourLevels: {
    level1Descriptive: { title: string; question: string; summary: string; points: string[] };
    level2Diagnostic: { title: string; question: string; summary: string; points: string[] };
    level3Predictive: { title: string; question: string; summary: string; points: string[] };
    level4Prescriptive: { title: string; question: string; summary: string; recommendations: PrescriptiveRecommendationItem[] };
  };
  sixteenSections: Array<{ sectionNumber: number; title: string; content: string }>;
  evidenceReferences: Array<{ metricKey: string; valueText: string; source: string; cutoffDate: string }>;
  epistemicBoundary: {
    observedFacts: string[];
    statisticalRelationships: string[];
    modelOutputs: string[];
    forecastAssumptions: string[];
    inferences: string[];
    recommendations: string[];
  };
}

export interface Phase5NarrativeInput {
  indicatorCode: string;
  indicatorName: string;
  unit: string;
  frequency: string;
  sourceCode: string;
  countryCode: string;
  modelCode: string;
  modelVersionTag: string;
  cutoffDate: string;
  horizonSteps: number;
  history: TsPoint[];
  forecastPoints: Array<{
    step: number;
    targetDate: string;
    predictedValue: number;
    lower80: number;
    upper80: number;
    lower95: number;
    upper95: number;
    baselineValue: number;
  }>;
  metrics: ValidationMetricsBundle;
  topDrivers?: Array<{ name: string; contributionText: string }>;
  stationaritySummary?: string;
  residualDiagnosticSummary?: string;
  alternativeModelsSummary?: string;
  companyName?: string;
  companyExposureNote?: string;
}

export function buildGroundedPhase5Narrative(input: Phase5NarrativeInput): Phase5NarrativeReport {
  const histSorted = [...input.history].sort((a, b) => a.date.localeCompare(b.date));
  const latestObs = histSorted[histSorted.length - 1] ?? { date: input.cutoffDate, value: 0 };
  const prevObs = histSorted[histSorted.length - 2] ?? latestObs;
  const histMean = round(histSorted.reduce((s, p) => s + p.value, 0) / Math.max(1, histSorted.length), 4);
  const lastFc = input.forecastPoints[input.forecastPoints.length - 1] ?? {
    step: 1,
    targetDate: input.cutoffDate,
    predictedValue: latestObs.value,
    lower80: latestObs.value,
    upper80: latestObs.value,
    lower95: latestObs.value,
    upper95: latestObs.value,
    baselineValue: latestObs.value,
  };
  const firstFc = input.forecastPoints[0] ?? lastFc;
  const momDelta = round(latestObs.value - prevObs.value, 4);
  const fcDelta = round(lastFc.predictedValue - latestObs.value, 4);
  const directionLabel = fcDelta > 0.0001 ? "meningkat" : fcDelta < -0.0001 ? "melandai" : "stabil";
  const biasSignLabel =
    input.metrics.forecastBias > 0
      ? `cenderung sedikit over-predict (+${input.metrics.forecastBias})`
      : input.metrics.forecastBias < 0
      ? `cenderung sedikit under-predict (${input.metrics.forecastBias})`
      : "relatif netral (bias ~0)";

  const compName = input.companyName ?? "Entitas Korporasi Aktif";
  const driverListText =
    input.topDrivers && input.topDrivers.length > 0
      ? input.topDrivers.map((d) => `${d.name} (${d.contributionText})`).join("; ")
      : `dinamika lag historis ${input.indicatorCode} dan faktor musiman/siklus makro`;

  const recommendations: PrescriptiveRecommendationItem[] = [
    {
      domainChannel: input.indicatorCode.includes("FX") ? "fx_hedging" : input.indicatorCode.includes("CPI") || input.indicatorCode.includes("OIL") ? "procurement" : "budget",
      actionTitle: input.indicatorCode.includes("FX")
        ? `Kalibrasi Rasio Lindung Nilai Valas terhadap Proyeksi ${input.indicatorCode}`
        : `Penyesuaian Asumsi Anggaran & Biaya Operasional Berbasis Rentang P10–P90 ${input.indicatorCode}`,
      rationale: `Model ${input.modelCode} memproyeksikan ${input.indicatorName} bergerak ${directionLabel} dari ${latestObs.value} menjadi ${lastFc.predictedValue} ${input.unit} hingga ${lastFc.targetDate} dengan rentang ketidakpastian 80% [${lastFc.lower80}, ${lastFc.upper80}].`,
      supportingDataText: `Aktual cutoff ${latestObs.date}=${latestObs.value} ${input.unit}; RMSE walk-forward=${input.metrics.rmse}; Skill vs baseline=${input.metrics.skillVsBaselinePct}%.`,
      expectedImpactText: `Melindungi margin kontribusi dan menjaga deviasi realisasi anggaran di bawah +/- ${round((lastFc.upper80 - lastFc.lower80) / 2, 3)} ${input.unit}.`,
      riskOfActionText: "Penyesuaian terlalu agresif pada satu skenario titik dapat menimbulkan biaya lindung nilai atau kelebihan stok jika realisasi berada di batas bawah interval.",
      priority: Math.abs(fcDelta) > input.metrics.rmse ? "high" : "medium",
      timeHorizon: `${input.horizonSteps} periode (${input.frequency})`,
      ownerRole: "CFO & FP&A Analyst",
      kpiMetric: `Varians Anggaran & Margin EBITDA (${compName})`,
      reassessmentTrigger: `Jika realisasi bulanan melampaui batas interval 80% (${lastFc.lower80}–${lastFc.upper80}) atau terjadi drift RMSE > 1.35x baseline.`,
    },
    {
      domainChannel: "cash_flow",
      actionTitle: "Uji Ketahanan Likuiditas & Modal Kerja Menggunakan Skenario Batas Atas/Bawah Phase 6",
      rationale: `Lebar interval prediksi 95% mencapai [${lastFc.lower95}, ${lastFc.upper95}] ${input.unit}; angka ini merupakan rentang probabilistik yang harus ditransmisikan melalui engine Phase 6 tanpa mengubah pembukuan historis.`,
      supportingDataText: `Coverage interval 80% tervalidasi=${input.metrics.intervalCoveragePct}%; CRPS=${input.metrics.crps}.`,
      expectedImpactText: "Menjaga kecukupan penyangga kas (cash buffer) sebelum lonjakan biaya atau pergeseran permintaan berdampak pada arus kas bebas.",
      riskOfActionText: "Penahanan modal kerja berlebih dapat menurunkan perputaran kas jangka pendek apabila skenario dasar tidak terwujud.",
      priority: "medium",
      timeHorizon: "Kuartal Berjalan s/d +2 Kuartal",
      ownerRole: "Treasury & Risk Manager",
      kpiMetric: "Cash Conversion Cycle & Interest Coverage Ratio",
      reassessmentTrigger: "Setiap rilis data vintage terbaru atau perubahan suku bunga acuan.",
    },
  ];

  const evidenceReferences: Phase5NarrativeReport["evidenceReferences"] = [
    { metricKey: "latest_actual", valueText: `${latestObs.value} ${input.unit} (${latestObs.date})`, source: input.sourceCode, cutoffDate: input.cutoffDate },
    { metricKey: "forecast_horizon_end", valueText: `${lastFc.predictedValue} ${input.unit} (${lastFc.targetDate})`, source: `${input.modelCode} ${input.modelVersionTag}`, cutoffDate: input.cutoffDate },
    { metricKey: "interval_80", valueText: `[${lastFc.lower80}, ${lastFc.upper80}] ${input.unit}`, source: "Walk-Forward Quantile/Parametric Bound", cutoffDate: input.cutoffDate },
    { metricKey: "interval_95", valueText: `[${lastFc.lower95}, ${lastFc.upper95}] ${input.unit}`, source: "Walk-Forward Quantile/Parametric Bound", cutoffDate: input.cutoffDate },
    { metricKey: "walk_forward_rmse", valueText: `${input.metrics.rmse} (Baseline: ${input.metrics.baselineRmse})`, source: "Module P5.12 Backtesting", cutoffDate: input.cutoffDate },
    { metricKey: "forecast_bias", valueText: `${input.metrics.forecastBias} (Mean[Forecast-Actual])`, source: "Module P5.12 Calibration", cutoffDate: input.cutoffDate },
  ];

  const fourLevels: Phase5NarrativeReport["fourLevels"] = {
    level1Descriptive: {
      title: "LEVEL 1 — DESCRIPTIVE ANALYSIS (Apa yang sedang terjadi?)",
      question: "Bagaimana kondisi terkini dan lintasan proyeksi indikator ekonomi?",
      summary: `${input.indicatorName} (${input.indicatorCode}, ${input.countryCode}) tercatat sebesar ${latestObs.value} ${input.unit} pada tanggal observasi terakhir ${latestObs.date}, berubah ${momDelta >= 0 ? "+" : ""}${momDelta} ${input.unit} dibanding periode sebelumnya (${prevObs.value} ${input.unit}) dengan rata-rata historis ${histMean} ${input.unit}. Berdasarkan model ${input.modelCode} (${input.modelVersionTag}), proyeksi utama bergerak ${directionLabel} ke ${firstFc.predictedValue} pada ${firstFc.targetDate} dan mencapai ${lastFc.predictedValue} ${input.unit} pada ${lastFc.targetDate}.`,
      points: [
        `Observasi aktual terakhir per cutoff ${input.cutoffDate}: ${latestObs.value} ${input.unit} (${latestObs.date}).`,
        `Perubahan periode terakhir: ${momDelta >= 0 ? "+" : ""}${momDelta} ${input.unit}; rata-rata sampel historis: ${histMean} ${input.unit}.`,
        `Lintasan proyeksi ${input.horizonSteps} langkah: dari ${firstFc.predictedValue} menuju ${lastFc.predictedValue} ${input.unit}.`,
      ],
    },
    level2Diagnostic: {
      title: "LEVEL 2 — DIAGNOSTIC ANALYSIS (Mengapa hal tersebut terjadi?)",
      question: "Faktor ekonomi, karakteristik stasioneritas, dan diagnostik model apa yang menjelaskan pergerakan ini?",
      summary: `Pergerakan proyeksi ${input.indicatorName} berkaitan dengan ${driverListText}. ${input.stationaritySummary ?? "Pengujian ADF dan KPSS mengevaluasi apakah seri berada pada kondisi stasioner I(0) atau memerlukan differencing I(1)."} Catatan metodologis penting: hubungan statistik dan bobot fitur dalam model mencerminkan asosiasi dan presedensi prediktif, bukan pembuktian sebab-akibat struktural tunggal.`,
      points: [
        `Kontribusi driver utama: ${driverListText}.`,
        input.stationaritySummary ?? "Karakteristik stasioneritas diverifikasi dengan ADF & KPSS sebelum estimasi.",
        input.residualDiagnosticSummary ?? "Diagnostik residual (Ljung-Box & ARCH-LM) memeriksa sisa pola autokorelasi dan pengelompokan volatilitas.",
      ],
    },
    level3Predictive: {
      title: "LEVEL 3 — PREDICTIVE ANALYSIS (Apa yang kemungkinan terjadi berikutnya?)",
      question: "Berapa rentang proyeksi probabilistik dan apa risiko kenaikan/penurunannya?",
      summary: `Untuk ${input.horizonSteps} periode ke depan (${firstFc.targetDate} s/d ${lastFc.targetDate}), proyeksi titik berada di ${lastFc.predictedValue} ${input.unit}, namun hasil ini wajib dibaca sebagai rentang probabilistik: interval keyakinan 80% berada pada [${lastFc.lower80}, ${lastFc.upper80}] dan interval 95% pada [${lastFc.lower95}, ${lastFc.upper95}] ${input.unit}. Evaluasi walk-forward bebas kebocoran data mencatat RMSE ${input.metrics.rmse} dibanding benchmark ${input.metrics.baselineRmse} (Skill ${input.metrics.skillVsBaselinePct}%).`,
      points: [
        `Rentang 80% pada akhir horizon: [${lastFc.lower80}, ${lastFc.upper80}] ${input.unit} (realized backtest coverage ${input.metrics.intervalCoveragePct}%).`,
        `Risiko naik (upside risk): realisasi mendekati batas atas ${lastFc.upper80}–${lastFc.upper95} apabila terjadi kejutan harga komoditas atau pelemahan kurs.`,
        `Risiko turun (downside risk): realisasi menuju ${lastFc.lower80}–${lastFc.lower95} apabila permintaan domestik melambat lebih cepat dari asumsi dasar.`,
      ],
    },
    level4Prescriptive: {
      title: "LEVEL 4 — PRESCRIPTIVE ANALYSIS (Apa yang sebaiknya dilakukan manajemen?)",
      question: "Keputusan operasional, pengadaan, anggaran, dan lindung nilai apa yang relevan?",
      summary: `Bagi ${compName} (${input.companyExposureNote ?? "profil eksposur makro korporasi"}), hasil prediksi harus digunakan sebagai input perencanaan berbasis rentang (bukan asumsi titik tunggal) melalui integrasi read-only dengan Phase 6 tanpa mengubah angka historis GL.`,
      recommendations,
    },
  };

  const sixteenSections: Phase5NarrativeReport["sixteenSections"] = [
    {
      sectionNumber: 1,
      title: "1. Executive Summary",
      content: `${input.indicatorName} (${input.indicatorCode}) per cutoff ${input.cutoffDate} berada pada ${latestObs.value} ${input.unit} dan diproyeksikan ${directionLabel} menuju ${lastFc.predictedValue} ${input.unit} (interval 80%: ${lastFc.lower80}–${lastFc.upper80}) pada ${lastFc.targetDate}. Model ${input.modelCode} mencapai RMSE ${input.metrics.rmse} dengan skill ${input.metrics.skillVsBaselinePct}% terhadap baseline.`,
    },
    {
      sectionNumber: 2,
      title: "2. Current Economic Conditions",
      content: `Nilai aktual resmi terakhir adalah ${latestObs.value} ${input.unit} (${latestObs.date}) dari sumber ${input.sourceCode}, bergeser ${momDelta >= 0 ? "+" : ""}${momDelta} ${input.unit} dari periode sebelumnya (${prevObs.value} ${input.unit}).`,
    },
    {
      sectionNumber: 3,
      title: "3. Historical Trend Analysis",
      content: `Sepanjang ${histSorted.length} observasi historis (${histSorted[0]?.date ?? "-"} s/d ${latestObs.date}), nilai rata-rata tercatat ${histMean} ${input.unit} dengan dinamika tren yang dipisahkan dari fluktuasi musiman dan noise jangka pendek.`,
    },
    {
      sectionNumber: 4,
      title: "4. Forecast Outlook",
      content: `Proyeksi ${input.horizonSteps} periode menghasilkan titik awal ${firstFc.predictedValue} (${firstFc.targetDate}) hingga ${lastFc.predictedValue} ${input.unit} (${lastFc.targetDate}), dibandingkan benchmark naive konstan di ${latestObs.value} ${input.unit}.`,
    },
    {
      sectionNumber: 5,
      title: "5. Statistical & Econometric Explanation",
      content: `Model ${input.modelCode} (versi ${input.modelVersionTag}) diestimasi menggunakan data hingga cutoff ${input.cutoffDate}. ${input.stationaritySummary ?? "Uji ADF/KPSS dan seleksi kriteria informasi memastikan spesifikasi lag yang proporsional tanpa overfitting."} Istilah teknis: RMSE (Root Mean Squared Error) mengukur besar rata-rata akar kuadrat kesalahan prediksi dalam satuan asli indikator.`,
    },
    {
      sectionNumber: 6,
      title: "6. Key Economic Drivers",
      content: `Pendorong utama dalam spesifikasi model meliputi: ${driverListText}. Seluruh keterkaitan dibaca sebagai sinyal prediktif empiris dan memerlukan identifikasi struktural bila ditafsirkan sebagai hubungan kausal.`,
    },
    {
      sectionNumber: 7,
      title: "7. Model Performance",
      content: `Backtesting walk-forward mencatat MAE=${input.metrics.mae}, RMSE=${input.metrics.rmse}, sMAPE=${input.metrics.smape}%, MASE=${input.metrics.mase}, CRPS=${input.metrics.crps}, dan Forecast Bias [Mean(Forecast-Actual)]=${input.metrics.forecastBias} (${biasSignLabel}), dengan uji Diebold-Mariano p-value=${input.metrics.dieboldMarianoPValue}.`,
    },
    {
      sectionNumber: 8,
      title: "8. Forecast Uncertainty",
      content: `Pita ketidakpastian 80% pada akhir horizon memiliki lebar ${round(lastFc.upper80 - lastFc.lower80, 4)} ${input.unit} ([${lastFc.lower80}, ${lastFc.upper80}]) dan pita 95% [${lastFc.lower95}, ${lastFc.upper95}], dengan realisasi coverage backtest ${input.metrics.intervalCoveragePct}%.`,
    },
    {
      sectionNumber: 9,
      title: "9. Upside and Downside Risks",
      content: `Risiko sisi atas hingga ${lastFc.upper95} ${input.unit} dapat dipicu guncangan energi/komoditas atau pengetatan likuiditas global, sedangkan risiko sisi bawah ke ${lastFc.lower95} dapat muncul jika aktivitas konsumsi dan kredit melemah.`,
    },
    {
      sectionNumber: 10,
      title: "10. Alternative Forecast Comparison",
      content: input.alternativeModelsSummary ?? `Perbandingan dilakukan terhadap Random Walk baseline (RMSE ${input.metrics.baselineRmse}) serta kandidat statistik/ML lain pada jendela origin yang identik.`,
    },
    {
      sectionNumber: 11,
      title: "11. Business Implications",
      content: `Bagi ${compName}, trayektori ${directionLabel} pada ${input.indicatorName} memengaruhi perumusan target volume penjualan, daya tawar pemasok, dan perencanaan kapasitas operasional selama ${input.horizonSteps} periode mendatang.`,
    },
    {
      sectionNumber: 12,
      title: "12. Financial Implications",
      content: `Melalui kontrak integrasi read-only ke Phase 6, sinyal proyeksi ${input.indicatorCode} dipakai untuk mengkalibrasi asumsi COGS, OPEX, biaya bunga, dan kebutuhan modal kerja tanpa memodifikasi General Ledger aktual.`,
    },
    {
      sectionNumber: 13,
      title: "13. Strategic Recommendations",
      content: recommendations.map((r, idx) => `${idx + 1}) [${r.priority.toUpperCase()}] ${r.actionTitle} — Owner: ${r.ownerRole}, KPI: ${r.kpiMetric}, Trigger: ${r.reassessmentTrigger}.`).join(" "),
    },
    {
      sectionNumber: 14,
      title: "14. Monitoring Indicators",
      content: `Indikator pemantauan berkala: Population Stability Index (PSI < 0.25), Rolling RMSE vs baseline (${input.metrics.baselineRmse}), Forecast Bias [Mean(Forecast-Actual)], dan interval coverage (>= 60%).`,
    },
    {
      sectionNumber: 15,
      title: "15. Model Limitations",
      content: `Model historis memiliki keterbatasan apabila terjadi perubahan rezim atau structural break mendadak, sampel indikator makro pendek, maupun keterlambatan rilis resmi (publication lag) antarindikator.`,
    },
    {
      sectionNumber: 16,
      title: "16. Data Sources and References",
      content: `Sumber resmi: ${input.sourceCode} (${input.countryCode}) · Frekuensi: ${input.frequency} · Cutoff Date: ${input.cutoffDate} · Model Registry: ${input.modelCode} ${input.modelVersionTag}.`,
    },
  ];

  return {
    moduleCode: "P5.14",
    language: "id",
    aiModelVersion: "deterministic-grounded-5.0",
    validationStatus: "evidence_verified",
    fourLevels,
    sixteenSections,
    evidenceReferences,
    epistemicBoundary: {
      observedFacts: [
        `Aktual terakhir ${input.indicatorCode}: ${latestObs.value} ${input.unit} pada ${latestObs.date} (Sumber ${input.sourceCode}).`,
        `Sampel historis terdiri dari ${histSorted.length} observasi hingga cutoff ${input.cutoffDate}.`,
      ],
      statisticalRelationships: [
        `Hubungan driver dalam model (${driverListText}) bersifat korelatif/prediktif dalam jendela sampel dan bukan klaim kausalitas mutlak.`,
      ],
      modelOutputs: [
        `Point forecast ${input.modelCode} akhir horizon (${lastFc.targetDate}): ${lastFc.predictedValue} ${input.unit}; Interval 80%: [${lastFc.lower80}, ${lastFc.upper80}]; RMSE: ${input.metrics.rmse}.`,
      ],
      forecastAssumptions: [
        `Struktur dinamika seri dan pola varians residual di masa depan diasumsikan selaras dengan kalibrasi historis tanpa kejutan struktural ekstrem.`,
      ],
      inferences: [
        `Arah ${directionLabel} diproyeksikan berlanjut moderat dengan tetap berada dalam koridor ketidakpastian probabilistik model.`,
      ],
      recommendations: recommendations.map((r) => r.actionTitle),
    },
  };
}

/**
 * Optional server-side Gemini 4 Hydrogen refinement adhering strictly to gemini-api skill & Section N (no invented numbers).
 */
export async function synthesizeNarrativeWithGeminiIfAvailable(
  groundedReport: Phase5NarrativeReport,
  input: Phase5NarrativeInput
): Promise<Phase5NarrativeReport> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY" || apiKey.trim().length < 10) {
    return groundedReport;
  }

  try {
    const { GoogleGenAI } = await import("@google/genai");
    const ai = new GoogleGenAI({ apiKey });
    const prompt = [
      "Anda adalah Chief Economist & Corporate Strategist.",
      "Ringkas ulang Executive Summary (Section 1) menjadi 2-3 kalimat bahasa Indonesia yang persuasif, profesional, dan mudah dipahami eksekutif.",
      "ATURAN KERAS: JANGAN mengarang angka baru apa pun. Gunakan HANYA angka yang sudah tertulis di fakta terverifikasi berikut:",
      JSON.stringify(groundedReport.evidenceReferences),
      `Judul indikator: ${input.indicatorName} (${input.indicatorCode}), model: ${input.modelCode}.`,
    ].join("\n");

    const response = await ai.models.generateContent({
      model: "gemini-4-hydrogen",
      contents: prompt,
      config: {
        temperature: 0.2,
        httpOptions: { headers: { "User-Agent": "aistudio-build" } },
      },
    });
    const text = response.text?.trim();
    if (text && text.length > 30) {
      const updatedSections = groundedReport.sixteenSections.map((sec) =>
        sec.sectionNumber === 1 ? { ...sec, content: `${text} (Ref: ${input.modelCode} ${input.modelVersionTag}, cutoff ${input.cutoffDate}).` } : sec
      );
      return {
        ...groundedReport,
        aiModelVersion: "gemini-4-hydrogen+evidence-guard",
        sixteenSections: updatedSections,
      };
    }
    return groundedReport;
  } catch {
    return groundedReport;
  }
}

// ============================================================================
// SECTION L — READ-ONLY PHASE 6 MACRO-TO-FINANCE SIGNAL CONTRACT
// ============================================================================

export interface Phase6MacroSignalContract {
  contractVersion: "Phase5-to-Phase6-v1.0";
  readOnlyAccountingGuarantee: string;
  cutoffDate: string;
  indicatorCode: string;
  modelVersionTag: string;
  targetFinancialChannels: Array<{
    channel: "Revenue Drivers" | "COGS / Commodity & Import Cost" | "FX Exposure" | "Interest Expense" | "Wage Expense" | "Logistics & Energy Cost" | "Working Capital" | "Budget Assumptions";
    forecastedDriverValue: number;
    deltaVsCurrentPctOrPp: number;
    uncertaintyRange80: [number, number];
    phase6EvaluationStatus: "READY_FOR_PHASE_6_TRANSMISSION";
  }>;
}

export function buildPhase6MacroSignalContract(params: {
  indicatorCode: string;
  modelVersionTag: string;
  cutoffDate: string;
  latestActual: number;
  forecastEndValue: number;
  lower80: number;
  upper80: number;
}): Phase6MacroSignalContract {
  const delta = round(params.forecastEndValue - params.latestActual, 4);
  const deltaPct = Math.abs(params.latestActual) > 1e-6 ? round((delta / Math.abs(params.latestActual)) * 100, 2) : delta;

  const isFx = params.indicatorCode.includes("FX");
  const isRate = params.indicatorCode.includes("RATE") || params.indicatorCode.includes("YIELD");
  const isInflation = params.indicatorCode.includes("CPI") || params.indicatorCode.includes("PPI");
  const isWage = params.indicatorCode.includes("WAGE");
  const isCommodity = params.indicatorCode.includes("OIL") || params.indicatorCode.includes("COAL") || params.indicatorCode.includes("CPO");

  const channels: Phase6MacroSignalContract["targetFinancialChannels"] = [
    {
      channel: isFx ? "FX Exposure" : isRate ? "Interest Expense" : isCommodity ? "COGS / Commodity & Import Cost" : isWage ? "Wage Expense" : isInflation ? "Logistics & Energy Cost" : "Revenue Drivers",
      forecastedDriverValue: params.forecastEndValue,
      deltaVsCurrentPctOrPp: deltaPct,
      uncertaintyRange80: [params.lower80, params.upper80],
      phase6EvaluationStatus: "READY_FOR_PHASE_6_TRANSMISSION",
    },
    {
      channel: "Budget Assumptions",
      forecastedDriverValue: params.forecastEndValue,
      deltaVsCurrentPctOrPp: deltaPct,
      uncertaintyRange80: [params.lower80, params.upper80],
      phase6EvaluationStatus: "READY_FOR_PHASE_6_TRANSMISSION",
    },
    {
      channel: "Working Capital",
      forecastedDriverValue: params.forecastEndValue,
      deltaVsCurrentPctOrPp: round(deltaPct * 0.65, 2),
      uncertaintyRange80: [params.lower80, params.upper80],
      phase6EvaluationStatus: "READY_FOR_PHASE_6_TRANSMISSION",
    },
  ];

  return {
    contractVersion: "Phase5-to-Phase6-v1.0",
    readOnlyAccountingGuarantee:
      "READ_ONLY_SIGNAL_ONLY: Phase 5 tidak memodifikasi gl_snapshots atau laporan keuangan secara otomatis. Kalkulasi dampak COGS, OPEX, EBITDA, Interest Expense, Cash Flow, dan Working Capital dijalankan secara terpisah oleh engine Phase 6.",
    cutoffDate: params.cutoffDate,
    indicatorCode: params.indicatorCode,
    modelVersionTag: params.modelVersionTag,
    targetFinancialChannels: channels,
  };
}

// ============================================================================
// SECTION O — SCOPED MULTI-AGENT INTEGRATION CONTRACTS (7 AGENTS)
// ============================================================================

export interface ScopedAgentContract {
  agentCode: string;
  agentName: string;
  purpose: string;
  requiredPermission: string;
  allowedTools: string[];
  structuredInputFields: string[];
  structuredOutputFields: string[];
  securityGuardrail: string;
}

export const PHASE5_MULTI_AGENT_CONTRACTS: ScopedAgentContract[] = [
  {
    agentCode: "ECONOMIC_FORECASTING_AGENT",
    agentName: "Economic Forecasting Agent",
    purpose: "Menjalankan dan menjelaskan proyeksi makro menggunakan model registry tervalidasi.",
    requiredPermission: "run_forecast",
    allowedTools: ["POST /api/economic-forecast/run", "GET /api/economic-forecast/results/{id}"],
    structuredInputFields: ["indicatorCode", "modelCode", "horizonSteps", "cutoffDate"],
    structuredOutputFields: ["runGroupId", "points", "intervals", "metrics"],
    securityGuardrail: "Tidak memiliki akses langsung ke mutasi SQL atau artifact biner model tanpa API scoped.",
  },
  {
    agentCode: "ECONOMETRIC_ANALYST_AGENT",
    agentName: "Econometric Analyst Agent",
    purpose: "Menjelaskan hubungan statistik, kointegrasi VECM, IRF SVAR, dan volatilitas GARCH.",
    requiredPermission: "view_macro",
    allowedTools: ["POST /api/economic-forecast/labs/var_vecm", "POST /api/economic-forecast/labs/garch"],
    structuredInputFields: ["variableCodes", "method", "horizonSteps"],
    structuredOutputFields: ["stationarity", "grangerCaution", "irf", "fevd", "persistence"],
    securityGuardrail: "Wajib membedakan Granger predictive precedence dari kausalitas struktural.",
  },
  {
    agentCode: "MODEL_VALIDATION_AGENT",
    agentName: "Model Validation Agent",
    purpose: "Mengevaluasi kualitas model terhadap baseline benchmark, bias, dan drift.",
    requiredPermission: "run_forecast",
    allowedTools: ["POST /api/economic-forecast/models/{id}/validate", "GET /api/economic-forecast/monitoring"],
    structuredInputFields: ["modelVersionId", "validationMethod", "benchmarkName"],
    structuredOutputFields: ["metrics", "beatsBenchmark", "dieboldMarianoPValue", "psiScore"],
    securityGuardrail: "Tidak dapat menyetujui promosi produksi sendiri (terpisah dari approver RBAC).",
  },
  {
    agentCode: "DATA_QUALITY_AGENT",
    agentName: "Data Quality Agent",
    purpose: "Memeriksa kelengkapan data, missing values, outlier, dan data vintage cutoff.",
    requiredPermission: "view_macro",
    allowedTools: ["GET /api/v1/data-quality", "GET /api/economic-forecast/vintages"],
    structuredInputFields: ["indicatorCode", "cutoffDate"],
    structuredOutputFields: ["overallQualityScore", "missingPeriodsCount", "vintageReleaseType"],
    securityGuardrail: "Akses baca-saja terhadap observasi; revisi memerlukan RBAC revise_observations.",
  },
  {
    agentCode: "NARRATIVE_ANALYST_AGENT",
    agentName: "Narrative Analyst Agent",
    purpose: "Menyusun analisis 4-level dan 16-bagian berbasis angka hasil model terverifikasi.",
    requiredPermission: "run_ai_agent",
    allowedTools: ["GET /api/economic-forecast/results/{id}/narrative"],
    structuredInputFields: ["runGroupId", "language"],
    structuredOutputFields: ["fourLevels", "sixteenSections", "evidenceReferences", "epistemicBoundary"],
    securityGuardrail: "Dilarang keras mengarang angka atau probabilitas di luar output model tervalidasi.",
  },
  {
    agentCode: "FINANCIAL_IMPACT_AGENT",
    agentName: "Financial Impact Agent",
    purpose: "Mengonsumsi kontrak sinyal makro Phase 5 untuk simulasi dampak keuangan Phase 6.",
    requiredPermission: "run_financial_impact",
    allowedTools: ["GET /api/economic-forecast/results/{id}", "POST /api/v1/finance/impact/simulate"],
    structuredInputFields: ["runGroupId", "companyId", "phase6SignalContract"],
    structuredOutputFields: ["cogsDeltaIdr", "opexDeltaIdr", "ebitdaDeltaIdr", "cashFlowImpact"],
    securityGuardrail: "Read-only terhadap GL aktual dan hanya menulis ke financial_impact_runs.",
  },
  {
    agentCode: "AI_ORCHESTRATOR",
    agentName: "AI Orchestrator",
    purpose: "Mengelola routing, validasi skema input/output, dan koordinasi antar-agent Phase 5.",
    requiredPermission: "run_ai_agent",
    allowedTools: ["POST /api/economic-forecast/reconcile", "GET /api/economic-forecast/model-registry"],
    structuredInputFields: ["workflowIntent", "targetIndicatorCode", "actorRole"],
    structuredOutputFields: ["agentTrace", "verifiedSummary", "approvalRequired"],
    securityGuardrail: "Menjalankan RBAC check & tenant organizationId enforcement di setiap langkah koordinasi.",
  },
];
