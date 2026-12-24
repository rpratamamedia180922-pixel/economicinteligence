import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  DEFAULT_FISCAL_RULE_PARAMS,
  FISCAL_RULE_CASE_STUDIES,
  FISCAL_RULE_PRESETS,
  STATUTORY_DEBT_CEILING,
  STATUTORY_DEFICIT_LIMIT,
  buildNominalGrowthSweep,
  buildStructuralDeficitSweep,
  clearFiscalRuleScenarios,
  deleteFiscalRuleScenario,
  loadSavedFiscalRuleScenarios,
  runFiscalRuleSimulation,
  saveFiscalRuleScenario,
} from "../src/engines/fiscalRuleComplianceEngine";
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

describe("Fiscal Rule 3% Structural Deficit & 60% Debt Ceiling Engine", () => {
  beforeEach(() => {
    vi.stubGlobal("window", { localStorage: createMemoryStorage() });
  });
  it("computes structural + cyclical deficit decomposition and Domar steady-state debt accurately", () => {
    const res = runFiscalRuleSimulation(DEFAULT_FISCAL_RULE_PARAMS);

    expect(res.trajectory.length).toBe(DEFAULT_FISCAL_RULE_PARAMS.horizonYears);
    expect(res.year1HeadlineDeficitPct).toBeCloseTo(
      res.year1StructuralDeficitPct + res.year1CyclicalDeficitPct,
      2
    );

    // Maastricht exact check: 3.0% deficit with 5.2% nominal growth => 3.0 * 1.052 / 0.052 = 60.7%
    const maastricht = runFiscalRuleSimulation({
      ...DEFAULT_FISCAL_RULE_PARAMS,
      structuralDeficitPctGdp: 3.0,
      outputGapPct: 0.0,
      nominalGdpGrowthPct: 5.2,
      fiscalConsolidationStepPct: 0.0,
    });
    expect(maastricht.impliedSteadyStateDebtPct).toBeCloseTo(60.7, 1);
    expect(maastricht.requiredMaxDeficitFor60Pct).toBeCloseTo(2.97, 2);
  });

  it("distinguishes UU 17/2003 safe compliance, stagnation 3%/60% breach, and crisis escape clause", () => {
    const safeBaseline = runFiscalRuleSimulation(DEFAULT_FISCAL_RULE_PARAMS);
    expect(safeBaseline.complianceStatus).toBe(
      "Patuh UU (Zona Aman 3% & 60%)"
    );
    expect(safeBaseline.yearsBreaching3Pct).toBe(0);
    expect(safeBaseline.yearsBreaching60Pct).toBe(0);
    expect(safeBaseline.peakDebtPctGdp).toBeLessThan(STATUTORY_DEBT_CEILING);
    expect(safeBaseline.year1HeadlineDeficitPct).toBeLessThan(
      STATUTORY_DEFICIT_LIMIT
    );

    const breachPreset = FISCAL_RULE_PRESETS.find(
      (p) => p.id === "low_growth_debt_breach"
    )!;
    const breachRes = runFiscalRuleSimulation(breachPreset.params);
    expect(breachRes.complianceStatus).toBe(
      "Melanggar Aturan (Breach 3% / 60%)"
    );
    expect(breachRes.yearsBreaching3Pct).toBeGreaterThan(0);
    expect(breachRes.yearsBreaching60Pct).toBeGreaterThan(0);

    const escapePreset = FISCAL_RULE_PRESETS.find(
      (p) => p.id === "escape_clause_crisis_return"
    )!;
    const escapeRes = runFiscalRuleSimulation(escapePreset.params);
    expect(escapeRes.escapeClauseTriggeredYears).toBeGreaterThan(0);
    expect(escapeRes.trajectory[0].escapeClauseActive).toBe(true);
    expect(escapeRes.trajectory[0].headlineDeficitPct).toBeGreaterThan(
      STATUTORY_DEFICIT_LIMIT
    );
    expect(
      escapeRes.trajectory[escapeRes.trajectory.length - 1].headlineDeficitPct
    ).toBeLessThanOrEqual(STATUTORY_DEFICIT_LIMIT);
  });

  it("produces monotonic sensitivity sweeps across structural deficit and nominal growth", () => {
    const defSweep = buildStructuralDeficitSweep(DEFAULT_FISCAL_RULE_PARAMS);
    expect(defSweep.length).toBe(6);
    for (let i = 1; i < defSweep.length; i++) {
      expect(defSweep[i].year1HeadlineDeficitPct).toBeGreaterThan(
        defSweep[i - 1].year1HeadlineDeficitPct
      );
      expect(defSweep[i].terminalDebtPctGdp).toBeGreaterThan(
        defSweep[i - 1].terminalDebtPctGdp
      );
      expect(defSweep[i].impliedSteadyStateDebtPct).toBeGreaterThan(
        defSweep[i - 1].impliedSteadyStateDebtPct
      );
    }

    const growthSweep = buildNominalGrowthSweep(DEFAULT_FISCAL_RULE_PARAMS);
    expect(growthSweep.length).toBe(6);
    for (let i = 1; i < growthSweep.length; i++) {
      expect(growthSweep[i].terminalDebtPctGdp).toBeLessThan(
        growthSweep[i - 1].terminalDebtPctGdp
      );
      expect(growthSweep[i].impliedSteadyStateDebtPct).toBeLessThan(
        growthSweep[i - 1].impliedSteadyStateDebtPct
      );
    }
  });

  it("registers fiscal_rule_3_60 in Ekonomi Fiskal, provides presets/cases, and caps saved scenarios at 6", () => {
    expect(FISCAL_RULE_PRESETS.length).toBe(5);
    expect(FISCAL_RULE_CASE_STUDIES.length).toBe(4);
    expect(
      FISCAL_RULE_CASE_STUDIES.filter(
        (c) => c.categoryTag === "Indonesia (APBN)"
      ).length
    ).toBe(2);
    expect(
      FISCAL_RULE_CASE_STUDIES.filter(
        (c) => c.categoryTag === "Ilustrasi Teori Klasik"
      ).length
    ).toBe(2);

    const fiscalMods = getModulesForCategory("fiscal");
    expect(fiscalMods.some((m) => m.id === "fiscal_rule_3_60")).toBe(true);
    expect(
      THEORY_HUB_MODULES.some(
        (m) => m.targetId === "fiscal-rule-compliance-simulator"
      )
    ).toBe(true);

    clearFiscalRuleScenarios();
    const activeCase = FISCAL_RULE_CASE_STUDIES[0];
    const simResult = runFiscalRuleSimulation(activeCase.params);
    for (let i = 1; i <= 7; i++) {
      saveFiscalRuleScenario(`Skenario Rule ${i}`, activeCase, activeCase.params, simResult);
    }
    const saved = loadSavedFiscalRuleScenarios();
    expect(saved.length).toBe(6);
    expect(saved[0].name).toBe("Skenario Rule 7");

    const afterDelete = deleteFiscalRuleScenario(saved[0].id);
    expect(afterDelete.length).toBe(5);
    expect(clearFiscalRuleScenarios().length).toBe(0);
  });
});
