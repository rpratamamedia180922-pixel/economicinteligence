import { describe, expect, it } from "vitest";
import {
  DEFAULT_MINSKY_PARAMS,
  MINSKY_HISTORICAL_CASES,
  MINSKY_PROFILES,
  buildFxSensitivitySweep,
  buildLtvSensitivitySweep,
  runMinskySimulation,
} from "../src/engines/minskyBubbleEngine";
import {
  THEORY_HUB_MODULES,
  getModulesForCategory,
} from "../src/components/TheoryHubCategoryNav";

describe("Asset Bubble & Minsky Moment Engine", () => {
  it("always keeps Hedge + Speculative + Ponzi composition summing to 100%", () => {
    const idn = MINSKY_PROFILES.find((p) => p.id === "idn_1998")!;
    const out = runMinskySimulation(idn, DEFAULT_MINSKY_PARAMS);
    expect(out.timeline.length).toBe(25);
    for (const pt of out.timeline) {
      const total = pt.hedgePct + pt.speculativePct + pt.ponziPct;
      expect(total).toBeCloseTo(100, 0);
      expect(pt.hedgePct).toBeGreaterThanOrEqual(0);
      expect(pt.speculativePct).toBeGreaterThanOrEqual(0);
      expect(pt.ponziPct).toBeGreaterThanOrEqual(0);
    }
  });

  it("shows stricter macroprudential LTV cap lowers peak bubble and peak NPL", () => {
    const usa = MINSKY_PROFILES.find((p) => p.id === "usa_2008")!;
    const loose = runMinskySimulation(usa, {
      ...DEFAULT_MINSKY_PARAMS,
      macroprudentialLtvCapPct: 95,
      fxDebtSharePct: 5,
    });
    const strict = runMinskySimulation(usa, {
      ...DEFAULT_MINSKY_PARAMS,
      macroprudentialLtvCapPct: 55,
      fxDebtSharePct: 5,
    });

    expect(strict.peakBubblePct).toBeLessThan(loose.peakBubblePct);
    expect(strict.peakNplPct).toBeLessThan(loose.peakNplPct);
  });

  it("shows unhedged FX debt amplifies drawdown and NPL sharply (Krismon 1998 mechanism)", () => {
    const idn = MINSKY_PROFILES.find((p) => p.id === "idn_1998")!;
    const hedged = runMinskySimulation(idn, {
      ...DEFAULT_MINSKY_PARAMS,
      fxDebtSharePct: 0,
    });
    const unhedged = runMinskySimulation(idn, {
      ...DEFAULT_MINSKY_PARAMS,
      fxDebtSharePct: 55,
    });

    expect(unhedged.maxDrawdownPct).toBeGreaterThan(hedged.maxDrawdownPct);
    expect(unhedged.peakNplPct).toBeGreaterThan(hedged.peakNplPct);
    expect(unhedged.equityLossPct).toBeGreaterThan(hedged.equityLossPct);
  });

  it("shows strong Lender of Last Resort intervention lowers peak NPL and equity loss", () => {
    const idn = MINSKY_PROFILES.find((p) => p.id === "idn_1998")!;
    const weakLlr = runMinskySimulation(idn, {
      ...DEFAULT_MINSKY_PARAMS,
      lenderOfLastResortPct: 10,
      fxDebtSharePct: 48,
    });
    const strongLlr = runMinskySimulation(idn, {
      ...DEFAULT_MINSKY_PARAMS,
      lenderOfLastResortPct: 90,
      fxDebtSharePct: 48,
    });

    expect(strongLlr.peakNplPct).toBeLessThan(weakLlr.peakNplPct);
    expect(strongLlr.equityLossPct).toBeLessThan(weakLlr.equityLossPct);
    expect(strongLlr.maxDrawdownPct).toBeLessThan(weakLlr.maxDrawdownPct);
  });

  it("contrasts Indonesia 1998 severity against US Dot-com equity-financed correction", () => {
    const findCase = (id: string) => MINSKY_HISTORICAL_CASES.find((c) => c.id === id)!;
    const findProfile = (id: string) => MINSKY_PROFILES.find((p) => p.id === id)!;

    const idn98 = findCase("mc_idn98");
    const dotcom = findCase("mc_usa00");
    const idnOut = runMinskySimulation(findProfile(idn98.profileId), idn98.suggestedParams);
    const dotOut = runMinskySimulation(findProfile(dotcom.profileId), dotcom.suggestedParams);

    expect(idnOut.peakNplPct).toBeGreaterThan(dotOut.peakNplPct);
    expect(idnOut.minskyQuarter).not.toBeNull();
  });

  it("produces monotonic LTV and FX sensitivity sweeps", () => {
    const idn = MINSKY_PROFILES.find((p) => p.id === "idn_1998")!;
    const ltvSweep = buildLtvSensitivitySweep(idn, DEFAULT_MINSKY_PARAMS);
    expect(ltvSweep.length).toBe(9);
    for (let i = 1; i < ltvSweep.length; i++) {
      expect(ltvSweep[i].peakBubblePct).toBeGreaterThanOrEqual(ltvSweep[i - 1].peakBubblePct);
    }

    const fxSweep = buildFxSensitivitySweep(idn, DEFAULT_MINSKY_PARAMS);
    expect(fxSweep.length).toBe(8);
    for (let i = 1; i < fxSweep.length; i++) {
      expect(fxSweep[i].peakNplPct).toBeGreaterThanOrEqual(fxSweep[i - 1].peakNplPct);
    }
  });

  it("registers Minsky Bubble simulator inside the 'dsge' Theory Hub category", () => {
    const dsgeModules = getModulesForCategory("dsge");
    const entry = dsgeModules.find((m) => m.id === "minsky");
    expect(entry).toBeDefined();
    expect(entry?.targetId).toBe("minsky-bubble-simulator");
    expect(THEORY_HUB_MODULES.some((m) => m.id === "minsky")).toBe(true);
  });
});
