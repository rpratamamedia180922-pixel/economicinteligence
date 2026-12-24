import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  DEFAULT_MONOPOLY_PARAMS,
  MONOPOLY_CASE_STUDIES,
  MONOPOLY_PRESETS,
  buildArbitrageSweep,
  buildDeepWelfareBreakdown,
  buildMcMarkupSweep,
  buildTaxVsPerfectPdAnalysis,
  buildWelfareAnalysis,
  clearMonopolyScenarios,
  deleteMonopolyScenario,
  loadSavedMonopolyScenarios,
  runMonopolyPricingSimulation,
  runPolicyCrossSubsidyMarginSimulation,
  saveMonopolyScenario,
} from "../src/engines/monopolyPricingEngine";
import {
  THEORY_HUB_MODULES,
  getModulesForCategory,
} from "../src/components/TheoryHubCategoryNav";

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
}

describe("Monopoly Pricing & Price Discrimination Engine", () => {
  beforeEach(() => {
    vi.stubGlobal("window", { localStorage: createMemoryStorage() });
  });

  it("satisfies total surplus conservation (CS + PS + DWL = TS_comp) across all 5 regimes", () => {
    const res = runMonopolyPricingSimulation(DEFAULT_MONOPOLY_PARAMS);
    expect(res.allRegimes.length).toBe(5);

    const tsComp = res.competitive.totalSurplusMIdr;
    expect(res.competitive.deadweightLossMIdr).toBe(0);

    for (const r of res.allRegimes) {
      const total = r.consumerSurplusMIdr + r.operatingSurplusMIdr + r.deadweightLossMIdr;
      expect(Math.abs(total - tsComp)).toBeLessThan(1.5);
    }
  });

  it("proves 1st-degree price discrimination achieves competitive output, zero DWL, and 100% surplus capture", () => {
    const res = runMonopolyPricingSimulation({
      ...DEFAULT_MONOPOLY_PARAMS,
      pricingRegime: "first_degree",
      regulationCapKIdr: 0,
    });
    const first = res.active;

    expect(first.totalOutputKUnits).toBe(res.competitive.totalOutputKUnits);
    expect(first.deadweightLossMIdr).toBeLessThan(0.5);
    expect(first.consumerSurplusMIdr).toBe(0);
    expect(first.captureSharePct).toBeCloseTo(100, 0);
    expect(first.profitMIdr).toBeGreaterThan(res.uniform.profitMIdr);
  });

  it("models 2nd-degree block pricing expanding output and reducing DWL vs uniform monopoly", () => {
    const res = runMonopolyPricingSimulation({
      ...DEFAULT_MONOPOLY_PARAMS,
      pricingRegime: "second_degree",
      blockTiersSpreadIdx: 70,
    });
    expect(res.blocks.length).toBe(3);
    expect(res.blocks[0].priceKIdr).toBeGreaterThanOrEqual(res.blocks[1].priceKIdr);
    expect(res.blocks[1].priceKIdr).toBeGreaterThanOrEqual(res.blocks[2].priceKIdr);
    expect(res.active.totalOutputKUnits).toBeGreaterThan(res.uniform.totalOutputKUnits);
    expect(res.active.deadweightLossMIdr).toBeLessThan(res.uniform.deadweightLossMIdr);
  });

  it("follows the inverse-elasticity Lerner rule under 3rd-degree segmentation", () => {
    const res = runMonopolyPricingSimulation({
      ...DEFAULT_MONOPOLY_PARAMS,
      pricingRegime: "third_degree",
      segAInterceptKIdr: 220,
      segAElasticityIdx: 24,
      segBInterceptKIdr: 135,
      segBElasticityIdx: 78,
      arbitrageLeakagePct: 0,
    });

    expect(res.segA.priceKIdr).toBeGreaterThan(res.segB.priceKIdr);
    expect(res.segA.lernerIndex).toBeGreaterThan(res.segB.lernerIndex);
    expect(res.active.profitMIdr).toBeGreaterThanOrEqual(res.uniform.profitMIdr);

    // Check inverse elasticity identity: Lerner ≈ 1 / |E|
    expect(
      Math.abs(res.segA.lernerIndex - 1 / res.segA.elasticityAbs)
    ).toBeLessThan(0.05);
    expect(
      Math.abs(res.segB.lernerIndex - 1 / res.segB.elasticityAbs)
    ).toBeLessThan(0.05);
  });

  it("erodes 3rd-degree profit and price gap as arbitrage leakage rises", () => {
    const sweep = buildArbitrageSweep(DEFAULT_MONOPOLY_PARAMS);
    expect(sweep.length).toBe(7);
    expect(sweep[sweep.length - 1].priceGapABKIdr).toBeLessThan(
      sweep[0].priceGapABKIdr
    );
    expect(sweep[sweep.length - 1].profitThirdDegreeMIdr).toBeLessThan(
      sweep[0].profitThirdDegreeMIdr
    );

    const mcSweep = buildMcMarkupSweep(DEFAULT_MONOPOLY_PARAMS);
    expect(mcSweep.length).toBe(9);
    expect(mcSweep[mcSweep.length - 1].uniformPriceKIdr).toBeGreaterThan(
      mcSweep[0].uniformPriceKIdr
    );
    expect(mcSweep[mcSweep.length - 1].uniformLernerIndex).toBeLessThan(
      mcSweep[0].uniformLernerIndex
    );
  });

  it("includes 4 presets, 6 RI/classical cases, and registers inside Ekonomi Mikro Hub category", () => {
    expect(MONOPOLY_PRESETS.length).toBe(4);
    expect(MONOPOLY_CASE_STUDIES.length).toBe(6);

    const idnCases = MONOPOLY_CASE_STUDIES.filter(
      (c) => c.categoryTag === "Pasar Indonesia"
    );
    const clsCases = MONOPOLY_CASE_STUDIES.filter(
      (c) => c.categoryTag === "Ilustrasi Teori Klasik"
    );
    expect(idnCases.length).toBe(3);
    expect(clsCases.length).toBe(3);

    const microModules = getModulesForCategory("micro");
    expect(microModules.length).toBeGreaterThanOrEqual(6);
    expect(microModules.some((m) => m.id === "monopoly")).toBe(true);
    expect(
      THEORY_HUB_MODULES.some((m) => m.targetId === "monopoly-pricing-simulator")
    ).toBe(true);
  });

  it("enforces max 6 saved scenarios with delete and clear in localStorage", () => {
    const activeCase = MONOPOLY_CASE_STUDIES[0];
    const baseResult = runMonopolyPricingSimulation(DEFAULT_MONOPOLY_PARAMS);

    for (let i = 1; i <= 8; i++) {
      saveMonopolyScenario(`Mono ${i}`, activeCase, DEFAULT_MONOPOLY_PARAMS, baseResult);
    }
    const saved = loadSavedMonopolyScenarios();
    expect(saved.length).toBe(6);
    expect(saved[0].name).toBe("Mono 8");

    expect(deleteMonopolyScenario(saved[0].id).length).toBe(5);
    expect(clearMonopolyScenarios().length).toBe(0);
    expect(loadSavedMonopolyScenarios().length).toBe(0);
  });

  it("computes exact CS, PS, and DWL share breakdown and deltas vs uniform monopoly for degrees 1, 2, and 3", () => {
    const sim = runMonopolyPricingSimulation({
      ...DEFAULT_MONOPOLY_PARAMS,
      segAInterceptKIdr: 220,
      segAElasticityIdx: 24,
      segBInterceptKIdr: 135,
      segBElasticityIdx: 78,
      arbitrageLeakagePct: 0,
    });
    const analysis = buildWelfareAnalysis(sim, {
      ...DEFAULT_MONOPOLY_PARAMS,
      segAInterceptKIdr: 220,
      segAElasticityIdx: 24,
      segBInterceptKIdr: 135,
      segBElasticityIdx: 78,
      arbitrageLeakagePct: 0,
    });

    expect(analysis.rows.length).toBe(5);
    expect(analysis.discriminationRows.length).toBe(3);

    for (const r of analysis.rows) {
      expect(
        Math.abs(r.csSharePct + r.psSharePct + r.dwlSharePct - 100)
      ).toBeLessThan(0.5);
    }

    const d1 = analysis.discriminationRows.find((r) => r.regime === "first_degree")!;
    const d2 = analysis.discriminationRows.find((r) => r.regime === "second_degree")!;
    const d3 = analysis.discriminationRows.find((r) => r.regime === "third_degree")!;
    expect(d1.efficiencyPct).toBeCloseTo(100, 0);
    expect(d1.deltaDwlVsUniformMIdr).toBeLessThan(0);
    expect(d2.deltaDwlVsUniformMIdr).toBeLessThan(0);
    expect(d3.deltaPsVsUniformMIdr).toBeGreaterThanOrEqual(0);

    // 3rd-degree segment shift: inelastic segment A loses CS while elastic segment B gains CS
    expect(analysis.thirdDegreeSegments.length).toBe(2);
    expect(analysis.thirdDegreeSegments[0].deltaCsMIdr).toBeLessThan(0);
    expect(analysis.thirdDegreeSegments[1].deltaCsMIdr).toBeGreaterThan(0);
  });

  it("breaks down CS by segment (A & B) and separates gross PS from net profit after FC", () => {
    const params = {
      ...DEFAULT_MONOPOLY_PARAMS,
      regulationCapKIdr: 0,
    };
    const sim = runMonopolyPricingSimulation(params);
    const deep = buildDeepWelfareBreakdown(sim, params);

    expect(deep.rows.length).toBe(5);
    expect(deep.csCompSegAMIdr + deep.csCompSegBMIdr).toBeCloseTo(deep.tsCompMIdr, 0);

    for (const r of deep.rows) {
      expect(Math.abs(r.csSegAMIdr + r.csSegBMIdr - r.csTotalMIdr)).toBeLessThan(0.5);
      expect(Math.abs(r.netProfitMIdr - (r.psGrossMIdr - r.fixedCostMIdr))).toBeLessThan(0.5);
      expect(Math.abs(r.csRetainedPct + r.psCapturedPct + r.dwlLostPct - 100)).toBeLessThan(0.6);
    }

    const d1 = deep.rows.find((r) => r.regime === "first_degree")!;
    expect(d1.csSegAMIdr).toBe(0);
    expect(d1.csSegBMIdr).toBe(0);
    expect(d1.psGrossMIdr).toBeCloseTo(deep.tsCompMIdr, 0);
  });

  it("proves 1st-degree price discrimination vs quantity tax Harberger DWL and equivalence theorems", () => {
    const params = {
      ...DEFAULT_MONOPOLY_PARAMS,
      regulationCapKIdr: 0,
    };
    const taxAnalysis = buildTaxVsPerfectPdAnalysis(params, 24);
    expect(taxAnalysis.outcomes.length).toBe(4);
    expect(taxAnalysis.taxSweep.length).toBe(19);

    const d1NoTax = taxAnalysis.outcomes.find((o) => o.id === "first_degree_no_tax")!;
    const compTax = taxAnalysis.outcomes.find((o) => o.id === "competitive_tax")!;
    const d1Tax = taxAnalysis.outcomes.find((o) => o.id === "first_degree_tax")!;

    expect(d1NoTax.allocativeEfficiencyPct).toBeCloseTo(100, 0);
    expect(d1NoTax.dwlMIdr).toBe(0);
    expect(d1NoTax.csMIdr).toBe(0);

    // Same unit tax produces identical output, tax revenue, DWL, and efficiency under competition and 1st-degree PD
    expect(compTax.outputKUnits).toBe(d1Tax.outputKUnits);
    expect(compTax.taxRevenueMIdr).toBe(d1Tax.taxRevenueMIdr);
    expect(compTax.dwlMIdr).toBe(d1Tax.dwlMIdr);
    expect(compTax.allocativeEfficiencyPct).toBe(d1Tax.allocativeEfficiencyPct);
    expect(compTax.csMIdr).toBeCloseTo(d1Tax.psMIdr, 1);
    expect(compTax.dwlMIdr).toBeGreaterThan(0);

    for (const o of taxAnalysis.outcomes) {
      expect(
        Math.abs(o.csSharePct + o.psSharePct + o.taxSharePct + o.dwlSharePct - 100)
      ).toBeLessThan(0.6);
    }

    // DWL is zero at t=0 and grows with tax rate
    expect(taxAnalysis.taxSweep[0].dwlTaxMIdr).toBe(0);
    expect(taxAnalysis.taxSweep[taxAnalysis.taxSweep.length - 1].dwlTaxMIdr).toBeGreaterThan(
      taxAnalysis.taxSweep[4].dwlTaxMIdr
    );

    // Equivalent tax t* = P_uniform - MC reproduces uniform monopoly DWL
    const eqTaxAnalysis = buildTaxVsPerfectPdAnalysis(
      params,
      taxAnalysis.equivalentTaxForUniformKIdr
    );
    const eqCompTax = eqTaxAnalysis.outcomes.find((o) => o.id === "competitive_tax")!;
    const uniNoTax = eqTaxAnalysis.outcomes.find((o) => o.id === "uniform_no_tax")!;
    expect(Math.abs(eqCompTax.dwlMIdr - uniNoTax.dwlMIdr)).toBeLessThan(2.0);
  });

  it("models budget-neutral cross-subsidy (A -> B) and maximum profit margin cap regulation", () => {
    const params = {
      ...DEFAULT_MONOPOLY_PARAMS,
      fixedCostMIdr: 450,
      arbitrageLeakagePct: 0,
    };
    const policy = runPolicyCrossSubsidyMarginSimulation(params, {
      crossSubsidySurchargeKIdr: 18,
      maxProfitMarginPct: 30,
    });

    expect(policy.scenarios.length).toBe(4);
    expect(policy.marginSweep.length).toBe(13);

    // Total surplus conservation across all 4 scenarios
    for (const s of policy.scenarios) {
      const sum = s.csSegAMIdr + s.csSegBMIdr + s.psGrossMIdr + s.dwlMIdr;
      expect(Math.abs(sum - policy.tsCompMIdr)).toBeLessThan(1.5);
    }

    // Cross-subsidy reduces vulnerable Segmen B price and expands its output & CS
    expect(policy.crossSubsidyOnly.pSegAKIdr).toBeGreaterThan(policy.baseline.pSegAKIdr);
    expect(policy.crossSubsidyOnly.pSegBKIdr).toBeLessThan(policy.baseline.pSegBKIdr);
    expect(policy.crossSubsidyOnly.deltaCsBVulnerableMIdr).toBeGreaterThan(0);
    expect(policy.crossSubsidyOnly.deltaOutputBVulnerableKUnits).toBeGreaterThan(0);
    expect(policy.crossSubsidyOnly.subsidyPoolMIdr).toBeGreaterThan(0);

    // Margin cap keeps firm operating margin <= maxProfitMarginPct
    expect(policy.marginCapOnly.firmOperatingMarginPct).toBeLessThanOrEqual(30.5);
    expect(policy.combined.firmOperatingMarginPct).toBeLessThanOrEqual(30.5);
    expect(policy.combined.pSegBKIdr).toBeLessThanOrEqual(policy.crossSubsidyOnly.pSegBKIdr);

    // Very tight margin cap under high fixed cost flags fixed-cost unsustainability
    const tight = runPolicyCrossSubsidyMarginSimulation(
      { ...params, fixedCostMIdr: 950 },
      {
        crossSubsidySurchargeKIdr: 10,
        maxProfitMarginPct: 8,
      }
    );
    expect(tight.combined.viableAfterFixedCost).toBe(false);
    expect(tight.combined.netProfitMIdr).toBeLessThan(0);

    // Sweep shows looser cap raises DWL (or equals) and reduces vulnerable output (or equals)
    const firstSweep = policy.marginSweep[0];
    const lastSweep = policy.marginSweep[policy.marginSweep.length - 1];
    expect(lastSweep.dwlMIdr).toBeGreaterThanOrEqual(firstSweep.dwlMIdr);
    expect(lastSweep.segBOutputKUnits).toBeLessThanOrEqual(firstSweep.segBOutputKUnits);
  });
});
