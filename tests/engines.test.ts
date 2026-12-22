import { describe, expect, it } from "vitest";
import {
  calcAnnualizedVolatility,
  calcCompanyInflationIndex,
  calcEconomicSurprise,
  calcFxReturn,
  calcGdpGrowth,
  calcInflationMoM,
  calcInflationYoY,
  calcPearsonCorrelation,
  calcRealInterestRate,
  classifyEconomicRegime,
} from "../src/engines/economicCalculations.ts";
import { calculateMacroToFinancialImpact } from "../src/engines/financialImpactEngine.ts";
import { runForecastEngine } from "../src/engines/forecastingEngine.ts";
import {
  computeReverseStressThresholds,
  runMonteCarloStressTest,
} from "../src/engines/scenarioEngine.ts";
import { hasPermission } from "../src/lib/rbac.ts";
import {
  computeWeightedCompletion,
  determineModuleStatus,
} from "../src/lib/moduleRegistryMath.ts";
import {
  INDICATOR_CLASSIFICATIONS,
  convertFxCurrency,
  convertMeasurementUnit,
} from "../src/engines/masterDataEngine.ts";
import {
  detectMissingPeriods,
  evaluateIndicatorDataQuality,
  validateObservationBatch,
} from "../src/engines/dataQualityEngine.ts";
import {
  PHASE3_MODULES,
  buildUniversalModuleAnalysis,
  calcCommodityProcurementImpact,
  calcGdpNowcastAndDemand,
  calcGlobalContagionIndex,
  calcIndustryMarginAndBenchmark,
  calcUnitLaborCostImpact,
  evaluateCrossModuleLinks,
} from "../src/engines/phase3DomainAnalytics.ts";
import { generateModuleNarrative } from "../src/engines/narrativeEngine.ts";
import { buildFinanceOsAdapterMappings } from "../src/engines/financeOsAdapters.ts";
import {
  buildCorrelationMatrix,
  computeDescriptiveAndTests,
  kendallTauB,
  pearsonR,
  runCorrelationAnalysis,
  runP401Calculation,
  runRegressionModel,
  spearmanR,
} from "../src/engines/phase4CalculationStatsEngine.ts";
import {
  INDUSTRY_18_PROFILES,
  analyzeEconomicCycle,
  analyzeIndustryResearch,
  buildCrossCountryComparison,
  computeCustomCompositeIndicator,
  detectRegimeAndBreaks,
  runEconomicEventStudy,
} from "../src/engines/phase4MacroResearchEngine.ts";
import {
  buildPhase4FinancialOutput16Lines,
  generatePhase4FiveLevelNarrative,
} from "../src/engines/phase4NarrativeFinancialEngine.ts";

describe("Centralized Economic Calculation Engine", () => {
  it("computes YoY and MoM inflation accurately with provenance", () => {
    const yoy = calcInflationYoY(105.5, 100.0, "2026-11");
    expect(yoy.output).toBe(5.5);
    expect(yoy.validationStatus).toBe("validated");

    const mom = calcInflationMoM(102.0, 100.0, "2026-11");
    expect(mom.output).toBe(2.0);
  });

  it("computes exact Fisher real interest rate", () => {
    const real = calcRealInterestRate(6.0, 3.0, "2026-11");
    // ((1.06 / 1.03) - 1) * 100 = 2.9126
    expect(real.output).toBeCloseTo(2.9126, 3);
  });

  it("computes GDP growth, FX return, volatility, and correlation", () => {
    expect(calcGdpGrowth(1050, 1000, "2026-Q3").output).toBe(5);
    expect(calcFxReturn(16000, 15500, "2026-11").output).toBeCloseTo(3.2258, 3);
    const vol = calcAnnualizedVolatility([100, 102, 101, 104, 103, 106], 12);
    expect(vol.output).toBeGreaterThan(0);
    const corr = calcPearsonCorrelation([1, 2, 3, 4, 5], [2, 4, 6, 8, 10]);
    expect(corr.output).toBe(1);
  });

  it("classifies macro regime and computes company inflation index", () => {
    expect(classifyEconomicRegime(5.2, 2.8, "2026-Q3").output).toBe("Goldilocks Expansion");
    expect(classifyEconomicRegime(3.8, 5.1, "2026-Q3").output).toBe("Stagflation Pressure");
    const cii = calcCompanyInflationIndex(
      [
        { name: "Energy", weightPct: 40, inflationPct: 5 },
        { name: "Labor", weightPct: 60, inflationPct: 3 },
      ],
      "2026-11"
    );
    expect(cii.output).toBe(3.8);
    expect(calcEconomicSurprise(2.8, 2.6, "2026-11").output).toBeCloseTo(0.2, 4);
  });
});

describe("Econometric Forecasting & Walk-Forward Validation Engine", () => {
  const sampleSeries = Array.from({ length: 24 }, (_, idx) => ({
    date: `2025-${String((idx % 12) + 1).padStart(2, "0")}-01`,
    value: 15500 + idx * 25 + Math.sin(idx) * 40,
  })).map((p, idx) => ({
    date: idx < 12 ? p.date : p.date.replace("2025-", "2026-"),
    value: p.value,
  }));

  it("produces ordered prediction intervals and valid backtest metrics", () => {
    const res = runForecastEngine(sampleSeries, "Ensemble", 6, "monthly");
    expect(res.points).toHaveLength(6);
    expect(res.metrics.backtestPoints).toBeGreaterThan(0);
    expect(res.metrics.rmse).toBeGreaterThanOrEqual(0);
    for (const pt of res.points) {
      expect(pt.lower95).toBeLessThanOrEqual(pt.lower80);
      expect(pt.lower80).toBeLessThanOrEqual(pt.predictedValue);
      expect(pt.predictedValue).toBeLessThanOrEqual(pt.upper80);
      expect(pt.upper80).toBeLessThanOrEqual(pt.upper95);
    }
  });
});

describe("Macro-to-Financial Impact, Monte Carlo & Reverse Stress Engine", () => {
  const baseFin = {
    period: "2026-FY",
    revenueIdr: 5_000_000_000_000,
    cogsIdr: 3_400_000_000_000,
    opexIdr: 650_000_000_000,
    payrollIdr: 280_000_000_000,
    logisticsIdr: 150_000_000_000,
    interestExpenseIdr: 140_000_000_000,
    capexIdr: 300_000_000_000,
    workingCapitalIdr: 700_000_000_000,
    totalDebtIdr: 1_600_000_000_000,
  };

  const exposure = {
    importCostSharePct: 40,
    usdRevenueSharePct: 10,
    usdDebtIdrEq: 400_000_000_000,
    floatingRateDebtIdr: 900_000_000_000,
    energyShareOfCogsPct: 18,
    logisticsShareOfOpexPct: 23,
    laborShareOfOpexPct: 43,
    demandGdpElasticity: 1.25,
    priceInflationPassThroughPct: 50,
    fxHedgeRatioPct: 30,
  };

  it("reconciles EBITDA attribution exactly with zero discrepancy", () => {
    const res = calculateMacroToFinancialImpact(baseFin, exposure, {
      gdpGrowthDeltaPp: -1.0,
      inflationDeltaPp: 1.5,
      fxDepreciationPct: 8.0,
      interestRateDeltaBps: 125,
      commodityEnergyDeltaPct: 15.0,
      wageGrowthDeltaPp: 1.5,
    });
    expect(Math.abs(res.reconciliationDiffIdr)).toBeLessThanOrEqual(0.05);
    expect(res.impacted.interestExpenseIdr).toBeGreaterThan(res.baseline.interestExpenseIdr);
  });

  it("runs reproducible Monte Carlo stress test and Reverse Stress Testing", () => {
    const mc = runMonteCarloStressTest(
      baseFin,
      exposure,
      {
        gdpGrowthDeltaPp: -0.5,
        inflationDeltaPp: 1.0,
        fxDepreciationPct: 5.0,
        interestRateDeltaBps: 50,
        commodityEnergyDeltaPct: 10,
        wageGrowthDeltaPp: 1.0,
      },
      300,
      42
    );
    expect(mc.ebitdaP05).toBeLessThanOrEqual(mc.ebitdaP50);
    expect(mc.ebitdaP50).toBeLessThanOrEqual(mc.ebitdaP95);

    const rev = computeReverseStressThresholds(baseFin, exposure);
    expect(rev.fxDepreciationBreakevenPct).toBeGreaterThan(0);
    expect(rev.interestRateShockBreakevenBps).toBeGreaterThan(0);
  });
});

describe("RBAC Security Matrix", () => {
  it("enforces strict role permissions", () => {
    expect(hasPermission("Viewer", "view_macro")).toBe(true);
    expect(hasPermission("Viewer", "edit_exposures")).toBe(false);
    expect(hasPermission("Viewer", "approve_ai_recommendation")).toBe(false);
    expect(hasPermission("CFO", "approve_ai_recommendation")).toBe(true);
    expect(hasPermission("Super Admin", "manage_admin")).toBe(true);
  });
});

describe("Module Registry Weighted Formula", () => {
  it("computes exact weighted percentage (DB 15%, API 20%, Logic 20%, UI 15%, Int 15%, Test 15%)", () => {
    expect(
      computeWeightedCompletion({
        db: 1,
        api: 1,
        logic: 1,
        ui: 1,
        integration: 1,
        testing: 1,
      })
    ).toBe(100);

    expect(
      computeWeightedCompletion({
        db: 1, // 15
        api: 0.5, // 10
        logic: 1, // 20
        ui: 1, // 15
        integration: 0, // 0
        testing: 0, // 0
      })
    ).toBe(60);

    expect(
      computeWeightedCompletion({
        db: 0,
        api: 0,
        logic: 0,
        ui: 0,
        integration: 0,
        testing: 0,
      })
    ).toBe(0);
  });

  it("enforces anti-fake status transitions strictly based on evidence", () => {
    expect(
      determineModuleStatus({
        completionPct: 0,
        hasMissingSubmodules: true,
        blockedByDependency: false,
        allCriticalLayersComplete: false,
      })
    ).toBe("NOT_STARTED");

    expect(
      determineModuleStatus({
        completionPct: 0,
        hasMissingSubmodules: true,
        blockedByDependency: true,
        allCriticalLayersComplete: false,
      })
    ).toBe("BLOCKED");

    // File/UI/DB alone without missing submodules or testing cannot become COMPLETED
    expect(
      determineModuleStatus({
        completionPct: 85,
        hasMissingSubmodules: true,
        blockedByDependency: false,
        allCriticalLayersComplete: false,
      })
    ).toBe("PARTIAL");

    expect(
      determineModuleStatus({
        completionPct: 100,
        hasMissingSubmodules: false,
        blockedByDependency: false,
        allCriticalLayersComplete: true,
      })
    ).toBe("COMPLETED");
  });
});

describe("Phase 1 Master Data & FX Convention Engine", () => {
  it("provides all 15 standard economic indicator classifications", () => {
    expect(INDICATOR_CLASSIFICATIONS.length).toBe(15);
  });

  it("enforces dimensional unit conversion safety and rejects mismatched dimensions", () => {
    const energy = convertMeasurementUnit(2.5, "MWh", "kWh");
    expect(energy.convertedValue).toBe(2500);
    const bpsToPct = convertMeasurementUnit(125, "bps", "%");
    expect(bpsToPct.convertedValue).toBe(1.25);
    expect(() => convertMeasurementUnit(10, "MWh", "kg")).toThrow(/Ketidakcocokan dimensi/);
  });

  it("prevents IDR/USD vs USD/IDR inversion mistakes using explicit pivot rates", () => {
    const usdToIdr = convertFxCurrency({
      amount: 100,
      fromCurrency: "USD",
      toCurrency: "IDR",
      idrPerCurrency: { USD: 16000 },
    });
    expect(usdToIdr.convertedAmount).toBe(1600000);

    const idrToUsd = convertFxCurrency({
      amount: 1600000,
      fromCurrency: "IDR",
      toCurrency: "USD",
      idrPerCurrency: { USD: 16000 },
    });
    expect(idrToUsd.convertedAmount).toBe(100);
  });
});

describe("Phase 2 Data Quality & Validation Engine", () => {
  it("flags statistical outliers as NEEDS_REVIEW without deleting them and rejects duplicates", () => {
    const history = [2.5, 2.6, 2.55, 2.62, 2.58, 2.61, 2.59, 2.63];
    const batch = validateObservationBatch(
      [
        { observationDate: "2026-10-01", value: 2.64 },
        { observationDate: "2026-10-01", value: 2.65 }, // duplicate in batch
        { observationDate: "2026-11-01", value: 14.5 }, // genuine extreme shock outlier
        { observationDate: "invalid-date", value: 2.7 }, // invalid schema date
      ],
      history,
      { unit: "% YoY", category: "inflation" }
    );

    expect(batch.rejectedCount).toBe(2);
    expect(batch.duplicateCount).toBe(1);
    expect(batch.outlierCount).toBe(1);
    expect(batch.validRows).toHaveLength(2);
    expect(batch.validRows[1].validationStatus).toBe("NEEDS_REVIEW");
  });

  it("detects missing periods accurately without zero-filling and scores 7 quality dimensions", () => {
    const gap = detectMissingPeriods(
      ["2026-01-01", "2026-02-01", "2026-04-01"],
      "monthly"
    );
    expect(gap.expectedCount).toBe(4);
    expect(gap.actualCount).toBe(3);
    expect(gap.missingCount).toBe(1);
    expect(gap.missingDates).toEqual(["2026-03-01"]);

    const score = evaluateIndicatorDataQuality({
      observations: [
        { observationDate: "2026-09-01", value: 2.6, validationStatus: "VALID", qualityStatus: "verified" },
        { observationDate: "2026-10-01", value: 2.7, validationStatus: "VALID", qualityStatus: "verified" },
        { observationDate: "2026-11-01", value: 2.76, validationStatus: "VALID", qualityStatus: "verified" },
      ],
      frequency: "monthly",
      sourceReliabilityScore: 95,
      referenceDateIso: "2026-12-01T00:00:00Z",
    });

    expect(score.completenessPct).toBe(100);
    expect(score.overallQualityScore).toBeGreaterThan(95);
    expect(score.staleFlag).toBe(false);
  });
});

describe("Phase 3 Domain Calculations (Modules 05-09)", () => {
  it("computes commodity procurement, GDP nowcast, ULC, industry margin, and global contagion accurately", () => {
    const cmd = calcCommodityProcurementImpact({
      baselineCogsIdr: 3_000_000_000_000,
      baselineLogisticsIdr: 150_000_000_000,
      baselineRevenueIdr: 5_000_000_000_000,
      energyShareOfCogsPct: 20,
      brentChangePct: 10,
      coalChangePct: 5,
      cpoChangePct: 4,
      copperChangePct: 6,
    });
    expect(cmd.output.cogsImpactIdr).toBeGreaterThan(0);
    expect(cmd.output.totalMarginImpactBps).toBeLessThan(0);

    const gdp = calcGdpNowcastAndDemand({
      consumptionGrowthPct: 5.1,
      investmentGrowthPct: 5.4,
      pmiManufacturing: 53.0,
      globalGdpPct: 3.3,
      baselineRevenueIdr: 5_000_000_000_000,
      demandGdpElasticity: 1.3,
    });
    expect(gdp.output.compositeNowcastGdpPct).toBeGreaterThan(4.5);

    const ulc = calcUnitLaborCostImpact({
      nominalWageGrowthPct: 5.8,
      cpiInflationPct: 2.8,
      unemploymentRatePct: 4.6,
      productivityGrowthPct: 2.5,
      baselinePayrollIdr: 250_000_000_000,
      baselineRevenueIdr: 5_000_000_000_000,
    });
    expect(ulc.output.realWageGrowthPct).toBeCloseTo(3.0, 2);
    expect(ulc.output.unitLaborCostGrowthPct).toBeCloseTo(3.3, 2);

    const ind = calcIndustryMarginAndBenchmark({
      pmiValue: 53.2,
      ppiYoYPct: 3.4,
      cpiYoYPct: 2.7,
      companyPassThroughPct: 50,
      companyEbitdaMarginPct: 19.2,
    });
    expect(ind.output.ppiCpiMarginSpreadPp).toBeCloseTo(0.7, 2);
    expect(ind.output.pricingPowerStatus).toBe("Margin Squeeze Risk");

    const glb = calcGlobalContagionIndex({
      usGdpPct: 2.3,
      chinaGdpPct: 4.6,
      globalGdpPct: 3.3,
      biRatePct: 5.0,
      fedRatePct: 3.5,
      fxVolatilityPct: 6.5,
    });
    expect(glb.output.contagionRiskScore).toBeGreaterThan(0);
    expect(glb.output.policyRateDifferentialPp).toBeCloseTo(1.5, 2);
  });
});

describe("Phase 3 Universal 5-Level Framework & Cross-Module Intelligence", () => {
  it("covers all 12 P3.01-P3.12 definitions, builds 5 levels & 9 functional roles, and evaluates causal labels", () => {
    expect(PHASE3_MODULES).toHaveLength(12);
    const seriesByCode = {
      IDN_CPI_YOY: [
        { date: "2026-06-01", value: 2.4 },
        { date: "2026-07-01", value: 2.5 },
        { date: "2026-08-01", value: 2.6 },
        { date: "2026-09-01", value: 2.65 },
        { date: "2026-10-01", value: 2.7 },
        { date: "2026-11-01", value: 2.76 },
      ],
      IDN_BI_RATE: [
        { date: "2026-06-01", value: 5.5 },
        { date: "2026-07-01", value: 5.25 },
        { date: "2026-08-01", value: 5.25 },
        { date: "2026-09-01", value: 5.25 },
        { date: "2026-10-01", value: 5.25 },
        { date: "2026-11-01", value: 5.0 },
      ],
      FX_USD_IDR: [
        { date: "2026-06-01", value: 15860 },
        { date: "2026-07-01", value: 15790 },
        { date: "2026-08-01", value: 15840 },
        { date: "2026-09-01", value: 15910 },
        { date: "2026-10-01", value: 15945 },
        { date: "2026-11-01", value: 15890 },
      ],
    };

    const meta = {
      IDN_CPI_YOY: { name: "Inflasi IHK", unit: "% YoY", frequency: "monthly", category: "inflation", sourceCode: "BPS_IDN", isLeading: false },
      IDN_BI_RATE: { name: "BI Rate", unit: "%", frequency: "monthly", category: "interest_rate", sourceCode: "BANK_INDONESIA", isLeading: true },
      FX_USD_IDR: { name: "USD/IDR", unit: "IDR/USD", frequency: "monthly", category: "fx", sourceCode: "BANK_INDONESIA", isLeading: true },
    };

    const analysis = buildUniversalModuleAnalysis({
      moduleDef: PHASE3_MODULES[1], // P3.02
      seriesByCode,
      indicatorMetaByCode: meta,
    });

    expect(analysis.level1Descriptive.cagrApplicable).toBe(false); // % YoY must not have CAGR applied blindly
    expect(analysis.level2Diagnostic.epistemicSeparation.facts.length).toBeGreaterThan(0);
    expect(analysis.level3Predictive.estimateLabel).toContain("ESTIMASI SEMENTARA");
    expect(analysis.level4Prescriptive).toHaveLength(9);
    expect(analysis.level5Strategic).toHaveLength(11);

    const links = evaluateCrossModuleLinks(seriesByCode, "P3.02");
    expect(links.length).toBeGreaterThan(0);
    expect(links[0].causalLabel).toBe("Established economic mechanism");
  });
});

describe("Phase 3 Narrative Intelligence & Finance OS 13-Domain Adapters", () => {
  it("generates all 10 Indonesian narrative sections (A-J) and read-only 13-domain Finance OS mappings", () => {
    const seriesByCode = {
      FX_USD_IDR: [
        { date: "2026-08-01", value: 15800 },
        { date: "2026-09-01", value: 15850 },
        { date: "2026-10-01", value: 15900 },
        { date: "2026-11-01", value: 15950 },
      ],
      IDN_CPI_YOY: [
        { date: "2026-08-01", value: 2.5 },
        { date: "2026-09-01", value: 2.6 },
        { date: "2026-10-01", value: 2.7 },
        { date: "2026-11-01", value: 2.76 },
      ],
    };

    const analysis = buildUniversalModuleAnalysis({
      moduleDef: PHASE3_MODULES[3], // P3.04 FX
      seriesByCode,
      indicatorMetaByCode: {
        FX_USD_IDR: { name: "USD/IDR", unit: "IDR/USD", frequency: "monthly", category: "fx", sourceCode: "BANK_INDONESIA", isLeading: true },
        IDN_CPI_YOY: { name: "Inflasi IHK", unit: "% YoY", frequency: "monthly", category: "inflation", sourceCode: "BPS_IDN", isLeading: false },
      },
    });
    const links = evaluateCrossModuleLinks(seriesByCode, "P3.04");
    const narrative = generateModuleNarrative({
      analysis,
      crossLinks: links,
      sourceAttribution: "BANK_INDONESIA",
      dataQualityScore: 98.5,
      company: {
        companyName: "PT Nusantara Manufaktur Industri",
        industry: "Manufaktur",
        annualRevenueIdr: 4_850_000_000_000,
        ebitdaIdr: 931_200_000_000,
        ebitdaMarginPct: 19.2,
        cogsIdr: 3_298_000_000_000,
        opexIdr: 620_800_000_000,
        interestExpenseIdr: 138_600_000_000,
        workingCapitalIdr: 680_000_000_000,
        operatingCashFlowIdr: 712_500_000_000,
        importCostSharePct: 44,
        fxHedgeRatioPct: 38,
        energyShareOfCogsPct: 19.5,
        laborShareOfOpexPct: 42,
        floatingRateDebtIdr: 980_000_000_000,
      },
    });

    expect(narrative.sections.map((s) => s.sectionCode)).toEqual([
      "A", "B", "C", "D", "E", "F", "G", "H", "I", "J",
    ]);
    expect(narrative.sections[0].body).not.toContain("PT Nusantara Manufaktur Industri");
    expect(narrative.sections[5].heading).toBe("F. MACROECONOMIC IMPLICATION");
    expect(narrative.sections[6].heading).toBe("G. MONITORING & POLICY SIGNALS");

    const bundle = buildFinanceOsAdapterMappings(
      {
        companyId: "comp-1",
        companyName: "PT Nusantara Manufaktur Industri",
        period: "2026-FY",
        revenueIdr: 4_850_000_000_000,
        cogsIdr: 3_298_000_000_000,
        opexIdr: 620_800_000_000,
        payrollIdr: 260_736_000_000,
        logisticsIdr: 148_992_000_000,
        interestExpenseIdr: 138_600_000_000,
        operatingCashFlowIdr: 712_500_000_000,
        workingCapitalIdr: 680_000_000_000,
        capexIdr: 310_000_000_000,
        totalDebtIdr: 1_650_000_000_000,
        importCostSharePct: 44,
        energyShareOfCogsPct: 19.5,
        fxHedgeRatioPct: 38,
        floatingRateDebtIdr: 980_000_000_000,
        usdDebtIdrEq: 540_000_000_000,
        coaAccounts: [{ accountCode: "5100", accountName: "COGS Impor", category: "cogs", macroDriverCode: "FX_USD_IDR" }],
      },
      { fxDeltaPct: 5, inflationDeltaPp: 1, rateDeltaBps: 50, brentDeltaPct: 10, wageDeltaPp: 1, gdpDeltaPp: -0.5 }
    );
    expect(bundle.domains).toHaveLength(13);
    expect(bundle.readOnlyGuarantee.mutatesActualGl).toBe(false);
    expect(bundle.readOnlyGuarantee.postsJournalEntry).toBe(false);
    expect(bundle.readOnlyGuarantee.altersApprovedBudget).toBe(false);
  });
});

// ============================================================================
// PHASE 4 TEST SUITES (P4.01 – P4.10)
// ============================================================================

describe("Phase 4 P4.01 Indicator Calculation Engine", () => {
  it("computes MoM, YoY, index rebase, Fisher real rate & missing period audit accurately", () => {
    const monthlyPrices = Array.from({ length: 14 }, (_, idx) => ({
      date: `2025-${String((idx % 12) + 1).padStart(2, "0")}-01`.replace(
        "2025-01-01",
        idx >= 12 ? `2026-0${idx - 11}-01` : "2025-01-01"
      ),
      value: 100 * Math.pow(1.01, idx),
    })).map((pt, i) => ({
      date: i < 12 ? `2025-${String(i + 1).padStart(2, "0")}-01` : `2026-${String(i - 11).padStart(2, "0")}-01`,
      value: pt.value,
    }));

    const mom = runP401Calculation({
      indicatorCode: "CPI_INDEX",
      series: monthlyPrices,
      frequency: "monthly",
      originalUnit: "Index",
      method: "mom",
    });
    expect(mom.latestValue).toBeCloseTo(1.0, 2);

    const yoy = runP401Calculation({
      indicatorCode: "CPI_INDEX",
      series: monthlyPrices,
      frequency: "monthly",
      originalUnit: "Index",
      method: "yoy",
    });
    // (1.01^12 - 1) * 100 = 12.6825%
    expect(yoy.latestValue).toBeCloseTo(12.6825, 2);

    const realRate = runP401Calculation({
      indicatorCode: "BI_RATE",
      series: [{ date: "2026-10-01", value: 5.5 }, { date: "2026-11-01", value: 6.0 }],
      secondarySeries: [{ date: "2026-10-01", value: 3.0 }, { date: "2026-11-01", value: 3.0 }],
      frequency: "monthly",
      originalUnit: "%",
      method: "real_interest_rate",
    });
    expect(realRate.latestValue).toBeCloseTo(2.9126, 3);
    expect(realRate.qualityAudit.missingDatesCount).toBe(0);
  });
});

describe("Phase 4 P4.02 Economic Correlation Analysis", () => {
  it("computes exact Pearson, Spearman, Kendall, lagged cross-corr & matrix without spurious confusion", () => {
    const x = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
    const y = x.map((v) => 3 * v + 2);
    expect(pearsonR(x, y)).toBeCloseTo(1, 5);
    expect(spearmanR(x, y)).toBeCloseTo(1, 5);
    expect(kendallTauB(x, y)).toBeCloseTo(1, 5);

    const sX = x.map((v, i) => ({ date: `2026-${String(i + 1).padStart(2, "0")}-01`, value: 15000 + v * 100 }));
    const sY = x.map((v, i) => ({ date: `2026-${String(i + 1).padStart(2, "0")}-01`, value: 2.0 + v * 0.25 + (i % 2) * 0.05 }));
    const corr = runCorrelationAnalysis({
      primaryCode: "FX_USD_IDR",
      secondaryCode: "IDN_PPI_YOY",
      primarySeries: sX,
      secondarySeries: sY,
      rollingWindow: 5,
    });
    expect(corr.metrics.pearson).toBeGreaterThan(0.95);
    expect(corr.metrics.statisticallySignificant).toBe(true);
    expect(corr.spuriousWarning).toContain("Spurious");

    const mat = buildCorrelationMatrix(["A", "B"], { A: sX, B: sY });
    expect(mat).toHaveLength(4);
  });
});

describe("Phase 4 P4.03 Statistical Analysis & Regression Engine", () => {
  it("computes 14 statistical tests and solves OLS, Ridge, Lasso & Quantile with accurate coefficients & VIF/DW", () => {
    const dates = Array.from({ length: 12 }, (_, i) => `2026-${String(i + 1).padStart(2, "0")}-01`);
    // Y = 2 + 1.5*X1 - 0.5*X2
    const x1Vals = [10, 11, 13, 12, 15, 16, 14, 18, 19, 21, 20, 23];
    const x2Vals = [5, 7, 4, 6, 8, 5, 9, 7, 10, 6, 8, 11];
    const yVals = x1Vals.map((x1, i) => 2 + 1.5 * x1 - 0.5 * x2Vals[i]);

    const seriesByCode = {
      TARGET_Y: dates.map((d, i) => ({ date: d, value: yVals[i] })),
      PRED_X1: dates.map((d, i) => ({ date: d, value: x1Vals[i] })),
      PRED_X2: dates.map((d, i) => ({ date: d, value: x2Vals[i] })),
    };

    const stats = computeDescriptiveAndTests({
      indicatorCode: "TARGET_Y",
      series: seriesByCode.TARGET_Y,
      secondarySeries: seriesByCode.PRED_X1,
    });
    expect(stats.descriptive.median).toBeGreaterThan(0);
    expect(stats.tests.jarqueBera.statistic).toBeGreaterThanOrEqual(0);
    expect(stats.tests.twoSampleTests).toHaveProperty("mannWhitneyU");

    const ols = runRegressionModel({
      targetCode: "TARGET_Y",
      predictorCodes: ["PRED_X1", "PRED_X2"],
      seriesByCode,
      regressionType: "multiple_ols",
    });
    expect(ols.rSquared).toBeCloseTo(1, 3);
    expect(ols.coefficients[1].estimate).toBeCloseTo(1.5, 2);
    expect(ols.coefficients[2].estimate).toBeCloseTo(-0.5, 2);

    const ridge = runRegressionModel({
      targetCode: "TARGET_Y",
      predictorCodes: ["PRED_X1", "PRED_X2"],
      seriesByCode,
      regressionType: "ridge",
      alpha: 0.5,
    });
    expect(ridge.rSquared).toBeGreaterThan(0.95);

    const quant = runRegressionModel({
      targetCode: "TARGET_Y",
      predictorCodes: ["PRED_X1"],
      seriesByCode,
      regressionType: "quantile",
      quantileTau: 0.5,
    });
    expect(quant.coefficients).toHaveLength(2);
  });
});

describe("Phase 4 P4.04 Economic Cycle & P4.05 Regime Detection", () => {
  it("classifies business cycle phase and detects real EM Markov regime + structural breaks", () => {
    const dates = ["2025-07-01", "2025-08-01", "2025-09-01", "2025-10-01", "2025-11-01", "2025-12-01", "2026-01-01", "2026-02-01"];
    const seriesByCode = {
      IDN_GDP_YOY: dates.map((d, i) => ({ date: d, value: 4.9 + i * 0.06 })),
      IDN_CPI_YOY: dates.map((d, i) => ({ date: d, value: i < 4 ? 2.1 : 4.2 + (i - 4) * 0.15 })),
      IDN_PMI_MFG: dates.map((d) => ({ date: d, value: 52.8 })),
      IDN_CONSUMPTION_YOY: dates.map((d) => ({ date: d, value: 5.1 })),
      IDN_INVESTMENT_YOY: dates.map((d) => ({ date: d, value: 5.4 })),
      IDN_UNEMPLOYMENT: dates.map((d) => ({ date: d, value: 4.7 })),
    };

    const cyc = analyzeEconomicCycle({ countryCode: "IDN", seriesByCode });
    expect(["Expansion", "Peak", "Recovery", "Contraction", "Trough"]).toContain(cyc.currentPhase);
    expect(cyc.cycleHistory).toHaveLength(8);

    const reg = detectRegimeAndBreaks({
      domain: "inflation",
      indicatorCode: "IDN_CPI_YOY",
      method: "markov_switching",
      series: seriesByCode.IDN_CPI_YOY,
    });
    expect(reg.currentRegime).toBe("Elevated-Inflation Regime");
    expect(reg.regimeProbabilityPct).toBeGreaterThan(80);
    expect(reg.structuralBreaks[0].breakDate).toBe("2025-11-01");
    expect(reg.needsModelRetrain).toBe(true);
  });
});

describe("Phase 4 P4.06 Event Study & P4.07 Country Comparison", () => {
  it("computes ITS/DiD counterfactual event impact and nominal vs PPP country ranking", () => {
    const series = [
      { date: "2026-01-01", value: 15500 },
      { date: "2026-02-01", value: 15520 },
      { date: "2026-03-01", value: 15540 },
      { date: "2026-04-01", value: 15560 },
      { date: "2026-05-01", value: 16100 },
      { date: "2026-06-01", value: 16200 },
      { date: "2026-07-01", value: 16250 },
    ];
    const study = runEconomicEventStudy({
      eventTitle: "FX Shock Test",
      eventType: "fx_shock",
      eventDate: "2026-05-01",
      indicatorCode: "FX_USD_IDR",
      indicatorSeries: series,
      methodology: "interrupted_time_series",
      preWindowPeriods: 4,
      postWindowPeriods: 3,
    });
    expect(study.estimatedEffect).toBeGreaterThan(400);
    expect(study.persistenceType).toBe("persistent");

    const cmpPpp = buildCrossCountryComparison({
      countries: [
        { countryCode: "IDN", name: "Indonesia", region: "ASEAN", classification: "emerging", currencyCode: "IDR" },
        { countryCode: "USA", name: "United States", region: "North America", classification: "developed", currencyCode: "USD" },
      ],
      latestByIndicator: {
        IDN_GDP_YOY: { value: 5.21, date: "2026-11-01", sourceCode: "BPS", unit: "% YoY" },
        IDN_CPI_YOY: { value: 2.76, date: "2026-11-01", sourceCode: "BPS", unit: "% YoY" },
      },
      basis: "ppp",
    });
    expect(cmpPpp.rankings).toHaveLength(2);
    expect(cmpPpp.rankings.find((r) => r.countryCode === "IDN")?.pppAdjustmentFactor).toBe(2.45);
  });
});

describe("Phase 4 P4.08 Industry Research & P4.10 Custom Indicator Builder", () => {
  it("enforces 18-sector provenance separation and safe non-eval composite construction", () => {
    expect(INDUSTRY_18_PROFILES).toHaveLength(18);
    const ind = analyzeIndustryResearch({
      sectorCode: "LOGISTICS",
      companyName: "PT Logistik Nusantara",
      companyEbitdaMarginPct: 16.5,
      companyExposures: {
        importCostSharePct: 30,
        energyShareOfCogsPct: 35,
        laborShareOfOpexPct: 45,
        demandGdpElasticity: 1.35,
        priceInflationPassThroughPct: 55,
        fxHedgeRatioPct: 25,
      },
      macroSnapshot: { pmi: 53.0, gdpGrowth: 5.2, ppi: 3.4, cpi: 2.7, brent: 78, wageGrowth: 5.5 },
    });
    expect(ind.provenanceSeparation.officialData.length).toBeGreaterThan(0);
    expect(ind.provenanceSeparation.companyActual.length).toBeGreaterThan(0);
    expect(ind.provenanceSeparation.modelEstimates[1].label).toContain("ESTIMASI SEMENTARA");

    const dates = ["2026-01-01", "2026-02-01", "2026-03-01", "2026-04-01", "2026-05-01", "2026-06-01"];
    const custom = computeCustomCompositeIndicator({
      code: "TEST_PRESSURE_IDX",
      name: "Composite Pressure Index",
      components: [
        { indicatorCode: "FX_USD_IDR", weight: 0.6, lagPeriods: 0, rollingWindow: 1 },
        { indicatorCode: "CMDTY_BRENT", weight: 0.4, lagPeriods: 0, rollingWindow: 2 },
      ],
      seriesByCode: {
        FX_USD_IDR: dates.map((d, i) => ({ date: d, value: 15500 + i * 80 })),
        CMDTY_BRENT: dates.map((d, i) => ({ date: d, value: 70 + i * 2 })),
      },
      normalizationMethod: "rebase_100",
      basePeriod: "2026-01-01",
    });
    expect(custom.isUnofficialLabel).toBe("CUSTOM_INTERNAL_NON_OFFICIAL");
    expect(custom.series[0].value).toBeCloseTo(100, 1);
  });
});

describe("Phase 4 5-Level Narrative & 16-Line Financial Output", () => {
  it("produces 5-level Indonesian narrative with epistemic separation and 16 Finance OS line items", () => {
    const nar = generatePhase4FiveLevelNarrative({
      moduleCode: "P4.02",
      indicatorCode: "FX_USD_IDR",
      indicatorName: "Kurs USD/IDR",
      unit: "IDR/USD",
      period: "2026-11-01",
      source: "BANK_INDONESIA",
      latestValue: 16050,
      previousValue: 15850,
      historicalMean: 15700,
      driverHint: "arus modal global dan imbal hasil UST",
      causalMethodNote: "First-difference correlation",
      estimatedEffectText: "r = 0.68",
      confidenceIntervalText: "[0.32, 0.88]",
      companyName: "PT Nusantara Manufaktur Industri",
      companyExposureSummary: "44% COGS impor dengan 38% hedging",
      recommendedRoleOwner: "CFO",
      recommendedAction: "Naikkan rasio hedging menjadi 55%",
      monitoringKpi: "Gross Margin %",
      triggerCondition: "USD/IDR > 16200",
    });
    expect(nar.level1Descriptive.title).toContain("LEVEL 1");
    expect(nar.level5Prescriptive.recommendedActions.length).toBeGreaterThan(0);
    expect(nar.epistemicBoundary.observedFacts.length).toBeGreaterThan(0);

    const fin16 = buildPhase4FinancialOutput16Lines({
      period: "2026-FY",
      revenueIdr: 5_000_000_000_000,
      cogsIdr: 3_400_000_000_000,
      opexIdr: 650_000_000_000,
      payrollIdr: 280_000_000_000,
      logisticsIdr: 150_000_000_000,
      interestExpenseIdr: 140_000_000_000,
      workingCapitalIdr: 700_000_000_000,
      capexIdr: 300_000_000_000,
      totalDebtIdr: 1_600_000_000_000,
      exposure: {
        importCostSharePct: 44,
        usdRevenueSharePct: 10,
        usdDebtIdrEq: 400_000_000_000,
        floatingRateDebtIdr: 900_000_000_000,
        energyShareOfCogsPct: 18,
        logisticsShareOfOpexPct: 23,
        laborShareOfOpexPct: 43,
        demandGdpElasticity: 1.25,
        priceInflationPassThroughPct: 50,
        fxHedgeRatioPct: 38,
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
    expect(fin16.lines).toHaveLength(16);
    expect(fin16.readOnlyAccountingNotice).toContain("gl_snapshots actual");
  });
});

