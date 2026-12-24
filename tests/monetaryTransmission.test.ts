import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  DEFAULT_SUPPLY_SHOCK_PARAMS,
  DEFAULT_TRANSMISSION_PARAMS,
  SUPPLY_SHOCK_PRESETS,
  TRANSMISSION_CASE_STUDIES,
  TRANSMISSION_PRESETS,
  buildCommoditySurgeSweep,
  buildPassThroughSensitivity,
  buildStickinessSensitivity,
  clearTransmissionScenarios,
  deleteTransmissionScenario,
  loadSavedTransmissionScenarios,
  runMonetaryTransmissionSimulation,
  runSupplyShockSimulation,
  saveTransmissionScenario,
} from "../src/engines/monetaryTransmissionEngine";
import {
  THEORY_HUB_MODULES,
  getModulesForCategory,
} from "../src/components/TheoryHubCategoryNav";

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

describe("Monetary Transmission Mechanism & Policy Lag Engine", () => {
  beforeEach(() => {
    vi.stubGlobal("window", { localStorage: createMemoryStorage() });
  });
  it("computes correct directional signs for tightening (+100 bps), easing (-150 bps), and neutral (0 bps) over Q0..Q12", () => {
    const tight = runMonetaryTransmissionSimulation({
      ...DEFAULT_TRANSMISSION_PARAMS,
      policyShockBps: 100,
    });

    expect(tight.trajectory.length).toBe(13);
    expect(tight.directionLabel).toBe("Pengetatan");
    expect(tight.retailRateEndBps).toBeGreaterThan(0);
    expect(tight.peakCreditDeltaPct).toBeLessThan(0);
    expect(tight.peakFxDeltaPct).toBeGreaterThan(0);
    expect(tight.peakAssetDeltaPct).toBeLessThan(0);
    expect(tight.peakOutputDeltaPct).toBeLessThan(0);
    expect(tight.peakInflationDeltaPct).toBeLessThan(0);

    const ease = runMonetaryTransmissionSimulation({
      ...DEFAULT_TRANSMISSION_PARAMS,
      policyShockBps: -150,
    });

    expect(ease.directionLabel).toBe("Pelonggaran");
    expect(ease.retailRateEndBps).toBeLessThan(0);
    expect(ease.peakCreditDeltaPct).toBeGreaterThan(0);
    expect(ease.peakFxDeltaPct).toBeLessThan(0);
    expect(ease.peakAssetDeltaPct).toBeGreaterThan(0);
    expect(ease.peakOutputDeltaPct).toBeGreaterThan(0);
    expect(ease.peakInflationDeltaPct).toBeGreaterThan(0);

    const neutral = runMonetaryTransmissionSimulation({
      ...DEFAULT_TRANSMISSION_PARAMS,
      policyShockBps: 0,
    });
    expect(neutral.directionLabel).toBe("Netral");
    expect(neutral.peakOutputDeltaPct).toBe(0);
    expect(neutral.peakInflationDeltaPct).toBe(0);
  });

  it("enforces inside lag zero-response window and outside lag peak ordering across channels", () => {
    const simLag2 = runMonetaryTransmissionSimulation({
      ...DEFAULT_TRANSMISSION_PARAMS,
      policyShockBps: 150,
      insideLagQuarters: 2,
    });

    // Q0 and Q1 must remain completely inactive during a 2-quarter inside lag
    for (const q of [0, 1]) {
      const point = simLag2.trajectory[q];
      expect(point.policyRateDeltaBps).toBe(0);
      expect(point.retailRateDeltaBps).toBe(0);
      expect(point.creditGrowthDeltaPct).toBe(0);
      expect(point.fxAppreciationPct).toBe(0);
      expect(point.assetPriceDeltaPct).toBe(0);
      expect(point.outputGapDeltaPct).toBe(0);
      expect(point.inflationDeltaPct).toBe(0);
    }

    // Q2 activates transmission
    expect(simLag2.trajectory[2].policyRateDeltaBps).toBe(150);
    expect(simLag2.trajectory[2].fxAppreciationPct).toBeGreaterThan(0);

    // Outside lag ordering: inflation peaks at or after output, FX channel peaks earlier than credit channel
    expect(simLag2.peakInflationQuarter).toBeGreaterThanOrEqual(
      simLag2.peakOutputQuarter
    );

    const fxChannel = simLag2.channelContributions.find((c) => c.key === "fx");
    const creditChannel = simLag2.channelContributions.find(
      (c) => c.key === "credit"
    );
    expect(fxChannel).toBeDefined();
    expect(creditChannel).toBeDefined();
    expect(fxChannel!.peakQuarter).toBeLessThan(creditChannel!.peakQuarter);

    // Shorter inside lag brings peak quarters forward
    const simLag0 = runMonetaryTransmissionSimulation({
      ...DEFAULT_TRANSMISSION_PARAMS,
      policyShockBps: 150,
      insideLagQuarters: 0,
    });
    expect(simLag0.peakOutputQuarter).toBeLessThan(simLag2.peakOutputQuarter);
    expect(simLag0.peakInflationQuarter).toBeLessThanOrEqual(
      simLag2.peakInflationQuarter
    );
  });

  it("shows monotonic pass-through amplification and stickiness-induced inflation delay in sensitivity sweeps", () => {
    const ptSweep = buildPassThroughSensitivity(DEFAULT_TRANSMISSION_PARAMS);
    expect(ptSweep.length).toBe(6);
    for (let i = 1; i < ptSweep.length; i++) {
      expect(ptSweep[i].peakOutputAbsPct).toBeGreaterThan(
        ptSweep[i - 1].peakOutputAbsPct
      );
      expect(ptSweep[i].peakInflationAbsPct).toBeGreaterThan(
        ptSweep[i - 1].peakInflationAbsPct
      );
    }

    const stickySweep = buildStickinessSensitivity(DEFAULT_TRANSMISSION_PARAMS);
    expect(stickySweep.length).toBe(6);
    const lowSticky = stickySweep[0];
    const highSticky = stickySweep[stickySweep.length - 1];
    expect(highSticky.peakInflationQuarter).toBeGreaterThanOrEqual(
      lowSticky.peakInflationQuarter
    );
    expect(highSticky.peakInflationAbsPct).toBeLessThan(
      lowSticky.peakInflationAbsPct
    );
  });

  it("registers module in Ekonomi Moneter, provides 5 presets & 6 BI/classical cases, and persists max 6 scenarios", () => {
    expect(TRANSMISSION_PRESETS.length).toBe(5);
    expect(TRANSMISSION_CASE_STUDIES.length).toBe(6);

    const biCases = TRANSMISSION_CASE_STUDIES.filter(
      (c) => c.categoryTag === "Indonesia (BI)"
    );
    const classicalCases = TRANSMISSION_CASE_STUDIES.filter(
      (c) => c.categoryTag === "Ilustrasi Teori Klasik"
    );
    expect(biCases.length).toBe(3);
    expect(classicalCases.length).toBe(3);

    const monetaryMods = getModulesForCategory("monetary");
    expect(monetaryMods.some((m) => m.id === "monetary_transmission")).toBe(
      true
    );
    expect(
      THEORY_HUB_MODULES.some(
        (m) => m.targetId === "monetary-transmission-simulator"
      )
    ).toBe(true);

    clearTransmissionScenarios();
    const activeCase = TRANSMISSION_CASE_STUDIES[0];
    const baseResult = runMonetaryTransmissionSimulation(activeCase.params);
    for (let i = 1; i <= 8; i++) {
      saveTransmissionScenario(
        `Transmisi ${i}`,
        activeCase,
        activeCase.params,
        baseResult
      );
    }
    const saved = loadSavedTransmissionScenarios();
    expect(saved.length).toBe(6);
    expect(saved[0].name).toBe("Transmisi 8");
    expect(deleteTransmissionScenario(saved[0].id).length).toBe(5);
    expect(clearTransmissionScenarios().length).toBe(0);
    expect(loadSavedTransmissionScenarios().length).toBe(0);
  });

  it("models stagflationary global supply shock and proves pre-emptive BI response caps peak & second-round inflation", () => {
    const pre = runSupplyShockSimulation(
      { ...DEFAULT_SUPPLY_SHOCK_PARAMS, biResponseSpeed: "preemptive" },
      DEFAULT_TRANSMISSION_PARAMS
    );
    const norm = runSupplyShockSimulation(
      { ...DEFAULT_SUPPLY_SHOCK_PARAMS, biResponseSpeed: "normal" },
      DEFAULT_TRANSMISSION_PARAMS
    );
    const late = runSupplyShockSimulation(
      { ...DEFAULT_SUPPLY_SHOCK_PARAMS, biResponseSpeed: "behind_curve" },
      DEFAULT_TRANSMISSION_PARAMS
    );

    expect(pre.trajectory.length).toBe(13);
    expect(pre.speedComparison.length).toBe(3);

    // Stagflation wedge: inflation > 0 while output contracts < 0
    expect(norm.peakHeadlineInflationPct).toBeGreaterThan(0);
    expect(norm.troughOutputPct).toBeLessThan(0);
    expect(norm.inflationSavedByBiPct).toBeGreaterThan(0);

    // Speed ordering: pre-emptive (0Q) < normal (1Q) < behind_curve (3Q)
    expect(pre.reactionDelayQuarters).toBe(0);
    expect(norm.reactionDelayQuarters).toBe(1);
    expect(late.reactionDelayQuarters).toBe(3);

    expect(pre.peakHeadlineInflationPct).toBeLessThan(
      norm.peakHeadlineInflationPct
    );
    expect(norm.peakHeadlineInflationPct).toBeLessThan(
      late.peakHeadlineInflationPct
    );
    expect(pre.peakSecondRoundPct).toBeLessThan(late.peakSecondRoundPct);
  });

  it("quantifies fiscal subsidy dampening, Rupiah FX inflation shield, and commodity surge sweep", () => {
    const highSubsidy = runSupplyShockSimulation(
      { ...DEFAULT_SUPPLY_SHOCK_PARAMS, fiscalSubsidyBufferPct: 50 },
      DEFAULT_TRANSMISSION_PARAMS
    );
    const noSubsidy = runSupplyShockSimulation(
      { ...DEFAULT_SUPPLY_SHOCK_PARAMS, fiscalSubsidyBufferPct: 0 },
      DEFAULT_TRANSMISSION_PARAMS
    );
    expect(highSubsidy.peakHeadlineInflationPct).toBeLessThan(
      noSubsidy.peakHeadlineInflationPct
    );

    const openFx = runSupplyShockSimulation(DEFAULT_SUPPLY_SHOCK_PARAMS, {
      ...DEFAULT_TRANSMISSION_PARAMS,
      fxOpennessWeight: 1.4,
    });
    const closedFx = runSupplyShockSimulation(DEFAULT_SUPPLY_SHOCK_PARAMS, {
      ...DEFAULT_TRANSMISSION_PARAMS,
      fxOpennessWeight: 0.1,
    });
    expect(openFx.fxShieldCumulativePct).toBeGreaterThan(
      closedFx.fxShieldCumulativePct
    );
    expect(openFx.peakHeadlineInflationPct).toBeLessThan(
      closedFx.peakHeadlineInflationPct
    );

    expect(SUPPLY_SHOCK_PRESETS.length).toBe(4);
    const sweep = buildCommoditySurgeSweep(
      DEFAULT_SUPPLY_SHOCK_PARAMS,
      DEFAULT_TRANSMISSION_PARAMS
    );
    expect(sweep.length).toBe(6);
    for (let i = 0; i < sweep.length; i++) {
      expect(sweep[i].preemptivePeakInfPct).toBeLessThanOrEqual(
        sweep[i].behindCurvePeakInfPct
      );
      if (i > 0) {
        expect(sweep[i].normalPeakInfPct).toBeGreaterThan(
          sweep[i - 1].normalPeakInfPct
        );
      }
    }
  });
});
