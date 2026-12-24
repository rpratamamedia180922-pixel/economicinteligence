import { describe, expect, it } from "vitest";
import {
  DEFAULT_REDISTRIBUTION_PARAMS,
  HISTORICAL_GINI_SERIES,
  INEQUALITY_PROFILES,
  buildLorenzCurve,
  buildSensitivitySweep,
  computeAtkinson,
  computeGini,
  computeMetricsSuite,
  computeRedistribution,
  computeTheil,
} from "../src/engines/inequalityLorenzEngine";
import {
  THEORY_HUB_MODULES,
  getModulesForCategory,
} from "../src/components/TheoryHubCategoryNav";

describe("Inequality, Lorenz Curve & Gini Engine", () => {
  it("computes exact Gini = 0 and Theil = 0 for perfect equality and stays bounded", () => {
    const equalDeciles = [10, 10, 10, 10, 10, 10, 10, 10, 10, 10];
    expect(computeGini(equalDeciles)).toBe(0);
    expect(computeTheil(equalDeciles)).toBe(0);
    expect(computeAtkinson(equalDeciles, 0.5)).toBe(0);
    expect(computeAtkinson(equalDeciles, 1.0)).toBe(0);
    expect(computeAtkinson(equalDeciles, 2.0)).toBe(0);

    const curve = buildLorenzCurve(equalDeciles);
    expect(curve.length).toBe(11);
    expect(curve[0]).toEqual([0, 0]);
    expect(curve[10]).toEqual([100, 100]);

    for (const profile of INEQUALITY_PROFILES) {
      const g = computeGini(profile.marketDeciles);
      expect(g).toBeGreaterThan(0.1);
      expect(g).toBeLessThan(0.95);
    }
  });

  it("satisfies Atkinson inequality aversion monotonicity A(2.0) >= A(1.0) >= A(0.5)", () => {
    for (const profile of INEQUALITY_PROFILES) {
      const a05 = computeAtkinson(profile.marketDeciles, 0.5);
      const a10 = computeAtkinson(profile.marketDeciles, 1.0);
      const a20 = computeAtkinson(profile.marketDeciles, 2.0);
      expect(a10).toBeGreaterThanOrEqual(a05);
      expect(a20).toBeGreaterThanOrEqual(a10);
    }
  });

  it("produces expected historical ordering across benchmark countries", () => {
    const swe = computeMetricsSuite(
      INEQUALITY_PROFILES.find((p) => p.id === "nordic_swe")!.marketDeciles,
      1.0
    );
    const idn24 = computeMetricsSuite(
      INEQUALITY_PROFILES.find((p) => p.id === "idn_2024")!.marketDeciles,
      1.0
    );
    const idn13 = computeMetricsSuite(
      INEQUALITY_PROFILES.find((p) => p.id === "idn_2013_peak")!.marketDeciles,
      1.0
    );
    const zaf = computeMetricsSuite(
      INEQUALITY_PROFILES.find((p) => p.id === "south_africa")!.marketDeciles,
      1.0
    );

    expect(swe.gini).toBeLessThan(idn24.gini);
    expect(idn24.gini).toBeLessThan(idn13.gini);
    expect(idn13.gini).toBeLessThan(zaf.gini);
    expect(swe.palma).toBeLessThan(idn24.palma);
    expect(zaf.palma).toBeGreaterThan(idn13.palma);
    expect(HISTORICAL_GINI_SERIES.length).toBeGreaterThanOrEqual(6);
  });

  it("yields positive Kakwani index for progressive tax and negative for regressive tax", () => {
    const idn = INEQUALITY_PROFILES.find((p) => p.id === "idn_2024")!;
    const progressive = computeRedistribution(idn, {
      ...DEFAULT_REDISTRIBUTION_PARAMS,
      progressivity: 0.14,
      transferBudgetPct: 0,
    });
    const flat = computeRedistribution(idn, {
      ...DEFAULT_REDISTRIBUTION_PARAMS,
      progressivity: 0,
      transferBudgetPct: 0,
    });
    const regressive = computeRedistribution(idn, {
      ...DEFAULT_REDISTRIBUTION_PARAMS,
      progressivity: -0.1,
      transferBudgetPct: 0,
    });

    expect(progressive.kakwani).toBeGreaterThan(0.05);
    expect(Math.abs(flat.kakwani)).toBeLessThan(0.001);
    expect(regressive.kakwani).toBeLessThan(-0.02);
    expect(progressive.reynoldsSmolensky).toBeGreaterThan(0);
    expect(regressive.reynoldsSmolensky).toBeLessThan(0);
  });

  it("shows targeted PKH/BLT reduces Gini & Palma far more than universal fuel subsidy at equal budget", () => {
    const idn = INEQUALITY_PROFILES.find((p) => p.id === "idn_2024")!;
    const targeted = computeRedistribution(idn, {
      ...DEFAULT_REDISTRIBUTION_PARAMS,
      programType: "targeted",
      transferBudgetPct: 6,
      targetingLeakage: 0.2,
    });
    const hybrid = computeRedistribution(idn, {
      ...DEFAULT_REDISTRIBUTION_PARAMS,
      programType: "hybrid",
      transferBudgetPct: 6,
      targetingLeakage: 0.2,
    });
    const universal = computeRedistribution(idn, {
      ...DEFAULT_REDISTRIBUTION_PARAMS,
      programType: "universal",
      transferBudgetPct: 6,
      targetingLeakage: 0.2,
    });

    expect(targeted.disposable.gini).toBeLessThan(hybrid.disposable.gini);
    expect(hybrid.disposable.gini).toBeLessThan(universal.disposable.gini);
    expect(targeted.disposable.palma).toBeLessThan(universal.disposable.palma);
    expect(targeted.proPoorEfficiencyPct).toBeCloseTo(80, 0);
    expect(targeted.proPoorEfficiencyPct).toBeGreaterThan(
      universal.proPoorEfficiencyPct
    );
  });

  it("decreases disposable Gini monotonically along targeted transfer sensitivity sweep", () => {
    const idn = INEQUALITY_PROFILES.find((p) => p.id === "idn_2024")!;
    const sweep = buildSensitivitySweep(idn, {
      ...DEFAULT_REDISTRIBUTION_PARAMS,
      programType: "targeted",
      targetingLeakage: 0.15,
    });

    expect(sweep.length).toBe(9);
    for (let i = 1; i < sweep.length; i++) {
      expect(sweep[i].giniDisposable).toBeLessThanOrEqual(
        sweep[i - 1].giniDisposable
      );
    }
  });

  it("registers the inequality module inside the 'growth' Theory Hub category", () => {
    const growthModules = getModulesForCategory("growth");
    const entry = growthModules.find((m) => m.id === "inequality");
    expect(entry).toBeDefined();
    expect(entry?.targetId).toBe("inequality-lorenz-simulator");
    expect(THEORY_HUB_MODULES.some((m) => m.id === "inequality")).toBe(true);
  });
});
