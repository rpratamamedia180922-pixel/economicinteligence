import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  DEFAULT_LIQUIDITY_TRAP_PARAMS,
  DEFAULT_MONEY_PARAMS,
  DEFAULT_RATIONAL_PHILLIPS_PARAMS,
  LIQUIDITY_TRAP_PRESETS,
  MONETARY_CASE_STUDIES,
  MONETARY_PRESETS,
  RATIONAL_PHILLIPS_PRESETS,
  buildDrainSweep,
  buildOmoSweep,
  buildReserveSweep,
  clearMonetaryScenarios,
  deleteMonetaryScenario,
  loadSavedMonetaryScenarios,
  runLiquidityTrapSimulation,
  runMoneyMultiplierSimulation,
  runRationalPhillipsSimulation,
  saveMonetaryScenario,
} from "../src/engines/moneyMultiplierEngine";
import {
  THEORY_HUB_CATEGORIES,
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

describe("Money Creation, Multiplier & OMO Engine", () => {
  beforeEach(() => {
    vi.stubGlobal("window", { localStorage: createMemoryStorage() });
  });

  it("satisfies textbook M1/M2 multiplier formulas and balanced T-accounts", () => {
    const res = runMoneyMultiplierSimulation(DEFAULT_MONEY_PARAMS);
    const r = DEFAULT_MONEY_PARAMS.requiredReservePct / 100;
    const rT = DEFAULT_MONEY_PARAMS.timeDepositReservePct / 100;
    const c = DEFAULT_MONEY_PARAMS.currencyDrainPct / 100;
    const e = DEFAULT_MONEY_PARAMS.excessReservePct / 100;
    const t = DEFAULT_MONEY_PARAMS.timeDepositRatioPct / 100;

    expect(res.m1Multiplier).toBeCloseTo((1 + c) / (c + r + e), 2);
    expect(res.m2Multiplier).toBeCloseTo((1 + c + t) / (c + r + e + rT * t), 2);
    expect(res.m2TrilIdr).toBeCloseTo(res.m2Multiplier * res.effectiveM0TrilIdr, 0);

    // Central bank T-account balance
    const cbAssets = res.balanceSheet.centralBankAssets.reduce(
      (sum, ln) => sum + ln.amountTrilIdr,
      0
    );
    const cbLiab = res.balanceSheet.centralBankLiabilities.reduce(
      (sum, ln) => sum + ln.amountTrilIdr,
      0
    );
    expect(Math.abs(cbAssets - res.balanceSheet.centralBankTotalTrilIdr)).toBeLessThan(0.5);
    expect(Math.abs(cbLiab - res.balanceSheet.centralBankTotalTrilIdr)).toBeLessThan(0.5);

    // Commercial bank T-account balance
    const commAssets = res.balanceSheet.commercialAssets.reduce(
      (sum, ln) => sum + ln.amountTrilIdr,
      0
    );
    const commLiab = res.balanceSheet.commercialLiabilities.reduce(
      (sum, ln) => sum + ln.amountTrilIdr,
      0
    );
    expect(Math.abs(commAssets - res.balanceSheet.commercialTotalTrilIdr)).toBeLessThan(0.5);
    expect(Math.abs(commLiab - res.balanceSheet.commercialTotalTrilIdr)).toBeLessThan(0.5);
  });

  it("converges monotonically across 10 fractional-reserve credit creation rounds", () => {
    const res = runMoneyMultiplierSimulation({
      ...DEFAULT_MONEY_PARAMS,
      omoInjectionTrilIdr: 100,
    });
    expect(res.rounds.length).toBe(10);
    expect(res.rounds[0].newDepositTrilIdr).toBeGreaterThan(
      res.rounds[9].newDepositTrilIdr
    );
    const lastRound = res.rounds[9];
    expect(lastRound.cumulativeM1TrilIdr).toBeLessThanOrEqual(
      res.roundLimitM1TrilIdr + 0.5
    );
    expect(lastRound.cumulativeM1TrilIdr).toBeGreaterThan(
      res.roundLimitM1TrilIdr * 0.85
    );
  });

  it("moves M1, M2, and interbank rate accurately under expansionary vs contractionary OMO", () => {
    const expand = runMoneyMultiplierSimulation({
      ...DEFAULT_MONEY_PARAMS,
      omoInjectionTrilIdr: 250,
    });
    const tighten = runMoneyMultiplierSimulation({
      ...DEFAULT_MONEY_PARAMS,
      omoInjectionTrilIdr: -250,
    });

    expect(expand.effectiveM0TrilIdr).toBeGreaterThan(tighten.effectiveM0TrilIdr);
    expect(expand.m1TrilIdr).toBeGreaterThan(tighten.m1TrilIdr);
    expect(expand.m2TrilIdr).toBeGreaterThan(tighten.m2TrilIdr);
    expect(expand.interbankRatePct).toBeLessThanOrEqual(tighten.interbankRatePct);
    expect(expand.interbankRatePct).toBeGreaterThanOrEqual(expand.corridorFloorPct);
    expect(tighten.interbankRatePct).toBeLessThanOrEqual(tighten.corridorCeilingPct);
    expect(expand.policyStance).toBe("Ekspansif");
    expect(tighten.policyStance).toBe("Kontraktif");
  });

  it("flags liquidity trap when excess reserves spike near low policy rates", () => {
    const trap = runMoneyMultiplierSimulation({
      ...DEFAULT_MONEY_PARAMS,
      excessReservePct: 32,
      currencyDrainPct: 35,
      policyRatePct: 1.5,
      omoInjectionTrilIdr: 300,
    });
    const ideal = runMoneyMultiplierSimulation({
      ...DEFAULT_MONEY_PARAMS,
      excessReservePct: 1,
      currencyDrainPct: 8,
      requiredReservePct: 8,
    });

    expect(trap.isLiquidityTrap).toBe(true);
    expect(trap.m1Multiplier).toBeLessThan(ideal.m1Multiplier);
  });

  it("produces monotonic sensitivity sweeps for GWM, currency drain/excess reserves, and OMO", () => {
    const rSweep = buildReserveSweep(DEFAULT_MONEY_PARAMS);
    expect(rSweep.length).toBe(10);
    expect(rSweep[rSweep.length - 1].m1Multiplier).toBeLessThan(rSweep[0].m1Multiplier);
    expect(rSweep[rSweep.length - 1].m2TrilIdr).toBeLessThan(rSweep[0].m2TrilIdr);

    const dSweep = buildDrainSweep(DEFAULT_MONEY_PARAMS);
    expect(dSweep.length).toBe(9);
    expect(dSweep[dSweep.length - 1].m1ByCurrencyDrain).toBeLessThan(
      dSweep[0].m1ByCurrencyDrain
    );
    expect(dSweep[dSweep.length - 1].m1ByExcessReserve).toBeLessThan(
      dSweep[0].m1ByExcessReserve
    );

    const oSweep = buildOmoSweep(DEFAULT_MONEY_PARAMS);
    expect(oSweep.length).toBe(9);
    expect(oSweep[oSweep.length - 1].m2TrilIdr).toBeGreaterThan(oSweep[0].m2TrilIdr);
    expect(oSweep[oSweep.length - 1].interbankRatePct).toBeLessThanOrEqual(
      oSweep[0].interbankRatePct
    );
  });

  it("registers Ekonomi Moneter category with 3 cohesive modules, 4 presets, and 6 BI/classical cases", () => {
    expect(MONETARY_PRESETS.length).toBe(4);
    expect(MONETARY_CASE_STUDIES.length).toBe(6);

    const biCases = MONETARY_CASE_STUDIES.filter(
      (c) => c.categoryTag === "Indonesia (BI)"
    );
    const clsCases = MONETARY_CASE_STUDIES.filter(
      (c) => c.categoryTag === "Ilustrasi Teori Klasik"
    );
    expect(biCases.length).toBe(3);
    expect(clsCases.length).toBe(3);

    expect(THEORY_HUB_CATEGORIES.some((c) => c.id === "monetary")).toBe(true);
    const monetaryMods = getModulesForCategory("monetary");
    expect(monetaryMods.length).toBe(5);
    expect(monetaryMods.some((m) => m.id === "money_multiplier")).toBe(true);
    expect(monetaryMods.some((m) => m.id === "taylor_rule")).toBe(true);
    expect(monetaryMods.some((m) => m.id === "monetary_transmission")).toBe(true);
    expect(monetaryMods.some((m) => m.id === "bankrun")).toBe(true);
    expect(monetaryMods.some((m) => m.id === "mundell")).toBe(true);
    expect(
      THEORY_HUB_MODULES.some((m) => m.targetId === "money-multiplier-simulator")
    ).toBe(true);
  });

  it("persists max 6 monetary scenarios with delete and clear in localStorage", () => {
    const activeCase = MONETARY_CASE_STUDIES[0];
    const baseResult = runMoneyMultiplierSimulation(DEFAULT_MONEY_PARAMS);

    for (let i = 1; i <= 8; i++) {
      saveMonetaryScenario(`Moneter ${i}`, activeCase, DEFAULT_MONEY_PARAMS, baseResult);
    }
    const saved = loadSavedMonetaryScenarios();
    expect(saved.length).toBe(6);
    expect(saved[0].name).toBe("Moneter 8");

    expect(deleteMonetaryScenario(saved[0].id).length).toBe(5);
    expect(clearMonetaryScenarios().length).toBe(0);
    expect(loadSavedMonetaryScenarios().length).toBe(0);
  });

  it("enforces Lucas policy ineffectiveness for credible anticipated policy vs temporary SR trade-off on monetary surprise", () => {
    const anticipated = runRationalPhillipsSimulation(DEFAULT_MONEY_PARAMS, {
      ...DEFAULT_RATIONAL_PHILLIPS_PARAMS,
      expectationMode: "rational_anticipated",
      syncWithOmo: false,
      monetaryImpulsePct: 3.0,
      credibilityPct: 100,
    });

    const surprise = runRationalPhillipsSimulation(DEFAULT_MONEY_PARAMS, {
      ...DEFAULT_RATIONAL_PHILLIPS_PARAMS,
      expectationMode: "rational_surprise",
      syncWithOmo: false,
      monetaryImpulsePct: 3.0,
      credibilityPct: 100,
    });

    expect(anticipated.isPolicyIneffective).toBe(true);
    expect(Math.abs(anticipated.shortRunDeltaUnemploymentPct)).toBeLessThan(0.01);
    expect(anticipated.shortRunInflationPct).toBeCloseTo(6.0, 2);

    // Surprise temporarily lowers unemployment below u* in t=1, then reverts at t>=2
    expect(surprise.shortRunUnemploymentPct).toBeLessThan(surprise.nairuPct);
    expect(surprise.trajectory[2].unemploymentPct).toBeCloseTo(surprise.nairuPct, 2);
    expect(surprise.longRunUnemploymentPct).toBeCloseTo(surprise.nairuPct, 2);
    expect(surprise.longRunInflationPct).toBeCloseTo(6.0, 2);
  });

  it("derives monetary inflation impulse from OMO stance and converges all regimes to vertical LRPC", () => {
    const expandOmo = runRationalPhillipsSimulation(
      { ...DEFAULT_MONEY_PARAMS, omoInjectionTrilIdr: 320, policyRatePct: 4.5 },
      { ...DEFAULT_RATIONAL_PHILLIPS_PARAMS, syncWithOmo: true }
    );
    const tightenOmo = runRationalPhillipsSimulation(
      { ...DEFAULT_MONEY_PARAMS, omoInjectionTrilIdr: -320, policyRatePct: 7.5 },
      { ...DEFAULT_RATIONAL_PHILLIPS_PARAMS, syncWithOmo: true }
    );

    expect(expandOmo.effectiveImpulsePct).toBeGreaterThan(0);
    expect(tightenOmo.effectiveImpulsePct).toBeLessThan(0);
    expect(expandOmo.longRunInflationPct).toBeGreaterThan(
      tightenOmo.longRunInflationPct
    );

    for (const bench of expandOmo.regimeComparison) {
      if (bench.mode === "adaptive") {
        expect(
          Math.abs(bench.longRunUnemploymentPct - expandOmo.nairuPct)
        ).toBeLessThan(Math.abs(bench.shortRunDeltaUPct));
      } else {
        expect(bench.longRunUnemploymentPct).toBeCloseTo(expandOmo.nairuPct, 1);
      }
    }
  });

  it("yields lower disinflation unemployment cost under rational credible expectations than adaptive expectations", () => {
    const res = runRationalPhillipsSimulation(DEFAULT_MONEY_PARAMS, {
      ...DEFAULT_RATIONAL_PHILLIPS_PARAMS,
      expectationMode: "adaptive",
      syncWithOmo: false,
      initialInflationPct: 6.5,
      monetaryImpulsePct: -3.0,
      credibilityPct: 95,
      adaptiveSpeedPct: 40,
    });

    const rationalBench = res.regimeComparison.find(
      (b) => b.mode === "rational_anticipated"
    )!;
    const adaptiveBench = res.regimeComparison.find(
      (b) => b.mode === "adaptive"
    )!;

    expect(res.isDisinflation).toBe(true);
    expect(rationalBench.cumulativeUnemploymentGapAbsPct).toBeLessThan(
      adaptiveBench.cumulativeUnemploymentGapAbsPct
    );
    expect(rationalBench.sacrificeOrGainRatio).toBeLessThan(
      adaptiveBench.sacrificeOrGainRatio
    );
    expect(RATIONAL_PHILLIPS_PRESETS.length).toBe(4);
  });

  it("captures short-run stagflation under positive cost-push supply shock", () => {
    const stagflation = runRationalPhillipsSimulation(DEFAULT_MONEY_PARAMS, {
      ...DEFAULT_RATIONAL_PHILLIPS_PARAMS,
      expectationMode: "rational_anticipated",
      syncWithOmo: false,
      monetaryImpulsePct: 0,
      supplyShockPct: 2.5,
    });

    expect(stagflation.shortRunUnemploymentPct).toBeGreaterThan(
      stagflation.nairuPct
    );
    expect(stagflation.shortRunInflationPct).toBeGreaterThan(
      DEFAULT_RATIONAL_PHILLIPS_PARAMS.initialInflationPct
    );
  });

  it("flags severe liquidity trap near ZLB with high reserve hoarding and ZLB floor binding", () => {
    const severeTrap = runLiquidityTrapSimulation(DEFAULT_MONEY_PARAMS, {
      ...DEFAULT_LIQUIDITY_TRAP_PARAMS,
      nominalRatePct: 0.1,
      qeScaleTrilIdr: 700,
      longTermBondSharePct: 30,
      forwardGuidanceCredibilityPct: 20,
      initialExpectedInflationPct: -0.5,
      privateCreditAppetitePct: 20,
      fiscalCoordinationPct: 0,
    });

    expect(severeTrap.trapSeverity).toBe("Perangkap Likuiditas Parah");
    expect(severeTrap.hoardingRatePct).toBeGreaterThan(60);
    expect(severeTrap.idleReservesTrilIdr).toBeGreaterThan(
      severeTrap.activeCreditTrilIdr
    );
    expect(severeTrap.effectiveNominalRatePct).toBeGreaterThanOrEqual(
      severeTrap.zlbFloorPct
    );
    expect(severeTrap.effectiveQeMultiplier).toBeLessThan(
      severeTrap.normalTimesMultiplier
    );
  });

  it("shows long-term QE + forward guidance compresses term yields and lowers real rates compared to short-term OMO at ZLB", () => {
    const shortOmo = runLiquidityTrapSimulation(DEFAULT_MONEY_PARAMS, {
      ...DEFAULT_LIQUIDITY_TRAP_PARAMS,
      nominalRatePct: 0.2,
      qeScaleTrilIdr: 800,
      longTermBondSharePct: 0,
      forwardGuidanceCredibilityPct: 10,
      initialExpectedInflationPct: 0.1,
      privateCreditAppetitePct: 30,
      fiscalCoordinationPct: 0,
    });

    const longQeFg = runLiquidityTrapSimulation(DEFAULT_MONEY_PARAMS, {
      ...DEFAULT_LIQUIDITY_TRAP_PARAMS,
      nominalRatePct: 0.2,
      qeScaleTrilIdr: 800,
      longTermBondSharePct: 85,
      forwardGuidanceCredibilityPct: 90,
      initialExpectedInflationPct: 0.1,
      privateCreditAppetitePct: 30,
      fiscalCoordinationPct: 0,
    });

    expect(longQeFg.termPremiumCompressionBps).toBeGreaterThan(
      shortOmo.termPremiumCompressionBps
    );
    expect(longQeFg.longYieldAfterPct).toBeLessThan(shortOmo.longYieldAfterPct);
    expect(longQeFg.realRateAfterPct).toBeLessThan(0);
    expect(longQeFg.realGdpBoostPct).toBeGreaterThan(shortOmo.realGdpBoostPct);
  });

  it("ranks QE + fiscal coordination above pure short-term OMO inside liquidity trap and preserves non-ZLB transmission", () => {
    const zlbComparison = runLiquidityTrapSimulation(
      DEFAULT_MONEY_PARAMS,
      DEFAULT_LIQUIDITY_TRAP_PARAMS
    );
    const shortBench = zlbComparison.strategyComparison.find(
      (s) => s.id === "omo_short"
    )!;
    const fgBench = zlbComparison.strategyComparison.find(
      (s) => s.id === "qe_fg"
    )!;
    const fiscalBench = zlbComparison.strategyComparison.find(
      (s) => s.id === "qe_fiscal"
    )!;

    expect(fiscalBench.gdpBoostPct).toBeGreaterThan(fgBench.gdpBoostPct);
    expect(fgBench.gdpBoostPct).toBeGreaterThan(shortBench.gdpBoostPct);
    expect(LIQUIDITY_TRAP_PRESETS.length).toBe(4);

    const normalZone = runLiquidityTrapSimulation(DEFAULT_MONEY_PARAMS, {
      ...LIQUIDITY_TRAP_PRESETS[3].params,
    });
    expect(normalZone.trapSeverity).toBe("Normal (Transmisi Aktif)");
    expect(normalZone.hoardingRatePct).toBeLessThan(
      zlbComparison.hoardingRatePct
    );
    expect(normalZone.effectiveQeMultiplier).toBeGreaterThan(
      zlbComparison.effectiveQeMultiplier
    );
  });
});


