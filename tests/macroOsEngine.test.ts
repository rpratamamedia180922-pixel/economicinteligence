import { describe, expect, it } from "vitest";
import {
  buildEconomicTransmissionGraph,
  computeCrossAssetSensitivity,
  computeDebtSustainability,
  computeGrowthInflationRegime,
  computeRecessionProbability,
  computeTaylorRuleProxy,
  MACRO_SHOCK_PRESETS,
  runMacroShockSimulation,
} from "../src/engines/macroOsIntelligenceEngine.ts";
import {
  classifySourceProvenance,
  DATA_SOURCE_REGISTRY,
  MACRO_HUB_REGISTRY,
} from "../src/lib/macroHubRegistry.ts";

function makeSeries(values: number[]) {
  return values.map((value, idx) => ({
    date: `2025-${String((idx % 12) + 1).padStart(2, "0")}-01`,
    value,
  }));
}

describe("Macro OS 15-Hub Registry & Data Source Integrity", () => {
  it("defines exactly 15 unique target macroeconomic hubs", () => {
    expect(MACRO_HUB_REGISTRY).toHaveLength(15);
    const ids = new Set(MACRO_HUB_REGISTRY.map((h) => h.id));
    expect(ids.size).toBe(15);
    expect(MACRO_HUB_REGISTRY[0].code).toBe("HUB 01");
    expect(MACRO_HUB_REGISTRY[14].code).toBe("HUB 15");
  });

  it("records verified live public APIs including World Bank, ECB, IMF WEO, OECD, US Treasury, and CoinGecko", () => {
    const wb = DATA_SOURCE_REGISTRY.find((s) => s.code === "WORLD_BANK");
    const fx = DATA_SOURCE_REGISTRY.find((s) => s.code === "FRANKFURTER_ECB");
    const imf = DATA_SOURCE_REGISTRY.find((s) => s.code === "IMF_WEO");
    const oecd = DATA_SOURCE_REGISTRY.find((s) => s.code === "OECD");
    const ust = DATA_SOURCE_REGISTRY.find((s) => s.code === "US_TREASURY");
    const cg = DATA_SOURCE_REGISTRY.find((s) => s.code === "COINGECKO_SPOT");
    expect(wb?.runtimeStatus).toBe("live_verified");
    expect(fx?.runtimeStatus).toBe("live_verified");
    expect(imf?.runtimeStatus).toBe("live_verified");
    expect(oecd?.runtimeStatus).toBe("live_verified");
    expect(ust?.runtimeStatus).toBe("live_verified");
    expect(cg?.runtimeStatus).toBe("live_verified");
  });

  it("classifies source provenance accurately", () => {
    expect(classifySourceProvenance("WORLD_BANK", "World Bank API v2 (NY.GDP.MKTP.KD.ZG)")).toBe("official_live_api");
    expect(classifySourceProvenance("FRANKFURTER_ECB", "ECB / Frankfurter Live FX API")).toBe("official_live_api");
    expect(classifySourceProvenance("IDX_IDN", "IDX_IDN Analytical Proxy Reference")).toBe("proxy");
    expect(classifySourceProvenance("BPS_IDN", "BPS_IDN Official Reference (Cached)")).toBe("official_reference_cached");
  });
});

describe("Macro OS Intelligence Engine", () => {
  it("builds empirical transmission graph with non-causality disclosure", () => {
    const sA = makeSeries([1, 2, 3.2, 4.1, 5.5, 6.2, 7.8, 8.6, 9.9, 11.2, 12.1, 13.5]);
    const sB = makeSeries([2, 4.1, 6.3, 8.2, 11.1, 12.4, 15.6, 17.1, 19.8, 22.3, 24.2, 27.1]);
    const res = buildEconomicTransmissionGraph({
      seriesByCode: { IDN_CPI_YOY: sA, IDN_PPI_YOY: sB },
      metaByCode: {
        IDN_CPI_YOY: { name: "CPI", category: "inflation", unit: "%" },
        IDN_PPI_YOY: { name: "PPI", category: "inflation", unit: "%" },
      },
      focusCodes: ["IDN_CPI_YOY", "IDN_PPI_YOY"],
      minAbsCorrelation: 0.2,
    });
    expect(res.nodes).toHaveLength(2);
    expect(res.edges.length).toBeGreaterThanOrEqual(1);
    expect(res.edges[0].direction).toBe("positive");
    expect(res.disclaimer.toLowerCase()).toContain("bukan bukti kausalitas");
  });

  it("classifies Growth-Inflation Regime Matrix accurately", () => {
    const stag = computeGrowthInflationRegime({
      countryCode: "IDN",
      gdpSeries: makeSeries([5.2, 5.0, 4.8, 4.2, 3.8, 3.5]),
      cpiSeries: makeSeries([2.5, 2.8, 3.2, 3.8, 4.4, 4.9]),
    });
    expect(stag.regime).toBe("Stagflation Risk");
    expect(stag.provenance).toBe("model_derived");

    const gold = computeGrowthInflationRegime({
      countryCode: "IDN",
      gdpSeries: makeSeries([4.9, 5.0, 5.1, 5.2, 5.3, 5.4]),
      cpiSeries: makeSeries([2.6, 2.5, 2.4, 2.3, 2.2, 2.1]),
    });
    expect(gold.regime).toBe("Expansion (Goldilocks)");
  });

  it("computes Recession Probability proxy within safe bounds", () => {
    const highRisk = computeRecessionProbability({
      yield10y: makeSeries([5.8, 5.7, 5.6]),
      yield2y: makeSeries([6.1, 6.2, 6.3]), // inverted -70bps
      pmi: makeSeries([49.5, 48.2, 46.8]),
      gdp: makeSeries([5.0, 4.5, 3.8]),
      creditGrowth: makeSeries([8, 6, 4]),
      epu: makeSeries([200, 230, 255]),
    });
    expect(highRisk.probabilityPct).toBeGreaterThan(55);
    expect(highRisk.riskBand).toBe("High");
    expect(highRisk.provenance).toBe("proxy");
  });

  it("computes Taylor Rule policy reaction function", () => {
    const res = computeTaylorRuleProxy({
      neutralRealRate: 2.0,
      targetInflation: 2.5,
      actualInflation: 3.5,
      outputGapPct: 0.5,
      inflationWeight: 0.5,
      outputWeight: 0.5,
      actualPolicyRate: 5.0,
    });
    // i* = 2.0 + 3.5 + 0.5*(1.0) + 0.5*(0.5) = 6.25
    expect(res.impliedPolicyRate).toBe(6.25);
    expect(res.policyGapBps).toBe(-125);
    expect(res.stance).toBe("Accommodative");
  });

  it("computes Sovereign Debt Sustainability (DSA) dynamics and sensitivity matrix", () => {
    const res = computeDebtSustainability({
      initialDebtGdp: 40,
      nominalInterestRatePct: 6.5,
      nominalGdpGrowthPct: 7.5,
      primaryBalancePctGdp: -0.2,
      startYear: 2026,
    });
    expect(res.projections).toHaveLength(5);
    expect(res.rMinusG).toBe(-1);
    expect(res.sensitivityMatrix.terminalDebtMatrix).toHaveLength(4);
    expect(res.sensitivityMatrix.terminalDebtMatrix[0]).toHaveLength(5);
  });

  it("simulates pure-macro stagflation shock with confidence intervals", () => {
    const sim = runMacroShockSimulation({
      input: { preset: "stagflation", ...MACRO_SHOCK_PRESETS.stagflation },
      baseline: {
        gdpYoy: 5.05,
        cpiYoy: 2.76,
        biRate: 5.0,
        usdIdr: 15890,
        sbn10y: 6.46,
        debtGdp: 39.2,
      },
    });
    expect(sim.projected.gdpYoy).toBeLessThan(sim.baseline.gdpYoy);
    expect(sim.projected.cpiYoy).toBeGreaterThan(sim.baseline.cpiYoy);
    expect(sim.projected.usdIdr).toBeGreaterThan(sim.baseline.usdIdr);
    expect(sim.deltas).toHaveLength(6);
  });

  it("computes Cross-Asset Macro Sensitivity table rows", () => {
    const rows = computeCrossAssetSensitivity({
      seriesByCode: {
        IDN_IDX_COMPOSITE: makeSeries([7000, 7100, 7050, 7200, 7300, 7400, 7350, 7500]),
        FX_USD_IDR: makeSeries([15500, 15600, 15700, 15800, 15900, 15850, 15950, 16000]),
        IDN_BI_RATE: makeSeries([6.0, 6.0, 6.0, 5.75, 5.75, 5.5, 5.25, 5.0]),
        IDN_CPI_YOY: makeSeries([2.5, 2.6, 2.7, 2.6, 2.5, 2.4, 2.6, 2.7]),
        CMDTY_BRENT: makeSeries([78, 80, 82, 79, 77, 75, 74, 76]),
        USA_UST_10Y: makeSeries([4.2, 4.3, 4.4, 4.1, 4.0, 3.9, 3.85, 3.9]),
      },
      metaByCode: {
        IDN_IDX_COMPOSITE: { name: "IHSG", unit: "Index" },
        FX_USD_IDR: { name: "USD/IDR", unit: "IDR/USD" },
        CMDTY_BRENT: { name: "Brent", unit: "USD/bbl" },
        USA_UST_10Y: { name: "UST 10Y", unit: "%" },
      },
    });
    expect(rows.length).toBe(4);
    expect(rows.find((r) => r.assetCode === "FX_USD_IDR")?.corrToFx).toBe(1);
  });
});
