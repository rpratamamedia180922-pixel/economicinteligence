export interface CalculationResult<T = number | number[] | string> {
  formulaName: string;
  formulaExpression: string;
  inputs: Record<string, unknown>;
  unit: string;
  period: string;
  output: T;
  methodology: string;
  version: string;
  validationStatus: "validated" | "insufficient_data" | "warning";
}

const VERSION = "1.0.0";

function round(val: number, decimals = 6): number {
  const factor = Math.pow(10, decimals);
  return Math.round((val + Number.EPSILON) * factor) / factor;
}

export function calcInflationYoY(
  currentIndex: number,
  priorYearIndex: number,
  period: string
): CalculationResult<number> {
  if (!Number.isFinite(currentIndex) || !Number.isFinite(priorYearIndex) || priorYearIndex <= 0) {
    return {
      formulaName: "Inflation YoY",
      formulaExpression: "((CPI_t / CPI_{t-12}) - 1) * 100",
      inputs: { currentIndex, priorYearIndex },
      unit: "%",
      period,
      output: 0,
      methodology: "Year-over-Year Price Index Percentage Change",
      version: VERSION,
      validationStatus: "insufficient_data",
    };
  }
  const output = round(((currentIndex / priorYearIndex) - 1) * 100, 4);
  return {
    formulaName: "Inflation YoY",
    formulaExpression: "((CPI_t / CPI_{t-12}) - 1) * 100",
    inputs: { currentIndex, priorYearIndex },
    unit: "%",
    period,
    output,
    methodology: "Year-over-Year Price Index Percentage Change",
    version: VERSION,
    validationStatus: "validated",
  };
}

export function calcInflationMoM(
  currentIndex: number,
  priorMonthIndex: number,
  period: string
): CalculationResult<number> {
  if (!Number.isFinite(currentIndex) || !Number.isFinite(priorMonthIndex) || priorMonthIndex <= 0) {
    return {
      formulaName: "Inflation MoM",
      formulaExpression: "((CPI_t / CPI_{t-1}) - 1) * 100",
      inputs: { currentIndex, priorMonthIndex },
      unit: "%",
      period,
      output: 0,
      methodology: "Month-over-Month Price Index Percentage Change",
      version: VERSION,
      validationStatus: "insufficient_data",
    };
  }
  return {
    formulaName: "Inflation MoM",
    formulaExpression: "((CPI_t / CPI_{t-1}) - 1) * 100",
    inputs: { currentIndex, priorMonthIndex },
    unit: "%",
    period,
    output: round(((currentIndex / priorMonthIndex) - 1) * 100, 4),
    methodology: "Month-over-Month Price Index Percentage Change",
    version: VERSION,
    validationStatus: "validated",
  };
}

export function calcGdpGrowth(
  currentGdp: number,
  previousGdp: number,
  period: string
): CalculationResult<number> {
  if (!Number.isFinite(currentGdp) || !Number.isFinite(previousGdp) || previousGdp <= 0) {
    return {
      formulaName: "GDP Growth",
      formulaExpression: "((GDP_t - GDP_{t-1}) / GDP_{t-1}) * 100",
      inputs: { currentGdp, previousGdp },
      unit: "%",
      period,
      output: 0,
      methodology: "Constant-Price Real GDP Growth Rate",
      version: VERSION,
      validationStatus: "insufficient_data",
    };
  }
  return {
    formulaName: "GDP Growth",
    formulaExpression: "((GDP_t - GDP_{t-1}) / GDP_{t-1}) * 100",
    inputs: { currentGdp, previousGdp },
    unit: "%",
    period,
    output: round(((currentGdp - previousGdp) / previousGdp) * 100, 4),
    methodology: "Constant-Price Real GDP Growth Rate",
    version: VERSION,
    validationStatus: "validated",
  };
}

export function calcRealInterestRate(
  nominalRatePct: number,
  inflationPct: number,
  period: string
): CalculationResult<number> {
  const i = nominalRatePct / 100;
  const pi = inflationPct / 100;
  if (1 + pi <= 0) {
    return {
      formulaName: "Real Interest Rate (Fisher Exact)",
      formulaExpression: "(((1 + i) / (1 + pi)) - 1) * 100",
      inputs: { nominalRatePct, inflationPct },
      unit: "%",
      period,
      output: 0,
      methodology: "Exact Fisher Equation",
      version: VERSION,
      validationStatus: "insufficient_data",
    };
  }
  const realRate = (((1 + i) / (1 + pi)) - 1) * 100;
  return {
    formulaName: "Real Interest Rate (Fisher Exact)",
    formulaExpression: "(((1 + i) / (1 + pi)) - 1) * 100",
    inputs: { nominalRatePct, inflationPct },
    unit: "%",
    period,
    output: round(realRate, 4),
    methodology: "Exact Fisher Equation",
    version: VERSION,
    validationStatus: "validated",
  };
}

export function calcFxReturn(
  currentRate: number,
  previousRate: number,
  period: string
): CalculationResult<number> {
  if (previousRate <= 0) {
    return {
      formulaName: "FX Return",
      formulaExpression: "((S_t / S_{t-1}) - 1) * 100",
      inputs: { currentRate, previousRate },
      unit: "%",
      period,
      output: 0,
      methodology: "Spot Exchange Rate Simple Period Return (Positive = Base Depreciation vs Quote)",
      version: VERSION,
      validationStatus: "insufficient_data",
    };
  }
  return {
    formulaName: "FX Return",
    formulaExpression: "((S_t / S_{t-1}) - 1) * 100",
    inputs: { currentRate, previousRate },
    unit: "%",
    period,
    output: round(((currentRate / previousRate) - 1) * 100, 4),
    methodology: "Spot Exchange Rate Simple Period Return",
    version: VERSION,
    validationStatus: "validated",
  };
}

export function calcAnnualizedVolatility(
  values: number[],
  periodsPerYear = 12,
  period = "rolling"
): CalculationResult<number> {
  if (values.length < 3) {
    return {
      formulaName: "Annualized Volatility",
      formulaExpression: "std(r_t) * sqrt(periodsPerYear) * 100",
      inputs: { observationCount: values.length, periodsPerYear },
      unit: "%",
      period,
      output: 0,
      methodology: "Sample Standard Deviation of Log Returns Annualized",
      version: VERSION,
      validationStatus: "insufficient_data",
    };
  }
  const returns: number[] = [];
  for (let i = 1; i < values.length; i++) {
    if (values[i - 1] > 0 && values[i] > 0) {
      returns.push(Math.log(values[i] / values[i - 1]));
    }
  }
  if (returns.length < 2) {
    return {
      formulaName: "Annualized Volatility",
      formulaExpression: "std(ln(P_t / P_{t-1})) * sqrt(periodsPerYear) * 100",
      inputs: { observationCount: values.length, periodsPerYear },
      unit: "%",
      period,
      output: 0,
      methodology: "Sample Standard Deviation of Log Returns Annualized",
      version: VERSION,
      validationStatus: "insufficient_data",
    };
  }
  const mean = returns.reduce((a, b) => a + b, 0) / returns.length;
  const variance =
    returns.reduce((sum, r) => sum + Math.pow(r - mean, 2), 0) / (returns.length - 1);
  const vol = Math.sqrt(variance) * Math.sqrt(periodsPerYear) * 100;
  return {
    formulaName: "Annualized Volatility",
    formulaExpression: "std(ln(P_t / P_{t-1})) * sqrt(periodsPerYear) * 100",
    inputs: { returnCount: returns.length, periodsPerYear },
    unit: "%",
    period,
    output: round(vol, 4),
    methodology: "Sample Standard Deviation of Log Returns Annualized",
    version: VERSION,
    validationStatus: "validated",
  };
}

export function calcPearsonCorrelation(
  seriesA: number[],
  seriesB: number[],
  period = "aligned"
): CalculationResult<number> {
  const n = Math.min(seriesA.length, seriesB.length);
  if (n < 3) {
    return {
      formulaName: "Pearson Correlation",
      formulaExpression: "cov(X, Y) / (std(X) * std(Y))",
      inputs: { n },
      unit: "coefficient",
      period,
      output: 0,
      methodology: "Pearson Product-Moment Correlation Coefficient",
      version: VERSION,
      validationStatus: "insufficient_data",
    };
  }
  const a = seriesA.slice(-n);
  const b = seriesB.slice(-n);
  const meanA = a.reduce((s, v) => s + v, 0) / n;
  const meanB = b.reduce((s, v) => s + v, 0) / n;
  let num = 0;
  let denA = 0;
  let denB = 0;
  for (let i = 0; i < n; i++) {
    const da = a[i] - meanA;
    const db = b[i] - meanB;
    num += da * db;
    denA += da * da;
    denB += db * db;
  }
  const denom = Math.sqrt(denA * denB);
  const corr = denom === 0 ? 0 : num / denom;
  return {
    formulaName: "Pearson Correlation",
    formulaExpression: "cov(X, Y) / (std(X) * std(Y))",
    inputs: { n },
    unit: "coefficient",
    period,
    output: round(Math.max(-1, Math.min(1, corr)), 4),
    methodology: "Pearson Product-Moment Correlation Coefficient",
    version: VERSION,
    validationStatus: "validated",
  };
}

export function calcMovingAverage(
  series: number[],
  window = 3,
  period = "series"
): CalculationResult<number[]> {
  if (series.length === 0 || window < 1) {
    return {
      formulaName: "Simple Moving Average",
      formulaExpression: "(1/k) * sum_{i=0}^{k-1} x_{t-i}",
      inputs: { length: series.length, window },
      unit: "index",
      period,
      output: [],
      methodology: "Trailing Window Arithmetic Mean",
      version: VERSION,
      validationStatus: "insufficient_data",
    };
  }
  const out = series.map((_, idx) => {
    const start = Math.max(0, idx - window + 1);
    const slice = series.slice(start, idx + 1);
    return round(slice.reduce((a, b) => a + b, 0) / slice.length, 4);
  });
  return {
    formulaName: "Simple Moving Average",
    formulaExpression: "(1/k) * sum_{i=0}^{k-1} x_{t-i}",
    inputs: { length: series.length, window },
    unit: "index",
    period,
    output: out,
    methodology: "Trailing Window Arithmetic Mean",
    version: VERSION,
    validationStatus: "validated",
  };
}

export function calcRollingStdDev(
  series: number[],
  window = 6,
  period = "series"
): CalculationResult<number[]> {
  if (series.length < 2 || window < 2) {
    return {
      formulaName: "Rolling Standard Deviation",
      formulaExpression: "sqrt((1/(k-1)) * sum (x_i - mean)^2)",
      inputs: { length: series.length, window },
      unit: "units",
      period,
      output: [],
      methodology: "Trailing Sample Standard Deviation",
      version: VERSION,
      validationStatus: "insufficient_data",
    };
  }
  const out = series.map((_, idx) => {
    const start = Math.max(0, idx - window + 1);
    const slice = series.slice(start, idx + 1);
    if (slice.length < 2) return 0;
    const mean = slice.reduce((a, b) => a + b, 0) / slice.length;
    const variance = slice.reduce((s, v) => s + Math.pow(v - mean, 2), 0) / (slice.length - 1);
    return round(Math.sqrt(variance), 4);
  });
  return {
    formulaName: "Rolling Standard Deviation",
    formulaExpression: "sqrt((1/(k-1)) * sum (x_i - mean)^2)",
    inputs: { length: series.length, window },
    unit: "units",
    period,
    output: out,
    methodology: "Trailing Sample Standard Deviation",
    version: VERSION,
    validationStatus: "validated",
  };
}

export function calcIndexNormalization(
  series: number[],
  basePos = 0,
  baseIndex = 100,
  period = "series"
): CalculationResult<number[]> {
  const baseVal = series[basePos];
  if (!Number.isFinite(baseVal) || baseVal === 0) {
    return {
      formulaName: "Index Normalization",
      formulaExpression: "(x_t / x_base) * baseIndex",
      inputs: { basePos, baseIndex },
      unit: "index",
      period,
      output: [],
      methodology: "Base-Period Rebased Index",
      version: VERSION,
      validationStatus: "insufficient_data",
    };
  }
  return {
    formulaName: "Index Normalization",
    formulaExpression: "(x_t / x_base) * baseIndex",
    inputs: { baseVal, baseIndex },
    unit: "index",
    period,
    output: series.map((v) => round((v / baseVal) * baseIndex, 4)),
    methodology: "Base-Period Rebased Index",
    version: VERSION,
    validationStatus: "validated",
  };
}

export function calcEconomicSurprise(
  actual: number,
  consensus: number,
  period: string
): CalculationResult<number> {
  return {
    formulaName: "Economic Surprise",
    formulaExpression: "Actual_t - Consensus_t",
    inputs: { actual, consensus },
    unit: "pp / units",
    period,
    output: round(actual - consensus, 4),
    methodology: "Actual vs Institutional Consensus Deviation",
    version: VERSION,
    validationStatus: "validated",
  };
}

export function classifyEconomicRegime(
  gdpGrowthPct: number,
  inflationPct: number,
  period: string,
  targetGdp = 5.0,
  targetInflation = 3.0
): CalculationResult<string> {
  let regime = "Balanced Expansion";
  if (gdpGrowthPct >= targetGdp && inflationPct <= targetInflation + 0.5) {
    regime = "Goldilocks Expansion";
  } else if (gdpGrowthPct >= targetGdp && inflationPct > targetInflation + 0.5) {
    regime = "Overheating / Reflation";
  } else if (gdpGrowthPct < targetGdp && inflationPct > targetInflation + 0.5) {
    regime = "Stagflation Pressure";
  } else if (gdpGrowthPct < 2.0 && inflationPct < 1.5) {
    regime = "Deflationary Slowdown";
  } else {
    regime = "Moderate Moderation";
  }
  return {
    formulaName: "Economic Regime Classification",
    formulaExpression: "Quadrant(GDP vs Target, CPI vs Target)",
    inputs: { gdpGrowthPct, inflationPct, targetGdp, targetInflation },
    unit: "regime",
    period,
    output: regime,
    methodology: "4-Quadrant Growth-Inflation Macro Regime Matrix",
    version: VERSION,
    validationStatus: "validated",
  };
}

export function calcCompanyInflationIndex(
  components: Array<{ name: string; weightPct: number; inflationPct: number }>,
  period: string
): CalculationResult<number> {
  const totalWeight = components.reduce((s, c) => s + c.weightPct, 0);
  if (components.length === 0 || totalWeight <= 0) {
    return {
      formulaName: "Company Inflation Index",
      formulaExpression: "sum(w_i * pi_i) / sum(w_i)",
      inputs: { components },
      unit: "%",
      period,
      output: 0,
      methodology: "Cost-Structure Weighted Corporate Inflation Basket",
      version: VERSION,
      validationStatus: "insufficient_data",
    };
  }
  const weighted = components.reduce((s, c) => s + (c.weightPct * c.inflationPct), 0) / totalWeight;
  return {
    formulaName: "Company Inflation Index",
    formulaExpression: "sum(w_i * pi_i) / sum(w_i)",
    inputs: { components, totalWeight },
    unit: "%",
    period,
    output: round(weighted, 4),
    methodology: "Cost-Structure Weighted Corporate Inflation Basket",
    version: VERSION,
    validationStatus: "validated",
  };
}

export function calcSensitivityAndElasticity(
  pctChangeTarget: number,
  pctChangeDriver: number,
  period: string
): CalculationResult<number> {
  if (pctChangeDriver === 0) {
    return {
      formulaName: "Arc Elasticity",
      formulaExpression: "%Delta Target / %Delta Driver",
      inputs: { pctChangeTarget, pctChangeDriver },
      unit: "elasticity",
      period,
      output: 0,
      methodology: "Point/Arc Driver Elasticity Coefficient",
      version: VERSION,
      validationStatus: "insufficient_data",
    };
  }
  return {
    formulaName: "Arc Elasticity",
    formulaExpression: "%Delta Target / %Delta Driver",
    inputs: { pctChangeTarget, pctChangeDriver },
    unit: "elasticity",
    period,
    output: round(pctChangeTarget / pctChangeDriver, 4),
    methodology: "Point/Arc Driver Elasticity Coefficient",
    version: VERSION,
    validationStatus: "validated",
  };
}
