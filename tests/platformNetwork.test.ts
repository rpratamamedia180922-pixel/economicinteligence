import { beforeEach, describe, expect, it } from "vitest";
import {
  DEFAULT_PLATFORM_PARAMS,
  PLATFORM_CASE_STUDIES,
  buildInteroperabilitySweep,
  buildNetworkMultiHomingSweep,
  buildTakeRateSwitchingSweep,
  clearPlatformScenarios,
  deletePlatformScenario,
  loadSavedPlatformScenarios,
  runPlatformNetworkSimulation,
  savePlatformScenario,
} from "../src/engines/platformNetworkEngine";

const idEcom = PLATFORM_CASE_STUDIES.find((c) => c.id === "id_ecommerce")!;
const idQris = PLATFORM_CASE_STUDIES.find((c) => c.id === "id_qris")!;
const appStore = PLATFORM_CASE_STUDIES.find((c) => c.id === "global_appstore")!;
const euDma = PLATFORM_CASE_STUDIES.find((c) => c.id === "eu_dma")!;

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

describe("Digital Economy & Platform Network Effects Engine", () => {
  beforeEach(() => {
    const mockStorage = createMemoryStorage();
    Object.defineProperty(globalThis, "window", {
      value: { localStorage: mockStorage },
      configurable: true,
      writable: true,
    });
  });

  it("generates a 36-quarter competition timeline with shares summing to 100%", () => {
    const res = runPlatformNetworkSimulation(DEFAULT_PLATFORM_PARAMS);
    expect(res.timeline.length).toBe(36);
    expect(res.networkCurve.length).toBe(21);

    for (const pt of res.timeline) {
      expect(pt.shareAPct + pt.shareBPct).toBeCloseTo(100, 0);
      expect(pt.hhi).toBeGreaterThanOrEqual(4500);
      expect(pt.hhi).toBeLessThanOrEqual(10000);
      expect(Number.isFinite(pt.totalWelfareIndex)).toBe(true);
    }
  });

  it("increases market concentration (HHI & dominant share) under stronger network effects & lock-in", () => {
    const competitive = runPlatformNetworkSimulation({
      ...DEFAULT_PLATFORM_PARAMS,
      alphaBuyerToSeller: 0.6,
      betaSellerToBuyer: 0.6,
      switchingCostIndex: 15,
      multiHomingPct: 75,
    });
    const tipping = runPlatformNetworkSimulation({
      ...DEFAULT_PLATFORM_PARAMS,
      alphaBuyerToSeller: 1.65,
      betaSellerToBuyer: 1.55,
      switchingCostIndex: 85,
      multiHomingPct: 12,
    });

    expect(tipping.dominantSharePct).toBeGreaterThan(competitive.dominantSharePct);
    expect(tipping.finalHhi).toBeGreaterThan(competitive.finalHhi);
  });

  it("reduces HHI and increases seller surplus when interoperability & multi-homing rise", () => {
    const closed = runPlatformNetworkSimulation({
      ...appStore.defaultParams,
      interoperabilityPct: 0,
      multiHomingPct: 10,
    });
    const open = runPlatformNetworkSimulation({
      ...appStore.defaultParams,
      interoperabilityPct: 85,
      multiHomingPct: 75,
    });

    expect(open.finalHhi).toBeLessThan(closed.finalHhi);
    expect(open.finalSellerSurplus).toBeGreaterThan(closed.finalSellerSurplus);
    expect(open.totalEcosystemSurplus).toBeGreaterThan(closed.totalEcosystemSurplus);
  });

  it("enforces regulatory take-rate cap when nominal take-rate exceeds the cap", () => {
    const res = runPlatformNetworkSimulation({
      ...DEFAULT_PLATFORM_PARAMS,
      takeRatePct: 28,
      takeRateCapPct: 15,
    });
    expect(res.capBinding).toBe(true);
    expect(res.effectiveTakeRatePct).toBe(15);

    const uncapped = runPlatformNetworkSimulation({
      ...DEFAULT_PLATFORM_PARAMS,
      takeRatePct: 12,
      takeRateCapPct: 25,
    });
    expect(uncapped.capBinding).toBe(false);
    expect(uncapped.effectiveTakeRatePct).toBe(12);
  });

  it("contrasts open ecosystems (QRIS/UPI, EU DMA) against closed gatekeepers (App Store)", () => {
    const qrisSim = runPlatformNetworkSimulation(idQris.defaultParams);
    const dmaSim = runPlatformNetworkSimulation(euDma.defaultParams);
    const appSim = runPlatformNetworkSimulation(appStore.defaultParams);

    expect(qrisSim.finalHhi).toBeLessThan(appSim.finalHhi);
    expect(qrisSim.effectiveTakeRatePct).toBeLessThan(appSim.effectiveTakeRatePct);
    expect(dmaSim.finalHhi).toBeLessThan(appSim.finalHhi);
  });

  it("produces finite 2D sensitivity sweeps and interoperability curve", () => {
    const mhSweep = buildNetworkMultiHomingSweep(DEFAULT_PLATFORM_PARAMS);
    const tsSweep = buildTakeRateSwitchingSweep(DEFAULT_PLATFORM_PARAMS);
    const interopSweep = buildInteroperabilitySweep(DEFAULT_PLATFORM_PARAMS);

    expect(mhSweep.length).toBe(36);
    expect(tsSweep.length).toBe(36);
    expect(interopSweep.length).toBe(8);
    expect(mhSweep.every((c) => Number.isFinite(c.hhi))).toBe(true);
    expect(tsSweep.every((c) => Number.isFinite(c.totalWelfareIndex))).toBe(true);
    expect(interopSweep[interopSweep.length - 1].hhi).toBeLessThan(interopSweep[0].hhi);
  });

  it("persists scenarios in localStorage up to a max of 6 entries", () => {
    clearPlatformScenarios();
    const res = runPlatformNetworkSimulation(DEFAULT_PLATFORM_PARAMS);

    for (let i = 1; i <= 8; i++) {
      savePlatformScenario(`Platform ${i}`, idEcom, DEFAULT_PLATFORM_PARAMS, res);
    }

    const loaded = loadSavedPlatformScenarios();
    expect(loaded.length).toBe(6);
    expect(loaded[0].name).toBe("Platform 8");

    const afterDelete = deletePlatformScenario(loaded[0].id);
    expect(afterDelete.length).toBe(5);
    expect(clearPlatformScenarios().length).toBe(0);
  });
});
