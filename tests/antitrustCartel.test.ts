import { beforeEach, describe, expect, it } from "vitest";
import {
  ANTITRUST_CASE_STUDIES,
  ANTITRUST_PRESETS,
  DEFAULT_ANTITRUST_PARAMS,
  buildDeterrenceLeniencySweep,
  buildHhiLernerSweep,
  buildMergerWilliamsonSweep,
  clearAntitrustScenarios,
  deleteAntitrustScenario,
  loadSavedAntitrustScenarios,
  runAntitrustCartelSimulation,
  saveAntitrustScenario,
} from "../src/engines/antitrustCartelEngine";
import { THEORY_HUB_MODULES } from "../src/components/TheoryHubCategoryNav";

const idAviation = ANTITRUST_CASE_STUDIES.find(
  (c) => c.id === "idn_kppu_aviation_staples"
)!;
const idCement = ANTITRUST_CASE_STUDIES.find(
  (c) => c.id === "idn_kppu_cement_digital"
)!;
const euDma = ANTITRUST_CASE_STUDIES.find((c) => c.id === "eu_dma_leniency")!;
const usaFtc = ANTITRUST_CASE_STUDIES.find(
  (c) => c.id === "usa_ftc_doj_merger"
)!;
const jpnJftc = ANTITRUST_CASE_STUDIES.find(
  (c) => c.id === "jpn_jftc_bidrigging"
)!;
const korKftc = ANTITRUST_CASE_STUDIES.find((c) => c.id === "kor_kftc_chaebol")!;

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

describe("Competition Economics, Cartel Deterrence & Antitrust Engine", () => {
  beforeEach(() => {
    const mockStorage = createMemoryStorage();
    Object.defineProperty(globalThis, "window", {
      value: { localStorage: mockStorage },
      configurable: true,
      writable: true,
    });
  });

  it("generates a 10-year enforcement trajectory and 4 market segments with finite metrics", () => {
    const res = runAntitrustCartelSimulation(DEFAULT_ANTITRUST_PARAMS);
    expect(res.timeline.length).toBe(10);
    expect(res.segments.length).toBe(4);

    const lastYr = res.timeline[res.timeline.length - 1];
    expect(lastYr.lernerMarkupPct).toBeLessThan(lastYr.noEnforcementMarkupPct);
    expect(lastYr.consumerSurplusIdx).toBeGreaterThan(
      lastYr.noEnforcementSurplusIdx
    );

    const staples = res.segments.find(
      (s) => s.segmentId === "essential_staples"
    )!;
    const digital = res.segments.find(
      (s) => s.segmentId === "digital_platform"
    )!;
    expect(digital.segmentHhi).toBeGreaterThan(staples.segmentHhi);

    for (const pt of res.timeline) {
      expect(Number.isFinite(pt.lernerMarkupPct)).toBe(true);
      expect(Number.isFinite(pt.consumerSurplusIdx)).toBe(true);
      expect(Number.isFinite(pt.cartelSurvivalProbPct)).toBe(true);
    }
  });

  it("raises Lerner markup and deadweight loss while reducing consumer surplus as HHI rises", () => {
    const sweep = buildHhiLernerSweep(DEFAULT_ANTITRUST_PARAMS);
    expect(sweep.length).toBe(8);

    const lowHhi = sweep[0]; // 800
    const highHhi = sweep[sweep.length - 1]; // 6500

    expect(highHhi.lernerMarkupPct).toBeGreaterThan(lowHhi.lernerMarkupPct);
    expect(highHhi.deadweightLossPct).toBeGreaterThan(lowHhi.deadweightLossPct);
    expect(highHhi.consumerSurplusIdx).toBeLessThan(lowHhi.consumerSurplusIdx);
  });

  it("shows Becker-Stigler detection and strong leniency destabilize cartels significantly faster", () => {
    const sweep = buildDeterrenceLeniencySweep(DEFAULT_ANTITRUST_PARAMS);
    expect(sweep.length).toBe(8);

    const lowDet = sweep[0];
    const highDet = sweep[sweep.length - 1];

    expect(highDet.survivalStrongLeniencyPct).toBeLessThan(
      lowDet.survivalStrongLeniencyPct
    );
    expect(highDet.expectedFinePct).toBeGreaterThan(lowDet.expectedFinePct);
    for (const pt of sweep) {
      expect(pt.survivalStrongLeniencyPct).toBeLessThan(
        pt.survivalWeakLeniencyPct
      );
    }
  });

  it("models the Williamson merger efficiency trade-off between cost savings and upward price pressure", () => {
    const mergerBase = ANTITRUST_PRESETS.find(
      (p) => p.id === "williamson_merger_test"
    )!.params;
    const sweep = buildMergerWilliamsonSweep(mergerBase);
    expect(sweep.length).toBe(7);

    const zeroSav = sweep[0]; // 0%
    const maxSav = sweep[sweep.length - 1]; // 18%

    expect(maxSav.netPriceChangePct).toBeLessThan(zeroSav.netPriceChangePct);
    expect(maxSav.netMergerWelfareDelta).toBeGreaterThan(
      zeroSav.netMergerWelfareDelta
    );
    expect(maxSav.consumerSurplusIdx).toBeGreaterThan(
      zeroSav.consumerSurplusIdx
    );
  });

  it("classifies the 4 antitrust policy presets into their expected system regimes", () => {
    const competitive = runAntitrustCartelSimulation(
      ANTITRUST_PRESETS.find((p) => p.id === "competitive_leniency_strong")!
        .params
    );
    const cartel = runAntitrustCartelSimulation(
      ANTITRUST_PRESETS.find((p) => p.id === "stable_cartel_weak_fine")!.params
    );
    const merger = runAntitrustCartelSimulation(
      ANTITRUST_PRESETS.find((p) => p.id === "williamson_merger_test")!.params
    );
    const platform = runAntitrustCartelSimulation(
      ANTITRUST_PRESETS.find((p) => p.id === "platform_entry_barrier")!.params
    );

    expect(competitive.antitrustStatus).toBe(
      "Pasar Kompetitif & Daya Gentar Kuat"
    );
    expect(cartel.antitrustStatus).toBe("Kartel Stabil & Monopoli Merugikan");
    expect(merger.antitrustStatus).toBe(
      "Uji Merger Kritis (Trade-Off Williamson)"
    );
    expect(platform.antitrustStatus).toBe("Kartel Stabil & Monopoli Merugikan");
  });

  it("contrasts Indonesia KPPU with EU DMA, US FTC/DOJ, Japan JFTC, and Korea KFTC and verifies nav wiring", () => {
    expect(ANTITRUST_CASE_STUDIES.length).toBe(6);

    const simId = runAntitrustCartelSimulation(idAviation.defaultParams);
    const simCement = runAntitrustCartelSimulation(idCement.defaultParams);
    const simEu = runAntitrustCartelSimulation(euDma.defaultParams);
    const simUs = runAntitrustCartelSimulation(usaFtc.defaultParams);
    const simJp = runAntitrustCartelSimulation(jpnJftc.defaultParams);
    const simKr = runAntitrustCartelSimulation(korKftc.defaultParams);

    expect(simEu.cartelSurvivalProbPct).toBeLessThan(
      simId.cartelSurvivalProbPct
    );
    expect(simUs.expectedFinePct).toBeGreaterThan(simId.expectedFinePct);
    expect(simJp.consumerSurplusIdx).toBeGreaterThan(
      simCement.consumerSurplusIdx
    );
    expect(simKr.effectiveDetectionPct).toBeGreaterThan(
      simId.effectiveDetectionPct
    );

    const link = THEORY_HUB_MODULES.find((m) => m.id === "antitrust");
    expect(link).toBeDefined();
    expect(link?.category).toBe("markets");
    expect(link?.targetId).toBe("antitrust-cartel-simulator");
  });

  it("persists saved antitrust scenarios in localStorage up to a max of 6 entries", () => {
    clearAntitrustScenarios();
    const res = runAntitrustCartelSimulation(DEFAULT_ANTITRUST_PARAMS);

    for (let i = 1; i <= 8; i++) {
      saveAntitrustScenario(
        `KPPU ${i}`,
        idAviation,
        DEFAULT_ANTITRUST_PARAMS,
        res
      );
    }

    const loaded = loadSavedAntitrustScenarios();
    expect(loaded.length).toBe(6);
    expect(loaded[0].name).toBe("KPPU 8");

    const afterDelete = deleteAntitrustScenario(loaded[0].id);
    expect(afterDelete.length).toBe(5);
    expect(clearAntitrustScenarios().length).toBe(0);
  });
});
