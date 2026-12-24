import { beforeEach, describe, expect, it } from "vitest";
import {
  DEFAULT_ENERGY_PARAMS,
  ENERGY_CASE_STUDIES,
  buildBltTargetingSweep,
  buildCleanReallocSweep,
  buildIcpCutSweep,
  clearEnergyScenarios,
  deleteEnergyScenario,
  loadSavedEnergyScenarios,
  runEnergySubsidySimulation,
  saveEnergyScenario,
} from "../src/engines/energySubsidyEngine";

const idBbmBlt = ENERGY_CASE_STUDIES.find((c) => c.id === "id_bbm_blt")!;
const idJetp = ENERGY_CASE_STUDIES.find((c) => c.id === "id_jetp_grid")!;
const egReform = ENERGY_CASE_STUDIES.find((c) => c.id === "eg_reform_2014")!;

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

describe("Energy Economics & Fuel Subsidy Reform Engine", () => {
  beforeEach(() => {
    const mockStorage = createMemoryStorage();
    Object.defineProperty(globalThis, "window", {
      value: { localStorage: mockStorage },
      configurable: true,
      writable: true,
    });
  });

  it("produces 5 household quintiles and a 16-year (2025-2040) transition timeline with finite values", () => {
    const res = runEnergySubsidySimulation(DEFAULT_ENERGY_PARAMS);
    expect(res.quintiles.length).toBe(5);
    expect(res.timeline.length).toBe(16);
    expect(res.timeline[0].year).toBe(2025);
    expect(res.timeline[res.timeline.length - 1].year).toBe(2040);

    for (const q of res.quintiles) {
      expect(Number.isFinite(q.statusQuoBenefitPctIncome)).toBe(true);
      expect(Number.isFinite(q.priceShockLossPctIncome)).toBe(true);
      expect(Number.isFinite(q.bltTransferGainPctIncome)).toBe(true);
      expect(Number.isFinite(q.netReformWelfarePctIncome)).toBe(true);
    }
    for (const pt of res.timeline) {
      expect(Number.isFinite(pt.subsidyBurdenPctGdp)).toBe(true);
      expect(Number.isFinite(pt.cleanGridSharePct)).toBe(true);
      expect(Number.isFinite(pt.carbonIntensityIdx)).toBe(true);
    }
  });

  it("shows regressive fuel subsidy capture and progressive BLT compensation for Q1-Q2", () => {
    const withBlt = runEnergySubsidySimulation({
      ...DEFAULT_ENERGY_PARAMS,
      subsidyCutPct: 75,
      bltRecyclingSharePct: 45,
      bltTargetingAccuracyPct: 88,
    });
    const withoutBlt = runEnergySubsidySimulation({
      ...DEFAULT_ENERGY_PARAMS,
      subsidyCutPct: 75,
      bltRecyclingSharePct: 0,
    });

    // Status-quo fuel subsidy capture as % income leans regressive (Q5 >= Q1) and BLT favors Q1 heavily
    expect(withBlt.quintiles[4].statusQuoBenefitPctIncome).toBeGreaterThan(
      withBlt.quintiles[0].statusQuoBenefitPctIncome
    );
    expect(withBlt.quintiles[0].bltTransferGainPctIncome).toBeGreaterThan(
      withBlt.quintiles[4].bltTransferGainPctIncome
    );
    expect(withBlt.bottom40NetWelfarePct).toBeGreaterThan(
      withoutBlt.bottom40NetWelfarePct
    );
    expect(withBlt.bottom40NetWelfarePct).toBeGreaterThan(0);
  });

  it("increases fiscal subsidy burden when ICP crude oil spikes under partial pass-through", () => {
    const lowIcp = runEnergySubsidySimulation({
      ...DEFAULT_ENERGY_PARAMS,
      icpOilPriceUsd: 60,
      subsidyCutPct: 30,
    });
    const highIcp = runEnergySubsidySimulation({
      ...DEFAULT_ENERGY_PARAMS,
      icpOilPriceUsd: 125,
      subsidyCutPct: 30,
    });

    expect(highIcp.baselineSubsidyPctGdp).toBeGreaterThan(lowIcp.baselineSubsidyPctGdp);
    expect(highIcp.reformedSubsidyPctGdp).toBeGreaterThan(lowIcp.reformedSubsidyPctGdp);
  });

  it("cuts APBN subsidy burden and raises near-term CPI shock as subsidy reduction increases", () => {
    const statusQuo = runEnergySubsidySimulation({
      ...DEFAULT_ENERGY_PARAMS,
      subsidyCutPct: 0,
    });
    const fullReform = runEnergySubsidySimulation({
      ...DEFAULT_ENERGY_PARAMS,
      subsidyCutPct: 90,
    });

    expect(fullReform.reformedSubsidyPctGdp).toBeLessThan(statusQuo.reformedSubsidyPctGdp);
    expect(fullReform.peakCpiInflationAddPct).toBeGreaterThan(
      statusQuo.peakCpiInflationAddPct
    );
    expect(fullReform.icpSensitivityPer10UsdPctGdp).toBeLessThan(
      statusQuo.icpSensitivityPer10UsdPctGdp
    );
  });

  it("accelerates 2040 clean grid share and cuts carbon intensity when clean reallocation rises", () => {
    const lowGreen = runEnergySubsidySimulation({
      ...idJetp.defaultParams,
      cleanGridReallocationPct: 5,
    });
    const highGreen = runEnergySubsidySimulation({
      ...idJetp.defaultParams,
      cleanGridReallocationPct: 55,
    });

    expect(highGreen.cleanGrid2040Pct).toBeGreaterThan(lowGreen.cleanGrid2040Pct);
    expect(highGreen.timeline[highGreen.timeline.length - 1].carbonIntensityIdx).toBeLessThan(
      lowGreen.timeline[lowGreen.timeline.length - 1].carbonIntensityIdx
    );
    expect(runEnergySubsidySimulation(egReform.defaultParams).peakCpiInflationAddPct).toBeGreaterThan(
      runEnergySubsidySimulation(idJetp.defaultParams).peakCpiInflationAddPct
    );
  });

  it("builds finite 2D ICP/cut and BLT/targeting sensitivity grids plus clean reallocation curve", () => {
    const icpSweep = buildIcpCutSweep(DEFAULT_ENERGY_PARAMS);
    const bltSweep = buildBltTargetingSweep(DEFAULT_ENERGY_PARAMS);
    const cleanSweep = buildCleanReallocSweep(DEFAULT_ENERGY_PARAMS);

    expect(icpSweep.length).toBe(36);
    expect(bltSweep.length).toBe(36);
    expect(cleanSweep.length).toBe(7);

    expect(icpSweep.every((c) => Number.isFinite(c.reformedSubsidyPctGdp))).toBe(true);
    expect(bltSweep.every((c) => Number.isFinite(c.bottom40NetWelfarePct))).toBe(true);
    expect(cleanSweep[cleanSweep.length - 1].cleanGrid2040Pct).toBeGreaterThan(
      cleanSweep[0].cleanGrid2040Pct
    );
  });

  it("persists saved energy scenarios in localStorage up to a max of 6 entries", () => {
    clearEnergyScenarios();
    const res = runEnergySubsidySimulation(DEFAULT_ENERGY_PARAMS);

    for (let i = 1; i <= 8; i++) {
      saveEnergyScenario(`Energi ${i}`, idBbmBlt, DEFAULT_ENERGY_PARAMS, res);
    }

    const loaded = loadSavedEnergyScenarios();
    expect(loaded.length).toBe(6);
    expect(loaded[0].name).toBe("Energi 8");

    const afterDelete = deleteEnergyScenario(loaded[0].id);
    expect(afterDelete.length).toBe(5);
    expect(clearEnergyScenarios().length).toBe(0);
  });
});
