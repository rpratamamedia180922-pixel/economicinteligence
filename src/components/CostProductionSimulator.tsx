import { useMemo, useState } from "react";
import * as echarts from "echarts";
import {
  Bookmark,
  Factory,
  Globe,
  RotateCcw,
  Save,
  Sliders,
  Trash2,
  TrendingUp,
} from "lucide-react";
import { ChartContainer, TERMINAL_CHART_BASE } from "./ChartContainer";
import { KpiCard } from "./UiPrimitives";
import {
  COST_CASE_STUDIES,
  COST_PRESETS,
  CostCaseStudy,
  CostProductionParams,
  DEFAULT_COST_PARAMS,
  ProductionDecisionStatus,
  SavedCostScenario,
  buildDiminishingReturnsSweep,
  buildFixedCostLeverageSweep,
  buildPriceDecisionSweep,
  clearCostScenarios,
  deleteCostScenario,
  loadSavedCostScenarios,
  runCostProductionSimulation,
  saveCostScenario,
} from "../engines/costProductionEngine";

type CostTab = "curves" | "production" | "cases" | "scenarios";
type GlobalMode = "margin_leverage" | "bep_shutdown";

function statusColor(status: ProductionDecisionStatus): string {
  if (status === "Laba Ekonomi Positif (P > ATC)") return "#146C43";
  if (status === "Titik Impas / Laba Normal (P ≈ ATC)") return "#006BA2";
  if (status === "Rugi, Tetap Operasi (AVC ≤ P < ATC)") return "#B45309";
  return "#E3120B";
}

function statusTone(
  status: ProductionDecisionStatus
): "positive" | "negative" | "warning" | "neutral" {
  if (status === "Laba Ekonomi Positif (P > ATC)") return "positive";
  if (status === "Titik Impas / Laba Normal (P ≈ ATC)") return "neutral";
  if (status === "Rugi, Tetap Operasi (AVC ≤ P < ATC)") return "warning";
  return "negative";
}

interface SliderSpec {
  key: keyof CostProductionParams;
  label: string;
  min: number;
  max: number;
  step: number;
  unit: string;
  hint: string;
}

const PRICE_COST_SLIDERS: SliderSpec[] = [
  {
    key: "marketPriceKIdr",
    label: "Harga Jual Pasar (P)",
    min: 20,
    max: 240,
    step: 2,
    unit: "rb Rp/unit",
    hint: "Mengatur garis pendapatan marjinal; dibandingkan langsung dengan minimum ATC dan AVC.",
  },
  {
    key: "fixedCostMIdr",
    label: "Biaya Tetap Bulanan (FC)",
    min: 2,
    max: 80,
    step: 1,
    unit: "jt Rp/bln",
    hint: "Sewa ruko, mesin, dan depresiasi. Menggeser ATC & BEP, tetapi tidak mengubah MC maupun AVC.",
  },
  {
    key: "materialCostKIdr",
    label: "Biaya Bahan Baku & Energi",
    min: 8,
    max: 110,
    step: 2,
    unit: "rb Rp/unit",
    hint: "Biaya variabel langsung yang menaikkan kurva AVC, ATC, dan MC secara bersamaan.",
  },
  {
    key: "wagePerLaborIdx",
    label: "Indeks Upah Tenaga Kerja Variabel",
    min: 15,
    max: 95,
    step: 1,
    unit: "poin",
    hint: "Mencerminkan tekanan biaya lembur dan upah pekerja produksi terhadap biaya unit.",
  },
  {
    key: "unitTaxKIdr",
    label: "Pajak Spesifik / Cukai per Unit",
    min: 0,
    max: 45,
    step: 1,
    unit: "rb Rp/unit",
    hint: "Pajak per unit menggeser langsung kurva MC dan AVC ke atas sehingga memangkas output optimal.",
  },
];

const PRODUCTION_SCALE_SLIDERS: SliderSpec[] = [
  {
    key: "capacityScaleIdx",
    label: "Kapasitas Pabrik & Skala Ekonomi",
    min: 25,
    max: 95,
    step: 1,
    unit: "poin",
    hint: "Kapasitas besar melandaikan kurva MC dan memperluas zona skala ekonomi (ATC menurun).",
  },
  {
    key: "techEfficiencyIdx",
    label: "Efisiensi Teknologi (TFP)",
    min: 20,
    max: 95,
    step: 1,
    unit: "poin",
    hint: "Otomasi dan inovasi menurunkan biaya per unit serta menaikkan kurva produk total (TP).",
  },
  {
    key: "diminishingReturnsIdx",
    label: "Intensitas Hasil Marjinal Menurun",
    min: 15,
    max: 95,
    step: 1,
    unit: "poin",
    hint: "Kepadatan ruang kerja mempercepat lonjakan MC (diseconomies of scale) pada output tinggi.",
  },
  {
    key: "marketPowerIdx",
    label: "Kekuatan Harga (0 = Persaingan Sempurna)",
    min: 0,
    max: 70,
    step: 2,
    unit: "poin",
    hint: "Di atas 0, kurva permintaan miring ke bawah sehingga MR berada di bawah harga pasar P.",
  },
  {
    key: "selectedOutputQ",
    label: "Volume Produksi Pilihan (Evaluasi Q)",
    min: 50,
    max: 1000,
    step: 25,
    unit: "unit",
    hint: "Bandingkan laba pada volume pilihan Anda melawan laba maksimum pada titik Q* optimal.",
  },
];

export function CostProductionSimulator() {
  const [activeTab, setActiveTab] = useState<CostTab>("curves");
  const [selectedCaseId, setSelectedCaseId] = useState<string>(
    COST_CASE_STUDIES[0].id
  );
  const [params, setParams] = useState<CostProductionParams>({
    ...DEFAULT_COST_PARAMS,
  });
  const [globalMode, setGlobalMode] = useState<GlobalMode>("margin_leverage");
  const [savedScenarios, setSavedScenarios] = useState<SavedCostScenario[]>(
    () => loadSavedCostScenarios()
  );
  const [scenarioName, setScenarioName] = useState<string>("");
  const [statusNotice, setStatusNotice] = useState<{
    text: string;
    tone: "info" | "warn";
  } | null>(null);

  const activeCase =
    COST_CASE_STUDIES.find((c) => c.id === selectedCaseId) ??
    COST_CASE_STUDIES[0];

  const result = useMemo(
    () => runCostProductionSimulation(params),
    [params]
  );

  const priceSweep = useMemo(
    () => (activeTab === "production" ? buildPriceDecisionSweep(params) : []),
    [activeTab, params]
  );

  const fcSweep = useMemo(
    () =>
      activeTab === "production" ? buildFixedCostLeverageSweep(params) : [],
    [activeTab, params]
  );

  const drSweep = useMemo(
    () =>
      activeTab === "production" ? buildDiminishingReturnsSweep(params) : [],
    [activeTab, params]
  );

  const globalBenchmarks = useMemo(() => {
    return COST_CASE_STUDIES.map((cs) => ({
      cs,
      sim: runCostProductionSimulation(cs.defaultParams),
    }));
  }, []);

  const handleSelectCase = (id: string) => {
    const next = COST_CASE_STUDIES.find((c) => c.id === id);
    if (!next) return;
    setSelectedCaseId(id);
    setParams({ ...next.defaultParams });
    setStatusNotice({
      text: `Studi kasus ${next.shortLabel} dimuat (${next.categoryTag}).`,
      tone: "info",
    });
  };

  const handleApplyPreset = (presetId: string) => {
    const preset = COST_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setParams({ ...preset.params });
    setStatusNotice({
      text: `Prasetel "${preset.label}" diterapkan ke kurva biaya & produksi.`,
      tone: "info",
    });
  };

  const handleReset = () => {
    setSelectedCaseId(COST_CASE_STUDIES[0].id);
    setParams({ ...DEFAULT_COST_PARAMS });
    setStatusNotice({
      text: "Parameter dikembalikan ke basis Kedai Kopi & F&B Perkotaan Indonesia.",
      tone: "info",
    });
  };

  const handleLoadCase = (cs: CostCaseStudy) => {
    setSelectedCaseId(cs.id);
    setParams({ ...cs.defaultParams });
    setActiveTab("curves");
    setStatusNotice({
      text: `Studi kasus ${cs.episode} dimuat ke panggung kurva.`,
      tone: "info",
    });
  };

  const handleSaveScenario = () => {
    const trimmed = scenarioName.trim();
    if (!trimmed) {
      setStatusNotice({
        text: "Masukkan nama skenario terlebih dahulu sebelum menyimpan.",
        tone: "warn",
      });
      return;
    }
    const next = saveCostScenario(trimmed, activeCase, params, result);
    setSavedScenarios(next);
    setScenarioName("");
    setStatusNotice({
      text: `Skenario "${trimmed}" tersimpan (${next.length}/6 slot terisi).`,
      tone: "info",
    });
  };

  const handleLoadScenario = (sc: SavedCostScenario) => {
    setSelectedCaseId(sc.caseId);
    setParams({ ...sc.params });
    setActiveTab("curves");
    setStatusNotice({
      text: `Skenario "${sc.name}" dimuat kembali ke simulator.`,
      tone: "info",
    });
  };

  // Tab 1 Chart A: Classical Unit Cost Curves (ATC, AVC, AFC, MC, Price / MR)
  const unitCurvesOption = useMemo<echarts.EChartsCoreOption>(() => {
    const pts = result.costCurves.filter((c) => c.q >= 50);
    const labels = pts.map((c) => `${c.q}`);
    return {
      ...TERMINAL_CHART_BASE,
      legend: {
        top: 0,
        right: 0,
        itemWidth: 12,
        itemHeight: 8,
        textStyle: { fontSize: 10.5, color: "#3F3D39" },
      },
      grid: { top: 38, left: 48, right: 24, bottom: 26, containLabel: true },
      xAxis: {
        type: "category",
        name: "Output Q (unit)",
        nameLocation: "middle",
        nameGap: 18,
        nameTextStyle: { color: "#59554E", fontSize: 10 },
        data: labels,
        axisLine: { lineStyle: { color: "#D6D1C7" } },
        axisLabel: { color: "#59554E", fontSize: 10.5 },
      },
      yAxis: {
        type: "value",
        name: "rb Rp / unit",
        max: 260,
        nameTextStyle: { color: "#59554E", fontSize: 10 },
        splitLine: { lineStyle: { color: "#EDE9E0" } },
        axisLabel: { color: "#59554E", fontSize: 11 },
      },
      series: [
        {
          name: "MC (Biaya Marjinal)",
          type: "line",
          smooth: true,
          showSymbol: false,
          lineStyle: { width: 2.6, color: "#E3120B" },
          itemStyle: { color: "#E3120B" },
          data: pts.map((c) => c.mcKIdr),
        },
        {
          name: "ATC (Biaya Total Rata-Rata)",
          type: "line",
          smooth: true,
          showSymbol: false,
          lineStyle: { width: 2.4, color: "#006BA2" },
          itemStyle: { color: "#006BA2" },
          data: pts.map((c) => c.atcKIdr),
        },
        {
          name: "AVC (Biaya Variabel Rata-Rata)",
          type: "line",
          smooth: true,
          showSymbol: false,
          lineStyle: { width: 2.2, color: "#B45309" },
          itemStyle: { color: "#B45309" },
          data: pts.map((c) => c.avcKIdr),
        },
        {
          name: "AFC (Biaya Tetap Rata-Rata)",
          type: "line",
          smooth: true,
          showSymbol: false,
          lineStyle: { width: 1.6, type: "dotted", color: "#787268" },
          itemStyle: { color: "#787268" },
          data: pts.map((c) => c.afcKIdr),
        },
        {
          name: params.marketPowerIdx > 0 ? "MR (Pendapatan Marjinal)" : "Harga Pasar P = MR",
          type: "line",
          showSymbol: false,
          lineStyle: { width: 2.2, type: "dashed", color: "#146C43" },
          itemStyle: { color: "#146C43" },
          data: pts.map((c) =>
            params.marketPowerIdx > 0 ? c.mrKIdr : c.priceKIdr
          ),
        },
      ],
    };
  }, [result.costCurves, params.marketPowerIdx]);

  // Tab 1 Chart B: Total Revenue (TR) vs Total Cost (TC = FC + VC)
  const trTcOption = useMemo<echarts.EChartsCoreOption>(() => {
    const pts = result.costCurves;
    return {
      ...TERMINAL_CHART_BASE,
      legend: {
        top: 0,
        right: 0,
        itemWidth: 12,
        itemHeight: 8,
        textStyle: { fontSize: 10.5, color: "#3F3D39" },
      },
      grid: { top: 38, left: 48, right: 44, bottom: 26, containLabel: true },
      xAxis: {
        type: "category",
        name: "Output Q (unit)",
        nameLocation: "middle",
        nameGap: 18,
        nameTextStyle: { color: "#59554E", fontSize: 10 },
        data: pts.map((c) => `${c.q}`),
        axisLine: { lineStyle: { color: "#D6D1C7" } },
        axisLabel: { color: "#59554E", fontSize: 10.5 },
      },
      yAxis: [
        {
          type: "value",
          name: "TR / TC (jt Rp)",
          nameTextStyle: { color: "#59554E", fontSize: 10 },
          splitLine: { lineStyle: { color: "#EDE9E0" } },
          axisLabel: { color: "#59554E", fontSize: 11 },
        },
        {
          type: "value",
          name: "Laba (jt Rp)",
          nameTextStyle: { color: "#146C43", fontSize: 10 },
          splitLine: { show: false },
          axisLabel: { color: "#146C43", fontSize: 11 },
        },
      ],
      series: [
        {
          name: "TR (Total Pendapatan)",
          type: "line",
          smooth: true,
          showSymbol: false,
          lineStyle: { width: 2.5, color: "#146C43" },
          itemStyle: { color: "#146C43" },
          data: pts.map((c) => c.trMIdr),
        },
        {
          name: "TC (Total Biaya = FC + VC)",
          type: "line",
          smooth: true,
          showSymbol: false,
          lineStyle: { width: 2.5, color: "#E3120B" },
          itemStyle: { color: "#E3120B" },
          data: pts.map((c) => c.tcMIdr),
        },
        {
          name: "FC (Biaya Tetap)",
          type: "line",
          showSymbol: false,
          lineStyle: { width: 1.6, type: "dashed", color: "#B45309" },
          itemStyle: { color: "#B45309" },
          data: pts.map((c) => c.fcMIdr),
        },
        {
          name: "Laba / Rugi (jt Rp)",
          type: "bar",
          yAxisIndex: 1,
          barMaxWidth: 14,
          itemStyle: {
            color: (p: { value: number }) =>
              p.value >= 0
                ? "rgba(20, 108, 67, 0.28)"
                : "rgba(227, 18, 11, 0.22)",
          },
          data: pts.map((c) => c.profitMIdr),
        },
      ],
    };
  }, [result.costCurves]);

  // Tab 2 Chart A: Production Function (TP, AP, MP vs Labor)
  const prodCurveOption = useMemo<echarts.EChartsCoreOption>(() => {
    const pts = result.productionCurves;
    return {
      ...TERMINAL_CHART_BASE,
      legend: {
        top: 0,
        right: 0,
        itemWidth: 12,
        itemHeight: 8,
        textStyle: { fontSize: 10.5, color: "#3F3D39" },
      },
      grid: { top: 38, left: 48, right: 48, bottom: 26, containLabel: true },
      xAxis: {
        type: "category",
        name: "Tenaga Kerja L (org)",
        nameLocation: "middle",
        nameGap: 18,
        nameTextStyle: { color: "#59554E", fontSize: 10 },
        data: pts.map((p) => `${p.labor}`),
        axisLine: { lineStyle: { color: "#D6D1C7" } },
        axisLabel: { color: "#59554E", fontSize: 10.5 },
      },
      yAxis: [
        {
          type: "value",
          name: "TP (unit)",
          nameTextStyle: { color: "#006BA2", fontSize: 10 },
          splitLine: { lineStyle: { color: "#EDE9E0" } },
          axisLabel: { color: "#006BA2", fontSize: 11 },
        },
        {
          type: "value",
          name: "AP / MP (unit/org)",
          nameTextStyle: { color: "#E3120B", fontSize: 10 },
          splitLine: { show: false },
          axisLabel: { color: "#E3120B", fontSize: 11 },
        },
      ],
      series: [
        {
          name: "TP (Produk Total)",
          type: "line",
          smooth: true,
          lineStyle: { width: 2.5, color: "#006BA2" },
          itemStyle: { color: "#006BA2" },
          areaStyle: { color: "rgba(0, 107, 162, 0.08)" },
          data: pts.map((p) => p.tp),
        },
        {
          name: "AP (Produk Rata-Rata)",
          type: "line",
          yAxisIndex: 1,
          smooth: true,
          lineStyle: { width: 2.2, color: "#146C43" },
          itemStyle: { color: "#146C43" },
          data: pts.map((p) => p.ap),
        },
        {
          name: "MP (Produk Marjinal)",
          type: "line",
          yAxisIndex: 1,
          smooth: true,
          lineStyle: { width: 2.2, type: "dashed", color: "#E3120B" },
          itemStyle: { color: "#E3120B" },
          data: pts.map((p) => p.mp),
        },
      ],
    };
  }, [result.productionCurves]);

  // Tab 2 Chart B: Market Price vs Profit & Decision Regime
  const priceSweepOption = useMemo<echarts.EChartsCoreOption>(() => {
    return {
      ...TERMINAL_CHART_BASE,
      legend: {
        top: 0,
        right: 0,
        itemWidth: 12,
        itemHeight: 8,
        textStyle: { fontSize: 10.5, color: "#3F3D39" },
      },
      grid: { top: 38, left: 48, right: 48, bottom: 24, containLabel: true },
      xAxis: {
        type: "category",
        data: priceSweep.map((d) => `Rp ${d.marketPriceKIdr} rb`),
        axisLine: { lineStyle: { color: "#D6D1C7" } },
        axisLabel: { color: "#59554E", fontSize: 10.5 },
      },
      yAxis: [
        {
          type: "value",
          name: "Laba (jt Rp)",
          nameTextStyle: { color: "#146C43", fontSize: 10 },
          splitLine: { lineStyle: { color: "#EDE9E0" } },
          axisLabel: { color: "#146C43", fontSize: 11 },
        },
        {
          type: "value",
          name: "Output Q* (unit)",
          nameTextStyle: { color: "#006BA2", fontSize: 10 },
          splitLine: { show: false },
          axisLabel: { color: "#006BA2", fontSize: 11 },
        },
      ],
      series: [
        {
          name: "Laba Ekonomi (jt Rp/bln)",
          type: "bar",
          barMaxWidth: 20,
          itemStyle: {
            color: (p: { value: number }) =>
              p.value >= 0 ? "#146C43" : "#E3120B",
          },
          data: priceSweep.map((d) => d.economicProfitMIdr),
        },
        {
          name: "Output Optimal Q* (unit)",
          type: "line",
          yAxisIndex: 1,
          smooth: true,
          lineStyle: { width: 2.5, color: "#006BA2" },
          itemStyle: { color: "#006BA2" },
          data: priceSweep.map((d) => d.optimalOutputQ),
        },
      ],
    };
  }, [priceSweep]);

  // Tab 2 Chart C: Fixed Cost & Operating Leverage Sweep
  const fcSweepOption = useMemo<echarts.EChartsCoreOption>(() => {
    return {
      ...TERMINAL_CHART_BASE,
      legend: {
        top: 0,
        right: 0,
        itemWidth: 12,
        itemHeight: 8,
        textStyle: { fontSize: 10.5, color: "#3F3D39" },
      },
      grid: { top: 38, left: 48, right: 48, bottom: 24, containLabel: true },
      xAxis: {
        type: "category",
        data: fcSweep.map((d) => `Rp ${d.fixedCostMIdr} jt`),
        axisLine: { lineStyle: { color: "#D6D1C7" } },
        axisLabel: { color: "#59554E", fontSize: 10.5 },
      },
      yAxis: [
        {
          type: "value",
          name: "Harga Impas (rb Rp)",
          nameTextStyle: { color: "#B45309", fontSize: 10 },
          splitLine: { lineStyle: { color: "#EDE9E0" } },
          axisLabel: { color: "#B45309", fontSize: 11 },
        },
        {
          type: "value",
          name: "Operating Leverage (×)",
          nameTextStyle: { color: "#006BA2", fontSize: 10 },
          splitLine: { show: false },
          axisLabel: { color: "#006BA2", fontSize: 11 },
        },
      ],
      series: [
        {
          name: "Harga Impas / Min ATC (rb Rp)",
          type: "line",
          smooth: true,
          lineStyle: { width: 2.5, color: "#B45309" },
          itemStyle: { color: "#B45309" },
          data: fcSweep.map((d) => d.breakEvenPriceKIdr),
        },
        {
          name: "Degree of Operating Leverage (×)",
          type: "bar",
          yAxisIndex: 1,
          barMaxWidth: 20,
          itemStyle: { color: "rgba(0, 107, 162, 0.35)" },
          data: fcSweep.map((d) => d.degreeOfOperatingLeverage),
        },
      ],
    };
  }, [fcSweep]);

  // Tab 3 Chart: Indonesia & Classical Benchmark Cases
  const globalBenchmarkOption = useMemo<echarts.EChartsCoreOption>(() => {
    const labels = globalBenchmarks.map((b) => b.cs.shortLabel);
    const isMargin = globalMode === "margin_leverage";
    return {
      ...TERMINAL_CHART_BASE,
      legend: {
        top: 0,
        right: 0,
        itemWidth: 12,
        itemHeight: 8,
        textStyle: { fontSize: 11, color: "#3F3D39" },
      },
      grid: { top: 38, left: 48, right: 48, bottom: 28, containLabel: true },
      xAxis: {
        type: "category",
        data: labels,
        axisLine: { lineStyle: { color: "#D6D1C7" } },
        axisLabel: { color: "#59554E", fontSize: 10.5, interval: 0, rotate: 12 },
      },
      yAxis: isMargin
        ? [
            {
              type: "value",
              name: "Laba (jt Rp)",
              nameTextStyle: { color: "#146C43", fontSize: 10 },
              splitLine: { lineStyle: { color: "#EDE9E0" } },
              axisLabel: { color: "#146C43", fontSize: 11 },
            },
            {
              type: "value",
              name: "Leverage (×)",
              nameTextStyle: { color: "#006BA2", fontSize: 10 },
              splitLine: { show: false },
              axisLabel: { color: "#006BA2", fontSize: 11 },
            },
          ]
        : [
            {
              type: "value",
              name: "rb Rp / unit",
              nameTextStyle: { color: "#59554E", fontSize: 10 },
              splitLine: { lineStyle: { color: "#EDE9E0" } },
              axisLabel: { color: "#59554E", fontSize: 11 },
            },
          ],
      series: isMargin
        ? [
            {
              name: "Laba Ekonomi (jt Rp/bln)",
              type: "bar",
              barMaxWidth: 26,
              itemStyle: { color: "#146C43" },
              data: globalBenchmarks.map((b) => b.sim.economicProfitMIdr),
            },
            {
              name: "Operating Leverage (×)",
              type: "bar",
              yAxisIndex: 1,
              barMaxWidth: 26,
              itemStyle: { color: "#006BA2" },
              data: globalBenchmarks.map(
                (b) => b.sim.degreeOfOperatingLeverage
              ),
            },
          ]
        : [
            {
              name: "Harga Impas / Min ATC (rb Rp)",
              type: "bar",
              barMaxWidth: 26,
              itemStyle: { color: "#B45309" },
              data: globalBenchmarks.map((b) => b.sim.breakEvenPriceKIdr),
            },
            {
              name: "Harga Tutup Usaha / Min AVC (rb Rp)",
              type: "bar",
              barMaxWidth: 26,
              itemStyle: { color: "#E3120B" },
              data: globalBenchmarks.map((b) => b.sim.shutdownPriceKIdr),
            },
          ],
    };
  }, [globalBenchmarks, globalMode]);

  return (
    <section
      id="cost-production-simulator"
      className="glass-bento p-5 space-y-5 scroll-mt-28"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E6E2DA] pb-3.5">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#59554E]">
            <Factory className="h-3.5 w-3.5 text-[#006BA2]" aria-hidden="true" />
            <span>Kurva AFC · AVC · ATC · MC</span>
            <span aria-hidden="true">·</span>
            <span>Hasil Marjinal Menurun (TP/AP/MP)</span>
            <span aria-hidden="true">·</span>
            <span>BEP &amp; Shutdown Point</span>
          </div>
          <h2 className="mt-1 font-serif text-xl font-bold leading-snug text-[#121212]">
            Simulator Struktur Biaya, Produksi &amp; Titik Impas Usaha
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-[#59554E] max-w-4xl">
            Pelajari teori perusahaan ekonomi mikro secara interaktif: amati perpotongan kurva MC terhadap AVC dan ATC, uji aturan maksimisasi laba P = MC, identifikasi titik impas (BEP) serta titik tutup usaha sementara, dan bandingkan struktur biaya UMKM Indonesia dengan kasus klasik.
          </p>
        </div>

        <button
          type="button"
          onClick={handleReset}
          className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-[#D6D1C7] bg-white px-3 py-1.5 text-xs font-semibold text-[#121212] transition-colors duration-150 hover:border-[#006BA2] hover:text-[#006BA2]"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          Reset Basis Kopi RI
        </button>
      </div>

      {/* Case Selector Strip */}
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="mr-1 text-[11px] font-semibold text-[#59554E]">
          Industri &amp; Teori:
        </span>
        {COST_CASE_STUDIES.map((cs) => {
          const active = cs.id === activeCase.id;
          return (
            <button
              key={cs.id}
              type="button"
              onClick={() => handleSelectCase(cs.id)}
              className={`min-h-[32px] whitespace-nowrap shrink-0 rounded px-2.5 py-1 text-xs font-medium transition-colors duration-150 ${
                active
                  ? "bg-[#121212] text-white"
                  : "border border-[#D6D1C7] bg-white text-[#3F3D39] hover:border-[#006BA2] hover:text-[#006BA2]"
              }`}
            >
              {cs.shortLabel}
            </button>
          );
        })}
      </div>

      {statusNotice && (
        <div
          className={`rounded-md border px-3.5 py-2 text-xs ${
            statusNotice.tone === "warn"
              ? "border-[#B45309]/40 bg-[#FFFBEB] text-[#92400E]"
              : "border-[#D6D1C7] bg-[#FAF8F5] text-[#3F3D39]"
          }`}
        >
          {statusNotice.text}
        </div>
      )}

      {/* 4 Primary KPI Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          title="Laba / Rugi Ekonomi"
          value={`${result.economicProfitMIdr >= 0 ? "+" : ""}Rp ${result.economicProfitMIdr.toFixed(1)} jt`}
          deltaText={`Pada Q Pilihan (${params.selectedOutputQ}): ${result.selectedProfitMIdr >= 0 ? "+" : ""}Rp ${result.selectedProfitMIdr.toFixed(1)} jt`}
          deltaTone={
            result.economicProfitMIdr > 0.35
              ? "positive"
              : result.economicProfitMIdr >= -0.35
              ? "neutral"
              : "negative"
          }
          meta={[
            `DOL ${result.degreeOfOperatingLeverage.toFixed(2)}×`,
            `Harga Rp ${params.marketPriceKIdr} rb`,
          ]}
        />
        <KpiCard
          title="Titik Impas (BEP)"
          value={
            result.breakEvenUnits !== null
              ? `${result.breakEvenUnits} unit`
              : "Belum Tercapai"
          }
          deltaText={`Min ATC: Rp ${result.breakEvenPriceKIdr.toFixed(1)} rb/unit`}
          deltaTone={result.breakEvenUnits !== null ? "positive" : "warning"}
          meta={[
            `Q Min ATC ${result.minAtcOutputQ} unit`,
            `FC Rp ${params.fixedCostMIdr} jt`,
          ]}
        />
        <KpiCard
          title="Output Optimal (Q*)"
          value={`${result.optimalOutputQ} unit`}
          deltaText={`Batas Shutdown: Rp ${result.shutdownPriceKIdr.toFixed(1)} rb`}
          deltaTone={result.optimalOutputQ > 0 ? "neutral" : "negative"}
          meta={[
            `MC Rp ${result.marginalCostAtOptKIdr.toFixed(1)} rb`,
            `ATC Rp ${result.avgTotalCostAtOptKIdr.toFixed(1)} rb`,
          ]}
        />
        <KpiCard
          title="Keputusan Produksi"
          value={
            result.decisionStatus === "Laba Ekonomi Positif (P > ATC)"
              ? "Untung (P > ATC)"
              : result.decisionStatus === "Titik Impas / Laba Normal (P ≈ ATC)"
              ? "Impas (P ≈ ATC)"
              : result.decisionStatus === "Rugi, Tetap Operasi (AVC ≤ P < ATC)"
              ? "Bertahan Rugi"
              : "Tutup (P < AVC)"
          }
          deltaText={result.decisionStatus}
          deltaTone={statusTone(result.decisionStatus)}
          meta={[
            `Min AVC Q ${result.shutdownOutputQ}`,
            `Pajak Rp ${params.unitTaxKIdr} rb`,
          ]}
        />
      </div>

      {/* Main Two-Zone Educational Sandbox */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-start">
        {/* LEFT CONTROL DECK */}
        <div className="space-y-4 lg:col-span-5">
          {/* Quick Presets */}
          <div className="rounded-lg border border-[#D6D1C7] bg-[#FAF8F5] p-3.5 space-y-2.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#121212]">
              <Sliders className="h-3.5 w-3.5 text-[#006BA2]" aria-hidden="true" />
              Prasetel Keputusan Produksi &amp; Biaya
            </div>
            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {COST_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  title={preset.description}
                  onClick={() => handleApplyPreset(preset.id)}
                  className="rounded border border-[#D6D1C7] bg-white px-2.5 py-2 text-left text-[11px] font-medium text-[#121212] transition-colors duration-150 hover:border-[#006BA2] hover:text-[#006BA2]"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          {/* Group 1: Harga Pasar & Komponen Biaya */}
          <div className="rounded-lg border border-[#D6D1C7] bg-white p-4 space-y-3">
            <div className="border-b border-[#EDE9E0] pb-2 text-xs font-semibold text-[#121212]">
              Harga Pasar, Biaya Tetap &amp; Biaya Variabel
            </div>
            {PRICE_COST_SLIDERS.map((s) => (
              <div key={s.key} className="space-y-1">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <label
                    htmlFor={`cost-${s.key}`}
                    className="font-medium text-[#121212]"
                  >
                    {s.label}
                  </label>
                  <span className="font-mono-tabular shrink-0 font-bold text-[#B45309]">
                    {params[s.key]} {s.unit}
                  </span>
                </div>
                <input
                  id={`cost-${s.key}`}
                  type="range"
                  min={s.min}
                  max={s.max}
                  step={s.step}
                  value={params[s.key]}
                  onChange={(e) =>
                    setParams((prev) => ({
                      ...prev,
                      [s.key]: Number(e.target.value),
                    }))
                  }
                  className="w-full accent-[#B45309] cursor-pointer"
                />
                <p className="text-[10.5px] leading-snug text-[#59554E]">
                  {s.hint}
                </p>
              </div>
            ))}
          </div>

          {/* Group 2: Skala Produksi, Teknologi & Volume */}
          <div className="rounded-lg border border-[#D6D1C7] bg-white p-4 space-y-3">
            <div className="border-b border-[#EDE9E0] pb-2 text-xs font-semibold text-[#121212]">
              Kapasitas, Teknologi &amp; Hasil Marjinal Menurun
            </div>
            {PRODUCTION_SCALE_SLIDERS.map((s) => (
              <div key={s.key} className="space-y-1">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <label
                    htmlFor={`cost-${s.key}`}
                    className="font-medium text-[#121212]"
                  >
                    {s.label}
                  </label>
                  <span className="font-mono-tabular shrink-0 font-bold text-[#006BA2]">
                    {params[s.key]} {s.unit}
                  </span>
                </div>
                <input
                  id={`cost-${s.key}`}
                  type="range"
                  min={s.min}
                  max={s.max}
                  step={s.step}
                  value={params[s.key]}
                  onChange={(e) =>
                    setParams((prev) => ({
                      ...prev,
                      [s.key]: Number(e.target.value),
                    }))
                  }
                  className="w-full accent-[#006BA2] cursor-pointer"
                />
                <p className="text-[10.5px] leading-snug text-[#59554E]">
                  {s.hint}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* RIGHT VISUAL STAGE */}
        <div className="space-y-4 lg:col-span-7">
          {/* Tab Switcher */}
          <div
            role="tablist"
            aria-label="Tab analisis simulator struktur biaya dan produksi"
            className="flex items-center gap-1 overflow-x-auto rounded-md border border-[#D6D1C7] bg-[#FAF8F5] p-1"
          >
            {[
              {
                id: "curves" as const,
                label: "Kurva Biaya & Laba",
                icon: Factory,
              },
              {
                id: "production" as const,
                label: "Produksi & Sensitivitas",
                icon: TrendingUp,
              },
              { id: "cases" as const, label: "Kasus RI & Klasik", icon: Globe },
              {
                id: "scenarios" as const,
                label: `Tersimpan (${savedScenarios.length})`,
                icon: Bookmark,
              },
            ].map((t) => {
              const Icon = t.icon;
              const active = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveTab(t.id)}
                  className={`inline-flex min-h-[34px] items-center gap-1.5 whitespace-nowrap shrink-0 rounded px-3 py-1.5 text-xs font-medium transition-colors duration-150 ${
                    active
                      ? "bg-[#121212] text-white"
                      : "text-[#3F3D39] hover:bg-white hover:text-[#121212]"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  {t.label}
                </button>
              );
            })}
          </div>

          {/* Policy Diagnosis Strip */}
          <div className="rounded-lg border border-[#D6D1C7] bg-white px-4 py-3 space-y-1">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-[#59554E]">
                Analisis Keputusan Produksi ({activeCase.shortLabel})
              </span>
              <span
                className="font-mono-tabular font-bold"
                style={{ color: statusColor(result.decisionStatus) }}
              >
                {result.decisionStatus}
              </span>
            </div>
            <p className="text-xs leading-relaxed text-[#2C2A27]">
              {result.policySummary}
            </p>
          </div>

          {/* TAB 1: COST CURVES & TR/TC */}
          {activeTab === "curves" && (
            <div className="space-y-4">
              <ChartContainer
                title="Kurva Biaya Per Unit — MC Memotong Minimum AVC & ATC"
                subtitle="Amati titik tutup usaha (MC = AVC min), titik impas (MC = ATC min), dan output optimal (P = MC)"
                option={unitCurvesOption}
                height={275}
              />

              <ChartContainer
                title="Pendapatan Total (TR) vs Biaya Total (TC = FC + VC) & Laba"
                subtitle="Daerah di mana TR melampaui TC menunjukkan rentang output yang menghasilkan laba ekonomi positif"
                option={trTcOption}
                height={255}
              />

              {/* 4 Output Zones Summary Table */}
              <div className="overflow-x-auto rounded-lg border border-[#D6D1C7] bg-white">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#E6E2DA] bg-[#FAF8F5] text-[11px] font-semibold text-[#59554E]">
                    <tr>
                      <th className="px-3 py-2">Zona Output</th>
                      <th className="px-3 py-2 text-right">ATC (rb/unit)</th>
                      <th className="px-3 py-2 text-right">MC (rb/unit)</th>
                      <th className="px-3 py-2 text-right">Laba (jt Rp)</th>
                      <th className="px-3 py-2">Keterangan Mikro</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EDE9E0]">
                    {result.zones.map((z) => (
                      <tr key={z.zoneId} className="hover:bg-[#FAF8F5]/70">
                        <td className="px-3 py-2">
                          <div className="font-semibold text-[#121212]">
                            {z.label}
                          </div>
                          <div className="font-mono-tabular text-[11px] text-[#59554E]">
                            {z.rangeLabel}
                          </div>
                        </td>
                        <td className="font-mono-tabular px-3 py-2 text-right font-semibold text-[#006BA2]">
                          Rp {z.avgTotalCostKIdr.toFixed(1)}
                        </td>
                        <td className="font-mono-tabular px-3 py-2 text-right font-semibold text-[#E3120B]">
                          Rp {z.marginalCostKIdr.toFixed(1)}
                        </td>
                        <td
                          className={`font-mono-tabular px-3 py-2 text-right font-bold ${
                            z.profitMIdr >= 0
                              ? "text-[#146C43]"
                              : "text-[#E3120B]"
                          }`}
                        >
                          {z.profitMIdr >= 0 ? "+" : ""}
                          Rp {z.profitMIdr.toFixed(1)}
                        </td>
                        <td className="px-3 py-2 text-[11px] text-[#3F3D39]">
                          {z.economicNote}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 2: PRODUCTION FUNCTION & SENSITIVITY */}
          {activeTab === "production" && (
            <div className="space-y-4">
              <ChartContainer
                title="Fungsi Produksi Jangka Pendek — Kurva TP, AP & MP Tenaga Kerja"
                subtitle="Tahap I (hasil meningkat), Tahap II (hasil marjinal menurun), hingga Tahap III (MP negatif akibat kepadatan)"
                option={prodCurveOption}
                height={255}
              />

              <ChartContainer
                title="Sensitivitas 1 — Harga Pasar (Rp 20–220 rb) vs Laba & Output Optimal"
                subtitle="Menunjukkan peralihan rasional dari Shutdown (Q* = 0), bertahan rugi, hingga laba ekonomi positif"
                option={priceSweepOption}
                height={245}
              />

              <ChartContainer
                title="Sensitivitas 2 — Biaya Tetap (Rp 5–80 jt) & Operating Leverage"
                subtitle={`Kenaikan biaya tetap mengerek harga impas (min ATC) & leverage, sementara biaya variabel & MC tetap konstan (MC@600 pada DR saat ini: Rp ${
                  drSweep[3]?.marginalCostAt600KIdr?.toFixed(1) ?? "—"
                } rb)`}
                option={fcSweepOption}
                height={245}
              />
            </div>
          )}

          {/* TAB 3: INDONESIA & CLASSICAL CASE STUDIES */}
          {activeTab === "cases" && (
            <div className="space-y-4">
              <ChartContainer
                title="Perbandingan Lintas Model — UMKM RI vs Ilustrasi Teori Klasik"
                subtitle="Bandingkan laba ekonomi, operating leverage, harga impas (min ATC), dan harga tutup usaha (min AVC)"
                option={globalBenchmarkOption}
                height={265}
                rightSlot={
                  <div className="flex items-center gap-1 rounded border border-[#D6D1C7] bg-[#FAF8F5] p-0.5">
                    <button
                      type="button"
                      onClick={() => setGlobalMode("margin_leverage")}
                      className={`whitespace-nowrap shrink-0 rounded px-2 py-1 text-[11px] font-medium transition-colors ${
                        globalMode === "margin_leverage"
                          ? "bg-[#121212] text-white"
                          : "text-[#3F3D39] hover:text-[#121212]"
                      }`}
                    >
                      Laba vs Leverage
                    </button>
                    <button
                      type="button"
                      onClick={() => setGlobalMode("bep_shutdown")}
                      className={`whitespace-nowrap shrink-0 rounded px-2 py-1 text-[11px] font-medium transition-colors ${
                        globalMode === "bep_shutdown"
                          ? "bg-[#121212] text-white"
                          : "text-[#3F3D39] hover:text-[#121212]"
                      }`}
                    >
                      BEP vs Shutdown
                    </button>
                  </div>
                }
              />

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {globalBenchmarks.map(({ cs, sim }) => (
                  <div
                    key={cs.id}
                    className={`rounded-lg border p-3.5 space-y-2 transition-colors ${
                      cs.id === activeCase.id
                        ? "border-[#006BA2] bg-[#F6FAFD]"
                        : "border-[#D6D1C7] bg-white"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#59554E]">
                          <span>{cs.categoryTag}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono-tabular">{cs.period}</span>
                        </div>
                        <h4 className="mt-0.5 font-serif text-sm font-bold text-[#121212]">
                          {cs.episode}
                        </h4>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleLoadCase(cs)}
                        className="shrink-0 whitespace-nowrap rounded border border-[#D6D1C7] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#121212] hover:border-[#006BA2] hover:text-[#006BA2]"
                      >
                        Muat ke Sandbox
                      </button>
                    </div>

                    <p className="text-xs leading-relaxed text-[#3F3D39]">
                      {cs.contextSummary}
                    </p>
                    <div className="border-t border-[#EDE9E0] pt-1.5 text-[11px] leading-relaxed text-[#59554E]">
                      <strong className="text-[#121212]">
                        Pelajaran Struktural:
                      </strong>{" "}
                      {cs.structuralLesson}
                    </div>
                    <div className="font-mono-tabular flex flex-wrap items-center gap-3 border-t border-[#EDE9E0] pt-2 text-[11px] text-[#3F3D39]">
                      <span>Q*: {sim.optimalOutputQ} unit</span>
                      <span>
                        Laba: {sim.economicProfitMIdr >= 0 ? "+" : ""}Rp{" "}
                        {sim.economicProfitMIdr.toFixed(1)} jt
                      </span>
                      <span>Impas: Rp {sim.breakEvenPriceKIdr.toFixed(0)} rb</span>
                      <span>AVC Min: Rp {sim.shutdownPriceKIdr.toFixed(0)} rb</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 4: SAVED SCENARIOS */}
          {activeTab === "scenarios" && (
            <div className="space-y-4">
              <div className="rounded-lg border border-[#D6D1C7] bg-[#FAF8F5] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-serif text-sm font-bold text-[#121212]">
                      Simpan Skenario Biaya &amp; Produksi (Maks. 6 Slot)
                    </h3>
                    <p className="text-[11px] text-[#59554E]">
                      Simpan kombinasi harga jual, biaya tetap, bahan baku, dan kapasitas produksi di browser lokal.
                    </p>
                  </div>
                  {savedScenarios.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setSavedScenarios(clearCostScenarios());
                        setStatusNotice({
                          text: "Semua skenario biaya & produksi tersimpan telah dihapus.",
                          tone: "info",
                        });
                      }}
                      className="inline-flex items-center gap-1 whitespace-nowrap rounded border border-[#D6D1C7] bg-white px-2.5 py-1 text-[11px] font-medium text-[#B91C1C] hover:border-[#B91C1C]"
                    >
                      <Trash2 className="h-3 w-3" aria-hidden="true" />
                      Hapus Semua
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={scenarioName}
                    onChange={(e) => setScenarioName(e.target.value)}
                    placeholder="Contoh: Kopi Ruko 25 jt + Harga 135 rb + Pajak 5 rb"
                    className="min-w-[220px] flex-1 rounded border border-[#D6D1C7] bg-white px-3 py-1.5 text-xs text-[#121212] focus:border-[#006BA2] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleSaveScenario}
                    className="btn-red-gradient inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded px-3.5 py-1.5 text-xs font-semibold"
                  >
                    <Save className="h-3.5 w-3.5" aria-hidden="true" />
                    Simpan Skenario
                  </button>
                </div>
              </div>

              {savedScenarios.length === 0 ? (
                <div className="rounded-lg border border-[#D6D1C7] bg-white p-6 text-center text-xs text-[#59554E]">
                  Belum ada skenario biaya &amp; produksi tersimpan. Sesuaikan slider di kiri lalu simpan skenario Anda di sini.
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                    {savedScenarios.map((sc) => (
                      <div
                        key={sc.id}
                        className="rounded-lg border border-[#D6D1C7] bg-white p-3 space-y-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="text-[11px] text-[#59554E]">
                              {sc.caseLabel} · {sc.decisionStatus}
                            </div>
                            <div className="font-serif text-sm font-bold text-[#121212]">
                              {sc.name}
                            </div>
                          </div>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleLoadScenario(sc)}
                              className="rounded border border-[#D6D1C7] bg-[#FAF8F5] px-2 py-1 text-[11px] font-semibold text-[#006BA2] hover:border-[#006BA2]"
                            >
                              Muat
                            </button>
                            <button
                              type="button"
                              aria-label={`Hapus ${sc.name}`}
                              onClick={() =>
                                setSavedScenarios(deleteCostScenario(sc.id))
                              }
                              className="rounded border border-[#D6D1C7] bg-white p-1 text-[#59554E] hover:border-[#B91C1C] hover:text-[#B91C1C]"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </div>

                        <div className="font-mono-tabular flex flex-wrap items-center gap-3 text-[11px] text-[#3F3D39]">
                          <span>Q*: {sc.optimalOutputQ} unit</span>
                          <span>
                            Laba: {sc.economicProfitMIdr >= 0 ? "+" : ""}Rp{" "}
                            {sc.economicProfitMIdr.toFixed(1)} jt
                          </span>
                          <span>Impas: Rp {sc.breakEvenPriceKIdr.toFixed(0)} rb</span>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Comparison Table */}
                  <div className="overflow-x-auto rounded-lg border border-[#D6D1C7] bg-white">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-[#E6E2DA] bg-[#FAF8F5] text-[11px] font-semibold text-[#59554E]">
                        <tr>
                          <th className="px-3 py-2">Nama Skenario</th>
                          <th className="px-3 py-2 text-right">Output Q*</th>
                          <th className="px-3 py-2 text-right">Laba Ekonomi</th>
                          <th className="px-3 py-2 text-right">Min ATC</th>
                          <th className="px-3 py-2 text-right">Min AVC</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EDE9E0]">
                        {savedScenarios.map((sc) => (
                          <tr key={`tbl-${sc.id}`}>
                            <td className="px-3 py-2 font-semibold text-[#121212]">
                              {sc.name}
                            </td>
                            <td className="font-mono-tabular px-3 py-2 text-right font-semibold text-[#006BA2]">
                              {sc.optimalOutputQ} unit
                            </td>
                            <td
                              className={`font-mono-tabular px-3 py-2 text-right font-bold ${
                                sc.economicProfitMIdr >= 0
                                  ? "text-[#146C43]"
                                  : "text-[#E3120B]"
                              }`}
                            >
                              {sc.economicProfitMIdr >= 0 ? "+" : ""}Rp{" "}
                              {sc.economicProfitMIdr.toFixed(1)} jt
                            </td>
                            <td className="font-mono-tabular px-3 py-2 text-right text-[#B45309]">
                              Rp {sc.breakEvenPriceKIdr.toFixed(1)} rb
                            </td>
                            <td className="font-mono-tabular px-3 py-2 text-right font-semibold text-[#E3120B]">
                              Rp {sc.shutdownPriceKIdr.toFixed(1)} rb
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
