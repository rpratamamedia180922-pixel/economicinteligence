import { describe, expect, it } from "vitest";
import {
  CARBON_COUNTRY_PROFILES,
  DEFAULT_CARBON_PARAMS,
  buildCarbonTaxSweep,
  buildSccSweep,
  runCarbonPolicySimulation,
} from "../src/engines/carbonPolicyEngine";
import {
  THEORY_HUB_MODULES,
  getModulesForCategory,
} from "../src/components/TheoryHubCategoryNav";

describe("Environmental Economics & Carbon Tax Engine", () => {
  it("maximizes social welfare precisely at the Pigouvian tax equal to SCC (100% coverage)", () => {
    const idn = CARBON_COUNTRY_PROFILES.find((p) => p.id === "idn_coal_nze")!;
    const scc = 80;
    const under = runCarbonPolicySimulation(idn, {
      ...DEFAULT_CARBON_PARAMS,
      instrument: "tax",
      socialCostUsdPerTon: scc,
      carbonPriceUsdPerTon: 40,
      coverageSharePct: 100,
    });
    const optimal = runCarbonPolicySimulation(idn, {
      ...DEFAULT_CARBON_PARAMS,
      instrument: "tax",
      socialCostUsdPerTon: scc,
      carbonPriceUsdPerTon: scc,
      coverageSharePct: 100,
    });
    const over = runCarbonPolicySimulation(idn, {
      ...DEFAULT_CARBON_PARAMS,
      instrument: "tax",
      socialCostUsdPerTon: scc,
      carbonPriceUsdPerTon: 130,
      coverageSharePct: 100,
    });

    expect(optimal.dwlResidualBillionUsd).toBeCloseTo(0, 2);
    expect(optimal.netWelfareGainBillionUsd).toBeGreaterThan(under.netWelfareGainBillionUsd);
    expect(optimal.netWelfareGainBillionUsd).toBeGreaterThan(over.netWelfareGainBillionUsd);
    expect(optimal.policyStatusLabel).toBe("Optimal");
    expect(under.policyStatusLabel).toBe("Kurang Ketat");
    expect(over.policyStatusLabel).toBe("Terlalu Tinggi");
  });

  it("reduces emissions and residual DWL under Cap-and-Trade compared to unregulated market", () => {
    const eu = CARBON_COUNTRY_PROFILES.find((p) => p.id === "eu_ets_cbam")!;
    const none = runCarbonPolicySimulation(eu, {
      ...DEFAULT_CARBON_PARAMS,
      instrument: "tax",
      carbonPriceUsdPerTon: 0,
      socialCostUsdPerTon: 95,
    });
    const cap = runCarbonPolicySimulation(eu, {
      ...DEFAULT_CARBON_PARAMS,
      instrument: "cap",
      capReductionPct: 45,
      coverageSharePct: 100,
      socialCostUsdPerTon: 95,
    });

    expect(cap.emissionReductionPct).toBeCloseTo(45, 0);
    expect(cap.dwlResidualBillionUsd).toBeLessThan(none.dwlResidualBillionUsd);
    expect(cap.revenueBillionUsd).toBeGreaterThan(0);
  });

  it("increases 2045 clean energy share faster with Green R&D recycling than general budget", () => {
    const idn = CARBON_COUNTRY_PROFILES.find((p) => p.id === "idn_coal_nze")!;
    const general = runCarbonPolicySimulation(idn, {
      ...DEFAULT_CARBON_PARAMS,
      instrument: "tax",
      carbonPriceUsdPerTon: 60,
      coverageSharePct: 90,
      recyclingMode: "general",
    });
    const greenRd = runCarbonPolicySimulation(idn, {
      ...DEFAULT_CARBON_PARAMS,
      instrument: "tax",
      carbonPriceUsdPerTon: 60,
      coverageSharePct: 90,
      recyclingMode: "green_rd",
    });

    expect(greenRd.cleanShare2045Pct).toBeGreaterThan(general.cleanShare2045Pct);
    expect(greenRd.timeline2045.length).toBe(21);
  });

  it("shows inverted-U welfare peak at SCC along carbon tax sensitivity sweep", () => {
    const idn = CARBON_COUNTRY_PROFILES.find((p) => p.id === "idn_coal_nze")!;
    const sweep = buildCarbonTaxSweep(idn, {
      ...DEFAULT_CARBON_PARAMS,
      socialCostUsdPerTon: 80,
    });
    expect(sweep.length).toBe(9);
    const peak = sweep.reduce((best, p) =>
      p.netWelfareGainBillionUsd > best.netWelfareGainBillionUsd ? p : best
    );
    expect(peak.taxUsd).toBe(80);
    for (let i = 1; i < sweep.length; i++) {
      expect(sweep[i].emissionReductionPct).toBeGreaterThanOrEqual(
        sweep[i - 1].emissionReductionPct
      );
    }

    const sccSweep = buildSccSweep(idn, DEFAULT_CARBON_PARAMS);
    expect(sccSweep.length).toBe(10);
    expect(sccSweep[sccSweep.length - 1].dwlMarketBillionUsd).toBeGreaterThan(
      sccSweep[0].dwlMarketBillionUsd
    );
  });

  it("registers carbon policy simulator inside the 'growth' Theory Hub category", () => {
    const growthModules = getModulesForCategory("growth");
    const entry = growthModules.find((m) => m.id === "carbon");
    expect(entry).toBeDefined();
    expect(entry?.targetId).toBe("carbon-policy-simulator");
    expect(THEORY_HUB_MODULES.some((m) => m.id === "carbon")).toBe(true);
  });
});
