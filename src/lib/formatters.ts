export type SupportedCurrency = "IDR" | "USD" | "EUR" | "CNY" | "JPY" | "SGD" | "MYR";
export type SupportedLanguage = "id" | "en";

// Approximate reference conversion from IDR when displaying multi-currency views (updated dynamically if FX spot loaded)
export const DEFAULT_IDR_PER_UNIT: Record<SupportedCurrency, number> = {
  IDR: 1,
  USD: 15890,
  EUR: 17060,
  CNY: 2208,
  JPY: 103.5,
  SGD: 11885,
  MYR: 3580,
};

export function formatCurrencyAmount(
  amountIdr: number,
  currency: SupportedCurrency = "IDR",
  rates: Record<SupportedCurrency, number> = DEFAULT_IDR_PER_UNIT,
  compact = true
): string {
  const rate = rates[currency] || 1;
  const converted = amountIdr / rate;

  if (compact) {
    const abs = Math.abs(converted);
    const sign = converted < 0 ? "-" : "";
    if (currency === "IDR") {
      if (abs >= 1e12) return `${sign}Rp ${(abs / 1e12).toFixed(2)} T`;
      if (abs >= 1e9) return `${sign}Rp ${(abs / 1e9).toFixed(2)} M`;
      if (abs >= 1e6) return `${sign}Rp ${(abs / 1e6).toFixed(1)} Jt`;
      return `${sign}Rp ${Math.round(abs).toLocaleString("id-ID")}`;
    }
    const sym =
      currency === "USD" ? "$" :
      currency === "EUR" ? "€" :
      currency === "CNY" ? "¥" :
      currency === "JPY" ? "¥" :
      currency === "SGD" ? "S$" : "RM";
    if (abs >= 1e9) return `${sign}${sym}${(abs / 1e9).toFixed(2)}B`;
    if (abs >= 1e6) return `${sign}${sym}${(abs / 1e6).toFixed(2)}M`;
    if (abs >= 1e3) return `${sign}${sym}${(abs / 1e3).toFixed(1)}K`;
    return `${sign}${sym}${abs.toFixed(2)}`;
  }

  return new Intl.NumberFormat(currency === "IDR" ? "id-ID" : "en-US", {
    style: "currency",
    currency,
    maximumFractionDigits: currency === "IDR" || currency === "JPY" ? 0 : 2,
  }).format(converted);
}

export function formatNumber(val: number | null | undefined, decimals = 2): string {
  if (val === null || val === undefined || !Number.isFinite(val)) return "—";
  return val.toLocaleString("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function formatSignedPct(val: number | null | undefined, decimals = 2): string {
  if (val === null || val === undefined || !Number.isFinite(val)) return "—";
  const prefix = val > 0 ? "+" : "";
  return `${prefix}${val.toFixed(decimals)}%`;
}

export function formatCurrencyIdr(amountIdr: number, compact = true): string {
  return formatCurrencyAmount(amountIdr, "IDR", DEFAULT_IDR_PER_UNIT, compact);
}

