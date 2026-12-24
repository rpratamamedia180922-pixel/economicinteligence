import { beforeEach, describe, expect, it } from "vitest";
import {
  DEFAULT_POLITICAL_PARAMS,
  POLITICAL_CASE_STUDIES,
  buildDecentralizationTradeoffSweep,
  buildElectionRuleSweep,
  buildTransferTransparencySweep,
  clearPoliticalScenarios,
  deletePoliticalScenario,
  loadSavedPoliticalScenarios,
  runPoliticalFiscalSimulation,
  savePoliticalScenario,
} from "../src/engines/politicalFiscalEngine";

const idOtda = POLITICAL_CASE_STUDIES.find((c) => c.id === "id_otda_dau")!;
const idHkpd = POLITICAL_CASE_STUDIES.find((c) => c.id === "id_hkpd_rule")!;
const brSoft = POLITICAL_CASE_STUDIES.find((c) => c.id === "br_soft_budget")!;
const seCouncil = POLITICAL_CASE_STUDIES.find(
  (c) => c.id === "se_fiscal_council"
)!;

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

describe("Political Economy, Electoral Budget Cycles & Fiscal Decentralization Engine", () => {
  beforeEach(() => {
    const mockStorage = createMemoryStorage();
    Object.defineProperty(globalThis, "window", {
      value: { localStorage: mockStorage },
      configurable: true,
      writable: true,
    });
  });

  it("produces a 16-quarter electoral cycle and 3 government tiers with finite outputs", () => {
    const res = runPoliticalFiscalSimulation(DEFAULT_POLITICAL_PARAMS);
    expect(res.timeline.length).toBe(16);
    expect(res.timeline[0].quarter).toBe(1);
    expect(res.timeline[15].quarter).toBe(16);
    expect(res.tiers.length).toBe(3);

    for (const q of res.timeline) {
      expect(Number.isFinite(q.fiscalDeficitPctGdp)).toBe(true);
      expect(Number.isFinite(q.populistSpendSharePct)).toBe(true);
      expect(Number.isFinite(q.publicServiceIdx)).toBe(true);
    }
    for (const t of res.tiers) {
      expect(Number.isFinite(t.flypaperDistortionIdx)).toBe(true);
      expect(Number.isFinite(t.serviceQualityIdx)).toBe(true);
    }
  });

  it("widens pre-election deficit swing under populist pressure and curbs it with strict fiscal rules", () => {
    const loosePopulist = runPoliticalFiscalSimulation({
      ...DEFAULT_POLITICAL_PARAMS,
      electoralPopulistImpulsePct: 36,
      fiscalRuleStrictnessPct: 24,
      fiscalCouncilIndependencePct: 25,
    });
    const ruleAnchored = runPoliticalFiscalSimulation({
      ...DEFAULT_POLITICAL_PARAMS,
      electoralPopulistImpulsePct: 36,
      fiscalRuleStrictnessPct: 90,
      fiscalCouncilIndependencePct: 88,
    });

    expect(loosePopulist.peakDeficitPctGdp).toBeGreaterThan(
      ruleAnchored.peakDeficitPctGdp
    );
    expect(loosePopulist.electoralInflationAddPct).toBeGreaterThan(
      ruleAnchored.electoralInflationAddPct
    );
    expect(ruleAnchored.governanceScore).toBeGreaterThan(
      loosePopulist.governanceScore
    );
  });

  it("increases flypaper distortion under high unmonitored transfers and raises public service with transparency & PAD autonomy", () => {
    const flypaperTrap = runPoliticalFiscalSimulation({
      ...DEFAULT_POLITICAL_PARAMS,
      decentralizationTransferPct: 54,
      localTaxAutonomyPct: 10,
      budgetTransparencyPct: 25,
      subnationalBailoutRiskPct: 70,
    });
    const transparentAutonomy = runPoliticalFiscalSimulation({
      ...DEFAULT_POLITICAL_PARAMS,
      decentralizationTransferPct: 30,
      localTaxAutonomyPct: 62,
      budgetTransparencyPct: 88,
      subnationalBailoutRiskPct: 8,
    });

    expect(flypaperTrap.flypaperDistortionIdx).toBeGreaterThan(
      transparentAutonomy.flypaperDistortionIdx
    );
    expect(transparentAutonomy.endingPublicServiceIdx).toBeGreaterThan(
      flypaperTrap.endingPublicServiceIdx
    );
    expect(transparentAutonomy.spendingEfficiencyScore).toBeGreaterThan(
      flypaperTrap.spendingEfficiencyScore
    );
  });

  it("contrasts Sweden fiscal council and Indonesia HKPD 3% rule against Brazil soft-budget crisis", () => {
    const simIdOtda = runPoliticalFiscalSimulation(idOtda.defaultParams);
    const simIdHkpd = runPoliticalFiscalSimulation(idHkpd.defaultParams);
    const simBr = runPoliticalFiscalSimulation(brSoft.defaultParams);
    const simSe = runPoliticalFiscalSimulation(seCouncil.defaultParams);

    expect(simIdHkpd.capitalSpendAvgPct).toBeGreaterThan(
      simIdOtda.capitalSpendAvgPct
    );
    expect(simIdHkpd.peakDeficitPctGdp).toBeLessThan(
      simIdOtda.peakDeficitPctGdp
    );
    expect(simSe.governanceScore).toBeGreaterThan(simBr.governanceScore);
    expect(simBr.peakDeficitPctGdp).toBeGreaterThan(simSe.peakDeficitPctGdp);
  });

  it("generates finite 2D sensitivity heatmaps and decentralization tradeoff curve", () => {
    const elecGrid = buildElectionRuleSweep(DEFAULT_POLITICAL_PARAMS);
    const transGrid = buildTransferTransparencySweep(DEFAULT_POLITICAL_PARAMS);
    const decenCurve = buildDecentralizationTradeoffSweep(
      DEFAULT_POLITICAL_PARAMS
    );

    expect(elecGrid.length).toBe(36);
    expect(transGrid.length).toBe(36);
    expect(decenCurve.length).toBe(8);
    expect(elecGrid.every((c) => Number.isFinite(c.peakDeficitPctGdp))).toBe(
      true
    );
    expect(
      transGrid.every((c) => Number.isFinite(c.endingPublicServiceIdx))
    ).toBe(true);
    expect(decenCurve[decenCurve.length - 1].flypaperDistortionIdx).toBeGreaterThan(
      decenCurve[0].flypaperDistortionIdx
    );
  });

  it("persists saved political scenarios in localStorage up to a max of 6 entries", () => {
    clearPoliticalScenarios();
    const res = runPoliticalFiscalSimulation(DEFAULT_POLITICAL_PARAMS);

    for (let i = 1; i <= 8; i++) {
      savePoliticalScenario(
        `Politik ${i}`,
        idOtda,
        DEFAULT_POLITICAL_PARAMS,
        res
      );
    }

    const loaded = loadSavedPoliticalScenarios();
    expect(loaded.length).toBe(6);
    expect(loaded[0].name).toBe("Politik 8");

    const afterDelete = deletePoliticalScenario(loaded[0].id);
    expect(afterDelete.length).toBe(5);
    expect(clearPoliticalScenarios().length).toBe(0);
  });
});
