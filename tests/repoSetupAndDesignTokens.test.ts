import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { DESIGN_TOKENS } from "../src/lib/designTokens";

const ROOT = process.cwd();

describe("setup-matt-pocock-skills & Binance DESIGN.md repository invariants", () => {
  it("contains all required setup-matt-pocock-skills documentation and domain files", () => {
    const requiredPaths = [
      "AGENTS.md",
      "GLOSSARY.md",
      "DESIGN.md",
      "docs/agents/issue-tracker.md",
      "docs/agents/triage-labels.md",
      "docs/agents/domain.md",
      "docs/adr/0001-ten-unified-hubs-and-read-only-gl-isolation.md",
      "docs/adr/0002-embedded-pglite-and-workspace-pin-security.md",
      "docs/adr/0003-binance-financial-terminal-design-and-offline-rupiah-typography.md",
      ".scratch/README.md",
    ];

    for (const rel of requiredPaths) {
      const full = path.join(ROOT, rel);
      expect(fs.existsSync(full), `Expected ${rel} to exist`).toBe(true);
      expect(fs.readFileSync(full, "utf8").trim().length).toBeGreaterThan(40);
    }

    const agentsMd = fs.readFileSync(path.join(ROOT, "AGENTS.md"), "utf8");
    expect(agentsMd).toContain("## Agent skills");
    expect(agentsMd).toContain("### Issue tracker");
    expect(agentsMd).toContain("### Triage labels");
    expect(agentsMd).toContain("### Domain docs");

    const triageMd = fs.readFileSync(path.join(ROOT, "docs/agents/triage-labels.md"), "utf8");
    for (const role of [
      "needs-triage",
      "needs-info",
      "ready-for-agent",
      "ready-for-human",
      "wontfix",
    ]) {
      expect(triageMd).toContain(role);
    }
  });

  it("aligns DESIGN_TOKENS with the root Binance Financial Terminal DESIGN.md specification", () => {
    expect(DESIGN_TOKENS.colors.surface.canvas.toUpperCase()).toBe("#0B0E11");
    expect(DESIGN_TOKENS.colors.surface.card.toUpperCase()).toBe("#1E2329");
    expect(DESIGN_TOKENS.colors.border.default.toUpperCase()).toBe("#2B3139");
    expect(DESIGN_TOKENS.colors.brand.primary.toUpperCase()).toBe("#FCD535");
    expect(DESIGN_TOKENS.colors.brand.onPrimary.toUpperCase()).toBe("#181A20");
    expect(DESIGN_TOKENS.colors.signal.positive.toUpperCase()).toBe("#0ECB81");
    expect(DESIGN_TOKENS.colors.signal.negative.toUpperCase()).toBe("#F6465D");
    expect(DESIGN_TOKENS.typography.sans).toContain("Inter");
    expect(DESIGN_TOKENS.typography.mono).toContain("IBM Plex Mono");
  });
});
