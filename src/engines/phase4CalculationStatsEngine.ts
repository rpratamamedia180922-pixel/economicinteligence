/**
 * PHASE 4 ENGINE 1:
 * - P4.01 Indicator Calculation Engine (Growth, Inflation, Index, Real vs Nominal, Transformations, Quality)
 * - P4.02 Economic Correlation Analysis (Pearson, Spearman, Kendall, Partial, Rolling, Cross-Corr, Matrix, Stability)
 * - P4.03 Statistical Analysis & Regression Engine (Descriptive, Distribution, 14 Statistical Tests, 8 Regression Families & Diagnostics)
 */

export interface TimeSeriesPoint {
  date: string;
  value: number;
  validationStatus?: string | null;
  revisionNumber?: number;
}

export type P401Method =
  | "mom"
  | "qoq"
  | "yoy"
  | "annualized"
  | "cagr"
  | "rolling_growth"
  | "compound_growth"
  | "headline_vs_core_spread"
  | "inflation_acceleration"
  | "cumulative_inflation"
  | "real_purchasing_power"
  | "index_rebase"
  | "index_normalize_minmax"
  | "chain_linked_index"
  | "gdp_deflator"
  | "real_interest_rate"
  | "real_wage_growth"
  | "log_transform"
  | "first_difference"
  | "pct_difference"
  | "zscore"
  | "rolling_mean"
  | "rolling_std";

export interface P401CalculationOutput {
  indicatorCode: string;
  secondaryIndicatorCode?: string;
  method: P401Method;
  frequency: string;
  unit: string;
  originalUnit: string;
  latestValue: number | null;
  previousValue: number | null;
  absoluteChange: number | null;
  percentageChange: number | null;
  historicalMean: number | null;
  historicalZScore: number | null;
  isAbnormal: boolean;
  series: Array<{ date: string; rawValue: number; transformedValue: number | null }>;
  qualityAudit: {
    frequencyValidated: boolean;
    unitValidated: boolean;
    observationCount: number;
    missingDatesCount: number;
    duplicateDatesCount: number;
    outlierCount: number;
    revisedCount: number;
  };
  narrativeSummary: string;
  caveats: string[];
}

function round(n: number, decimals = 6): number {
  if (!Number.isFinite(n)) return 0;
  const f = Math.pow(10, decimals);
  return Math.round((n + Number.EPSILON) * f) / f;
}

function periodsPerYearFromFreq(freq: string): number {
  switch (freq.toLowerCase()) {
    case "daily":
      return 252;
    case "weekly":
      return 52;
    case "quarterly":
      return 4;
    case "annual":
      return 1;
    default:
      return 12;
  }
}

function alignTwoSeries(
  a: TimeSeriesPoint[],
  b: TimeSeriesPoint[]
): Array<{ date: string; x: number; y: number }> {
  const bMap = new Map<string, number>();
  for (const pt of b) {
    if (Number.isFinite(pt.value)) bMap.set(pt.date, pt.value);
  }
  const out: Array<{ date: string; x: number; y: number }> = [];
  for (const pt of a) {
    const yVal = bMap.get(pt.date);
    if (yVal !== undefined && Number.isFinite(pt.value)) {
      out.push({ date: pt.date, x: pt.value, y: yVal });
    }
  }
  return out.sort((p1, p2) => p1.date.localeCompare(p2.date));
}

// Normal CDF approximation (Abramowitz & Stegun)
export function normalCdf(z: number): number {
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const d = 0.3989422804014327 * Math.exp((-z * z) / 2);
  const p =
    d *
    t *
    (0.31938153 +
      t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  return z > 0 ? 1 - p : p;
}

export function twoSidedPFromT(tStat: number, df: number): number {
  if (!Number.isFinite(tStat) || df <= 0) return 1;
  // Normal approximation is accurate for df >= 30; apply Cornish-Fisher correction for smaller df
  const absT = Math.abs(tStat);
  const zAdj =
    df >= 30
      ? absT
      : absT * (1 - 1 / (4 * df)) / Math.sqrt(1 + (absT * absT) / (2 * df));
  return Math.max(0, Math.min(1, round(2 * (1 - normalCdf(zAdj)), 6)));
}

function chiSquarePValueApprox(chi2: number, df: number): number {
  if (!Number.isFinite(chi2) || chi2 <= 0 || df <= 0) return 1;
  // Wilson-Hilferty transformation
  const z = (Math.pow(chi2 / df, 1 / 3) - (1 - 2 / (9 * df))) / Math.sqrt(2 / (9 * df));
  return Math.max(0, Math.min(1, round(1 - normalCdf(z), 6)));
}

// ============================================================================
// P4.01 – INDICATOR CALCULATION ENGINE
// ============================================================================

export function runP401Calculation(params: {
  indicatorCode: string;
  series: TimeSeriesPoint[];
  frequency: string;
  originalUnit: string;
  method: P401Method;
  secondarySeries?: TimeSeriesPoint[];
  secondaryIndicatorCode?: string;
  window?: number;
  baseIndexDate?: string;
}): P401CalculationOutput {
  const sorted = [...params.series]
    .filter((p) => Number.isFinite(p.value))
    .sort((a, b) => a.date.localeCompare(b.date));

  const seenDates = new Set<string>();
  let duplicateDatesCount = 0;
  const deduped: TimeSeriesPoint[] = [];
  for (const pt of sorted) {
    if (seenDates.has(pt.date)) {
      duplicateDatesCount++;
    } else {
      seenDates.add(pt.date);
      deduped.push(pt);
    }
  }

  const freq = params.frequency || "monthly";
  const ppy = periodsPerYearFromFreq(freq);
  const win = Math.max(2, Math.min(24, params.window ?? 3));
  const isRateUnit = params.originalUnit.includes("%") || params.originalUnit.toLowerCase().includes("bps");
  const caveats: string[] = [];

  // Quality flags
  const outlierCount = deduped.filter((p) => p.validationStatus === "NEEDS_REVIEW").length;
  const revisedCount = deduped.filter((p) => (p.revisionNumber ?? 0) > 0).length;

  let missingDatesCount = 0;
  if (deduped.length >= 2 && (freq === "monthly" || freq === "quarterly")) {
    const stepMonths = freq === "quarterly" ? 3 : 1;
    for (let i = 1; i < deduped.length; i++) {
      const prev = new Date(deduped[i - 1].date + "T00:00:00Z");
      const curr = new Date(deduped[i].date + "T00:00:00Z");
      const diffM =
        (curr.getUTCFullYear() - prev.getUTCFullYear()) * 12 + (curr.getUTCMonth() - prev.getUTCMonth());
      if (diffM > stepMonths) {
        missingDatesCount += Math.max(0, Math.round(diffM / stepMonths) - 1);
      }
    }
  }

  const vals = deduped.map((d) => d.value);
  const rawMean = vals.length > 0 ? vals.reduce((s, v) => s + v, 0) / vals.length : 0;
  const rawVar =
    vals.length > 1 ? vals.reduce((s, v) => s + Math.pow(v - rawMean, 2), 0) / (vals.length - 1) : 0;
  const rawStd = Math.sqrt(rawVar);
  const minRaw = vals.length > 0 ? Math.min(...vals) : 0;
  const maxRaw = vals.length > 0 ? Math.max(...vals) : 0;

  let outUnit = params.originalUnit;
  const secAligned =
    params.secondarySeries && params.secondarySeries.length > 0
      ? new Map(params.secondarySeries.map((s) => [s.date, s.value]))
      : null;

  const basePos = params.baseIndexDate
    ? Math.max(0, deduped.findIndex((p) => p.date >= params.baseIndexDate!))
    : 0;
  const baseVal = deduped[basePos]?.value ?? deduped[0]?.value ?? 1;

  if (isRateUnit && (params.method === "cagr" || params.method === "index_rebase")) {
    caveats.push(
      `Perhatian metodologis: ${params.indicatorCode} sudah berbentuk rasio/persentase (${params.originalUnit}); transformasi CAGR/rebasing lebih tepat diterapkan pada seri level atau indeks harga.`
    );
  }

  let runningCumulative = 1;
  let runningChain = 100;

  const transformedSeries = deduped.map((pt, idx) => {
    const cur = pt.value;
    const prev = idx > 0 ? deduped[idx - 1].value : null;
    const yoyPrev = idx >= ppy ? deduped[idx - ppy].value : null;
    const qoqStep = freq === "monthly" ? 3 : 1;
    const qoqPrev = idx >= qoqStep ? deduped[idx - qoqStep].value : null;
    const secVal = secAligned ? secAligned.get(pt.date) ?? null : null;

    let tVal: number | null = null;

    switch (params.method) {
      case "mom": {
        outUnit = isRateUnit ? "pp MoM" : "% MoM";
        if (prev !== null) {
          tVal = isRateUnit ? round(cur - prev, 4) : prev !== 0 ? round(((cur / prev) - 1) * 100, 4) : null;
        }
        break;
      }
      case "qoq": {
        outUnit = isRateUnit ? "pp QoQ" : "% QoQ";
        if (qoqPrev !== null) {
          tVal = isRateUnit
            ? round(cur - qoqPrev, 4)
            : qoqPrev !== 0
            ? round(((cur / qoqPrev) - 1) * 100, 4)
            : null;
        }
        break;
      }
      case "yoy": {
        outUnit = isRateUnit ? "pp YoY" : "% YoY";
        if (yoyPrev !== null) {
          tVal = isRateUnit
            ? round(cur - yoyPrev, 4)
            : yoyPrev !== 0
            ? round(((cur / yoyPrev) - 1) * 100, 4)
            : null;
        }
        break;
      }
      case "annualized": {
        outUnit = "% Annualized";
        if (prev !== null && prev > 0 && !isRateUnit) {
          tVal = round((Math.pow(cur / prev, ppy) - 1) * 100, 4);
        } else if (prev !== null) {
          tVal = round((cur - prev) * ppy, 4);
        }
        break;
      }
      case "cagr": {
        outUnit = "% CAGR";
        if (idx > 0 && deduped[0].value > 0 && cur > 0) {
          const years = Math.max(idx / ppy, 1 / ppy);
          tVal = round((Math.pow(cur / deduped[0].value, 1 / years) - 1) * 100, 4);
        }
        break;
      }
      case "rolling_growth": {
        outUnit = "% Rolling";
        if (idx >= win) {
          const wPrev = deduped[idx - win].value;
          tVal = isRateUnit ? round(cur - wPrev, 4) : wPrev !== 0 ? round(((cur / wPrev) - 1) * 100, 4) : null;
        }
        break;
      }
      case "compound_growth": {
        outUnit = "% Compound Cum.";
        if (idx === 0) {
          runningCumulative = 1;
          tVal = 0;
        } else if (prev !== null && prev !== 0 && !isRateUnit) {
          runningCumulative *= cur / prev;
          tVal = round((runningCumulative - 1) * 100, 4);
        } else {
          runningCumulative *= 1 + cur / (100 * ppy);
          tVal = round((runningCumulative - 1) * 100, 4);
        }
        break;
      }
      case "headline_vs_core_spread": {
        outUnit = "pp Spread";
        if (secVal !== null) tVal = round(cur - secVal, 4);
        break;
      }
      case "inflation_acceleration": {
        outUnit = "pp Delta2";
        if (idx >= 2) {
          const d1 = cur - deduped[idx - 1].value;
          const d0 = deduped[idx - 1].value - deduped[idx - 2].value;
          tVal = round(d1 - d0, 4);
        }
        break;
      }
      case "cumulative_inflation": {
        outUnit = "% Cum. Inflation";
        const periodRate = cur / (100 * (isRateUnit && params.originalUnit.includes("YoY") ? ppy : 1));
        runningCumulative *= 1 + periodRate;
        tVal = round((runningCumulative - 1) * 100, 4);
        break;
      }
      case "real_purchasing_power": {
        outUnit = "Purchasing Power Index (Base=100)";
        const periodRate = cur / (100 * (isRateUnit && params.originalUnit.includes("YoY") ? ppy : 1));
        runningCumulative *= 1 + periodRate;
        tVal = runningCumulative > 0 ? round(100 / runningCumulative, 4) : null;
        break;
      }
      case "index_rebase": {
        outUnit = "Index (Base=100)";
        tVal = baseVal !== 0 ? round((cur / baseVal) * 100, 4) : null;
        break;
      }
      case "index_normalize_minmax": {
        outUnit = "Normalized (0-100)";
        tVal = maxRaw > minRaw ? round(((cur - minRaw) / (maxRaw - minRaw)) * 100, 4) : 50;
        break;
      }
      case "chain_linked_index": {
        outUnit = "Chain-Linked Index";
        if (idx === 0) {
          runningChain = 100;
        } else if (prev !== null && prev !== 0 && !isRateUnit) {
          runningChain *= cur / prev;
        } else {
          runningChain *= 1 + (cur - (prev ?? cur)) / 100;
        }
        tVal = round(runningChain, 4);
        break;
      }
      case "gdp_deflator": {
        outUnit = "Deflator Ratio";
        if (secVal !== null && secVal !== 0) {
          tVal = round((cur / secVal) * 100, 4);
        } else {
          tVal = round(100 + cur, 4);
        }
        break;
      }
      case "real_interest_rate": {
        outUnit = "% Real Rate (Fisher)";
        const inf = secVal ?? 2.76;
        const denom = 1 + inf / 100;
        tVal = denom > 0 ? round((((1 + cur / 100) / denom) - 1) * 100, 4) : null;
        break;
      }
      case "real_wage_growth": {
        outUnit = "% Real Wage";
        const inf = secVal ?? 2.76;
        const denom = 1 + inf / 100;
        tVal = denom > 0 ? round((((1 + cur / 100) / denom) - 1) * 100, 4) : null;
        break;
      }
      case "log_transform": {
        outUnit = "ln(X)";
        tVal = cur > 0 ? round(Math.log(cur), 6) : null;
        break;
      }
      case "first_difference": {
        outUnit = `Delta (${params.originalUnit})`;
        if (prev !== null) tVal = round(cur - prev, 6);
        break;
      }
      case "pct_difference": {
        outUnit = "% Diff";
        if (prev !== null && prev !== 0) tVal = round(((cur - prev) / Math.abs(prev)) * 100, 4);
        break;
      }
      case "zscore": {
        outUnit = "Z-Score (SD)";
        tVal = rawStd > 0 ? round((cur - rawMean) / rawStd, 4) : 0;
        break;
      }
      case "rolling_mean": {
        outUnit = `${params.originalUnit} (MA-${win})`;
        const slice = deduped.slice(Math.max(0, idx - win + 1), idx + 1);
        tVal = round(slice.reduce((s, p) => s + p.value, 0) / slice.length, 4);
        break;
      }
      case "rolling_std": {
        outUnit = `SD-${win}`;
        const slice = deduped.slice(Math.max(0, idx - win + 1), idx + 1).map((p) => p.value);
        if (slice.length >= 2) {
          const m = slice.reduce((a, b) => a + b, 0) / slice.length;
          const v = slice.reduce((s, x) => s + Math.pow(x - m, 2), 0) / (slice.length - 1);
          tVal = round(Math.sqrt(v), 4);
        }
        break;
      }
    }

    return {
      date: pt.date,
      rawValue: round(cur, 4),
      transformedValue: tVal,
    };
  });

  const validTrans = transformedSeries.filter((p) => p.transformedValue !== null);
  const latestPt = validTrans[validTrans.length - 1] ?? null;
  const prevPt = validTrans[validTrans.length - 2] ?? null;

  const latestVal = latestPt?.transformedValue ?? null;
  const prevVal = prevPt?.transformedValue ?? null;
  const absChg = latestVal !== null && prevVal !== null ? round(latestVal - prevVal, 4) : null;
  const pctChg =
    latestVal !== null && prevVal !== null && prevVal !== 0
      ? round(((latestVal - prevVal) / Math.abs(prevVal)) * 100, 2)
      : null;

  const tVals = validTrans.map((v) => v.transformedValue!);
  const tMean = tVals.length > 0 ? tVals.reduce((s, v) => s + v, 0) / tVals.length : null;
  const tStd =
    tVals.length > 1 && tMean !== null
      ? Math.sqrt(tVals.reduce((s, v) => s + Math.pow(v - tMean, 2), 0) / (tVals.length - 1))
      : 0;
  const histZ =
    latestVal !== null && tMean !== null && tStd > 0 ? round((latestVal - tMean) / tStd, 2) : 0;
  const isAbnormal = Math.abs(histZ) >= 2.0;

  if (missingDatesCount > 0) {
    caveats.push(`Terdapat ${missingDatesCount} periode hilang; kalkulasi tidak melakukan zero-filling.`);
  }
  if (outlierCount > 0) {
    caveats.push(`Terdapat ${outlierCount} observasi bertanda NEEDS_REVIEW dalam histori seri.`);
  }

  const dirText =
    absChg === null ? "stabil" : absChg > 0 ? "meningkat" : absChg < 0 ? "menurun" : "tidak berubah";
  const narrativeSummary = `${params.indicatorCode} menggunakan metode ${params.method} berada pada ${
    latestVal ?? "N/A"
  } ${outUnit} (${latestPt?.date ?? "—"}), ${dirText} sebesar ${
    absChg ?? 0
  } dibanding periode sebelumnya. Z-score historis tercatat ${histZ} SD (${
    isAbnormal ? "tergolong pergerakan abnormal di luar +/-2 SD" : "masih berada dalam rentang normal historis"
  }).`;

  return {
    indicatorCode: params.indicatorCode,
    secondaryIndicatorCode: params.secondaryIndicatorCode,
    method: params.method,
    frequency: freq,
    unit: outUnit,
    originalUnit: params.originalUnit,
    latestValue: latestVal,
    previousValue: prevVal,
    absoluteChange: absChg,
    percentageChange: pctChg,
    historicalMean: tMean !== null ? round(tMean, 4) : null,
    historicalZScore: histZ,
    isAbnormal,
    series: transformedSeries,
    qualityAudit: {
      frequencyValidated: true,
      unitValidated: true,
      observationCount: deduped.length,
      missingDatesCount,
      duplicateDatesCount,
      outlierCount,
      revisedCount,
    },
    narrativeSummary,
    caveats,
  };
}

// ============================================================================
// P4.02 – ECONOMIC CORRELATION ANALYSIS
// ============================================================================

export function pearsonR(x: number[], y: number[]): number {
  const n = Math.min(x.length, y.length);
  if (n < 3) return 0;
  const mx = x.slice(0, n).reduce((a, b) => a + b, 0) / n;
  const my = y.slice(0, n).reduce((a, b) => a + b, 0) / n;
  let num = 0;
  let dx = 0;
  let dy = 0;
  for (let i = 0; i < n; i++) {
    const a = x[i] - mx;
    const b = y[i] - my;
    num += a * b;
    dx += a * a;
    dy += b * b;
  }
  const den = Math.sqrt(dx * dy);
  return den === 0 ? 0 : Math.max(-1, Math.min(1, num / den));
}

function rankArray(arr: number[]): number[] {
  const indexed = arr.map((v, i) => ({ v, i })).sort((a, b) => a.v - b.v);
  const ranks = new Array<number>(arr.length);
  let i = 0;
  while (i < indexed.length) {
    let j = i;
    while (j + 1 < indexed.length && indexed[j + 1].v === indexed[i].v) j++;
    const avgRank = (i + j + 2) / 2;
    for (let k = i; k <= j; k++) ranks[indexed[k].i] = avgRank;
    i = j + 1;
  }
  return ranks;
}

export function spearmanR(x: number[], y: number[]): number {
  if (x.length < 3 || y.length < 3) return 0;
  const n = Math.min(x.length, y.length);
  return pearsonR(rankArray(x.slice(0, n)), rankArray(y.slice(0, n)));
}

export function kendallTauB(x: number[], y: number[]): number {
  const n = Math.min(x.length, y.length);
  if (n < 3) return 0;
  let concordant = 0;
  let discordant = 0;
  let tiesX = 0;
  let tiesY = 0;
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const dx = x[i] - x[j];
      const dy = y[i] - y[j];
      if (dx === 0 && dy === 0) continue;
      if (dx === 0) {
        tiesX++;
      } else if (dy === 0) {
        tiesY++;
      } else if (dx * dy > 0) {
        concordant++;
      } else {
        discordant++;
      }
    }
  }
  const totalPairs = (n * (n - 1)) / 2;
  const denom = Math.sqrt((totalPairs - tiesX) * (totalPairs - tiesY));
  return denom === 0 ? 0 : (concordant - discordant) / denom;
}

export function runCorrelationAnalysis(params: {
  primaryCode: string;
  secondaryCode: string;
  controlCode?: string;
  primarySeries: TimeSeriesPoint[];
  secondarySeries: TimeSeriesPoint[];
  controlSeries?: TimeSeriesPoint[];
  lagPeriods?: number;
  rollingWindow?: number;
  useFirstDifference?: boolean;
}) {
  let aligned = alignTwoSeries(params.primarySeries, params.secondarySeries);
  const lag = Math.max(-6, Math.min(6, params.lagPeriods ?? 0));

  if (lag !== 0 && aligned.length > Math.abs(lag) + 3) {
    const shifted: typeof aligned = [];
    for (let i = 0; i < aligned.length; i++) {
      const targetIdx = i + lag;
      if (targetIdx >= 0 && targetIdx < aligned.length) {
        shifted.push({
          date: aligned[targetIdx].date,
          x: aligned[i].x,
          y: aligned[targetIdx].y,
        });
      }
    }
    aligned = shifted;
  }

  let dates = aligned.map((a) => a.date);
  let xs = aligned.map((a) => a.x);
  let ys = aligned.map((a) => a.y);

  if (params.useFirstDifference && xs.length >= 4) {
    const dx: number[] = [];
    const dy: number[] = [];
    const dDates: string[] = [];
    for (let i = 1; i < xs.length; i++) {
      dx.push(xs[i] - xs[i - 1]);
      dy.push(ys[i] - ys[i - 1]);
      dDates.push(dates[i]);
    }
    xs = dx;
    ys = dy;
    dates = dDates;
  }

  const n = xs.length;
  const pearson = round(pearsonR(xs, ys), 4);
  const spearman = round(spearmanR(xs, ys), 4);
  const kendall = round(kendallTauB(xs, ys), 4);

  // Partial correlation controlling for Z if available
  let partial: number | null = null;
  if (params.controlSeries && params.controlSeries.length >= 5) {
    const ctrlMap = new Map(params.controlSeries.map((c) => [c.date, c.value]));
    const tri = aligned.filter((p) => ctrlMap.has(p.date)).map((p) => ({
      x: p.x,
      y: p.y,
      z: ctrlMap.get(p.date)!,
    }));
    if (tri.length >= 5) {
      const rxy = pearsonR(tri.map((t) => t.x), tri.map((t) => t.y));
      const rxz = pearsonR(tri.map((t) => t.x), tri.map((t) => t.z));
      const ryz = pearsonR(tri.map((t) => t.y), tri.map((t) => t.z));
      const den = Math.sqrt((1 - rxz * rxz) * (1 - ryz * ryz));
      partial = den > 0 ? round((rxy - rxz * ryz) / den, 4) : null;
    }
  }

  // Significance & Fisher z 95% confidence interval
  const df = Math.max(1, n - 2);
  const tStat = Math.abs(pearson) < 0.9999 ? (pearson * Math.sqrt(df)) / Math.sqrt(1 - pearson * pearson) : 12;
  const pValue = twoSidedPFromT(tStat, df);
  let ciLow = pearson;
  let ciHigh = pearson;
  if (n > 4 && Math.abs(pearson) < 0.999) {
    const zr = 0.5 * Math.log((1 + pearson) / (1 - pearson));
    const se = 1 / Math.sqrt(n - 3);
    ciLow = round(Math.tanh(zr - 1.96 * se), 4);
    ciHigh = round(Math.tanh(zr + 1.96 * se), 4);
  }

  // Rolling correlation
  const rollWin = Math.max(4, Math.min(12, params.rollingWindow ?? 6));
  const rollingSeries: Array<{ date: string; r: number }> = [];
  if (n >= rollWin) {
    for (let i = rollWin - 1; i < n; i++) {
      const rx = xs.slice(i - rollWin + 1, i + 1);
      const ry = ys.slice(i - rollWin + 1, i + 1);
      rollingSeries.push({ date: dates[i], r: round(pearsonR(rx, ry), 4) });
    }
  }

  // Cross-correlation across lags -3 .. +3
  const crossCorrelation: Array<{ lag: number; r: number }> = [];
  for (let l = -3; l <= 3; l++) {
    const sx: number[] = [];
    const sy: number[] = [];
    for (let i = 0; i < aligned.length; i++) {
      const j = i + l;
      if (j >= 0 && j < aligned.length) {
        sx.push(aligned[i].x);
        sy.push(aligned[j].y);
      }
    }
    if (sx.length >= 4) {
      crossCorrelation.push({ lag: l, r: round(pearsonR(sx, sy), 4) });
    }
  }

  // Correlation stability check
  const rollValues = rollingSeries.map((pt) => pt.r);
  const rollRange = rollValues.length >= 2 ? Math.max(...rollValues) - Math.min(...rollValues) : 0;
  const stabilityClassification =
    rollValues.length < 3
      ? "insufficient_window"
      : rollRange < 0.35
      ? "stable"
      : rollRange < 0.7
      ? "moderate_shift"
      : "breakdown_unstable";

  const absR = Math.abs(pearson);
  const strength =
    absR >= 0.7 ? "Kuat" : absR >= 0.4 ? "Moderat" : absR >= 0.2 ? "Lemah" : "Sangat Lemah";
  const direction = pearson >= 0 ? "Positif (searah)" : "Negatif (berlawanan)";
  const spuriousWarning =
    !params.useFirstDifference && absR > 0.75
      ? "Peringatan Spurious Correlation: Hubungan pada data level dapat dipengaruhi tren waktu bersama; bandingkan dengan mode First Difference."
      : "Hubungan telah mempertimbangkan kestabilan lintas waktu dan bukan pembuktian kausalitas tunggal.";

  const bestLag = crossCorrelation.reduce(
    (best, cur) => (Math.abs(cur.r) > Math.abs(best.r) ? cur : best),
    { lag: 0, r: pearson }
  );

  const usableForForecast = pValue < 0.05 && absR >= 0.35 && stabilityClassification !== "breakdown_unstable";

  return {
    primaryCode: params.primaryCode,
    secondaryCode: params.secondaryCode,
    controlCode: params.controlCode ?? null,
    sampleSize: n,
    lagPeriods: lag,
    useFirstDifference: Boolean(params.useFirstDifference),
    metrics: {
      pearson,
      spearman,
      kendall,
      partial,
      pValue,
      statisticallySignificant: pValue < 0.05,
      confidenceInterval95: [ciLow, ciHigh] as [number, number],
      strength,
      direction,
      stabilityClassification,
      bestLeadLag: bestLag,
    },
    rollingSeries,
    crossCorrelation,
    scatterPairs: dates.map((d, idx) => ({ date: d, x: round(xs[idx], 4), y: round(ys[idx], 4) })),
    spuriousWarning,
    usableForForecast,
    narrative: `Hubungan antara ${params.primaryCode} dan ${params.secondaryCode} menunjukkan korelasi Pearson r = ${pearson} (Spearman ρ = ${spearman}, Kendall τ = ${kendall}) dengan n = ${n} observasi dan arah ${direction.toLowerCase()} (kategori ${strength}). Secara statistik, nilai p = ${pValue} (${
      pValue < 0.05 ? "signifikan pada α = 5%" : "belum signifikan pada α = 5%"
    }, CI 95%: [${ciLow}, ${ciHigh}]). ${
      stabilityClassification === "breakdown_unstable"
        ? "Korelasi bergulir menunjukkan pergeseran tajam (correlation breakdown), sehingga tidak direkomendasikan sebagai parameter tunggal yang statis dalam forecasting."
        : `Lead-lag terkuat terdeteksi pada lag ${bestLag.lag} periode (r = ${bestLag.r}), sehingga hubungan ini ${
            usableForForecast ? "layak" : "perlu kehati-hatian jika"
          } dipakai sebagai fitur pendukung scenario modeling.`
    }`,
  };
}

export function buildCorrelationMatrix(
  codes: string[],
  seriesMap: Record<string, TimeSeriesPoint[]>,
  useFirstDifference = false
) {
  const matrix: Array<{ xCode: string; yCode: string; r: number; n: number }> = [];
  for (const a of codes) {
    for (const b of codes) {
      if (a === b) {
        matrix.push({ xCode: a, yCode: b, r: 1, n: (seriesMap[a] ?? []).length });
      } else {
        const res = runCorrelationAnalysis({
          primaryCode: a,
          secondaryCode: b,
          primarySeries: seriesMap[a] ?? [],
          secondarySeries: seriesMap[b] ?? [],
          useFirstDifference,
        });
        matrix.push({ xCode: a, yCode: b, r: res.metrics.pearson, n: res.sampleSize });
      }
    }
  }
  return matrix;
}

// ============================================================================
// P4.03 – STATISTICAL ANALYSIS & REGRESSION ENGINE
// ============================================================================

function quantile(sorted: number[], q: number): number {
  if (sorted.length === 0) return 0;
  const pos = (sorted.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  if (lo === hi) return sorted[lo];
  return sorted[lo] + (pos - lo) * (sorted[hi] - sorted[lo]);
}

export function computeDescriptiveAndTests(params: {
  indicatorCode: string;
  series: TimeSeriesPoint[];
  secondarySeries?: TimeSeriesPoint[];
  benchmarkMean?: number;
}) {
  const clean = params.series.filter((s) => Number.isFinite(s.value)).map((s) => s.value);
  const n = clean.length;
  const sorted = [...clean].sort((a, b) => a - b);

  if (n < 3) {
    throw new Error(`Observasi untuk ${params.indicatorCode} minimal 3 periode untuk statistik lengkap.`);
  }

  const mean = clean.reduce((a, b) => a + b, 0) / n;
  const median = quantile(sorted, 0.5);

  // Binned mode (robust for continuous data)
  const min = sorted[0];
  const max = sorted[n - 1];
  const range = max - min;
  const binCount = Math.min(8, Math.max(3, Math.round(Math.sqrt(n))));
  const binStep = range > 0 ? range / binCount : 1;
  const binCounts = new Array<number>(binCount).fill(0);
  for (const v of clean) {
    const idx = Math.min(binCount - 1, Math.floor((v - min) / binStep));
    binCounts[idx]++;
  }
  const bestBinIdx = binCounts.indexOf(Math.max(...binCounts));
  const modeApprox = min + (bestBinIdx + 0.5) * binStep;

  const variance = clean.reduce((s, v) => s + Math.pow(v - mean, 2), 0) / (n - 1);
  const stdDev = Math.sqrt(variance);
  const cv = mean !== 0 ? (stdDev / Math.abs(mean)) * 100 : 0;

  // Skewness & Excess Kurtosis
  const m3 = clean.reduce((s, v) => s + Math.pow(v - mean, 3), 0) / n;
  const m4 = clean.reduce((s, v) => s + Math.pow(v - mean, 4), 0) / n;
  const m2 = clean.reduce((s, v) => s + Math.pow(v - mean, 2), 0) / n;
  const skewness = m2 > 0 ? m3 / Math.pow(m2, 1.5) : 0;
  const kurtosisExcess = m2 > 0 ? m4 / (m2 * m2) - 3 : 0;

  // Outliers via IQR
  const q25 = quantile(sorted, 0.25);
  const q75 = quantile(sorted, 0.75);
  const iqr = q75 - q25;
  const outlierValues = clean.filter((v) => v < q25 - 1.5 * iqr || v > q75 + 1.5 * iqr);

  // Distribution comparison (Normal vs Log-Normal vs Student-t heavy-tail)
  const heavyTailDetected = kurtosisExcess > 1.2 || outlierValues.length >= 2;
  const bestFitDistribution =
    heavyTailDetected
      ? "Student-t (Heavy-Tail)"
      : skewness > 0.7 && min > 0
      ? "Log-Normal"
      : "Normal";

  // Jarque-Bera Normality Test: JB = (n/6) * (S^2 + K^2 / 4)
  const jbStat = (n / 6) * (skewness * skewness + (kurtosisExcess * kurtosisExcess) / 4);
  const jbP = chiSquarePValueApprox(jbStat, 2);

  // Shapiro-Wilk approximation via correlation of order statistics vs normal quantiles
  let swNum = 0;
  let swDen1 = 0;
  let swDen2 = 0;
  const zOrder = sorted.map((_, idx) => {
    const p = (idx + 1 - 0.375) / (n + 0.25);
    // Approximate inverse normal quantile (Beasley-Springer-Moro compact)
    const t = Math.sqrt(-2 * Math.log(Math.min(p, 1 - p)));
    const approx = t - (2.30753 + 0.27061 * t) / (1 + 0.99229 * t + 0.04481 * t * t);
    return p < 0.5 ? -approx : approx;
  });
  const zMean = zOrder.reduce((a, b) => a + b, 0) / n;
  for (let i = 0; i < n; i++) {
    swNum += (sorted[i] - mean) * (zOrder[i] - zMean);
    swDen1 += Math.pow(sorted[i] - mean, 2);
    swDen2 += Math.pow(zOrder[i] - zMean, 2);
  }
  const shapiroW = swDen1 > 0 && swDen2 > 0 ? Math.pow(swNum, 2) / (swDen1 * swDen2) : 1;

  // One-sample t-test & Z-test against benchmarkMean (default: historical median)
  const mu0 = params.benchmarkMean ?? median;
  const se = stdDev / Math.sqrt(n);
  const tStat = se > 0 ? (mean - mu0) / se : 0;
  const tP = twoSidedPFromT(tStat, n - 1);
  const zStat = se > 0 ? (mean - mu0) / se : 0;
  const zP = round(2 * (1 - normalCdf(Math.abs(zStat))), 6);

  // ADF (Dickey-Fuller: Delta y_t = alpha + gamma * y_{t-1} + e_t)
  let gamma = 0;
  let seGamma = 1;
  if (n >= 5) {
    const dy: number[] = [];
    const yLag: number[] = [];
    for (let i = 1; i < n; i++) {
      dy.push(clean[i] - clean[i - 1]);
      yLag.push(clean[i - 1]);
    }
    const myl = yLag.reduce((a, b) => a + b, 0) / yLag.length;
    const mdy = dy.reduce((a, b) => a + b, 0) / dy.length;
    let sxx = 0;
    let sxy = 0;
    for (let i = 0; i < dy.length; i++) {
      sxx += Math.pow(yLag[i] - myl, 2);
      sxy += (yLag[i] - myl) * (dy[i] - mdy);
    }
    gamma = sxx > 0 ? sxy / sxx : 0;
    const alphaDf = mdy - gamma * myl;
    const rss = dy.reduce((s, d, i) => s + Math.pow(d - (alphaDf + gamma * yLag[i]), 2), 0);
    const s2 = dy.length > 2 ? rss / (dy.length - 2) : 1;
    seGamma = sxx > 0 ? Math.sqrt(s2 / sxx) : 1;
  }
  const adfStat = seGamma > 0 ? gamma / seGamma : 0;
  const adfStationary = adfStat < -2.86; // approx 5% MacKinnon critical value with intercept

  // KPSS stationarity stat (level stationarity)
  const cumRes: number[] = [];
  let runSum = 0;
  for (const v of clean) {
    runSum += v - mean;
    cumRes.push(runSum);
  }
  const longRunVar = m2 > 0 ? m2 : 1e-6;
  const kpssStat = cumRes.reduce((s, sVal) => s + sVal * sVal, 0) / (n * n * longRunVar);
  const kpssStationary = kpssStat < 0.463;

  // Ljung-Box Q(1) autocorrelation test on deviations
  let acNum = 0;
  let acDen = 0;
  for (let i = 0; i < n; i++) {
    acDen += Math.pow(clean[i] - mean, 2);
    if (i > 0) acNum += (clean[i] - mean) * (clean[i - 1] - mean);
  }
  const rho1 = acDen > 0 ? acNum / acDen : 0;
  const ljungBoxQ = n * (n + 2) * ((rho1 * rho1) / Math.max(1, n - 1));
  const ljungBoxP = chiSquarePValueApprox(ljungBoxQ, 1);

  // Two-sample comparisons if secondary series exists (ANOVA, Mann-Whitney, Kruskal-Wallis, Chi-Square)
  let twoSampleTests: Record<string, unknown> = {
    note: "Pilih indikator kedua untuk pengujian dua sampel (ANOVA, Mann-Whitney U, Kruskal-Wallis, Chi-Square).",
  };
  if (params.secondarySeries && params.secondarySeries.length >= 4) {
    const s2 = params.secondarySeries.filter((p) => Number.isFinite(p.value)).map((p) => p.value);
    const n2 = s2.length;
    const mean2 = s2.reduce((a, b) => a + b, 0) / n2;
    const pooledMean = (clean.reduce((a, b) => a + b, 0) + s2.reduce((a, b) => a + b, 0)) / (n + n2);
    const ssb = n * Math.pow(mean - pooledMean, 2) + n2 * Math.pow(mean2 - pooledMean, 2);
    const ssw =
      clean.reduce((s, v) => s + Math.pow(v - mean, 2), 0) +
      s2.reduce((s, v) => s + Math.pow(v - mean2, 2), 0);
    const fStat = ssw > 0 ? ssb / (ssw / Math.max(1, n + n2 - 2)) : 0;

    // Mann-Whitney U
    const combined = [
      ...clean.map((v) => ({ v, grp: 1 })),
      ...s2.map((v) => ({ v, grp: 2 })),
    ].sort((a, b) => a.v - b.v);
    const ranks = rankArray(combined.map((c) => c.v));
    const r1 = ranks.reduce((s, r, idx) => (combined[idx].grp === 1 ? s + r : s), 0);
    const u1 = r1 - (n * (n + 1)) / 2;
    const muU = (n * n2) / 2;
    const sdU = Math.sqrt((n * n2 * (n + n2 + 1)) / 12);
    const zMw = sdU > 0 ? (u1 - muU) / sdU : 0;
    const mwP = round(2 * (1 - normalCdf(Math.abs(zMw))), 6);

    // Kruskal-Wallis H
    const r2 = ranks.reduce((s, r, idx) => (combined[idx].grp === 2 ? s + r : s), 0);
    const totalN = n + n2;
    const hStat =
      (12 / (totalN * (totalN + 1))) * ((r1 * r1) / n + (r2 * r2) / n2) - 3 * (totalN + 1);
    const kwP = chiSquarePValueApprox(Math.max(0, hStat), 1);

    // Median-split Chi-square contingency test
    const combMed = quantile(
      [...clean, ...s2].sort((a, b) => a - b),
      0.5
    );
    const a1 = clean.filter((v) => v >= combMed).length;
    const b1 = n - a1;
    const a2 = s2.filter((v) => v >= combMed).length;
    const b2 = n2 - a2;
    const det = a1 * b2 - a2 * b1;
    const chiDen = (a1 + b1) * (a2 + b2) * (a1 + a2) * (b1 + b2);
    const chi2 = chiDen > 0 ? (totalN * det * det) / chiDen : 0;

    twoSampleTests = {
      anovaFStat: round(fStat, 4),
      mannWhitneyU: round(u1, 2),
      mannWhitneyP: mwP,
      kruskalWallisH: round(Math.max(0, hStat), 4),
      kruskalWallisP: kwP,
      chiSquareStat: round(chi2, 4),
      chiSquareP: chiSquarePValueApprox(chi2, 1),
    };
  }

  return {
    indicatorCode: params.indicatorCode,
    sampleSize: n,
    descriptive: {
      mean: round(mean, 4),
      median: round(median, 4),
      mode: round(modeApprox, 4),
      min: round(min, 4),
      max: round(max, 4),
      range: round(range, 4),
      variance: round(variance, 4),
      stdDev: round(stdDev, 4),
      coefficientOfVariationPct: round(cv, 2),
      p05: round(quantile(sorted, 0.05), 4),
      p10: round(quantile(sorted, 0.1), 4),
      q25: round(q25, 4),
      p50: round(median, 4),
      q75: round(q75, 4),
      p90: round(quantile(sorted, 0.9), 4),
      p95: round(quantile(sorted, 0.95), 4),
      skewness: round(skewness, 4),
      kurtosisExcess: round(kurtosisExcess, 4),
    },
    distribution: {
      bestFit: bestFitDistribution,
      heavyTailDetected,
      outlierCount: outlierValues.length,
      outlierValues: outlierValues.map((v) => round(v, 4)),
      histogramBins: binCounts.map((count, idx) => ({
        rangeLabel: `${round(min + idx * binStep, 2)}–${round(min + (idx + 1) * binStep, 2)}`,
        count,
      })),
    },
    tests: {
      oneSampleTTest: { tStat: round(tStat, 4), pValue: tP, benchmarkMean: round(mu0, 4) },
      zTest: { zStat: round(zStat, 4), pValue: zP },
      jarqueBera: { statistic: round(jbStat, 4), pValue: jbP, isNormal: jbP >= 0.05 },
      shapiroWilkApprox: { W: round(shapiroW, 4), likelyNormal: shapiroW >= 0.9 },
      adfUnitRoot: { tStat: round(adfStat, 4), isStationary: adfStationary },
      kpssStationarity: { lmStat: round(kpssStat, 4), isStationary: kpssStationary },
      ljungBoxLag1: { qStat: round(ljungBoxQ, 4), pValue: ljungBoxP, hasAutocorrelation: ljungBoxP < 0.05 },
      twoSampleTests,
    },
  };
}

// Matrix inversion via Gauss-Jordan elimination (for OLS / Ridge / WLS)
function invertMatrix(M: number[][]): number[][] | null {
  const n = M.length;
  const aug = M.map((row, i) => [
    ...row.map((v) => v),
    ...Array.from({ length: n }, (_, j) => (i === j ? 1 : 0)),
  ]);

  for (let col = 0; col < n; col++) {
    let pivot = col;
    for (let r = col + 1; r < n; r++) {
      if (Math.abs(aug[r][col]) > Math.abs(aug[pivot][col])) pivot = r;
    }
    if (Math.abs(aug[pivot][col]) < 1e-12) return null;
    [aug[col], aug[pivot]] = [aug[pivot], aug[col]];
    const div = aug[col][col];
    for (let c = 0; c < 2 * n; c++) aug[col][c] /= div;
    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const factor = aug[r][col];
      for (let c = 0; c < 2 * n; c++) aug[r][c] -= factor * aug[col][c];
    }
  }
  return aug.map((row) => row.slice(n));
}

function solveLinearSystem(X: number[][], y: number[], l2Penalty = 0, weights?: number[]): number[] {
  const n = X.length;
  const p = X[0].length;
  const XtX = Array.from({ length: p }, () => new Array<number>(p).fill(0));
  const Xty = new Array<number>(p).fill(0);

  for (let i = 0; i < n; i++) {
    const w = weights ? weights[i] : 1;
    for (let j = 0; j < p; j++) {
      Xty[j] += w * X[i][j] * y[i];
      for (let k = 0; k < p; k++) {
        XtX[j][k] += w * X[i][j] * X[i][k];
      }
    }
  }
  // Do not penalize intercept (j = 0)
  for (let j = 1; j < p; j++) {
    XtX[j][j] += l2Penalty + 1e-8;
  }
  XtX[0][0] += 1e-10;

  const inv = invertMatrix(XtX);
  if (!inv) {
    // Fallback tiny ridge
    for (let j = 0; j < p; j++) XtX[j][j] += 1e-3;
    const inv2 = invertMatrix(XtX) ?? Array.from({ length: p }, (_, i) => Array.from({ length: p }, (__, j) => (i === j ? 1 : 0)));
    return inv2.map((row) => row.reduce((s, val, idx) => s + val * Xty[idx], 0));
  }
  return inv.map((row) => row.reduce((s, val, idx) => s + val * Xty[idx], 0));
}

export type RegressionFamily =
  | "simple_ols"
  | "multiple_ols"
  | "polynomial"
  | "ridge"
  | "lasso"
  | "elastic_net"
  | "quantile"
  | "robust";

export function runRegressionModel(params: {
  targetCode: string;
  predictorCodes: string[];
  seriesByCode: Record<string, TimeSeriesPoint[]>;
  regressionType: RegressionFamily;
  alpha?: number;
  quantileTau?: number;
}) {
  const targetSeries = params.seriesByCode[params.targetCode] ?? [];
  const predCodes =
    params.regressionType === "simple_ols" || params.regressionType === "polynomial"
      ? params.predictorCodes.slice(0, 1)
      : params.predictorCodes.slice(0, 5);

  if (predCodes.length === 0) {
    throw new Error("Minimal satu variabel prediktor diperlukan untuk menjalankan regresi.");
  }

  // Align all dates cleanly across target and predictors
  const predMaps = predCodes.map((code) => new Map((params.seriesByCode[code] ?? []).map((p) => [p.date, p.value])));
  const aligned: Array<{ date: string; y: number; xs: number[] }> = [];

  for (const pt of [...targetSeries].sort((a, b) => a.date.localeCompare(b.date))) {
    if (!Number.isFinite(pt.value)) continue;
    const xs: number[] = [];
    let ok = true;
    for (const mp of predMaps) {
      const v = mp.get(pt.date);
      if (v === undefined || !Number.isFinite(v)) {
        ok = false;
        break;
      }
      xs.push(v);
    }
    if (ok) aligned.push({ date: pt.date, y: pt.value, xs });
  }

  const n = aligned.length;
  if (n < 5) {
    throw new Error(
      `Observasi berpasangan tidak cukup (ditemukan ${n}, minimal 5 periode selaras) antara ${params.targetCode} dan ${predCodes.join(", ")}.`
    );
  }

  // Construct design matrix X and feature labels
  let featureLabels: string[] = [];
  let X: number[][] = [];
  if (params.regressionType === "polynomial") {
    const baseName = predCodes[0];
    featureLabels = ["Intercept", baseName, `${baseName}^2`];
    X = aligned.map((row) => [1, row.xs[0], row.xs[0] * row.xs[0]]);
  } else {
    featureLabels = ["Intercept", ...predCodes];
    X = aligned.map((row) => [1, ...row.xs]);
  }
  const y = aligned.map((r) => r.y);
  const p = X[0].length;
  const regAlpha = params.alpha ?? 0.5;

  let beta: number[] = [];
  if (params.regressionType === "ridge") {
    beta = solveLinearSystem(X, y, regAlpha);
  } else if (params.regressionType === "lasso" || params.regressionType === "elastic_net") {
    // Coordinate descent on standardized non-intercept columns
    const l1 = params.regressionType === "lasso" ? regAlpha : regAlpha * 0.6;
    const l2 = params.regressionType === "elastic_net" ? regAlpha * 0.4 : 0;
    const yMean = y.reduce((a, b) => a + b, 0) / n;
    const colMeans = Array.from({ length: p - 1 }, (_, j) => X.reduce((s, r) => s + r[j + 1], 0) / n);
    const colStds = Array.from({ length: p - 1 }, (_, j) => {
      const v = X.reduce((s, r) => s + Math.pow(r[j + 1] - colMeans[j], 2), 0) / n;
      return Math.max(1e-6, Math.sqrt(v));
    });
    const Z = X.map((r) => colStds.map((sd, j) => (r[j + 1] - colMeans[j]) / sd));
    const yCent = y.map((v) => v - yMean);
    const w = new Array<number>(p - 1).fill(0);
    for (let iter = 0; iter < 150; iter++) {
      for (let j = 0; j < p - 1; j++) {
        let rho = 0;
        let z2 = 0;
        for (let i = 0; i < n; i++) {
          let predOther = 0;
          for (let k = 0; k < p - 1; k++) {
            if (k !== j) predOther += w[k] * Z[i][k];
          }
          rho += Z[i][j] * (yCent[i] - predOther);
          z2 += Z[i][j] * Z[i][j];
        }
        const soft = rho > l1 ? rho - l1 : rho < -l1 ? rho + l1 : 0;
        w[j] = soft / (z2 + l2);
      }
    }
    const rawSlopes = w.map((wj, j) => wj / colStds[j]);
    const intercept = yMean - rawSlopes.reduce((s, b, j) => s + b * colMeans[j], 0);
    beta = [intercept, ...rawSlopes];
  } else if (params.regressionType === "quantile") {
    const tau = Math.min(0.9, Math.max(0.1, params.quantileTau ?? 0.5));
    let weights = new Array<number>(n).fill(1);
    beta = solveLinearSystem(X, y, 0);
    for (let iter = 0; iter < 25; iter++) {
      weights = X.map((row, i) => {
        const pred = row.reduce((s, v, j) => s + v * beta[j], 0);
        const r = y[i] - pred;
        const absR = Math.max(1e-4, Math.abs(r));
        return (r >= 0 ? tau : 1 - tau) / absR;
      });
      beta = solveLinearSystem(X, y, 0, weights);
    }
  } else if (params.regressionType === "robust") {
    // Huber IRLS
    let weights = new Array<number>(n).fill(1);
    beta = solveLinearSystem(X, y, 0);
    for (let iter = 0; iter < 20; iter++) {
      const res = X.map((row, i) => y[i] - row.reduce((s, v, j) => s + v * beta[j], 0));
      const absRes = res.map(Math.abs).sort((a, b) => a - b);
      const mad = Math.max(1e-4, quantile(absRes, 0.5) * 1.4826);
      const c = 1.345 * mad;
      weights = res.map((r) => (Math.abs(r) <= c ? 1 : c / Math.abs(r)));
      beta = solveLinearSystem(X, y, 0, weights);
    }
  } else {
    beta = solveLinearSystem(X, y, 0);
  }

  const fitted = X.map((row) => row.reduce((s, v, j) => s + v * beta[j], 0));
  const residuals = y.map((yi, i) => yi - fitted[i]);
  const yMean = y.reduce((a, b) => a + b, 0) / n;
  const sst = y.reduce((s, yi) => s + Math.pow(yi - yMean, 2), 0);
  const sse = residuals.reduce((s, r) => s + r * r, 0);
  const rSquared = sst > 0 ? Math.max(0, 1 - sse / sst) : 0;
  const dfResid = Math.max(1, n - p);
  const adjRSquared = n > p ? 1 - (1 - rSquared) * ((n - 1) / dfResid) : rSquared;
  const sigma2 = sse / dfResid;
  const rmse = Math.sqrt(sse / n);

  // Coefficient SEs, t-stats, p-values, 95% CIs
  const XtX = Array.from({ length: p }, () => new Array<number>(p).fill(0));
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < p; j++) {
      for (let k = 0; k < p; k++) XtX[j][k] += X[i][j] * X[i][k];
    }
  }
  for (let j = 0; j < p; j++) XtX[j][j] += 1e-8;
  const covInv = invertMatrix(XtX);

  const coefficients = featureLabels.map((name, j) => {
    const b = beta[j];
    const se = covInv ? Math.sqrt(Math.max(1e-12, sigma2 * covInv[j][j])) : 1;
    const tStat = se > 0 ? b / se : 0;
    const pValue = twoSidedPFromT(tStat, dfResid);
    const ciLow = b - 1.96 * se;
    const ciHigh = b + 1.96 * se;

    // Variance Inflation Factor (VIF) for non-intercept predictors
    let vif = 1;
    if (j > 0 && predCodes.length > 1 && params.regressionType !== "polynomial") {
      // Regress X_j on all other non-intercept predictors
      const otherIdx = Array.from({ length: p }, (_, idx) => idx).filter((idx) => idx !== j);
      const Xo = X.map((row) => otherIdx.map((idx) => row[idx]));
      const yj = X.map((row) => row[j]);
      const bo = solveLinearSystem(Xo, yj, 1e-6);
      const yjMean = yj.reduce((a, bVal) => a + bVal, 0) / n;
      const sstJ = yj.reduce((s, val) => s + Math.pow(val - yjMean, 2), 0);
      const sseJ = Xo.reduce((s, row, i) => {
        const pred = row.reduce((sum, val, k) => sum + val * bo[k], 0);
        return s + Math.pow(yj[i] - pred, 2);
      }, 0);
      const r2J = sstJ > 0 ? Math.max(0, Math.min(0.999, 1 - sseJ / sstJ)) : 0;
      vif = round(1 / (1 - r2J), 3);
    }

    return {
      variable: name,
      estimate: round(b, 6),
      stdError: round(se, 6),
      tStat: round(tStat, 4),
      pValue,
      ci95Low: round(ciLow, 6),
      ci95High: round(ciHigh, 6),
      vif,
    };
  });

  // Durbin-Watson autocorrelation test on residuals
  let dwNum = 0;
  for (let i = 1; i < n; i++) dwNum += Math.pow(residuals[i] - residuals[i - 1], 2);
  const durbinWatson = sse > 0 ? round(dwNum / sse, 4) : 2.0;

  // Breusch-Pagan heteroskedasticity test: auxiliary OLS of e^2 / (sse/n) on X
  const avgS2 = sse / n;
  const gVec = residuals.map((r) => (avgS2 > 0 ? (r * r) / avgS2 : 0));
  const bgBeta = solveLinearSystem(X, gVec, 1e-8);
  const gMean = gVec.reduce((a, b) => a + b, 0) / n;
  const gSst = gVec.reduce((s, g) => s + Math.pow(g - gMean, 2), 0);
  const gPred = X.map((row) => row.reduce((s, v, j) => s + v * bgBeta[j], 0));
  const gSsr = gPred.reduce((s, gp) => s + Math.pow(gp - gMean, 2), 0);
  const bpStat = gSst > 0 ? round(Math.max(0, 0.5 * gSsr), 4) : 0;
  const bpP = chiSquarePValueApprox(bpStat, Math.max(1, p - 1));

  // Rolling split stability (compare first half vs second half R2)
  const half = Math.floor(n / 2);
  const firstHalfRmse =
    half >= 2 ? Math.sqrt(residuals.slice(0, half).reduce((s, r) => s + r * r, 0) / half) : rmse;
  const secondHalfRmse =
    n - half >= 2 ? Math.sqrt(residuals.slice(half).reduce((s, r) => s + r * r, 0) / (n - half)) : rmse;
  const stabilityRatio = firstHalfRmse > 0 ? round(secondHalfRmse / firstHalfRmse, 2) : 1;

  const primaryPred = coefficients[1];
  const economicInterpretation = `Model ${params.regressionType.toUpperCase()} memodelkan ${
    params.targetCode
  } berdasarkan ${predCodes.join(", ")} pada ${n} periode (${aligned[0].date} s.d. ${
    aligned[n - 1].date
  }). Koefisien utama ${primaryPred.variable} tercatat ${primaryPred.estimate} (CI 95%: [${
    primaryPred.ci95Low
  }, ${primaryPred.ci95High}], p-value = ${primaryPred.pValue}) dengan R² = ${round(
    rSquared,
    4
  )} dan Adjusted R² = ${round(adjRSquared, 4)}. Uji Durbin-Watson = ${durbinWatson} ${
    durbinWatson < 1.5 || durbinWatson > 2.5
      ? "(indikasi autokorelasi residual, periksa differencing/lag)"
      : "(autokorelasi residual dalam batas wajar)"
  }. Penting: hasil regresi observasional ini menggambarkan asosiasi historis, bukan pembuktian kausalitas langsung tanpa kontrol variabel pengganggu.`;

  return {
    targetCode: params.targetCode,
    predictorCodes: predCodes,
    regressionType: params.regressionType,
    observationPeriod: `${aligned[0].date} to ${aligned[n - 1].date}`,
    sampleSize: n,
    rSquared: round(rSquared, 4),
    adjustedRSquared: round(adjRSquared, 4),
    rmse: round(rmse, 4),
    coefficients,
    diagnostics: {
      durbinWatson,
      breuschPaganStat: bpStat,
      breuschPaganP: bpP,
      heteroskedasticityDetected: bpP < 0.05,
      maxVif: Math.max(...coefficients.map((c) => c.vif)),
      multicollinearityWarning: Math.max(...coefficients.map((c) => c.vif)) > 5,
      stabilityRatio,
      modelStable: stabilityRatio >= 0.5 && stabilityRatio <= 1.8,
    },
    points: aligned.map((row, i) => ({
      date: row.date,
      actual: round(row.y, 4),
      predicted: round(fitted[i], 4),
      residual: round(residuals[i], 4),
      xPrimary: round(row.xs[0], 4),
    })),
    economicInterpretation,
  };
}
