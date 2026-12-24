import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  COST_CASE_STUDIES,
  COST_PRESETS,
  DEFAULT_COST_PARAMS,
  buildDiminishingReturnsSweep,
  buildFixedCostLeverageSweep,
  buildPriceDecisionSweep,
  clearCostScenarios,
  deleteCostScenario,
  loadSavedCostScenarios,
  runCostProductionSimulation,
  saveCostScenario,
} from "../src/engines/costProductionEngine";
import {
  THEORY_HUB_CATEGORIES,
  THEORY_HUB_MODULES,
  getModulesForCategory,
  shouldShowHubSection,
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

describe("Cost, Production & Break-Even Engine", () => {
  beforeEach(() => {
    vi.stubGlobal("window", { localStorage: createMemoryStorage() });
  });

  it("generates finite positive cost curves, production curves, and 4 output zones", () => {
    const res = runCostProductionSimulation(DEFAULT_COST_PARAMS);

    expect(res.costCurves.length).toBe(21); // 0..1000 step 50
    expect(res.productionCurves.length).toBe(17); // 0..16 workers
    expect(res.zones.length).toBe(4);

    for (const pt of res.costCurves) {
      expect(Number.isFinite(pt.mcKIdr)).toBe(true);
      expect(Number.isFinite(pt.avcKIdr)).toBe(true);
      expect(pt.mcKIdr).toBeGreaterThan(0);
      expect(pt.avcKIdr).toBeGreaterThan(0);
      if (pt.q > 0) {
        expect(pt.atcKIdr).not.toBeNull();
        expect(pt.atcKIdr!).toBeGreaterThan(pt.avcKIdr);
      } else {
        expect(pt.atcKIdr).toBeNull();
      }
    }
  });

  it("satisfies textbook MC-AVC and MC-ATC intersection identities", () => {
    const res = runCostProductionSimulation(DEFAULT_COST_PARAMS);

    // Evaluate just above shutdown price so Q* > 0 right on the shutdown margin where MC ≈ AVC
    const shutdownPointCurve = runCostProductionSimulation({
      ...DEFAULT_COST_PARAMS,
      marketPriceKIdr: res.shutdownPriceKIdr + 0.5,
    });
    expect(shutdownPointCurve.optimalOutputQ).toBeGreaterThan(0);
    expect(
      Math.abs(shutdownPointCurve.avgVarCostAtOptKIdr - res.shutdownPriceKIdr)
    ).toBeLessThan(2.5);
    expect(
      Math.abs(
        shutdownPointCurve.marginalCostAtOptKIdr -
          shutdownPointCurve.avgVarCostAtOptKIdr
      )
    ).toBeLessThan(3.0);

    // At break-even price (min ATC), MC intersects ATC and decision is Titik Impas
    const atBreakEven = runCostProductionSimulation({
      ...DEFAULT_COST_PARAMS,
      marketPriceKIdr: res.breakEvenPriceKIdr,
    });
    expect(atBreakEven.decisionStatus).toBe(
      "Titik Impas / Laba Normal (P ≈ ATC)"
    );
    expect(
      Math.abs(atBreakEven.marginalCostAtOptKIdr - atBreakEven.avgTotalCostAtOptKIdr)
    ).toBeLessThan(3.5);
    expect(Math.abs(atBreakEven.minAtcOutputQ - res.minAtcOutputQ)).toBeLessThanOrEqual(5);
  });

  it("keeps shutdown price and marginal cost invariant when fixed cost changes", () => {
    const lowFc = runCostProductionSimulation({
      ...DEFAULT_COST_PARAMS,
      fixedCostMIdr: 8,
    });
    const highFc = runCostProductionSimulation({
      ...DEFAULT_COST_PARAMS,
      fixedCostMIdr: 22,
    });

    expect(highFc.breakEvenPriceKIdr).toBeGreaterThan(lowFc.breakEvenPriceKIdr);
    expect(highFc.degreeOfOperatingLeverage).toBeGreaterThan(
      lowFc.degreeOfOperatingLeverage
    );
    expect(highFc.shutdownPriceKIdr).toBe(lowFc.shutdownPriceKIdr);
    expect(highFc.shutdownOutputQ).toBe(lowFc.shutdownOutputQ);

    for (let i = 0; i < lowFc.costCurves.length; i++) {
      expect(highFc.costCurves[i].mcKIdr).toBe(lowFc.costCurves[i].mcKIdr);
      expect(highFc.costCurves[i].avcKIdr).toBe(lowFc.costCurves[i].avcKIdr);
    }

    const fcSweep = buildFixedCostLeverageSweep(DEFAULT_COST_PARAMS);
    expect(fcSweep.length).toBe(8);
    expect(fcSweep[fcSweep.length - 1].breakEvenPriceKIdr).toBeGreaterThan(
      fcSweep[0].breakEvenPriceKIdr
    );
  });

  it("transitions smoothly from shutdown to loss-continue to positive profit across prices", () => {
    const sweep = buildPriceDecisionSweep(DEFAULT_COST_PARAMS);
    expect(sweep.length).toBe(11);

    const lowest = sweep[0];
    const highest = sweep[sweep.length - 1];
    expect(lowest.operatingModeCode).toBe(0);
    expect(lowest.optimalOutputQ).toBe(0);
    expect(highest.operatingModeCode).toBe(2);
    expect(highest.economicProfitMIdr).toBeGreaterThan(0);

    // Must be non-decreasing in operating mode code as price rises
    for (let i = 1; i < sweep.length; i++) {
      expect(sweep[i].operatingModeCode).toBeGreaterThanOrEqual(
        sweep[i - 1].operatingModeCode
      );
      expect(sweep[i].economicProfitMIdr).toBeGreaterThanOrEqual(
        sweep[i - 1].economicProfitMIdr
      );
    }
    // Includes intermediate loss-continue operating mode
    expect(sweep.some((pt) => pt.operatingModeCode === 1)).toBe(true);
  });

  it("models diminishing marginal returns across production stages and MC convexity", () => {
    const res = runCostProductionSimulation(DEFAULT_COST_PARAMS);
    const stages = new Set(res.productionCurves.map((pt) => pt.stageLabel));
    expect(stages.has("Tahap I (Naik)")).toBe(true);
    expect(stages.has("Tahap II (Menurun)")).toBe(true);
    expect(stages.has("Tahap III (Negatif)")).toBe(true);

    const drSweep = buildDiminishingReturnsSweep(DEFAULT_COST_PARAMS);
    expect(drSweep.length).toBe(7);
    expect(drSweep[drSweep.length - 1].marginalCostAt600KIdr).toBeGreaterThan(
      drSweep[0].marginalCostAt600KIdr
    );
  });

  it("classifies all 4 presets cleanly with distinct operating decisions", () => {
    const presetMap = new Map(COST_PRESETS.map((p) => [p.id, p]));
    expect(COST_PRESETS.length).toBe(4);

    const profitSim = runCostProductionSimulation(
      presetMap.get("economic_profit")!.params
    );
    expect(profitSim.decisionStatus).toBe("Laba Ekonomi Positif (P > ATC)");
    expect(profitSim.economicProfitMIdr).toBeGreaterThan(0);

    const lossContinueSim = runCostProductionSimulation(
      presetMap.get("loss_continue_operate")!.params
    );
    expect(lossContinueSim.decisionStatus).toBe(
      "Rugi, Tetap Operasi (AVC ≤ P < ATC)"
    );
    expect(lossContinueSim.optimalOutputQ).toBeGreaterThan(0);
    expect(lossContinueSim.economicProfitMIdr).toBeLessThan(0);

    const shutdownSim = runCostProductionSimulation(
      presetMap.get("shutdown_point")!.params
    );
    expect(shutdownSim.decisionStatus).toBe("Tutup Usaha Sementara (P < AVC)");
    expect(shutdownSim.optimalOutputQ).toBe(0);

    const digitalScaleSim = runCostProductionSimulation(
      presetMap.get("high_fc_digital_scale")!.params
    );
    expect(digitalScaleSim.degreeOfOperatingLeverage).toBeGreaterThan(1.4);
  });

  it("includes 6 Indonesian & classical cases, registers micro Hub category, and enforces 6-slot persistence", () => {
    expect(COST_CASE_STUDIES.length).toBe(6);
    const idnCases = COST_CASE_STUDIES.filter((c) =>
      c.categoryTag.includes("Indonesia")
    );
    const clsCases = COST_CASE_STUDIES.filter((c) =>
      c.categoryTag.includes("Klasik")
    );
    expect(idnCases.length).toBe(3);
    expect(clsCases.length).toBe(3);

    const saasSim = runCostProductionSimulation(
      COST_CASE_STUDIES.find((c) => c.id === "idn_saas_digital")!.defaultParams
    );
    const garmentSim = runCostProductionSimulation(
      COST_CASE_STUDIES.find((c) => c.id === "idn_garment_labor")!.defaultParams
    );
    expect(saasSim.shutdownPriceKIdr).toBeLessThan(garmentSim.shutdownPriceKIdr);

    // Hub Navigation checks for new 'micro' category
    expect(THEORY_HUB_CATEGORIES.some((c) => c.id === "micro")).toBe(true);
    const microModules = getModulesForCategory("micro");
    expect(microModules.length).toBeGreaterThanOrEqual(4);
    expect(microModules.some((m) => m.id === "cost")).toBe(true);
    expect(shouldShowHubSection("micro", "micro")).toBe(true);
    expect(shouldShowHubSection("micro", "markets")).toBe(false);
    expect(THEORY_HUB_MODULES.some((m) => m.targetId === "cost-production-simulator")).toBe(true);

    // localStorage max 6 slots + delete + clear
    const activeCase = COST_CASE_STUDIES[0];
    const baseResult = runCostProductionSimulation(DEFAULT_COST_PARAMS);
    for (let i = 1; i <= 8; i++) {
      saveCostScenario(`Skenario ${i}`, activeCase, DEFAULT_COST_PARAMS, baseResult);
    }
    const saved = loadSavedCostScenarios();
    expect(saved.length).toBe(6);
    expect(saved[0].name).toBe("Skenario 8");

    const afterDelete = deleteCostScenario(saved[0].id);
    expect(afterDelete.length).toBe(5);

    const afterClear = clearCostScenarios();
    expect(afterClear.length).toBe(0);
    expect(loadSavedCostScenarios().length).toBe(0);
  });
});
