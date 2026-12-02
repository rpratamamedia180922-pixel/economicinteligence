/**
 * PHASE 5 MATHEMATICAL & ECONOMETRIC FORMULA REGISTRY + EVALUATION METRICS
 * Centralized deterministic calculation core for Section H, H.1-H.11 & Module 5.12.
 * Sign convention for Forecast Bias: Mean(Forecast - Actual)
 *   > 0 => model tends to OVER-PREDICT; < 0 => model tends to UNDER-PREDICT.
 * Forecast Error convention: Error_t = Actual_t - Forecast_t.
 */

export type HorizonCategory =
  | "very_short"
  | "short_term"
  | "medium_term"
  | "long_term"
  | "strategic";

export type BenchmarkType =
  | "Naive"
  | "SeasonalNaive"
  | "HistoricalMean"
  | "RandomWalk"
  | "Drift";

export type ValidationSplitMethod =
  | "holdout"
  | "expanding_window"
  | "rolling_window"
  | "walk_forward"
  | "rolling_origin"
  | "vintage_aware";

export interface Phase5FormulaSpec {
  formulaId: string;
  formulaName: string;
  definition: string;
  mathematicalExpression: string;
  inputVariables: string[];
  output: string;
  unit: string;
  frequency: string;
  applicableModel: string;
  validationRule: string;
  version: string;
}

export const PHASE5_FORMULA_INVENTORY: Phase5FormulaSpec[] = [
  {
    formulaId: "F5.01",
    formulaName: "Frequency-Aware Growth Rate (MoM / QoQ / YoY)",
    definition: "Persentase perubahan indikator dibanding periode lag sesuai frekuensi seri (1=MoM/QoQ, 4=YoY kuartal, 12=YoY bulan).",
    mathematicalExpression: "Growth_t = ((X_t / X_{t-lag}) - 1) * 100",
    inputVariables: ["X_t", "X_{t-lag}", "frequency"],
    output: "growthPct",
    unit: "%",
    frequency: "daily | weekly | monthly | quarterly | annual",
    applicableModel: "All Forecasting & Transformation Engines",
    validationRule: "X_{t-lag} != 0 dan lag disesuaikan terhadap frekuensi seri aktual",
    version: "5.0.0",
  },
  {
    formulaId: "F5.02",
    formulaName: "Compound Annual Growth Rate (CAGR)",
    definition: "Tingkat pertumbuhan majemuk tahunan antar dua titik waktu yang bernilai positif.",
    mathematicalExpression: "CAGR = ((EndingValue / BeginningValue)^(1 / nYears) - 1) * 100",
    inputVariables: ["EndingValue", "BeginningValue", "nYears"],
    output: "cagrPct",
    unit: "% p.a.",
    frequency: "monthly | quarterly | annual",
    applicableModel: "Long-Term Projection & Structural Benchmark",
    validationRule: "BeginningValue > 0, EndingValue > 0, nYears > 0",
    version: "5.0.0",
  },
  {
    formulaId: "F5.03",
    formulaName: "Forecast Error (Residual)",
    definition: "Selisih antara nilai aktual historis dan nilai proyeksi model pada periode evaluasi t.",
    mathematicalExpression: "Error_t = Actual_t - Forecast_t",
    inputVariables: ["Actual_t", "Forecast_t"],
    output: "error_t",
    unit: "Same as target indicator",
    frequency: "all",
    applicableModel: "All Forecast Validation & Drift Checks",
    validationRule: "Kedua nilai terdefinisi dan selaras pada tanggal target",
    version: "5.0.0",
  },
  {
    formulaId: "F5.04",
    formulaName: "Mean Absolute Error (MAE)",
    definition: "Rata-rata besar penyimpangan absolut antara aktual dan prediksi tanpa memperbesar penalti outlier kuadratik.",
    mathematicalExpression: "MAE = (1/N) * Sum |Actual_t - Forecast_t|",
    inputVariables: ["Actual[]", "Forecast[]"],
    output: "mae",
    unit: "Same as target indicator",
    frequency: "all",
    applicableModel: "All Point Forecasting Models",
    validationRule: "N >= 1, MAE >= 0",
    version: "5.0.0",
  },
  {
    formulaId: "F5.05",
    formulaName: "Root Mean Squared Error (RMSE)",
    definition: "Akar kuadrat rata-rata error kuadrat yang memberi penalti lebih besar pada deviasi prediksi ekstrem.",
    mathematicalExpression: "RMSE = sqrt((1/N) * Sum (Actual_t - Forecast_t)^2)",
    inputVariables: ["Actual[]", "Forecast[]"],
    output: "rmse",
    unit: "Same as target indicator",
    frequency: "all",
    applicableModel: "All Point Forecasting & Ensemble Weighting",
    validationRule: "N >= 1, RMSE >= MAE >= 0",
    version: "5.0.0",
  },
  {
    formulaId: "F5.06",
    formulaName: "MAPE & Symmetric MAPE (sMAPE)",
    definition: "Kesalahan persentase relatif dengan pelindung otomatis (sMAPE & near-zero filter) ketika aktual mendekati nol.",
    mathematicalExpression: "MAPE = Mean(|e_t / Actual_t|)*100; sMAPE = Mean(2*|e_t| / (|Actual_t| + |Forecast_t|))*100",
    inputVariables: ["Actual[]", "Forecast[]"],
    output: "mape, smape",
    unit: "%",
    frequency: "all",
    applicableModel: "Cross-Indicator Error Normalization",
    validationRule: "Lewati titik |Actual_t| < 1e-6 untuk MAPE dan gunakan sMAPE sebagai fallback stabil",
    version: "5.0.0",
  },
  {
    formulaId: "F5.07",
    formulaName: "Forecast Bias & Mean Forecast Error",
    definition: "Ukuran kecenderungan sistematis model memprediksi terlalu tinggi (positif) atau terlalu rendah (negatif).",
    mathematicalExpression: "Bias = Mean(Forecast_t - Actual_t); MFE = Mean(Actual_t - Forecast_t)",
    inputVariables: ["Actual[]", "Forecast[]"],
    output: "forecastBias, meanForecastError",
    unit: "Same as target indicator",
    frequency: "all",
    applicableModel: "Model Calibration & Drift Monitoring",
    validationRule: "Bias = -MFE secara eksak",
    version: "5.0.0",
  },
  {
    formulaId: "F5.08",
    formulaName: "MASE & RMSSE (Scaled Errors vs In-Sample Naive)",
    definition: "Error ternormalisasi terhadap rata-rata error satu-langkah Naive historis (kurang dari 1 berarti mengungguli Naive).",
    mathematicalExpression: "MASE = MAE / Mean(|Y_t - Y_{t-1}|); RMSSE = sqrt(MSE / Mean((Y_t - Y_{t-1})^2))",
    inputVariables: ["Actual[]", "Forecast[]", "TrainHistory[]"],
    output: "mase, rmsse",
    unit: "Ratio",
    frequency: "all",
    applicableModel: "Scale-Free Benchmark Comparison",
    validationRule: "Denominator in-sample naive > 0",
    version: "5.0.0",
  },
  {
    formulaId: "F5.09",
    formulaName: "Probabilistic Pinball Loss & Empirical CRPS",
    definition: "Skor presisi distribusi kuantil (q=0.10, 0.50, 0.90) dan Continuous Ranked Probability Score berbasis sebaran residual tervalidasi.",
    mathematicalExpression: "L_q(y, y_hat) = max(q*(y - y_hat), (q - 1)*(y - y_hat)); CRPS = E|X - y| - 0.5*E|X - X'|",
    inputVariables: ["Actual[]", "Quantiles(10,50,90)[]", "StdErr[]"],
    output: "pinballP10, pinballP50, pinballP90, crps",
    unit: "Loss units",
    frequency: "all",
    applicableModel: "Probabilistic Forecasting (Bayesian, GARCH, TFT, Conformal)",
    validationRule: "CRPS >= 0, kuantil terurut q10 <= q50 <= q90",
    version: "5.0.0",
  },
  {
    formulaId: "F5.10",
    formulaName: "Validated Convex Ensemble Combination",
    definition: "Kombinasi prediksi lintas model menggunakan bobot validasi non-negatif berjumlah tepat satu.",
    mathematicalExpression: "Forecast_ens = Sum(w_i * Forecast_i), s.t. w_i >= 0, Sum(w_i) = 1",
    inputVariables: ["Forecast_i[]", "ValidationErrors_i[]"],
    output: "ensembleForecast, weights",
    unit: "Same as target indicator",
    frequency: "all",
    applicableModel: "Module 5.10 Forecast Ensemble",
    validationRule: "Sum(w_i) = 1.000000 dan bobot dihitung murni pada data validasi (bebas test leakage)",
    version: "5.0.0",
  },
  {
    formulaId: "F5.11",
    formulaName: "Diebold-Mariano Forecast Accuracy Comparison Test",
    definition: "Uji signifikansi perbedaan akurasi error kuadrat dua model (model kandidat vs benchmark) dengan penyesuaian autokorelasi.",
    mathematicalExpression: "DM = d_bar / sqrt(var_HAC(d_t) / N), d_t = e_model^2 - e_bench^2",
    inputVariables: ["ErrorsModel[]", "ErrorsBenchmark[]"],
    output: "dmStat, pValue",
    unit: "Z-statistic",
    frequency: "all",
    applicableModel: "Module 5.12 Model Selection & Promotion Gate",
    validationRule: "N >= 4 titik evaluasi; DM < 0 mengindikasikan error kandidat lebih kecil dari benchmark",
    version: "5.0.0",
  },
];

export function round(n: number, decimals = 6): number {
  if (!Number.isFinite(n)) return 0;
  const f = Math.pow(10, decimals);
  return Math.round((n + Number.EPSILON) * f) / f;
}

export function lagForFrequency(frequency: string): number {
  switch (frequency.toLowerCase()) {
    case "daily":
      return 252;
    case "weekly":
      return 52;
    case "quarterly":
      return 4;
    case "annual":
      return 1;
    default:
      return 12; // monthly
  }
}

export function calcFrequencyAwareGrowth(
  values: number[],
  frequency: string,
  mode: "mom" | "yoy" = "yoy"
): number | null {
  const lag = mode === "mom" ? 1 : lagForFrequency(frequency);
  if (values.length <= lag) return null;
  const curr = values[values.length - 1];
  const prev = values[values.length - 1 - lag];
  if (prev === 0) return null;
  return round(((curr / prev) - 1) * 100, 4);
}

export function calcCagr(beginningValue: number, endingValue: number, nYears: number): number | null {
  if (beginningValue <= 0 || endingValue <= 0 || nYears <= 0) return null;
  return round((Math.pow(endingValue / beginningValue, 1 / nYears) - 1) * 100, 4);
}

export function validateHorizonCompatibility(
  frequency: string,
  horizonSteps: number,
  sampleCount: number
): {
  allowed: boolean;
  horizonCategory: HorizonCategory;
  warning: string | null;
} {
  const freq = frequency.toLowerCase();
  if (freq === "daily" && horizonSteps <= 14) {
    return { allowed: true, horizonCategory: "very_short", warning: null };
  }
  if (freq !== "daily" && freq !== "intraday" && horizonSteps === 1) {
    return {
      allowed: true,
      horizonCategory: "short_term",
      warning: "Frekuensi seri bukan harian/intraday; horizon 1 langkah dipetakan sebagai Short-Term.",
    };
  }
  const monthsEquivalent =
    freq === "quarterly"
      ? horizonSteps * 3
      : freq === "annual"
      ? horizonSteps * 12
      : freq === "weekly"
      ? Math.round(horizonSteps / 4.33)
      : freq === "daily"
      ? Math.round(horizonSteps / 21)
      : horizonSteps;

  let horizonCategory: HorizonCategory = "medium_term";
  if (monthsEquivalent <= 3) horizonCategory = "short_term";
  else if (monthsEquivalent <= 12) horizonCategory = "medium_term";
  else if (monthsEquivalent <= 60) horizonCategory = "long_term";
  else horizonCategory = "strategic";

  if (horizonCategory === "strategic" && sampleCount < 36) {
    return {
      allowed: false,
      horizonCategory,
      warning: `Horizon Strategic (>5 tahun / ${monthsEquivalent} bulan) membutuhkan minimal 36 observasi historis dan model struktural (tersedia: ${sampleCount}).`,
    };
  }
  if (horizonSteps > sampleCount * 1.5) {
    return {
      allowed: false,
      horizonCategory,
      warning: `Horizon prediksi (${horizonSteps} periode) terlalu panjang dibanding histori yang tersedia (${sampleCount} periode).`,
    };
  }
  return { allowed: true, horizonCategory, warning: null };
}

export function advanceDateByFrequency(lastDateStr: string, step: number, frequency: string): string {
  const d = new Date(lastDateStr + "T00:00:00Z");
  if (Number.isNaN(d.getTime())) return `T+${step}`;
  const f = frequency.toLowerCase();
  if (f === "quarterly") d.setUTCMonth(d.getUTCMonth() + step * 3);
  else if (f === "annual") d.setUTCFullYear(d.getUTCFullYear() + step);
  else if (f === "weekly") d.setUTCDate(d.getUTCDate() + step * 7);
  else if (f === "daily") d.setUTCDate(d.getUTCDate() + step);
  else d.setUTCMonth(d.getUTCMonth() + step);
  return d.toISOString().slice(0, 10);
}

export function normalCdf(z: number): number {
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const d = 0.3989422804014327 * Math.exp((-z * z) / 2);
  const p =
    d * t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  return z > 0 ? 1 - p : p;
}

export function normalPdf(z: number): number {
  return 0.3989422804014327 * Math.exp(-0.5 * z * z);
}

// Wilson-Hilferty chi-square p-value (1 - CDF)
export function chiSquarePValue(stat: number, df: number): number {
  if (stat <= 0 || df <= 0) return 1;
  const z = (Math.pow(stat / df, 1 / 3) - (1 - 2 / (9 * df))) / Math.sqrt(2 / (9 * df));
  return Math.max(0.000001, Math.min(1, round(1 - normalCdf(z), 6)));
}

export function computeBenchmarkForecast(
  train: number[],
  horizon: number,
  benchmark: BenchmarkType,
  frequency = "monthly"
): number[] {
  const n = train.length;
  const last = train[n - 1] ?? 0;
  const first = train[0] ?? 0;
  const mean = train.reduce((a, b) => a + b, 0) / Math.max(1, n);
  const seasonLen = frequency === "quarterly" ? 4 : frequency === "annual" ? 1 : 12;
  const driftPerStep = n > 1 ? (last - first) / (n - 1) : 0;

  const out: number[] = [];
  for (let h = 1; h <= horizon; h++) {
    switch (benchmark) {
      case "Naive":
      case "RandomWalk":
        out.push(last);
        break;
      case "HistoricalMean":
        out.push(mean);
        break;
      case "Drift":
        out.push(last + h * driftPerStep);
        break;
      case "SeasonalNaive": {
        if (n >= seasonLen) {
          const idx = n - seasonLen + ((h - 1) % seasonLen);
          out.push(train[idx]);
        } else {
          out.push(last);
        }
        break;
      }
    }
  }
  return out;
}

export interface ValidationMetricsBundle {
  mae: number;
  mse: number;
  rmse: number;
  mape: number | null;
  smape: number;
  mase: number;
  rmsse: number;
  meanForecastError: number;
  forecastBias: number; // Positive = model over-predicts on average
  pinballLossP10: number;
  pinballLossP50: number;
  pinballLossP90: number;
  crps: number;
  intervalCoveragePct: number;
  intervalWidth: number;
  brierScore: number | null;
  baselineRmse: number;
  skillVsBaselinePct: number;
  dieboldMarianoStat: number;
  dieboldMarianoPValue: number;
}

export function dieboldMarianoTest(errorsModel: number[], errorsBenchmark: number[]): { dmStat: number; pValue: number } {
  const n = Math.min(errorsModel.length, errorsBenchmark.length);
  if (n < 3) return { dmStat: 0, pValue: 1 };
  const d: number[] = [];
  for (let i = 0; i < n; i++) {
    d.push(errorsModel[i] * errorsModel[i] - errorsBenchmark[i] * errorsBenchmark[i]);
  }
  const dBar = d.reduce((s, v) => s + v, 0) / n;
  const gamma0 = d.reduce((s, v) => s + Math.pow(v - dBar, 2), 0) / n;
  let gamma1 = 0;
  for (let i = 1; i < n; i++) {
    gamma1 += (d[i] - dBar) * (d[i - 1] - dBar);
  }
  gamma1 /= n;
  const hacVar = Math.max(1e-12, gamma0 + 2 * 0.5 * gamma1);
  const dmStat = dBar / Math.sqrt(hacVar / n);
  const pVal = Math.max(0.000001, Math.min(1, 2 * (1 - normalCdf(Math.abs(dmStat)))));
  return { dmStat: round(dmStat, 4), pValue: round(pVal, 6) };
}

export function computeValidationMetricsBundle(params: {
  actuals: number[];
  predictions: number[];
  baselinePredictions: number[];
  lower80: number[];
  upper80: number[];
  lower95?: number[];
  upper95?: number[];
  trainSeriesForScale: number[];
  eventProbabilities?: number[];
  eventActuals?: number[];
}): ValidationMetricsBundle {
  const n = Math.min(params.actuals.length, params.predictions.length);
  if (n === 0) {
    return {
      mae: 0, mse: 0, rmse: 0, mape: null, smape: 0, mase: 1, rmsse: 1,
      meanForecastError: 0, forecastBias: 0, pinballLossP10: 0, pinballLossP50: 0,
      pinballLossP90: 0, crps: 0, intervalCoveragePct: 0, intervalWidth: 0,
      brierScore: null, baselineRmse: 0, skillVsBaselinePct: 0,
      dieboldMarianoStat: 0, dieboldMarianoPValue: 1,
    };
  }

  const errors: number[] = [];
  const baseErrors: number[] = [];
  const absErrors: number[] = [];
  const sqErrors: number[] = [];
  const apeList: number[] = [];
  const smapeList: number[] = [];
  const biasList: number[] = [];
  let hits80 = 0;
  let widthSum = 0;
  let pin10 = 0;
  let pin50 = 0;
  let pin90 = 0;
  let crpsSum = 0;

  for (let i = 0; i < n; i++) {
    const act = params.actuals[i];
    const pred = params.predictions[i];
    const base = params.baselinePredictions[i] ?? pred;
    const e = act - pred; // Actual - Forecast
    const eb = act - base;
    errors.push(e);
    baseErrors.push(eb);
    absErrors.push(Math.abs(e));
    sqErrors.push(e * e);
    biasList.push(pred - act); // Forecast - Actual

    if (Math.abs(act) > 1e-6) {
      apeList.push((Math.abs(e) / Math.abs(act)) * 100);
    }
    const denomSmape = (Math.abs(act) + Math.abs(pred)) / 2;
    smapeList.push(denomSmape > 1e-9 ? (Math.abs(e) / denomSmape) * 100 : 0);

    const lo80 = params.lower80[i] ?? pred;
    const hi80 = params.upper80[i] ?? pred;
    if (act >= lo80 && act <= hi80) hits80++;
    widthSum += Math.max(0, hi80 - lo80);

    // Pinball loss on q10, q50, q90 derived from calibrated lower80/upper80
    const sigmaApprox = Math.max(1e-6, (hi80 - lo80) / (2 * 1.2816));
    const q10 = pred - 1.2816 * sigmaApprox;
    const q50 = pred;
    const q90 = pred + 1.2816 * sigmaApprox;
    const pinball = (q: number, qHat: number) => (act >= qHat ? q * (act - qHat) : (1 - q) * (qHat - act));
    pin10 += pinball(0.1, q10);
    pin50 += pinball(0.5, q50);
    pin90 += pinball(0.9, q90);

    // Analytical Gaussian CRPS at validated residual scale sigmaApprox
    const z = (act - pred) / sigmaApprox;
    const crpsI = sigmaApprox * (z * (2 * normalCdf(z) - 1) + 2 * normalPdf(z) - 1 / Math.sqrt(Math.PI));
    crpsSum += Math.max(0, crpsI);
  }

  const mae = absErrors.reduce((a, b) => a + b, 0) / n;
  const mse = sqErrors.reduce((a, b) => a + b, 0) / n;
  const rmse = Math.sqrt(mse);
  const mape = apeList.length > 0 ? apeList.reduce((a, b) => a + b, 0) / apeList.length : null;
  const smape = smapeList.reduce((a, b) => a + b, 0) / n;
  const meanForecastError = errors.reduce((a, b) => a + b, 0) / n;
  const forecastBias = biasList.reduce((a, b) => a + b, 0) / n;

  // In-sample naive step differences for MASE & RMSSE
  const diffs: number[] = [];
  for (let i = 1; i < params.trainSeriesForScale.length; i++) {
    diffs.push(params.trainSeriesForScale[i] - params.trainSeriesForScale[i - 1]);
  }
  const naiveMaeInSample =
    diffs.length > 0 ? diffs.reduce((s, d) => s + Math.abs(d), 0) / diffs.length : 1;
  const naiveMseInSample =
    diffs.length > 0 ? diffs.reduce((s, d) => s + d * d, 0) / diffs.length : 1;

  const mase = naiveMaeInSample > 1e-9 ? mae / naiveMaeInSample : 1;
  const rmsse = naiveMseInSample > 1e-12 ? Math.sqrt(mse / naiveMseInSample) : 1;

  const baselineRmse = Math.sqrt(baseErrors.reduce((s, e) => s + e * e, 0) / n);
  const skillVsBaselinePct = baselineRmse > 1e-9 ? ((baselineRmse - rmse) / baselineRmse) * 100 : 0;

  let brierScore: number | null = null;
  if (
    params.eventProbabilities &&
    params.eventActuals &&
    params.eventProbabilities.length === params.eventActuals.length &&
    params.eventProbabilities.length > 0
  ) {
    const sumB = params.eventProbabilities.reduce(
      (s, p, idx) => s + Math.pow(p - params.eventActuals![idx], 2),
      0
    );
    brierScore = round(sumB / params.eventProbabilities.length, 6);
  }

  const dm = dieboldMarianoTest(errors, baseErrors);

  return {
    mae: round(mae, 6),
    mse: round(mse, 6),
    rmse: round(rmse, 6),
    mape: mape !== null ? round(mape, 4) : null,
    smape: round(smape, 4),
    mase: round(mase, 4),
    rmsse: round(rmsse, 4),
    meanForecastError: round(meanForecastError, 6),
    forecastBias: round(forecastBias, 6),
    pinballLossP10: round(pin10 / n, 6),
    pinballLossP50: round(pin50 / n, 6),
    pinballLossP90: round(pin90 / n, 6),
    crps: round(crpsSum / n, 6),
    intervalCoveragePct: round((hits80 / n) * 100, 2),
    intervalWidth: round(widthSum / n, 6),
    brierScore,
    baselineRmse: round(baselineRmse, 6),
    skillVsBaselinePct: round(skillVsBaselinePct, 2),
    dieboldMarianoStat: dm.dmStat,
    dieboldMarianoPValue: dm.pValue,
  };
}

// ============================================================================
// LINEAR ALGEBRA & TIME-SERIES DIAGNOSTIC UTILITIES
// ============================================================================

export function solveLinearSystem(A: number[][], b: number[], ridgePenalty = 1e-6): number[] {
  const p = b.length;
  const M = A.map((row, i) => row.map((v, j) => v + (i === j ? ridgePenalty : 0)));
  const rhs = [...b];

  for (let col = 0; col < p; col++) {
    let pivotRow = col;
    for (let r = col + 1; r < p; r++) {
      if (Math.abs(M[r][col]) > Math.abs(M[pivotRow][col])) pivotRow = r;
    }
    [M[col], M[pivotRow]] = [M[pivotRow], M[col]];
    [rhs[col], rhs[pivotRow]] = [rhs[pivotRow], rhs[col]];

    const pivot = Math.abs(M[col][col]) < 1e-12 ? 1e-12 : M[col][col];
    for (let j = col; j < p; j++) M[col][j] /= pivot;
    rhs[col] /= pivot;

    for (let r = 0; r < p; r++) {
      if (r === col) continue;
      const factor = M[r][col];
      for (let j = col; j < p; j++) M[r][j] -= factor * M[col][j];
      rhs[r] -= factor * rhs[col];
    }
  }
  return rhs;
}

export function fitOlsMatrix(X: number[][], y: number[], ridgePenalty = 1e-6): number[] {
  const n = X.length;
  const p = X[0]?.length ?? 0;
  if (n === 0 || p === 0) return [];
  const XtX: number[][] = Array.from({ length: p }, () => Array(p).fill(0));
  const Xty: number[] = Array(p).fill(0);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < p; j++) {
      Xty[j] += X[i][j] * y[i];
      for (let k = j; k < p; k++) {
        XtX[j][k] += X[i][j] * X[i][k];
      }
    }
  }
  for (let j = 0; j < p; j++) {
    for (let k = 0; k < j; k++) XtX[j][k] = XtX[k][j];
  }
  return solveLinearSystem(XtX, Xty, ridgePenalty);
}

export function computeAcfAndPacf(values: number[], maxLag = 12): Array<{ lag: number; acf: number; pacf: number; ciBound: number }> {
  const n = values.length;
  const kMax = Math.min(maxLag, Math.max(1, Math.floor(n / 2)));
  const mean = values.reduce((a, b) => a + b, 0) / Math.max(1, n);
  const c0 = values.reduce((s, v) => s + Math.pow(v - mean, 2), 0) / Math.max(1, n);
  const r: number[] = [1];
  for (let lag = 1; lag <= kMax; lag++) {
    let ck = 0;
    for (let t = lag; t < n; t++) {
      ck += (values[t] - mean) * (values[t - lag] - mean);
    }
    r.push(c0 > 1e-12 ? ck / (n * c0) : 0);
  }

  // Durbin-Levinson recursion for PACF
  const pacfVals: number[] = [1];
  let phiPrev: number[] = [];
  for (let k = 1; k <= kMax; k++) {
    let num = r[k];
    let den = 1;
    for (let j = 1; j < k; j++) {
      num -= phiPrev[j - 1] * r[k - j];
      den -= phiPrev[j - 1] * r[j];
    }
    const phiKK = Math.abs(den) > 1e-10 ? Math.max(-0.99, Math.min(0.99, num / den)) : 0;
    const phiNew: number[] = [];
    for (let j = 1; j < k; j++) {
      phiNew.push(phiPrev[j - 1] - phiKK * phiPrev[k - 1 - j]);
    }
    phiNew.push(phiKK);
    phiPrev = phiNew;
    pacfVals.push(phiKK);
  }

  const ciBound = round(1.96 / Math.sqrt(Math.max(4, n)), 4);
  const out = [];
  for (let k = 1; k <= kMax; k++) {
    out.push({ lag: k, acf: round(r[k], 4), pacf: round(pacfVals[k], 4), ciBound });
  }
  return out;
}

export function runAdfAndKpss(values: number[]): {
  adfStat: number;
  adfStationary: boolean;
  kpssStat: number;
  kpssStationary: boolean;
  recommendedDifferencingOrder: number;
  conclusion: string;
} {
  const n = values.length;
  if (n < 8) {
    return {
      adfStat: -1.5,
      adfStationary: false,
      kpssStat: 0.55,
      kpssStationary: false,
      recommendedDifferencingOrder: 1,
      conclusion: "Sampel < 8 titik; differencing orde-1 disarankan secara konservatif.",
    };
  }
  // DF regression: dy_t = alpha + gamma * y_{t-1} + eps_t
  const X: number[][] = [];
  const dy: number[] = [];
  for (let t = 1; t < n; t++) {
    X.push([1, values[t - 1]]);
    dy.push(values[t] - values[t - 1]);
  }
  const beta = fitOlsMatrix(X, dy, 1e-8);
  const resids = dy.map((v, i) => v - (beta[0] + beta[1] * X[i][1]));
  const s2 = resids.reduce((s, r) => s + r * r, 0) / Math.max(1, resids.length - 2);
  const yLag = X.map((r) => r[1]);
  const my = yLag.reduce((a, b) => a + b, 0) / yLag.length;
  const sxx = yLag.reduce((s, v) => s + Math.pow(v - my, 2), 0);
  const seGamma = Math.sqrt(Math.max(1e-12, s2 / Math.max(1e-10, sxx)));
  const adfStat = beta[1] / seGamma;
  const adfStationary = adfStat < -2.89; // 5% MacKinnon critical value with intercept

  // KPSS level stationarity statistic
  const mean = values.reduce((a, b) => a + b, 0) / n;
  const e = values.map((v) => v - mean);
  let partialSum = 0;
  let sumSqPartial = 0;
  for (let t = 0; t < n; t++) {
    partialSum += e[t];
    sumSqPartial += partialSum * partialSum;
  }
  const l = Math.max(1, Math.floor(Math.sqrt(n) / 2));
  let longRunVar = e.reduce((s, v) => s + v * v, 0) / n;
  for (let lag = 1; lag <= l; lag++) {
    const w = 1 - lag / (l + 1);
    let cov = 0;
    for (let t = lag; t < n; t++) cov += e[t] * e[t - lag];
    longRunVar += 2 * w * (cov / n);
  }
  const kpssStat = sumSqPartial / (n * n * Math.max(1e-10, longRunVar));
  const kpssStationary = kpssStat < 0.463; // 5% KPSS critical value

  const diffOrder = !adfStationary || !kpssStationary ? 1 : 0;
  return {
    adfStat: round(adfStat, 4),
    adfStationary,
    kpssStat: round(kpssStat, 4),
    kpssStationary,
    recommendedDifferencingOrder: diffOrder,
    conclusion:
      diffOrder === 0
        ? "Seri memenuhi kriteria stasioner (ADF menolak unit root dan KPSS tidak menolak stasioneritas)."
        : "Seri terindikasi non-stasioner pada level; differencing I(1) direkomendasikan sebelum estimasi ARMA/VAR.",
  };
}

export function runLjungBoxAndArchCheck(residuals: number[], maxLag = 6): {
  ljungBoxQ: number;
  ljungBoxPValue: number;
  residualsWhiteNoise: boolean;
  archLmStat: number;
  archPValue: number;
  hasVolatilityClustering: boolean;
} {
  const n = residuals.length;
  const lags = Math.min(maxLag, Math.max(1, Math.floor(n / 3)));
  const mean = residuals.reduce((a, b) => a + b, 0) / Math.max(1, n);
  const c0 = residuals.reduce((s, v) => s + Math.pow(v - mean, 2), 0) / Math.max(1, n);
  let q = 0;
  for (let k = 1; k <= lags; k++) {
    let ck = 0;
    for (let t = k; t < n; t++) ck += (residuals[t] - mean) * (residuals[t - k] - mean);
    const rk = c0 > 1e-12 ? ck / (n * c0) : 0;
    q += (rk * rk) / Math.max(1, n - k);
  }
  q *= n * (n + 2);
  const lbP = chiSquarePValue(q, lags);

  // Engle ARCH-LM(1) on squared residuals
  const e2 = residuals.map((v) => v * v);
  let r2 = 0;
  if (e2.length >= 4) {
    const X = e2.slice(0, -1).map((v) => [1, v]);
    const y = e2.slice(1);
    const beta = fitOlsMatrix(X, y, 1e-8);
    const my = y.reduce((a, b) => a + b, 0) / y.length;
    const tss = y.reduce((s, v) => s + Math.pow(v - my, 2), 0);
    const rss = y.reduce((s, v, i) => s + Math.pow(v - (beta[0] + beta[1] * X[i][1]), 2), 0);
    r2 = tss > 1e-12 ? Math.max(0, 1 - rss / tss) : 0;
  }
  const archLmStat = (e2.length - 1) * r2;
  const archP = chiSquarePValue(archLmStat, 1);

  return {
    ljungBoxQ: round(q, 4),
    ljungBoxPValue: lbP,
    residualsWhiteNoise: lbP >= 0.05,
    archLmStat: round(archLmStat, 4),
    archPValue: archP,
    hasVolatilityClustering: archP < 0.05,
  };
}
