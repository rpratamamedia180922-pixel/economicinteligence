import { describe, expect, it } from "vitest";
import {
  ASEAN_GLOBAL_BENCHMARKS,
  RICARDIAN_COMMODITY_PAIRS,
  RICARDIAN_PARTNERS,
  TRADE_POLICY_PRESETS,
  computeRicardianModel,
  computeTradePolicyOutcome,
} from "../src/engines/internationalTradeEngine";

describe("International Trade & Tariff Engine", () => {
  const baseParams = TRADE_POLICY_PRESETS[0].params;

  it("returns zero deadweight loss and zero revenue under free trade (tariff = 0)", () => {
    const out = computeTradePolicyOutcome({ ...baseParams, instrument: "tarif", tariff: 0 });
    expect(out.consumerPrice).toBeCloseTo(out.freeTradeWorldPrice, 2);
    expect(out.governmentRevenue).toBe(0);
    expect(out.totalDwl).toBe(0);
    expect(out.netWelfareChange).toBe(0);
    expect(out.isProhibitive).toBe(false);
  });

  it("satisfies exact small-country welfare decomposition identity for a positive tariff", () => {
    const out = computeTradePolicyOutcome({ ...baseParams, instrument: "tarif", scale: "kecil", tariff: 12 });
    expect(out.consumerPrice).toBeCloseTo(out.freeTradeWorldPrice + 12, 2);
    expect(out.imports).toBeGreaterThan(0);
    expect(out.governmentRevenue).toBeGreaterThan(0);
    expect(out.netWelfareChange).toBeCloseTo(
      out.consumerSurplusChange + out.producerSurplusChange + out.governmentRevenue,
      1
    );
    expect(out.netWelfareChange).toBeCloseTo(-out.totalDwl, 1);
  });

  it("clamps prohibitive tariff cleanly at autarky with zero imports", () => {
    const out = computeTradePolicyOutcome({ ...baseParams, instrument: "tarif", scale: "kecil", tariff: 200 });
    expect(out.isProhibitive).toBe(true);
    expect(out.imports).toBe(0);
    expect(out.consumerPrice).toBeCloseTo(out.autarkyPrice, 1);
    expect(out.governmentRevenue).toBe(0);
    expect(out.netWelfareChange).toBeCloseTo(-out.totalDwl, 1);
  });

  it("produces equivalent domestic price and DWL for quota matching tariff import volume", () => {
    const tariffOut = computeTradePolicyOutcome({ ...baseParams, instrument: "tarif", scale: "kecil", tariff: 14 });
    const quotaOut = computeTradePolicyOutcome({
      ...baseParams,
      instrument: "kuota",
      scale: "kecil",
      quota: tariffOut.imports,
    });
    expect(quotaOut.consumerPrice).toBeCloseTo(tariffOut.consumerPrice, 1);
    expect(quotaOut.governmentRevenue).toBe(0);
    expect(quotaOut.quotaRent).toBeCloseTo(tariffOut.governmentRevenue, 0);
    expect(quotaOut.totalDwl).toBeCloseTo(tariffOut.totalDwl, 0);
  });

  it("keeps consumer price at world price under domestic production subsidy with zero consumption DWL", () => {
    const subOut = computeTradePolicyOutcome({ ...baseParams, instrument: "subsidi", subsidy: 12 });
    expect(subOut.consumerPrice).toBeCloseTo(subOut.freeTradeWorldPrice, 2);
    expect(subOut.consumerSurplusChange).toBe(0);
    expect(subOut.dwlConsumption).toBe(0);
    expect(subOut.dwlProduction).toBeGreaterThan(0);
    expect(subOut.subsidyCost).toBeGreaterThan(0);
    expect(subOut.netWelfareChange).toBeCloseTo(-subOut.dwlProduction, 1);
  });

  it("lowers effective world price and creates positive terms-of-trade gain for a large country tariff", () => {
    const largePreset = TRADE_POLICY_PRESETS.find((p) => p.id === "us_china_large_tariff")!;
    const out = computeTradePolicyOutcome(largePreset.params);
    expect(out.scale).toBe("besar");
    expect(out.effectiveWorldPrice).toBeLessThan(out.freeTradeWorldPrice);
    expect(out.termsOfTradeGain).toBeGreaterThan(0);
    expect(out.netWelfareChange).toBeCloseTo(out.termsOfTradeGain - out.totalDwl, 0);
  });

  it("computes mutual gains from trade in the Ricardian PPF model even when one country has absolute advantage", () => {
    // China has lower labor requirement in both textile & electronics than Indonesia
    const out = computeRicardianModel("chn", "textile_electronics", 0.5, 1.0);
    expect(out.idnAbsAdvA).toBe(false);
    expect(out.idnAbsAdvB).toBe(false);
    expect(out.idnCompAdv).toBe("A");
    expect(out.partnerCompAdv).toBe("B");
    expect(out.isTradeMutuallyBeneficial).toBe(true);
    expect(out.idnGainValueInB).toBeGreaterThan(0);
    expect(out.partnerGainValueInB).toBeGreaterThan(0);
  });

  it("includes Indonesia, ASEAN peers, and global benchmarks plus valid presets and pairs", () => {
    expect(TRADE_POLICY_PRESETS.length).toBeGreaterThanOrEqual(5);
    expect(RICARDIAN_PARTNERS.length).toBeGreaterThanOrEqual(5);
    expect(RICARDIAN_COMMODITY_PAIRS.length).toBeGreaterThanOrEqual(3);
    const codes = ASEAN_GLOBAL_BENCHMARKS.map((b) => b.code);
    expect(codes).toContain("IDN");
    expect(codes).toContain("VNM");
    expect(codes).toContain("SGP");
    expect(codes).toContain("USA");
    expect(codes).toContain("CHN");
  });
});
