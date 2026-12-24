import { beforeEach, describe, expect, it } from "vitest";
import {
  DEFAULT_EDUCATION_PARAMS,
  EDUCATION_CASE_STUDIES,
  buildAiQualitySweep,
  buildQualitySpendingSweep,
  buildStemReskillSweep,
  clearEducationScenarios,
  deleteEducationScenario,
  loadSavedEducationScenarios,
  runEducationAiSimulation,
  saveEducationScenario,
} from "../src/engines/educationAiEngine";

const idSpending = EDUCATION_CASE_STUDIES.find(
  (c) => c.id === "id_spending_quality"
)!;
const sgSkills = EDUCATION_CASE_STUDIES.find(
  (c) => c.id === "sg_skillsfuture"
)!;
const oecdPolar = EDUCATION_CASE_STUDIES.find(
  (c) => c.id === "oecd_polarization"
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

describe("Economics of Education, Human Capital & AI Automation Engine", () => {
  beforeEach(() => {
    const mockStorage = createMemoryStorage();
    Object.defineProperty(globalThis, "window", {
      value: { localStorage: mockStorage },
      configurable: true,
      writable: true,
    });
  });

  it("produces a 21-year (2025-2045) projection and 4 skill groups with finite outputs", () => {
    const res = runEducationAiSimulation(DEFAULT_EDUCATION_PARAMS);
    expect(res.timeline.length).toBe(21);
    expect(res.timeline[0].year).toBe(2025);
    expect(res.timeline[20].year).toBe(2045);
    expect(res.skillGroups.length).toBe(4);

    for (const pt of res.timeline) {
      expect(Number.isFinite(pt.humanCapitalIdx)).toBe(true);
      expect(Number.isFinite(pt.tfpGrowthPct)).toBe(true);
      expect(Number.isFinite(pt.structuralUnempPct)).toBe(true);
    }
    for (const g of res.skillGroups) {
      expect(Number.isFinite(g.automationRiskPct)).toBe(true);
      expect(Number.isFinite(g.realWageGrowth2045Pct)).toBe(true);
    }
  });

  it("boosts 2045 human capital, TFP growth, and spending efficiency when PISA learning quality rises", () => {
    const lowPisa = runEducationAiSimulation({
      ...DEFAULT_EDUCATION_PARAMS,
      learningQualityPisa: 360,
    });
    const highPisa = runEducationAiSimulation({
      ...DEFAULT_EDUCATION_PARAMS,
      learningQualityPisa: 530,
    });

    expect(highPisa.humanCapital2045Idx).toBeGreaterThan(
      lowPisa.humanCapital2045Idx
    );
    expect(highPisa.avgTfpGrowthPct).toBeGreaterThan(lowPisa.avgTfpGrowthPct);
    expect(highPisa.spendingEfficiencyScore).toBeGreaterThan(
      lowPisa.spendingEfficiencyScore
    );
  });

  it("reduces structural unemployment and skill polarization when AI augmentation & reskilling expand", () => {
    const displacementHeavy = runEducationAiSimulation({
      ...DEFAULT_EDUCATION_PARAMS,
      aiAdoptionSpeedPctYr: 7.5,
      aiAugmentationRatioPct: 24,
      reskillingCoveragePct: 10,
      newTaskReinstatementPct: 1.4,
    });
    const inclusiveAi = runEducationAiSimulation({
      ...DEFAULT_EDUCATION_PARAMS,
      aiAdoptionSpeedPctYr: 7.5,
      aiAugmentationRatioPct: 74,
      reskillingCoveragePct: 72,
      newTaskReinstatementPct: 4.4,
    });

    expect(inclusiveAi.endingStructuralUnempPct).toBeLessThan(
      displacementHeavy.endingStructuralUnempPct
    );
    expect(inclusiveAi.skillPremiumRatio).toBeLessThan(
      displacementHeavy.skillPremiumRatio
    );
    expect(inclusiveAi.inclusiveGrowthScore).toBeGreaterThan(
      displacementHeavy.inclusiveGrowthScore
    );
  });

  it("contrasts Singapore SkillsFuture and OECD wage polarization against Indonesia baseline", () => {
    const simId = runEducationAiSimulation(idSpending.defaultParams);
    const simSg = runEducationAiSimulation(sgSkills.defaultParams);
    const simOecd = runEducationAiSimulation(oecdPolar.defaultParams);

    expect(simSg.humanCapital2045Idx).toBeGreaterThan(simId.humanCapital2045Idx);
    expect(simSg.avgTfpGrowthPct).toBeGreaterThan(simId.avgTfpGrowthPct);
    expect(simOecd.skillPremiumRatio).toBeGreaterThan(simSg.skillPremiumRatio);
  });

  it("generates finite 2D sensitivity heatmaps and monotonically rising PISA quality curve", () => {
    const aiQual = buildAiQualitySweep(DEFAULT_EDUCATION_PARAMS);
    const stemReskill = buildStemReskillSweep(DEFAULT_EDUCATION_PARAMS);
    const qualSweep = buildQualitySpendingSweep(DEFAULT_EDUCATION_PARAMS);

    expect(aiQual.length).toBe(36);
    expect(stemReskill.length).toBe(36);
    expect(qualSweep.length).toBe(8);
    expect(aiQual.every((c) => Number.isFinite(c.humanCapital2045Idx))).toBe(
      true
    );
    expect(
      stemReskill.every((c) => Number.isFinite(c.endingStructuralUnempPct))
    ).toBe(true);
    expect(qualSweep[qualSweep.length - 1].humanCapital2045Idx).toBeGreaterThan(
      qualSweep[0].humanCapital2045Idx
    );
  });

  it("persists saved education scenarios in localStorage up to a max of 6 entries", () => {
    clearEducationScenarios();
    const res = runEducationAiSimulation(DEFAULT_EDUCATION_PARAMS);

    for (let i = 1; i <= 8; i++) {
      saveEducationScenario(
        `EduAI ${i}`,
        idSpending,
        DEFAULT_EDUCATION_PARAMS,
        res
      );
    }

    const loaded = loadSavedEducationScenarios();
    expect(loaded.length).toBe(6);
    expect(loaded[0].name).toBe("EduAI 8");

    const afterDelete = deleteEducationScenario(loaded[0].id);
    expect(afterDelete.length).toBe(5);
    expect(clearEducationScenarios().length).toBe(0);
  });
});
