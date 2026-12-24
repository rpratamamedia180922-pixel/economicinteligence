import { beforeEach, describe, expect, it } from "vitest";
import {
  DEFAULT_MARITIME_PARAMS,
  MARITIME_CASE_STUDIES,
  MARITIME_PRESETS,
  buildBackhaulSubsidySweep,
  buildBunkerResilienceSweep,
  buildDwellTimeLogisticsSweep,
  clearMaritimeScenarios,
  deleteMaritimeScenario,
  loadSavedMaritimeScenarios,
  runMaritimeLogisticsSimulation,
  saveMaritimeScenario,
} from "../src/engines/maritimeLogisticsEngine";
import { THEORY_HUB_MODULES } from "../src/components/TheoryHubCategoryNav";

const idEast = MARITIME_CASE_STUDIES.find(
  (c) => c.id === "idn_eastern_corridor"
)!;
const idWest = MARITIME_CASE_STUDIES.find(
  (c) => c.id === "idn_west_central_trunk"
)!;
const sgpHub = MARITIME_CASE_STUDIES.find(
  (c) => c.id === "sgp_transshipment_hub"
)!;
const norShort = MARITIME_CASE_STUDIES.find(
  (c) => c.id === "nor_short_sea_green"
)!;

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

describe("Maritime Economics, Archipelagic Logistics & Tol Laut Engine", () => {
  beforeEach(() => {
    const mockStorage = createMemoryStorage();
    Object.defineProperty(globalThis, "window", {
      value: { localStorage: mockStorage },
      configurable: true,
      writable: true,
    });
  });

  it("produces a 12-year trajectory and 4 archipelagic corridors with strictly rising Samuelson iceberg costs over distance", () => {
    const res = runMaritimeLogisticsSimulation(DEFAULT_MARITIME_PARAMS);
    expect(res.timeline.length).toBe(12);
    expect(res.corridors.length).toBe(4);

    for (const pt of res.timeline) {
      expect(Number.isFinite(pt.logisticsCostPctGdp)).toBe(true);
      expect(Number.isFinite(pt.eastWestPriceDisparityPct)).toBe(true);
      expect(Number.isFinite(pt.effectiveBackhaulPct)).toBe(true);
    }

    const [west, central, east, outer] = res.corridors;
    expect(central.netIcebergMarkupPct).toBeGreaterThan(
      west.netIcebergMarkupPct
    );
    expect(east.netIcebergMarkupPct).toBeGreaterThan(
      central.netIcebergMarkupPct
    );
    expect(outer.netIcebergMarkupPct).toBeGreaterThan(east.netIcebergMarkupPct);
  });

  it("lowers logistics cost, cold-chain spoilage, and east-west price disparity when dwell time falls and customs digitize", () => {
    const congested = runMaritimeLogisticsSimulation({
      ...DEFAULT_MARITIME_PARAMS,
      dwellDays: 6.8,
      customsDigital: 28,
      coldChainShare: 20,
    });
    const streamlined = runMaritimeLogisticsSimulation({
      ...DEFAULT_MARITIME_PARAMS,
      dwellDays: 1.8,
      customsDigital: 88,
      coldChainShare: 72,
    });

    expect(streamlined.logisticsCostPctGdp).toBeLessThan(
      congested.logisticsCostPctGdp
    );
    expect(streamlined.coldChainSpoilagePct).toBeLessThan(
      congested.coldChainSpoilagePct
    );
    expect(streamlined.eastWestPriceDisparityPct).toBeLessThan(
      congested.eastWestPriceDisparityPct
    );
    expect(streamlined.maritimeConnectivityIdx).toBeGreaterThan(
      congested.maritimeConnectivityIdx
    );
  });

  it("exposes fiscal inefficiency of pure freight subsidies without backhaul vs structural backhaul reform", () => {
    const pureSubsidyPreset = MARITIME_PRESETS.find(
      (p) => p.id === "subsidy_without_backhaul"
    )!;
    const modernBackhaulPreset = MARITIME_PRESETS.find(
      (p) => p.id === "port_modern_backhaul"
    )!;

    const subsidyHeavy = runMaritimeLogisticsSimulation(
      pureSubsidyPreset.params
    );
    const structuralModern = runMaritimeLogisticsSimulation(
      modernBackhaulPreset.params
    );

    expect(subsidyHeavy.connectivityStatus).toBe(
      "Ketergantungan Subsidi Angkut"
    );
    expect(structuralModern.connectivityStatus).toBe(
      "Koridor Terintegrasi & Efisien"
    );
    expect(subsidyHeavy.annualFiscalSubsidyTrillionIdr).toBeGreaterThan(
      structuralModern.annualFiscalSubsidyTrillionIdr
    );
    expect(structuralModern.subsidyEfficiencyScore).toBeGreaterThan(
      subsidyHeavy.subsidyEfficiencyScore
    );
    expect(structuralModern.eastWestPriceDisparityPct).toBeLessThan(
      subsidyHeavy.eastWestPriceDisparityPct
    );
  });

  it("shows fleet modernization and digital ports dampen bunker fuel price shocks across sensitivity sweeps", () => {
    const backhaulSweep = buildBackhaulSubsidySweep(DEFAULT_MARITIME_PARAMS);
    const dwellSweep = buildDwellTimeLogisticsSweep(DEFAULT_MARITIME_PARAMS);
    const bunkerSweep = buildBunkerResilienceSweep(DEFAULT_MARITIME_PARAMS);

    expect(backhaulSweep.length).toBe(9);
    expect(backhaulSweep[8].disparityWithSubsidy).toBeLessThan(
      backhaulSweep[0].disparityWithSubsidy
    );
    expect(backhaulSweep[8].fiscalCostWithSubsidy).toBeLessThan(
      backhaulSweep[0].fiscalCostWithSubsidy
    );

    expect(dwellSweep.length).toBe(9);
    expect(dwellSweep[8].logisticsCostPctGdp).toBeGreaterThan(
      dwellSweep[0].logisticsCostPctGdp
    );
    expect(dwellSweep[8].coldChainSpoilagePct).toBeGreaterThan(
      dwellSweep[0].coldChainSpoilagePct
    );

    expect(bunkerSweep.length).toBe(8);
    const highShock = bunkerSweep[bunkerSweep.length - 1];
    const lowShock = bunkerSweep[0];
    expect(highShock.costLegacyFleetPct).toBeGreaterThan(
      lowShock.costLegacyFleetPct
    );
    expect(highShock.costModernFleetPct).toBeLessThan(
      highShock.costLegacyFleetPct
    );
  });

  it("contrasts Singapore and Norway benchmarks against Indonesian corridors consistently", () => {
    const simIdEast = runMaritimeLogisticsSimulation(idEast.defaultParams);
    const simIdWest = runMaritimeLogisticsSimulation(idWest.defaultParams);
    const simSgp = runMaritimeLogisticsSimulation(sgpHub.defaultParams);
    const simNor = runMaritimeLogisticsSimulation(norShort.defaultParams);

    expect(simIdWest.logisticsCostPctGdp).toBeLessThan(
      simIdEast.logisticsCostPctGdp
    );
    expect(simSgp.logisticsCostPctGdp).toBeLessThan(
      simIdWest.logisticsCostPctGdp
    );
    expect(simSgp.maritimeConnectivityIdx).toBeGreaterThan(
      simIdEast.maritimeConnectivityIdx
    );
    expect(simNor.coldChainSpoilagePct).toBeLessThan(
      simIdEast.coldChainSpoilagePct
    );
  });

  it("is registered under Markets & Global in TheoryHubCategoryNav", () => {
    const link = THEORY_HUB_MODULES.find((m) => m.id === "maritime");
    expect(link).toBeDefined();
    expect(link?.category).toBe("markets");
    expect(link?.targetId).toBe("maritime-logistics-simulator");
  });

  it("persists saved maritime scenarios in localStorage up to a max of 6 entries", () => {
    clearMaritimeScenarios();
    const res = runMaritimeLogisticsSimulation(DEFAULT_MARITIME_PARAMS);

    for (let i = 1; i <= 8; i++) {
      saveMaritimeScenario(
        `Koridor ${i}`,
        idEast,
        DEFAULT_MARITIME_PARAMS,
        res
      );
    }

    const loaded = loadSavedMaritimeScenarios();
    expect(loaded.length).toBe(6);
    expect(loaded[0].name).toBe("Koridor 8");

    const afterDelete = deleteMaritimeScenario(loaded[0].id);
    expect(afterDelete.length).toBe(5);
    expect(clearMaritimeScenarios().length).toBe(0);
  });
});
