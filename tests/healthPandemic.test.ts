import { beforeEach, describe, expect, it } from "vitest";
import {
  DEFAULT_HEALTH_PARAMS,
  HEALTH_CASE_STUDIES,
  HEALTH_PRESETS,
  buildCollectionSpiralSweep,
  buildCopaymentTradeoffSweep,
  buildPreventiveBurdenSweep,
  clearHealthScenarios,
  deleteHealthScenario,
  loadSavedHealthScenarios,
  runHealthPandemicSimulation,
  saveHealthScenario,
} from "../src/engines/healthPandemicEngine";
import { THEORY_HUB_MODULES } from "../src/components/TheoryHubCategoryNav";

const idJkn = HEALTH_CASE_STUDIES.find((c) => c.id === "idn_jkn_kris")!;
const thaUcs = HEALTH_CASE_STUDIES.find((c) => c.id === "tha_ucs_30baht")!;
const deuGkv = HEALTH_CASE_STUDIES.find((c) => c.id === "deu_gkv_bismarck")!;
const usaFrag = HEALTH_CASE_STUDIES.find(
  (c) => c.id === "usa_fragmented_aca"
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

describe("Health Economics, JKN Insurance & Pandemic Risk Engine", () => {
  beforeEach(() => {
    const mockStorage = createMemoryStorage();
    Object.defineProperty(globalThis, "window", {
      value: { localStorage: mockStorage },
      configurable: true,
      writable: true,
    });
  });

  it("generates a 12-year trajectory and 4 participant risk segments where PBPU informal claim ratio exceeds formal PPU", () => {
    const res = runHealthPandemicSimulation(DEFAULT_HEALTH_PARAMS);
    expect(res.timeline.length).toBe(12);
    expect(res.segments.length).toBe(4);

    const ppu = res.segments.find((s) => s.segmentId === "ppu_formal")!;
    const pbpu = res.segments.find((s) => s.segmentId === "pbpu_informal")!;
    expect(pbpu.segmentClaimRatioPct).toBeGreaterThan(ppu.segmentClaimRatioPct);

    for (const pt of res.timeline) {
      expect(Number.isFinite(pt.claimRatioPct)).toBe(true);
      expect(Number.isFinite(pt.reserveMonths)).toBe(true);
      expect(Number.isFinite(pt.healthyProductivityIdx)).toBe(true);
    }
  });

  it("models Akerlof adverse selection death-spiral when informal premium collection falls", () => {
    const sweep = buildCollectionSpiralSweep(DEFAULT_HEALTH_PARAMS);
    expect(sweep.length).toBe(8);

    const lowCollect = sweep[0];
    const highCollect = sweep[sweep.length - 1];
    expect(lowCollect.adverseSelectionDragPct).toBeGreaterThan(
      highCollect.adverseSelectionDragPct
    );
    expect(lowCollect.claimRatioPct).toBeGreaterThan(
      highCollect.claimRatioPct
    );
    expect(highCollect.djsNetBalanceTrillionIdr).toBeGreaterThan(
      lowCollect.djsNetBalanceTrillionIdr
    );

    const adversePreset = HEALTH_PRESETS.find(
      (p) => p.id === "pbpu_adverse_selection"
    )!;
    const simAdverse = runHealthPandemicSimulation(adversePreset.params);
    expect(simAdverse.healthSystemStatus).toBe(
      "Spiral Seleksi Merugikan & Defisit"
    );
  });

  it("lowers catastrophic disease burden and raises labor productivity when FKTP primary prevention increases", () => {
    const sweep = buildPreventiveBurdenSweep(DEFAULT_HEALTH_PARAMS);
    expect(sweep.length).toBe(8);

    const lowPrev = sweep[0];
    const highPrev = sweep[sweep.length - 1];
    expect(highPrev.catastrophicCaseBurdenIdx).toBeLessThan(
      lowPrev.catastrophicCaseBurdenIdx
    );
    expect(highPrev.healthyProductivityIdx).toBeGreaterThan(
      lowPrev.healthyProductivityIdx
    );
    expect(highPrev.claimRatioPct).toBeLessThan(lowPrev.claimRatioPct);
  });

  it("captures the Kenneth Arrow trade-off between moral hazard reduction and catastrophic household OOP risk", () => {
    const sweep = buildCopaymentTradeoffSweep(DEFAULT_HEALTH_PARAMS);
    expect(sweep.length).toBe(8);

    const zeroCopay = sweep[0];
    const highCopay = sweep[sweep.length - 1];
    expect(highCopay.excessUtilizationPct).toBeLessThan(
      zeroCopay.excessUtilizationPct
    );
    expect(highCopay.catastrophicOopPct).toBeGreaterThan(
      zeroCopay.catastrophicOopPct
    );
  });

  it("degrades DJS reserves and labor productivity under severe pandemic and medical inflation shocks", () => {
    const balancedPreset = HEALTH_PRESETS.find(
      (p) => p.id === "jkn_preventive_balanced"
    )!;
    const pandemicPreset = HEALTH_PRESETS.find(
      (p) => p.id === "pandemic_medical_surge"
    )!;

    const simBal = runHealthPandemicSimulation(balancedPreset.params);
    const simPan = runHealthPandemicSimulation(pandemicPreset.params);

    expect(simBal.healthSystemStatus).toBe(
      "JKN Berkelanjutan & Proteksi Semesta"
    );
    expect(simPan.healthSystemStatus).toBe(
      "Tekanan Pandemi & Defisit Klaim"
    );
    expect(simPan.claimRatioPct).toBeGreaterThan(simBal.claimRatioPct);
    expect(simPan.reserveMonths).toBeLessThan(simBal.reserveMonths);
    expect(simPan.healthyProductivityIdx).toBeLessThan(
      simBal.healthyProductivityIdx
    );
  });

  it("contrasts Thailand UCS and Germany GKV against USA fragmented care and verifies nav wiring", () => {
    const simId = runHealthPandemicSimulation(idJkn.defaultParams);
    const simTha = runHealthPandemicSimulation(thaUcs.defaultParams);
    const simDeu = runHealthPandemicSimulation(deuGkv.defaultParams);
    const simUsa = runHealthPandemicSimulation(usaFrag.defaultParams);

    expect(simTha.catastrophicOopPct).toBeLessThan(simUsa.catastrophicOopPct);
    expect(simDeu.healthyProductivityIdx).toBeGreaterThan(
      simUsa.healthyProductivityIdx
    );
    expect(simTha.claimRatioPct).toBeLessThan(simId.claimRatioPct);

    const link = THEORY_HUB_MODULES.find((m) => m.id === "health");
    expect(link).toBeDefined();
    expect(link?.category).toBe("growth");
    expect(link?.targetId).toBe("health-pandemic-simulator");
  });

  it("persists saved health scenarios in localStorage up to a max of 6 entries", () => {
    clearHealthScenarios();
    const res = runHealthPandemicSimulation(DEFAULT_HEALTH_PARAMS);

    for (let i = 1; i <= 8; i++) {
      saveHealthScenario(
        `JKN ${i}`,
        idJkn,
        DEFAULT_HEALTH_PARAMS,
        res
      );
    }

    const loaded = loadSavedHealthScenarios();
    expect(loaded.length).toBe(6);
    expect(loaded[0].name).toBe("JKN 8");

    const afterDelete = deleteHealthScenario(loaded[0].id);
    expect(afterDelete.length).toBe(5);
    expect(clearHealthScenarios().length).toBe(0);
  });
});
