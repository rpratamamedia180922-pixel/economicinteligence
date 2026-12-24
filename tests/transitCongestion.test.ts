import { beforeEach, describe, expect, it } from "vitest";
import {
  DEFAULT_TRANSIT_PARAMS,
  TRANSIT_CASE_STUDIES,
  TRANSIT_PRESETS,
  buildErpPricingSweep,
  buildInducedDemandSweep,
  buildMohringFrequencySweep,
  clearTransitScenarios,
  deleteTransitScenario,
  loadSavedTransitScenarios,
  runTransitCongestionSimulation,
  saveTransitScenario,
} from "../src/engines/transitCongestionEngine";
import { THEORY_HUB_MODULES } from "../src/components/TheoryHubCategoryNav";

const idJakarta = TRANSIT_CASE_STUDIES.find((c) => c.id === "idn_jkt_erp_tj")!;
const idBandung = TRANSIT_CASE_STUDIES.find(
  (c) => c.id === "idn_bandung_sby_sprawl"
)!;
const sgErp = TRANSIT_CASE_STUDIES.find((c) => c.id === "sgp_erp_coe")!;
const lonCharge = TRANSIT_CASE_STUDIES.find(
  (c) => c.id === "lon_congestion_charge"
)!;
const stoTrial = TRANSIT_CASE_STUDIES.find(
  (c) => c.id === "sto_stockholm_trial"
)!;
const bogBrt = TRANSIT_CASE_STUDIES.find(
  (c) => c.id === "bog_transmilenio_brt"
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

describe("Public Transit, Congestion & Road Pricing (ERP) Engine", () => {
  beforeEach(() => {
    const mockStorage = createMemoryStorage();
    Object.defineProperty(globalThis, "window", {
      value: { localStorage: mockStorage },
      configurable: true,
      writable: true,
    });
  });

  it("generates a 10-year timeline and 4 commuter modes summing to 100% with finite metrics", () => {
    const res = runTransitCongestionSimulation(DEFAULT_TRANSIT_PARAMS);
    expect(res.timeline.length).toBe(10);
    expect(res.modes.length).toBe(4);

    const shareSum = res.modes.reduce((acc, m) => acc + m.modeSharePct, 0);
    expect(shareSum).toBeCloseTo(100, 1);

    const lastYr = res.timeline[res.timeline.length - 1];
    expect(lastYr.transitModeSharePct).toBeGreaterThan(
      lastYr.noErpTransitSharePct
    );
    expect(lastYr.avgCommuteMinutes).toBeLessThan(lastYr.noErpCommuteMinutes);
    expect(lastYr.urbanEmissionIdx).toBeLessThan(lastYr.noErpEmissionIdx);

    for (const pt of res.timeline) {
      expect(Number.isFinite(pt.transitModeSharePct)).toBe(true);
      expect(Number.isFinite(pt.avgCommuteMinutes)).toBe(true);
      expect(Number.isFinite(pt.urbanEmissionIdx)).toBe(true);
      expect(Number.isFinite(pt.roadVcRatio)).toBe(true);
    }
  });

  it("lowers road V/C, commute time, and congestion loss as Pigouvian ERP fee rises", () => {
    const sweep = buildErpPricingSweep(DEFAULT_TRANSIT_PARAMS);
    expect(sweep.length).toBe(9);

    const noErp = sweep[0]; // 0 rb
    const maxErp = sweep[sweep.length - 1]; // 80 rb

    expect(maxErp.roadVcRatio).toBeLessThan(noErp.roadVcRatio);
    expect(maxErp.congestionLossPctGdp).toBeLessThan(
      noErp.congestionLossPctGdp
    );
    expect(maxErp.avgCommuteMinutes).toBeLessThan(noErp.avgCommuteMinutes);
    expect(maxErp.transitModeSharePct).toBeGreaterThan(
      noErp.transitModeSharePct
    );
  });

  it("shows the Mohring transit frequency boost is stronger when ERP road pricing is active", () => {
    const sweep = buildMohringFrequencySweep(DEFAULT_TRANSIT_PARAMS);
    expect(sweep.length).toBe(9);

    const lowFreq = sweep[0];
    const highFreq = sweep[sweep.length - 1];

    expect(highFreq.shareWithErpPct).toBeGreaterThan(lowFreq.shareWithErpPct);
    expect(highFreq.waitSavingWithErpMin).toBeGreaterThan(
      lowFreq.waitSavingWithErpMin
    );

    for (const pt of sweep) {
      expect(pt.shareWithErpPct).toBeGreaterThan(pt.shareNoErpPct);
      expect(pt.waitSavingWithErpMin).toBeGreaterThan(pt.waitSavingNoErpMin);
    }
  });

  it("demonstrates induced demand undermines road capacity expansion relative to low elasticity", () => {
    const trapBase = TRANSIT_PRESETS.find(
      (p) => p.id === "road_expansion_trap"
    )!.params;
    const sweep = buildInducedDemandSweep(trapBase);
    expect(sweep.length).toBe(6);

    const lowCap = sweep[0];
    const highCap = sweep[sweep.length - 1];

    expect(highCap.vcLowElasticity).toBeLessThan(lowCap.vcLowElasticity);
    expect(highCap.vcHighElasticity).toBeGreaterThan(highCap.vcLowElasticity);
    expect(highCap.commuteHighElasticityMin).toBeGreaterThan(
      highCap.commuteLowElasticityMin
    );
  });

  it("classifies the 4 mobility policy presets into their expected regime statuses", () => {
    const mohring = runTransitCongestionSimulation(
      TRANSIT_PRESETS.find((p) => p.id === "erp_mrt_mohring")!.params
    );
    const trap = runTransitCongestionSimulation(
      TRANSIT_PRESETS.find((p) => p.id === "road_expansion_trap")!.params
    );
    const subsidyOnly = runTransitCongestionSimulation(
      TRANSIT_PRESETS.find((p) => p.id === "subsidy_no_feeder")!.params
    );
    const gridlock = runTransitCongestionSimulation(
      TRANSIT_PRESETS.find((p) => p.id === "chronic_gridlock")!.params
    );

    expect(mohring.mobilityStatus).toBe(
      "Mobilitas Berkelanjutan & Efek Mohring"
    );
    expect(trap.mobilityStatus).toBe(
      "Jebakan Induced Demand (Ekspansi Jalan)"
    );
    expect(subsidyOnly.mobilityStatus).toBe(
      "Transisi Moderat & Integrasi Bertahap"
    );
    expect(gridlock.mobilityStatus).toBe("Kemacetan Kronis & Polusi Urban");
  });

  it("contrasts Jakarta & Bandung/Surabaya with Singapore, London, Stockholm, and Bogotá and verifies nav wiring", () => {
    expect(TRANSIT_CASE_STUDIES.length).toBe(6);

    const simJkt = runTransitCongestionSimulation(idJakarta.defaultParams);
    const simBdg = runTransitCongestionSimulation(idBandung.defaultParams);
    const simSg = runTransitCongestionSimulation(sgErp.defaultParams);
    const simLon = runTransitCongestionSimulation(lonCharge.defaultParams);
    const simSto = runTransitCongestionSimulation(stoTrial.defaultParams);
    const simBog = runTransitCongestionSimulation(bogBrt.defaultParams);

    expect(simSg.transitModeSharePct).toBeGreaterThan(
      simJkt.transitModeSharePct
    );
    expect(simLon.roadVcRatio).toBeLessThan(simJkt.roadVcRatio);
    expect(simSto.congestionLossPctGdp).toBeLessThan(
      simBdg.congestionLossPctGdp
    );
    expect(simBog.transitModeSharePct).toBeGreaterThan(
      simBdg.transitModeSharePct
    );

    const link = THEORY_HUB_MODULES.find((m) => m.id === "transit");
    expect(link).toBeDefined();
    expect(link?.category).toBe("markets");
    expect(link?.targetId).toBe("transit-congestion-simulator");
  });

  it("persists saved transit scenarios in localStorage up to a max of 6 entries", () => {
    clearTransitScenarios();
    const res = runTransitCongestionSimulation(DEFAULT_TRANSIT_PARAMS);

    for (let i = 1; i <= 8; i++) {
      saveTransitScenario(
        `ERP JKT ${i}`,
        idJakarta,
        DEFAULT_TRANSIT_PARAMS,
        res
      );
    }

    const loaded = loadSavedTransitScenarios();
    expect(loaded.length).toBe(6);
    expect(loaded[0].name).toBe("ERP JKT 8");

    const afterDelete = deleteTransitScenario(loaded[0].id);
    expect(afterDelete.length).toBe(5);
    expect(clearTransitScenarios().length).toBe(0);
  });
});
