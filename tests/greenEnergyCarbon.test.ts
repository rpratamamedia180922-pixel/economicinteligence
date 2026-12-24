import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  DEFAULT_GREEN_PARAMS,
  GREEN_CASE_STUDIES,
  GREEN_PRESETS,
  buildCarbonPriceSweep,
  buildEbtSubsidySweep,
  buildWaccTransitionSweep,
  clearGreenScenarios,
  deleteGreenScenario,
  loadSavedGreenScenarios,
  runGreenEnergyCarbonSimulation,
  saveGreenScenario,
} from "../src/engines/greenEnergyCarbonEngine";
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

describe("Green Energy Transition & Carbon Market Engine", () => {
  beforeEach(() => {
    vi.stubGlobal("window", { localStorage: createMemoryStorage() });
  });

  it("builds a merit-order stepped MAC curve with contiguous cumulative intervals and negative-cost wedges", () => {
    const res = runGreenEnergyCarbonSimulation(DEFAULT_GREEN_PARAMS);

    expect(res.macCurve.length).toBe(11);
    expect(res.macCurve[0].effectiveCostUsdPerT).toBeLessThan(0);

    for (let i = 0; i < res.macCurve.length; i++) {
      const w = res.macCurve[i];
      expect(w.cumEndMt).toBeGreaterThan(w.cumStartMt);
      if (i > 0) {
        expect(w.effectiveCostUsdPerT).toBeGreaterThanOrEqual(
          res.macCurve[i - 1].effectiveCostUsdPerT
        );
        expect(Math.abs(w.cumStartMt - res.macCurve[i - 1].cumEndMt)).toBeLessThan(
          0.2
        );
      }
    }

    expect(res.trajectory.length).toBe(DEFAULT_GREEN_PARAMS.horizonYears + 1);
    expect(res.sectors.length).toBe(5);
  });

  it("responds accurately to carbon pricing, EBT subsidies, and WACC blended finance", () => {
    const lowPrice = runGreenEnergyCarbonSimulation({
      ...DEFAULT_GREEN_PARAMS,
      carbonPriceUsdPerT: 4,
    });
    const highPrice = runGreenEnergyCarbonSimulation({
      ...DEFAULT_GREEN_PARAMS,
      carbonPriceUsdPerT: 90,
    });
    expect(highPrice.market.totalAbatedMt).toBeGreaterThan(
      lowPrice.market.totalAbatedMt
    );
    expect(highPrice.market.ebtSharePct).toBeGreaterThan(
      lowPrice.market.ebtSharePct
    );
    expect(highPrice.market.cbamPenaltyUsdB).toBeLessThan(
      lowPrice.market.cbamPenaltyUsdB
    );

    const lowWacc = runGreenEnergyCarbonSimulation({
      ...DEFAULT_GREEN_PARAMS,
      costOfCapitalPct: 5,
    });
    const highWacc = runGreenEnergyCarbonSimulation({
      ...DEFAULT_GREEN_PARAMS,
      costOfCapitalPct: 13,
    });
    expect(lowWacc.market.impliedClearingPriceUsd).toBeLessThan(
      highWacc.market.impliedClearingPriceUsd
    );

    const lowSub = runGreenEnergyCarbonSimulation({
      ...DEFAULT_GREEN_PARAMS,
      ebtSubsidyPct: 0,
    });
    const highSub = runGreenEnergyCarbonSimulation({
      ...DEFAULT_GREEN_PARAMS,
      ebtSubsidyPct: 40,
    });
    expect(highSub.market.subsidyCostUsdB).toBeGreaterThan(
      lowSub.market.subsidyCostUsdB
    );
    expect(highSub.market.ebtSharePct).toBeGreaterThan(
      lowSub.market.ebtSharePct
    );
  });

  it("models sectoral cap-and-trade buyers, sellers, and fiscal recycling identities", () => {
    const res = runGreenEnergyCarbonSimulation(DEFAULT_GREEN_PARAMS);

    const totalBaseline = res.sectors.reduce((acc, s) => acc + s.baselineMt, 0);
    expect(Math.abs(totalBaseline - res.market.bauEmissionsMt)).toBeLessThan(1);

    const fiscalSum =
      res.market.recycledToEbtUsdB + res.market.householdTransferUsdB;
    expect(Math.abs(fiscalSum - res.market.marketRevenueUsdB)).toBeLessThan(0.05);

    const balanceDiff =
      res.market.marketRevenueUsdB -
      res.market.subsidyCostUsdB -
      res.market.netFiscalBalanceUsdB;
    expect(Math.abs(balanceDiff)).toBeLessThan(0.05);

    expect(res.sectors.some((s) => s.roleLabel === "Pembeli Izin")).toBe(true);
    expect(res.sectors.some((s) => s.roleLabel === "Penjual Kredit")).toBe(true);
  });

  it("produces monotonic sensitivity sweeps across carbon price, EBT subsidy, and WACC", () => {
    const pSweep = buildCarbonPriceSweep(DEFAULT_GREEN_PARAMS);
    expect(pSweep.length).toBe(10);
    expect(pSweep[pSweep.length - 1].totalAbatedMt).toBeGreaterThan(
      pSweep[0].totalAbatedMt
    );

    const sSweep = buildEbtSubsidySweep(DEFAULT_GREEN_PARAMS);
    expect(sSweep.length).toBe(10);
    expect(sSweep[sSweep.length - 1].subsidyCostUsdB).toBeGreaterThan(
      sSweep[0].subsidyCostUsdB
    );
    expect(sSweep[sSweep.length - 1].ebtSharePct).toBeGreaterThan(
      sSweep[0].ebtSharePct
    );

    const wSweep = buildWaccTransitionSweep(DEFAULT_GREEN_PARAMS);
    expect(wSweep.length).toBe(10);
    expect(wSweep[wSweep.length - 1].impliedClearingPriceUsd).toBeGreaterThan(
      wSweep[0].impliedClearingPriceUsd
    );
  });

  it("classifies all 4 policy presets cleanly into distinct transition statuses", () => {
    const map = new Map(GREEN_PRESETS.map((p) => [p.id, p]));
    expect(GREEN_PRESETS.length).toBe(4);

    expect(
      runGreenEnergyCarbonSimulation(map.get("current_baseline")!.params).status
    ).toBe("Transisi Lambat & Risiko CBAM");
    expect(
      runGreenEnergyCarbonSimulation(map.get("jetp_accelerated")!.params).status
    ).toBe("Transisi Seimbang & Berkelanjutan");
    expect(
      runGreenEnergyCarbonSimulation(map.get("subsidy_heavy_fiscal")!.params)
        .status
    ).toBe("Beban Fiskal Subsidi Tinggi");
    expect(
      runGreenEnergyCarbonSimulation(map.get("strict_ets_cbam")!.params).status
    ).toBe("Dekomposisi Agresif & Surplus Karbon");
  });

  it("includes 4 Indonesian cases, 2 global benchmarks, and registers in growth Hub category", () => {
    expect(GREEN_CASE_STUDIES.length).toBe(6);
    expect(
      GREEN_CASE_STUDIES.filter((c) => c.categoryTag === "Transisi Indonesia")
        .length
    ).toBe(4);
    expect(
      GREEN_CASE_STUDIES.filter((c) => c.categoryTag === "Benchmark Global")
        .length
    ).toBe(2);

    const euSim = runGreenEnergyCarbonSimulation(
      GREEN_CASE_STUDIES.find((c) => c.id === "glb_eu_ets_cbam")!.defaultParams
    );
    const idxSim = runGreenEnergyCarbonSimulation(
      GREEN_CASE_STUDIES.find((c) => c.id === "idn_idxcarbon_pltu")!.defaultParams
    );
    expect(euSim.market.totalAbatedMt).toBeGreaterThan(
      idxSim.market.totalAbatedMt
    );

    const growthModules = getModulesForCategory("growth");
    expect(growthModules.some((m) => m.id === "green_energy")).toBe(true);
    expect(
      THEORY_HUB_MODULES.some(
        (m) => m.targetId === "green-energy-carbon-simulator"
      )
    ).toBe(true);
  });

  it("persists saved scenarios with max 6 slots, delete, and clear operations", () => {
    const activeCase = GREEN_CASE_STUDIES[0];
    const baseResult = runGreenEnergyCarbonSimulation(DEFAULT_GREEN_PARAMS);

    for (let i = 1; i <= 8; i++) {
      saveGreenScenario(`Transisi ${i}`, activeCase, DEFAULT_GREEN_PARAMS, baseResult);
    }
    const saved = loadSavedGreenScenarios();
    expect(saved.length).toBe(6);
    expect(saved[0].name).toBe("Transisi 8");

    expect(deleteGreenScenario(saved[0].id).length).toBe(5);
    expect(clearGreenScenarios().length).toBe(0);
    expect(loadSavedGreenScenarios().length).toBe(0);
  });
});
