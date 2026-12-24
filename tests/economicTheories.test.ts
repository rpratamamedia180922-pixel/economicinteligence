import { describe, expect, it } from "vitest";
import {
  buildMultiScenarioComparisonOption,
  buildMultiScenarioRechartsData,
  evaluateEconomicFormula,
  extractPrimaryNumericValue,
  getFormulaCalculatorSpec,
} from "../src/engines/economicFormulaCalculator";
import { computeTheoryChart } from "../src/engines/economicTheoryCharts";
import { ALL_ECONOMIC_THEORIES, TOTAL_THEORY_COUNT } from "../src/lib/economicTheoriesCatalog";
import { JEL_DOMAINS, TheoryChartArchetype } from "../src/lib/economicTheoriesTypes";
import {
  clearTheoryScenarios,
  deleteTheoryScenario,
  listTheoryScenarios,
  saveTheoryScenario,
} from "../src/lib/localIndex";

describe("2,000 Economic Theories Learning Hub", () => {
  it("contains exactly 2,000 uniquely identified economic theories with academic references", () => {
    expect(TOTAL_THEORY_COUNT).toBe(2000);
    expect(ALL_ECONOMIC_THEORIES.length).toBe(2000);

    const ids = new Set(ALL_ECONOMIC_THEORIES.map((t) => t.id));
    expect(ids.size).toBe(2000);

    for (const theory of ALL_ECONOMIC_THEORIES) {
      expect(theory.titleId.length).toBeGreaterThan(3);
      expect(theory.economist.length).toBeGreaterThan(2);
      expect(theory.jelCode.length).toBeGreaterThan(1);
      expect(theory.formula.length).toBeGreaterThan(2);
      expect(theory.references.length).toBeGreaterThanOrEqual(1);
      expect(theory.references[0].url).toMatch(/^https:\/\//);
    }
  });

  it("covers all 16 JEL domains substantially", () => {
    const counts = new Map<string, number>();
    for (const t of ALL_ECONOMIC_THEORIES) {
      counts.set(t.domainId, (counts.get(t.domainId) ?? 0) + 1);
    }
    for (const dom of JEL_DOMAINS) {
      expect(counts.get(dom.id) ?? 0).toBeGreaterThanOrEqual(100);
    }
  });

  it("computes valid animated ECharts options and KPIs for all 12 chart archetypes", () => {
    const archetypes: TheoryChartArchetype[] = [
      "supply_demand_equilibrium",
      "is_lm_macro",
      "phillips_as_ad",
      "solow_growth",
      "lorenz_kuznets",
      "indifference_production",
      "yield_monetary_taylor",
      "game_theory_payoff",
      "finance_capm_option",
      "trade_comparative_gravity",
      "business_cycle_impulse",
      "econometric_distribution",
    ];

    for (const arch of archetypes) {
      const result = computeTheoryChart(arch, 52, 48, 45, 6.0, 2.8, { p1: 45, p2: 45, p3: 25 });
      expect(result.kpis.length).toBe(3);
      expect(result.sliders.length).toBe(3);
      expect(result.presets.length).toBe(3);
      expect(result.explanation.headline.length).toBeGreaterThan(5);
      expect(result.explanation.causalNarrative.length).toBeGreaterThan(10);
      const opt = result.option as Record<string, any>;
      expect(Array.isArray(opt.series)).toBe(true);
      expect(opt.series.length).toBeGreaterThan(0);
    }
  });

  it("evaluates interactive economic formulas accurately across theories", () => {
    const sampleIndices = [0, 1, 2, 3, 5, 6, 10, 11, 12, 16, 24, 54, 150, 999, 1999];
    for (const idx of sampleIndices) {
      const theory = ALL_ECONOMIC_THEORIES[idx];
      const spec = getFormulaCalculatorSpec(theory);
      expect(spec.variables.length).toBeGreaterThanOrEqual(3);

      const defaults: Record<string, number> = {};
      for (const v of spec.variables) defaults[v.key] = v.defaultValue;

      const evalRes = evaluateEconomicFormula(spec, defaults);
      expect(evalRes.primaryResult.value.length).toBeGreaterThan(0);
      expect(evalRes.derivedMetrics.length).toBe(3);
      expect(evalRes.steps.length).toBe(3);
      const opt = evalRes.sensitivityChartOption as Record<string, any>;
      expect(Array.isArray(opt.series)).toBe(true);
    }
  });

  it("builds multi-scenario comparison charts and persists local scenario records", async () => {
    const taylor = ALL_ECONOMIC_THEORIES[3];
    const spec = getFormulaCalculatorSpec(taylor);
    const compOpt = buildMultiScenarioComparisonOption(spec, [
      { scenarioName: "Dasar", variables: { rStar: 2.25, pi: 2.8, piTarget: 2.5, yGap: 0.2 } },
      { scenarioName: "Hawkish", variables: { rStar: 2.5, pi: 4.8, piTarget: 2.5, yGap: 1.0 } },
    ]) as Record<string, any>;
    expect(compOpt).not.toBeNull();
    expect(compOpt.series.length).toBe(2);

    const rechartsData = buildMultiScenarioRechartsData(
      spec,
      [
        { scenarioName: "Dasar", variables: { rStar: 2.25, pi: 2.8, piTarget: 2.5, yGap: 0.2 } },
        { scenarioName: "Hawkish", variables: { rStar: 2.5, pi: 4.8, piTarget: 2.5, yGap: 1.0 } },
      ],
      { scenarioName: "Live", variables: { rStar: 2.25, pi: 3.5, piTarget: 2.5, yGap: 0.5 } }
    );
    expect(rechartsData).not.toBeNull();
    expect(rechartsData!.series.length).toBe(3);
    expect(rechartsData!.curveRows.length).toBeGreaterThan(3);
    expect(rechartsData!.summaryBars.length).toBe(3);
    expect(extractPrimaryNumericValue("Rp 22.400 T")).toBe(22400);
    expect(extractPrimaryNumericValue("6.45%")).toBe(6.45);
    expect(extractPrimaryNumericValue("-1.85 pp")).toBe(-1.85);

    await clearTheoryScenarios();
    const s1 = await saveTheoryScenario({
      theoryId: taylor.id,
      theoryTitle: taylor.titleId,
      specId: spec.specId,
      modelName: spec.modelName,
      scenarioName: "Skenario Uji",
      variablesJson: JSON.stringify({ rStar: 2.25, pi: 3.0, piTarget: 2.5, yGap: 0 }),
      primaryLabel: "i*",
      primaryValue: "5.50%",
      derivedMetricsJson: "[]",
      createdAt: new Date().toISOString(),
    });
    expect(s1.id).toBeDefined();
    const listed = await listTheoryScenarios(spec.specId);
    expect(listed.length).toBe(1);
    if (s1.id !== undefined) await deleteTheoryScenario(s1.id);
    const afterDelete = await listTheoryScenarios(spec.specId);
    expect(afterDelete.length).toBe(0);
  });
});
