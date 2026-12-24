import { describe, expect, it } from "vitest";
import {
  buildSchoolFlowLinks,
  CITATION_EDGES,
  CITATION_NODES,
  computeGraphMetrics,
  ECONOMIC_SCHOOLS,
  filterCitationGraph,
  findGenealogyPath,
  getNodeNeighborhood,
} from "../src/engines/citationKnowledgeGraphEngine";

describe("Citation Knowledge Graph Engine", () => {
  it("contains valid unique nodes and edges spanning 1776 to 2018", () => {
    const ids = new Set(CITATION_NODES.map((n) => n.id));
    expect(ids.size).toBe(CITATION_NODES.length);
    expect(CITATION_NODES.length).toBeGreaterThanOrEqual(25);

    const years = CITATION_NODES.map((n) => n.year);
    expect(Math.min(...years)).toBe(1776);
    expect(Math.max(...years)).toBe(2018);

    const nodeMap = new Map(CITATION_NODES.map((n) => [n.id, n]));
    for (const edge of CITATION_EDGES) {
      expect(ids.has(edge.source)).toBe(true);
      expect(ids.has(edge.target)).toBe(true);
      expect(edge.source).not.toBe(edge.target);
      expect(edge.weight).toBeGreaterThanOrEqual(1);
      // Verify historical causality: target must not predate source
      expect(nodeMap.get(edge.target)!.year).toBeGreaterThanOrEqual(
        nodeMap.get(edge.source)!.year
      );
      expect(edge.note.length).toBeGreaterThan(10);
    }
  });

  it("computes normalized PageRank centrality and cross-school metrics", () => {
    const metrics = computeGraphMetrics(CITATION_NODES, CITATION_EDGES);
    const values = Object.values(metrics);
    expect(values.length).toBe(CITATION_NODES.length);

    const maxRank = Math.max(...values.map((v) => v.pageRank));
    expect(maxRank).toBe(100);
    // Modern synthesis nodes (NK DSGE / HANK) should receive strong accumulated flow
    expect(metrics.cgw_1999.pageRank).toBeGreaterThan(25);
    expect(metrics.keynes_1936.inDegree).toBeGreaterThanOrEqual(2);
    expect(metrics.keynes_1936.outDegree).toBeGreaterThanOrEqual(3);
  });

  it("finds shortest directed genealogy paths from Classical to Modern DSGE & HANK", () => {
    const path = findGenealogyPath("smith_1776", "hank_2018", CITATION_EDGES);
    expect(path).not.toBeNull();
    expect(path!.nodeIds[0]).toBe("smith_1776");
    expect(path!.nodeIds[path!.nodeIds.length - 1]).toBe("hank_2018");
    expect(path!.edges.length).toBe(path!.nodeIds.length - 1);

    // Reverse chronological query has no directed forward path
    const reverse = findGenealogyPath("hank_2018", "smith_1776", CITATION_EDGES);
    expect(reverse).toBeNull();
  });

  it("filters graph cleanly by historical era, schools, and citation relation types", () => {
    const early = filterCitationGraph(
      1900,
      ECONOMIC_SCHOOLS.map((s) => s.id),
      ["extends", "critiques", "synthesizes", "empirical"]
    );
    expect(early.nodes.every((n) => n.year <= 1900)).toBe(true);
    expect(early.nodes.length).toBeGreaterThanOrEqual(4);
    expect(early.edges.every((e) => e.year <= 1900)).toBe(true);

    const critiquesOnly = filterCitationGraph(
      2018,
      ECONOMIC_SCHOOLS.map((s) => s.id),
      ["critiques"]
    );
    expect(critiquesOnly.edges.length).toBeGreaterThan(0);
    expect(critiquesOnly.edges.every((e) => e.relation === "critiques")).toBe(true);
  });

  it("returns accurate node neighborhoods and inter-school Sankey flow links", () => {
    const hood = getNodeNeighborhood("cgw_1999", CITATION_EDGES);
    expect(hood.ancestors.length).toBeGreaterThanOrEqual(3);
    expect(hood.descendants.length).toBeGreaterThanOrEqual(2);

    const flows = buildSchoolFlowLinks(CITATION_NODES, CITATION_EDGES);
    expect(flows.length).toBeGreaterThan(5);
    expect(flows.every((f) => f.source !== f.target && f.value > 0)).toBe(true);
  });
});
