import { describe, expect, it } from "vitest";
import {
  COUNTRY_COMMODITY_PROFILES,
  DEFAULT_COMMODITY_PARAMS,
  HISTORICAL_CASE_STUDIES,
  buildShockSensitivitySweep,
  buildSwfSensitivitySweep,
  computeShockSeries,
  runCommodityCycleSimulation,
} from "../src/engines/commodityCycleEngine";
import {
  THEORY_HUB_MODULES,
  getModulesForCategory,
} from "../src/components/TheoryHubCategoryNav";

describe("Commodity Cycle & Dutch Disease Engine", () => {
  it("generates bounded 21-point shock trajectories for all patterns", () => {
    const patterns = ["boom_bust", "super_cycle", "sustained_bust", "volatile"] as const;
    for (const pat of patterns) {
      const series = computeShockSeries(pat, 60);
      expect(series.length).toBe(21);
      expect(series[0]).toBe(100);
      for (const price of series) {
        expect(price).toBeGreaterThanOrEqual(35);
        expect(price).toBeLessThanOrEqual(250);
      }
    }
    const bust = computeShockSeries("sustained_bust", -35);
    expect(bust[20]).toBeLessThan(80);
  });

  it("shows higher SWF sterilization lowers peak RER appreciation and grows final SWF balance", () => {
    const idn = COUNTRY_COMMODITY_PROFILES.find((p) => p.id === "idn_nickel_coal")!;
    const noSwf = runCommodityCycleSimulation(idn, {
      ...DEFAULT_COMMODITY_PARAMS,
      shockPattern: "boom_bust",
      shockAmplitudePct: 80,
      swfSavingShare: 0,
      fiscalRuleStrictness: 0.2,
    });
    const norwaySwf = runCommodityCycleSimulation(idn, {
      ...DEFAULT_COMMODITY_PARAMS,
      shockPattern: "boom_bust",
      shockAmplitudePct: 80,
      swfSavingShare: 0.75,
      fiscalRuleStrictness: 0.85,
    });

    expect(norwaySwf.peakRerAppreciationPct).toBeLessThan(noSwf.peakRerAppreciationPct);
    expect(norwaySwf.finalSwfPctGdp).toBeGreaterThan(noSwf.finalSwfPctGdp);
    expect(norwaySwf.manufacturingEndIndex).toBeGreaterThan(noSwf.manufacturingEndIndex);
    expect(norwaySwf.dutchDiseaseScore).toBeLessThan(noSwf.dutchDiseaseScore);
  });

  it("shows downstreaming investment mitigates manufacturing contraction during a boom", () => {
    const idn = COUNTRY_COMMODITY_PROFILES.find((p) => p.id === "idn_nickel_coal")!;
    const rawExport = runCommodityCycleSimulation(idn, {
      ...DEFAULT_COMMODITY_PARAMS,
      shockPattern: "super_cycle",
      shockAmplitudePct: 70,
      swfSavingShare: 0.2,
      downstreamShare: 0,
    });
    const downstream = runCommodityCycleSimulation(idn, {
      ...DEFAULT_COMMODITY_PARAMS,
      shockPattern: "super_cycle",
      shockAmplitudePct: 70,
      swfSavingShare: 0.2,
      downstreamShare: 0.45,
    });

    expect(downstream.manufacturingEndIndex).toBeGreaterThan(rawExport.manufacturingEndIndex);
    expect(downstream.downstreamCumulativePct).toBeGreaterThan(rawExport.downstreamCumulativePct);
  });

  it("contrasts Norway/Chile resilience against Netherlands/Nigeria Dutch Disease outcomes", () => {
    const findCase = (id: string) => HISTORICAL_CASE_STUDIES.find((c) => c.id === id)!;
    const findProfile = (id: string) => COUNTRY_COMMODITY_PROFILES.find((p) => p.id === id)!;

    const nor = findCase("case_nor");
    const nga = findCase("case_nga");
    const norOut = runCommodityCycleSimulation(findProfile(nor.profileId), nor.suggestedParams);
    const ngaOut = runCommodityCycleSimulation(findProfile(nga.profileId), nga.suggestedParams);

    expect(norOut.dutchDiseaseScore).toBeLessThan(ngaOut.dutchDiseaseScore);
    expect(norOut.finalSwfPctGdp).toBeGreaterThan(ngaOut.finalSwfPctGdp);
    expect(norOut.peakRerAppreciationPct).toBeLessThan(ngaOut.peakRerAppreciationPct);
  });

  it("produces monotonic SWF sweep and valid shock amplitude sweep", () => {
    const idn = COUNTRY_COMMODITY_PROFILES.find((p) => p.id === "idn_nickel_coal")!;
    const swfSweep = buildSwfSensitivitySweep(idn, {
      ...DEFAULT_COMMODITY_PARAMS,
      shockPattern: "boom_bust",
      shockAmplitudePct: 75,
    });
    expect(swfSweep.length).toBe(9);
    for (let i = 1; i < swfSweep.length; i++) {
      expect(swfSweep[i].peakRerAppreciationPct).toBeLessThanOrEqual(
        swfSweep[i - 1].peakRerAppreciationPct
      );
      expect(swfSweep[i].finalSwfPctGdp).toBeGreaterThanOrEqual(swfSweep[i - 1].finalSwfPctGdp);
    }

    const shockSweep = buildShockSensitivitySweep(idn, DEFAULT_COMMODITY_PARAMS);
    expect(shockSweep.length).toBe(9);
    expect(shockSweep[shockSweep.length - 1].peakRerAppreciationPct).toBeGreaterThan(
      shockSweep[0].peakRerAppreciationPct
    );
  });

  it("registers commodity cycle simulator inside the 'markets' Theory Hub category", () => {
    const marketModules = getModulesForCategory("markets");
    const entry = marketModules.find((m) => m.id === "commodity");
    expect(entry).toBeDefined();
    expect(entry?.targetId).toBe("commodity-cycle-simulator");
    expect(THEORY_HUB_MODULES.some((m) => m.id === "commodity")).toBe(true);
  });
});
