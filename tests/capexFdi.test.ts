import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  CAPEX_FDI_CASE_STUDIES,
  CAPEX_FDI_PRESETS,
  DEFAULT_CAPEX_FDI_PARAMS,
  buildCapexEfficiencySweep,
  buildHolidayDurationSweep,
  clearCapexFdiScenarios,
  deleteCapexFdiScenario,
  loadSavedCapexFdiScenarios,
  runCapexFdiSimulation,
  saveCapexFdiScenario,
} from "../src/engines/capexFdiEngine";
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

describe("CapEx Efficiency & Effective Corporate Tax Rate vs FDI Engine", () => {
  beforeEach(() => {
    vi.stubGlobal("window", { localStorage: createMemoryStorage() });
  });

  it("lowers ECTR, raises FDI inflow, and increases tax foregone when tax holiday is granted", () => {
    const noHoliday = runCapexFdiSimulation({
      ...DEFAULT_CAPEX_FDI_PARAMS,
      taxHolidayYears: 0,
      taxHolidayReductionPct: 0,
    });
    const withHoliday = runCapexFdiSimulation({
      ...DEFAULT_CAPEX_FDI_PARAMS,
      taxHolidayYears: 10,
      taxHolidayReductionPct: 100,
      oecdPillarTwoMinPct: 0,
    });

    expect(withHoliday.ectrPostPillarTwoPct).toBeLessThan(
      noHoliday.ectrPostPillarTwoPct
    );
    expect(withHoliday.userCostOfCapitalPct).toBeLessThan(
      noHoliday.userCostOfCapitalPct
    );
    expect(withHoliday.annualFdiUsdBn).toBeGreaterThan(noHoliday.annualFdiUsdBn);
    expect(withHoliday.fdiFromTaxHolidayUsdBn).toBeGreaterThan(0);
    expect(withHoliday.totalTaxForegoneTrillion).toBeGreaterThan(
      noHoliday.totalTaxForegoneTrillion
    );
    expect(withHoliday.trajectory.length).toBe(
      DEFAULT_CAPEX_FDI_PARAMS.investmentHorizonYears
    );
  });

  it("enforces OECD Pillar Two 15% global minimum tax floor and captures top-up tax leakage", () => {
    const prePillarTwo = runCapexFdiSimulation({
      ...DEFAULT_CAPEX_FDI_PARAMS,
      taxHolidayYears: 12,
      taxHolidayReductionPct: 100,
      oecdPillarTwoMinPct: 0,
    });
    const postPillarTwo = runCapexFdiSimulation({
      ...DEFAULT_CAPEX_FDI_PARAMS,
      taxHolidayYears: 12,
      taxHolidayReductionPct: 100,
      oecdPillarTwoMinPct: 15,
    });

    expect(prePillarTwo.ectrBeforePillarTwoPct).toBeLessThan(15);
    expect(postPillarTwo.ectrPostPillarTwoPct).toBeGreaterThanOrEqual(15);
    expect(postPillarTwo.pillarTwoTopUpLeakagePct).toBeGreaterThan(0);
    expect(postPillarTwo.annualFdiUsdBn).toBeLessThan(
      prePillarTwo.annualFdiUsdBn
    );
    expect(postPillarTwo.efficiencyRating).toBe(
      "Boros (Redundansi / Pillar Two Trap)"
    );
  });

  it("rewards higher public CapEx efficiency with logistics gain, FDI expansion, and stronger net fiscal return, while windfall redundancy erodes return", () => {
    const lowEff = runCapexFdiSimulation({
      ...DEFAULT_CAPEX_FDI_PARAMS,
      publicCapexEfficiencyPct: 35,
    });
    const highEff = runCapexFdiSimulation({
      ...DEFAULT_CAPEX_FDI_PARAMS,
      publicCapexEfficiencyPct: 88,
    });

    expect(highEff.logisticsProductivityGainPct).toBeGreaterThan(
      lowEff.logisticsProductivityGainPct
    );
    expect(highEff.userCostOfCapitalPct).toBeLessThan(
      lowEff.userCostOfCapitalPct
    );
    expect(highEff.annualFdiUsdBn).toBeGreaterThan(lowEff.annualFdiUsdBn);
    expect(highEff.cumulativeNetFiscalTrillion).toBeGreaterThan(
      lowEff.cumulativeNetFiscalTrillion
    );

    const lowRedundancy = runCapexFdiSimulation({
      ...DEFAULT_CAPEX_FDI_PARAMS,
      redundancyWindfallPct: 15,
    });
    const highRedundancy = runCapexFdiSimulation({
      ...DEFAULT_CAPEX_FDI_PARAMS,
      redundancyWindfallPct: 65,
    });

    expect(highRedundancy.windfallRedundantFdiUsdBn).toBeGreaterThan(
      lowRedundancy.windfallRedundantFdiUsdBn
    );
    expect(highRedundancy.totalTaxForegoneTrillion).toBeGreaterThan(
      lowRedundancy.totalTaxForegoneTrillion
    );
    expect(highRedundancy.cumulativeNetFiscalTrillion).toBeLessThan(
      lowRedundancy.cumulativeNetFiscalTrillion
    );
  });

  it("builds consistent sensitivity sweeps, registers capex_fdi in Ekonomi Fiskal, and caps localStorage scenarios at 6", () => {
    const holSweep = buildHolidayDurationSweep(DEFAULT_CAPEX_FDI_PARAMS);
    expect(holSweep.length).toBe(6);
    expect(holSweep[5].effectiveTaxRatePct).toBeLessThan(
      holSweep[0].effectiveTaxRatePct
    );
    expect(holSweep[5].annualFdiUsdBn).toBeGreaterThan(
      holSweep[0].annualFdiUsdBn
    );

    const capSweep = buildCapexEfficiencySweep(DEFAULT_CAPEX_FDI_PARAMS);
    expect(capSweep.length).toBe(6);
    for (let i = 1; i < capSweep.length; i++) {
      expect(capSweep[i].annualFdiUsdBn).toBeGreaterThan(
        capSweep[i - 1].annualFdiUsdBn
      );
      expect(capSweep[i].cumulativeNetFiscalTrillion).toBeGreaterThan(
        capSweep[i - 1].cumulativeNetFiscalTrillion
      );
    }

    expect(CAPEX_FDI_PRESETS.length).toBe(5);
    expect(CAPEX_FDI_CASE_STUDIES.length).toBe(4);
    expect(
      CAPEX_FDI_CASE_STUDIES.filter((c) => c.categoryTag === "Indonesia (APBN)")
        .length
    ).toBe(2);
    expect(
      CAPEX_FDI_CASE_STUDIES.filter(
        (c) => c.categoryTag === "Ilustrasi Teori Klasik"
      ).length
    ).toBe(2);

    const fiscalMods = getModulesForCategory("fiscal");
    expect(fiscalMods.some((m) => m.id === "capex_fdi")).toBe(true);
    expect(
      THEORY_HUB_MODULES.some(
        (m) => m.targetId === "capex-tax-holiday-simulator"
      )
    ).toBe(true);

    clearCapexFdiScenarios();
    const cs = CAPEX_FDI_CASE_STUDIES[0];
    const sim = runCapexFdiSimulation(cs.params);
    for (let i = 1; i <= 8; i++) {
      saveCapexFdiScenario(`CapEx ${i}`, cs, cs.params, sim);
    }
    const saved = loadSavedCapexFdiScenarios();
    expect(saved.length).toBe(6);
    expect(saved[0].name).toBe("CapEx 8");
    expect(deleteCapexFdiScenario(saved[0].id).length).toBe(5);
    expect(clearCapexFdiScenarios().length).toBe(0);
    expect(loadSavedCapexFdiScenarios().length).toBe(0);
  });
});
