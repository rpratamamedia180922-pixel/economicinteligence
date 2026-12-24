import { beforeEach, describe, expect, it } from "vitest";
import {
  DEFAULT_SUPPLY_CHAIN_PARAMS,
  SUPPLY_CHAIN_CASE_STUDIES,
  buildRestrictionElasticitySweep,
  buildTariffSweep,
  buildTkdnTechSweep,
  clearSupplyChainScenarios,
  deleteSupplyChainScenario,
  loadSavedSupplyChainScenarios,
  runSupplyChainSimulation,
  saveSupplyChainScenario,
  solveLeontief4x4,
} from "../src/engines/supplyChainDownstreamEngine";

const idNickel = SUPPLY_CHAIN_CASE_STUDIES.find((c) => c.id === "id_nickel_ev")!;
const idPalm = SUPPLY_CHAIN_CASE_STUDIES.find((c) => c.id === "id_palm_b35")!;
const twChips = SUPPLY_CHAIN_CASE_STUDIES.find((c) => c.id === "tw_chips_act")!;
const redSea = SUPPLY_CHAIN_CASE_STUDIES.find((c) => c.id === "red_sea_shock")!;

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

describe("Global Supply Chain & Downstreaming Shock Engine", () => {
  beforeEach(() => {
    const mockStorage = createMemoryStorage();
    Object.defineProperty(globalThis, "window", {
      value: { localStorage: mockStorage },
      configurable: true,
      writable: true,
    });
  });

  it("solves 4x4 Leontief system accurately and yields multiplier >= 1.0", () => {
    const A = [
      [0.1, 0.2, 0.05, 0.02],
      [0.05, 0.1, 0.25, 0.1],
      [0.02, 0.05, 0.1, 0.3],
      [0.01, 0.02, 0.05, 0.08],
    ];
    const y = [0.25, 0.25, 0.25, 0.25];
    const x = solveLeontief4x4(A, y);

    // Verify (I - A) * x === y
    for (let i = 0; i < 4; i++) {
      let lhs = x[i];
      for (let j = 0; j < 4; j++) {
        lhs -= A[i][j] * x[j];
      }
      expect(lhs).toBeCloseTo(y[i], 5);
    }

    const res = runSupplyChainSimulation(DEFAULT_SUPPLY_CHAIN_PARAMS);
    expect(res.leontiefMultiplier).toBeGreaterThanOrEqual(1.05);
    expect(res.dvaSharePct + res.fvaSharePct).toBeCloseTo(100, 1);
  });

  it("raises DVA share and Leontief multiplier when shifting from raw export to downstreaming", () => {
    const rawExport = runSupplyChainSimulation({
      ...DEFAULT_SUPPLY_CHAIN_PARAMS,
      rawExportRestrictionPct: 0,
      downstreamSubsidyPct: 0,
      localContentTargetPct: 25,
    });
    const downstreaming = runSupplyChainSimulation({
      ...DEFAULT_SUPPLY_CHAIN_PARAMS,
      rawExportRestrictionPct: 90,
      downstreamSubsidyPct: 22,
      localContentTargetPct: 65,
    });

    expect(downstreaming.dvaSharePct).toBeGreaterThan(rawExport.dvaSharePct);
    expect(downstreaming.leontiefMultiplier).toBeGreaterThan(
      rawExport.leontiefMultiplier
    );
    expect(downstreaming.timeline.length).toBe(24);
  });

  it("amplifies cost inflation and bottleneck risk when substitution elasticity is low under shock", () => {
    const flexible = runSupplyChainSimulation({
      ...redSea.defaultParams,
      substitutionElasticity: 2.1,
    });
    const rigid = runSupplyChainSimulation({
      ...redSea.defaultParams,
      substitutionElasticity: 0.35,
    });

    expect(rigid.costInflationPct).toBeGreaterThan(flexible.costInflationPct);
    expect(rigid.bottleneckRiskScore).toBeGreaterThan(flexible.bottleneckRiskScore);
  });

  it("penalizes cost inflation when high TKDN clashes with high foreign tech dependency", () => {
    const balanced = runSupplyChainSimulation({
      ...DEFAULT_SUPPLY_CHAIN_PARAMS,
      localContentTargetPct: 45,
      foreignTechDependencyPct: 25,
    });
    const mismatched = runSupplyChainSimulation({
      ...DEFAULT_SUPPLY_CHAIN_PARAMS,
      localContentTargetPct: 88,
      foreignTechDependencyPct: 80,
    });

    expect(mismatched.costInflationPct).toBeGreaterThan(balanced.costInflationPct);
    expect(mismatched.bottleneckRiskScore).toBeGreaterThan(
      balanced.bottleneckRiskScore
    );
  });

  it("contrasts Indonesia downstream cases against global semiconductor and maritime benchmarks", () => {
    const simNickel = runSupplyChainSimulation(idNickel.defaultParams);
    const simPalm = runSupplyChainSimulation(idPalm.defaultParams);
    const simChips = runSupplyChainSimulation(twChips.defaultParams);
    const simSea = runSupplyChainSimulation(redSea.defaultParams);

    expect(simPalm.dvaSharePct).toBeGreaterThan(simSea.dvaSharePct);
    expect(simChips.bottleneckRiskScore).toBeGreaterThan(simPalm.bottleneckRiskScore);
    expect(simNickel.leontiefMultiplier).toBeGreaterThan(1.3);
  });

  it("produces finite 2D sensitivity heatmaps and tariff escalation sweeps", () => {
    const reSweep = buildRestrictionElasticitySweep(DEFAULT_SUPPLY_CHAIN_PARAMS);
    const ttSweep = buildTkdnTechSweep(DEFAULT_SUPPLY_CHAIN_PARAMS);
    const tariffSweep = buildTariffSweep(DEFAULT_SUPPLY_CHAIN_PARAMS);

    expect(reSweep.length).toBe(36);
    expect(ttSweep.length).toBe(36);
    expect(tariffSweep.length).toBe(9);
    expect(reSweep.every((c) => Number.isFinite(c.dvaSharePct))).toBe(true);
    expect(ttSweep.every((c) => Number.isFinite(c.costInflationPct))).toBe(true);
    expect(tariffSweep[tariffSweep.length - 1].netTradeBalanceIdx).toBeLessThan(
      tariffSweep[0].netTradeBalanceIdx
    );
  });

  it("persists saved scenarios in localStorage up to a max of 6 entries", () => {
    clearSupplyChainScenarios();
    const res = runSupplyChainSimulation(DEFAULT_SUPPLY_CHAIN_PARAMS);

    for (let i = 1; i <= 8; i++) {
      saveSupplyChainScenario(
        `GVC Skenario ${i}`,
        idNickel,
        DEFAULT_SUPPLY_CHAIN_PARAMS,
        res
      );
    }

    const loaded = loadSavedSupplyChainScenarios();
    expect(loaded.length).toBe(6);
    expect(loaded[0].name).toBe("GVC Skenario 8");

    const afterDelete = deleteSupplyChainScenario(loaded[0].id);
    expect(afterDelete.length).toBe(5);
    expect(clearSupplyChainScenarios().length).toBe(0);
  });
});
