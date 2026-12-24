import { beforeEach, describe, expect, it } from "vitest";
import {
  CREATIVE_CASE_STUDIES,
  CREATIVE_PRESETS,
  DEFAULT_CREATIVE_PARAMS,
  buildIpTradeoffSweep,
  buildOriginalIpExportSweep,
  buildTakeRateWelfareSweep,
  clearCreativeScenarios,
  deleteCreativeScenario,
  loadSavedCreativeScenarios,
  runCreativeIpSimulation,
  saveCreativeScenario,
} from "../src/engines/creativeIpEngine";
import { THEORY_HUB_MODULES } from "../src/components/TheoryHubCategoryNav";

const idGames = CREATIVE_CASE_STUDIES.find(
  (c) => c.id === "idn_games_animation"
)!;
const korHallyu = CREATIVE_CASE_STUDIES.find((c) => c.id === "kor_hallyu_ip")!;
const nordicIndie = CREATIVE_CASE_STUDIES.find(
  (c) => c.id === "nordic_indie_games"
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

describe("Creative Economy, Copyright Balance & Digital Service Exports Engine", () => {
  beforeEach(() => {
    const mockStorage = createMemoryStorage();
    Object.defineProperty(globalThis, "window", {
      value: { localStorage: mockStorage },
      configurable: true,
      writable: true,
    });
  });

  it("generates a 10-year compounding IP trajectory and 4 creative subsector decompositions", () => {
    const res = runCreativeIpSimulation(DEFAULT_CREATIVE_PARAMS);
    expect(res.timeline.length).toBe(10);
    expect(res.subsectors.length).toBe(4);
    expect(res.timeline[9].exportWithIpUsd).toBeGreaterThan(
      res.timeline[9].exportSubcontractUsd
    );

    for (const s of res.subsectors) {
      const total =
        s.piracyLossUsd +
        s.platformCutUsd +
        s.crossBorderTaxUsd +
        s.foreignIpRentUsd +
        s.localNetCaptureUsd;
      expect(total).toBeGreaterThan(95);
      expect(total).toBeLessThanOrEqual(105);
    }
  });

  it("exhibits the Landes-Posner inverted-U copyright trade-off across weak, balanced, and over-rigid enforcement", () => {
    const sweep = buildIpTradeoffSweep(DEFAULT_CREATIVE_PARAMS);
    expect(sweep.length).toBe(9);

    const weak = sweep.find((p) => p.ipEnforcement === 15)!;
    const balanced = sweep.find((p) => p.ipEnforcement === 74)!;
    const rigid = sweep.find((p) => p.ipEnforcement === 95)!;

    expect(weak.effectivePiracyPct).toBeGreaterThan(
      balanced.effectivePiracyPct
    );
    expect(balanced.netCreatorWelfareIdx).toBeGreaterThan(
      weak.netCreatorWelfareIdx
    );
    expect(balanced.cumulativeInnovationIdx).toBeGreaterThan(
      rigid.cumulativeInnovationIdx
    );
    expect(balanced.netCreatorWelfareIdx).toBeGreaterThan(
      rigid.netCreatorWelfareIdx
    );
  });

  it("raises digital service exports and local value capture as original IP ownership increases", () => {
    const sweep = buildOriginalIpExportSweep(DEFAULT_CREATIVE_PARAMS);
    expect(sweep.length).toBe(9);
    expect(sweep[8].creativeExportBillionUsd).toBeGreaterThan(
      sweep[0].creativeExportBillionUsd
    );
    expect(sweep[8].localIpValueCapturePct).toBeGreaterThan(
      sweep[0].localIpValueCapturePct
    );

    const subcontract = CREATIVE_PRESETS.find(
      (p) => p.id === "subcontract_trap"
    )!;
    const ipExpansion = CREATIVE_PRESETS.find(
      (p) => p.id === "original_ip_expansion"
    )!;
    const simSub = runCreativeIpSimulation(subcontract.params);
    const simIp = runCreativeIpSimulation(ipExpansion.params);

    expect(simSub.ecosystemStatus).toBe("Jebakan Subkontrak & Kebocoran");
    expect(simIp.ecosystemStatus).toBe("Ekspor IP Berdaya Saing Global");
    expect(simIp.creativeExportBillionUsd).toBeGreaterThan(
      simSub.creativeExportBillionUsd
    );
  });

  it("reduces mid-tier creator welfare and local capture under higher platform take-rates and cross-border taxes", () => {
    const sweep = buildTakeRateWelfareSweep(DEFAULT_CREATIVE_PARAMS);
    expect(sweep.length).toBe(8);

    const lowRate = sweep[0];
    const highRate = sweep[sweep.length - 1];
    expect(lowRate.midTierLowTaxIdx).toBeGreaterThan(
      highRate.midTierLowTaxIdx
    );
    expect(lowRate.midTierLowTaxIdx).toBeGreaterThan(
      lowRate.midTierHighTaxIdx
    );
    expect(lowRate.localCaptureLowTaxPct).toBeGreaterThan(
      highRate.localCaptureHighTaxPct
    );
  });

  it("contrasts South Korea Hallyu IP and Nordic Indie clusters against the Indonesian baseline", () => {
    const simId = runCreativeIpSimulation(idGames.defaultParams);
    const simKor = runCreativeIpSimulation(korHallyu.defaultParams);
    const simNordic = runCreativeIpSimulation(nordicIndie.defaultParams);

    expect(simKor.creativeExportBillionUsd).toBeGreaterThan(
      simId.creativeExportBillionUsd
    );
    expect(simNordic.localIpValueCapturePct).toBeGreaterThan(
      simId.localIpValueCapturePct
    );
    expect(simNordic.midTierCreatorIdx).toBeGreaterThan(
      simId.midTierCreatorIdx
    );
  });

  it("is registered under Markets & Global in TheoryHubCategoryNav", () => {
    const link = THEORY_HUB_MODULES.find((m) => m.id === "creative");
    expect(link).toBeDefined();
    expect(link?.category).toBe("markets");
    expect(link?.targetId).toBe("creative-ip-simulator");
  });

  it("persists saved creative scenarios in localStorage up to a max of 6 entries", () => {
    clearCreativeScenarios();
    const res = runCreativeIpSimulation(DEFAULT_CREATIVE_PARAMS);

    for (let i = 1; i <= 8; i++) {
      saveCreativeScenario(
        `Kreatif ${i}`,
        idGames,
        DEFAULT_CREATIVE_PARAMS,
        res
      );
    }

    const loaded = loadSavedCreativeScenarios();
    expect(loaded.length).toBe(6);
    expect(loaded[0].name).toBe("Kreatif 8");

    const afterDelete = deleteCreativeScenario(loaded[0].id);
    expect(afterDelete.length).toBe(5);
    expect(clearCreativeScenarios().length).toBe(0);
  });
});
