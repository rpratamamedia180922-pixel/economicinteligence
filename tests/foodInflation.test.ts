import { beforeEach, describe, expect, it } from "vitest";
import {
  DEFAULT_FOOD_PARAMS,
  FOOD_CASE_STUDIES,
  buildBufferTradeoffSweep,
  buildElNinoStockSweep,
  buildImportCorridorSweep,
  clearFoodScenarios,
  deleteFoodScenario,
  loadSavedFoodScenarios,
  runFoodInflationSimulation,
  saveFoodScenario,
} from "../src/engines/foodInflationEngine";

const idElNino = FOOD_CASE_STUDIES.find((c) => c.id === "id_elnino_2023")!;
const idTpid = FOOD_CASE_STUDIES.find((c) => c.id === "id_bansos_tpid")!;
const ph2008 = FOOD_CASE_STUDIES.find((c) => c.id === "ph_crisis_2008")!;
const cnGrain = FOOD_CASE_STUDIES.find((c) => c.id === "cn_strategic_grain")!;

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

describe("Food Security, Buffer Stock & Volatile Inflation Engine", () => {
  beforeEach(() => {
    const mockStorage = createMemoryStorage();
    Object.defineProperty(globalThis, "window", {
      value: { localStorage: mockStorage },
      configurable: true,
      writable: true,
    });
  });

  it("produces a 24-month timeline and 5 household quintiles with finite values", () => {
    const res = runFoodInflationSimulation(DEFAULT_FOOD_PARAMS);
    expect(res.timeline.length).toBe(24);
    expect(res.quintiles.length).toBe(5);
    expect(res.timeline[0].month).toBe(1);
    expect(res.timeline[23].month).toBe(24);

    for (const pt of res.timeline) {
      expect(Number.isFinite(pt.ricePriceIdx)).toBe(true);
      expect(Number.isFinite(pt.bufferStockMonths)).toBe(true);
      expect(Number.isFinite(pt.volatileFoodInflationPct)).toBe(true);
    }
    for (const q of res.quintiles) {
      expect(Number.isFinite(q.priceLossPctIncome)).toBe(true);
      expect(Number.isFinite(q.foodAidGainPctIncome)).toBe(true);
      expect(Number.isFinite(q.netWelfarePctIncome)).toBe(true);
    }
  });

  it("amplifies volatile food inflation and erodes CBP buffer stocks under severe El Nino shocks", () => {
    const mild = runFoodInflationSimulation({
      ...DEFAULT_FOOD_PARAMS,
      elNinoHarvestShockPct: 4,
    });
    const severe = runFoodInflationSimulation({
      ...DEFAULT_FOOD_PARAMS,
      elNinoHarvestShockPct: 32,
    });

    expect(severe.peakVolatileInflationPct).toBeGreaterThan(
      mild.peakVolatileInflationPct
    );
    expect(severe.minBufferStockMonths).toBeLessThanOrEqual(
      mild.minBufferStockMonths
    );
  });

  it("stabilizes prices, avoids stockouts, and boosts stability score with thicker CBP stock & agile imports", () => {
    const fragile = runFoodInflationSimulation({
      ...DEFAULT_FOOD_PARAMS,
      elNinoHarvestShockPct: 24,
      initialBufferStockMonths: 0.5,
      importQuotaCapacityPct: 10,
      sphpTriggerThresholdPct: 18,
    });
    const fortified = runFoodInflationSimulation({
      ...DEFAULT_FOOD_PARAMS,
      elNinoHarvestShockPct: 24,
      initialBufferStockMonths: 3.4,
      importQuotaCapacityPct: 85,
      sphpTriggerThresholdPct: 5,
    });

    expect(fortified.peakVolatileInflationPct).toBeLessThan(
      fragile.peakVolatileInflationPct
    );
    expect(fortified.stockoutMonths).toBeLessThan(fragile.stockoutMonths);
    expect(fortified.stabilityScore).toBeGreaterThan(fragile.stabilityScore);
  });

  it("protects Q1-Q2 purchasing power as targeted rice aid (bansos) expands", () => {
    const noAid = runFoodInflationSimulation({
      ...DEFAULT_FOOD_PARAMS,
      targetedFoodAidPct: 0,
    });
    const strongAid = runFoodInflationSimulation({
      ...DEFAULT_FOOD_PARAMS,
      targetedFoodAidPct: 52,
    });

    expect(strongAid.bottom40NetWelfarePct).toBeGreaterThan(
      noAid.bottom40NetWelfarePct
    );
    expect(strongAid.quintiles[0].foodAidGainPctIncome).toBeGreaterThan(
      strongAid.quintiles[4].foodAidGainPctIncome
    );
  });

  it("contrasts Indonesia TPID stabilization & China grain reserve against 2008 global crisis", () => {
    const simIdShock = runFoodInflationSimulation(idElNino.defaultParams);
    const simIdTpid = runFoodInflationSimulation(idTpid.defaultParams);
    const simPh2008 = runFoodInflationSimulation(ph2008.defaultParams);
    const simChina = runFoodInflationSimulation(cnGrain.defaultParams);

    expect(simIdTpid.peakVolatileInflationPct).toBeLessThan(
      simIdShock.peakVolatileInflationPct
    );
    expect(simPh2008.peakVolatileInflationPct).toBeGreaterThan(
      simChina.peakVolatileInflationPct
    );
    expect(simChina.minBufferStockMonths).toBeGreaterThan(
      simPh2008.minBufferStockMonths
    );
  });

  it("builds finite 2D sensitivity heatmaps and buffer-stock tradeoff curve", () => {
    const elNinoGrid = buildElNinoStockSweep(DEFAULT_FOOD_PARAMS);
    const importGrid = buildImportCorridorSweep(DEFAULT_FOOD_PARAMS);
    const tradeoff = buildBufferTradeoffSweep({
      ...DEFAULT_FOOD_PARAMS,
      elNinoHarvestShockPct: 22,
    });

    expect(elNinoGrid.length).toBe(36);
    expect(importGrid.length).toBe(36);
    expect(tradeoff.length).toBe(8);
    expect(
      elNinoGrid.every((c) => Number.isFinite(c.peakVolatileInflationPct))
    ).toBe(true);
    expect(importGrid.every((c) => Number.isFinite(c.fiscalCostPctApbn))).toBe(
      true
    );
    expect(tradeoff[tradeoff.length - 1].peakVolatileInflationPct).toBeLessThan(
      tradeoff[0].peakVolatileInflationPct
    );
  });

  it("persists saved food scenarios in localStorage up to a max of 6 entries", () => {
    clearFoodScenarios();
    const res = runFoodInflationSimulation(DEFAULT_FOOD_PARAMS);

    for (let i = 1; i <= 8; i++) {
      saveFoodScenario(`Pangan ${i}`, idElNino, DEFAULT_FOOD_PARAMS, res);
    }

    const loaded = loadSavedFoodScenarios();
    expect(loaded.length).toBe(6);
    expect(loaded[0].name).toBe("Pangan 8");

    const afterDelete = deleteFoodScenario(loaded[0].id);
    expect(afterDelete.length).toBe(5);
    expect(clearFoodScenarios().length).toBe(0);
  });
});
