import { calcPearsonCorrelation } from "./economicCalculations.ts";

export interface SeriesPoint {
  date: string;
  value: number;
}

export interface TransmissionNode {
  id: string;
  label: string;
  category: string;
  latestValue: number | null;
  unit: string;
}

export interface TransmissionEdge {
  source: string;
  target: string;
  correlation: number;
  absCorrelation: number;
  bestLagMonths: number;
  sampleSize: number;
  direction: "positive" | "negative";
  interpretation: string;
}

export interface RegimeMatrixResult {
  countryCode: string;
  growthRate: number | null;
  inflationRate: number | null;
  growthMomentum: number;
  inflationMomentum: number;
  regime: "Expansion (Goldilocks)" | "Reflation / Overheating" | "Stagflation Risk" | "Disinflationary Slowdown";
  quadrantX: number;
  quadrantY: number;
  methodologyNote: string;
  provenance: "model_derived";
}

export interface RecessionProbabilityResult {
  countryCode: string;
  probabilityPct: number;
  riskBand: "Low" | "Moderate" | "Elevated" | "High";
  inputs: {
    yieldCurveSlopeBps: number | null;
    pmiLevel: number | null;
    gdpMomentumPp: number | null;
    creditGrowthYoy: number | null;
    epuLevel: number | null;
  };
  contributions: Array<{ factor: string; score: number; weight: number; note: string }>;
  methodologyNote: string;
  provenance: "proxy";
}

export interface TaylorRuleResult {
  neutralRealRate: number;
  targetInflation: number;
  actualInflation: number;
  outputGapPct: number;
  inflationWeight: number;
  outputWeight: number;
  impliedPolicyRate: number;
  actualPolicyRate: number;
  policyGapBps: number;
  stance: "Restrictive" | "Neutral" | "Accommodative";
  formula: string;
  provenance: "model_derived";
}

export interface DsaProjectionPoint {
  year: number;
  baselineDebtGdp: number;
  stressDebtGdp: number;
  consolidationDebtGdp: number;
  rMinusG: number;
}

export interface DsaResult {
  initialDebtGdp: number;
  nominalInterestRatePct: number;
  nominalGdpGrowthPct: number;
  primaryBalancePctGdp: number;
  rMinusG: number;
  stabilizingPrimaryBalancePctGdp: number;
  fiscalAdjustmentGapPp: number;
  riskRating: "Sustainable" | "Watch" | "Vulnerable";
  projections: DsaProjectionPoint[];
  sensitivityMatrix: {
    rMinusGValues: number[];
    primaryBalances: number[];
    terminalDebtMatrix: number[][];
  };
  formula: string;
  provenance: "model_derived";
}

export interface MacroShockInput {
  preset: "baseline" | "bull" | "bear" | "stagflation" | "custom";
  gdpShockPp: number;
  inflationShockPp: number;
  rateShockBps: number;
  fxShockPct: number;
  commodityShockPct: number;
  fiscalPrimaryShockPp: number;
  horizonMonths: number;
}

export interface MacroShockSimulationResult {
  preset: MacroShockInput["preset"];
  horizonMonths: number;
  baseline: {
    gdpYoy: number;
    cpiYoy: number;
    biRate: number;
    usdIdr: number;
    sbn10y: number;
    debtGdp: number;
  };
  projected: {
    gdpYoy: number;
    cpiYoy: number;
    biRate: number;
    usdIdr: number;
    sbn10y: number;
    debtGdp: number;
  };
  deltas: Array<{
    indicator: string;
    baseline: number;
    shocked: number;
    delta: number;
    unit: string;
    confidence80: [number, number];
  }>;
  assumptions: string[];
  methodologyNote: string;
  provenance: "model_derived";
}

export interface CrossAssetSensitivityRow {
  assetCode: string;
  assetName: string;
  unit: string;
  latestValue: number | null;
  corrToFx: number | null;
  corrToBiRate: number | null;
  corrToCpi: number | null;
  corrToBrent: number | null;
  corrToUst10y: number | null;
  sampleSize: number;
}

function alignByDate(a: SeriesPoint[], b: SeriesPoint[]): { x: number[]; y: number[]; dates: string[] } {
  const mapB = new Map(b.map((p) => [p.date, p.value]));
  const x: number[] = [];
  const y: number[] = [];
  const dates: string[] = [];
  for (const pt of a) {
    const yb = mapB.get(pt.date);
    if (yb !== undefined && Number.isFinite(pt.value) && Number.isFinite(yb)) {
      x.push(pt.value);
      y.push(yb);
      dates.push(pt.date);
    }
  }
  return { x, y, dates };
}

function toDiffs(values: number[]): number[] {
  const out: number[] = [];
  for (let i = 1; i < values.length; i++) {
    out.push(values[i] - values[i - 1]);
  }
  return out;
}

function safeCorr(a: SeriesPoint[] | undefined, b: SeriesPoint[] | undefined): { r: number | null; n: number } {
  if (!a?.length || !b?.length) return { r: null, n: 0 };
  const aligned = alignByDate(a, b);
  if (aligned.x.length < 6) return { r: null, n: aligned.x.length };
  const r = calcPearsonCorrelation(aligned.x, aligned.y).output;
  return { r: Number.isFinite(r) ? Number(r.toFixed(3)) : null, n: aligned.x.length };
}

function latestOf(series: SeriesPoint[] | undefined): number | null {
  if (!series?.length) return null;
  return series[series.length - 1].value;
}

function momentumOf(series: SeriesPoint[] | undefined, lookback = 3): number {
  if (!series || series.length <= lookback) return 0;
  const last = series[series.length - 1].value;
  const prev = series[series.length - 1 - lookback].value;
  return Number((last - prev).toFixed(3));
}

function round(v: number, digits = 2): number {
  const factor = 10 ** digits;
  return Math.round(v * factor) / factor;
}

/**
 * Builds an empirical Economic Transmission Graph using lagged Pearson correlations
 * on first differences (or levels when short). Clearly labeled as statistical association, NOT causality.
 */
export function buildEconomicTransmissionGraph(params: {
  seriesByCode: Record<string, SeriesPoint[]>;
  metaByCode: Record<string, { name: string; category: string; unit: string }>;
  focusCodes?: string[];
  minAbsCorrelation?: number;
}): {
  nodes: TransmissionNode[];
  edges: TransmissionEdge[];
  disclaimer: string;
} {
  const { seriesByCode, metaByCode, minAbsCorrelation = 0.28 } = params;
  const defaultCodes = [
    "IDN_GDP_YOY",
    "IDN_CPI_YOY",
    "IDN_PPI_YOY",
    "IDN_BI_RATE",
    "IDN_SBN_10Y",
    "FX_USD_IDR",
    "CMDTY_BRENT",
    "CMDTY_CPO",
    "IDN_PMI_MFG",
    "IDN_CREDIT_GROWTH",
    "IDN_TRADE_BALANCE_USD",
    "USA_FED_RATE",
    "USA_UST_10Y",
    "IDN_IDX_COMPOSITE",
  ];
  const candidateCodes = (params.focusCodes ?? defaultCodes).filter(
    (c) => (seriesByCode[c]?.length ?? 0) >= 6
  );

  const nodes: TransmissionNode[] = candidateCodes.map((code) => ({
    id: code,
    label: metaByCode[code]?.name ?? code,
    category: metaByCode[code]?.category ?? "macro",
    latestValue: latestOf(seriesByCode[code]),
    unit: metaByCode[code]?.unit ?? "",
  }));

  const edges: TransmissionEdge[] = [];
  for (let i = 0; i < candidateCodes.length; i++) {
    for (let j = i + 1; j < candidateCodes.length; j++) {
      const codeA = candidateCodes[i];
      const codeB = candidateCodes[j];
      const aligned = alignByDate(seriesByCode[codeA], seriesByCode[codeB]);
      if (aligned.x.length < 8) continue;

      let bestR = 0;
      let bestLag = 0;
      let bestN = 0;
      for (const lag of [-2, -1, 0, 1, 2]) {
        let sx: number[] = [];
        let sy: number[] = [];
        if (lag === 0) {
          sx = aligned.x;
          sy = aligned.y;
        } else if (lag > 0) {
          sx = aligned.x.slice(0, aligned.x.length - lag);
          sy = aligned.y.slice(lag);
        } else {
          const k = Math.abs(lag);
          sx = aligned.x.slice(k);
          sy = aligned.y.slice(0, aligned.y.length - k);
        }
        const dx = toDiffs(sx);
        const dy = toDiffs(sy);
        if (dx.length < 6) continue;
        const r = calcPearsonCorrelation(dx, dy).output;
        if (Number.isFinite(r) && Math.abs(r) > Math.abs(bestR)) {
          bestR = r;
          bestLag = lag;
          bestN = dx.length;
        }
      }

      if (Math.abs(bestR) >= minAbsCorrelation) {
        const source = bestLag < 0 ? codeB : codeA;
        const target = bestLag < 0 ? codeA : codeB;
        const lagAbs = Math.abs(bestLag);
        edges.push({
          source,
          target,
          correlation: round(bestR, 3),
          absCorrelation: round(Math.abs(bestR), 3),
          bestLagMonths: lagAbs,
          sampleSize: bestN,
          direction: bestR >= 0 ? "positive" : "negative",
          interpretation:
            lagAbs === 0
              ? `Ko-gerakan kontemporer (${bestR >= 0 ? "searah" : "berlawanan"}, r=${round(bestR, 2)})`
              : `Asosiasi lead-lag ${lagAbs} periode (r=${round(bestR, 2)}, bukan bukti kausalitas)`,
        });
      }
    }
  }

  edges.sort((a, b) => b.absCorrelation - a.absCorrelation);

  return {
    nodes,
    edges: edges.slice(0, 32),
    disclaimer:
      "Korelasi perubahan (first-difference) dengan lag -2 s.d. +2 menunjukkan asosiasi statistik historis, BUKAN bukti kausalitas struktural.",
  };
}

/**
 * Growth-Inflation Regime Matrix based on momentum & threshold anchors.
 */
export function computeGrowthInflationRegime(params: {
  countryCode?: string;
  gdpSeries?: SeriesPoint[];
  cpiSeries?: SeriesPoint[];
  targetGrowth?: number;
  targetInflation?: number;
}): RegimeMatrixResult {
  const countryCode = params.countryCode ?? "IDN";
  const targetG = params.targetGrowth ?? 5.0;
  const targetC = params.targetInflation ?? 2.5;
  const gVal = latestOf(params.gdpSeries);
  const cVal = latestOf(params.cpiSeries);
  const gMom = momentumOf(params.gdpSeries, 2);
  const cMom = momentumOf(params.cpiSeries, 3);

  const growthScore = gVal !== null ? gVal - targetG + gMom * 0.5 : gMom;
  const inflationScore = cVal !== null ? cVal - targetC + cMom * 0.5 : cMom;

  let regime: RegimeMatrixResult["regime"] = "Expansion (Goldilocks)";
  if (growthScore >= 0 && inflationScore <= 0.35) {
    regime = "Expansion (Goldilocks)";
  } else if (growthScore >= 0 && inflationScore > 0.35) {
    regime = "Reflation / Overheating";
  } else if (growthScore < 0 && inflationScore > 0.35) {
    regime = "Stagflation Risk";
  } else {
    regime = "Disinflationary Slowdown";
  }

  return {
    countryCode,
    growthRate: gVal !== null ? round(gVal, 2) : null,
    inflationRate: cVal !== null ? round(cVal, 2) : null,
    growthMomentum: round(gMom, 3),
    inflationMomentum: round(cMom, 3),
    regime,
    quadrantX: round(growthScore, 3),
    quadrantY: round(inflationScore, 3),
    methodologyNote: `Klasifikasi kuadran pertumbuhan–inflasi relatif terhadap jangkar PDB ${targetG}% dan target inflasi ${targetC}% ditambah momentum 2–3 periode.`,
    provenance: "model_derived",
  };
}

/**
 * Transparent, weighted logistic-style Recession Probability Proxy.
 * Explicitly discloses every weight & proxy limitation.
 */
export function computeRecessionProbability(params: {
  countryCode?: string;
  yield10y?: SeriesPoint[];
  yield2y?: SeriesPoint[];
  pmi?: SeriesPoint[];
  gdp?: SeriesPoint[];
  creditGrowth?: SeriesPoint[];
  epu?: SeriesPoint[];
}): RecessionProbabilityResult {
  const countryCode = params.countryCode ?? "IDN";
  const y10 = latestOf(params.yield10y);
  const y2 = latestOf(params.yield2y);
  const slopeBps = y10 !== null && y2 !== null ? round((y10 - y2) * 100, 0) : null;
  const pmiLevel = latestOf(params.pmi);
  const gdpMom = momentumOf(params.gdp, 2);
  const creditYoy = latestOf(params.creditGrowth);
  const epuLevel = latestOf(params.epu);

  const contributions: RecessionProbabilityResult["contributions"] = [];
  let logit = -1.9; // baseline prior ~13%

  if (slopeBps !== null) {
    const score = slopeBps < 0 ? 1.35 : slopeBps < 35 ? 0.55 : slopeBps < 75 ? 0.1 : -0.45;
    logit += score;
    contributions.push({
      factor: "Kemiringan Kurva Imbal Hasil (10Y–2Y)",
      score: round(score, 2),
      weight: 0.3,
      note: `${slopeBps} bps (${slopeBps < 0 ? "inversi" : "normal"})`,
    });
  }
  if (pmiLevel !== null) {
    const score = pmiLevel < 48 ? 1.4 : pmiLevel < 50 ? 0.75 : pmiLevel < 51.5 ? 0.15 : -0.5;
    logit += score;
    contributions.push({
      factor: "PMI Manufaktur",
      score: round(score, 2),
      weight: 0.25,
      note: `${round(pmiLevel, 1)} (${pmiLevel >= 50 ? "ekspansi" : "kontraksi"})`,
    });
  }
  if (params.gdp?.length) {
    const score = gdpMom < -0.5 ? 1.0 : gdpMom < -0.15 ? 0.45 : gdpMom > 0.2 ? -0.4 : 0;
    logit += score;
    contributions.push({
      factor: "Momentum PDB Riil",
      score: round(score, 2),
      weight: 0.2,
      note: `${gdpMom >= 0 ? "+" : ""}${round(gdpMom, 2)} pp`,
    });
  }
  if (creditYoy !== null) {
    const score = creditYoy < 5 ? 0.85 : creditYoy < 8 ? 0.25 : -0.25;
    logit += score;
    contributions.push({
      factor: "Pertumbuhan Kredit Domestik",
      score: round(score, 2),
      weight: 0.15,
      note: `${round(creditYoy, 2)}% YoY`,
    });
  }
  if (epuLevel !== null) {
    const score = epuLevel > 220 ? 0.65 : epuLevel > 170 ? 0.25 : -0.1;
    logit += score;
    contributions.push({
      factor: "Ketidakpastian Kebijakan Global (EPU)",
      score: round(score, 2),
      weight: 0.1,
      note: `Indeks ${round(epuLevel, 0)}`,
    });
  }

  const prob = 1 / (1 + Math.exp(-logit));
  const probabilityPct = round(Math.max(2, Math.min(95, prob * 100)), 1);
  const riskBand: RecessionProbabilityResult["riskBand"] =
    probabilityPct >= 55
      ? "High"
      : probabilityPct >= 35
      ? "Elevated"
      : probabilityPct >= 20
      ? "Moderate"
      : "Low";

  return {
    countryCode,
    probabilityPct,
    riskBand,
    inputs: {
      yieldCurveSlopeBps: slopeBps,
      pmiLevel: pmiLevel !== null ? round(pmiLevel, 1) : null,
      gdpMomentumPp: round(gdpMom, 2),
      creditGrowthYoy: creditYoy !== null ? round(creditYoy, 2) : null,
      epuLevel: epuLevel !== null ? round(epuLevel, 0) : null,
    },
    contributions,
    methodologyNote:
      "Indeks probabilitas resesi berbasis model logistik heuristik transparan (proxy analitis, bukan estimasi konsensus pasar).",
    provenance: "proxy",
  };
}

/**
 * Standard Taylor (1993) Policy Reaction Function Proxy.
 */
export function computeTaylorRuleProxy(params: {
  neutralRealRate?: number;
  targetInflation?: number;
  actualInflation: number;
  outputGapPct?: number;
  inflationWeight?: number;
  outputWeight?: number;
  actualPolicyRate: number;
}): TaylorRuleResult {
  const rStar = params.neutralRealRate ?? 2.25;
  const piStar = params.targetInflation ?? 2.5;
  const pi = params.actualInflation;
  const yGap = params.outputGapPct ?? 0.1;
  const alpha = params.inflationWeight ?? 0.5;
  const beta = params.outputWeight ?? 0.5;

  const implied = rStar + pi + alpha * (pi - piStar) + beta * yGap;
  const gapBps = Math.round((params.actualPolicyRate - implied) * 100);
  const stance: TaylorRuleResult["stance"] =
    gapBps > 25 ? "Restrictive" : gapBps < -25 ? "Accommodative" : "Neutral";

  return {
    neutralRealRate: round(rStar, 2),
    targetInflation: round(piStar, 2),
    actualInflation: round(pi, 2),
    outputGapPct: round(yGap, 2),
    inflationWeight: round(alpha, 2),
    outputWeight: round(beta, 2),
    impliedPolicyRate: round(implied, 2),
    actualPolicyRate: round(params.actualPolicyRate, 2),
    policyGapBps: gapBps,
    stance,
    formula: "i* = r* + π + α(π − π*) + β(y − y*)",
    provenance: "model_derived",
  };
}

/**
 * Deterministic Sovereign Debt Sustainability Analysis (DSA) engine.
 * Equation: d(t) = ((1 + r) / (1 + g)) * d(t-1) - pb
 */
export function computeDebtSustainability(params: {
  initialDebtGdp?: number;
  nominalInterestRatePct?: number;
  nominalGdpGrowthPct?: number;
  primaryBalancePctGdp?: number;
  startYear?: number;
}): DsaResult {
  const d0 = params.initialDebtGdp ?? 39.2;
  const r = params.nominalInterestRatePct ?? 6.45;
  const g = params.nominalGdpGrowthPct ?? 7.7;
  const pb = params.primaryBalancePctGdp ?? -0.15;
  const startYear = params.startYear ?? 2026;

  const rDec = r / 100;
  const gDec = g / 100;
  const rMinusG = round(r - g, 2);
  const stabilizingPb = round(((rDec - gDec) / (1 + gDec)) * d0, 2);
  const fiscalAdjustmentGapPp = round(stabilizingPb - pb, 2);

  const projections: DsaProjectionPoint[] = [];
  let dbBase = d0;
  let dbStress = d0;
  let dbCons = d0;
  for (let i = 1; i <= 5; i++) {
    dbBase = ((1 + rDec) / (1 + gDec)) * dbBase - pb;
    dbStress = ((1 + (r + 1.75) / 100) / (1 + (g - 1.5) / 100)) * dbStress - (pb - 1.0);
    dbCons = ((1 + Math.max(0.02, (r - 0.5) / 100)) / (1 + (g + 0.4) / 100)) * dbCons - (pb + 0.6);
    projections.push({
      year: startYear + i,
      baselineDebtGdp: round(dbBase, 2),
      stressDebtGdp: round(dbStress, 2),
      consolidationDebtGdp: round(dbCons, 2),
      rMinusG,
    });
  }

  const rMinusGValues = [-3.0, -1.5, 0.0, 1.5, 3.0];
  const primaryBalances = [-2.0, -1.0, 0.0, 1.0];
  const terminalDebtMatrix = primaryBalances.map((pBal) =>
    rMinusGValues.map((rg) => {
      let cur = d0;
      const gRef = 0.075;
      const rRef = gRef + rg / 100;
      for (let i = 0; i < 5; i++) {
        cur = ((1 + rRef) / (1 + gRef)) * cur - pBal;
      }
      return round(cur, 1);
    })
  );

  const endBase = projections[projections.length - 1].baselineDebtGdp;
  const riskRating: DsaResult["riskRating"] =
    endBase > 60 || rMinusG > 2.0
      ? "Vulnerable"
      : endBase > 45 || rMinusG > 0.5
      ? "Watch"
      : "Sustainable";

  return {
    initialDebtGdp: round(d0, 2),
    nominalInterestRatePct: round(r, 2),
    nominalGdpGrowthPct: round(g, 2),
    primaryBalancePctGdp: round(pb, 2),
    rMinusG,
    stabilizingPrimaryBalancePctGdp: stabilizingPb,
    fiscalAdjustmentGapPp,
    riskRating,
    projections,
    sensitivityMatrix: { rMinusGValues, primaryBalances, terminalDebtMatrix },
    formula: "d(t) = ((1 + r) / (1 + g)) × d(t−1) − pb",
    provenance: "model_derived",
  };
}

export const MACRO_SHOCK_PRESETS: Record<
  Exclude<MacroShockInput["preset"], "custom">,
  Omit<MacroShockInput, "preset">
> = {
  baseline: {
    gdpShockPp: 0,
    inflationShockPp: 0,
    rateShockBps: 0,
    fxShockPct: 0,
    commodityShockPct: 0,
    fiscalPrimaryShockPp: 0,
    horizonMonths: 12,
  },
  bull: {
    gdpShockPp: 0.65,
    inflationShockPp: -0.45,
    rateShockBps: -50,
    fxShockPct: -3.5,
    commodityShockPct: -8,
    fiscalPrimaryShockPp: 0.4,
    horizonMonths: 12,
  },
  bear: {
    gdpShockPp: -1.1,
    inflationShockPp: 1.25,
    rateShockBps: 75,
    fxShockPct: 6.5,
    commodityShockPct: 18,
    fiscalPrimaryShockPp: -0.7,
    horizonMonths: 12,
  },
  stagflation: {
    gdpShockPp: -2.2,
    inflationShockPp: 2.8,
    rateShockBps: 175,
    fxShockPct: 12.5,
    commodityShockPct: 35,
    fiscalPrimaryShockPp: -1.4,
    horizonMonths: 12,
  },
};

/**
 * Pure Macroeconomic Shock Simulator (zero corporate/EBITDA assumptions).
 */
export function runMacroShockSimulation(params: {
  input: MacroShockInput;
  baseline: {
    gdpYoy: number;
    cpiYoy: number;
    biRate: number;
    usdIdr: number;
    sbn10y: number;
    debtGdp: number;
  };
}): MacroShockSimulationResult {
  const { input, baseline } = params;
  const horizonScale = Math.max(0.5, Math.min(2, input.horizonMonths / 12));

  // Transparent stylized macroeconomic elasticities (pass-through & Okun/Taylor links)
  const fxPassThroughToCpi = input.fxShockPct * 0.08;
  const cmdtyPassThroughToCpi = input.commodityShockPct * 0.025;
  const rateDragOnGdp = (input.rateShockBps / 100) * -0.22;
  const cmdtyDragOnGdp = input.commodityShockPct * -0.012;

  const shockedCpi = Math.max(
    0,
    baseline.cpiYoy + (input.inflationShockPp + fxPassThroughToCpi + cmdtyPassThroughToCpi) * horizonScale
  );
  const shockedGdp = baseline.gdpYoy + (input.gdpShockPp + rateDragOnGdp + cmdtyDragOnGdp) * horizonScale;
  const shockedBi = Math.max(
    0.5,
    baseline.biRate + input.rateShockBps / 100 + Math.max(0, (shockedCpi - baseline.cpiYoy) * 0.35)
  );
  const shockedFx = baseline.usdIdr * (1 + (input.fxShockPct + Math.max(0, shockedCpi - baseline.cpiYoy) * 0.6) / 100);
  const shockedSbn10y = Math.max(
    1.5,
    baseline.sbn10y + (shockedBi - baseline.biRate) * 0.65 + Math.max(0, input.fxShockPct) * 0.04
  );
  const nominalG = shockedGdp + shockedCpi;
  const shockedDebtGdp =
    ((1 + shockedSbn10y / 100) / (1 + nominalG / 100)) * baseline.debtGdp - (-0.15 + input.fiscalPrimaryShockPp);

  const mkDelta = (
    indicator: string,
    base: number,
    shocked: number,
    unit: string,
    bandHalfWidth: number
  ) => ({
    indicator,
    baseline: round(base, unit === "IDR/USD" ? 0 : 2),
    shocked: round(shocked, unit === "IDR/USD" ? 0 : 2),
    delta: round(shocked - base, unit === "IDR/USD" ? 0 : 2),
    unit,
    confidence80: [
      round(shocked - bandHalfWidth, unit === "IDR/USD" ? 0 : 2),
      round(shocked + bandHalfWidth, unit === "IDR/USD" ? 0 : 2),
    ] as [number, number],
  });

  return {
    preset: input.preset,
    horizonMonths: input.horizonMonths,
    baseline,
    projected: {
      gdpYoy: round(shockedGdp, 2),
      cpiYoy: round(shockedCpi, 2),
      biRate: round(shockedBi, 2),
      usdIdr: round(shockedFx, 0),
      sbn10y: round(shockedSbn10y, 2),
      debtGdp: round(shockedDebtGdp, 2),
    },
    deltas: [
      mkDelta("Pertumbuhan PDB Riil", baseline.gdpYoy, shockedGdp, "% YoY", 0.55),
      mkDelta("Inflasi IHK", baseline.cpiYoy, shockedCpi, "% YoY", 0.65),
      mkDelta("Suku Bunga BI Rate", baseline.biRate, shockedBi, "%", 0.5),
      mkDelta("Kurs USD/IDR", baseline.usdIdr, shockedFx, "IDR/USD", baseline.usdIdr * 0.035),
      mkDelta("Yield SBN 10Y", baseline.sbn10y, shockedSbn10y, "%", 0.45),
      mkDelta("Rasio Utang Pemerintah", baseline.debtGdp, shockedDebtGdp, "% PDB", 1.8),
    ],
    assumptions: [
      "Pass-through FX ke inflasi IHK: 0.08 pp per 1% depresiasi Rupiah.",
      "Pass-through energi/komoditas ke inflasi IHK: 0.025 pp per 1% kenaikan harga.",
      "Sensitivitas PDB terhadap suku bunga: −0.22 pp per +100 bps kenaikan bunga.",
      "Respons kurva SBN 10Y terhadap suku bunga kebijakan: beta 0.65 + premi risiko FX.",
    ],
    methodologyNote:
      "Simulasi makroekonomi terkalibrasi secara deterministik menggunakan elastisitas literatur kebijakan moneter & persamaan utang fiskal (bukan prediksi konsensus).",
    provenance: "model_derived",
  };
}

/**
 * Computes empirical Cross-Asset Macro Sensitivity (correlation matrix rows).
 */
export function computeCrossAssetSensitivity(params: {
  seriesByCode: Record<string, SeriesPoint[]>;
  metaByCode: Record<string, { name: string; unit: string }>;
}): CrossAssetSensitivityRow[] {
  const { seriesByCode, metaByCode } = params;
  const assetCodes = [
    "IDN_IDX_COMPOSITE",
    "USA_SP500_INDEX",
    "IDN_SBN_10Y",
    "USA_UST_10Y",
    "FX_USD_IDR",
    "CMDTY_GOLD",
    "CMDTY_BRENT",
    "CMDTY_COPPER",
  ].filter((c) => (seriesByCode[c]?.length ?? 0) >= 6);

  return assetCodes.map((code) => {
    const s = seriesByCode[code];
    const cFx = safeCorr(s, seriesByCode["FX_USD_IDR"]);
    const cBi = safeCorr(s, seriesByCode["IDN_BI_RATE"]);
    const cCpi = safeCorr(s, seriesByCode["IDN_CPI_YOY"]);
    const cBrent = safeCorr(s, seriesByCode["CMDTY_BRENT"]);
    const cUst = safeCorr(s, seriesByCode["USA_UST_10Y"]);

    return {
      assetCode: code,
      assetName: metaByCode[code]?.name ?? code,
      unit: metaByCode[code]?.unit ?? "",
      latestValue: latestOf(s),
      corrToFx: code === "FX_USD_IDR" ? 1 : cFx.r,
      corrToBiRate: cBi.r,
      corrToCpi: cCpi.r,
      corrToBrent: code === "CMDTY_BRENT" ? 1 : cBrent.r,
      corrToUst10y: code === "USA_UST_10Y" ? 1 : cUst.r,
      sampleSize: Math.max(cFx.n, cBi.n, cCpi.n, cBrent.n, cUst.n),
    };
  });
}
