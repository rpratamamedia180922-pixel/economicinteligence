import { describe, expect, it } from "vitest";
import {
  DEFAULT_PHILLIPS_PARAMS,
  LABOR_MARKET_PROFILES,
  PHILLIPS_HISTORICAL_CASES,
  buildAnchorSensitivitySweep,
  buildKappaSensitivitySweep,
  computeEffectiveNairu,
  runPhillipsSimulation,
} from "../src/engines/laborPhillipsEngine";
import {
  THEORY_HUB_MODULES,
  getModulesForCategory,
} from "../src/components/TheoryHubCategoryNav";

describe("Labor Market & Phillips Curve Engine", () => {
  it("computes bounded 21-quarter trajectories and phase curves", () => {
    const idn = LABOR_MARKET_PROFILES.find((p) => p.id === "idn_modern")!;
    const out = runPhillipsSimulation(idn, DEFAULT_PHILLIPS_PARAMS);
    expect(out.timeline.length).toBe(21);
    expect(out.timeline[0].quarter).toBe(0);
    expect(out.timeline[20].quarter).toBe(20);
    expect(out.shortRunCurveInitial.length).toBeGreaterThan(8);
    expect(out.shortRunCurveFinal.length).toBeGreaterThan(8);
  });

  it("shows stronger expectation anchoring lowers sacrifice ratio and peak unemployment", () => {
    const volcker = LABOR_MARKET_PROFILES.find((p) => p.id === "usa_volcker")!;
    const unanchored = runPhillipsSimulation(volcker, {
      ...DEFAULT_PHILLIPS_PARAMS,
      anchorWeight: 0.1,
      disinflationAggression: 0.85,
      supplyShockPct: 2.0,
    });
    const anchored = runPhillipsSimulation(volcker, {
      ...DEFAULT_PHILLIPS_PARAMS,
      anchorWeight: 0.9,
      disinflationAggression: 0.85,
      supplyShockPct: 2.0,
    });

    expect(anchored.sacrificeRatio).toBeLessThan(unanchored.sacrificeRatio);
    expect(anchored.peakUnemploymentPct).toBeLessThan(unanchored.peakUnemploymentPct);
    expect(anchored.cumulativeOutputLossPct).toBeLessThan(unanchored.cumulativeOutputLossPct);
  });

  it("models stagflation under large persistent positive supply shocks", () => {
    const idn = LABOR_MARKET_PROFILES.find((p) => p.id === "idn_modern")!;
    const calm = runPhillipsSimulation(idn, {
      ...DEFAULT_PHILLIPS_PARAMS,
      supplyShockPct: 0,
      anchorWeight: 0.35,
    });
    const shock = runPhillipsSimulation(idn, {
      ...DEFAULT_PHILLIPS_PARAMS,
      supplyShockPct: 5.5,
      shockPersistence: 0.82,
      anchorWeight: 0.35,
    });

    expect(shock.peakInflationPct).toBeGreaterThan(calm.peakInflationPct);
    expect(shock.peakUnemploymentPct).toBeGreaterThan(calm.peakUnemploymentPct);
  });

  it("raises effective NAIRU and informal share when minimum wage Kaitz ratio exceeds 0.50", () => {
    const idn = LABOR_MARKET_PROFILES.find((p) => p.id === "idn_modern")!;
    const nairuLow = computeEffectiveNairu(idn, 0.45, 0.6);
    const nairuHigh = computeEffectiveNairu(idn, 0.8, 0.6);
    expect(nairuHigh).toBeGreaterThan(nairuLow);

    const lowKaitz = runPhillipsSimulation(idn, {
      ...DEFAULT_PHILLIPS_PARAMS,
      minWageKaitzRatio: 0.45,
      informalShockAbsorption: 0.65,
    });
    const highKaitz = runPhillipsSimulation(idn, {
      ...DEFAULT_PHILLIPS_PARAMS,
      minWageKaitzRatio: 0.8,
      informalShockAbsorption: 0.65,
    });

    expect(highKaitz.finalInformalSharePct).toBeGreaterThan(lowKaitz.finalInformalSharePct);
    expect(highKaitz.effectiveNairuPct).toBeGreaterThan(lowKaitz.effectiveNairuPct);
  });

  it("contrasts US Volcker & Turkey disinflation costs against US modern soft landing", () => {
    const findCase = (id: string) => PHILLIPS_HISTORICAL_CASES.find((c) => c.id === id)!;
    const findProfile = (id: string) => LABOR_MARKET_PROFILES.find((p) => p.id === id)!;

    const usSoft = findCase("hc_us_soft");
    const volcker = findCase("hc_volcker");
    const softOut = runPhillipsSimulation(findProfile(usSoft.profileId), usSoft.suggestedParams);
    const volckerOut = runPhillipsSimulation(findProfile(volcker.profileId), volcker.suggestedParams);

    expect(softOut.peakUnemploymentPct).toBeLessThan(volckerOut.peakUnemploymentPct);
    expect(softOut.sacrificeRatio).toBeLessThan(volckerOut.sacrificeRatio);
  });

  it("produces monotonic anchor credibility sweep and valid kappa sweep", () => {
    const volcker = LABOR_MARKET_PROFILES.find((p) => p.id === "usa_volcker")!;
    const anchorSweep = buildAnchorSensitivitySweep(volcker, {
      ...DEFAULT_PHILLIPS_PARAMS,
      disinflationAggression: 0.8,
      supplyShockPct: 2.0,
    });
    expect(anchorSweep.length).toBe(9);
    for (let i = 1; i < anchorSweep.length; i++) {
      expect(anchorSweep[i].sacrificeRatio).toBeLessThanOrEqual(anchorSweep[i - 1].sacrificeRatio);
      expect(anchorSweep[i].peakUnemploymentPct).toBeLessThanOrEqual(
        anchorSweep[i - 1].peakUnemploymentPct
      );
    }

    const kappaSweep = buildKappaSensitivitySweep(volcker, DEFAULT_PHILLIPS_PARAMS);
    expect(kappaSweep.length).toBe(8);
  });

  it("registers the Phillips curve module inside the 'macro' Theory Hub category", () => {
    const macroModules = getModulesForCategory("macro");
    const entry = macroModules.find((m) => m.id === "phillips");
    expect(entry).toBeDefined();
    expect(entry?.targetId).toBe("labor-phillips-simulator");
    expect(THEORY_HUB_MODULES.some((m) => m.id === "phillips")).toBe(true);
  });
});
