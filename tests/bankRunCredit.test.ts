import { beforeEach, describe, expect, it } from "vitest";
import {
  BANK_RUN_CASE_STUDIES,
  DEFAULT_BANK_RUN_PARAMS,
  buildLcrUninsuredSweep,
  buildRateFireSaleSweep,
  buildSafetyNetSweep,
  clearBankRunScenarios,
  deleteBankRunScenario,
  loadSavedBankRunScenarios,
  runBankRunSimulation,
  saveBankRunScenario,
} from "../src/engines/bankRunCreditEngine";

const idModern = BANK_RUN_CASE_STUDIES.find((c) => c.id === "id_modern_kssk")!;
const id1998 = BANK_RUN_CASE_STUDIES.find((c) => c.id === "id_1998_blbi")!;
const svb2023 = BANK_RUN_CASE_STUDIES.find((c) => c.id === "us_svb_2023")!;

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

describe("Diamond-Dybvig Bank Run & Credit Transmission Engine", () => {
  beforeEach(() => {
    const mockStorage = createMemoryStorage();
    Object.defineProperty(globalThis, "window", {
      value: { localStorage: mockStorage },
      configurable: true,
      writable: true,
    });
  });

  it("produces valid Diamond-Dybvig payoff curves and 16-quarter credit dynamics", () => {
    const res = runBankRunSimulation(DEFAULT_BANK_RUN_PARAMS);
    expect(res.payoffCurve.length).toBe(19);
    expect(res.timeline.length).toBe(16);

    for (const pt of res.payoffCurve) {
      expect(Number.isFinite(pt.earlyPayoffC1)).toBe(true);
      expect(Number.isFinite(pt.patientPayoffC2)).toBe(true);
    }
    for (const q of res.timeline) {
      expect(Number.isFinite(q.creditGrowthPct)).toBe(true);
      expect(Number.isFinite(q.remainingDepositsIdx)).toBe(true);
    }
  });

  it("raises tipping threshold and reduces fragility when LCR and LPS deposit insurance increase", () => {
    const fragile = runBankRunSimulation({
      ...svb2023.defaultParams,
      liquidityRatioPct: 22,
      depositInsuranceCoveragePct: 15,
      lolrFacilityPct: 10,
    });
    const fortified = runBankRunSimulation({
      ...svb2023.defaultParams,
      liquidityRatioPct: 125,
      depositInsuranceCoveragePct: 90,
      lolrFacilityPct: 50,
    });

    expect(fortified.tippingThresholdPct).toBeGreaterThan(fragile.tippingThresholdPct);
    expect(fortified.fragilityScore).toBeLessThan(fragile.fragilityScore);
    expect(fortified.peakCreditContractionPct).toBeGreaterThan(
      fragile.peakCreditContractionPct
    );
  });

  it("erodes effective CAR under sharp policy rate hikes and deepens fire-sale losses", () => {
    const calmRates = runBankRunSimulation({
      ...DEFAULT_BANK_RUN_PARAMS,
      rateHikeShockBps: 25,
      fireSaleDiscountPct: 10,
    });
    const rateShock = runBankRunSimulation({
      ...DEFAULT_BANK_RUN_PARAMS,
      rateHikeShockBps: 475,
      fireSaleDiscountPct: 45,
    });

    expect(rateShock.effectiveCarPct).toBeLessThan(calmRates.effectiveCarPct);
    expect(rateShock.mtmLossPctAssets).toBeGreaterThan(calmRates.mtmLossPctAssets);
    expect(rateShock.fragilityScore).toBeGreaterThan(calmRates.fragilityScore);
  });

  it("contrasts modern Indonesia KSSK resilience against 1998 crisis & SVB 2023 digital run", () => {
    const simModern = runBankRunSimulation(idModern.defaultParams);
    const sim1998 = runBankRunSimulation(id1998.defaultParams);
    const simSvb = runBankRunSimulation(svb2023.defaultParams);

    expect(simModern.tippingThresholdPct).toBeGreaterThan(sim1998.tippingThresholdPct);
    expect(simModern.tippingThresholdPct).toBeGreaterThan(simSvb.tippingThresholdPct);
    expect(simModern.fragilityScore).toBeLessThan(sim1998.fragilityScore);
    expect(simModern.fragilityScore).toBeLessThan(simSvb.fragilityScore);
  });

  it("generates finite 2D sensitivity heatmaps and LPS/LoLR safety net sweep", () => {
    const lcrSweep = buildLcrUninsuredSweep(DEFAULT_BANK_RUN_PARAMS);
    const rateSweep = buildRateFireSaleSweep(DEFAULT_BANK_RUN_PARAMS);
    const safetySweep = buildSafetyNetSweep(svb2023.defaultParams);

    expect(lcrSweep.length).toBe(36);
    expect(rateSweep.length).toBe(36);
    expect(safetySweep.length).toBe(8);
    expect(lcrSweep.every((c) => Number.isFinite(c.tippingThresholdPct))).toBe(true);
    expect(rateSweep.every((c) => Number.isFinite(c.effectiveCarPct))).toBe(true);
    expect(safetySweep[safetySweep.length - 1].tippingThresholdPct).toBeGreaterThan(
      safetySweep[0].tippingThresholdPct
    );
  });

  it("persists saved scenarios in localStorage up to a max of 6 entries", () => {
    clearBankRunScenarios();
    const res = runBankRunSimulation(DEFAULT_BANK_RUN_PARAMS);

    for (let i = 1; i <= 8; i++) {
      saveBankRunScenario(`BankRun ${i}`, idModern, DEFAULT_BANK_RUN_PARAMS, res);
    }

    const loaded = loadSavedBankRunScenarios();
    expect(loaded.length).toBe(6);
    expect(loaded[0].name).toBe("BankRun 8");

    const afterDelete = deleteBankRunScenario(loaded[0].id);
    expect(afterDelete.length).toBe(5);
    expect(clearBankRunScenarios().length).toBe(0);
  });
});
