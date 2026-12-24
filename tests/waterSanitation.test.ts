import { beforeEach, describe, expect, it } from "vitest";
import {
  DEFAULT_WATER_PARAMS,
  WATER_CASE_STUDIES,
  WATER_PRESETS,
  buildBlockTariffSweep,
  buildGroundwaterRegulationSweep,
  buildNrwCostRecoverySweep,
  clearWaterScenarios,
  deleteWaterScenario,
  loadSavedWaterScenarios,
  runWaterSanitationSimulation,
  saveWaterScenario,
} from "../src/engines/waterSanitationEngine";
import { THEORY_HUB_MODULES } from "../src/components/TheoryHubCategoryNav";

const idJakarta = WATER_CASE_STUDIES.find(
  (c) => c.id === "idn_jkt_groundwater"
)!;
const idSurabaya = WATER_CASE_STUDIES.find(
  (c) => c.id === "idn_sby_pdam_reform"
)!;
const idSanitation = WATER_CASE_STUDIES.find(
  (c) => c.id === "idn_sanitation_gap"
)!;
const sgNewater = WATER_CASE_STUDIES.find(
  (c) => c.id === "sgp_newater_desal"
)!;
const zaCapeTown = WATER_CASE_STUDIES.find(
  (c) => c.id === "zaf_cape_town_dayzero"
)!;
const khPhnomPenh = WATER_CASE_STUDIES.find(
  (c) => c.id === "khm_phnom_penh_nrw"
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

describe("Water Economics, Sanitation & Scarce Resource Engine", () => {
  beforeEach(() => {
    const mockStorage = createMemoryStorage();
    Object.defineProperty(globalThis, "window", {
      value: { localStorage: mockStorage },
      configurable: true,
      writable: true,
    });
  });

  it("generates a 10-year trajectory and 4 user segments summing to 100% revenue share", () => {
    const res = runWaterSanitationSimulation(DEFAULT_WATER_PARAMS);
    expect(res.timeline.length).toBe(10);
    expect(res.segments.length).toBe(4);

    const revSum = res.segments.reduce((acc, s) => acc + s.revenueSharePct, 0);
    expect(revSum).toBeCloseTo(100, 0);

    const lastYr = res.timeline[res.timeline.length - 1];
    expect(lastYr.waterSecurityPct).toBeGreaterThan(
      lastYr.unreformedSecurityPct
    );
    expect(lastYr.safeWaterSanitationPct).toBeGreaterThan(
      lastYr.unreformedSanitationPct
    );

    const mbr = res.segments.find((s) => s.segmentId === "poor_mbr")!;
    const ind = res.segments.find((s) => s.segmentId === "heavy_industry")!;
    expect(ind.effectiveTariffKIdrM3).toBeGreaterThan(mbr.effectiveTariffKIdrM3);

    for (const pt of res.timeline) {
      expect(Number.isFinite(pt.waterSecurityPct)).toBe(true);
      expect(Number.isFinite(pt.safeWaterSanitationPct)).toBe(true);
      expect(Number.isFinite(pt.costRecoveryRatioPct)).toBe(true);
    }
  });

  it("improves PDAM cost recovery and water security when NRW pipeline leakage declines", () => {
    const sweep = buildNrwCostRecoverySweep(DEFAULT_WATER_PARAMS);
    expect(sweep.length).toBe(7);

    const lowNrw = sweep[0]; // 5%
    const highNrw = sweep[sweep.length - 1]; // 60%

    expect(lowNrw.costRecoveryRatioPct).toBeGreaterThan(
      highNrw.costRecoveryRatioPct
    );
    expect(lowNrw.waterSecurityPct).toBeGreaterThan(highNrw.waterSecurityPct);
    expect(lowNrw.effectiveNrwPct).toBeLessThan(highNrw.effectiveNrwPct);
  });

  it("reduces per-capita demand and enlarges cross-subsidy pool as upper-block tariff rises", () => {
    const sweep = buildBlockTariffSweep(DEFAULT_WATER_PARAMS);
    expect(sweep.length).toBe(7);

    const lowTariff = sweep[0]; // 4 rb
    const highTariff = sweep[sweep.length - 1]; // 30 rb

    expect(highTariff.avgConsumptionLitersPerCapita).toBeLessThan(
      lowTariff.avgConsumptionLitersPerCapita
    );
    expect(highTariff.crossSubsidyPoolTrillionIdr).toBeGreaterThan(
      lowTariff.crossSubsidyPoolTrillionIdr
    );
    expect(highTariff.costRecoveryRatioPct).toBeGreaterThan(
      lowTariff.costRecoveryRatioPct
    );
  });

  it("curbs tragedy-of-the-commons groundwater depletion under strict regulation even in high drought", () => {
    const sweep = buildGroundwaterRegulationSweep(DEFAULT_WATER_PARAMS);
    expect(sweep.length).toBe(7);

    const weakReg = sweep[0]; // 10 pt
    const strongReg = sweep[sweep.length - 1]; // 95 pt

    expect(strongReg.depletionHighDroughtIdx).toBeLessThan(
      weakReg.depletionHighDroughtIdx
    );
    expect(strongReg.securityHighDroughtPct).toBeGreaterThan(
      weakReg.securityHighDroughtPct
    );

    for (const pt of sweep) {
      expect(pt.depletionHighDroughtIdx).toBeGreaterThan(
        pt.depletionLowDroughtIdx
      );
    }
  });

  it("classifies the 4 water policy presets into their expected system statuses", () => {
    const newater = runWaterSanitationSimulation(
      WATER_PRESETS.find((p) => p.id === "newater_universal")!.params
    );
    const dayZero = runWaterSanitationSimulation(
      WATER_PRESETS.find((p) => p.id === "day_zero_groundwater_crisis")!.params
    );
    const deficit = runWaterSanitationSimulation(
      WATER_PRESETS.find((p) => p.id === "flat_cheap_tariff_deficit")!.params
    );
    const reform = runWaterSanitationSimulation(
      WATER_PRESETS.find((p) => p.id === "nrw_tariff_reform")!.params
    );

    expect(newater.waterSystemStatus).toBe(
      "Ketahanan Air Tinggi & Sanitasi Universal"
    );
    expect(dayZero.waterSystemStatus).toBe(
      "Krisis Air Tanah & Risiko Day Zero"
    );
    expect(deficit.waterSystemStatus).toBe(
      "Tarif Murah Merata & Defisit PDAM"
    );
    expect(reform.waterSystemStatus).toBe("Reformasi NRW & Transisi Tarif");
  });

  it("contrasts Jakarta, Surabaya & Indonesia sanitation with Singapore, Cape Town & Phnom Penh and verifies nav wiring", () => {
    expect(WATER_CASE_STUDIES.length).toBe(6);

    const simJkt = runWaterSanitationSimulation(idJakarta.defaultParams);
    const simSby = runWaterSanitationSimulation(idSurabaya.defaultParams);
    const simSan = runWaterSanitationSimulation(idSanitation.defaultParams);
    const simSg = runWaterSanitationSimulation(sgNewater.defaultParams);
    const simZa = runWaterSanitationSimulation(zaCapeTown.defaultParams);
    const simKh = runWaterSanitationSimulation(khPhnomPenh.defaultParams);

    expect(simSg.waterSecurityPct).toBeGreaterThan(simJkt.waterSecurityPct);
    expect(simSby.effectiveNrwPct).toBeLessThan(simJkt.effectiveNrwPct);
    expect(simKh.effectiveNrwPct).toBeLessThan(simSan.effectiveNrwPct);
    expect(simZa.avgConsumptionLitersPerCapita).toBeLessThan(
      simSan.avgConsumptionLitersPerCapita
    );

    const link = THEORY_HUB_MODULES.find((m) => m.id === "water");
    expect(link).toBeDefined();
    expect(link?.category).toBe("growth");
    expect(link?.targetId).toBe("water-sanitation-simulator");
  });

  it("persists saved water scenarios in localStorage up to a max of 6 entries", () => {
    clearWaterScenarios();
    const res = runWaterSanitationSimulation(DEFAULT_WATER_PARAMS);

    for (let i = 1; i <= 8; i++) {
      saveWaterScenario(`PDAM ${i}`, idJakarta, DEFAULT_WATER_PARAMS, res);
    }

    const loaded = loadSavedWaterScenarios();
    expect(loaded.length).toBe(6);
    expect(loaded[0].name).toBe("PDAM 8");

    const afterDelete = deleteWaterScenario(loaded[0].id);
    expect(afterDelete.length).toBe(5);
    expect(clearWaterScenarios().length).toBe(0);
  });
});
