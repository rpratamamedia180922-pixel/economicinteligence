import { describe, expect, it } from "vitest";
import {
  ERD_DOMAINS,
  ERD_RELATIONS,
  ERD_TABLES,
  findJoinPath,
  generateMermaidErd,
  generateSqlJoinQuery,
} from "../src/lib/erdSchemaRegistry";

describe("ERD & Architecture Relation Registry", () => {
  it("covers all 79 PostgreSQL tables across 8 domains without duplicates", () => {
    expect(ERD_DOMAINS.length).toBe(8);
    expect(ERD_TABLES.length).toBe(79);
    const ids = new Set(ERD_TABLES.map((t) => t.id));
    expect(ids.size).toBe(79);
  });

  it("maps valid source and target tables for every relation", () => {
    const ids = new Set(ERD_TABLES.map((t) => t.id));
    expect(ERD_RELATIONS.length).toBeGreaterThanOrEqual(110);
    for (const rel of ERD_RELATIONS) {
      expect(ids.has(rel.fromTable)).toBe(true);
      expect(ids.has(rel.toTable)).toBe(true);
    }
  });

  it("computes shortest BFS join path and valid SQL JOIN query", () => {
    const path = findJoinPath("economic_sources", "ai_agent_runs");
    expect(path).not.toBeNull();
    expect(path!.length).toBeGreaterThanOrEqual(2);
    const sql = generateSqlJoinQuery("economic_sources", path!);
    expect(sql).toContain("FROM economic_sources t0");
    expect(sql).toContain("JOIN");
    expect(sql).toContain("ai_agent_runs");
  });

  it("generates valid Mermaid erDiagram output", () => {
    const coreTables = ERD_TABLES.filter((t) => t.coreBlueprint);
    const mermaid = generateMermaidErd(coreTables, ERD_RELATIONS);
    expect(mermaid.startsWith("erDiagram")).toBe(true);
    expect(mermaid).toContain("economic_indicators");
    expect(mermaid).toContain("economic_observations");
  });
});
