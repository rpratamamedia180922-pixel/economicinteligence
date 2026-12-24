import { describe, expect, it } from "vitest";
import {
  COUNTRY_INCOME_TRAJECTORIES,
  INCOME_THRESHOLDS_PPP,
  SOLOW_PRESETS,
  buildSolowCurves,
  computeSolowSteadyState,
  simulateSolowTransition,
} from "../src/engines/solowGrowthEngine";

describe("Solow-Swan Growth & Middle-Income Trap Engine", () => {
  const baseline = SOLOW_PRESETS[0].params;

  it("matches analytical steady-state formula k* = (s / (n+g+delta))^(1/(1-alpha))", () => {
    const ss = computeSolowSteadyState(baseline);
    const denom = baseline.laborGrowth + baseline.tfpGrowth + baseline.depreciation;
    const expectedK = Math.pow(baseline.savingsRate / denom, 1 / (1 - baseline.capitalShare));
    expect(ss.kStar).toBeCloseTo(expectedK, 1);
    expect(ss.yStar).toBeCloseTo(Math.pow(expectedK, baseline.capitalShare), 1);
    expect(ss.cStar).toBeCloseTo((1 - baseline.savingsRate) * ss.yStar, 1);
  });

  it("maximizes steady-state consumption at the Golden Rule (s = alpha)", () => {
    const golden = computeSolowSteadyState({ ...baseline, savingsRate: baseline.capitalShare });
    const lowSaving = computeSolowSteadyState({ ...baseline, savingsRate: 0.18 });
    const overSaving = computeSolowSteadyState({ ...baseline, savingsRate: 0.52 });

    expect(golden.isOverSaving).toBe(false);
    expect(golden.cStar).toBeCloseTo(golden.cGold, 2);
    expect(lowSaving.cStar).toBeLessThan(golden.cGold);
    expect(overSaving.cStar).toBeLessThan(golden.cGold);
    expect(overSaving.isOverSaving).toBe(true);
  });

  it("satisfies exact growth accounting decomposition identity (K + L + TFP = total)", () => {
    const ss = computeSolowSteadyState(baseline);
    const ga = ss.growthAccountingInitial;
    expect(ga.capitalContribPct + ga.laborContribPct + ga.tfpContribPct).toBeCloseTo(
      ga.totalGdpGrowthPct,
      1
    );
    expect(ga.perCapitaGrowthPct).toBeCloseTo(ga.totalGdpGrowthPct - baseline.laborGrowth * 100, 1);
  });

  it("exits middle-income trap before 2045 under high-TFP reform and produces longer curve arrays", () => {
    const reform = SOLOW_PRESETS.find((p) => p.id === "idn_emas_tfp")!.params;
    const aging = SOLOW_PRESETS.find((p) => p.id === "aging_demographic")!.params;

    const reformSim = simulateSolowTransition(reform, 2025, 2045);
    const agingSim = simulateSolowTransition(aging, 2025, 2045);

    const reform2045 = reformSim.series[reformSim.series.length - 1].gdpPerCapitaPpp;
    const aging2045 = agingSim.series[agingSim.series.length - 1].gdpPerCapitaPpp;

    expect(reformSim.series.length).toBe(21);
    expect(reform2045).toBeGreaterThan(aging2045);
    expect(reform2045).toBeGreaterThan(INCOME_THRESHOLDS_PPP.highIncome);
    expect(reformSim.exitYear).not.toBeNull();
    expect(agingSim.exitYear).toBeNull();
  });

  it("builds valid non-empty Solow diagram curves and Asian/global trajectories", () => {
    const curves = buildSolowCurves(baseline);
    expect(curves.outputCurve.length).toBeGreaterThan(20);
    expect(curves.investmentCurve.length).toBe(curves.outputCurve.length);
    expect(curves.depreciationCurve.length).toBe(curves.outputCurve.length);

    const codes = COUNTRY_INCOME_TRAJECTORIES.map((c) => c.code);
    expect(codes).toContain("kor");
    expect(codes).toContain("jpn");
    expect(codes).toContain("mys");
    expect(codes).toContain("tha");
    expect(codes).toContain("vnm");
    expect(codes).toContain("idn_hist");
  });
});
