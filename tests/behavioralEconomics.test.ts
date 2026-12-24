import { describe, expect, it } from "vitest";
import {
  analyzeTimeInconsistency,
  BIAS_EXPERIMENTS,
  buildProbabilityWeightSeries,
  buildProspectValueSeries,
  computeProfileSummary,
  DEFAULT_DISCOUNT_PARAMS,
  DEFAULT_PROSPECT_PARAMS,
  evaluateGamble,
  getBehavioralContextForTheory,
  prospectValue,
  prospectWeight,
} from "../src/engines/behavioralEconomicsEngine";
import { ALL_ECONOMIC_THEORIES } from "../src/lib/economicTheoriesCatalog";

describe("Behavioral Economics & Cognitive Bias Engine", () => {
  it("satisfies Prospect Theory concavity for gains, convexity for losses, and loss aversion multiplier", () => {
    const p = DEFAULT_PROSPECT_PARAMS;
    // Gain concavity: v(50) > 0.5 * v(100)
    expect(prospectValue(50, p)).toBeGreaterThan(0.5 * prospectValue(100, p));
    // Loss aversion: |v(-100)| / v(100) === lambda
    expect(Math.abs(prospectValue(-100, p)) / prospectValue(100, p)).toBeCloseTo(
      p.lambda,
      4
    );
    const series = buildProspectValueSeries(p);
    expect(series.xValues[0]).toBe(-100);
    expect(series.xValues[series.xValues.length - 1]).toBe(100);
    expect(series.lossAversionRatioAt100).toBeCloseTo(p.lambda, 2);
  });

  it("distorts probabilities correctly with exact endpoints w(0)=0 and w(1)=1", () => {
    expect(prospectWeight(0, 0.65)).toBe(0);
    expect(prospectWeight(1, 0.65)).toBe(1);
    // Overweights small probability (10%) and underweights high probability (90%)
    expect(prospectWeight(0.1, 0.65)).toBeGreaterThan(0.1);
    expect(prospectWeight(0.9, 0.65)).toBeLessThan(0.9);
    // Rational gamma=1 matches identity
    expect(prospectWeight(0.3, 1.0)).toBeCloseTo(0.3, 4);

    const wSeries = buildProbabilityWeightSeries(0.65);
    expect(wSeries.overweightAt10Pct).toBeGreaterThan(0);
    expect(wSeries.underweightAt90Pct).toBeLessThan(0);
  });

  it("rejects positive-EV 50/50 gamble under typical loss aversion", () => {
    const res = evaluateGamble(120, 100, 0.5, DEFAULT_PROSPECT_PARAMS);
    expect(res.expectedValue).toBe(10);
    expect(res.wouldAcceptRational).toBe(true);
    expect(res.wouldAcceptBehavioral).toBe(false);
    expect(res.subjectiveNet).toBeLessThan(0);
  });

  it("detects preference reversal when beta < 1 and stays consistent when beta = 1", () => {
    const hyperbolic = analyzeTimeInconsistency({
      ...DEFAULT_DISCOUNT_PARAMS,
      beta: 0.65,
      delta: 0.92,
      smallerSooner: 10,
      largerLater: 13,
    });
    expect(hyperbolic.hasPreferenceReversal).toBe(true);
    expect(hyperbolic.prefersSSToday).toBe(true);
    expect(hyperbolic.prefersLLInFuture).toBe(true);
    expect(hyperbolic.savingsProjection.length).toBe(10);
    expect(hyperbolic.savingsProjection[9].smartEscalation).toBeGreaterThan(
      hyperbolic.savingsProjection[9].optIn
    );

    const rational = analyzeTimeInconsistency({
      ...DEFAULT_DISCOUNT_PARAMS,
      beta: 1.0,
      delta: 0.92,
      smallerSooner: 10,
      largerLater: 13,
    });
    expect(rational.hasPreferenceReversal).toBe(false);
  });

  it("provides 6 Indonesian/global bias experiments and contextual theory mapping", () => {
    expect(BIAS_EXPERIMENTS.length).toBe(6);
    for (const exp of BIAS_EXPERIMENTS) {
      expect(exp.choices.length).toBe(2);
      expect(exp.indonesiaContext.length).toBeGreaterThan(20);
      expect(exp.globalBenchmark.length).toBeGreaterThan(20);
      expect(exp.nudgeRemedy.length).toBeGreaterThan(15);
    }

    const ctx = getBehavioralContextForTheory(ALL_ECONOMIC_THEORIES[0]);
    expect(ctx.headline.length).toBeGreaterThan(5);
    expect(ctx.critique.length).toBeGreaterThan(15);

    const summary = computeProfileSummary({
      loss_aversion_bbm: "gain_frame",
      present_bias_dplk: "later",
    });
    expect(summary.completedCount).toBe(2);
    expect(summary.biasedCount).toBe(1);
    expect(summary.rationalCount).toBe(1);
    expect(summary.biasRatePct).toBe(50);
  });
});
