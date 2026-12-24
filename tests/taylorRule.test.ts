import { describe, expect, it } from "vitest";
import {
  DEFAULT_TAYLOR_PARAMS,
  TAYLOR_CASE_STUDIES,
  TAYLOR_PRESETS,
  roundToQuarterPct,
  runTaylorRuleSimulation,
} from "../src/engines/taylorRuleEngine";
import {
  THEORY_HUB_MODULES,
  getModulesForCategory,
} from "../src/components/TheoryHubCategoryNav";

describe("Taylor Rule BI-Rate Calculator Engine", () => {
  it("computes classic Taylor (1993), Taylor (1999), and additive decomposition accurately", () => {
    const res = runTaylorRuleSimulation({
      actualInflationPct: 4.0,
      targetInflationPct: 2.5,
      outputGapPct: 1.5,
      neutralRealRatePct: 2.0,
      currentBiRatePct: 5.75,
      inflationWeight: 0.5,
      outputWeight: 0.5,
      smoothingRho: 0.0,
      fxDepreciationPct: 0.0,
      fxWeight: 0.0,
    });

    // i = 2.0 + 4.0 + 0.5*(1.5) + 0.5*(1.5) = 7.50%
    expect(res.taylor1993RatePct).toBeCloseTo(7.5, 2);
    // Taylor 1999: phi_y = 1.0 -> 2.0 + 4.0 + 0.75 + 1.50 = 8.25%
    expect(res.taylor1999RatePct).toBeCloseTo(8.25, 2);
    expect(res.targetRatePct).toBeCloseTo(7.5, 2);
    expect(res.rdgRoundedRatePct).toBeCloseTo(7.5, 2);
    expect(res.rdgDecision).toBe("Naikkan BI-Rate");
    expect(res.rateGapVsCurrentBps).toBe(175);

    const componentSum = res.decomposition
      .filter((d) => d.kind !== "total")
      .reduce((acc, item) => acc + item.contributionPct, 0);
    expect(componentSum).toBeCloseTo(res.targetRatePct, 2);
  });

  it("applies inertial smoothing, rounds to 25 bps RDG steps, and detects cut/hold signals", () => {
    expect(roundToQuarterPct(5.63)).toBe(5.75);
    expect(roundToQuarterPct(5.62)).toBe(5.5);

    const cutSim = runTaylorRuleSimulation({
      ...DEFAULT_TAYLOR_PARAMS,
      actualInflationPct: 1.5,
      outputGapPct: -3.0,
      currentBiRatePct: 6.25,
      smoothingRho: 0.5,
      fxDepreciationPct: 0,
      fxWeight: 0,
    });
    expect(cutSim.smoothedRatePct).toBeGreaterThan(cutSim.targetRatePct);
    expect(cutSim.smoothedRatePct).toBeLessThan(6.25);
    expect(cutSim.rdgDecision).toBe("Pangkas BI-Rate");

    const holdSim = runTaylorRuleSimulation({
      ...DEFAULT_TAYLOR_PARAMS,
      actualInflationPct: 2.5,
      targetInflationPct: 2.5,
      outputGapPct: 0,
      neutralRealRatePct: 2.5,
      currentBiRatePct: 5.0,
      fxDepreciationPct: 0,
      fxWeight: 0,
    });
    expect(holdSim.rdgRoundedRatePct).toBe(5.0);
    expect(holdSim.rdgDecision).toBe("Pertahankan BI-Rate");
    expect(holdSim.rateGapVsCurrentBps).toBe(0);
  });

  it("enforces the Taylor Principle stability check and converges over 12 quarters when satisfied", () => {
    const stable = runTaylorRuleSimulation({
      ...DEFAULT_TAYLOR_PARAMS,
      actualInflationPct: 5.5,
      outputGapPct: 1.5,
      inflationWeight: 0.6,
    });
    expect(stable.satisfiesTaylorPrinciple).toBe(true);
    expect(stable.totalInflationSlope).toBeCloseTo(1.6, 2);

    const firstQuarter = stable.forwardPath[0];
    const lastQuarter = stable.forwardPath[stable.forwardPath.length - 1];
    expect(
      Math.abs(lastQuarter.inflationPct - stable.params.targetInflationPct)
    ).toBeLessThan(
      Math.abs(firstQuarter.inflationPct - stable.params.targetInflationPct)
    );

    const unstable = runTaylorRuleSimulation({
      ...DEFAULT_TAYLOR_PARAMS,
      inflationWeight: -0.2,
    });
    expect(unstable.satisfiesTaylorPrinciple).toBe(false);
    expect(unstable.totalInflationSlope).toBeLessThanOrEqual(1.0);
  });

  it("incorporates open-economy Rupiah depreciation, ZLB floor, and monotonic RDG matrix", () => {
    const withFx = runTaylorRuleSimulation({
      ...DEFAULT_TAYLOR_PARAMS,
      fxDepreciationPct: 8.0,
      fxWeight: 0.2,
    });
    const noFx = runTaylorRuleSimulation({
      ...DEFAULT_TAYLOR_PARAMS,
      fxDepreciationPct: 0,
      fxWeight: 0.2,
    });
    expect(withFx.fxContributionPct).toBeCloseTo(1.6, 2);
    expect(withFx.targetRatePct).toBeGreaterThan(noFx.targetRatePct);

    const zlb = runTaylorRuleSimulation({
      ...DEFAULT_TAYLOR_PARAMS,
      actualInflationPct: 0.0,
      outputGapPct: -6.0,
      neutralRealRatePct: 0.5,
      outputWeight: 1.0,
      fxDepreciationPct: -5.0,
      fxWeight: 0.2,
    });
    expect(zlb.isZeroLowerBound).toBe(true);
    expect(zlb.targetRatePct).toBe(0);

    // Decision matrix: higher inflation -> higher recommended rate across each row
    for (const row of withFx.decisionMatrix) {
      const first = row.ratesByInflation[0].recommendedRatePct;
      const last =
        row.ratesByInflation[row.ratesByInflation.length - 1].recommendedRatePct;
      expect(last).toBeGreaterThan(first);
    }
  });

  it("registers Kalkulator Aturan Taylor in Ekonomi Moneter with presets and case studies", () => {
    expect(TAYLOR_PRESETS.length).toBe(5);
    expect(TAYLOR_CASE_STUDIES.length).toBe(4);
    const monetaryMods = getModulesForCategory("monetary");
    expect(monetaryMods.some((m) => m.id === "taylor_rule")).toBe(true);
    expect(
      THEORY_HUB_MODULES.some((m) => m.targetId === "taylor-rule-simulator")
    ).toBe(true);
  });
});
