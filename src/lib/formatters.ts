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

const ID_INT_FORMATTER = new Intl.NumberFormat("id-ID", {
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

function formatIdNumber(value: number, decimals = 2): string {
  return new Intl.NumberFormat("id-ID", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}

/**
 * Formats an Indonesian Rupiah nominal using strict financial standard:
 * always prefixed with "Rp " and dot (.) thousand separators, e.g. "Rp 4.850.000.000.000" or "-Rp 15.890".
 */
export function formatRupiah(
  amountIdr: number | null | undefined,
  options?: { compact?: boolean; includeSign?: boolean }
): string {
  if (amountIdr === null || amountIdr === undefined || !Number.isFinite(amountIdr)) {
    return "—";
  }
  const abs = Math.abs(amountIdr);
  const sign =
    amountIdr < 0 ? "-" : options?.includeSign && amountIdr > 0 ? "+" : "";

  if (options?.compact) {
    if (abs >= 1e9) {
      const miliar = abs / 1e9;
      const decimals = miliar >= 100 ? 0 : 1;
      return `${sign}Rp ${formatIdNumber(miliar, decimals)} M`;
    }
    if (abs >= 1e6) {
      const juta = abs / 1e6;
      const decimals = juta >= 100 ? 0 : 1;
      return `${sign}Rp ${formatIdNumber(juta, decimals)} Jt`;
    }
    return `${sign}Rp ${ID_INT_FORMATTER.format(Math.round(abs))}`;
  }

  return `${sign}Rp ${ID_INT_FORMATTER.format(Math.round(abs))}`;
}

/**
 * Compact Rupiah axis/bar label formatter that ALWAYS retains "Rp " prefix and dot (.) thousand separators
 * (e.g. "Rp 4.850 M", "Rp 1.650 M", "Rp 15.890").
 */
export function formatRupiahAxis(amountIdr: number | null | undefined): string {
  return formatRupiah(amountIdr, { compact: true });
}

export function formatCurrencyAmount(
  amountIdr: number,
  currency: SupportedCurrency = "IDR",
  rates: Record<SupportedCurrency, number> = DEFAULT_IDR_PER_UNIT,
  compact = false
): string {
  if (!Number.isFinite(amountIdr)) return "—";

  if (currency === "IDR") {
    return formatRupiah(amountIdr, { compact });
  }

  const rate = rates[currency] || 1;
  const converted = amountIdr / rate;
  const abs = Math.abs(converted);
  const sign = converted < 0 ? "-" : "";
  const sym =
    currency === "USD" ? "$" :
    currency === "EUR" ? "€" :
    currency === "CNY" ? "¥" :
    currency === "JPY" ? "¥" :
    currency === "SGD" ? "S$" : "RM";

  if (compact) {
    if (abs >= 1e9) return `${sign}${sym}${formatIdNumber(abs / 1e9, 2)} M`;
    if (abs >= 1e6) return `${sign}${sym}${formatIdNumber(abs / 1e6, 2)} Jt`;
    if (abs >= 1e3) return `${sign}${sym}${formatIdNumber(abs / 1e3, 1)} Rb`;
    return `${sign}${sym}${formatIdNumber(abs, currency === "JPY" ? 0 : 2)}`;
  }

  return `${sign}${sym}${formatIdNumber(abs, currency === "JPY" ? 0 : 2)}`;
}

/**
 * Formats general numbers using Indonesian locale (dot "." for thousands, comma "," for decimals).
 * Example: 15890 -> "15.890", 2.76 -> "2,76", 1250.5 -> "1.250,50".
 */
export function formatNumber(val: number | null | undefined, decimals = 2): string {
  if (val === null || val === undefined || !Number.isFinite(val)) return "—";
  return formatIdNumber(val, decimals);
}

export function formatSignedNumber(
  val: number | null | undefined,
  decimals = 2,
  suffix = ""
): string {
  if (val === null || val === undefined || !Number.isFinite(val)) return "—";
  const prefix = val > 0 ? "+" : val < 0 ? "-" : "";
  return `${prefix}${formatIdNumber(Math.abs(val), decimals)}${suffix}`;
}

export function formatSignedPct(val: number | null | undefined, decimals = 2): string {
  return formatSignedNumber(val, decimals, "%");
}

export function formatIndicatorValue(
  val: number | null | undefined,
  unit?: string | null,
  decimals?: number
): string {
  if (val === null || val === undefined || !Number.isFinite(val)) return "—";
  const u = (unit ?? "").toUpperCase();
  if (u.includes("IDR")) {
    return formatRupiah(val);
  }
  if (u.includes("%")) {
    return `${formatIdNumber(val, decimals ?? 2)}%`;
  }
  const resolvedDecimals = decimals ?? (Math.abs(val) >= 1000 ? 0 : 2);
  return unit ? `${formatIdNumber(val, resolvedDecimals)} ${unit}` : formatIdNumber(val, resolvedDecimals);
}

export function formatCurrencyIdr(amountIdr: number, compact = false): string {
  return formatRupiah(amountIdr, { compact });
}
