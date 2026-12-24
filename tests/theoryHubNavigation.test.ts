import { describe, expect, it } from "vitest";
import {
  THEORY_HUB_CATEGORIES,
  THEORY_HUB_MODULES,
  getModulesForCategory,
  shouldShowHubSection,
} from "../src/components/TheoryHubCategoryNav";

describe("Theory Hub Category Navigation", () => {
  it("contains unique target IDs and unique module IDs across all modules", () => {
    const ids = THEORY_HUB_MODULES.map((m) => m.id);
    const targets = THEORY_HUB_MODULES.map((m) => m.targetId);
    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(targets).size).toBe(targets.length);
  });

  it("ensures every non-'all' category has at least two reachable modules", () => {
    for (const cat of THEORY_HUB_CATEGORIES) {
      if (cat.id === "all") {
        expect(getModulesForCategory("all").length).toBe(THEORY_HUB_MODULES.length);
      } else {
        expect(getModulesForCategory(cat.id).length).toBeGreaterThanOrEqual(2);
      }
    }
  });

  it("filters section visibility cleanly based on activeCategory", () => {
    expect(shouldShowHubSection("all", "macro")).toBe(true);
    expect(shouldShowHubSection("all", "growth")).toBe(true);
    expect(shouldShowHubSection("macro", "macro")).toBe(true);
    expect(shouldShowHubSection("macro", "dsge")).toBe(false);
    expect(shouldShowHubSection("growth", "markets")).toBe(false);
    expect(shouldShowHubSection("catalog", "catalog")).toBe(true);
  });
});
