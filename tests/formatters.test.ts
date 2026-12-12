import { describe, expect, it } from "vitest";
import {
  formatCurrencyAmount,
  formatCurrencyIdr,
  formatIndicatorValue,
  formatNumber,
  formatRupiah,
  formatRupiahAxis,
  formatSignedNumber,
  formatSignedPct,
} from "../src/lib/formatters";

describe("Indonesian financial number & Rupiah formatters", () => {
  it("formats full Rupiah nominals with Rp prefix and dot thousand separators", () => {
    expect(formatRupiah(4_850_000_000_000)).toBe("Rp 4.850.000.000.000");
    expect(formatRupiah(15_890)).toBe("Rp 15.890");
    expect(formatRupiah(0)).toBe("Rp 0");
    expect(formatRupiah(-95_000_000_000)).toBe("-Rp 95.000.000.000");
    expect(formatRupiah(125_500_000, { includeSign: true })).toBe("+Rp 125.500.000");
    expect(formatRupiah(null)).toBe("—");
    expect(formatRupiah(undefined)).toBe("—");
    expect(formatRupiah(Number.NaN)).toBe("—");
  });

  it("never uses English commas as thousand separators in Rupiah outputs", () => {
    const samples = [1_000, 15_890, 980_000_000_000, 4_850_000_000_000, -1_650_000_000_000];
    for (const val of samples) {
      const formatted = formatRupiah(val);
      expect(formatted).toContain("Rp ");
      expect(formatted).toContain(".");
      expect(formatted).not.toContain(",");
    }
  });

  it("formats compact chart axis Rupiah labels with Rp prefix and Indonesian separators", () => {
    expect(formatRupiahAxis(4_850_000_000_000)).toBe("Rp 4.850 M");
    expect(formatRupiahAxis(1_650_000_000_000)).toBe("Rp 1.650 M");
    expect(formatRupiahAxis(45_500_000_000)).toBe("Rp 45,5 M");
    expect(formatRupiahAxis(750_000_000)).toBe("Rp 750 Jt");
    expect(formatRupiahAxis(15_890)).toBe("Rp 15.890");
  });

  it("defaults formatCurrencyAmount and formatCurrencyIdr to full Rp with dot separators", () => {
    expect(formatCurrencyAmount(4_850_000_000_000, "IDR")).toBe("Rp 4.850.000.000.000");
    expect(formatCurrencyIdr(1_650_000_000_000)).toBe("Rp 1.650.000.000.000");
    expect(formatCurrencyIdr(1_650_000_000_000, true)).toBe("Rp 1.650 M");
  });

  it("formats general numbers, signed numbers, and percentages with Indonesian locale", () => {
    expect(formatNumber(15_890, 0)).toBe("15.890");
    expect(formatNumber(2.76, 2)).toBe("2,76");
    expect(formatNumber(1250.5, 2)).toBe("1.250,50");
    expect(formatSignedNumber(0.35, 2, " pp")).toBe("+0,35 pp");
    expect(formatSignedNumber(-1.25, 2, " pp")).toBe("-1,25 pp");
    expect(formatSignedPct(0.42)).toBe("+0,42%");
    expect(formatSignedPct(-0.85)).toBe("-0,85%");
  });

  it("auto-prefixes Rp for IDR indicators and preserves % formatting", () => {
    expect(formatIndicatorValue(15_890, "IDR/USD")).toBe("Rp 15.890");
    expect(formatIndicatorValue(2.76, "% YoY")).toBe("2,76%");
    expect(formatIndicatorValue(51.4, "Index")).toBe("51,40 Index");
  });
});
