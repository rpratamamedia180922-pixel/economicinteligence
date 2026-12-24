import { describe, expect, it } from "vitest";
import {
  buildLiveOligopolyMatrix,
  CLASSIC_NORMAL_FORM_GAMES,
  computeBestResponsePath,
  computeCartelStability,
  computeNFirmCournotSeries,
  OligopolyParams,
  solveAllRegimes,
  solveBertrand,
  solveCournot,
  solveNormalFormGame,
  solveStackelberg,
} from "../src/engines/oligopolyGameEngine";

const symmetricHomogeneous: OligopolyParams = {
  demandInterceptA: 100,
  demandSlopeB: 1,
  marginalCost1: 20,
  marginalCost2: 20,
  fixedCost1: 0,
  fixedCost2: 0,
  substitutability: 1,
  firmCountN: 2,
};

const differentiatedAsymmetric: OligopolyParams = {
  demandInterceptA: 120,
  demandSlopeB: 1,
  marginalCost1: 20,
  marginalCost2: 30,
  fixedCost1: 100,
  fixedCost2: 100,
  substitutability: 0.65,
  firmCountN: 2,
};

describe("Oligopoly & Game Theory Engine", () => {
  it("computes exact classic symmetric Cournot–Nash equilibrium", () => {
    const out = solveCournot(symmetricHomogeneous);
    // q* = (100 - 20) / 3 = 26.6667, P* = 100 - 53.3333 = 46.6667
    expect(out.q1).toBeCloseTo(80 / 3, 4);
    expect(out.q2).toBeCloseTo(80 / 3, 4);
    expect(out.avgPrice).toBeCloseTo(140 / 3, 4);
    expect(out.hhi).toBeCloseTo(5000, 1);
    expect(out.isCornerSolution).toBe(false);
  });

  it("handles Cournot corner solution when one firm has prohibitive cost", () => {
    const out = solveCournot({
      ...symmetricHomogeneous,
      marginalCost1: 10,
      marginalCost2: 80,
    });
    // a - 2*c2 + c1 = 100 - 160 + 10 = -50 <= 0 => Firm 2 exits
    expect(out.q2).toBe(0);
    expect(out.q1).toBeCloseTo((100 - 10) / 2, 4);
    expect(out.isCornerSolution).toBe(true);
    expect(out.hhi).toBeCloseTo(10000, 1);
  });

  it("demonstrates Stackelberg first-mover advantage over Cournot", () => {
    const cournot = solveCournot(symmetricHomogeneous);
    const stackelberg = solveStackelberg(symmetricHomogeneous);
    // Leader q1 = 40, Follower q2 = 20, Leader profit = 800 > Cournot profit ~711.1
    expect(stackelberg.q1).toBeCloseTo(40, 4);
    expect(stackelberg.q2).toBeCloseTo(20, 4);
    expect(stackelberg.profit1).toBeGreaterThan(cournot.profit1);
    expect(stackelberg.profit2).toBeLessThan(cournot.profit2);
    expect(stackelberg.totalQ).toBeGreaterThan(cournot.totalQ);
  });

  it("satisfies Bertrand Paradox for homogeneous goods and P_Bertrand < P_Cournot when differentiated", () => {
    const bHom = solveBertrand(symmetricHomogeneous);
    expect(bHom.avgPrice).toBeCloseTo(20, 4);
    expect(bHom.profit1).toBeCloseTo(0, 4);
    expect(bHom.profit2).toBeCloseTo(0, 4);

    const bDiff = solveBertrand(differentiatedAsymmetric);
    const cDiff = solveCournot(differentiatedAsymmetric);
    expect(bDiff.avgPrice).toBeLessThan(cDiff.avgPrice);
    expect(bDiff.totalQ).toBeGreaterThan(cDiff.totalQ);
    expect(bDiff.p1).toBeGreaterThan(differentiatedAsymmetric.marginalCost1);
  });

  it("preserves exact welfare identity CS + PS + DWL = TS_PC across all 5 market structures", () => {
    const all = solveAllRegimes(differentiatedAsymmetric);
    const maxWelfare = all.perfectCompetition.totalWelfare;
    expect(all.perfectCompetition.deadweightLoss).toBeCloseTo(0, 4);
    for (const r of all.list) {
      expect(r.consumerSurplus + r.producerSurplus + r.deadweightLoss).toBeCloseTo(
        maxWelfare,
        3
      );
    }
    // Welfare ordering: PC >= Bertrand > Cournot > Cartel
    expect(all.bertrand.totalWelfare).toBeGreaterThan(all.cournot.totalWelfare);
    expect(all.cournot.totalWelfare).toBeGreaterThan(all.cartel.totalWelfare);
  });

  it("converges iterated best-response cobweb path onto Cournot–Nash equilibrium", () => {
    const path = computeBestResponsePath("cournot", 5, 55, symmetricHomogeneous, 14);
    const last = path[path.length - 1];
    expect(path.length).toBeGreaterThan(2);
    expect(last.x).toBeCloseTo(80 / 3, 0);
    expect(last.y).toBeCloseTo(80 / 3, 0);
  });

  it("computes Folk Theorem Grim Trigger discount factor delta* accurately", () => {
    // Symmetric homogeneous Cournot: cartel = 800, defect = 900, punishment = 711.11
    // delta* = (900 - 800) / (900 - 711.1111) = 9/17 = 0.5294
    const stab = computeCartelStability("cournot", symmetricHomogeneous);
    expect(stab.bindingDiscountFactor).not.toBeNull();
    expect(stab.bindingDiscountFactor!).toBeCloseTo(9 / 17, 3);

    // Homogeneous Bertrand: punishment = 0, defect ~= 1600, cartel = 800 => delta* ~= 0.5
    const stabB = computeCartelStability("bertrand", symmetricHomogeneous);
    expect(stabB.bindingDiscountFactor).not.toBeNull();
    expect(stabB.bindingDiscountFactor!).toBeCloseTo(0.5, 1);
  });

  it("converges N-firm symmetric Cournot price toward marginal cost and HHI toward zero", () => {
    const series = computeNFirmCournotSeries(symmetricHomogeneous, 20);
    expect(series.length).toBe(20);
    expect(series[0].price).toBeCloseTo(60, 2); // Monopoly
    expect(series[0].hhi).toBe(10000);
    expect(series[19].price).toBeLessThan(series[1].price);
    expect(series[19].price).toBeGreaterThan(20);
    expect(series[19].hhi).toBe(500);
  });

  it("solves classic 2x2 normal-form games including mixed-strategy Nash Equilibrium", () => {
    // Prisoner's Dilemma
    const pdMatrix = buildLiveOligopolyMatrix("cournot", symmetricHomogeneous);
    const pd = solveNormalFormGame(pdMatrix);
    expect(pd.isPrisonersDilemma).toBe(true);
    expect(pd.pureNashEquilibria).toEqual([{ row: 1, col: 1 }]);
    expect(pd.p1Dominant?.index).toBe(1);
    expect(pd.p2Dominant?.index).toBe(1);

    // Chicken Game: 2 pure asymmetric NE + 1 mixed NE
    const chicken = solveNormalFormGame(CLASSIC_NORMAL_FORM_GAMES[1]);
    expect(chicken.pureNashEquilibria.length).toBe(2);
    expect(chicken.mixedNash.exists).toBe(true);

    // Matching Pennies / Cartel Audit: NO pure NE, unique interior mixed NE
    const audit = solveNormalFormGame(CLASSIC_NORMAL_FORM_GAMES[3]);
    expect(audit.pureNashEquilibria.length).toBe(0);
    expect(audit.mixedNash.exists).toBe(true);
    expect(audit.mixedNash.pRow0).toBeGreaterThan(0);
    expect(audit.mixedNash.pRow0).toBeLessThan(1);
    expect(audit.mixedNash.qCol0).toBeGreaterThan(0);
    expect(audit.mixedNash.qCol0).toBeLessThan(1);
  });
});
