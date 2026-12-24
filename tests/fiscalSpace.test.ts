import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  DEFAULT_FISCAL_SPACE_PARAMS,
  FISCAL_SPACE_CASE_STUDIES,
  FISCAL_SPACE_PRESETS,
  buildPrimaryBalanceSweep,
  buildYieldShockSweep,
  clearFiscalSpaceScenarios,
  deleteFiscalSpaceScenario,
  loadSavedFiscalSpaceScenarios,
  runFiscalSpaceSimulation,
  saveFiscalSpaceScenario,
} from "../src/engines/fiscalSpaceEngine";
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

describe("Debt-to-GDP & Fiscal Space Calculator Engine", () => {
  beforeEach(() => {
    vi.stubGlobal("window", { localStorage: createMemoryStorage() });
  });

  it("computes 7-year debt dynamics, overall balance identity, and -3% statutory deficit limit flag", () => {
    const base = runFiscalSpaceSimulation(DEFAULT_FISCAL_SPACE_PARAMS, 2025);
    expect(base.trajectory.length).toBe(8);
    expect(base.trajectory[0].year).toBe(2025);
    expect(base.trajectory[7].year).toBe(2032);
    expect(base.stressTerminalDebtPct).toBeGreaterThan(base.terminalDebtPct);

    for (const pt of base.trajectory) {
      expect(pt.overallBalancePct).toBeCloseTo(
        pt.primaryBalancePct - pt.interestPaymentPct,
        1
      );
      expect(pt.breachesDeficitLimit).toBe(pt.overallBalancePct < -3.0);
    }

    const expansive = runFiscalSpaceSimulation({
      ...DEFAULT_FISCAL_SPACE_PARAMS,
      primaryBalancePct: -2.2,
      effectiveYieldPct: 7.5,
    });
    expect(expansive.trajectory[0].breachesDeficitLimit).toBe(true);
    expect(expansive.deficitHeadroomVs3Pct).toBeLessThan(0);
    expect(expansive.terminalDebtPct).toBeGreaterThan(base.terminalDebtPct);
  });

  it("captures interest-to-revenue crowding-out, FX revaluation drift, and exact stabilizing primary balance", () => {
    const lowRev = runFiscalSpaceSimulation({
      ...DEFAULT_FISCAL_SPACE_PARAMS,
      stateRevenuePct: 11.0,
    });
    const highRev = runFiscalSpaceSimulation({
      ...DEFAULT_FISCAL_SPACE_PARAMS,
      stateRevenuePct: 16.0,
    });

    expect(lowRev.terminalInterestToRevenuePct).toBeGreaterThan(
      highRev.terminalInterestToRevenuePct
    );
    expect(highRev.terminalDiscretionarySpacePct).toBeGreaterThan(
      lowRev.terminalDiscretionarySpacePct
    );

    const fxShock = runFiscalSpaceSimulation({
      ...DEFAULT_FISCAL_SPACE_PARAMS,
      fxDebtSharePct: 40,
      fxDepreciationPct: 8.0,
    });
    const noFxShock = runFiscalSpaceSimulation({
      ...DEFAULT_FISCAL_SPACE_PARAMS,
      fxDebtSharePct: 40,
      fxDepreciationPct: 0.0,
    });
    expect(fxShock.terminalDebtPct).toBeGreaterThan(noFxShock.terminalDebtPct);

    // Substituting stabilizingPrimaryBalancePct stabilizes year-1 debt near initialDebtPct
    const base = runFiscalSpaceSimulation(DEFAULT_FISCAL_SPACE_PARAMS);
    const stabSim = runFiscalSpaceSimulation({
      ...DEFAULT_FISCAL_SPACE_PARAMS,
      primaryBalancePct: base.stabilizingPrimaryBalancePct,
    });
    expect(stabSim.trajectory[1].debtToGdpPct).toBeCloseTo(
      DEFAULT_FISCAL_SPACE_PARAMS.initialDebtPct,
      1
    );
  });

  it("builds consistent 5x5 sustainability matrix and monotonic sensitivity sweeps", () => {
    const base = runFiscalSpaceSimulation(DEFAULT_FISCAL_SPACE_PARAMS);
    expect(base.sustainabilityMatrix.length).toBe(5);
    for (const row of base.sustainabilityMatrix) {
      expect(row.cells.length).toBe(5);
      // Higher nominal growth reduces terminal debt across each primary balance row
      expect(row.cells[4].terminalDebtPct).toBeLessThan(
        row.cells[0].terminalDebtPct
      );
    }

    const pbSweep = buildPrimaryBalanceSweep(DEFAULT_FISCAL_SPACE_PARAMS);
    expect(pbSweep.length).toBe(6);
    for (let i = 1; i < pbSweep.length; i++) {
      expect(pbSweep[i].terminalDebtPct).toBeLessThan(
        pbSweep[i - 1].terminalDebtPct
      );
      expect(pbSweep[i].terminalDiscretionarySpacePct).toBeGreaterThan(
        pbSweep[i - 1].terminalDiscretionarySpacePct
      );
    }

    const ySweep = buildYieldShockSweep(DEFAULT_FISCAL_SPACE_PARAMS);
    expect(ySweep.length).toBe(6);
    for (let i = 1; i < ySweep.length; i++) {
      expect(ySweep[i].terminalInterestToRevPct).toBeGreaterThan(
        ySweep[i - 1].terminalInterestToRevPct
      );
      expect(ySweep[i].terminalDebtPct).toBeGreaterThan(
        ySweep[i - 1].terminalDebtPct
      );
    }
  });

  it("registers fiscal_space in Ekonomi Fiskal with 5 presets, 4 case studies, and max 6 saved scenarios", () => {
    expect(FISCAL_SPACE_PRESETS.length).toBe(5);
    expect(FISCAL_SPACE_CASE_STUDIES.length).toBe(4);
    const fiscalMods = getModulesForCategory("fiscal");
    expect(fiscalMods.some((m) => m.id === "fiscal_space")).toBe(true);
    expect(
      THEORY_HUB_MODULES.some((m) => m.targetId === "fiscal-space-simulator")
    ).toBe(true);

    clearFiscalSpaceScenarios();
    const cs = FISCAL_SPACE_CASE_STUDIES[0];
    const sim = runFiscalSpaceSimulation(cs.params);
    for (let i = 1; i <= 8; i++) {
      saveFiscalSpaceScenario(`RuangFiskal ${i}`, cs, cs.params, sim);
    }
    const saved = loadSavedFiscalSpaceScenarios();
    expect(saved.length).toBe(6);
    expect(saved[0].name).toBe("RuangFiskal 8");
    expect(deleteFiscalSpaceScenario(saved[0].id).length).toBe(5);
    expect(clearFiscalSpaceScenarios().length).toBe(0);
    expect(loadSavedFiscalSpaceScenarios().length).toBe(0);
  });
});
