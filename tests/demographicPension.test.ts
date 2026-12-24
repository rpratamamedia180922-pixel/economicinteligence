import { beforeEach, describe, expect, it } from "vitest";
import {
  DEMOGRAPHIC_COUNTRY_PROFILES,
  DEFAULT_DEMOGRAPHIC_PARAMS,
  buildFormalityTfrSweep,
  buildRetirementContributionSweep,
  buildSamuelsonReturnSweep,
  clearDemographicScenarios,
  computeSamuelsonMetrics,
  deleteDemographicScenario,
  loadSavedDemographicScenarios,
  runDemographicPensionSimulation,
  saveDemographicScenario,
} from "../src/engines/demographicPensionEngine";

const idBase = DEMOGRAPHIC_COUNTRY_PROFILES.find((p) => p.id === "id_base")!;
const idReform = DEMOGRAPHIC_COUNTRY_PROFILES.find((p) => p.id === "id_reform")!;
const jp = DEMOGRAPHIC_COUNTRY_PROFILES.find((p) => p.id === "jp_superaged")!;
const kr = DEMOGRAPHIC_COUNTRY_PROFILES.find((p) => p.id === "kr_rapid")!;
const sg = DEMOGRAPHIC_COUNTRY_PROFILES.find((p) => p.id === "sg_cpf")!;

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

describe("Demographic Dividend & Pension Sustainability Engine", () => {
  beforeEach(() => {
    const mockStorage = createMemoryStorage();
    Object.defineProperty(globalThis, "window", {
      value: { localStorage: mockStorage },
      configurable: true,
      writable: true,
    });
  });

  it("produces a 51-year cohort timeline (2025–2075) with age shares summing ~100%", () => {
    const sim = runDemographicPensionSimulation(idBase, DEFAULT_DEMOGRAPHIC_PARAMS);
    expect(sim.timeline.length).toBe(51);
    expect(sim.timeline[0].year).toBe(2025);
    expect(sim.timeline[50].year).toBe(2075);

    for (const pt of sim.timeline) {
      const sum = pt.youthSharePct + pt.workingSharePct + pt.oldAgeSharePct;
      expect(sum).toBeGreaterThan(99.5);
      expect(sum).toBeLessThan(100.5);
      expect(Number.isFinite(pt.reservePctGdp)).toBe(true);
      expect(Number.isFinite(pt.fiscalBalancePctGdp)).toBe(true);
    }
  });

  it("improves support ratio and 2050 fiscal balance when raising retirement age from 58 to 65", () => {
    const r58 = runDemographicPensionSimulation(idBase, {
      ...DEFAULT_DEMOGRAPHIC_PARAMS,
      retirementAge: 58,
    });
    const r65 = runDemographicPensionSimulation(idBase, {
      ...DEFAULT_DEMOGRAPHIC_PARAMS,
      retirementAge: 65,
    });

    expect(r65.snapshot2050.supportRatio).toBeGreaterThan(r58.snapshot2050.supportRatio);
    expect(r65.snapshot2050.fiscalBalancePctGdp).toBeGreaterThan(
      r58.snapshot2050.fiscalBalancePctGdp
    );
    expect(r65.snapshot2075.reservePctGdp).toBeGreaterThan(r58.snapshot2075.reservePctGdp);
  });

  it("raises old-age dependency ratio by 2075 under lower fertility (TFR 0.9 vs 2.4)", () => {
    const lowTfr = runDemographicPensionSimulation(idBase, {
      ...DEFAULT_DEMOGRAPHIC_PARAMS,
      tfr: 0.9,
    });
    const highTfr = runDemographicPensionSimulation(idBase, {
      ...DEFAULT_DEMOGRAPHIC_PARAMS,
      tfr: 2.4,
    });

    expect(lowTfr.snapshot2075.oldAgeDependencyPct).toBeGreaterThan(
      highTfr.snapshot2075.oldAgeDependencyPct
    );
    expect(lowTfr.snapshot2075.oldAgeSharePct).toBeGreaterThan(
      highTfr.snapshot2075.oldAgeSharePct
    );
  });

  it("satisfies Samuelson–Aaron dominance between Fully-Funded and PAYG", () => {
    // High asset return (r > n+g): Fully-Funded dominates (lower required contribution)
    const highR = computeSamuelsonMetrics(
      { ...DEFAULT_DEMOGRAPHIC_PARAMS, realAssetReturnPct: 6.0, realWageGrowthPct: 2.0 },
      2.2,
      0.5
    );
    expect(highR.samuelsonRegime).toBe("Fully-Funded Unggul");
    expect(highR.requiredContributionFfPct).toBeLessThan(highR.requiredContributionPaygPct);
    expect(highR.sustainableReplacementFfPct).toBeGreaterThan(
      highR.sustainableReplacementPaygPct
    );

    // Low asset return (r < n+g): PAYG dominates
    const lowR = computeSamuelsonMetrics(
      { ...DEFAULT_DEMOGRAPHIC_PARAMS, realAssetReturnPct: 0.5, realWageGrowthPct: 3.5 },
      3.5,
      1.5
    );
    expect(lowR.samuelsonRegime).toBe("PAYG Unggul");
    expect(lowR.requiredContributionPaygPct).toBeLessThan(lowR.requiredContributionFfPct);
  });

  it("shows realistic Indonesia vs global benchmark trajectories", () => {
    const simId = runDemographicPensionSimulation(idBase, idBase.defaultParams);
    const simIdRef = runDemographicPensionSimulation(idReform, idReform.defaultParams);
    const simJp = runDemographicPensionSimulation(jp, jp.defaultParams);
    const simKr = runDemographicPensionSimulation(kr, kr.defaultParams);
    const simSg = runDemographicPensionSimulation(sg, sg.defaultParams);

    expect(simJp.snapshot2025.oldAgeSharePct).toBeGreaterThan(
      simId.snapshot2025.oldAgeSharePct
    );
    expect(simIdRef.snapshot2075.reservePctGdp).toBeGreaterThan(
      simId.snapshot2075.reservePctGdp
    );
    expect(simSg.snapshot2075.reservePctGdp).toBeGreaterThan(
      simKr.snapshot2075.reservePctGdp
    );
  });

  it("generates finite 2D sensitivity heatmaps and Samuelson return sweeps", () => {
    const rc = buildRetirementContributionSweep(idBase, DEFAULT_DEMOGRAPHIC_PARAMS);
    const ft = buildFormalityTfrSweep(idBase, DEFAULT_DEMOGRAPHIC_PARAMS);
    const sa = buildSamuelsonReturnSweep(idBase, DEFAULT_DEMOGRAPHIC_PARAMS);

    expect(rc.length).toBe(42);
    expect(ft.length).toBe(36);
    expect(sa.length).toBe(9);
    expect(rc.every((c) => Number.isFinite(c.fiscalBalance2050PctGdp))).toBe(true);
    expect(ft.every((c) => Number.isFinite(c.oldAgeDependency2075Pct))).toBe(true);
    expect(sa.every((p) => Number.isFinite(p.requiredFfPct))).toBe(true);
  });

  it("persists saved scenarios in localStorage and enforces the 6-item limit", () => {
    clearDemographicScenarios();
    const sim = runDemographicPensionSimulation(idBase, DEFAULT_DEMOGRAPHIC_PARAMS);

    for (let i = 1; i <= 8; i++) {
      saveDemographicScenario(`Skenario ${i}`, idBase, DEFAULT_DEMOGRAPHIC_PARAMS, sim);
    }

    const loaded = loadSavedDemographicScenarios();
    expect(loaded.length).toBe(6);
    expect(loaded[0].name).toBe("Skenario 8");

    const afterDelete = deleteDemographicScenario(loaded[0].id);
    expect(afterDelete.length).toBe(5);
    expect(clearDemographicScenarios().length).toBe(0);
  });
});
