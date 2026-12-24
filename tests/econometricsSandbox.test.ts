import { describe, expect, it } from "vitest";
import {
  CONFOUNDER_CASES,
  DID_PRESETS,
  SIMPSON_PARADOX_SAMPLE,
  computeConfounderAnalysis,
  computeDidAnalysis,
  computeOlsRegression,
  generateOlsSample,
} from "../src/engines/econometricsSandboxEngine";

describe("Econometrics & Causality Sandbox Engine", () => {
  it("computes exact OLS slope, intercept, and R^2 = 1 for perfectly collinear points", () => {
    const pts = [
      { id: "1", x: 1, y: 5 },
      { id: "2", x: 2, y: 8 },
      { id: "3", x: 4, y: 14 },
      { id: "4", x: 6, y: 20 },
    ];
    const ols = computeOlsRegression(pts);
    expect(ols.slope).toBeCloseTo(3, 3);
    expect(ols.intercept).toBeCloseTo(2, 2);
    expect(ols.rSquared).toBeCloseTo(1, 3);
    expect(ols.sse).toBeCloseTo(0, 2);
  });

  it("shifts OLS slope downward sharply when a low-Y high-X leverage outlier is added", () => {
    const base = generateOlsSample(0.6);
    const baseOls = computeOlsRegression(base);
    const withOutlier = [...base, { id: "out", x: 9.5, y: 4, isOutlier: true }];
    const outOls = computeOlsRegression(withOutlier);
    expect(outOls.slope).toBeLessThan(baseOls.slope);
    expect(outOls.rSquared).toBeLessThan(baseOls.rSquared);
  });

  it("exhibits true Simpson's Paradox (positive pooled slope, negative slope in every subgroup)", () => {
    const pooled = computeOlsRegression(SIMPSON_PARADOX_SAMPLE);
    const grpA = computeOlsRegression(SIMPSON_PARADOX_SAMPLE.filter((p) => p.group === "A"));
    const grpB = computeOlsRegression(SIMPSON_PARADOX_SAMPLE.filter((p) => p.group === "B"));
    const grpC = computeOlsRegression(SIMPSON_PARADOX_SAMPLE.filter((p) => p.group === "C"));

    expect(pooled.slope).toBeGreaterThan(1.0);
    expect(grpA.slope).toBeLessThan(-1.0);
    expect(grpB.slope).toBeLessThan(-1.0);
    expect(grpC.slope).toBeLessThan(-1.0);
  });

  it("removes spurious positive correlation via Frisch-Waugh-Lovell residualization", () => {
    const elec = CONFOUNDER_CASES.find((c) => c.id === "electricity_grades")!;
    const analysis = computeConfounderAnalysis(elec);
    expect(Math.abs(analysis.controlledOls.slope)).toBeLessThan(
      Math.abs(analysis.rawOls.slope) * 0.5
    );
    expect(analysis.xZCorr).toBeGreaterThan(0.8);
    expect(analysis.yZCorr).toBeGreaterThan(0.8);
  });

  it("flips raw positive slope to negative partial effect for UMP vs employment once economy growth is controlled", () => {
    const ump = CONFOUNDER_CASES.find((c) => c.id === "ump_employment")!;
    const analysis = computeConfounderAnalysis(ump);
    expect(analysis.rawOls.slope).toBeGreaterThan(0);
    expect(analysis.controlledOls.slope).toBeLessThan(0);
  });

  it("computes unbiased DiD effect under parallel trends and detects exact trend bias when violated", () => {
    const preset = DID_PRESETS[0];
    const clean = computeDidAnalysis(preset, 14, 0);
    expect(clean.isParallelSatisfied).toBe(true);
    expect(clean.estimatedDid).toBeCloseTo(14, 1);
    expect(clean.trendBias).toBeCloseTo(0, 1);

    const biased = computeDidAnalysis(preset, 14, 3);
    expect(biased.isParallelSatisfied).toBe(false);
    expect(biased.estimatedDid).toBeCloseTo(biased.treatmentDiff - biased.controlDiff, 1);
    expect(Math.abs(biased.trendBias)).toBeGreaterThan(5);
  });
});
