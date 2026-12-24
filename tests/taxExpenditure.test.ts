import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  DEFAULT_TAX_EXPENDITURE_PARAMS,
  TAX_EXPENDITURE_CASE_STUDIES,
  TAX_EXPENDITURE_PRESETS,
  buildTargetingPrecisionSweep,
  buildVatExemptionScaleSweep,
  clearTaxExpScenarios,
  deleteTaxExpScenario,
  loadSavedTaxExpScenarios,
  runTaxExpenditureSimulation,
  saveTaxExpScenario,
} from "../src/engines/taxExpenditureEngine";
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

describe("Tax Expenditure & Strategic Sector Incentives Engine", () => {
  beforeEach(() => {
    vi.stubGlobal("window", { localStorage: createMemoryStorage() });
  });

  it("computes gross tax expenditure across 4 APBN instruments, net fiscal drain, and 5-year trajectory", () => {
    const base = runTaxExpenditureSimulation(DEFAULT_TAX_EXPENDITURE_PARAMS);
    const expectedGross =
      DEFAULT_TAX_EXPENDITURE_PARAMS.vatExemptionTrillion +
      DEFAULT_TAX_EXPENDITURE_PARAMS.citAllowanceAndUmkmTrillion +
      DEFAULT_TAX_EXPENDITURE_PARAMS.customsAndKekTrillion +
      DEFAULT_TAX_EXPENDITURE_PARAMS.targetedCreditsTrillion;

    expect(base.grossTaxExpTrillion).toBeCloseTo(expectedGross, 1);
    expect(base.instrumentBreakdown.length).toBe(4);
    expect(base.trajectory.length).toBe(5);
    expect(base.strategyBenchmarks.length).toBe(4);
    expect(base.effectiveTaxRatioPct).toBeLessThan(
      DEFAULT_TAX_EXPENDITURE_PARAMS.baselineTaxRatioPct
    );
  });

  it("rewards higher targeting precision and sunset review with stronger recovery and higher BCR while broad VAT exemptions erode net tax ratio", () => {
    const targeted = runTaxExpenditureSimulation({
      ...DEFAULT_TAX_EXPENDITURE_PARAMS,
      vatExemptionTrillion: 140,
      targetedCreditsTrillion: 55,
      targetingPrecisionPct: 82,
      sectoralMultiplier: 2.0,
      sunsetReviewStrictnessPct: 85,
    });
    const leaky = runTaxExpenditureSimulation({
      ...DEFAULT_TAX_EXPENDITURE_PARAMS,
      vatExemptionTrillion: 300,
      citAllowanceAndUmkmTrillion: 130,
      targetingPrecisionPct: 30,
      sectoralMultiplier: 1.0,
      sunsetReviewStrictnessPct: 15,
    });

    expect(targeted.revenueRecoveryPct).toBeGreaterThan(
      leaky.revenueRecoveryPct
    );
    expect(targeted.benefitToCostRatio).toBeGreaterThan(
      leaky.benefitToCostRatio
    );
    expect(targeted.totalLeakageTrillion).toBeLessThan(
      leaky.totalLeakageTrillion
    );
    expect(targeted.effectiveTaxRatioPct).toBeGreaterThan(
      leaky.effectiveTaxRatioPct
    );
    expect(targeted.effectivenessRating).toBe("Efektif (Multiplier Tinggi)");
    expect(leaky.effectivenessRating).toBe(
      "Tidak Efektif (Bocor / Sunset Review)"
    );
  });

  it("generates monotonic targeting precision sweep and VAT exemption scale sweep", () => {
    const precSweep = buildTargetingPrecisionSweep(
      DEFAULT_TAX_EXPENDITURE_PARAMS
    );
    expect(precSweep.length).toBe(6);
    for (let i = 1; i < precSweep.length; i++) {
      expect(precSweep[i].recoveryPct).toBeGreaterThan(
        precSweep[i - 1].recoveryPct
      );
      expect(precSweep[i].benefitToCostRatio).toBeGreaterThan(
        precSweep[i - 1].benefitToCostRatio
      );
    }

    const vatSweep = buildVatExemptionScaleSweep(DEFAULT_TAX_EXPENDITURE_PARAMS);
    expect(vatSweep.length).toBe(6);
    for (let i = 1; i < vatSweep.length; i++) {
      expect(vatSweep[i].grossPctGdp).toBeGreaterThan(
        vatSweep[i - 1].grossPctGdp
      );
      expect(vatSweep[i].effectiveTaxRatioPct).toBeLessThan(
        vatSweep[i - 1].effectiveTaxRatioPct
      );
    }
  });

  it("registers tax_expenditure in Ekonomi Fiskal with 5 presets, 4 case studies, and max 6 localStorage scenarios", () => {
    expect(TAX_EXPENDITURE_PRESETS.length).toBe(5);
    expect(TAX_EXPENDITURE_CASE_STUDIES.length).toBe(4);
    expect(
      TAX_EXPENDITURE_CASE_STUDIES.filter(
        (c) => c.categoryTag === "Indonesia (APBN)"
      ).length
    ).toBe(2);
    expect(
      TAX_EXPENDITURE_CASE_STUDIES.filter(
        (c) => c.categoryTag === "Ilustrasi Teori Klasik"
      ).length
    ).toBe(2);

    const fiscalMods = getModulesForCategory("fiscal");
    expect(fiscalMods.some((m) => m.id === "tax_expenditure")).toBe(true);
    expect(
      THEORY_HUB_MODULES.some((m) => m.targetId === "tax-expenditure-simulator")
    ).toBe(true);

    clearTaxExpScenarios();
    const cs = TAX_EXPENDITURE_CASE_STUDIES[0];
    const sim = runTaxExpenditureSimulation(cs.params);
    for (let i = 1; i <= 8; i++) {
      saveTaxExpScenario(`TaxExp ${i}`, cs, cs.params, sim);
    }
    const saved = loadSavedTaxExpScenarios();
    expect(saved.length).toBe(6);
    expect(saved[0].name).toBe("TaxExp 8");
    expect(deleteTaxExpScenario(saved[0].id).length).toBe(5);
    expect(clearTaxExpScenarios().length).toBe(0);
    expect(loadSavedTaxExpScenarios().length).toBe(0);
  });
});
