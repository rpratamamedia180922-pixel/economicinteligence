/**
 * Economic Intelligence OS — Binance Financial Terminal Design Token System (v2.2.0)
 * Derived directly from root DESIGN.md (VoltAgent/awesome-design-md `binance` specification).
 * Single source of truth for TypeScript components, Apache ECharts visualizations,
 * flow diagrams, and UI documentation. Mirrors CSS custom properties in src/index.css.
 */

export type UiDensity = "comfortable" | "compact";

export const DESIGN_TOKENS = {
  meta: {
    name: "Binance Financial Terminal System",
    specSource: "DESIGN.md (awesome-design-md / binance)",
    version: "2.2.0",
    theme: "Carbon-Black Trading Terminal (#0B0E11 + #FCD535)",
    principles: [
      "Kontras blok warna datar tanpa efek kabut/aurora: kanvas karbon #0B0E11, kartu #1E2329, dan garis hairline 1px #2B3139 yang tajam",
      "Satu warna aksen tegangan tinggi: Binance Yellow (#FCD535) dengan teks hitam tinta (#181A20) untuk CTA primer, fokus aktif, dan penanda utama",
      "Semantik arah pasar tegas: Trading Up (#0ECB81) untuk ekspansi/surplus dan Trading Down (#F6465D) untuk kontraksi/tekanan risiko",
      "Pemisahan suara tipografi 100% offline: Inter (padanan BinanceNova) untuk teks editorial & IBM Plex Mono (padanan BinancePlex) tabular slashed-zero untuk seluruh angka & nominal Rp bertitik",
    ],
  },
  colors: {
    surface: {
      canvas: "#0B0E11",
      rail: "#12161C",
      card: "#1E2329",
      elevated: "#2B3139",
      inset: "#0B0E11",
      softLight: "#FAFAFA",
    },
    border: {
      subtle: "#232931",
      default: "#2B3139",
      strong: "#474D57",
      accent: "rgba(252, 213, 53, 0.55)",
      emerald: "rgba(14, 203, 129, 0.45)",
    },
    text: {
      onDark: "#FFFFFF",
      primary: "#EAECEF",
      secondary: "#929AA5",
      muted: "#848E9C",
      subtle: "#707A8A",
      onPrimary: "#181A20",
    },
    brand: {
      primary: "#FCD535",
      primaryHover: "#F0B90B",
      primaryDisabled: "#3A3A1F",
      primarySoft: "rgba(252, 213, 53, 0.14)",
      onPrimary: "#181A20",
      accent: "#0ECB81",
      accentSoft: "rgba(14, 203, 129, 0.14)",
    },
    signal: {
      positive: "#0ECB81", // {colors.trading-up}
      negative: "#F6465D", // {colors.trading-down}
      warning: "#FCD535",  // {colors.primary}
      info: "#3B82F6",     // {colors.info}
      turquoise: "#2DBDB6",// {colors.accent-turquoise}
      ai: "#F0B90B",
      neutral: "#848E9C",
    },
    chartPalette: [
      "#FCD535", // Binance Yellow (Primary Series)
      "#0ECB81", // Trading Up Green
      "#3B82F6", // Info / Benchmark Blue
      "#F6465D", // Trading Down Red
      "#2DBDB6", // Smart-Money Turquoise
      "#F0B90B", // Active Bullion Gold
      "#929AA5", // Muted Reference Slate
    ],
  },
  typography: {
    display: '"Inter", "Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    sans: '"Inter", "DM Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    mono: '"IBM Plex Mono", ui-monospace, SFMono-Regular, monospace',
    bundling: "100% Offline via @fontsource (Inter + IBM Plex Mono WOFF2)",
    numeralFeatures: "tabular-nums lining-nums slashed-zero",
    scale: [
      { token: "number-display", label: "KPI & Stat Display", size: "clamp(1.1rem..1.55rem) / 700", family: "IBM Plex Mono (BinancePlex role)" },
      { token: "number-nominal", label: "Nominal Rupiah Penuh", size: "clamp(0.92rem..1.15rem) / 700", family: "IBM Plex Mono (Rp + titik)" },
      { token: "title-lg", label: "Section Display", size: "clamp(1.2rem..1.5rem) / 700", family: "Inter (BinanceNova role)" },
      { token: "body-md", label: "Editorial & UI Copy", size: "0.875rem / 400–500", family: "Inter (line-height 1.5)" },
      { token: "number-sm", label: "Ticker, Table & Delta", size: "0.75rem / 600", family: "IBM Plex Mono" },
    ],
  },
  numberFormat: {
    locale: "id-ID",
    thousandSeparator: ".",
    decimalSeparator: ",",
    currencyPrefix: "Rp ",
    specimens: [
      { label: "Nominal Korporasi Penuh", example: "Rp 4.850.000.000.000", note: "Standar neraca & baseline P&L" },
      { label: "Kurs Valas Spot", example: "Rp 15.890", note: "Tanpa koma ribuan Inggris" },
      { label: "Dampak Negatif / Stress", example: "-Rp 95.000.000.000", note: "Trading Down (#F6465D) + minus di depan Rp" },
      { label: "Label Sumbu Grafik Padat", example: "Rp 4.850 M", note: "Ringkas Miliar (M) + nominal penuh di tooltip" },
      { label: "Persentase & Rasio", example: "2,76% · 1,77x", note: "Koma desimal standar Indonesia" },
    ],
  },
  spacing: {
    comfortable: {
      cardPad: "1.25rem", // 20px–24px trading card rhythm
      gridGap: "1rem",    // 16px 4px-multiple base
      controlMinHeight: "2.5rem", // 40px {component.button-primary} height
    },
    compact: {
      cardPad: "0.85rem",
      gridGap: "0.75rem",
      controlMinHeight: "2.1rem",
    },
  },
  radii: {
    xs: "2px",
    sm: "4px",   // {rounded.sm} inline trading buttons & tags
    md: "6px",   // {rounded.md} primary CTAs & standard inputs
    lg: "8px",   // {rounded.lg} search input, KPI cards, trust badges
    xl: "12px",  // {rounded.xl} elevated containers (markets-table-card, chart-panel)
    pill: "9999px",
  },
  elevation: {
    card: "none", // Flat color-block separation (#1E2329 on #0B0E11 + 1px #2B3139 hairline)
    elevated: "0 8px 24px rgba(0, 0, 0, 0.36)",
    focusRing: "0 0 0 2px rgba(59, 130, 246, 0.55)",
  },
} as const;

export const CHART_THEME_BASE = {
  backgroundColor: "transparent",
  color: [...DESIGN_TOKENS.colors.chartPalette],
  textStyle: {
    color: DESIGN_TOKENS.colors.text.muted,
    fontFamily: DESIGN_TOKENS.typography.sans,
  },
  grid: {
    top: 32,
    left: 52,
    right: 20,
    bottom: 28,
    containLabel: true,
  },
  tooltip: {
    trigger: "axis" as const,
    backgroundColor: "#1E2329",
    borderColor: "#2B3139",
    borderWidth: 1,
    padding: [10, 12],
    textStyle: {
      color: "#EAECEF",
      fontSize: 12,
      fontFamily: DESIGN_TOKENS.typography.sans,
    },
    axisPointer: {
      type: "cross" as const,
      lineStyle: { color: "rgba(252, 213, 53, 0.55)", type: "dashed" as const },
      crossStyle: { color: "rgba(252, 213, 53, 0.4)" },
      label: {
        backgroundColor: "#2B3139",
        borderColor: "#474D57",
        borderWidth: 1,
        color: "#FFFFFF",
        fontFamily: DESIGN_TOKENS.typography.mono,
        fontSize: 11,
      },
    },
  },
};
