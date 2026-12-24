import * as echarts from "echarts";
import { TERMINAL_CHART_BASE } from "../components/ChartContainer";
import { TheoryChartArchetype } from "../lib/economicTheoriesTypes";

export interface TheorySliderSpec {
  key: "p1" | "p2" | "p3";
  label: string;
  unit: string;
}

export interface TheoryExperimentPreset {
  label: string;
  description: string;
  p1: number;
  p2: number;
  p3: number;
}

export interface TheoryExplorableExplanation {
  headline: string;
  causalNarrative: string;
  regimeTag: string;
  regimeTone: "neutral" | "positive" | "negative";
}

export interface TheoryChartOutput {
  option: echarts.EChartsCoreOption;
  kpis: Array<{
    label: string;
    value: string;
    note?: string;
    tone?: "neutral" | "positive" | "negative";
  }>;
  sliders: [TheorySliderSpec, TheorySliderSpec, TheorySliderSpec];
  explanation: TheoryExplorableExplanation;
  presets: TheoryExperimentPreset[];
}

export const ARCHETYPE_SLIDER_SPECS: Record<
  TheoryChartArchetype,
  [TheorySliderSpec, TheorySliderSpec, TheorySliderSpec]
> = {
  supply_demand_equilibrium: [
    { key: "p1", label: "Intensitas Permintaan (a)", unit: "idx" },
    { key: "p2", label: "Kapasitas Penawaran (c)", unit: "idx" },
    { key: "p3", label: "Pajak / Distorsi (τ)", unit: "%" },
  ],
  is_lm_macro: [
    { key: "p1", label: "Stimulus Fiskal (G)", unit: "idx" },
    { key: "p2", label: "Likuiditas Uang Beredar (M/P)", unit: "idx" },
    { key: "p3", label: "Sensitivitas Investasi (b)", unit: "idx" },
  ],
  phillips_as_ad: [
    { key: "p1", label: "Ekspektasi Inflasi (πᵉ)", unit: "%" },
    { key: "p2", label: "Kemiringan Trade-off (β)", unit: "idx" },
    { key: "p3", label: "Guncangan Penawaran (ε)", unit: "idx" },
  ],
  solow_growth: [
    { key: "p1", label: "Rasio Tabungan / Investasi (s)", unit: "%" },
    { key: "p2", label: "Tingkat Depresiasi & Populasi (n+δ)", unit: "idx" },
    { key: "p3", label: "Produktivitas Teknologi (TFP A)", unit: "idx" },
  ],
  lorenz_kuznets: [
    { key: "p1", label: "Konsentrasi / Kelengkungan (α)", unit: "idx" },
    { key: "p2", label: "Elastisitas Respons / Tarif", unit: "%" },
    { key: "p3", label: "Redistribusi / Titik Balik", unit: "idx" },
  ],
  indifference_production: [
    { key: "p1", label: "Bobot Preferensi / Output (α)", unit: "idx" },
    { key: "p2", label: "Anggaran / Isocost (M)", unit: "idx" },
    { key: "p3", label: "Harga Relatif (Px / Py)", unit: "idx" },
  ],
  yield_monetary_taylor: [
    { key: "p1", label: "Inflasi Aktual (π)", unit: "%" },
    { key: "p2", label: "Kesenjangan Output (y − y*)", unit: "idx" },
    { key: "p3", label: "Suku Bunga Alamiah & Ekspektasi", unit: "idx" },
  ],
  game_theory_payoff: [
    { key: "p1", label: "Ukuran Permintaan Pasar (a)", unit: "idx" },
    { key: "p2", label: "Biaya Marjinal Kompetitor (c)", unit: "idx" },
    { key: "p3", label: "Tingkat Kooperasi / Diskon (δ)", unit: "%" },
  ],
  finance_capm_option: [
    { key: "p1", label: "Suku Bunga Bebas Risiko (Rf)", unit: "%" },
    { key: "p2", label: "Premi Risiko Pasar (ERP)", unit: "%" },
    { key: "p3", label: "Volatilitas Aset (σ)", unit: "%" },
  ],
  trade_comparative_gravity: [
    { key: "p1", label: "Keunggulan Produktivitas Relatif", unit: "idx" },
    { key: "p2", label: "Keterbukaan / Tarif Dagang", unit: "idx" },
    { key: "p3", label: "Depresiasi Kurs Riil", unit: "%" },
  ],
  business_cycle_impulse: [
    { key: "p1", label: "Magnitudo Kejutan Awal", unit: "idx" },
    { key: "p2", label: "Persistensi Siklus (ρ)", unit: "idx" },
    { key: "p3", label: "Redaman Kebijakan Stabilisasi", unit: "idx" },
  ],
  econometric_distribution: [
    { key: "p1", label: "Persistensi Volatilitas (α+β)", unit: "idx" },
    { key: "p2", label: "Kecepatan Mean-Reversion", unit: "idx" },
    { key: "p3", label: "Amplitudo Kejutan Stokastik", unit: "idx" },
  ],
};

export const ARCHETYPE_EXPERIMENT_PRESETS: Record<
  TheoryChartArchetype,
  TheoryExperimentPreset[]
> = {
  supply_demand_equilibrium: [
    { label: "Pasar Bebas (τ=0)", description: "Tanpa pajak atau distorsi harga", p1: 52, p2: 56, p3: 20 },
    { label: "Pajak Tinggi (DWL)", description: "Menggeser penawaran naik & memunculkan DWL", p1: 52, p2: 52, p3: 78 },
    { label: "Lonjakan Permintaan", description: "Kurva D bergeser ke kanan atas", p1: 86, p2: 52, p3: 32 },
  ],
  is_lm_macro: [
    { label: "Keseimbangan Normal", description: "Fiskal dan moneter seimbang", p1: 50, p2: 52, p3: 48 },
    { label: "Stimulus Fiskal (IS →)", description: "Belanja naik mendorong Y* & r*", p1: 84, p2: 52, p3: 48 },
    { label: "Ekspansi Moneter (LM →)", description: "Likuiditas naik menurunkan r* & dorong Y*", p1: 50, p2: 86, p3: 48 },
  ],
  phillips_as_ad: [
    { label: "Jangkar Inflasi 2.5%", description: "Ekspektasi terkendali di sekitar NAIRU", p1: 35, p2: 45, p3: 45 },
    { label: "Guncangan Penawaran", description: "Kurva SRPC bergeser naik (stagflasi)", p1: 68, p2: 48, p3: 82 },
    { label: "Kredibilitas Disinflasi", description: "Ekspektasi turun & kurva melandai", p1: 20, p2: 32, p3: 25 },
  ],
  solow_growth: [
    { label: "Baseline Steady State", description: "Akumulasi modal konvergen moderat", p1: 42, p2: 45, p3: 45 },
    { label: "Dorongan Tabungan (s ↑)", description: "Investasi naik mendekati Golden Rule", p1: 82, p2: 45, p3: 45 },
    { label: "Lompatan Teknologi (TFP ↑)", description: "Fungsi produksi f(k) terangkat ke atas", p1: 52, p2: 42, p3: 88 },
  ],
  lorenz_kuznets: [
    { label: "Ketimpangan Moderat", description: "Gini seimbang di sekitar 0.36", p1: 34, p2: 48, p3: 48 },
    { label: "Konsentrasi Ekstrem", description: "Kurva Lorenz melengkung jauh dari garis 45°", p1: 85, p2: 55, p3: 32 },
    { label: "Redistribusi Progresif", description: "Kurva mendekati pemerataan sempurna", p1: 16, p2: 38, p3: 75 },
  ],
  indifference_production: [
    { label: "Bundel Seimbang", description: "Persinggungan optimal isocost & isoquant", p1: 50, p2: 56, p3: 45 },
    { label: "Kenaikan Anggaran (M ↑)", description: "Garis anggaran bergeser keluar ke U* lebih tinggi", p1: 50, p2: 88, p3: 45 },
    { label: "Kejutan Harga Relatif (Px ↑)", description: "Substitusi menjauhi barang/input X", p1: 48, p2: 56, p3: 85 },
  ],
  yield_monetary_taylor: [
    { label: "Kurva Normal Positif", description: "Inflasi jinak & term spread sehat", p1: 28, p2: 52, p3: 44 },
    { label: "Pengetatan Hawkish", description: "Ujung pendek melonjak menekan spread (inversi)", p1: 82, p2: 75, p3: 60 },
    { label: "Siklus Pemangkasan (Dovish)", description: "Inflasi rendah & suku bunga turun", p1: 18, p2: 26, p3: 32 },
  ],
  game_theory_payoff: [
    { label: "Duopoli Cournot Standar", description: "Keseimbangan Nash non-kooperatif", p1: 52, p2: 35, p3: 45 },
    { label: "Perang Harga Biaya Rendah", description: "Output ekspansif menekan margin", p1: 72, p2: 14, p3: 20 },
    { label: "Kooperasi / Kartel Stabil", description: "Faktor diskon tinggi menjaga profit kolektif", p1: 54, p2: 38, p3: 88 },
  ],
  finance_capm_option: [
    { label: "Pasar Modal Seimbang", description: "Rasio Sharpe sehat di CML", p1: 48, p2: 54, p3: 44 },
    { label: "Suku Bunga Tinggi (Rf ↑)", description: "Intersep bebas risiko naik menekan premi", p1: 82, p2: 34, p3: 52 },
    { label: "Risk-On Premi Lebar", description: "CML lebih curam memberi kompensasi risiko tinggi", p1: 30, p2: 86, p3: 36 },
  ],
  trade_comparative_gravity: [
    { label: "Ekuilibrium J-Curve", description: "Marshall–Lerner terpenuhi dalam 8 kuartal", p1: 56, p2: 58, p3: 68 },
    { label: "Depresiasi Tajam (Kurs ↓)", description: "Defisit awal (Q1-Q2) lalu lonjakan surplus ekspor", p1: 62, p2: 66, p3: 88 },
    { label: "Friksi Proteksionis", description: "Keterbukaan rendah menahan pemulihan neraca", p1: 36, p2: 18, p3: 55 },
  ],
  business_cycle_impulse: [
    { label: "Kejutan Moderat", description: "Siklus kembali ke ekuilibrium dalam 12 kuartal", p1: 64, p2: 52, p3: 55 },
    { label: "Siklus Persisten", description: "Guncangan bertahan lama dengan osilasi dalam", p1: 86, p2: 86, p3: 36 },
    { label: "Stabilisasi Cepat", description: "Kebijakan counter-cyclical meredam deviasi", p1: 72, p2: 30, p3: 85 },
  ],
  econometric_distribution: [
    { label: "Volatilitas Tenang", description: "Mean reversion cepat & pita 95% sempit", p1: 35, p2: 65, p3: 34 },
    { label: "Klastering Krisis (GARCH ↑)", description: "Persistensi tinggi melebarkan fan chart", p1: 88, p2: 24, p3: 82 },
    { label: "Kejutan Singkat", description: "Lonjakan awal tinggi namun cepat luruh", p1: 42, p2: 84, p3: 78 },
  ],
};

function findClosestIndex(values: number[], target: number): number {
  let bestIdx = 0;
  let bestDiff = Infinity;
  for (let i = 0; i < values.length; i++) {
    const diff = Math.abs(values[i] - target);
    if (diff < bestDiff) {
      bestDiff = diff;
      bestIdx = i;
    }
  }
  return bestIdx;
}

export function computeTheoryChart(
  chartType: TheoryChartArchetype,
  p1: number,
  p2: number,
  p3: number,
  liveBiRate?: number | null,
  liveCpi?: number | null,
  ghostParams?: { p1: number; p2: number; p3: number } | null
): TheoryChartOutput {
  const sliders = ARCHETYPE_SLIDER_SPECS[chartType];
  const presets = ARCHETYPE_EXPERIMENT_PRESETS[chartType];

  switch (chartType) {
    case "supply_demand_equilibrium": {
      const a = 75 + p1 * 0.65;
      const b = 1.05;
      const c = 10 + (100 - p2) * 0.45;
      const d = 0.9;
      const tax = (p3 - 20) * 0.35;
      const qs = Array.from({ length: 17 }, (_, i) => i * 5);
      const demand = qs.map((q) => +Math.max(0, a - b * q).toFixed(2));
      const supplyBase = qs.map((q) => +(c + d * q).toFixed(2));
      const supplyTax = qs.map((q) => +(c + tax + d * q).toFixed(2));
      const qFree = Math.max(2, (a - c) / (b + d));
      const qTax = Math.max(2, (a - (c + tax)) / (b + d));
      const pBuyer = a - b * qTax;
      const pSeller = c + d * qTax;
      const dwl = Math.abs(0.5 * tax * (qFree - qTax));
      const cs = 0.5 * Math.max(0, a - pBuyer) * qTax;
      const ps = 0.5 * Math.max(0, pSeller - c) * qTax;

      const eqIdx = Math.min(qs.length - 1, Math.max(0, Math.round(qTax / 5)));
      const freeIdx = Math.min(qs.length - 1, Math.max(0, Math.round(qFree / 5)));

      // Shaded Consumer Surplus & DWL visual bands on category grid
      const csBand = qs.map((q, idx) => (q <= qTax ? demand[idx] : null));
      const dwlUpper = qs.map((q, idx) => {
        const minQ = Math.min(qTax, qFree);
        const maxQ = Math.max(qTax, qFree);
        return q >= minQ - 3 && q <= maxQ + 3 ? demand[idx] : null;
      });

      const ghostSeries: any[] = [];
      if (ghostParams) {
        const gA = 75 + ghostParams.p1 * 0.65;
        const gC = 10 + (100 - ghostParams.p2) * 0.45;
        const gTax = (ghostParams.p3 - 20) * 0.35;
        ghostSeries.push(
          {
            name: "Permintaan Baseline (Hantu)",
            type: "line",
            data: qs.map((q) => +Math.max(0, gA - b * q).toFixed(2)),
            lineStyle: { width: 1.5, type: "dotted", color: "rgba(0,107,162,0.45)" },
            showSymbol: false,
          },
          {
            name: "Penawaran Baseline (Hantu)",
            type: "line",
            data: qs.map((q) => +(gC + gTax + d * q).toFixed(2)),
            lineStyle: { width: 1.5, type: "dotted", color: "rgba(89,85,78,0.45)" },
            showSymbol: false,
          }
        );
      }

      return {
        sliders,
        presets,
        explanation: {
          headline:
            Math.abs(tax) > 2
              ? `Distorsi pajak (${tax > 0 ? "+" : ""}${tax.toFixed(1)}) menggeser kurva penawaran & memangkas output ke Q* = ${qTax.toFixed(1)}`
              : `Pasar mencapai efisiensi Pareto pada P* = ${pBuyer.toFixed(1)} dan Q* = ${qTax.toFixed(1)}`,
          causalNarrative:
            Math.abs(tax) > 2
              ? `Selisih harga pembeli (${pBuyer.toFixed(1)}) dan penjual (${pSeller.toFixed(1)}) menghilangkan ${(qFree - qTax).toFixed(1)} unit transaksi potensial, menciptakan Deadweight Loss sebesar ${dwl.toFixed(1)} sambil menghasilkan surplus konsumen ${cs.toFixed(0)} dan produsen ${ps.toFixed(0)}.`
              : `Pada titik potong E*, nilai marjinal bagi konsumen sama persis dengan biaya marjinal produsen sehingga total surplus (CS + PS = ${(cs + ps).toFixed(0)}) maksimal tanpa Deadweight Loss.`,
          regimeTag: dwl > 25 ? "Distorsi DWL Tinggi" : Math.abs(tax) <= 2 ? "Efisien Maksimal" : "Distorsi Moderat",
          regimeTone: dwl > 25 ? "negative" : Math.abs(tax) <= 2 ? "positive" : "neutral",
        },
        kpis: [
          { label: "Harga Ekuilibrium (P*)", value: `${pBuyer.toFixed(1)}`, note: `Harga penjual: ${pSeller.toFixed(1)}`, tone: "neutral" },
          { label: "Kuantitas Pasar (Q*)", value: `${qTax.toFixed(1)} unit`, note: `Tanpa distorsi: ${qFree.toFixed(1)}`, tone: "positive" },
          { label: "Deadweight Loss (DWL)", value: `${dwl.toFixed(1)}`, note: `CS: ${cs.toFixed(0)} · PS: ${ps.toFixed(0)}`, tone: dwl > 25 ? "negative" : "positive" },
        ],
        option: {
          ...TERMINAL_CHART_BASE,
          legend: { top: 0, textStyle: { fontSize: 10, color: "#4A4640" } },
          grid: { top: 36, left: 48, right: 24, bottom: 28, containLabel: true },
          xAxis: { type: "category", name: "Kuantitas (Q)", nameLocation: "middle", nameGap: 20, data: qs.map(String), axisLabel: { fontSize: 10, color: "#59554E" } },
          yAxis: { type: "value", name: "Harga (P)", min: 0, max: 160, splitLine: { lineStyle: { color: "#D6D1C7", type: "dashed" } } },
          series: [
            ...ghostSeries,
            {
              name: "Area Surplus Konsumen (CS)",
              type: "line",
              data: csBand,
              lineStyle: { opacity: 0 },
              areaStyle: { color: "rgba(0, 107, 162, 0.12)", origin: pBuyer },
              showSymbol: false,
              silent: true,
              tooltip: { show: false },
            },
            ...(Math.abs(tax) > 2
              ? [
                  {
                    name: "Segitiga DWL",
                    type: "line",
                    data: dwlUpper,
                    lineStyle: { opacity: 0 },
                    areaStyle: { color: "rgba(227, 18, 11, 0.20)", origin: pSeller },
                    showSymbol: false,
                    silent: true,
                  },
                ]
              : []),
            {
              name: "Permintaan (D)",
              type: "line",
              smooth: false,
              data: demand,
              lineStyle: { width: 3, color: "#006BA2" },
              itemStyle: { color: "#006BA2" },
              showSymbol: false,
              endLabel: { show: true, formatter: "D", color: "#006BA2", fontWeight: 700, fontSize: 11 },
            },
            {
              name: "Penawaran Dasar (S)",
              type: "line",
              smooth: false,
              data: supplyBase,
              lineStyle: { width: 2, type: "dashed", color: "#59554E" },
              itemStyle: { color: "#59554E" },
              showSymbol: false,
              endLabel: { show: true, formatter: "S₀", color: "#59554E", fontSize: 10 },
            },
            {
              name: "Penawaran + Distorsi (S')",
              type: "line",
              smooth: false,
              data: supplyTax,
              lineStyle: { width: 3, color: "#E3120B" },
              itemStyle: { color: "#E3120B" },
              showSymbol: false,
              endLabel: { show: true, formatter: "S'", color: "#E3120B", fontWeight: 700, fontSize: 11 },
              markLine: {
                silent: true,
                symbol: "none",
                lineStyle: { type: "dashed", color: "#146C43", width: 1.5 },
                data: [
                  { xAxis: eqIdx, label: { formatter: `Q*=${qTax.toFixed(0)}`, position: "insideEndTop", color: "#146C43", fontSize: 10, fontWeight: 700 } },
                  { yAxis: +pBuyer.toFixed(1), label: { formatter: `P*=${pBuyer.toFixed(1)}`, position: "insideStartTop", color: "#146C43", fontSize: 10, fontWeight: 700 } },
                ],
              },
              markPoint: {
                symbolSize: 14,
                symbol: "circle",
                data: [
                  {
                    name: "E*",
                    coord: [eqIdx, +pBuyer.toFixed(1)],
                    itemStyle: { color: "#146C43", borderColor: "#FFFFFF", borderWidth: 2 },
                    label: { show: true, position: "top", formatter: `E*`, color: "#146C43", fontWeight: 700, fontSize: 11 },
                  },
                  ...(Math.abs(tax) > 2
                    ? [
                        {
                          name: "E₀",
                          coord: [freeIdx, +(a - b * qFree).toFixed(1)],
                          itemStyle: { color: "#59554E", borderColor: "#FFFFFF", borderWidth: 1.5 },
                          label: { show: true, position: "right", formatter: "E₀", color: "#59554E", fontSize: 10 },
                        },
                      ]
                    : []),
                ],
              },
            },
          ],
        },
      };
    }

    case "is_lm_macro": {
      const G = 80 + p1 * 0.65;
      const MP = 20 + p2 * 0.7;
      const bSens = 2.5 + p3 * 0.06;
      const ys = Array.from({ length: 16 }, (_, i) => 60 + i * 8);
      const isCurve = ys.map((y) => +Math.max(0.2, (G - 0.52 * y) / bSens).toFixed(2));
      const lmCurve = ys.map((y) => +Math.max(0.2, (0.45 * y - MP * 0.45) / 3.2).toFixed(2));
      const denom = 0.52 / bSens + 0.45 / 3.2;
      const yStar = (G / bSens + (0.45 * MP) / 3.2) / denom;
      const rStar = Math.max(0.2, (G - 0.52 * yStar) / bSens);
      const eqIdx = findClosestIndex(ys, yStar);

      const ghostSeries: any[] = [];
      if (ghostParams) {
        const gG = 80 + ghostParams.p1 * 0.65;
        const gMP = 20 + ghostParams.p2 * 0.7;
        const gB = 2.5 + ghostParams.p3 * 0.06;
        ghostSeries.push(
          {
            name: "IS Baseline (Hantu)",
            type: "line",
            smooth: true,
            data: ys.map((y) => +Math.max(0.2, (gG - 0.52 * y) / gB).toFixed(2)),
            lineStyle: { width: 1.5, type: "dotted", color: "rgba(227,18,11,0.4)" },
            showSymbol: false,
          },
          {
            name: "LM Baseline (Hantu)",
            type: "line",
            smooth: true,
            data: ys.map((y) => +Math.max(0.2, (0.45 * y - gMP * 0.45) / 3.2).toFixed(2)),
            lineStyle: { width: 1.5, type: "dotted", color: "rgba(0,107,162,0.4)" },
            showSymbol: false,
          }
        );
      }

      return {
        sliders,
        presets,
        explanation: {
          headline: `Keseimbangan Simultan Barang–Uang di Y* = ${yStar.toFixed(1)} dan Suku Bunga r* = ${rStar.toFixed(2)}%`,
          causalNarrative:
            rStar > 7
              ? `Ekspansi fiskal atau ketatnya likuiditas mendorong suku bunga naik ke ${rStar.toFixed(2)}%, memicu efek crowding-out parsial pada investasi swasta.`
              : `Kombinasi likuiditas (M/P) dan sensitivitas investasi menjaga suku bunga keseimbangan kondusif di ${rStar.toFixed(2)}% dengan pengganda ${(1 / (0.52 + bSens * 0.14)).toFixed(2)}x.`,
          regimeTag: rStar > 7 ? "Risiko Crowding-Out" : rStar < 3.5 ? "Akomodatif Likuid" : "Ekuilibrium Seimbang",
          regimeTone: rStar > 7 ? "negative" : "positive",
        },
        kpis: [
          { label: "Output Ekuilibrium (Y*)", value: `${yStar.toFixed(1)}`, tone: "positive" },
          { label: "Suku Bunga Riil (r*)", value: `${rStar.toFixed(2)}%`, note: liveBiRate ? `BI Rate live: ${liveBiRate}%` : undefined, tone: rStar > 7 ? "negative" : "neutral" },
          { label: "Pengganda Efektif", value: `${(1 / (0.52 + bSens * 0.14)).toFixed(2)}x`, tone: "neutral" },
        ],
        option: {
          ...TERMINAL_CHART_BASE,
          legend: { top: 0, textStyle: { fontSize: 10, color: "#4A4640" } },
          grid: { top: 36, left: 48, right: 24, bottom: 28, containLabel: true },
          xAxis: { type: "category", name: "Output Agregat (Y)", nameLocation: "middle", nameGap: 20, data: ys.map(String), axisLabel: { fontSize: 10 } },
          yAxis: { type: "value", name: "Suku Bunga (%)", min: 0, max: 16, splitLine: { lineStyle: { color: "#D6D1C7", type: "dashed" } } },
          series: [
            ...ghostSeries,
            {
              name: "Kurva IS (Pasar Barang)",
              type: "line",
              smooth: true,
              data: isCurve,
              lineStyle: { width: 3, color: "#E3120B" },
              itemStyle: { color: "#E3120B" },
              showSymbol: false,
              endLabel: { show: true, formatter: "IS", color: "#E3120B", fontWeight: 700 },
              markArea: {
                silent: true,
                itemStyle: { color: "rgba(227, 18, 11, 0.04)" },
                data: [[{ yAxis: 7 }, { yAxis: 16 }]],
              },
            },
            {
              name: "Kurva LM (Pasar Uang)",
              type: "line",
              smooth: true,
              data: lmCurve,
              lineStyle: { width: 3, color: "#006BA2" },
              itemStyle: { color: "#006BA2" },
              showSymbol: false,
              endLabel: { show: true, formatter: "LM", color: "#006BA2", fontWeight: 700 },
              markLine: {
                silent: true,
                symbol: "none",
                lineStyle: { type: "dashed", color: "#146C43", width: 1.5 },
                data: [
                  { xAxis: eqIdx, label: { formatter: `Y*=${yStar.toFixed(0)}`, position: "insideEndTop", color: "#146C43", fontSize: 10, fontWeight: 700 } },
                  { yAxis: +rStar.toFixed(2), label: { formatter: `r*=${rStar.toFixed(1)}%`, position: "insideStartTop", color: "#146C43", fontSize: 10, fontWeight: 700 } },
                ],
              },
              markPoint: {
                symbolSize: 14,
                data: [
                  {
                    name: "E*",
                    coord: [eqIdx, +rStar.toFixed(2)],
                    itemStyle: { color: "#146C43", borderColor: "#FFFFFF", borderWidth: 2 },
                    label: { show: true, position: "top", formatter: "E*", color: "#146C43", fontWeight: 700, fontSize: 11 },
                  },
                ],
              },
            },
          ],
        },
      };
    }

    case "phillips_as_ad": {
      const piExp = 1.5 + p1 * 0.08;
      const beta = 0.45 + p2 * 0.025;
      const shock = (p3 - 45) * 0.08;
      const uNatural = 5.2;
      const us = Array.from({ length: 17 }, (_, i) => +(2.0 + i * 0.5).toFixed(1));
      const srpc = us.map((u) => +(piExp - beta * (u - uNatural) + shock).toFixed(2));
      const currentU = 4.5;
      const currentPi = piExp - beta * (currentU - uNatural) + shock;
      const opIdx = findClosestIndex(us, currentU);
      const nairuIdx = findClosestIndex(us, uNatural);

      const ghostSeries: any[] = [];
      if (ghostParams) {
        const gPi = 1.5 + ghostParams.p1 * 0.08;
        const gBeta = 0.45 + ghostParams.p2 * 0.025;
        const gShock = (ghostParams.p3 - 45) * 0.08;
        ghostSeries.push({
          name: "SRPC Baseline (Hantu)",
          type: "line",
          smooth: true,
          data: us.map((u) => +(gPi - gBeta * (u - uNatural) + gShock).toFixed(2)),
          lineStyle: { width: 1.8, type: "dotted", color: "rgba(89,85,78,0.55)" },
          showSymbol: false,
        });
      }

      return {
        sliders,
        presets,
        explanation: {
          headline: `Trade-off Inflasi–Pengangguran menghasilkan π = ${currentPi.toFixed(2)}% pada u = ${currentU}%`,
          causalNarrative:
            shock > 1
              ? `Guncangan penawaran (+${shock.toFixed(2)} pp) dan ekspektasi ${piExp.toFixed(2)}% menggeser seluruh kurva SRPC ke kanan atas (tekanan stagflasi).`
              : `Pengangguran berada ${(uNatural - currentU).toFixed(1)} pp di bawah NAIRU (${uNatural}%), menggerakkan titik operasi ke kiri atas sepanjang kurva SRPC.`,
          regimeTag: currentPi > 4.5 ? "Tekanan Inflasi Tinggi" : "Jangkar Harga Terkendali",
          regimeTone: currentPi > 4.5 ? "negative" : "positive",
        },
        kpis: [
          { label: "Inflasi Proyeksi (π)", value: `${currentPi.toFixed(2)}%`, note: liveCpi ? `IHK RI Live: ${liveCpi.toFixed(2)}%` : undefined, tone: currentPi > 4.5 ? "negative" : "positive" },
          { label: "NAIRU Alamiah (u*)", value: `${uNatural.toFixed(1)}%`, tone: "neutral" },
          { label: "Kemiringan (β)", value: `${beta.toFixed(2)}`, tone: "neutral" },
        ],
        option: {
          ...TERMINAL_CHART_BASE,
          legend: { top: 0, textStyle: { fontSize: 10, color: "#4A4640" } },
          grid: { top: 36, left: 48, right: 24, bottom: 28, containLabel: true },
          xAxis: { type: "category", name: "Pengangguran u (%)", nameLocation: "middle", nameGap: 20, data: us.map((u) => `${u}%`), axisLabel: { fontSize: 10 } },
          yAxis: { type: "value", name: "Inflasi π (%)", min: -2, max: 14, splitLine: { lineStyle: { color: "#D6D1C7", type: "dashed" } } },
          series: [
            ...ghostSeries,
            {
              name: "Kurva Phillips Jangka Pendek (SRPC)",
              type: "line",
              smooth: true,
              data: srpc,
              lineStyle: { width: 3, color: "#E3120B" },
              itemStyle: { color: "#E3120B" },
              areaStyle: { color: "rgba(227,18,11,0.07)" },
              endLabel: { show: true, formatter: "SRPC", color: "#E3120B", fontWeight: 700 },
              markArea: {
                silent: true,
                data: [
                  [{ xAxis: 0, itemStyle: { color: "rgba(227, 18, 11, 0.04)" } }, { xAxis: nairuIdx }],
                  [{ xAxis: nairuIdx, itemStyle: { color: "rgba(0, 107, 162, 0.04)" } }, { xAxis: us.length - 1 }],
                ],
              },
              markLine: {
                symbol: "none",
                data: [
                  {
                    xAxis: nairuIdx,
                    lineStyle: { type: "solid", color: "#146C43", width: 2 },
                    label: { formatter: "LRPC / NAIRU u*=5.2%", position: "insideEndTop", fontSize: 10, color: "#146C43", fontWeight: 700 },
                  },
                  {
                    yAxis: +currentPi.toFixed(2),
                    lineStyle: { type: "dashed", color: "#006BA2", width: 1.4 },
                    label: { formatter: `π=${currentPi.toFixed(1)}%`, position: "insideStartTop", fontSize: 10, color: "#006BA2" },
                  },
                ],
              },
              markPoint: {
                symbolSize: 14,
                data: [
                  {
                    name: "Titik Operasi",
                    coord: [opIdx, +currentPi.toFixed(2)],
                    itemStyle: { color: "#006BA2", borderColor: "#FFFFFF", borderWidth: 2 },
                    label: { show: true, position: "top", formatter: `E(${currentU}%, ${currentPi.toFixed(1)}%)`, color: "#121212", fontWeight: 700, fontSize: 10 },
                  },
                ],
              },
            },
          ],
        },
      };
    }

    case "solow_growth": {
      const s = 0.14 + p1 * 0.004;
      const ndg = 0.035 + p2 * 0.0012;
      const A = 1.1 + p3 * 0.025;
      const alpha = 0.36;
      const ks = Array.from({ length: 20 }, (_, i) => (i + 1) * 3);
      const output = ks.map((k) => +(A * Math.pow(k, alpha)).toFixed(2));
      const invest = ks.map((k) => +(s * A * Math.pow(k, alpha)).toFixed(2));
      const breakeven = ks.map((k) => +(ndg * k).toFixed(2));
      const kStar = Math.pow((s * A) / ndg, 1 / (1 - alpha));
      const yStar = A * Math.pow(kStar, alpha);
      const iStar = s * yStar;
      const cStar = (1 - s) * yStar;
      const kGold = Math.pow((alpha * A) / ndg, 1 / (1 - alpha));
      const kStarIdx = findClosestIndex(ks, kStar);
      const kGoldIdx = findClosestIndex(ks, kGold);

      const ghostSeries: any[] = [];
      if (ghostParams) {
        const gS = 0.14 + ghostParams.p1 * 0.004;
        const gA = 1.1 + ghostParams.p3 * 0.025;
        ghostSeries.push({
          name: "Investasi Baseline (Hantu)",
          type: "line",
          smooth: true,
          data: ks.map((k) => +(gS * gA * Math.pow(k, alpha)).toFixed(2)),
          lineStyle: { width: 1.8, type: "dotted", color: "rgba(0,107,162,0.45)" },
          showSymbol: false,
        });
      }

      return {
        sliders,
        presets,
        explanation: {
          headline: `Konvergensi Steady State pada k* = ${kStar.toFixed(1)} menghasilkan Konsumsi c* = ${cStar.toFixed(2)}`,
          causalNarrative:
            s > alpha
              ? `Tabungan saat ini (${(s * 100).toFixed(1)}%) melampaui Golden Rule (α = 36%); wilayah dinamis berada di sebelah kanan k_gold sehingga konsumsi per pekerja c* bisa ditingkatkan dengan mengurangi tabungan berlebih.`
              : `Di sebelah kiri k*, investasi s·f(k) melampaui depresiasi (n+δ+g)k sehingga modal terus terakumulasi hingga berhenti di titik potong biru–merah (k* = ${kStar.toFixed(1)}).`,
          regimeTag: s > alpha ? "Di Atas Golden Rule" : "Zona Akumulasi Sehat",
          regimeTone: s > alpha ? "neutral" : "positive",
        },
        kpis: [
          { label: "Steady State Modal (k*)", value: `${kStar.toFixed(1)}`, note: `Golden Rule k_gold: ${kGold.toFixed(1)}`, tone: "positive" },
          { label: "Output / Pekerja (y*)", value: `${yStar.toFixed(2)}`, tone: "neutral" },
          { label: "Konsumsi Steady State (c*)", value: `${cStar.toFixed(2)}`, note: `Tabungan s=${(s * 100).toFixed(1)}%`, tone: "positive" },
        ],
        option: {
          ...TERMINAL_CHART_BASE,
          legend: { top: 0, textStyle: { fontSize: 10, color: "#4A4640" } },
          grid: { top: 36, left: 48, right: 24, bottom: 28, containLabel: true },
          xAxis: { type: "category", name: "Modal per Pekerja (k)", nameLocation: "middle", nameGap: 20, data: ks.map(String), axisLabel: { fontSize: 10 } },
          yAxis: { type: "value", name: "Output & Investasi", splitLine: { lineStyle: { color: "#D6D1C7", type: "dashed" } } },
          series: [
            ...ghostSeries,
            {
              name: "Produksi f(k)",
              type: "line",
              smooth: true,
              data: output,
              lineStyle: { width: 2.5, color: "#121212" },
              itemStyle: { color: "#121212" },
              showSymbol: false,
              endLabel: { show: true, formatter: "f(k)", color: "#121212", fontWeight: 700 },
              markLine: {
                silent: true,
                symbol: "none",
                data: [
                  {
                    xAxis: kStarIdx,
                    lineStyle: { type: "dashed", color: "#146C43", width: 1.8 },
                    label: { formatter: `k*=${kStar.toFixed(1)}`, position: "insideEndTop", color: "#146C43", fontWeight: 700, fontSize: 10 },
                  },
                  {
                    xAxis: kGoldIdx,
                    lineStyle: { type: "dotted", color: "#B45309", width: 1.5 },
                    label: { formatter: "k_gold", position: "insideStartBottom", color: "#B45309", fontSize: 9 },
                  },
                ],
              },
              markPoint: {
                symbolSize: 12,
                data: [
                  {
                    name: "y*",
                    coord: [kStarIdx, +yStar.toFixed(2)],
                    itemStyle: { color: "#121212", borderColor: "#FFF", borderWidth: 2 },
                    label: { show: true, position: "top", formatter: `y*=${yStar.toFixed(1)} (c*=${cStar.toFixed(1)})`, color: "#121212", fontSize: 10, fontWeight: 700 },
                  },
                ],
              },
            },
            {
              name: "Investasi s·f(k)",
              type: "line",
              smooth: true,
              data: invest,
              lineStyle: { width: 3, color: "#006BA2" },
              itemStyle: { color: "#006BA2" },
              areaStyle: { color: "rgba(0,107,162,0.10)" },
              showSymbol: false,
              endLabel: { show: true, formatter: "s·f(k)", color: "#006BA2", fontWeight: 700 },
              markPoint: {
                symbolSize: 13,
                data: [
                  {
                    name: "Steady State",
                    coord: [kStarIdx, +iStar.toFixed(2)],
                    itemStyle: { color: "#146C43", borderColor: "#FFF", borderWidth: 2 },
                    label: { show: true, position: "bottom", formatter: "E*", color: "#146C43", fontWeight: 700, fontSize: 10 },
                  },
                ],
              },
            },
            {
              name: "Depresiasi (n+δ+g)k",
              type: "line",
              smooth: false,
              data: breakeven,
              lineStyle: { width: 2.5, type: "dashed", color: "#E3120B" },
              itemStyle: { color: "#E3120B" },
              showSymbol: false,
            },
          ],
        },
      };
    }

    case "lorenz_kuznets": {
      const alpha = 1.2 + p1 * 0.032;
      const lafferPeak = 0.35 + p2 * 0.005;
      const xs = Array.from({ length: 11 }, (_, i) => +(i * 0.1).toFixed(1));
      const equality = xs.map((x) => +(x * 100).toFixed(1));
      const lorenz = xs.map((x) => +(Math.pow(x, alpha) * 100).toFixed(1));
      const invU = xs.map((x) => +(Math.max(0, 100 * (x * Math.pow(Math.max(0.01, 1 - x), 1 / Math.max(0.4, lafferPeak)) * 2.4))).toFixed(1));
      const gini = (alpha - 1) / (alpha + 1);
      const peakIdx = findClosestIndex(xs, lafferPeak);

      return {
        sliders,
        presets,
        explanation: {
          headline: `Koefisien Gini = ${gini.toFixed(3)} · Puncak Efisiensi U-Terbalik di ${Math.round(lafferPeak * 100)}%`,
          causalNarrative: `Luas celah antara garis pemerataan 45° dan kurva Lorenz menentukan rasio ketimpangan Gini (${gini.toFixed(3)}). Sementara 20% kelompok teratas menguasai ${(100 - Math.pow(0.8, alpha) * 100).toFixed(1)}% pangsa total.`,
          regimeTag: gini > 0.42 ? "Ketimpangan Struktural Tinggi" : "Distribusi Relatif Merata",
          regimeTone: gini > 0.42 ? "negative" : "positive",
        },
        kpis: [
          { label: "Koefisien Gini Implied", value: `${gini.toFixed(3)}`, tone: gini > 0.42 ? "negative" : "positive" },
          { label: "Puncak U-Terbalik (t*)", value: `${(lafferPeak * 100).toFixed(0)}%`, tone: "neutral" },
          { label: "Pangsa 20% Terkaya", value: `${(100 - Math.pow(0.8, alpha) * 100).toFixed(1)}%`, tone: "neutral" },
        ],
        option: {
          ...TERMINAL_CHART_BASE,
          legend: { top: 0, textStyle: { fontSize: 10, color: "#4A4640" } },
          grid: { top: 36, left: 48, right: 24, bottom: 28, containLabel: true },
          xAxis: { type: "category", name: "Persentil Populasi / Tarif", nameLocation: "middle", nameGap: 20, data: xs.map((x) => `${Math.round(x * 100)}%`), axisLabel: { fontSize: 10 } },
          yAxis: { type: "value", min: 0, max: 110, splitLine: { lineStyle: { color: "#D6D1C7", type: "dashed" } } },
          series: [
            {
              name: "Garis Pemerataan Sempurna (45°)",
              type: "line",
              data: equality,
              lineStyle: { type: "dashed", width: 2, color: "#59554E" },
              areaStyle: { color: "rgba(227, 18, 11, 0.08)" },
              showSymbol: false,
            },
            {
              name: "Kurva Lorenz L(p)",
              type: "line",
              smooth: true,
              data: lorenz,
              lineStyle: { width: 3, color: "#E3120B" },
              areaStyle: { color: "rgba(255, 255, 255, 0.92)" },
              showSymbol: false,
              endLabel: { show: true, formatter: "Lorenz", color: "#E3120B", fontWeight: 700 },
            },
            {
              name: "Kurva U-Terbalik (Kuznets/Laffer)",
              type: "line",
              smooth: true,
              data: invU,
              lineStyle: { width: 2.5, color: "#006BA2" },
              showSymbol: false,
              markLine: {
                silent: true,
                symbol: "none",
                lineStyle: { type: "dashed", color: "#006BA2", width: 1.5 },
                data: [{ xAxis: peakIdx, label: { formatter: `Puncak t*≈${Math.round(lafferPeak * 100)}%`, position: "insideEndTop", color: "#006BA2", fontSize: 10 } }],
              },
            },
          ],
        },
      };
    }

    case "indifference_production": {
      const alpha = 0.25 + p1 * 0.005;
      const M = 60 + p2 * 0.8;
      const px = 1.0 + (p3 - 45) * 0.02;
      const py = 1.5;
      const xOpt = (alpha * M) / px;
      const yOpt = ((1 - alpha) * M) / py;
      const uStar = Math.pow(Math.max(1, xOpt), alpha) * Math.pow(Math.max(1, yOpt), 1 - alpha);
      const xGrid = Array.from({ length: 18 }, (_, i) => +(4 + i * 4.5).toFixed(1));
      const budget = xGrid.map((x) => +Math.max(0, (M - px * x) / py).toFixed(2));
      const indiffLow = xGrid.map((x) => +Math.min(120, Math.pow((0.8 * uStar) / Math.pow(x, alpha), 1 / (1 - alpha))).toFixed(2));
      const indiff = xGrid.map((x) => +Math.min(120, Math.pow(uStar / Math.pow(x, alpha), 1 / (1 - alpha))).toFixed(2));
      const indiffHigh = xGrid.map((x) => +Math.min(120, Math.pow((1.22 * uStar) / Math.pow(x, alpha), 1 / (1 - alpha))).toFixed(2));
      const optIdx = findClosestIndex(xGrid, xOpt);

      return {
        sliders,
        presets,
        explanation: {
          headline: `Titik Persinggungan Optimal pada (X* = ${xOpt.toFixed(1)}, Y* = ${yOpt.toFixed(1)}) dengan Utilitas U* = ${uStar.toFixed(2)}`,
          causalNarrative: `Pada titik hijau E*, Marginal Rate of Substitution (MRS) tepat menyamai rasio harga pasar Px/Py = ${(px / py).toFixed(2)}. Kurva U⁺ yang lebih tinggi tidak terjangkau garis anggaran M = ${M.toFixed(0)}.`,
          regimeTag: `MRS = Px/Py (${(px / py).toFixed(2)})`,
          regimeTone: "positive",
        },
        kpis: [
          { label: "Bundel Optimal (X*, Y*)", value: `(${xOpt.toFixed(1)}, ${yOpt.toFixed(1)})`, tone: "positive" },
          { label: "Utilitas / Output Maks (U*)", value: `${uStar.toFixed(2)}`, tone: "neutral" },
          { label: "Rasio Harga (Px/Py)", value: `${(px / py).toFixed(2)}`, tone: "neutral" },
        ],
        option: {
          ...TERMINAL_CHART_BASE,
          legend: { top: 0, textStyle: { fontSize: 10, color: "#4A4640" } },
          grid: { top: 36, left: 48, right: 24, bottom: 28, containLabel: true },
          xAxis: { type: "category", name: "Barang / Input X", nameLocation: "middle", nameGap: 20, data: xGrid.map((v) => v.toFixed(0)), axisLabel: { fontSize: 10 } },
          yAxis: { type: "value", name: "Barang / Input Y", min: 0, max: 110, splitLine: { lineStyle: { color: "#D6D1C7", type: "dashed" } } },
          series: [
            {
              name: "Garis Anggaran / Isocost",
              type: "line",
              data: budget,
              lineStyle: { width: 2.8, color: "#121212" },
              areaStyle: { color: "rgba(18, 18, 18, 0.04)" },
              showSymbol: false,
            },
            {
              name: "Kontur U⁻ (Sub-optimal)",
              type: "line",
              smooth: true,
              data: indiffLow,
              lineStyle: { width: 1.4, type: "dashed", color: "#59554E" },
              showSymbol: false,
            },
            {
              name: "Kurva Indiferensi Optimal U*",
              type: "line",
              smooth: true,
              data: indiff,
              lineStyle: { width: 3, color: "#E3120B" },
              showSymbol: false,
              markLine: {
                silent: true,
                symbol: "none",
                lineStyle: { type: "dashed", color: "#146C43", width: 1.4 },
                data: [
                  { xAxis: optIdx, label: { formatter: `X*=${xOpt.toFixed(1)}`, position: "insideEndTop", color: "#146C43", fontSize: 10, fontWeight: 700 } },
                  { yAxis: +yOpt.toFixed(1), label: { formatter: `Y*=${yOpt.toFixed(1)}`, position: "insideStartTop", color: "#146C43", fontSize: 10, fontWeight: 700 } },
                ],
              },
              markPoint: {
                symbolSize: 14,
                data: [
                  {
                    name: "Tangency E*",
                    coord: [optIdx, +yOpt.toFixed(1)],
                    itemStyle: { color: "#146C43", borderColor: "#FFFFFF", borderWidth: 2 },
                    label: { show: true, position: "top", formatter: "E* (Tangency)", color: "#146C43", fontWeight: 700, fontSize: 10 },
                  },
                ],
              },
            },
            {
              name: "Kontur U⁺ (Belum Terjangkau)",
              type: "line",
              smooth: true,
              data: indiffHigh,
              lineStyle: { width: 1.4, type: "dotted", color: "#006BA2" },
              showSymbol: false,
            },
          ],
        },
      };
    }

    case "yield_monetary_taylor": {
      const pi = 1.5 + p1 * 0.08;
      const yGap = (p2 - 50) * 0.08;
      const rStar = 1.5 + p3 * 0.03;
      const taylorRate = Math.max(0.25, rStar + pi + 0.5 * (pi - 2.5) + 0.5 * yGap);
      const tenors = ["3M", "1Y", "2Y", "5Y", "10Y", "20Y", "30Y"];
      const termPremium = [0.0, 0.25, 0.5, 0.9, 1.35, 1.65, 1.85];
      const curve = termPremium.map((tp, idx) => +(taylorRate + tp - (pi > 5 ? 0.18 * idx : 0)).toFixed(2));
      const benchmark = termPremium.map((tp) => +(5.2 + tp * 0.85).toFixed(2));
      const spread10y2y = (curve[4] - curve[2]) * 100;

      return {
        sliders,
        presets,
        explanation: {
          headline: `Aturan Taylor menyarankan i* = ${taylorRate.toFixed(2)}% dengan Spread 10Y−2Y sebesar ${spread10y2y.toFixed(0)} bps`,
          causalNarrative:
            spread10y2y < 0
              ? `Pengetatan moneter jangka pendek mengangkat tenor pendek melebihi tenor panjang sehingga kurva imbal hasil mengalami inversi (${spread10y2y.toFixed(0)} bps), sinyal klasik perlambatan siklus.`
              : `Kurva imbal hasil miring positif (${spread10y2y.toFixed(0)} bps) mencerminkan ekspektasi pertumbuhan nominal jangka panjang yang stabil di atas suku bunga jangka pendek.`,
          regimeTag: spread10y2y < 0 ? "Kurva Inversi (Ketat)" : "Kemiringan Normal",
          regimeTone: spread10y2y < 0 ? "negative" : "positive",
        },
        kpis: [
          { label: "Suku Bunga Kebijakan (i*)", value: `${taylorRate.toFixed(2)}%`, note: liveBiRate ? `BI Rate Aktual: ${liveBiRate}%` : undefined, tone: taylorRate > 7 ? "negative" : "positive" },
          { label: "Yield Tenor 10Y", value: `${curve[4].toFixed(2)}%`, tone: "neutral" },
          { label: "Spread 10Y − 2Y", value: `${spread10y2y.toFixed(0)} bps`, tone: spread10y2y < 0 ? "negative" : "positive" },
        ],
        option: {
          ...TERMINAL_CHART_BASE,
          legend: { top: 0, textStyle: { fontSize: 10, color: "#4A4640" } },
          grid: { top: 36, left: 48, right: 24, bottom: 28, containLabel: true },
          xAxis: { type: "category", data: tenors, axisLabel: { fontSize: 10 } },
          yAxis: { type: "value", name: "Yield / Rate (%)", min: 1, max: 14, splitLine: { lineStyle: { color: "#D6D1C7", type: "dashed" } } },
          series: [
            {
              name: "Kurva Simulasi Implied",
              type: "line",
              smooth: true,
              data: curve,
              lineStyle: { width: 3, color: "#E3120B" },
              areaStyle: { color: "rgba(227,18,11,0.08)" },
              markPoint: {
                symbolSize: 13,
                data: [
                  { name: "i* Taylor", coord: [0, curve[0]], itemStyle: { color: "#E3120B", borderColor: "#FFF", borderWidth: 2 }, label: { show: true, position: "top", formatter: `i*=${curve[0]}%`, fontSize: 10, color: "#E3120B", fontWeight: 700 } },
                  { name: "10Y", coord: [4, curve[4]], itemStyle: { color: "#146C43", borderColor: "#FFF", borderWidth: 2 }, label: { show: true, position: "top", formatter: `10Y=${curve[4]}%`, fontSize: 10, color: "#146C43", fontWeight: 700 } },
                ],
              },
            },
            { name: "Kurva Baseline Historis", type: "line", smooth: true, data: benchmark, lineStyle: { width: 2, type: "dashed", color: "#006BA2" } },
          ],
        },
      };
    }

    case "game_theory_payoff": {
      const a = 60 + p1 * 0.9;
      const c = 10 + p2 * 0.3;
      const qMax = Math.max(20, a - c);
      const nashQ = qMax / 3;
      const coopQ = qMax / 4;
      const steps = Array.from({ length: 13 }, (_, i) => Math.round((qMax / 12) * i));
      const br1 = steps.map((q2) => +Math.max(0, (a - c - q2) / 2).toFixed(1));
      const br2 = steps.map((q1) => +Math.max(0, a - c - 2 * q1).toFixed(1));
      const nashProfit = nashQ * nashQ;
      const coopProfit = coopQ * (a - c - 2 * coopQ) * (0.8 + p3 * 0.004);
      const nashIdx = findClosestIndex(steps, nashQ);
      const coopIdx = findClosestIndex(steps, coopQ);

      return {
        sliders,
        presets,
        explanation: {
          headline: `Ekuilibrium Cournot–Nash di (${nashQ.toFixed(1)}, ${nashQ.toFixed(1)}) vs Kooperasi (${coopQ.toFixed(1)}, ${coopQ.toFixed(1)})`,
          causalNarrative: `Titik potong fungsi reaksi terbaik BR₁ dan BR₂ menghasilkan laba Nash ${nashProfit.toFixed(0)} per pemain, lebih rendah dari potensi kooperasi (${coopProfit.toFixed(0)}) karena insentif unilateral memperluas output.`,
          regimeTag: coopProfit > nashProfit ? "Celah Dilema Tahanan Aktif" : "Kompetisi Ketat",
          regimeTone: coopProfit > nashProfit ? "positive" : "neutral",
        },
        kpis: [
          { label: "Output Nash (q₁*, q₂*)", value: `(${nashQ.toFixed(1)}, ${nashQ.toFixed(1)})`, tone: "neutral" },
          { label: "Profit Nash per Pemain", value: `${nashProfit.toFixed(0)}`, tone: "neutral" },
          { label: "Profit Kolusi / Kooperasi", value: `${coopProfit.toFixed(0)}`, tone: "positive" },
        ],
        option: {
          ...TERMINAL_CHART_BASE,
          legend: { top: 0, textStyle: { fontSize: 10, color: "#4A4640" } },
          grid: { top: 36, left: 48, right: 24, bottom: 28, containLabel: true },
          xAxis: { type: "category", name: "Strategi / Output q₁", nameLocation: "middle", nameGap: 20, data: steps.map(String), axisLabel: { fontSize: 10 } },
          yAxis: { type: "value", name: "Strategi / Output q₂", min: 0, splitLine: { lineStyle: { color: "#D6D1C7", type: "dashed" } } },
          series: [
            {
              name: "Best Response Pemain 1",
              type: "line",
              data: br1,
              lineStyle: { width: 3, color: "#E3120B" },
              showSymbol: false,
              markLine: {
                silent: true,
                symbol: "none",
                lineStyle: { type: "dashed", color: "#121212", width: 1.4 },
                data: [
                  { xAxis: nashIdx, label: { formatter: `q₁*=${nashQ.toFixed(0)}`, position: "insideEndTop", fontSize: 10, color: "#121212" } },
                  { yAxis: +nashQ.toFixed(1), label: { formatter: `q₂*=${nashQ.toFixed(0)}`, position: "insideStartTop", fontSize: 10, color: "#121212" } },
                ],
              },
              markPoint: {
                symbolSize: 14,
                data: [
                  { name: "Nash Equilibrium", coord: [nashIdx, +nashQ.toFixed(1)], itemStyle: { color: "#121212", borderColor: "#FFF", borderWidth: 2 }, label: { show: true, position: "top", formatter: "Nash E*", color: "#121212", fontWeight: 700, fontSize: 10 } },
                  { name: "Coop", coord: [coopIdx, +coopQ.toFixed(1)], itemStyle: { color: "#146C43", borderColor: "#FFF", borderWidth: 2 }, label: { show: true, position: "bottom", formatter: "Pareto Coop", color: "#146C43", fontWeight: 700, fontSize: 10 } },
                ],
              },
            },
            { name: "Best Response Pemain 2", type: "line", data: br2, lineStyle: { width: 3, color: "#006BA2" }, showSymbol: false },
          ],
        },
      };
    }

    case "finance_capm_option": {
      const rf = 2.0 + p1 * 0.08;
      const erp = 3.0 + p2 * 0.08;
      const volScale = 0.6 + p3 * 0.015;
      const sigmas = Array.from({ length: 14 }, (_, i) => +(4 + i * 2.2 * volScale).toFixed(1));
      const frontier = sigmas.map((s) => +(rf + 0.8 + Math.sqrt(Math.max(0, s - 3)) * (erp * 0.48)).toFixed(2));
      const cml = sigmas.map((s) => +(rf + (erp / 16) * s).toFixed(2));
      const sharpe = erp / (16 * volScale);
      const tangencyIdx = 6;

      return {
        sliders,
        presets,
        explanation: {
          headline: `Portofolio Tangency CML memberi Rasio Sharpe ${sharpe.toFixed(2)} di atas Risk-Free Rf = ${rf.toFixed(2)}%`,
          causalNarrative: `Garis Pasar Modal (CML) menyinggung Efficient Frontier pada titik portofolio pasar M. Setiap tambahan 1 unit risiko memberikan kompensasi imbal hasil sebanding slope Sharpe (${sharpe.toFixed(2)}).`,
          regimeTag: sharpe > 0.4 ? "Kompensasi Risiko Menarik" : "Kompensasi Risiko Tipis",
          regimeTone: sharpe > 0.4 ? "positive" : "negative",
        },
        kpis: [
          { label: "Risk-Free Rate (Rf)", value: `${rf.toFixed(2)}%`, tone: "neutral" },
          { label: "Rasio Sharpe Portofolio", value: `${sharpe.toFixed(2)}`, tone: sharpe > 0.4 ? "positive" : "negative" },
          { label: "Return Pasar E[Rm]", value: `${(rf + erp).toFixed(2)}%`, tone: "positive" },
        ],
        option: {
          ...TERMINAL_CHART_BASE,
          legend: { top: 0, textStyle: { fontSize: 10, color: "#4A4640" } },
          grid: { top: 36, left: 48, right: 24, bottom: 28, containLabel: true },
          xAxis: { type: "category", name: "Risiko / Volatilitas σ (%)", nameLocation: "middle", nameGap: 20, data: sigmas.map((s) => `${s}%`), axisLabel: { fontSize: 10 } },
          yAxis: { type: "value", name: "Expected Return (%)", splitLine: { lineStyle: { color: "#D6D1C7", type: "dashed" } } },
          series: [
            {
              name: "Efficient Frontier (Markowitz)",
              type: "line",
              smooth: true,
              data: frontier,
              lineStyle: { width: 3, color: "#E3120B" },
              areaStyle: { color: "rgba(227,18,11,0.08)" },
              markPoint: {
                symbolSize: 13,
                data: [
                  { name: "Tangency Market Portfolio", coord: [tangencyIdx, frontier[tangencyIdx]], itemStyle: { color: "#146C43", borderColor: "#FFF", borderWidth: 2 }, label: { show: true, position: "top", formatter: "Market M", color: "#146C43", fontWeight: 700, fontSize: 10 } },
                ],
              },
            },
            {
              name: "Capital Market Line (CML)",
              type: "line",
              data: cml,
              lineStyle: { width: 2.5, type: "dashed", color: "#006BA2" },
              showSymbol: false,
              markLine: {
                silent: true,
                symbol: "none",
                lineStyle: { type: "dotted", color: "#59554E" },
                data: [{ yAxis: +rf.toFixed(2), label: { formatter: `Rf=${rf.toFixed(1)}%`, position: "insideStartTop", fontSize: 10 } }],
              },
            },
          ],
        },
      };
    }

    case "trade_comparative_gravity": {
      const prod = 0.8 + p1 * 0.015;
      const openness = 0.5 + p2 * 0.015;
      const fxDep = (p3 - 40) * 0.45;
      const quarters = ["T0", "Q1", "Q2", "Q3", "Q4", "Q5", "Q6", "Q7", "Q8"];
      const jCurve = quarters.map((_, idx) => {
        if (idx === 0) return 0;
        const dip = -Math.exp(-idx * 0.6) * Math.abs(fxDep) * 0.45;
        const gain = (1 - Math.exp(-idx * 0.38)) * fxDep * 0.8 * openness * prod;
        return +(dip + gain).toFixed(2);
      });
      const netGain = jCurve[jCurve.length - 1];
      const mlSum = 0.7 + openness * 0.6;

      return {
        sliders,
        presets,
        explanation: {
          headline: `Dinamika Kurva J menghasilkan Saldo Dagang Q8 = ${netGain >= 0 ? "+" : ""}${netGain.toFixed(2)} pp (Marshall–Lerner = ${mlSum.toFixed(2)})`,
          causalNarrative:
            mlSum > 1
              ? `Pada Q1–Q2 harga impor lebih mahal memicu penurunan neraca sesaat, lalu elastisitas volume ekspor mengambil alih sehingga neraca membaik ke +${netGain.toFixed(2)} pp di Q8.`
              : `Elastisitas perdagangan (${mlSum.toFixed(2)} < 1) terlalu kaku sehingga depresiasi gagal memulihkan neraca perdagangan bersih.`,
          regimeTag: netGain >= 0 ? "Marshall–Lerner Terpenuhi" : "Defisit Persisten",
          regimeTone: netGain >= 0 ? "positive" : "negative",
        },
        kpis: [
          { label: "Dampak Neraca Dagang (Q8)", value: `${netGain >= 0 ? "+" : ""}${netGain.toFixed(2)} pp`, tone: netGain >= 0 ? "positive" : "negative" },
          { label: "Indeks Spesialisasi Komparatif", value: `${(prod * openness).toFixed(2)}x`, tone: "neutral" },
          { label: "Elastisitas Marshall–Lerner", value: `${mlSum.toFixed(2)}`, note: mlSum > 1 ? "> 1 (Membaik)" : "< 1 (Kaku)", tone: mlSum > 1 ? "positive" : "negative" },
        ],
        option: {
          ...TERMINAL_CHART_BASE,
          legend: { top: 0, textStyle: { fontSize: 10, color: "#4A4640" } },
          grid: { top: 36, left: 48, right: 24, bottom: 28, containLabel: true },
          xAxis: { type: "category", data: quarters, axisLabel: { fontSize: 10 } },
          yAxis: { type: "value", name: "Net Trade Balance (pp)", splitLine: { lineStyle: { color: "#D6D1C7", type: "dashed" } } },
          series: [
            {
              name: "Dinamika Kurva J & Keunggulan Dagang",
              type: "line",
              smooth: true,
              data: jCurve,
              lineStyle: { width: 3, color: "#006BA2" },
              areaStyle: { color: "rgba(0,107,162,0.12)" },
              markArea: {
                silent: true,
                data: [
                  [{ yAxis: 0, itemStyle: { color: "rgba(20, 108, 67, 0.05)" } }, { yAxis: 40 }],
                  [{ yAxis: -40, itemStyle: { color: "rgba(227, 18, 11, 0.05)" } }, { yAxis: 0 }],
                ],
              },
              markLine: { silent: true, lineStyle: { type: "solid", color: "#121212", width: 1.5 }, data: [{ yAxis: 0 }] },
              markPoint: {
                symbolSize: 12,
                data: [
                  { type: "min", name: "J-Dip", itemStyle: { color: "#E3120B" }, label: { formatter: "J-Dip", fontSize: 9 } },
                  { type: "max", name: "Q8 Gain", itemStyle: { color: "#146C43" }, label: { formatter: "Pemulihan", fontSize: 9 } },
                ],
              },
            },
          ],
        },
      };
    }

    case "business_cycle_impulse": {
      const mag = (p1 - 20) * 0.06;
      const rho = 0.45 + p2 * 0.0048;
      const damp = 0.25 + p3 * 0.005;
      const horizon = Array.from({ length: 21 }, (_, t) => `Q${t}`);
      const outputIrf = horizon.map((_, t) => +(mag * Math.pow(rho, t) * Math.cos(t * damp * 0.45)).toFixed(2));
      const inflIrf = horizon.map((_, t) => +(mag * 0.55 * Math.pow(rho * 0.94, Math.max(0, t - 1)) * Math.sin(t * damp * 0.35 + 0.5)).toFixed(2));

      return {
        sliders,
        presets,
        explanation: {
          headline: `Impulse Response Function (IRF): Kejutan Awal ${outputIrf[0] >= 0 ? "+" : ""}${outputIrf[0].toFixed(2)} pp meluruh di Q20 ke ${outputIrf[20].toFixed(2)} pp`,
          causalNarrative: `Koefisien persistensi siklus ρ = ${rho.toFixed(2)} menentukan berapa lama guncangan bertahan, sementara redaman kebijakan mempercepat kembalinya output dan inflasi ke garis nol steady state.`,
          regimeTag: rho > 0.8 ? "Persistensi Siklus Tinggi" : "Konvergensi Stabil",
          regimeTone: rho > 0.8 ? "negative" : "positive",
        },
        kpis: [
          { label: "Kejutan Puncak Output", value: `${outputIrf[0] >= 0 ? "+" : ""}${outputIrf[0].toFixed(2)} pp`, tone: outputIrf[0] >= 0 ? "positive" : "negative" },
          { label: "Persistensi Siklus (ρ)", value: `${rho.toFixed(2)}`, tone: "neutral" },
          { label: "Sisa Deviasi Kuartal 20", value: `${outputIrf[20].toFixed(2)} pp`, tone: "neutral" },
        ],
        option: {
          ...TERMINAL_CHART_BASE,
          legend: { top: 0, textStyle: { fontSize: 10, color: "#4A4640" } },
          grid: { top: 36, left: 48, right: 24, bottom: 28, containLabel: true },
          xAxis: { type: "category", data: horizon, axisLabel: { fontSize: 10 } },
          yAxis: { type: "value", name: "Deviasi (pp)", splitLine: { lineStyle: { color: "#D6D1C7", type: "dashed" } } },
          series: [
            {
              name: "Impulse Output PDB (y)",
              type: "line",
              smooth: true,
              data: outputIrf,
              lineStyle: { width: 3, color: "#E3120B" },
              areaStyle: { color: "rgba(227,18,11,0.09)" },
              markLine: { silent: true, lineStyle: { type: "solid", color: "#121212", width: 1.3 }, data: [{ yAxis: 0 }] },
            },
            { name: "Respons Inflasi (π)", type: "line", smooth: true, data: inflIrf, lineStyle: { width: 2.5, color: "#006BA2" } },
          ],
        },
      };
    }

    case "econometric_distribution":
    default: {
      const pers = 0.5 + p1 * 0.0048;
      const rev = 0.1 + p2 * 0.006;
      const amp = 0.5 + p3 * 0.03;
      const tAxis = Array.from({ length: 24 }, (_, t) => `T+${t}`);
      const meanPath = tAxis.map((_, t) => +(Math.exp(-rev * t * 0.4) * amp * 1.4).toFixed(2));
      const upperBand = tAxis.map((_, t) => +(meanPath[t] + 1.96 * amp * Math.sqrt(1 + pers * t * 0.14)).toFixed(2));
      const lowerBand = tAxis.map((_, t) => +(meanPath[t] - 1.96 * amp * Math.sqrt(1 + pers * t * 0.14)).toFixed(2));
      const bandWidth = upperBand.map((u, idx) => +(u - lowerBand[idx]).toFixed(2));
      const halfLife = Math.max(1, Math.round(Math.log(2) / rev));

      return {
        sliders,
        presets,
        explanation: {
          headline: `Fan Chart Ketidakpastian 95% CI dengan Half-Life Mean Reversion ${halfLife} periode`,
          causalNarrative: `Persistensi GARCH α+β = ${pers.toFixed(3)} melebarkan koridor kepercayaan 95% menjadi ±${((upperBand[23] - lowerBand[23]) / 2).toFixed(2)} pada horizon T+23 sementara kecepatan mean-reversion menarik estimasi pusat kembali ke jangka panjang.`,
          regimeTag: pers > 0.9 ? "Klastering Volatilitas Tinggi" : "Pita Ketidakpastian Terkendali",
          regimeTone: pers > 0.9 ? "negative" : "positive",
        },
        kpis: [
          { label: "Persistensi (α + β)", value: `${pers.toFixed(3)}`, tone: pers > 0.9 ? "negative" : "positive" },
          { label: "Mean Reversion Half-Life", value: `${halfLife} periode`, tone: "neutral" },
          { label: "Lebar Pita 95% (T+23)", value: `±${((upperBand[23] - lowerBand[23]) / 2).toFixed(2)}`, tone: "neutral" },
        ],
        option: {
          ...TERMINAL_CHART_BASE,
          legend: { top: 0, textStyle: { fontSize: 10, color: "#4A4640" } },
          grid: { top: 36, left: 48, right: 24, bottom: 28, containLabel: true },
          xAxis: { type: "category", data: tAxis, axisLabel: { fontSize: 10 } },
          yAxis: { type: "value", name: "Respons / CI 95%", splitLine: { lineStyle: { color: "#D6D1C7", type: "dashed" } } },
          series: [
            {
              name: "Batas Bawah 95% CI",
              type: "line",
              smooth: true,
              stack: "ci95_band",
              data: lowerBand,
              lineStyle: { width: 1.5, type: "dashed", color: "#006BA2" },
              areaStyle: { opacity: 0 },
              showSymbol: false,
            },
            {
              name: "Koridor 95% CI",
              type: "line",
              smooth: true,
              stack: "ci95_band",
              data: bandWidth,
              lineStyle: { opacity: 0 },
              areaStyle: { color: "rgba(0, 107, 162, 0.14)" },
              showSymbol: false,
            },
            {
              name: "Estimasi Kondisional",
              type: "line",
              smooth: true,
              data: meanPath,
              lineStyle: { width: 3, color: "#E3120B" },
              showSymbol: false,
              markLine: {
                silent: true,
                symbol: "none",
                lineStyle: { type: "dashed", color: "#146C43", width: 1.5 },
                data: [
                  {
                    xAxis: Math.min(23, halfLife),
                    label: { formatter: `Half-Life T+${halfLife}`, position: "insideEndTop", color: "#146C43", fontSize: 10, fontWeight: 700 },
                  },
                ],
              },
            },
          ],
        },
      };
    }
  }
}
