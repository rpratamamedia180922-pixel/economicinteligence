import { describe, expect, it } from "vitest";
import {
  FISCAL_PRESETS,
  GLOBAL_DEBT_BENCHMARKS,
  computeDebtTrajectory,
  computeMultiplierOutcome,
} from "../src/engines/fiscalDebtEngine";

describe("Fiscal Policy, Public Debt & Keynesian Multiplier Engine", () => {
  it("satisfies closed-economy identities (kG = 1/(1-MPC), kBB = 1.0) when t=0, m=0, co=0", () => {
    const out = computeMultiplierOutcome({
      instrument: "berimbang",
      stimulusTrillion: 100,
      mpc: 0.75,
      taxRate: 0,
      importPropensity: 0,
      crowdingOutShare: 0,
    });
    expect(out.rawSpendingMultiplier).toBeCloseTo(4.0, 2);
    expect(out.rawTaxMultiplier).toBeCloseTo(3.0, 2);
    expect(out.rawBalancedMultiplier).toBeCloseTo(1.0, 2);
    expect(out.netMultiplier).toBeCloseTo(1.0, 2);
    expect(out.totalGdpImpact).toBeCloseTo(100, 1);
  });

  it("ensures spending multiplier exceeds tax-cut multiplier and crowding out dampens net impact", () => {
    const lowCo = computeMultiplierOutcome({
      instrument: "belanja",
      stimulusTrillion: 100,
      mpc: 0.72,
      taxRate: 0.12,
      importPropensity: 0.18,
      crowdingOutShare: 0.05,
    });
    const highCo = computeMultiplierOutcome({
      instrument: "belanja",
      stimulusTrillion: 100,
      mpc: 0.72,
      taxRate: 0.12,
      importPropensity: 0.18,
      crowdingOutShare: 0.4,
    });
    expect(lowCo.rawSpendingMultiplier).toBeGreaterThan(lowCo.rawTaxMultiplier);
    expect(highCo.netMultiplier).toBeLessThan(lowCo.netMultiplier);
    expect(highCo.totalGdpImpact).toBeLessThan(lowCo.totalGdpImpact);
    expect(lowCo.rounds.length).toBe(8);
  });

  it("keeps debt ratio strictly flat when primary balance equals stabilizing primary balance", () => {
    const initial = {
      initialDebtPct: 45,
      primaryBalancePct: 0,
      interestRatePct: 8.0,
      nominalGrowthPct: 5.0,
    };
    const probe = computeDebtTrajectory(initial, 2025, 2040);
    const stable = computeDebtTrajectory(
      { ...initial, primaryBalancePct: probe.stabilizingPrimaryBalancePct },
      2025,
      2040
    );
    expect(stable.isSnowball).toBe(true);
    expect(stable.debt2040Pct).toBeCloseTo(45, 0);
  });

  it("detects snowball effect and 60% statutory breach under high-rate shock preset", () => {
    const shock = FISCAL_PRESETS.find((p) => p.id === "global_rate_shock")!;
    const out = computeDebtTrajectory(shock.debtParams, 2025, 2040);
    expect(out.isSnowball).toBe(true);
    expect(out.rateGrowthGapPct).toBeGreaterThan(0);
    expect(out.debt2040Pct).toBeGreaterThan(60);
    expect(out.breach60Year).not.toBeNull();
  });

  it("reduces debt ratio under fiscal consolidation preset and contains Indonesia + global peers", () => {
    const cons = FISCAL_PRESETS.find((p) => p.id === "fiscal_consolidation")!;
    const out = computeDebtTrajectory(cons.debtParams, 2025, 2040);
    expect(out.isSnowball).toBe(false);
    expect(out.debt2040Pct).toBeLessThan(cons.debtParams.initialDebtPct);
    expect(out.breach60Year).toBeNull();

    const codes = GLOBAL_DEBT_BENCHMARKS.map((b) => b.code);
    expect(codes).toContain("IDN");
    expect(codes).toContain("VNM");
    expect(codes).toContain("USA");
    expect(codes).toContain("JPN");
  });
});
