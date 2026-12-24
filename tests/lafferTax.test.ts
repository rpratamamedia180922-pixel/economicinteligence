import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  DEFAULT_LAFFER_PARAMS,
  LAFFER_CASE_STUDIES,
  LAFFER_PRESETS,
  buildEnforcementSensitivity,
  buildInformalitySensitivity,
  clearLafferScenarios,
  deleteLafferScenario,
  loadSavedLafferScenarios,
  runLafferSimulation,
  saveLafferScenario,
} from "../src/engines/lafferTaxEngine";
import {
  THEORY_HUB_CATEGORIES,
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

describe("Laffer Curve, Tax Ratio & Informal Sector Engine", () => {
  beforeEach(() => {
    vi.stubGlobal("window", { localStorage: createMemoryStorage() });
  });

  it("produces unimodal Laffer curve (R(0)=0, peak at tau*, decline into prohibitive zone) and accurate zone/slope diagnostics", () => {
    const baseline = runLafferSimulation(DEFAULT_LAFFER_PARAMS);
    expect(baseline.curve[0].taxRatePct).toBe(0);
    expect(baseline.curve[0].revenuePctGdp).toBe(0);
    expect(baseline.optimalTaxRatePct).toBeGreaterThanOrEqual(20);
    expect(baseline.optimalTaxRatePct).toBeLessThanOrEqual(65);
    expect(baseline.maxTaxRevenuePct).toBeGreaterThan(baseline.taxRatioPct);
    expect(
      baseline.curve[baseline.curve.length - 1].revenuePctGdp
    ).toBeLessThan(baseline.maxTaxRevenuePct);

    expect(baseline.lafferZone).toBe("Zona Normal");
    expect(baseline.marginalRevenueSlope).toBeGreaterThan(0);
    expect(
      Math.abs(
        baseline.formalBaseSharePct + baseline.informalShadowSharePct - 100
      )
    ).toBeLessThanOrEqual(0.2);

    const prohibitive = runLafferSimulation({
      ...DEFAULT_LAFFER_PARAMS,
      effectiveTaxRatePct: 68,
    });
    expect(prohibitive.lafferZone).toBe("Zona Prohibitive");
    expect(prohibitive.marginalRevenueSlope).toBeLessThan(0);
    expect(prohibitive.deadweightLossPct).toBeGreaterThan(
      baseline.deadweightLossPct
    );
  });

  it("lifts tax ratio and shrinks shadow economy when Coretax enforcement or VAT anchor rises", () => {
    const weakEnf = runLafferSimulation({
      ...DEFAULT_LAFFER_PARAMS,
      taxEnforcementIndexPct: 25,
    });
    const strongEnf = runLafferSimulation({
      ...DEFAULT_LAFFER_PARAMS,
      taxEnforcementIndexPct: 90,
    });

    expect(strongEnf.taxRatioPct).toBeGreaterThan(weakEnf.taxRatioPct);
    expect(strongEnf.maxTaxRevenuePct).toBeGreaterThan(
      weakEnf.maxTaxRevenuePct
    );
    expect(strongEnf.informalShadowSharePct).toBeLessThan(
      weakEnf.informalShadowSharePct
    );
    expect(strongEnf.optimalTaxRatePct).toBeGreaterThanOrEqual(
      weakEnf.optimalTaxRatePct
    );

    const lowVat = runLafferSimulation({
      ...DEFAULT_LAFFER_PARAMS,
      indirectTaxSharePct: 20,
    });
    const highVat = runLafferSimulation({
      ...DEFAULT_LAFFER_PARAMS,
      indirectTaxSharePct: 80,
    });
    expect(highVat.evasionLeakagePct).toBeLessThan(lowVat.evasionLeakagePct);
  });

  it("computes 5-year Coretax reform projection and monotonic enforcement/informality sensitivity sweeps", () => {
    const sim = runLafferSimulation(DEFAULT_LAFFER_PARAMS);
    expect(sim.fiveYearProjection.length).toBe(5);
    const yr5 = sim.fiveYearProjection[4];
    expect(yr5.reformTaxRatioPct).toBeGreaterThan(yr5.baselineTaxRatioPct);
    expect(yr5.reformInformalPct).toBeLessThan(yr5.baselineInformalPct);

    const enfSweep = buildEnforcementSensitivity(DEFAULT_LAFFER_PARAMS);
    expect(enfSweep.length).toBe(6);
    for (let i = 1; i < enfSweep.length; i++) {
      expect(enfSweep[i].taxRatioPct).toBeGreaterThan(
        enfSweep[i - 1].taxRatioPct
      );
      expect(enfSweep[i].informalShadowSharePct).toBeLessThanOrEqual(
        enfSweep[i - 1].informalShadowSharePct
      );
    }

    const infSweep = buildInformalitySensitivity(DEFAULT_LAFFER_PARAMS);
    expect(infSweep.length).toBe(6);
    for (let i = 1; i < infSweep.length; i++) {
      expect(infSweep[i].taxRatioPct).toBeLessThan(infSweep[i - 1].taxRatioPct);
    }
  });

  it("registers Ekonomi Fiskal category with 3 cohesive modules, 5 presets, 6 APBN/classical cases, and max 6 localStorage scenarios", () => {
    expect(LAFFER_PRESETS.length).toBe(5);
    expect(LAFFER_CASE_STUDIES.length).toBe(6);
    expect(
      LAFFER_CASE_STUDIES.filter((c) => c.categoryTag === "Indonesia (APBN)")
        .length
    ).toBe(3);
    expect(
      LAFFER_CASE_STUDIES.filter(
        (c) => c.categoryTag === "Ilustrasi Teori Klasik"
      ).length
    ).toBe(3);

    expect(THEORY_HUB_CATEGORIES.some((c) => c.id === "fiscal")).toBe(true);
    const fiscalMods = getModulesForCategory("fiscal");
    expect(fiscalMods.length).toBe(9);
    expect(fiscalMods.some((m) => m.id === "laffer_tax")).toBe(true);
    expect(fiscalMods.some((m) => m.id === "fiscal_space")).toBe(true);
    expect(fiscalMods.some((m) => m.id === "capex_fdi")).toBe(true);
    expect(fiscalMods.some((m) => m.id === "tax_amnesty")).toBe(true);
    expect(fiscalMods.some((m) => m.id === "tax_expenditure")).toBe(true);
    expect(fiscalMods.some((m) => m.id === "fiscal_sal")).toBe(true);
    expect(fiscalMods.some((m) => m.id === "fiscal_rule_3_60")).toBe(true);
    expect(fiscalMods.some((m) => m.id === "fiscal")).toBe(true);
    expect(fiscalMods.some((m) => m.id === "political")).toBe(true);
    expect(
      THEORY_HUB_MODULES.some((m) => m.targetId === "laffer-tax-simulator")
    ).toBe(true);

    clearLafferScenarios();
    const activeCase = LAFFER_CASE_STUDIES[0];
    const baseResult = runLafferSimulation(activeCase.params);
    for (let i = 1; i <= 8; i++) {
      saveLafferScenario(`Fiskal ${i}`, activeCase, activeCase.params, baseResult);
    }
    const saved = loadSavedLafferScenarios();
    expect(saved.length).toBe(6);
    expect(saved[0].name).toBe("Fiskal 8");
    expect(deleteLafferScenario(saved[0].id).length).toBe(5);
    expect(clearLafferScenarios().length).toBe(0);
    expect(loadSavedLafferScenarios().length).toBe(0);
  });
});
