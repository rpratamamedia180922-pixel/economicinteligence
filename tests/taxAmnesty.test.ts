import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  DEFAULT_TAX_AMNESTY_PARAMS,
  TAX_AMNESTY_CASE_STUDIES,
  TAX_AMNESTY_PRESETS,
  buildMoralHazardSweep,
  buildPenaltyRateSweep,
  clearTaxAmnestyScenarios,
  deleteTaxAmnestyScenario,
  loadSavedTaxAmnestyScenarios,
  runTaxAmnestySimulation,
  saveTaxAmnestyScenario,
} from "../src/engines/taxAmnestyEngine";
import {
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

describe("Tax Amnesty & Voluntary Compliance Elasticity Engine", () => {
  beforeEach(() => {
    vi.stubGlobal("window", { localStorage: createMemoryStorage() });
  });

  it("computes Year-1 ransom revenue spike, declared assets, and multi-year trajectory", () => {
    const base = runTaxAmnestySimulation(DEFAULT_TAX_AMNESTY_PARAMS);
    expect(base.declaredAssetTrillion).toBeGreaterThan(0);
    expect(base.year1RansomRevenueTrillion).toBeGreaterThan(0);
    expect(base.shortTermWindfallTrillion).toBeGreaterThan(0);
    expect(base.trajectory.length).toBe(DEFAULT_TAX_AMNESTY_PARAMS.horizonYears);
    expect(base.trajectory[0].ransomComponentTrillion).toBe(
      base.year1RansomRevenueTrillion
    );
    expect(base.trajectory[1].ransomComponentTrillion).toBe(0);
    expect(base.policyBenchmarks.length).toBe(4);
  });

  it("captures the trade-off where repeat amnesty moral hazard erodes long-term voluntary compliance", () => {
    const credibleOneShot = runTaxAmnestySimulation({
      ...DEFAULT_TAX_AMNESTY_PARAMS,
      expectedRepeatAmnestyProbPct: 5,
      postAmnestyAuditStrengthPct: 88,
      amnestyPenaltyRatePct: 5.5,
      horizonYears: 12,
    });
    const serialAmnesty = runTaxAmnestySimulation({
      ...DEFAULT_TAX_AMNESTY_PARAMS,
      expectedRepeatAmnestyProbPct: 80,
      postAmnestyAuditStrengthPct: 28,
      complianceElasticityToMoralHazard: 0.9,
      amnestyPenaltyRatePct: 2.0,
      horizonYears: 12,
    });

    expect(serialAmnesty.moralHazardDropPct).toBeGreaterThan(
      credibleOneShot.moralHazardDropPct
    );
    expect(serialAmnesty.terminalCompliancePct).toBeLessThan(
      credibleOneShot.terminalCompliancePct
    );
    expect(serialAmnesty.cumulativeNetFiscalTrillion).toBeLessThan(
      credibleOneShot.cumulativeNetFiscalTrillion
    );
    expect(serialAmnesty.cumulativeNetFiscalTrillion).toBeLessThan(0);
    expect(serialAmnesty.paybackBreachYear).not.toBeNull();
    expect(serialAmnesty.healthRating).toBe("Erosi Kepatuhan (Moral Hazard)");
    expect(credibleOneShot.healthRating).toBe("Net Positif (Basis Meluas)");
  });

  it("generates monotonic moral hazard sweep and Laffer-style penalty rate sweep", () => {
    const mhSweep = buildMoralHazardSweep(DEFAULT_TAX_AMNESTY_PARAMS);
    expect(mhSweep.length).toBe(6);
    for (let i = 1; i < mhSweep.length; i++) {
      expect(mhSweep[i].terminalCompliancePct).toBeLessThan(
        mhSweep[i - 1].terminalCompliancePct
      );
      expect(mhSweep[i].cumulativeNetFiscalTrillion).toBeLessThan(
        mhSweep[i - 1].cumulativeNetFiscalTrillion
      );
    }

    const penSweep = buildPenaltyRateSweep(DEFAULT_TAX_AMNESTY_PARAMS);
    expect(penSweep.length).toBe(6);
    const maxRansom = Math.max(...penSweep.map((p) => p.year1RansomTrillion));
    expect(maxRansom).toBeGreaterThan(penSweep[0].year1RansomTrillion);
    const lowPenalty = runTaxAmnestySimulation({
      ...DEFAULT_TAX_AMNESTY_PARAMS,
      amnestyPenaltyRatePct: 2,
    });
    const highPenalty = runTaxAmnestySimulation({
      ...DEFAULT_TAX_AMNESTY_PARAMS,
      amnestyPenaltyRatePct: 14,
    });
    expect(highPenalty.moralHazardDropPct).toBeLessThan(
      lowPenalty.moralHazardDropPct
    );
  });

  it("registers tax_amnesty in Ekonomi Fiskal with 5 presets, 4 case studies, and max 6 localStorage scenarios", () => {
    expect(TAX_AMNESTY_PRESETS.length).toBe(5);
    expect(TAX_AMNESTY_CASE_STUDIES.length).toBe(4);
    expect(
      TAX_AMNESTY_CASE_STUDIES.filter(
        (c) => c.categoryTag === "Indonesia (APBN)"
      ).length
    ).toBe(2);
    expect(
      TAX_AMNESTY_CASE_STUDIES.filter(
        (c) => c.categoryTag === "Ilustrasi Teori Klasik"
      ).length
    ).toBe(2);

    const fiscalMods = getModulesForCategory("fiscal");
    expect(fiscalMods.some((m) => m.id === "tax_amnesty")).toBe(true);
    expect(
      THEORY_HUB_MODULES.some((m) => m.targetId === "tax-amnesty-simulator")
    ).toBe(true);

    clearTaxAmnestyScenarios();
    const cs = TAX_AMNESTY_CASE_STUDIES[0];
    const sim = runTaxAmnestySimulation(cs.params);
    for (let i = 1; i <= 8; i++) {
      saveTaxAmnestyScenario(`Amnesty ${i}`, cs, cs.params, sim);
    }
    const saved = loadSavedTaxAmnestyScenarios();
    expect(saved.length).toBe(6);
    expect(saved[0].name).toBe("Amnesty 8");
    expect(deleteTaxAmnestyScenario(saved[0].id).length).toBe(5);
    expect(clearTaxAmnestyScenarios().length).toBe(0);
    expect(loadSavedTaxAmnestyScenarios().length).toBe(0);
  });
});
