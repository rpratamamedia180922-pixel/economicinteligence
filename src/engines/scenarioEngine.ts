import {
  BaselineFinancials,
  CompanyExposureProfile,
  MacroShockInputs,
  calculateMacroToFinancialImpact,
} from "./financialImpactEngine.ts";

export interface MonteCarloSummary {
  trials: number;
  ebitdaP05: number;
  ebitdaP10: number;
  ebitdaP50: number;
  ebitdaP90: number;
  ebitdaP95: number;
  netIncomeP05: number;
  netIncomeP50: number;
  netIncomeP95: number;
  probabilityNetIncomeNegativePct: number;
  probabilityCoverageBelow15Pct: number;
  histogramBins: Array<{ rangeLabel: string; count: number }>;
}

export interface ReverseStressThresholds {
  fxDepreciationBreakevenPct: number;
  interestRateShockBreakevenBps: number;
  energyCommodityBreakevenPct: number;
  gdpContractionBreakevenPp: number;
}

// Deterministic LCG PRNG so tests and reproducible stress audits can use an explicit seed
function createRng(seed = 20261201) {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function boxMuller(rand: () => number): number {
  const u1 = Math.max(1e-9, rand());
  const u2 = rand();
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.floor(p * (sorted.length - 1))));
  return Math.round(sorted[idx] * 100) / 100;
}

export const SCENARIO_PRESETS: Record<string, { label: string; shocks: MacroShockInputs }> = {
  base: {
    label: "Base Case (Konsensus Makro)",
    shocks: {
      gdpGrowthDeltaPp: 0,
      inflationDeltaPp: 0,
      fxDepreciationPct: 0.8,
      interestRateDeltaBps: 0,
      commodityEnergyDeltaPct: 2.0,
      wageGrowthDeltaPp: 0.3,
    },
  },
  optimistic: {
    label: "Optimistic (Disinflasi & Ekspansi)",
    shocks: {
      gdpGrowthDeltaPp: 0.8,
      inflationDeltaPp: -0.6,
      fxDepreciationPct: -3.2,
      interestRateDeltaBps: -75,
      commodityEnergyDeltaPct: -8.0,
      wageGrowthDeltaPp: -0.2,
    },
  },
  pessimistic: {
    label: "Pessimistic (Tekanan Kurs & Suku Bunga)",
    shocks: {
      gdpGrowthDeltaPp: -0.9,
      inflationDeltaPp: 1.4,
      fxDepreciationPct: 6.5,
      interestRateDeltaBps: 100,
      commodityEnergyDeltaPct: 16.0,
      wageGrowthDeltaPp: 1.5,
    },
  },
  severe_downside: {
    label: "Severe Downside (Stagflasi Global)",
    shocks: {
      gdpGrowthDeltaPp: -2.4,
      inflationDeltaPp: 3.2,
      fxDepreciationPct: 14.0,
      interestRateDeltaBps: 225,
      commodityEnergyDeltaPct: 35.0,
      wageGrowthDeltaPp: 2.8,
    },
  },
  shock_2022_rate_cycle: {
    label: "Historical Replay: 2022–2023 Tightening & Energy Shock",
    shocks: {
      gdpGrowthDeltaPp: -0.5,
      inflationDeltaPp: 2.4,
      fxDepreciationPct: 8.8,
      interestRateDeltaBps: 250,
      commodityEnergyDeltaPct: 42.0,
      wageGrowthDeltaPp: 1.2,
    },
  },
  shock_2020_pandemic: {
    label: "Historical Replay: 2020 Demand Contraction Shock",
    shocks: {
      gdpGrowthDeltaPp: -4.2,
      inflationDeltaPp: -1.1,
      fxDepreciationPct: 11.5,
      interestRateDeltaBps: -125,
      commodityEnergyDeltaPct: -28.0,
      wageGrowthDeltaPp: -0.5,
    },
  },
};

export function runMonteCarloStressTest(
  base: BaselineFinancials,
  exposure: CompanyExposureProfile,
  centerShocks: MacroShockInputs,
  trials = 1000,
  seed = 20261201
): MonteCarloSummary {
  const rand = createRng(seed);
  const ebitdas: number[] = [];
  const netIncomes: number[] = [];
  let negNetIncomeCount = 0;
  let lowCoverageCount = 0;

  for (let i = 0; i < trials; i++) {
    // Correlated macro draws: global risk factor zG + idiosyncratic shocks
    const zGlobal = boxMuller(rand);
    const zLocal = boxMuller(rand);

    const drawnShocks: MacroShockInputs = {
      gdpGrowthDeltaPp: centerShocks.gdpGrowthDeltaPp - 0.7 * zGlobal + 0.4 * boxMuller(rand),
      inflationDeltaPp: centerShocks.inflationDeltaPp + 0.8 * zGlobal + 0.5 * zLocal,
      fxDepreciationPct: centerShocks.fxDepreciationPct + 4.2 * zGlobal + 2.0 * zLocal,
      interestRateDeltaBps: centerShocks.interestRateDeltaBps + 65 * zGlobal + 35 * zLocal,
      commodityEnergyDeltaPct: centerShocks.commodityEnergyDeltaPct + 12.0 * zGlobal + 6.0 * boxMuller(rand),
      wageGrowthDeltaPp: centerShocks.wageGrowthDeltaPp + 0.5 * zLocal + 0.3 * boxMuller(rand),
    };

    const res = calculateMacroToFinancialImpact(base, exposure, drawnShocks);
    ebitdas.push(res.impacted.ebitdaIdr);
    netIncomes.push(res.impacted.netIncomeIdr);
    if (res.impacted.netIncomeIdr < 0) negNetIncomeCount++;
    if (res.ratios.impactedInterestCoverage < 1.5) lowCoverageCount++;
  }

  ebitdas.sort((a, b) => a - b);
  netIncomes.sort((a, b) => a - b);

  // Build 10-bin histogram for EBITDA distribution
  const minE = ebitdas[0];
  const maxE = ebitdas[ebitdas.length - 1];
  const span = Math.max(1, maxE - minE);
  const binCount = 10;
  const binWidth = span / binCount;
  const idInt = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 });
  const bins = Array.from({ length: binCount }, (_, idx) => {
    const valM = Math.round((minE + idx * binWidth) / 1e9);
    const sign = valM < 0 ? "-" : "";
    return {
      rangeLabel: `${sign}Rp ${idInt.format(Math.abs(valM))} M`,
      count: 0,
    };
  });
  for (const val of ebitdas) {
    const idx = Math.min(binCount - 1, Math.floor((val - minE) / binWidth));
    bins[idx].count++;
  }

  return {
    trials,
    ebitdaP05: percentile(ebitdas, 0.05),
    ebitdaP10: percentile(ebitdas, 0.1),
    ebitdaP50: percentile(ebitdas, 0.5),
    ebitdaP90: percentile(ebitdas, 0.9),
    ebitdaP95: percentile(ebitdas, 0.95),
    netIncomeP05: percentile(netIncomes, 0.05),
    netIncomeP50: percentile(netIncomes, 0.5),
    netIncomeP95: percentile(netIncomes, 0.95),
    probabilityNetIncomeNegativePct: Math.round((negNetIncomeCount / trials) * 10000) / 100,
    probabilityCoverageBelow15Pct: Math.round((lowCoverageCount / trials) * 10000) / 100,
    histogramBins: bins,
  };
}

export function computeReverseStressThresholds(
  base: BaselineFinancials,
  exposure: CompanyExposureProfile
): ReverseStressThresholds {
  // Binary search each single-factor shock that pushes Net Income <= 0 OR Interest Coverage < 1.5x
  const zeroShocks: MacroShockInputs = {
    gdpGrowthDeltaPp: 0,
    inflationDeltaPp: 0,
    fxDepreciationPct: 0,
    interestRateDeltaBps: 0,
    commodityEnergyDeltaPct: 0,
    wageGrowthDeltaPp: 0,
  };

  function isBreached(shocks: MacroShockInputs): boolean {
    const r = calculateMacroToFinancialImpact(base, exposure, shocks);
    return r.impacted.netIncomeIdr <= 0 || r.ratios.impactedInterestCoverage < 1.5;
  }

  function findThreshold(low: number, high: number, makeShock: (v: number) => MacroShockInputs): number {
    let lo = low;
    let hi = high;
    for (let i = 0; i < 32; i++) {
      const mid = (lo + hi) / 2;
      if (isBreached(makeShock(mid))) {
        hi = mid;
      } else {
        lo = mid;
      }
    }
    return Math.round(hi * 100) / 100;
  }

  return {
    fxDepreciationBreakevenPct: findThreshold(0, 150, (v) => ({ ...zeroShocks, fxDepreciationPct: v })),
    interestRateShockBreakevenBps: Math.round(
      findThreshold(0, 3000, (v) => ({ ...zeroShocks, interestRateDeltaBps: v }))
    ),
    energyCommodityBreakevenPct: findThreshold(0, 300, (v) => ({ ...zeroShocks, commodityEnergyDeltaPct: v })),
    gdpContractionBreakevenPp: -findThreshold(0, 30, (v) => ({ ...zeroShocks, gdpGrowthDeltaPp: -v })),
  };
}
