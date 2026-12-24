import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  DEFAULT_FISCAL_STABILIZATION_PARAMS,
  EXTERNAL_SHOCK_TEMPLATES,
  FISCAL_STABILIZATION_CASE_STUDIES,
  FISCAL_STABILIZATION_PRESETS,
  buildCounterCyclicalSweep,
  buildDefaultComparisonSlots,
  buildShockScenarioParams,
  buildWindfallSavingSweep,
  clearFiscalStabilizationScenarios,
  compareMultiScenarios,
  deleteFiscalStabilizationScenario,
  loadSavedFiscalStabilizationScenarios,
  runFiscalStabilizationSimulation,
  saveFiscalStabilizationScenario,
} from "../src/engines/fiscalStabilizationEngine";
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

describe("Counter-Cyclical Fiscal Rule & Stabilization Fund (SAL) Engine", () => {
  beforeEach(() => {
    vi.stubGlobal("window", { localStorage: createMemoryStorage() });
  });

  it("simulates a 10-year boom-bust cycle with SAL buildup in boom and drawdown in bust", () => {
    const base = runFiscalStabilizationSimulation(
      DEFAULT_FISCAL_STABILIZATION_PARAMS
    );
    expect(base.trajectory.length).toBe(10);
    expect(base.policyBenchmarks.length).toBe(4);
    expect(base.trajectory[1].salFlowPctGdp).toBeGreaterThan(0); // Peak boom accumulates SAL
    expect(base.trajectory[6].salFlowPctGdp).toBeLessThan(0); // Crisis trough draws down SAL
    expect(base.salPeakPctGdp).toBeGreaterThan(
      DEFAULT_FISCAL_STABILIZATION_PARAMS.initialSalPctGdp
    );
    expect(base.totalSalDrawdownPctGdp).toBeGreaterThan(0);
  });

  it("reduces output gap volatility and contains debt-financed deficit under counter-cyclical SAL vs procyclical spending", () => {
    const counterCyclical = runFiscalStabilizationSimulation({
      ...DEFAULT_FISCAL_STABILIZATION_PARAMS,
      windfallSavingRulePct: 80,
      counterCyclicalResponse: 0.9,
      initialSalPctGdp: 2.5,
    });
    const procyclical = runFiscalStabilizationSimulation({
      ...DEFAULT_FISCAL_STABILIZATION_PARAMS,
      windfallSavingRulePct: 0,
      counterCyclicalResponse: -0.45,
      initialSalPctGdp: 0.4,
      minSalReserveFloorPct: 0.2,
    });

    const counterCyclicalNoSal = runFiscalStabilizationSimulation({
      ...DEFAULT_FISCAL_STABILIZATION_PARAMS,
      windfallSavingRulePct: 0,
      counterCyclicalResponse: 0.9,
      initialSalPctGdp: 0.0,
      minSalReserveFloorPct: 0.0,
    });

    expect(counterCyclical.counterCyclicalScore).toBeGreaterThan(50);
    expect(procyclical.counterCyclicalScore).toBeLessThan(-20);
    expect(counterCyclical.volatilityReductionPct).toBeGreaterThan(0);
    expect(procyclical.volatilityReductionPct).toBeLessThan(0);
    expect(procyclical.volatilityReductionPct).toBeLessThan(
      counterCyclical.volatilityReductionPct
    );
    expect(counterCyclical.peakMarketDeficitPct).toBeLessThan(
      counterCyclicalNoSal.peakMarketDeficitPct
    );
    expect(counterCyclical.breachYearsCount).toBe(0);
    expect(counterCyclicalNoSal.breachYearsCount).toBeGreaterThan(0);
    expect(counterCyclical.stanceRating).toBe("Kontra-Siklis Sehat");
    expect(procyclical.stanceRating).toBe("Prosiklikal Rentan");
  });

  it("produces consistent windfall saving and counter-cyclical response sensitivity sweeps", () => {
    const wfSweep = buildWindfallSavingSweep(
      DEFAULT_FISCAL_STABILIZATION_PARAMS
    );
    expect(wfSweep.length).toBe(6);
    for (let i = 1; i < wfSweep.length; i++) {
      expect(wfSweep[i].terminalSalPctGdp).toBeGreaterThanOrEqual(
        wfSweep[i - 1].terminalSalPctGdp
      );
    }
    expect(wfSweep[5].peakMarketDeficitPct).toBeLessThanOrEqual(
      wfSweep[0].peakMarketDeficitPct
    );

    const respSweep = buildCounterCyclicalSweep(
      DEFAULT_FISCAL_STABILIZATION_PARAMS
    );
    expect(respSweep.length).toBe(6);
    for (let i = 1; i < respSweep.length; i++) {
      expect(respSweep[i].counterCyclicalScore).toBeGreaterThanOrEqual(
        respSweep[i - 1].counterCyclicalScore
      );
      expect(respSweep[i].volatilityReductionPct).toBeGreaterThan(
        respSweep[i - 1].volatilityReductionPct
      );
    }
  });

  it("registers fiscal_sal in Ekonomi Fiskal with 5 presets, 4 case studies, and max 6 localStorage scenarios", () => {
    expect(FISCAL_STABILIZATION_PRESETS.length).toBe(5);
    expect(FISCAL_STABILIZATION_CASE_STUDIES.length).toBe(4);
    expect(
      FISCAL_STABILIZATION_CASE_STUDIES.filter(
        (c) => c.categoryTag === "Indonesia (APBN)"
      ).length
    ).toBe(2);
    expect(
      FISCAL_STABILIZATION_CASE_STUDIES.filter(
        (c) => c.categoryTag === "Ilustrasi Teori Klasik"
      ).length
    ).toBe(2);

    const fiscalMods = getModulesForCategory("fiscal");
    expect(fiscalMods.some((m) => m.id === "fiscal_sal")).toBe(true);
    expect(
      THEORY_HUB_MODULES.some(
        (m) => m.targetId === "fiscal-stabilization-simulator"
      )
    ).toBe(true);

    clearFiscalStabilizationScenarios();
    const cs = FISCAL_STABILIZATION_CASE_STUDIES[0];
    const sim = runFiscalStabilizationSimulation(cs.params);
    for (let i = 1; i <= 8; i++) {
      saveFiscalStabilizationScenario(`SAL ${i}`, cs, cs.params, sim);
    }
    const saved = loadSavedFiscalStabilizationScenarios();
    expect(saved.length).toBe(6);
    expect(saved[0].name).toBe("SAL 8");
    expect(deleteFiscalStabilizationScenario(saved[0].id).length).toBe(5);
    expect(clearFiscalStabilizationScenarios().length).toBe(0);
    expect(loadSavedFiscalStabilizationScenarios().length).toBe(0);
  });

  it("compares multiple external shock scenarios side-by-side and ranks deficit and stabilization outcomes", () => {
    expect(EXTERNAL_SHOCK_TEMPLATES.length).toBe(4);
    const defaultSlots = buildDefaultComparisonSlots(
      DEFAULT_FISCAL_STABILIZATION_PARAMS
    );
    expect(defaultSlots.length).toBe(3);

    const fourthSlot = {
      id: "slot_stagflation",
      title: "Skenario D: Stagnasi",
      shockLabel: "Stagnasi ±4,0% PDB",
      color: "#146C43",
      params: buildShockScenarioParams(
        DEFAULT_FISCAL_STABILIZATION_PARAMS,
        "stagflation_pressure"
      ),
    };
    const cmp = compareMultiScenarios([...defaultSlots, fourthSlot]);

    expect(cmp.entries.length).toBe(4);
    expect(cmp.years.length).toBe(10);
    expect(cmp.years[0]).toBe("2025");

    // Global recession shock (±5.6% PDB) should produce a higher peak deficit than baseline (±3.2% PDB)
    const activeEntry = cmp.entries.find((e) => e.id === "slot_active")!;
    const crisisEntry = cmp.entries.find((e) => e.id === "slot_crisis")!;
    expect(crisisEntry.result.peakMarketDeficitPct).toBeGreaterThan(
      activeEntry.result.peakMarketDeficitPct
    );
    expect(cmp.lowestPeakDeficitId).toBe("slot_active");
    expect(cmp.summaryInsightText).toContain("4 skenario");
  });
});
