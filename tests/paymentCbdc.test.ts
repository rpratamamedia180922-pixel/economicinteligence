import { beforeEach, describe, expect, it } from "vitest";
import {
  DEFAULT_PAYMENT_PARAMS,
  PAYMENT_CASE_STUDIES,
  PAYMENT_PRESETS,
  buildCapRecyclingSweep,
  buildInstantRailMdrSweep,
  buildRateSpreadSweep,
  clearPaymentScenarios,
  deletePaymentScenario,
  loadSavedPaymentScenarios,
  runPaymentCbdcSimulation,
  savePaymentScenario,
} from "../src/engines/paymentCbdcEngine";
import { THEORY_HUB_MODULES } from "../src/components/TheoryHubCategoryNav";

const idQris = PAYMENT_CASE_STUDIES.find((c) => c.id === "idn_qris_garuda")!;
const braPix = PAYMENT_CASE_STUDIES.find((c) => c.id === "bra_pix_drex")!;
const chnEcny = PAYMENT_CASE_STUDIES.find((c) => c.id === "chn_ecny_superapp")!;
const bhsSand = PAYMENT_CASE_STUDIES.find((c) => c.id === "bhs_sand_dollar")!;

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

describe("Payment Systems, CBDC & Digital Liquidity Engine", () => {
  beforeEach(() => {
    const mockStorage = createMemoryStorage();
    Object.defineProperty(globalThis, "window", {
      value: { localStorage: mockStorage },
      configurable: true,
      writable: true,
    });
  });

  it("generates a 12-quarter liquidity timeline and 4 payment channels summing to 100%", () => {
    const res = runPaymentCbdcSimulation(DEFAULT_PAYMENT_PARAMS);
    expect(res.timeline.length).toBe(12);
    expect(res.channels.length).toBe(4);

    const shareSum = res.channels.reduce((s, c) => s + c.sharePct, 0);
    expect(shareSum).toBeGreaterThan(99);
    expect(shareSum).toBeLessThanOrEqual(101);

    for (const q of res.timeline) {
      expect(Number.isFinite(q.creditCapacityIdx)).toBe(true);
      expect(Number.isFinite(q.depositShiftPct)).toBe(true);
      expect(Number.isFinite(q.digitalVelocityIdx)).toBe(true);
    }
  });

  it("demonstrates deposit disintermediation and credit tightening under uncapped remunerated CBDC without recycling", () => {
    const balanced = PAYMENT_PRESETS.find((p) => p.id === "garuda_tiered_cap")!;
    const uncapped = PAYMENT_PRESETS.find(
      (p) => p.id === "uncapped_remunerated_cbdc"
    )!;

    const simBalanced = runPaymentCbdcSimulation(balanced.params);
    const simUncapped = runPaymentCbdcSimulation(uncapped.params);

    expect(simUncapped.depositShiftToCbdcPct).toBeGreaterThan(
      simBalanced.depositShiftToCbdcPct
    );
    expect(simUncapped.bankFundingSpreadBps).toBeGreaterThan(
      simBalanced.bankFundingSpreadBps
    );
    expect(simUncapped.bankCreditCapacityIdx).toBeLessThan(
      simBalanced.bankCreditCapacityIdx
    );
    expect(simUncapped.liquidityStatus).toBe(
      "Disintermediasi & Pengetatan Kredit"
    );
  });

  it("preserves bank credit capacity via central-bank liquidity recycling across holding cap sweeps", () => {
    const sweep = buildCapRecyclingSweep(DEFAULT_PAYMENT_PARAMS);
    expect(sweep.length).toBe(8);

    const widest = sweep[sweep.length - 1];
    const tightest = sweep[0];

    expect(widest.depositShiftPct).toBeGreaterThan(tightest.depositShiftPct);
    expect(widest.creditHighRecycleIdx).toBeGreaterThan(
      widest.creditLowRecycleIdx
    );
    expect(tightest.creditLowRecycleIdx).toBeGreaterThan(
      widest.creditLowRecycleIdx
    );
  });

  it("widens bank funding spreads when tiered CBDC remuneration rises above CASA", () => {
    const sweep = buildRateSpreadSweep(DEFAULT_PAYMENT_PARAMS);
    expect(sweep.length).toBe(9);
    const zeroRate = sweep[0];
    const highRate = sweep[sweep.length - 1];

    expect(highRate.depositShiftPct).toBeGreaterThan(zeroRate.depositShiftPct);
    expect(highRate.bankFundingSpreadBps).toBeGreaterThan(
      zeroRate.bankFundingSpreadBps
    );
    expect(highRate.bankCreditCapacityIdx).toBeLessThan(
      zeroRate.bankCreditCapacityIdx
    );
  });

  it("boosts transaction cost savings and MSME formalization under instant rails and low MDR fees", () => {
    const sweep = buildInstantRailMdrSweep(DEFAULT_PAYMENT_PARAMS);
    expect(sweep.length).toBe(9);
    const lowAdopt = sweep[0];
    const highAdopt = sweep[sweep.length - 1];

    expect(highAdopt.savingsLowMdrPctGdp).toBeGreaterThan(
      lowAdopt.savingsLowMdrPctGdp
    );
    expect(highAdopt.msmeLowMdrPct).toBeGreaterThan(highAdopt.msmeHighMdrPct);
    expect(highAdopt.savingsLowMdrPctGdp).toBeGreaterThan(
      highAdopt.savingsHighMdrPctGdp
    );
  });

  it("contrasts Indonesia QRIS/Garuda against Brazil Pix, China e-CNY, and Bahamas Sand Dollar and registers nav link", () => {
    const simId = runPaymentCbdcSimulation(idQris.defaultParams);
    const simPix = runPaymentCbdcSimulation(braPix.defaultParams);
    const simEcny = runPaymentCbdcSimulation(chnEcny.defaultParams);
    const simBhs = runPaymentCbdcSimulation(bhsSand.defaultParams);

    expect(simPix.msmeFormalizationPct).toBeGreaterThan(
      simId.msmeFormalizationPct
    );
    expect(simEcny.bankCreditCapacityIdx).toBeGreaterThan(85);
    expect(simBhs.inclusionScore).toBeGreaterThan(55);

    const link = THEORY_HUB_MODULES.find((m) => m.id === "cbdc");
    expect(link).toBeDefined();
    expect(link?.category).toBe("macro");
    expect(link?.targetId).toBe("payment-cbdc-simulator");
  });

  it("persists saved payment scenarios in localStorage up to a max of 6 entries", () => {
    clearPaymentScenarios();
    const res = runPaymentCbdcSimulation(DEFAULT_PAYMENT_PARAMS);

    for (let i = 1; i <= 8; i++) {
      savePaymentScenario(
        `CBDC ${i}`,
        idQris,
        DEFAULT_PAYMENT_PARAMS,
        res
      );
    }

    const loaded = loadSavedPaymentScenarios();
    expect(loaded.length).toBe(6);
    expect(loaded[0].name).toBe("CBDC 8");

    const afterDelete = deletePaymentScenario(loaded[0].id);
    expect(afterDelete.length).toBe(5);
    expect(clearPaymentScenarios().length).toBe(0);
  });
});
