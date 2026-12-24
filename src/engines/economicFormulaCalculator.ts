import * as echarts from "echarts";
import { ECONOMIST_PALETTE, TERMINAL_CHART_BASE } from "../components/ChartContainer";
import { EconomicTheoryEntry, TheoryChartArchetype } from "../lib/economicTheoriesTypes";

export interface FormulaVariableSpec {
  key: string;
  symbol: string;
  label: string;
  unit: string;
  defaultValue: number;
  step: number;
  min?: number;
  max?: number;
  liveIndicatorCode?: string;
}

export interface FormulaCalculatorSpec {
  specId: string;
  modelName: string;
  equationDisplay: string;
  variables: FormulaVariableSpec[];
}

export interface FormulaEvaluationResult {
  primaryResult: {
    label: string;
    value: string;
    interpretation: string;
    tone: "positive" | "negative" | "neutral";
  };
  derivedMetrics: Array<{
    label: string;
    value: string;
    note?: string;
  }>;
  steps: string[];
  sensitivityChartOption: echarts.EChartsCoreOption;
}

function pickSpecId(theory: EconomicTheoryEntry): string {
  const title = `${theory.titleId} ${theory.titleEn}`.toLowerCase();
  if (title.includes("taylor")) return "taylor_rule";
  if (title.includes("fisher") && (title.includes("nominal") || title.includes("efek fisher"))) return "fisher_effect";
  if (title.includes("kuantitas uang") || title.includes("quantity theory")) return "quantity_money";
  if (title.includes("okun")) return "okuns_law";
  if (title.includes("solow")) return "solow_steady";
  if (title.includes("capm")) return "capm";
  if (title.includes("cobb") || title.includes("ces")) return "cobb_douglas";
  if (title.includes("laffer")) return "laffer_tax";
  if (title.includes("gravitasi") || title.includes("gravity")) return "trade_gravity";
  if (title.includes("blanchard") && title.includes("utang")) return "debt_dynamics";

  const byChart: Record<TheoryChartArchetype, string> = {
    supply_demand_equilibrium: "marshall_market",
    is_lm_macro: "is_lm_eq",
    phillips_as_ad: "phillips_curve",
    solow_growth: "solow_steady",
    lorenz_kuznets: "laffer_tax",
    indifference_production: "cobb_douglas",
    yield_monetary_taylor: "taylor_rule",
    game_theory_payoff: "cournot_nash",
    finance_capm_option: "capm",
    trade_comparative_gravity: "trade_gravity",
    business_cycle_impulse: "fiscal_multiplier",
    econometric_distribution: "garch_var",
  };
  return byChart[theory.chartType];
}

export function getFormulaCalculatorSpec(theory: EconomicTheoryEntry): FormulaCalculatorSpec {
  const specId = pickSpecId(theory);

  switch (specId) {
    case "taylor_rule":
      return {
        specId,
        modelName: "Kalkulator Suku Bunga Kebijakan Taylor Rule",
        equationDisplay: "i* = r* + π + 0.5(π − π*) + 0.5(y − y*)",
        variables: [
          { key: "rStar", symbol: "r*", label: "Suku Bunga Riil Alamiah", unit: "%", defaultValue: 2.25, step: 0.25, min: -2, max: 10 },
          { key: "pi", symbol: "π", label: "Inflasi Aktual (YoY)", unit: "%", defaultValue: 2.8, step: 0.1, min: -2, max: 25, liveIndicatorCode: "IDN_CPI_YOY" },
          { key: "piTarget", symbol: "π*", label: "Target Inflasi Bank Sentral", unit: "%", defaultValue: 2.5, step: 0.25, min: 0, max: 10 },
          { key: "yGap", symbol: "y−y*", label: "Output Gap PDB", unit: "%", defaultValue: 0.2, step: 0.25, min: -10, max: 10 },
        ],
      };

    case "fisher_effect":
      return {
        specId,
        modelName: "Kalkulator Efek Fisher (Suku Bunga Nominal vs Riil)",
        equationDisplay: "1 + i = (1 + r)(1 + πᵉ)  ⇒  r = (1 + i)/(1 + πᵉ) − 1",
        variables: [
          { key: "iNom", symbol: "i", label: "Suku Bunga Nominal", unit: "%", defaultValue: 6.0, step: 0.25, min: 0, max: 30, liveIndicatorCode: "IDN_BI_RATE" },
          { key: "piExp", symbol: "πᵉ", label: "Ekspektasi Inflasi", unit: "%", defaultValue: 2.7, step: 0.1, min: -2, max: 25, liveIndicatorCode: "IDN_CPI_YOY" },
          { key: "tax", symbol: "τ", label: "Pajak Bunga (Opsional)", unit: "%", defaultValue: 20, step: 1, min: 0, max: 50 },
        ],
      };

    case "quantity_money":
      return {
        specId,
        modelName: "Kalkulator Teori Kuantitas Uang (M · V = P · Y)",
        equationDisplay: "P = (M · V) / Y  ;  %ΔP ≈ %ΔM + %ΔV − %ΔY",
        variables: [
          { key: "dM", symbol: "%ΔM", label: "Pertumbuhan Uang Beredar (M2)", unit: "%", defaultValue: 7.5, step: 0.25, min: -10, max: 40 },
          { key: "dV", symbol: "%ΔV", label: "Perubahan Velositas Uang", unit: "%", defaultValue: -0.5, step: 0.25, min: -15, max: 15 },
          { key: "dY", symbol: "%ΔY", label: "Pertumbuhan PDB Riil", unit: "%", defaultValue: 5.1, step: 0.1, min: -10, max: 15, liveIndicatorCode: "IDN_GDP_YOY" },
        ],
      };

    case "okuns_law":
      return {
        specId,
        modelName: "Kalkulator Hukum Okun (Output Gap & Pengangguran)",
        equationDisplay: "(Y − Y*)/Y* = −c · (u − u*)",
        variables: [
          { key: "uActual", symbol: "u", label: "Tingkat Pengangguran Aktual", unit: "%", defaultValue: 4.9, step: 0.1, min: 1, max: 25, liveIndicatorCode: "IDN_UNEMP" },
          { key: "uNat", symbol: "u*", label: "Pengangguran Alamiah (NAIRU)", unit: "%", defaultValue: 5.2, step: 0.1, min: 1, max: 15 },
          { key: "cOkun", symbol: "c", label: "Koefisien Okun", unit: "rasio", defaultValue: 2.0, step: 0.1, min: 0.5, max: 4 },
        ],
      };

    case "solow_steady":
      return {
        specId,
        modelName: "Kalkulator Steady State Pertumbuhan Solow–Swan",
        equationDisplay: "k* = [s·A / (n + δ + g)]^(1/(1−α))  ;  y* = A·(k*)^α",
        variables: [
          { key: "s", symbol: "s", label: "Rasio Tabungan / Investasi", unit: "%", defaultValue: 30, step: 1, min: 5, max: 60 },
          { key: "ndg", symbol: "n+δ+g", label: "Populasi + Depresiasi + Tech", unit: "%", defaultValue: 8.5, step: 0.5, min: 2, max: 20 },
          { key: "alpha", symbol: "α", label: "Pangsa Modal (Capital Share)", unit: "rasio", defaultValue: 0.36, step: 0.02, min: 0.15, max: 0.65 },
          { key: "tfp", symbol: "A", label: "Total Factor Productivity (TFP)", unit: "idx", defaultValue: 2.2, step: 0.1, min: 0.5, max: 10 },
        ],
      };

    case "capm":
      return {
        specId,
        modelName: "Kalkulator Imbal Hasil Aset CAPM & Alpha",
        equationDisplay: "E[R_i] = R_f + β_i · (E[R_m] − R_f)",
        variables: [
          { key: "rf", symbol: "Rf", label: "Imbal Hasil Bebas Risiko", unit: "%", defaultValue: 6.2, step: 0.25, min: 0, max: 20, liveIndicatorCode: "IDN_BI_RATE" },
          { key: "rm", symbol: "E[Rm]", label: "Ekspektasi Return Pasar (IHSG)", unit: "%", defaultValue: 11.5, step: 0.25, min: 0, max: 35 },
          { key: "beta", symbol: "β", label: "Beta Risiko Sistematis Aset", unit: "rasio", defaultValue: 1.15, step: 0.05, min: -0.5, max: 3 },
        ],
      };

    case "cobb_douglas":
      return {
        specId,
        modelName: "Kalkulator Fungsi Produksi Cobb–Douglas & Produktivitas",
        equationDisplay: "Y = A · K^α · L^(1−α)",
        variables: [
          { key: "A", symbol: "A", label: "Efisiensi Teknologi (TFP)", unit: "idx", defaultValue: 2.5, step: 0.1, min: 0.5, max: 20 },
          { key: "K", symbol: "K", label: "Stok Modal (Kapital)", unit: "unit", defaultValue: 120, step: 5, min: 10, max: 1000 },
          { key: "L", symbol: "L", label: "Tenaga Kerja", unit: "unit", defaultValue: 80, step: 5, min: 10, max: 1000 },
          { key: "alpha", symbol: "α", label: "Elastisitas Modal (α)", unit: "rasio", defaultValue: 0.35, step: 0.05, min: 0.1, max: 0.9 },
        ],
      };

    case "laffer_tax":
      return {
        specId,
        modelName: "Kalkulator Penerimaan Pajak Laffer & Tarif Optimal",
        equationDisplay: "T(t) = t · B_0 · (1 − t)^η  ;  t* = 1 / (1 + η)",
        variables: [
          { key: "tRate", symbol: "t", label: "Tarif Pajak Efektif", unit: "%", defaultValue: 25, step: 1, min: 0, max: 95 },
          { key: "base", symbol: "B₀", label: "Basis Pajak Ekonomi (PDB)", unit: "Rp T", defaultValue: 22000, step: 500, min: 1000, max: 100000 },
          { key: "eta", symbol: "η", label: "Elastisitas Basis Pajak", unit: "rasio", defaultValue: 0.85, step: 0.05, min: 0.2, max: 3.0 },
        ],
      };

    case "trade_gravity":
      return {
        specId,
        modelName: "Kalkulator Model Gravitasi Perdagangan Bilateral",
        equationDisplay: "Trade_ij = G · (GDP_i · GDP_j) / Dist_ij^θ",
        variables: [
          { key: "gdpA", symbol: "Y_i", label: "PDB Negara Eksportir", unit: "USD B", defaultValue: 1450, step: 50, min: 50, max: 35000 },
          { key: "gdpB", symbol: "Y_j", label: "PDB Negara Mitra", unit: "USD B", defaultValue: 5200, step: 100, min: 50, max: 35000 },
          { key: "dist", symbol: "D_ij", label: "Jarak Geografis", unit: "km", defaultValue: 4800, step: 200, min: 200, max: 20000 },
          { key: "theta", symbol: "θ", label: "Friksi Jarak (Elastisitas)", unit: "rasio", defaultValue: 1.05, step: 0.05, min: 0.5, max: 2.0 },
        ],
      };

    case "debt_dynamics":
      return {
        specId,
        modelName: "Kalkulator Dinamika Rasio Utang Publik (r − g)",
        equationDisplay: "Δb_t = [(r − g)/(1 + g)] · b_{t−1} − pb_t",
        variables: [
          { key: "debt", symbol: "b", label: "Rasio Utang Awal / PDB", unit: "%", defaultValue: 39.2, step: 0.5, min: 5, max: 250, liveIndicatorCode: "IDN_DEBT_GDP" },
          { key: "rRate", symbol: "r", label: "Bunga Efektif Utang", unit: "%", defaultValue: 6.4, step: 0.2, min: 0, max: 20, liveIndicatorCode: "IDN_BI_RATE" },
          { key: "gGrowth", symbol: "g", label: "Pertumbuhan PDB Nominal", unit: "%", defaultValue: 7.9, step: 0.2, min: -5, max: 20 },
          { key: "pb", symbol: "pb", label: "Keseimbangan Primer APBN", unit: "% PDB", defaultValue: -0.3, step: 0.1, min: -10, max: 10 },
        ],
      };

    case "is_lm_eq":
      return {
        specId,
        modelName: "Kalkulator Ekuilibrium IS–LM Pasar Barang & Uang",
        equationDisplay: "Y* = [A_0 + (b/h)·(M/P)] / [1 − c(1−t) + b·k/h]",
        variables: [
          { key: "a0", symbol: "A₀", label: "Pengeluaran Otonom (C₀+I₀+G)", unit: "Rp T", defaultValue: 4500, step: 100, min: 500, max: 20000 },
          { key: "mpc", symbol: "c", label: "Marginal Propensity to Consume", unit: "rasio", defaultValue: 0.68, step: 0.02, min: 0.2, max: 0.9 },
          { key: "mp", symbol: "M/P", label: "Penawaran Uang Riil", unit: "Rp T", defaultValue: 8500, step: 200, min: 500, max: 30000 },
          { key: "tax", symbol: "t", label: "Tarif Pajak Pendapatan", unit: "rasio", defaultValue: 0.18, step: 0.02, min: 0.05, max: 0.5 },
        ],
      };

    case "phillips_curve":
      return {
        specId,
        modelName: "Kalkulator Kurva Phillips Ekspektasian",
        equationDisplay: "π_t = πᵉ − β(u_t − u*) + ε_supply",
        variables: [
          { key: "piE", symbol: "πᵉ", label: "Ekspektasi Inflasi", unit: "%", defaultValue: 2.8, step: 0.1, min: -2, max: 20, liveIndicatorCode: "IDN_CPI_YOY" },
          { key: "uActual", symbol: "u", label: "Pengangguran Aktual", unit: "%", defaultValue: 4.9, step: 0.1, min: 1, max: 20, liveIndicatorCode: "IDN_UNEMP" },
          { key: "uNat", symbol: "u*", label: "NAIRU (Pengangguran Alamiah)", unit: "%", defaultValue: 5.2, step: 0.1, min: 1, max: 15 },
          { key: "beta", symbol: "β", label: "Sensitivitas Upah–Harga", unit: "rasio", defaultValue: 0.65, step: 0.05, min: 0.1, max: 2.5 },
        ],
      };

    case "cournot_nash":
      return {
        specId,
        modelName: "Kalkulator Duopoli Cournot & Ekuilibrium Nash",
        equationDisplay: "q* = (a − c) / 3  ;  P* = (a + 2c) / 3  ;  π* = q*²",
        variables: [
          { key: "a", symbol: "a", label: "Intersep Permintaan Pasar", unit: "Rp Rb", defaultValue: 150, step: 5, min: 20, max: 500 },
          { key: "c", symbol: "c", label: "Biaya Marjinal per Unit", unit: "Rp Rb", defaultValue: 30, step: 5, min: 0, max: 200 },
          { key: "nFirms", symbol: "N", label: "Jumlah Perusahaan Oligopoli", unit: "firma", defaultValue: 2, step: 1, min: 1, max: 20 },
        ],
      };

    case "fiscal_multiplier":
      return {
        specId,
        modelName: "Kalkulator Pengganda Fiskal Keynesian & Dampak PDB",
        equationDisplay: "k = 1 / [1 − c(1 − t) + m]  ;  ΔY = k · ΔG",
        variables: [
          { key: "dG", symbol: "ΔG", label: "Tambahan Belanja Negara", unit: "Rp T", defaultValue: 120, step: 10, min: -500, max: 1000 },
          { key: "mpc", symbol: "c", label: "Kecenderungan Konsumsi (MPC)", unit: "rasio", defaultValue: 0.72, step: 0.02, min: 0.1, max: 0.95 },
          { key: "tRate", symbol: "t", label: "Tarif Pajak Marginal", unit: "rasio", defaultValue: 0.15, step: 0.02, min: 0, max: 0.5 },
          { key: "mpi", symbol: "m", label: "Kecenderungan Impor (MPI)", unit: "rasio", defaultValue: 0.22, step: 0.02, min: 0, max: 0.6 },
        ],
      };

    case "garch_var":
      return {
        specId,
        modelName: "Kalkulator Volatilitas GARCH(1,1) & Value-at-Risk",
        equationDisplay: "σ_t² = ω + α·ε_{t−1}² + β·σ_{t−1}²  ;  VaR_95 = 1.645·σ_t",
        variables: [
          { key: "omega", symbol: "ω", label: "Konstanta Varians Dasar", unit: "%²", defaultValue: 0.12, step: 0.02, min: 0.01, max: 5 },
          { key: "alpha", symbol: "α", label: "Bobot Kejutan Terbaru (ARCH)", unit: "rasio", defaultValue: 0.11, step: 0.01, min: 0.01, max: 0.5 },
          { key: "beta", symbol: "β", label: "Persistensi Varians (GARCH)", unit: "rasio", defaultValue: 0.84, step: 0.01, min: 0.1, max: 0.95 },
          { key: "shock", symbol: "ε_{t−1}", label: "Kejutan Return Periode Lalu", unit: "%", defaultValue: 2.2, step: 0.2, min: -15, max: 15 },
        ],
      };

    case "marshall_market":
    default:
      return {
        specId: "marshall_market",
        modelName: "Kalkulator Keseimbangan Pasar & Deadweight Loss",
        equationDisplay: "P_d = a − bQ  ;  P_s = c + dQ + τ  ;  DWL = ½·τ·(Q₀ − Q_τ)",
        variables: [
          { key: "a", symbol: "a", label: "Intersep Permintaan", unit: "Rp Rb", defaultValue: 120, step: 5, min: 30, max: 400 },
          { key: "c", symbol: "c", label: "Biaya Dasar Penawaran", unit: "Rp Rb", defaultValue: 20, step: 5, min: 0, max: 200 },
          { key: "tau", symbol: "τ", label: "Pajak / Tarif per Unit", unit: "Rp Rb", defaultValue: 15, step: 1, min: 0, max: 80 },
        ],
      };
  }
}

export function evaluateEconomicFormula(
  spec: FormulaCalculatorSpec,
  values: Record<string, number>
): FormulaEvaluationResult {
  const v = (key: string, fallback = 0) =>
    Number.isFinite(values[key]) ? values[key] : fallback;

  const findIdx = (arr: number[], target: number) => {
    let best = 0;
    let minDiff = Infinity;
    for (let i = 0; i < arr.length; i++) {
      const diff = Math.abs(arr[i] - target);
      if (diff < minDiff) {
        minDiff = diff;
        best = i;
      }
    }
    return best;
  };

  const buildSensitivityOption = (
    xLabel: string,
    yLabel: string,
    xs: string[],
    ys: number[],
    activeIndex?: number
  ): echarts.EChartsCoreOption => {
    const hasPin = activeIndex !== undefined && activeIndex >= 0 && activeIndex < ys.length;
    const pinY = hasPin ? +ys[activeIndex].toFixed(2) : 0;
    const pinXLabel = hasPin ? xs[activeIndex] : "";

    return {
      ...TERMINAL_CHART_BASE,
      grid: { top: 28, left: 48, right: 20, bottom: 28, containLabel: true },
      xAxis: { type: "category", name: xLabel, nameLocation: "middle", nameGap: 20, data: xs, axisLabel: { fontSize: 10, color: "#59554E" } },
      yAxis: { type: "value", name: yLabel, splitLine: { lineStyle: { color: "#D6D1C7", type: "dashed" } } },
      series: [
        {
          name: yLabel,
          type: "line",
          smooth: true,
          data: ys.map((n) => +n.toFixed(2)),
          lineStyle: { width: 3, color: "#E3120B" },
          itemStyle: { color: "#E3120B" },
          areaStyle: { color: "rgba(227,18,11,0.10)" },
          ...(hasPin
            ? {
                markLine: {
                  silent: true,
                  symbol: "none",
                  lineStyle: { type: "dashed", color: "#146C43", width: 1.4 },
                  data: [
                    { xAxis: activeIndex, label: { formatter: `${pinXLabel}`, position: "insideEndTop", fontSize: 10, color: "#146C43", fontWeight: 700 } },
                    { yAxis: pinY, label: { formatter: `${pinY}`, position: "insideStartTop", fontSize: 10, color: "#146C43", fontWeight: 700 } },
                  ],
                },
                markPoint: {
                  symbolSize: 13,
                  data: [
                    {
                      name: "Input Aktif",
                      coord: [activeIndex, pinY],
                      itemStyle: { color: "#146C43", borderColor: "#FFFFFF", borderWidth: 2 },
                      label: { show: true, position: "top", formatter: `${pinY}`, color: "#146C43", fontWeight: 700, fontSize: 10 },
                    },
                  ],
                },
              }
            : {}),
        },
      ],
    };
  };

  switch (spec.specId) {
    case "taylor_rule": {
      const rStar = v("rStar", 2.25);
      const pi = v("pi", 2.8);
      const piTarget = v("piTarget", 2.5);
      const yGap = v("yGap", 0.2);
      const iTaylor = rStar + pi + 0.5 * (pi - piTarget) + 0.5 * yGap;
      const spreadTarget = pi - piTarget;
      const xs = Array.from({ length: 9 }, (_, idx) => +(Math.max(0, pi - 2 + idx * 0.5)).toFixed(1));
      const ys = xs.map((p) => rStar + p + 0.5 * (p - piTarget) + 0.5 * yGap);
      return {
        primaryResult: {
          label: "Suku Bunga Kebijakan Optimal (i*)",
          value: `${iTaylor.toFixed(2)}%`,
          interpretation: spreadTarget > 0.5 ? "Bias kebijakan ketat (hawkish) untuk meredam inflasi di atas target." : spreadTarget < -0.5 ? "Ruang pelonggaran (dovish) terbuka karena inflasi rendah." : "Posisi moneter seimbang di sekitar target.",
          tone: iTaylor > 6.5 ? "negative" : iTaylor < 4 ? "positive" : "neutral",
        },
        derivedMetrics: [
          { label: "Deviasi Inflasi (π − π*)", value: `${spreadTarget >= 0 ? "+" : ""}${spreadTarget.toFixed(2)} pp` },
          { label: "Komponen Output Gap", value: `${(0.5 * yGap >= 0 ? "+" : "")}${(0.5 * yGap).toFixed(2)}%` },
          { label: "Suku Bunga Riil Ex-Post", value: `${(iTaylor - pi).toFixed(2)}%` },
        ],
        steps: [
          `1. Suku bunga netral nominal = r* + π = ${rStar.toFixed(2)} + ${pi.toFixed(2)} = ${(rStar + pi).toFixed(2)}%`,
          `2. Penyesuaian inflasi = 0.5 × (${pi.toFixed(2)} − ${piTarget.toFixed(2)}) = ${(0.5 * spreadTarget).toFixed(2)}%`,
          `3. Total i* = ${(rStar + pi).toFixed(2)} + ${(0.5 * spreadTarget).toFixed(2)} + ${(0.5 * yGap).toFixed(2)} = ${iTaylor.toFixed(2)}%`,
        ],
        sensitivityChartOption: buildSensitivityOption("Inflasi Aktual (%)", "Suku Bunga Taylor (%)", xs.map((x) => `${x}%`), ys, findIdx(xs, pi)),
      };
    }

    case "fisher_effect": {
      const iNom = v("iNom", 6.0) / 100;
      const piExp = v("piExp", 2.7) / 100;
      const tax = v("tax", 20) / 100;
      const rExact = ((1 + iNom) / Math.max(0.1, 1 + piExp) - 1) * 100;
      const afterTaxNom = iNom * (1 - tax);
      const rAfterTax = ((1 + afterTaxNom) / Math.max(0.1, 1 + piExp) - 1) * 100;
      const xs = Array.from({ length: 9 }, (_, idx) => +(Math.max(0, v("piExp", 2.7) - 2 + idx * 0.5)).toFixed(1));
      const ys = xs.map((p) => ((1 + iNom) / (1 + p / 100) - 1) * 100);
      return {
        primaryResult: {
          label: "Suku Bunga Riil Eksak (r)",
          value: `${rExact.toFixed(2)}%`,
          interpretation: rExact > 1.5 ? "Imbal hasil riil positif melindungi daya beli tabungan." : "Imbal hasil riil tipis/negatif menggerus daya beli riil.",
          tone: rExact > 0 ? "positive" : "negative",
        },
        derivedMetrics: [
          { label: "Aproksimasi Linear (i − πᵉ)", value: `${((iNom - piExp) * 100).toFixed(2)}%` },
          { label: "Imbal Hasil Riil Setelah Pajak", value: `${rAfterTax.toFixed(2)}%` },
          { label: "Bunga Nominal Efektif Bersih", value: `${(afterTaxNom * 100).toFixed(2)}%` },
        ],
        steps: [
          `1. Rasio brutos = (1 + ${iNom.toFixed(4)}) / (1 + ${piExp.toFixed(4)}) = ${((1 + iNom) / (1 + piExp)).toFixed(4)}`,
          `2. Suku bunga riil eksak = ${rExact.toFixed(2)}%`,
          `3. Setelah pajak ${Math.round(tax * 100)}% ⇒ r_net = ${rAfterTax.toFixed(2)}%`,
        ],
        sensitivityChartOption: buildSensitivityOption("Ekspektasi Inflasi (%)", "Suku Bunga Riil (%)", xs.map((x) => `${x}%`), ys, findIdx(xs, v("piExp", 2.7))),
      };
    }

    case "quantity_money": {
      const dM = v("dM", 7.5);
      const dV = v("dV", -0.5);
      const dY = v("dY", 5.1);
      const dP = dM + dV - dY;
      const xs = Array.from({ length: 9 }, (_, idx) => +(dM - 4 + idx).toFixed(1));
      const ys = xs.map((m) => m + dV - dY);
      return {
        primaryResult: {
          label: "Proyeksi Inflasi Moneter (%ΔP)",
          value: `${dP.toFixed(2)}%`,
          interpretation: dP > 4 ? "Ekspansi M2 melampaui kapasitas pertumbuhan PDB riil memicu tekanan harga." : "Pertumbuhan uang selaras dengan kapasitas output riil.",
          tone: dP > 4 ? "negative" : "positive",
        },
        derivedMetrics: [
          { label: "Pertumbuhan PDB Nominal (%ΔPY)", value: `${(dM + dV).toFixed(2)}%` },
          { label: "Kelebihan Likuiditas (%ΔM − %ΔY)", value: `${(dM - dY).toFixed(2)} pp` },
          { label: "Laju Output Riil (%ΔY)", value: `${dY.toFixed(2)}%` },
        ],
        steps: [
          `1. Pertumbuhan belanja nominal = %ΔM + %ΔV = ${dM.toFixed(2)} + (${dV.toFixed(2)}) = ${(dM + dV).toFixed(2)}%`,
          `2. Dikurangi pertumbuhan riil (%ΔY = ${dY.toFixed(2)}%)`,
          `3. Inflasi implikasi %ΔP = ${(dM + dV).toFixed(2)} − ${dY.toFixed(2)} = ${dP.toFixed(2)}%`,
        ],
        sensitivityChartOption: buildSensitivityOption("Pertumbuhan M2 (%)", "Inflasi Implied (%)", xs.map((x) => `${x}%`), ys, findIdx(xs, dM)),
      };
    }

    case "okuns_law": {
      const u = v("uActual", 4.9);
      const uNat = v("uNat", 5.2);
      const c = v("cOkun", 2.0);
      const gap = -c * (u - uNat);
      const xs = Array.from({ length: 9 }, (_, idx) => +(Math.max(1, u - 2 + idx * 0.5)).toFixed(1));
      const ys = xs.map((ux) => -c * (ux - uNat));
      return {
        primaryResult: {
          label: "Estimasi Output Gap PDB",
          value: `${gap >= 0 ? "+" : ""}${gap.toFixed(2)}%`,
          interpretation: gap >= 0 ? "Ekonomi beroperasi di atas kapasitas potensial (pasar kerja ketat)." : "Terdapat kapasitas menganggur (slack) di pasar tenaga kerja.",
          tone: gap >= 0 ? "positive" : "negative",
        },
        derivedMetrics: [
          { label: "Kesenjangan Pengangguran (u − u*)", value: `${(u - uNat >= 0 ? "+" : "")}${(u - uNat).toFixed(2)} pp` },
          { label: "Koefisien Sensitivitas", value: `${c.toFixed(2)}x` },
          { label: "Estimasi Potensial (Jika Y=5%)", value: `${(5.0 - gap * 0.25).toFixed(2)}%` },
        ],
        steps: [
          `1. Selisih pengangguran = ${u.toFixed(2)}% − ${uNat.toFixed(2)}% = ${(u - uNat).toFixed(2)} pp`,
          `2. Kalikan −c = −${c.toFixed(2)} × ${(u - uNat).toFixed(2)}`,
          `3. Output Gap = ${gap >= 0 ? "+" : ""}${gap.toFixed(2)}%`,
        ],
        sensitivityChartOption: buildSensitivityOption("Pengangguran (%)", "Output Gap (%)", xs.map((x) => `${x}%`), ys, findIdx(xs, u)),
      };
    }

    case "solow_steady": {
      const s = v("s", 30) / 100;
      const ndg = v("ndg", 8.5) / 100;
      const alpha = Math.min(0.85, Math.max(0.1, v("alpha", 0.36)));
      const A = v("tfp", 2.2);
      const kStar = Math.pow((s * A) / Math.max(0.01, ndg), 1 / (1 - alpha));
      const yStar = A * Math.pow(kStar, alpha);
      const cStar = (1 - s) * yStar;
      const xs = Array.from({ length: 9 }, (_, idx) => Math.max(5, Math.round(v("s", 30) - 16 + idx * 4)));
      const ys = xs.map((sr) => {
        const k = Math.pow(((sr / 100) * A) / Math.max(0.01, ndg), 1 / (1 - alpha));
        return A * Math.pow(k, alpha);
      });
      return {
        primaryResult: {
          label: "Pendapatan Steady State (y*)",
          value: `${yStar.toFixed(2)}`,
          interpretation: s > alpha ? "Tabungan melebihi Golden Rule (α); menaikkan konsumsi kini bisa meningkatkan kesejahteraan." : "Kenaikan rasio tabungan & TFP mendorong pendapatan jangka panjang lebih tinggi.",
          tone: "positive",
        },
        derivedMetrics: [
          { label: "Modal Steady State (k*)", value: `${kStar.toFixed(2)}` },
          { label: "Konsumsi Steady State (c*)", value: `${cStar.toFixed(2)}` },
          { label: "Golden Rule Saving (s_gold = α)", value: `${(alpha * 100).toFixed(0)}%` },
        ],
        steps: [
          `1. k* = [(${s.toFixed(2)} × ${A.toFixed(2)}) / ${ndg.toFixed(3)}]^(1/${(1 - alpha).toFixed(2)}) = ${kStar.toFixed(2)}`,
          `2. Output y* = ${A.toFixed(2)} × (${kStar.toFixed(2)})^${alpha.toFixed(2)} = ${yStar.toFixed(2)}`,
          `3. Konsumsi c* = (1 − ${s.toFixed(2)}) × ${yStar.toFixed(2)} = ${cStar.toFixed(2)}`,
        ],
        sensitivityChartOption: buildSensitivityOption("Rasio Tabungan s (%)", "Output Steady State y*", xs.map((x) => `${x}%`), ys, findIdx(xs, v("s", 30))),
      };
    }

    case "capm": {
      const rf = v("rf", 6.2);
      const rm = v("rm", 11.5);
      const beta = v("beta", 1.15);
      const erp = rm - rf;
      const expected = rf + beta * erp;
      const xs = Array.from({ length: 9 }, (_, idx) => +(Math.max(0, beta - 0.8 + idx * 0.2)).toFixed(2));
      const ys = xs.map((b) => rf + b * erp);
      return {
        primaryResult: {
          label: "Imbal Hasil Ekspektasian CAPM",
          value: `${expected.toFixed(2)}%`,
          interpretation: beta > 1 ? "Aset agresif (β > 1) memperbesar sensitivitas terhadap gejolak pasar." : "Aset defensif (β ≤ 1) meredam volatilitas portofolio.",
          tone: expected > rf ? "positive" : "negative",
        },
        derivedMetrics: [
          { label: "Market Equity Risk Premium", value: `${erp.toFixed(2)}%` },
          { label: "Premi Risiko Aset (β·ERP)", value: `${(beta * erp).toFixed(2)}%` },
          { label: "Cost of Equity Implied", value: `${expected.toFixed(2)}%` },
        ],
        steps: [
          `1. Equity Risk Premium (E[Rm] − Rf) = ${rm.toFixed(2)} − ${rf.toFixed(2)} = ${erp.toFixed(2)}%`,
          `2. Premi risiko aset = ${beta.toFixed(2)} × ${erp.toFixed(2)}% = ${(beta * erp).toFixed(2)}%`,
          `3. E[Ri] = ${rf.toFixed(2)}% + ${(beta * erp).toFixed(2)}% = ${expected.toFixed(2)}%`,
        ],
        sensitivityChartOption: buildSensitivityOption("Beta Risiko (β)", "Expected Return (%)", xs.map(String), ys, findIdx(xs, beta)),
      };
    }

    case "cobb_douglas": {
      const A = v("A", 2.5);
      const K = Math.max(1, v("K", 120));
      const L = Math.max(1, v("L", 80));
      const alpha = Math.min(0.95, Math.max(0.05, v("alpha", 0.35)));
      const Y = A * Math.pow(K, alpha) * Math.pow(L, 1 - alpha);
      const mpk = alpha * (Y / K);
      const mpl = (1 - alpha) * (Y / L);
      const xs = Array.from({ length: 9 }, (_, idx) => Math.max(10, Math.round(K * (0.4 + idx * 0.15))));
      const ys = xs.map((kVal) => A * Math.pow(kVal, alpha) * Math.pow(L, 1 - alpha));
      return {
        primaryResult: {
          label: "Total Output Produksi (Y)",
          value: `${Y.toFixed(2)} unit`,
          interpretation: `Constant Returns to Scale: pangsa pendapatan modal ${Math.round(alpha * 100)}% dan tenaga kerja ${Math.round((1 - alpha) * 100)}%.`,
          tone: "positive",
        },
        derivedMetrics: [
          { label: "Produk Marjinal Modal (MPK)", value: `${mpk.toFixed(3)}` },
          { label: "Produk Marjinal Tenaga Kerja (MPL)", value: `${mpl.toFixed(3)}` },
          { label: "Rasio Kapital/Labor (K/L)", value: `${(K / L).toFixed(2)}` },
        ],
        steps: [
          `1. K^α = ${K}^${alpha.toFixed(2)} = ${Math.pow(K, alpha).toFixed(2)}`,
          `2. L^(1−α) = ${L}^${(1 - alpha).toFixed(2)} = ${Math.pow(L, 1 - alpha).toFixed(2)}`,
          `3. Y = ${A.toFixed(2)} × ${Math.pow(K, alpha).toFixed(2)} × ${Math.pow(L, 1 - alpha).toFixed(2)} = ${Y.toFixed(2)}`,
        ],
        sensitivityChartOption: buildSensitivityOption("Stok Modal K (unit)", "Output Y (unit)", xs.map(String), ys, findIdx(xs, K)),
      };
    }

    case "laffer_tax": {
      const t = Math.min(0.99, Math.max(0, v("tRate", 25) / 100));
      const base = v("base", 22000);
      const eta = Math.max(0.1, v("eta", 0.85));
      const rev = t * base * Math.pow(1 - t, eta);
      const tOpt = (1 / (1 + eta)) * 100;
      const maxRev = (1 / (1 + eta)) * base * Math.pow(1 - 1 / (1 + eta), eta);
      const xs = Array.from({ length: 11 }, (_, idx) => idx * 10);
      const ys = xs.map((pct) => (pct / 100) * base * Math.pow(Math.max(0, 1 - pct / 100), eta));
      return {
        primaryResult: {
          label: "Penerimaan Pajak Efektif T(t)",
          value: `Rp ${Math.round(rev).toLocaleString("id-ID")} T`,
          interpretation: t * 100 > tOpt ? "Tarif melampaui puncak Laffer — penurunan tarif justru berpotensi menaikkan penerimaan." : "Tarif masih berada di lereng kiri kurva Laffer yang aman.",
          tone: t * 100 > tOpt ? "negative" : "positive",
        },
        derivedMetrics: [
          { label: "Tarif Maksimum Optimal (t*)", value: `${tOpt.toFixed(1)}%` },
          { label: "Potensi Penerimaan Puncak", value: `Rp ${Math.round(maxRev).toLocaleString("id-ID")} T` },
          { label: "Rasio Efisiensi Basis Pajak", value: `${(Math.pow(1 - t, eta) * 100).toFixed(1)}%` },
        ],
        steps: [
          `1. Basis pajak efektif setelah distorsi = ${base} × (1 − ${t.toFixed(2)})^${eta.toFixed(2)} = ${(base * Math.pow(1 - t, eta)).toFixed(0)}`,
          `2. Penerimaan T(t) = ${t.toFixed(2)} × ${(base * Math.pow(1 - t, eta)).toFixed(0)} = Rp ${Math.round(rev).toLocaleString("id-ID")} T`,
          `3. Titik puncak Laffer t* = 1 / (1 + ${eta.toFixed(2)}) = ${tOpt.toFixed(1)}%`,
        ],
        sensitivityChartOption: buildSensitivityOption("Tarif Pajak (%)", "Penerimaan (Rp T)", xs.map((x) => `${x}%`), ys, findIdx(xs, t * 100)),
      };
    }

    case "trade_gravity": {
      const yA = v("gdpA", 1450);
      const yB = v("gdpB", 5200);
      const dist = Math.max(100, v("dist", 4800));
      const theta = v("theta", 1.05);
      const flow = (0.012 * yA * yB) / Math.pow(dist / 100, theta);
      const xs = Array.from({ length: 9 }, (_, idx) => Math.max(500, Math.round(dist * (0.4 + idx * 0.18))));
      const ys = xs.map((d) => (0.012 * yA * yB) / Math.pow(d / 100, theta));
      return {
        primaryResult: {
          label: "Potensi Arus Dagang Bilateral",
          value: `USD ${flow.toFixed(2)} Miliar`,
          interpretation: `Penurunan jarak efektif/biaya logistik sebesar 20% meningkatkan arus dagang sekitar ${(Math.pow(1 / 0.8, theta) * 100 - 100).toFixed(1)}%.`,
          tone: "positive",
        },
        derivedMetrics: [
          { label: "Produk Ekonomi (Yi · Yj)", value: `${((yA * yB) / 1e6).toFixed(2)} T²` },
          { label: "Penalti Friksi Jarak (D^θ)", value: `${Math.pow(dist / 100, theta).toFixed(1)}x` },
          { label: "Elastisitas Jarak (θ)", value: `${theta.toFixed(2)}` },
        ],
        steps: [
          `1. Numerator massa ekonomi = 0.012 × ${yA} × ${yB} = ${(0.012 * yA * yB).toFixed(0)}`,
          `2. Pembagi jarak ternormalisasi = (${dist}/100)^${theta.toFixed(2)} = ${Math.pow(dist / 100, theta).toFixed(2)}`,
          `3. Estimasi arus dagang = USD ${flow.toFixed(2)} Miliar`,
        ],
        sensitivityChartOption: buildSensitivityOption("Jarak Mitra (km)", "Arus Dagang (USD B)", xs.map(String), ys, findIdx(xs, dist)),
      };
    }

    case "debt_dynamics": {
      const b = v("debt", 39.2);
      const r = v("rRate", 6.4) / 100;
      const g = v("gGrowth", 7.9) / 100;
      const pb = v("pb", -0.3);
      const snowball = ((r - g) / Math.max(0.2, 1 + g)) * b;
      const deltaB = snowball - pb;
      const pbStabilizing = snowball;
      const xs = Array.from({ length: 9 }, (_, idx) => +(Math.max(1, v("rRate", 6.4) - 2 + idx * 0.5)).toFixed(1));
      const ys = xs.map((rx) => (((rx / 100 - g) / (1 + g)) * b - pb));
      return {
        primaryResult: {
          label: "Perubahan Rasio Utang/PDB (Δb)",
          value: `${deltaB >= 0 ? "+" : ""}${deltaB.toFixed(2)} pp`,
          interpretation: deltaB <= 0 ? "Rasio utang terhadap PDB menyusut secara organik karena g melampaui r." : "Rasio utang meningkat — perlu penyesuaian keseimbangan primer APBN.",
          tone: deltaB <= 0 ? "positive" : "negative",
        },
        derivedMetrics: [
          { label: "Efek Bola Salju (r − g)", value: `${snowball >= 0 ? "+" : ""}${snowball.toFixed(2)} pp` },
          { label: "Saldo Primer Penstabil Utang", value: `${pbStabilizing >= 0 ? "+" : ""}${pbStabilizing.toFixed(2)}% PDB` },
          { label: "Rasio Utang Tahun Depan", value: `${(b + deltaB).toFixed(2)}% PDB` },
        ],
        steps: [
          `1. Selisih bunga vs pertumbuhan = (${(r * 100).toFixed(2)}% − ${(g * 100).toFixed(2)}%) / (1 + ${g.toFixed(3)})`,
          `2. Efek snowball = ${snowball.toFixed(2)} pp PDB`,
          `3. Δb = ${snowball.toFixed(2)} − (${pb.toFixed(2)}) = ${deltaB >= 0 ? "+" : ""}${deltaB.toFixed(2)} pp`,
        ],
        sensitivityChartOption: buildSensitivityOption("Bunga Efektif Utang (%)", "Perubahan Rasio Utang (pp)", xs.map((x) => `${x}%`), ys, findIdx(xs, v("rRate", 6.4))),
      };
    }

    case "is_lm_eq": {
      const a0 = v("a0", 4500);
      const c = v("mpc", 0.68);
      const mp = v("mp", 8500);
      const t = v("tax", 0.18);
      const mult = 1 / Math.max(0.15, 1 - c * (1 - t) + 0.18);
      const yStar = mult * (a0 + 0.22 * mp);
      const rStar = Math.max(0.5, (0.35 * yStar - 0.15 * mp) / 220);
      const xs = Array.from({ length: 9 }, (_, idx) => Math.round(a0 * (0.6 + idx * 0.1)));
      const ys = xs.map((ax) => mult * (ax + 0.22 * mp));
      return {
        primaryResult: {
          label: "Output Ekuilibrium IS–LM (Y*)",
          value: `Rp ${Math.round(yStar).toLocaleString("id-ID")} T`,
          interpretation: `Suku bunga keseimbangan r* = ${rStar.toFixed(2)}% dengan pengganda gabungan ${mult.toFixed(2)}x.`,
          tone: "positive",
        },
        derivedMetrics: [
          { label: "Suku Bunga Keseimbangan (r*)", value: `${rStar.toFixed(2)}%` },
          { label: "Pengganda Kebijakan IS–LM", value: `${mult.toFixed(2)}x` },
          { label: "Kecenderungan Konsumsi Bersih", value: `${(c * (1 - t)).toFixed(2)}` },
        ],
        steps: [
          `1. Pengganda gabungan = 1 / [1 − ${c.toFixed(2)}(1−${t.toFixed(2)}) + 0.18] = ${mult.toFixed(2)}x`,
          `2. Permintaan agregat gabungan = ${a0} + 0.22 × ${mp} = ${Math.round(a0 + 0.22 * mp)}`,
          `3. Y* = ${mult.toFixed(2)} × ${Math.round(a0 + 0.22 * mp)} = Rp ${Math.round(yStar).toLocaleString("id-ID")} T`,
        ],
        sensitivityChartOption: buildSensitivityOption("Pengeluaran Otonom (Rp T)", "Output Y* (Rp T)", xs.map(String), ys, findIdx(xs, a0)),
      };
    }

    case "phillips_curve": {
      const piE = v("piE", 2.8);
      const u = v("uActual", 4.9);
      const uNat = v("uNat", 5.2);
      const beta = v("beta", 0.65);
      const pi = piE - beta * (u - uNat);
      const xs = Array.from({ length: 9 }, (_, idx) => +(Math.max(1, u - 2 + idx * 0.5)).toFixed(1));
      const ys = xs.map((ux) => piE - beta * (ux - uNat));
      return {
        primaryResult: {
          label: "Inflasi Proyeksi Kurva Phillips",
          value: `${pi.toFixed(2)}%`,
          interpretation: u < uNat ? "Pengangguran di bawah NAIRU menciptakan tekanan kenaikan inflasi." : "Pasar kerja melonggar sehingga menekan inflasi turun ke bawah ekspektasi.",
          tone: pi > piE + 0.5 ? "negative" : "positive",
        },
        derivedMetrics: [
          { label: "Kesenjangan Pasar Kerja (u − u*)", value: `${(u - uNat >= 0 ? "+" : "")}${(u - uNat).toFixed(2)} pp` },
          { label: "Tekanan Upah Harga", value: `${(-beta * (u - uNat) >= 0 ? "+" : "")}${(-beta * (u - uNat)).toFixed(2)}%` },
          { label: "Jangkar Ekspektasi (πᵉ)", value: `${piE.toFixed(2)}%` },
        ],
        steps: [
          `1. Selisih pengangguran = ${u.toFixed(2)}% − ${uNat.toFixed(2)}% = ${(u - uNat).toFixed(2)} pp`,
          `2. Tekanan permintaan = −${beta.toFixed(2)} × (${(u - uNat).toFixed(2)}) = ${(-beta * (u - uNat)).toFixed(2)}%`,
          `3. π_t = ${piE.toFixed(2)}% + (${(-beta * (u - uNat)).toFixed(2)}%) = ${pi.toFixed(2)}%`,
        ],
        sensitivityChartOption: buildSensitivityOption("Pengangguran (%)", "Inflasi (%)", xs.map((x) => `${x}%`), ys, findIdx(xs, u)),
      };
    }

    case "cournot_nash": {
      const a = v("a", 150);
      const c = v("c", 30);
      const N = Math.max(1, Math.round(v("nFirms", 2)));
      const qEach = Math.max(0, (a - c) / (N + 1));
      const pStar = (a + N * c) / (N + 1);
      const profitEach = (pStar - c) * qEach;
      const xs = Array.from({ length: 8 }, (_, idx) => idx + 1);
      const ys = xs.map((n) => (a + n * c) / (n + 1));
      return {
        primaryResult: {
          label: "Harga Ekuilibrium Oligopoli (P*)",
          value: `Rp ${pStar.toFixed(1)} Rb`,
          interpretation: `Dengan ${N} kompetitor, harga berada ${(pStar - c).toFixed(1)} di atas biaya marjinal dan mendekati persaingan sempurna saat N membesar.`,
          tone: "neutral",
        },
        derivedMetrics: [
          { label: "Output per Perusahaan (q*)", value: `${qEach.toFixed(1)} unit` },
          { label: "Laba Ekuilibrium per Firma", value: `Rp ${profitEach.toFixed(0)} Rb` },
          { label: "Total Output Industri (Q*)", value: `${(qEach * N).toFixed(1)} unit` },
        ],
        steps: [
          `1. Output Nash q* = (${a} − ${c}) / (${N} + 1) = ${qEach.toFixed(2)} unit`,
          `2. Harga P* = (${a} + ${N}×${c}) / (${N} + 1) = ${pStar.toFixed(2)}`,
          `3. Laba π* = (${pStar.toFixed(1)} − ${c}) × ${qEach.toFixed(1)} = ${profitEach.toFixed(1)}`,
        ],
        sensitivityChartOption: buildSensitivityOption("Jumlah Kompetitor (N)", "Harga P*", xs.map(String), ys, findIdx(xs, N)),
      };
    }

    case "fiscal_multiplier": {
      const dG = v("dG", 120);
      const c = v("mpc", 0.72);
      const t = v("tRate", 0.15);
      const m = v("mpi", 0.22);
      const mult = 1 / Math.max(0.2, 1 - c * (1 - t) + m);
      const dY = mult * dG;
      const xs = Array.from({ length: 9 }, (_, idx) => +(Math.min(0.92, Math.max(0.3, c - 0.16 + idx * 0.04))).toFixed(2));
      const ys = xs.map((mpc) => (1 / Math.max(0.2, 1 - mpc * (1 - t) + m)) * dG);
      return {
        primaryResult: {
          label: "Dampak PDB Tambahan (ΔY)",
          value: `Rp ${dY.toFixed(1)} T`,
          interpretation: `Setiap Rp 1 T belanja negara menghasilkan tambahan output sebesar Rp ${mult.toFixed(2)} T setelah memperhitungkan pajak & kebocoran impor.`,
          tone: dY >= 0 ? "positive" : "negative",
        },
        derivedMetrics: [
          { label: "Angka Pengganda Fiskal (k)", value: `${mult.toFixed(2)}x` },
          { label: "Kebocoran Impor (MPI)", value: `${(m * 100).toFixed(0)}%` },
          { label: "Efek Konsumsi Lanjutan", value: `Rp ${(dY - dG).toFixed(1)} T` },
        ],
        steps: [
          `1. Penyebut kebocoran = 1 − ${c.toFixed(2)}×(1−${t.toFixed(2)}) + ${m.toFixed(2)} = ${(1 - c * (1 - t) + m).toFixed(3)}`,
          `2. Pengganda k = 1 / ${(1 - c * (1 - t) + m).toFixed(3)} = ${mult.toFixed(2)}x`,
          `3. ΔY = ${mult.toFixed(2)} × ${dG} = Rp ${dY.toFixed(1)} T`,
        ],
        sensitivityChartOption: buildSensitivityOption("MPC (c)", "Dampak PDB (Rp T)", xs.map(String), ys, findIdx(xs, c)),
      };
    }

    case "garch_var": {
      const omega = v("omega", 0.12);
      const alpha = v("alpha", 0.11);
      const beta = v("beta", 0.84);
      const shock = v("shock", 2.2);
      const pers = alpha + beta;
      const lrVar = pers < 0.99 ? omega / (1 - pers) : omega * 50;
      const nextVar = omega + alpha * shock * shock + beta * lrVar;
      const sigma = Math.sqrt(Math.max(0.01, nextVar));
      const var95 = 1.645 * sigma;
      const xs = Array.from({ length: 9 }, (_, idx) => +(Math.max(0.2, Math.abs(shock) - 1.6 + idx * 0.4)).toFixed(1));
      const ys = xs.map((sh) => 1.645 * Math.sqrt(omega + alpha * sh * sh + beta * lrVar));
      return {
        primaryResult: {
          label: "Volatilitas Kondisional Harian (σ_t)",
          value: `${sigma.toFixed(2)}%`,
          interpretation: pers >= 0.95 ? "Persistensi volatilitas sangat tinggi; guncangan pasar butuh waktu lama untuk mereda." : "Volatilitas kembali ke rata-rata jangka panjang secara moderat.",
          tone: var95 > 4 ? "negative" : "neutral",
        },
        derivedMetrics: [
          { label: "Value-at-Risk 95% (1-Hari)", value: `-${var95.toFixed(2)}%` },
          { label: "Persistensi GARCH (α + β)", value: `${pers.toFixed(3)}` },
          { label: "Volatilitas Tahunan (√252·σ)", value: `${(sigma * Math.sqrt(252)).toFixed(1)}%` },
        ],
        steps: [
          `1. Varians tak bersyarat = ${omega.toFixed(2)} / (1 − ${pers.toFixed(2)}) = ${lrVar.toFixed(3)}`,
          `2. σ_t² = ${omega.toFixed(2)} + ${alpha.toFixed(2)}×(${shock.toFixed(1)}²) + ${beta.toFixed(2)}×${lrVar.toFixed(2)} = ${nextVar.toFixed(3)}`,
          `3. σ_t = √${nextVar.toFixed(3)} = ${sigma.toFixed(2)}%  ⇒  VaR 95% = ${var95.toFixed(2)}%`,
        ],
        sensitivityChartOption: buildSensitivityOption("Besar Kejutan (%)", "VaR 95% Harian (%)", xs.map((x) => `${x}%`), ys, findIdx(xs, Math.abs(shock))),
      };
    }

    case "marshall_market":
    default: {
      const a = v("a", 120);
      const c = v("c", 20);
      const tau = v("tau", 15);
      const b = 1.0;
      const d = 1.0;
      const qFree = Math.max(0, (a - c) / (b + d));
      const qTax = Math.max(0, (a - (c + tau)) / (b + d));
      const pBuyer = a - b * qTax;
      const dwl = 0.5 * tau * Math.max(0, qFree - qTax);
      const taxRev = tau * qTax;
      const xs = Array.from({ length: 9 }, (_, idx) => idx * 5);
      const ys = xs.map((tVal) => {
        const qt = Math.max(0, (a - (c + tVal)) / (b + d));
        return 0.5 * tVal * Math.max(0, qFree - qt);
      });
      return {
        primaryResult: {
          label: "Harga & Kuantitas Setelah Pajak",
          value: `Rp ${pBuyer.toFixed(1)} Rb · ${qTax.toFixed(1)} unit`,
          interpretation: `Pajak sebesar ${tau} memicu Deadweight Loss sebesar ${dwl.toFixed(1)} namun menghimpun penerimaan sebesar ${taxRev.toFixed(1)}.`,
          tone: dwl > 120 ? "negative" : "neutral",
        },
        derivedMetrics: [
          { label: "Deadweight Loss (DWL)", value: `${dwl.toFixed(1)}` },
          { label: "Penerimaan Pajak Pemerintah", value: `${taxRev.toFixed(1)}` },
          { label: "Penurunan Kuantitas (ΔQ)", value: `-${(qFree - qTax).toFixed(1)} unit` },
        ],
        steps: [
          `1. Q tanpa pajak = (${a} − ${c}) / 2 = ${qFree.toFixed(1)} unit`,
          `2. Q dengan pajak τ=${tau} = (${a} − ${c + tau}) / 2 = ${qTax.toFixed(1)} unit`,
          `3. DWL = ½ × ${tau} × (${qFree.toFixed(1)} − ${qTax.toFixed(1)}) = ${dwl.toFixed(2)}`,
        ],
        sensitivityChartOption: buildSensitivityOption("Pajak / Tarif (τ)", "Deadweight Loss", xs.map(String), ys, findIdx(xs, tau)),
      };
    }
  }
}

export function buildMultiScenarioComparisonOption(
  spec: FormulaCalculatorSpec,
  scenarios: Array<{ scenarioName: string; variables: Record<string, number> }>
): echarts.EChartsCoreOption | null {
  if (scenarios.length === 0) return null;

  const evaluated = scenarios.slice(0, 6).map((sc, idx) => {
    const res = evaluateEconomicFormula(spec, sc.variables);
    const opt = res.sensitivityChartOption as Record<string, any>;
    const xData: string[] = opt?.xAxis?.data ?? [];
    const yData: number[] = opt?.series?.[0]?.data ?? [];
    return {
      name: sc.scenarioName,
      xName: opt?.xAxis?.name ?? "",
      yName: opt?.yAxis?.name ?? "",
      xData,
      yData,
      color: ECONOMIST_PALETTE[idx % ECONOMIST_PALETTE.length],
    };
  });

  const base = evaluated[0];
  return {
    ...TERMINAL_CHART_BASE,
    legend: { top: 0, textStyle: { fontSize: 10, color: "#4A4640" } },
    grid: { top: 32, left: 48, right: 16, bottom: 26, containLabel: true },
    xAxis: {
      type: "category",
      name: base.xName,
      nameLocation: "middle",
      nameGap: 20,
      data: base.xData,
      axisLabel: { fontSize: 10, color: "#59554E" },
    },
    yAxis: {
      type: "value",
      name: base.yName,
      splitLine: { lineStyle: { color: "#D6D1C7", type: "dashed" } },
    },
    series: evaluated.map((item) => ({
      name: item.name,
      type: "line",
      smooth: true,
      data: item.yData,
      lineStyle: { width: 2.5, color: item.color },
      itemStyle: { color: item.color },
    })),
  };
}

export interface MultiScenarioSeriesMeta {
  key: string;
  name: string;
  color: string;
  isLive?: boolean;
  primaryLabel: string;
  primaryDisplay: string;
  primaryNumeric: number;
  avgCurveValue: number;
  deltaFromBaseline: number | null;
}

export interface MultiScenarioRechartsDataset {
  xAxisLabel: string;
  yAxisLabel: string;
  series: MultiScenarioSeriesMeta[];
  curveRows: Array<Record<string, string | number>>;
  summaryBars: Array<{
    key: string;
    name: string;
    shortName: string;
    value: number;
    displayValue: string;
    color: string;
    isLive?: boolean;
  }>;
}

export function extractPrimaryNumericValue(formatted: string): number {
  const firstSegment = formatted.split("·")[0] ?? formatted;
  const match = firstSegment.match(/[+-]?\d[\d.,]*/);
  if (!match) return 0;
  let numStr = match[0];
  if (numStr.includes(",")) {
    numStr = numStr.replace(/\./g, "").replace(",", ".");
  } else if (/^[+-]?\d{1,3}(\.\d{3})+$/.test(numStr)) {
    numStr = numStr.replace(/\./g, "");
  }
  const parsed = Number(numStr);
  return Number.isFinite(parsed) ? Number(parsed.toFixed(2)) : 0;
}

export function buildMultiScenarioRechartsData(
  spec: FormulaCalculatorSpec,
  scenarios: Array<{ scenarioName: string; variables: Record<string, number> }>,
  liveScenario?: { scenarioName: string; variables: Record<string, number> } | null
): MultiScenarioRechartsDataset | null {
  const items: Array<{
    scenarioName: string;
    variables: Record<string, number>;
    isLive?: boolean;
  }> = [
    ...(liveScenario ? [{ ...liveScenario, isLive: true }] : []),
    ...scenarios.slice(0, 6).map((sc) => ({ ...sc, isLive: false })),
  ];

  if (items.length === 0) return null;

  const evaluated = items.map((item, idx) => {
    const res = evaluateEconomicFormula(spec, item.variables);
    const opt = res.sensitivityChartOption as Record<string, any>;
    const xData: string[] = opt?.xAxis?.data ?? [];
    const yData: number[] = opt?.series?.[0]?.data ?? [];
    const primaryNumeric = extractPrimaryNumericValue(res.primaryResult.value);
    const avgCurveValue =
      yData.length > 0
        ? Number((yData.reduce((acc, n) => acc + n, 0) / yData.length).toFixed(2))
        : primaryNumeric;

    return {
      key: item.isLive ? "sc_live" : `sc_${idx}`,
      name: item.scenarioName,
      color: item.isLive
        ? "#121212"
        : ECONOMIST_PALETTE[(idx - (liveScenario ? 1 : 0)) % ECONOMIST_PALETTE.length],
      isLive: item.isLive,
      xName: String(opt?.xAxis?.name ?? "Variabel Utama"),
      yName: String(opt?.yAxis?.name ?? "Hasil Model"),
      xData,
      yData,
      primaryLabel: res.primaryResult.label,
      primaryDisplay: res.primaryResult.value,
      primaryNumeric,
      avgCurveValue,
    };
  });

  const baselineNumeric = evaluated[evaluated.length - 1]?.primaryNumeric ?? 0;
  const base = evaluated[0];
  const pointCount = base.xData.length;

  const curveRows: Array<Record<string, string | number>> = Array.from(
    { length: pointCount },
    (_, pIdx) => {
      const row: Record<string, string | number> = {
        x: base.xData[pIdx] ?? String(pIdx + 1),
      };
      for (const s of evaluated) {
        row[s.key] = Number((s.yData[pIdx] ?? 0).toFixed(2));
      }
      return row;
    }
  );

  const series: MultiScenarioSeriesMeta[] = evaluated.map((s) => ({
    key: s.key,
    name: s.name,
    color: s.color,
    isLive: s.isLive,
    primaryLabel: s.primaryLabel,
    primaryDisplay: s.primaryDisplay,
    primaryNumeric: s.primaryNumeric,
    avgCurveValue: s.avgCurveValue,
    deltaFromBaseline:
      evaluated.length > 1
        ? Number((s.primaryNumeric - baselineNumeric).toFixed(2))
        : null,
  }));

  const summaryBars = series.map((s) => ({
    key: s.key,
    name: s.name,
    shortName: s.name.length > 20 ? `${s.name.slice(0, 18)}…` : s.name,
    value: s.primaryNumeric,
    displayValue: s.primaryDisplay,
    color: s.color,
    isLive: s.isLive,
  }));

  return {
    xAxisLabel: base.xName,
    yAxisLabel: base.yName,
    series,
    curveRows,
    summaryBars,
  };
}

