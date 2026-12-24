import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  DEFAULT_MARKET_PARAMS,
  MARKET_CASE_STUDIES,
  MARKET_PRESETS,
  buildElasticityIncidenceSweep,
  buildLafferTaxSweep,
  buildPriceControlSweep,
  clearMarketScenarios,
  deleteMarketScenario,
  loadSavedMarketScenarios,
  runMarketEquilibriumSimulation,
  saveMarketScenario,
} from "../src/engines/marketEquilibriumEngine";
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

describe("Market Equilibrium, Taxation & Price Controls Engine", () => {
  beforeEach(() => {
    vi.stubGlobal("window", { localStorage: createMemoryStorage() });
  });

  it("satisfies exact welfare conservation identity (CS + PS + GR + DWL = TS0) across all modes", () => {
    const scenarios = [
      { ...DEFAULT_MARKET_PARAMS, unitTaxKIdr: 0, controlMode: "none" as const },
      { ...DEFAULT_MARKET_PARAMS, unitTaxKIdr: 24, controlMode: "none" as const },
      { ...DEFAULT_MARKET_PARAMS, unitTaxKIdr: -22, controlMode: "none" as const },
      { ...DEFAULT_MARKET_PARAMS, unitTaxKIdr: 0, controlMode: "ceiling" as const, priceCeilingKIdr: 55 },
      { ...DEFAULT_MARKET_PARAMS, unitTaxKIdr: 0, controlMode: "floor" as const, priceFloorKIdr: 105 },
    ];

    for (const sc of scenarios) {
      const res = runMarketEquilibriumSimulation(sc);
      const sumWelfare =
        res.consumerSurplusMIdr +
        res.producerSurplusMIdr +
        res.govBalanceMIdr +
        res.deadweightLossMIdr;
      expect(Math.abs(sumWelfare - res.ts0MIdr)).toBeLessThan(0.5);
    }
  });

  it("proves strict statutory tax incidence invariance between seller and buyer collection", () => {
    const sellerTax = runMarketEquilibriumSimulation({
      ...DEFAULT_MARKET_PARAMS,
      unitTaxKIdr: 28,
      statutorySide: "seller",
    });
    const buyerTax = runMarketEquilibriumSimulation({
      ...DEFAULT_MARKET_PARAMS,
      unitTaxKIdr: 28,
      statutorySide: "buyer",
    });

    expect(sellerTax.pBuyerKIdr).toBe(buyerTax.pBuyerKIdr);
    expect(sellerTax.pSellerKIdr).toBe(buyerTax.pSellerKIdr);
    expect(sellerTax.qTradedKUnits).toBe(buyerTax.qTradedKUnits);
    expect(sellerTax.deadweightLossMIdr).toBe(buyerTax.deadweightLossMIdr);
    expect(sellerTax.consumerTaxBurdenSharePct).toBe(
      buyerTax.consumerTaxBurdenSharePct
    );
    expect(sellerTax.govBalanceMIdr).toBe(buyerTax.govBalanceMIdr);

    // Visual shifted lines must differ depending on statutory side
    expect(sellerTax.curves[5].shiftedSupplyKIdr).not.toBeNull();
    expect(sellerTax.curves[5].shiftedDemandKIdr).toBeNull();
    expect(buyerTax.curves[5].shiftedDemandKIdr).not.toBeNull();
    expect(buyerTax.curves[5].shiftedSupplyKIdr).toBeNull();
  });

  it("shifts larger tax burden onto the more inelastic side of the market", () => {
    const inelasticDemand = runMarketEquilibriumSimulation({
      ...DEFAULT_MARKET_PARAMS,
      unitTaxKIdr: 25,
      demandElasticityIdx: 20,
      supplyElasticityIdx: 75,
    });
    const inelasticSupply = runMarketEquilibriumSimulation({
      ...DEFAULT_MARKET_PARAMS,
      unitTaxKIdr: 25,
      demandElasticityIdx: 75,
      supplyElasticityIdx: 20,
    });

    expect(inelasticDemand.consumerTaxBurdenSharePct).toBeGreaterThan(60);
    expect(inelasticSupply.producerTaxBurdenSharePct).toBeGreaterThan(60);
  });

  it("generates shortage for binding price ceiling (HET) and surplus for binding price floor (HPP)", () => {
    const ceilingRes = runMarketEquilibriumSimulation({
      ...DEFAULT_MARKET_PARAMS,
      unitTaxKIdr: 0,
      controlMode: "ceiling",
      priceCeilingKIdr: 50,
    });
    expect(ceilingRes.isControlBinding).toBe(true);
    expect(ceilingRes.shortageKUnits).toBeGreaterThan(0);
    expect(ceilingRes.surplusKUnits).toBe(0);
    expect(ceilingRes.deadweightLossMIdr).toBeGreaterThan(0);

    const floorRes = runMarketEquilibriumSimulation({
      ...DEFAULT_MARKET_PARAMS,
      unitTaxKIdr: 0,
      controlMode: "floor",
      priceFloorKIdr: 112,
    });
    expect(floorRes.isControlBinding).toBe(true);
    expect(floorRes.surplusKUnits).toBeGreaterThan(0);
    expect(floorRes.shortageKUnits).toBe(0);
    expect(floorRes.deadweightLossMIdr).toBeGreaterThan(0);
  });

  it("produces valid Laffer curve, elasticity incidence, and price control sensitivity sweeps", () => {
    const laffer = buildLafferTaxSweep(DEFAULT_MARKET_PARAMS);
    expect(laffer.length).toBe(11);
    const maxRev = Math.max(...laffer.map((d) => d.govRevenueMIdr));
    expect(maxRev).toBeGreaterThan(laffer[0].govRevenueMIdr);
    expect(maxRev).toBeGreaterThan(laffer[laffer.length - 1].govRevenueMIdr);
    expect(laffer[laffer.length - 1].deadweightLossMIdr).toBeGreaterThan(
      laffer[1].deadweightLossMIdr
    );

    const inc = buildElasticityIncidenceSweep(DEFAULT_MARKET_PARAMS);
    expect(inc.length).toBe(9);
    expect(inc[inc.length - 1].consumerBurdenSharePct).toBeLessThan(
      inc[0].consumerBurdenSharePct
    );

    const ctrl = buildPriceControlSweep(DEFAULT_MARKET_PARAMS);
    expect(ctrl.length).toBe(11);
    expect(ctrl[0].shortageKUnits).toBeGreaterThan(0);
    expect(ctrl[ctrl.length - 1].surplusKUnits).toBeGreaterThan(0);
  });

  it("classifies all 4 presets cleanly and registers inside the Ekonomi Mikro category", () => {
    const map = new Map(MARKET_PRESETS.map((p) => [p.id, p]));
    expect(MARKET_PRESETS.length).toBe(4);

    expect(
      runMarketEquilibriumSimulation(map.get("free_competitive")!.params).status
    ).toBe("Ekuilibrium Kompetitif Efisien");
    expect(
      runMarketEquilibriumSimulation(map.get("specific_tax_dwl")!.params).status
    ).toBe("Intervensi Pajak & Deadweight Loss");
    expect(
      runMarketEquilibriumSimulation(map.get("binding_het_ceiling")!.params)
        .status
    ).toBe("HET Mengikat & Kelangkaan");
    expect(
      runMarketEquilibriumSimulation(map.get("binding_hpp_floor")!.params)
        .status
    ).toBe("HPP Mengikat & Surplus Pasokan");

    expect(MARKET_CASE_STUDIES.length).toBe(6);
    const microModules = getModulesForCategory("micro");
    expect(microModules.length).toBeGreaterThanOrEqual(5);
    expect(microModules.some((m) => m.id === "market_eq")).toBe(true);
    expect(
      THEORY_HUB_MODULES.some(
        (m) => m.targetId === "market-equilibrium-simulator"
      )
    ).toBe(true);
  });

  it("enforces max 6 saved scenarios with delete and clear in localStorage", () => {
    const activeCase = MARKET_CASE_STUDIES[0];
    const baseResult = runMarketEquilibriumSimulation(DEFAULT_MARKET_PARAMS);

    for (let i = 1; i <= 8; i++) {
      saveMarketScenario(`Pasar ${i}`, activeCase, DEFAULT_MARKET_PARAMS, baseResult);
    }
    const saved = loadSavedMarketScenarios();
    expect(saved.length).toBe(6);
    expect(saved[0].name).toBe("Pasar 8");

    expect(deleteMarketScenario(saved[0].id).length).toBe(5);
    expect(clearMarketScenarios().length).toBe(0);
    expect(loadSavedMarketScenarios().length).toBe(0);
  });
});
