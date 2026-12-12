import { describe, expect, it } from "vitest";
import { DESIGN_TOKENS } from "../src/lib/designTokens.ts";
import {
  CONSOLIDATION_LEDGER,
  LOGICAL_FLOW_STAGES,
  resolveHubAndTab,
  UNIFIED_HUBS,
} from "../src/lib/moduleCatalog.ts";
import type { NavSectionId } from "../src/store/useAppStore.ts";

describe("Consolidated 10-Hub Architecture & Design Tokens", () => {
  it("exposes exactly 10 unique unified hubs with zero duplicate sub-modules", () => {
    expect(UNIFIED_HUBS).toHaveLength(10);
    const hubIds = new Set(UNIFIED_HUBS.map((h) => h.id));
    expect(hubIds.size).toBe(10);

    const seenSubModules = new Set<string>();
    for (const hub of UNIFIED_HUBS) {
      expect(hub.subModules.length).toBeGreaterThan(0);
      for (const sub of hub.subModules) {
        expect(seenSubModules.has(sub.id)).toBe(false);
        seenSubModules.add(sub.id);
      }
    }
  });

  it("maps all legacy duplicated NavSectionIds cleanly to their consolidated hub", () => {
    const legacyChecks: Array<[NavSectionId, string, NavSectionId]> = [
      ["data_center", "data_hub", "data_center"],
      ["data_sources", "data_hub", "data_sources"],
      ["industry", "macro_hub", "industry"],
      ["p4_industry_research", "macro_hub", "p4_industry_research"],
      ["global_macro", "macro_hub", "global_macro"],
      ["p4_country_compare", "macro_hub", "p4_country_compare"],
      ["p4_correlation", "analytics_hub", "p4_correlation"],
      ["forecasting", "forecasting_hub", "forecasting"],
      ["model_governance", "forecasting_hub", "model_governance"],
      ["scenarios", "scenario_impact_hub", "scenarios"],
      ["financial_impact", "scenario_impact_hub", "financial_impact"],
      ["p4_financial_transmission", "scenario_impact_hub", "p4_financial_transmission"],
      ["ai_workspace", "ai_research_hub", "ai_workspace"],
      ["p4_research_workspace", "ai_research_hub", "p4_research_workspace"],
      ["p4_narrative", "ai_research_hub", "p4_narrative"],
      ["reports", "governance_hub", "reports"],
      ["settings", "governance_hub", "settings"],
      ["administration", "governance_hub", "administration"],
      ["development_center", "governance_hub", "development_center"],
    ];

    for (const [input, expectedHub, expectedSub] of legacyChecks) {
      const resolved = resolveHubAndTab(input);
      expect(resolved.hub.id).toBe(expectedHub);
      expect(resolved.subTab).toBe(expectedSub);
    }
  });

  it("links all 6 logical flow stages and consolidation ledger rows to valid hubs", () => {
    const hubIds = new Set(UNIFIED_HUBS.map((h) => h.id));
    expect(LOGICAL_FLOW_STAGES).toHaveLength(6);
    for (const stage of LOGICAL_FLOW_STAGES) {
      expect(stage.hubIds.length).toBeGreaterThan(0);
      for (const hid of stage.hubIds) {
        expect(hubIds.has(hid)).toBe(true);
      }
    }
    for (const row of CONSOLIDATION_LEDGER) {
      expect(hubIds.has(row.unifiedHubId)).toBe(true);
      expect(row.legacyModules.length).toBeGreaterThanOrEqual(2);
    }
    expect(DESIGN_TOKENS.colors.chartPalette.length).toBeGreaterThanOrEqual(6);
  });
});
