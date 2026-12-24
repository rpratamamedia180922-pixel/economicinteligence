import { useMemo, useState } from "react";
import * as echarts from "echarts";
import {
  Bookmark,
  Crown,
  Globe,
  RotateCcw,
  Save,
  Scale,
  ShieldCheck,
  Sliders,
  Trash2,
  TrendingUp,
} from "lucide-react";
import { ChartContainer, TERMINAL_CHART_BASE } from "./ChartContainer";
import { KpiCard } from "./UiPrimitives";
import {
  DEFAULT_MONOPOLY_PARAMS,
  MONOPOLY_CASE_STUDIES,
  MONOPOLY_PRESETS,
  MonopolyCaseStudy,
  MonopolyPricingParams,
  PricingRegime,
  REGIME_LABELS,
  SavedMonopolyScenario,
  buildArbitrageSweep,
  buildDeepWelfareBreakdown,
  buildMcMarkupSweep,
  buildTaxVsPerfectPdAnalysis,
  buildWelfareAnalysis,
  clearMonopolyScenarios,
  deleteMonopolyScenario,
  loadSavedMonopolyScenarios,
  runMonopolyPricingSimulation,
  runPolicyCrossSubsidyMarginSimulation,
  saveMonopolyScenario,
} from "../engines/monopolyPricingEngine";

type MonopolyTab =
  | "model"
  | "welfare"
  | "policy"
  | "sensitivity"
  | "cases"
  | "scenarios";
type WelfareView = "overview" | "breakdown" | "tax_compare";
type GlobalMode = "profit_dwl" | "cs_output";

function fmtNum(v: number, digits = 1): string {
  return v.toLocaleString("id-ID", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

function fmtSignedJt(v: number): string {
  const sign = v > 0 ? "+" : v < 0 ? "−" : "";
  return `${sign}Rp ${fmtNum(Math.abs(v))} jt`;
}

function regimeColor(regime: PricingRegime): string {
  if (regime === "competitive") return "#146C43";
  if (regime === "first_degree") return "#006BA2";
  if (regime === "second_degree") return "#0F766E";
  if (regime === "third_degree") return "#B45309";
  return "#E3120B";
}

interface SliderSpec {
  key: keyof Exclude<MonopolyPricingParams, "pricingRegime">;
  label: string;
  min: number;
  max: number;
  step: number;
  unit: string;
  hint: string;
}

const SLIDER_GROUPS: Array<{ title: string; items: SliderSpec[] }> = [
  {
    title: "Biaya & Regulasi Harga",
    items: [
      {
        key: "marginalCostKIdr",
        label: "Biaya Marjinal (MC)",
        min: 10,
        max: 110,
        step: 2,
        unit: "rb Rp",
        hint: "Biaya tambahan konstan per unit produksi.",
      },
      {
        key: "fixedCostMIdr",
        label: "Biaya Tetap (FC)",
        min: 0,
        max: 1800,
        step: 50,
        unit: "jt Rp",
        hint: "Menggeser laba bersih tanpa mengubah output optimal.",
      },
      {
        key: "regulationCapKIdr",
        label: "Batas Harga Regulator (0 = bebas)",
        min: 0,
        max: 220,
        step: 5,
        unit: "rb Rp",
        hint: "Jika > 0, membatasi tarif maks monopoli.",
      },
    ],
  },
  {
    title: "Dua Segmen Pasar (A & B)",
    items: [
      {
        key: "segAInterceptKIdr",
        label: "Kemauan Bayar Segmen A",
        min: 120,
        max: 260,
        step: 5,
        unit: "rb Rp",
        hint: "Kelompok bernilai tinggi (bisnis / korporasi).",
      },
      {
        key: "segAElasticityIdx",
        label: "Elastisitas Segmen A",
        min: 15,
        max: 80,
        step: 1,
        unit: "poin",
        hint: "Makin rendah makin inelastis (markup lebih besar).",
      },
      {
        key: "segBInterceptKIdr",
        label: "Kemauan Bayar Segmen B",
        min: 70,
        max: 200,
        step: 5,
        unit: "rb Rp",
        hint: "Kelompok sensitif harga (pelajar / ritel).",
      },
      {
        key: "segBElasticityIdx",
        label: "Elastisitas Segmen B",
        min: 25,
        max: 95,
        step: 1,
        unit: "poin",
        hint: "Makin tinggi makin elastis (tarif lebih rendah).",
      },
    ],
  },
  {
    title: "Mekanisme Diskriminasi",
    items: [
      {
        key: "blockTiersSpreadIdx",
        label: "Sebaran Blok Derajat 2",
        min: 20,
        max: 90,
        step: 2,
        unit: "poin",
        hint: "Mengatur jarak harga antar 3 blok volume.",
      },
      {
        key: "arbitrageLeakagePct",
        label: "Kebocoran Arbitrase Derajat 3",
        min: 0,
        max: 60,
        step: 2,
        unit: "%",
        hint: "Jual-ulang antar segmen mengikis selisih tarif P_A − P_B.",
      },
    ],
  },
];

export function MonopolyPricingSimulator() {
  const [activeTab, setActiveTab] = useState<MonopolyTab>("model");
  const [welfareView, setWelfareView] = useState<WelfareView>("overview");
  const [unitTaxKIdr, setUnitTaxKIdr] = useState<number>(24);
  const [crossSubsidySurchargeKIdr, setCrossSubsidySurchargeKIdr] =
    useState<number>(18);
  const [maxProfitMarginPct, setMaxProfitMarginPct] = useState<number>(30);
  const [selectedCaseId, setSelectedCaseId] = useState<string>(
    MONOPOLY_CASE_STUDIES[0].id
  );
  const [params, setParams] = useState<MonopolyPricingParams>({
    ...DEFAULT_MONOPOLY_PARAMS,
  });
  const [globalMode, setGlobalMode] = useState<GlobalMode>("profit_dwl");
  const [savedScenarios, setSavedScenarios] = useState<SavedMonopolyScenario[]>(
    () => loadSavedMonopolyScenarios()
  );
  const [scenarioName, setScenarioName] = useState<string>("");
  const [statusNotice, setStatusNotice] = useState<{
    text: string;
    tone: "info" | "warn";
  } | null>(null);

  const activeCase =
    MONOPOLY_CASE_STUDIES.find((c) => c.id === selectedCaseId) ??
    MONOPOLY_CASE_STUDIES[0];

  const result = useMemo(
    () => runMonopolyPricingSimulation(params),
    [params]
  );

  const welfareAnalysis = useMemo(
    () => buildWelfareAnalysis(result, params),
    [result, params]
  );

  const deepBreakdown = useMemo(
    () => buildDeepWelfareBreakdown(result, params),
    [result, params]
  );

  const taxComparison = useMemo(
    () => buildTaxVsPerfectPdAnalysis(params, unitTaxKIdr),
    [params, unitTaxKIdr]
  );

  const policySim = useMemo(
    () =>
      runPolicyCrossSubsidyMarginSimulation(params, {
        crossSubsidySurchargeKIdr,
        maxProfitMarginPct,
      }),
    [params, crossSubsidySurchargeKIdr, maxProfitMarginPct]
  );

  const mcSweep = useMemo(
    () => (activeTab === "sensitivity" ? buildMcMarkupSweep(params) : []),
    [activeTab, params]
  );

  const arbitrageSweep = useMemo(
    () => (activeTab === "sensitivity" ? buildArbitrageSweep(params) : []),
    [activeTab, params]
  );

  const benchmarkResults = useMemo(
    () =>
      MONOPOLY_CASE_STUDIES.map((cs) => ({
        cs,
        sim: runMonopolyPricingSimulation(cs.defaultParams),
      })),
    []
  );

  const handleSelectCase = (id: string) => {
    const next = MONOPOLY_CASE_STUDIES.find((c) => c.id === id);
    if (!next) return;
    setSelectedCaseId(id);
    setParams({ ...next.defaultParams });
    setStatusNotice({
      text: `Studi kasus ${next.shortLabel} dimuat (${next.categoryTag}).`,
      tone: "info",
    });
  };

  const handleApplyPreset = (presetId: string) => {
    const preset = MONOPOLY_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setParams({ ...preset.params });
    setStatusNotice({
      text: `Prasetel "${preset.label}" diterapkan.`,
      tone: "info",
    });
  };

  const handleReset = () => {
    setSelectedCaseId(MONOPOLY_CASE_STUDIES[0].id);
    setParams({ ...DEFAULT_MONOPOLY_PARAMS });
    setStatusNotice({
      text: "Parameter dikembalikan ke nilai bawaan.",
      tone: "info",
    });
  };

  const handleLoadCase = (cs: MonopolyCaseStudy) => {
    setSelectedCaseId(cs.id);
    setParams({ ...cs.defaultParams });
    setActiveTab("model");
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
    const next = saveMonopolyScenario(trimmed, activeCase, params, result);
    setSavedScenarios(next);
    setScenarioName("");
    setStatusNotice({
      text: `Skenario "${trimmed}" tersimpan (${next.length}/6 slot).`,
      tone: "info",
    });
  };

  const handleDeleteScenario = (id: string) => {
    setSavedScenarios(deleteMonopolyScenario(id));
    setStatusNotice({
      text: "Skenario dihapus dari penyimpanan lokal.",
      tone: "info",
    });
  };

  const handleClearScenarios = () => {
    setSavedScenarios(clearMonopolyScenarios());
    setStatusNotice({
      text: "Seluruh skenario tersimpan telah dibersihkan.",
      tone: "info",
    });
  };

  // ECharts 1: Aggregate Market Curve (Demand, MR, MC + optional 2nd-degree Block Rectangles)
  const aggregateOption = useMemo<echarts.EChartsOption>(() => {
    const series: echarts.SeriesOption[] = [];

    if (params.pricingRegime === "second_degree") {
      const fills = [
        "rgba(0, 107, 162, 0.28)",
        "rgba(15, 118, 110, 0.25)",
        "rgba(20, 108, 67, 0.22)",
      ];
      series.push({
        name: "Blok Harga (Derajat 2)",
        type: "custom",
        silent: false,
        z: 1,
        renderItem: (_p, api) => {
          const idx = api.value(3) as number;
          const x0 = api.value(0) as number;
          const x1 = api.value(1) as number;
          const pVal = api.value(2) as number;
          const tl = api.coord([x0, pVal]);
          const br = api.coord([x1, params.marginalCostKIdr]);
          return {
            type: "rect",
            shape: {
              x: tl[0],
              y: Math.min(tl[1], br[1]),
              width: Math.max(1, br[0] - tl[0]),
              height: Math.max(1, Math.abs(br[1] - tl[1])),
            },
            style: {
              fill: fills[idx] ?? fills[0],
              stroke: "#0F766E",
              lineWidth: 1,
            },
          };
        },
        data: result.blocks.map((bl, idx) => [
          bl.qStart,
          bl.qEnd,
          bl.priceKIdr,
          idx,
        ]),
      });
    } else if (params.pricingRegime === "first_degree") {
      // Shade entire triangle under demand above MC as captured producer surplus
      const triPts: Array<[number, number]> = result.curves
        .filter((c) => c.demandAggKIdr >= params.marginalCostKIdr)
        .map((c) => [c.q, c.demandAggKIdr]);
      if (triPts.length >= 2) {
        const lastQ = triPts[triPts.length - 1][0];
        const polyPts: Array<[number, number]> = [
          [0, params.marginalCostKIdr],
          ...triPts,
          [lastQ, params.marginalCostKIdr],
        ];
        series.push({
          name: "Surplus Ditangkap (100%)",
          type: "custom",
          silent: true,
          z: 1,
          renderItem: (_p, api) => ({
            type: "polygon",
            shape: { points: polyPts.map((pt) => api.coord(pt)) },
            style: { fill: "rgba(0, 107, 162, 0.22)", stroke: "transparent" },
          }),
          data: [[0]],
        });
      }
    }

    const markLines: Array<Record<string, unknown>> = [
      {
        xAxis: result.active.totalOutputKUnits,
        lineStyle: {
          color: regimeColor(params.pricingRegime),
          type: "dotted",
          width: 1.6,
        },
        label: {
          show: true,
          position: "insideEndTop",
          formatter: `Q*=${fmtNum(result.active.totalOutputKUnits)}`,
          color: regimeColor(params.pricingRegime),
          fontSize: 10,
          fontWeight: 700,
        },
      },
    ];
    if (params.regulationCapKIdr > 0) {
      markLines.push({
        yAxis: params.regulationCapKIdr,
        lineStyle: { color: "#E3120B", type: "dashed", width: 2 },
        label: {
          show: true,
          position: "insideEndTop",
          formatter: `Batas Harga: Rp ${params.regulationCapKIdr} rb`,
          color: "#E3120B",
          fontSize: 10,
          fontWeight: 700,
        },
      });
    }

    series.push(
      {
        name: "Permintaan Agregat (D)",
        type: "line",
        z: 4,
        showSymbol: false,
        data: result.curves.map((c) => [c.q, c.demandAggKIdr]),
        lineStyle: { color: "#006BA2", width: 2.4 },
        itemStyle: { color: "#006BA2" },
      },
      {
        name: "Pendapatan Marjinal (MR)",
        type: "line",
        z: 3,
        showSymbol: false,
        data: result.curves
          .filter((c) => c.mrApproxKIdr !== null)
          .map((c) => [c.q, c.mrApproxKIdr as number]),
        lineStyle: { color: "#B45309", width: 1.8, type: "dashed" },
        itemStyle: { color: "#B45309" },
      },
      {
        name: "Biaya Marjinal (MC)",
        type: "line",
        z: 4,
        showSymbol: false,
        data: result.curves.map((c) => [c.q, c.mcKIdr]),
        lineStyle: { color: "#146C43", width: 2.2 },
        itemStyle: { color: "#146C43" },
        markLine: {
          symbol: "none",
          silent: true,
          data: markLines as never,
        },
      },
      {
        name: "Titik Acuan",
        type: "scatter",
        z: 6,
        symbolSize: 9,
        data: [
          {
            name: `Kompetitif (Q=${fmtNum(result.competitive.totalOutputKUnits)}, P=${fmtNum(params.marginalCostKIdr)})`,
            value: [result.competitive.totalOutputKUnits, params.marginalCostKIdr],
            itemStyle: { color: "#146C43" },
          },
          {
            name: `Monopoli Tunggal (Q=${fmtNum(result.uniform.totalOutputKUnits)}, P=${fmtNum(result.uniform.avgPriceKIdr)})`,
            value: [result.uniform.totalOutputKUnits, result.uniform.avgPriceKIdr],
            itemStyle: { color: "#E3120B" },
          },
        ],
      }
    );

    return {
      ...TERMINAL_CHART_BASE,
      tooltip: {
        trigger: "item",
        backgroundColor: "#FFFFFF",
        borderColor: "#D6D1C7",
        borderWidth: 1,
        textStyle: { color: "#121212", fontSize: 11 },
        formatter: (raw: unknown) => {
          const item = raw as { seriesName?: string; name?: string; value?: number[] };
          if (item.seriesName === "Blok Harga (Derajat 2)" && Array.isArray(item.value)) {
            const bl = result.blocks[item.value[3]];
            if (bl) {
              return `<strong>${bl.tier}</strong><br/>Rentang: ${bl.qRangeLabel}<br/>Tarif: <strong>Rp ${fmtNum(bl.priceKIdr)} rb</strong><br/>Pendapatan: Rp ${fmtNum(bl.revenueMIdr)} jt`;
            }
          }
          if (item.seriesName === "Titik Acuan" && item.name) {
            return `<strong>${item.name}</strong>`;
          }
          if (Array.isArray(item.value) && item.value.length >= 2) {
            return `<strong>${item.seriesName}</strong><br/>Q = ${fmtNum(item.value[0])} rb · P = Rp ${fmtNum(item.value[1])} rb`;
          }
          return item.seriesName ?? "";
        },
      },
      legend: { top: 0, textStyle: { fontSize: 10, color: "#3F3D39" } },
      grid: { left: 52, right: 24, top: 38, bottom: 42 },
      xAxis: {
        type: "value",
        name: "Kuantitas Total (ribu unit)",
        nameLocation: "middle",
        nameGap: 25,
        min: 0,
        max: result.qMaxPlot,
        nameTextStyle: { color: "#59554E", fontSize: 11 },
        axisLabel: { color: "#59554E", fontSize: 10 },
        splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
      },
      yAxis: {
        type: "value",
        name: "rb Rp",
        min: 0,
        max: result.pMaxPlot,
        nameTextStyle: { color: "#59554E", fontSize: 10 },
        axisLabel: { color: "#59554E", fontSize: 10 },
        splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
      },
      series,
    };
  }, [result, params.pricingRegime, params.marginalCostKIdr, params.regulationCapKIdr]);

  // ECharts 2: Segment A vs B Price & Elasticity Comparison (3rd Degree)
  const segmentsOption = useMemo<echarts.EChartsOption>(() => {
    const segs = [result.segA, result.segB];
    return {
      ...TERMINAL_CHART_BASE,
      tooltip: {
        trigger: "axis",
        axisPointer: { type: "shadow" },
        backgroundColor: "#FFFFFF",
        borderColor: "#D6D1C7",
        borderWidth: 1,
        textStyle: { color: "#121212", fontSize: 11 },
      },
      legend: { top: 0, textStyle: { fontSize: 10, color: "#3F3D39" } },
      grid: { left: 48, right: 44, top: 34, bottom: 28 },
      xAxis: {
        type: "category",
        data: ["Segmen A (Bisnis)", "Segmen B (Pelajar)"],
        axisLabel: { color: "#121212", fontSize: 11, fontWeight: 600 },
      },
      yAxis: [
        {
          type: "value",
          name: "Harga (rb Rp)",
          axisLabel: { color: "#59554E", fontSize: 10 },
          splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
        },
        {
          type: "value",
          name: "Lerner",
          min: 0,
          max: 1,
          axisLabel: { color: "#59554E", fontSize: 10 },
          splitLine: { show: false },
        },
      ],
      series: [
        {
          name: "Harga Segmen (rb Rp)",
          type: "bar",
          data: segs.map((s) => s.priceKIdr),
          itemStyle: { color: "#B45309" },
          barMaxWidth: 38,
        },
        {
          name: "Biaya Marjinal (MC)",
          type: "bar",
          data: [params.marginalCostKIdr, params.marginalCostKIdr],
          itemStyle: { color: "#146C43" },
          barMaxWidth: 38,
        },
        {
          name: "Indeks Lerner",
          type: "line",
          yAxisIndex: 1,
          data: segs.map((s) => s.lernerIndex),
          lineStyle: { color: "#006BA2", width: 2.2 },
          itemStyle: { color: "#006BA2" },
        },
      ],
    };
  }, [result.segA, result.segB, params.marginalCostKIdr]);

  // ECharts 3: 5-Regime Welfare Stacked Comparison
  const regimeStackOption = useMemo<echarts.EChartsOption>(() => {
    return {
      ...TERMINAL_CHART_BASE,
      tooltip: {
        trigger: "axis",
        axisPointer: { type: "shadow" },
        backgroundColor: "#FFFFFF",
        borderColor: "#D6D1C7",
        borderWidth: 1,
        textStyle: { color: "#121212", fontSize: 11 },
      },
      legend: { top: 0, textStyle: { fontSize: 10, color: "#3F3D39" } },
      grid: { left: 56, right: 20, top: 34, bottom: 28 },
      xAxis: {
        type: "category",
        data: result.allRegimes.map((r) => r.shortLabel),
        axisLabel: { color: "#121212", fontSize: 10, fontWeight: 600 },
      },
      yAxis: {
        type: "value",
        name: "jt Rp",
        axisLabel: { color: "#59554E", fontSize: 10 },
        splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
      },
      series: [
        {
          name: "Surplus Konsumen",
          type: "bar",
          stack: "ts",
          barMaxWidth: 38,
          data: result.allRegimes.map((r) => r.consumerSurplusMIdr),
          itemStyle: { color: "#006BA2" },
        },
        {
          name: "Surplus Produsen (TR−TVC)",
          type: "bar",
          stack: "ts",
          barMaxWidth: 38,
          data: result.allRegimes.map((r) => r.operatingSurplusMIdr),
          itemStyle: { color: "#146C43" },
        },
        {
          name: "Deadweight Loss",
          type: "bar",
          stack: "ts",
          barMaxWidth: 38,
          data: result.allRegimes.map((r) => r.deadweightLossMIdr),
          itemStyle: { color: "#E3120B" },
        },
      ],
    };
  }, [result.allRegimes]);

  // ECharts 4: MC Markup Sweep
  const mcSweepOption = useMemo<echarts.EChartsOption>(
    () => ({
      ...TERMINAL_CHART_BASE,
      tooltip: {
        trigger: "axis",
        backgroundColor: "#FFFFFF",
        borderColor: "#D6D1C7",
        borderWidth: 1,
        textStyle: { color: "#121212", fontSize: 11 },
      },
      legend: { top: 0, textStyle: { fontSize: 10, color: "#3F3D39" } },
      grid: { left: 48, right: 44, top: 34, bottom: 28 },
      xAxis: {
        type: "category",
        data: mcSweep.map((d) => `${d.marginalCostKIdr}`),
        axisLabel: { color: "#59554E", fontSize: 10 },
      },
      yAxis: [
        {
          type: "value",
          name: "Harga (rb)",
          axisLabel: { color: "#59554E", fontSize: 10 },
          splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
        },
        {
          type: "value",
          name: "Lerner",
          min: 0,
          max: 1,
          axisLabel: { color: "#59554E", fontSize: 10 },
          splitLine: { show: false },
        },
      ],
      series: [
        {
          name: "Harga Monopoli Tunggal",
          type: "line",
          data: mcSweep.map((d) => d.uniformPriceKIdr),
          lineStyle: { color: "#B45309", width: 2.2 },
          itemStyle: { color: "#B45309" },
        },
        {
          name: "Indeks Lerner",
          type: "line",
          yAxisIndex: 1,
          data: mcSweep.map((d) => d.uniformLernerIndex),
          lineStyle: { color: "#006BA2", width: 2, type: "dashed" },
          itemStyle: { color: "#006BA2" },
        },
      ],
    }),
    [mcSweep]
  );

  // ECharts 5: Arbitrage Leakage Sweep
  const arbitrageOption = useMemo<echarts.EChartsOption>(
    () => ({
      ...TERMINAL_CHART_BASE,
      tooltip: {
        trigger: "axis",
        backgroundColor: "#FFFFFF",
        borderColor: "#D6D1C7",
        borderWidth: 1,
        textStyle: { color: "#121212", fontSize: 11 },
      },
      legend: { top: 0, textStyle: { fontSize: 10, color: "#3F3D39" } },
      grid: { left: 52, right: 44, top: 34, bottom: 28 },
      xAxis: {
        type: "category",
        data: arbitrageSweep.map((d) => `${d.arbitrageLeakagePct}%`),
        axisLabel: { color: "#59554E", fontSize: 10 },
      },
      yAxis: [
        {
          type: "value",
          name: "Laba (jt)",
          axisLabel: { color: "#59554E", fontSize: 10 },
          splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
        },
        {
          type: "value",
          name: "Gap P_A−P_B",
          axisLabel: { color: "#59554E", fontSize: 10 },
          splitLine: { show: false },
        },
      ],
      series: [
        {
          name: "Laba Derajat 3 (jt Rp)",
          type: "bar",
          data: arbitrageSweep.map((d) => d.profitThirdDegreeMIdr),
          itemStyle: { color: "#146C43" },
          barMaxWidth: 24,
        },
        {
          name: "Selisih Harga P_A−P_B (rb)",
          type: "line",
          yAxisIndex: 1,
          data: arbitrageSweep.map((d) => d.priceGapABKIdr),
          lineStyle: { color: "#E3120B", width: 2.2 },
          itemStyle: { color: "#E3120B" },
        },
      ],
    }),
    [arbitrageSweep]
  );

  // ECharts 6: Case Studies Comparison
  const benchmarkOption = useMemo<echarts.EChartsOption>(() => {
    const labels = benchmarkResults.map((b) => b.cs.shortLabel);
    if (globalMode === "profit_dwl") {
      return {
        ...TERMINAL_CHART_BASE,
        tooltip: {
          trigger: "axis",
          backgroundColor: "#FFFFFF",
          borderColor: "#D6D1C7",
          borderWidth: 1,
          textStyle: { color: "#121212", fontSize: 11 },
        },
        legend: { top: 0, textStyle: { fontSize: 10, color: "#3F3D39" } },
        grid: { left: 54, right: 48, top: 34, bottom: 42 },
        xAxis: {
          type: "category",
          data: labels,
          axisLabel: { color: "#59554E", fontSize: 10, interval: 0, rotate: 12 },
        },
        yAxis: [
          {
            type: "value",
            name: "Laba / DWL (jt)",
            axisLabel: { color: "#59554E", fontSize: 10 },
            splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
          },
        ],
        series: [
          {
            name: "Laba Bersih (jt Rp)",
            type: "bar",
            data: benchmarkResults.map((b) => b.sim.active.profitMIdr),
            itemStyle: { color: "#146C43" },
            barMaxWidth: 26,
          },
          {
            name: "Deadweight Loss (jt Rp)",
            type: "bar",
            data: benchmarkResults.map((b) => b.sim.active.deadweightLossMIdr),
            itemStyle: { color: "#E3120B" },
            barMaxWidth: 26,
          },
        ],
      };
    }

    return {
      ...TERMINAL_CHART_BASE,
      tooltip: {
        trigger: "axis",
        backgroundColor: "#FFFFFF",
        borderColor: "#D6D1C7",
        borderWidth: 1,
        textStyle: { color: "#121212", fontSize: 11 },
      },
      legend: { top: 0, textStyle: { fontSize: 10, color: "#3F3D39" } },
      grid: { left: 54, right: 48, top: 34, bottom: 42 },
      xAxis: {
        type: "category",
        data: labels,
        axisLabel: { color: "#59554E", fontSize: 10, interval: 0, rotate: 12 },
      },
      yAxis: [
        {
          type: "value",
          name: "CS (jt Rp)",
          axisLabel: { color: "#59554E", fontSize: 10 },
          splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
        },
        {
          type: "value",
          name: "Output (rb)",
          axisLabel: { color: "#59554E", fontSize: 10 },
          splitLine: { show: false },
        },
      ],
      series: [
        {
          name: "Surplus Konsumen (jt Rp)",
          type: "bar",
          data: benchmarkResults.map((b) => b.sim.active.consumerSurplusMIdr),
          itemStyle: { color: "#006BA2" },
          barMaxWidth: 26,
        },
        {
          name: "Total Output (rb unit)",
          type: "line",
          yAxisIndex: 1,
          data: benchmarkResults.map((b) => b.sim.active.totalOutputKUnits),
          lineStyle: { color: "#B45309", width: 2.2 },
          itemStyle: { color: "#B45309" },
        },
      ],
    };
  }, [benchmarkResults, globalMode]);

  // ECharts Welfare A: 100% Proportional Breakdown (CS% / PS% / DWL%)
  const welfareShareOption = useMemo<echarts.EChartsOption>(
    () => ({
      ...TERMINAL_CHART_BASE,
      tooltip: {
        trigger: "axis",
        axisPointer: { type: "shadow" },
        backgroundColor: "#FFFFFF",
        borderColor: "#D6D1C7",
        borderWidth: 1,
        textStyle: { color: "#121212", fontSize: 11 },
      },
      legend: { top: 0, textStyle: { fontSize: 10, color: "#3F3D39" } },
      grid: { left: 48, right: 20, top: 34, bottom: 28 },
      xAxis: {
        type: "category",
        data: welfareAnalysis.rows.map((r) => r.shortLabel),
        axisLabel: { color: "#121212", fontSize: 10, fontWeight: 600 },
      },
      yAxis: {
        type: "value",
        min: 0,
        max: 100,
        axisLabel: { color: "#59554E", fontSize: 10, formatter: "{value}%" },
        splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
      },
      series: [
        {
          name: "Surplus Konsumen (%)",
          type: "bar",
          stack: "share",
          barMaxWidth: 42,
          data: welfareAnalysis.rows.map((r) => r.csSharePct),
          itemStyle: { color: "#006BA2" },
        },
        {
          name: "Surplus Produsen (%)",
          type: "bar",
          stack: "share",
          barMaxWidth: 42,
          data: welfareAnalysis.rows.map((r) => r.psSharePct),
          itemStyle: { color: "#146C43" },
        },
        {
          name: "Deadweight Loss (%)",
          type: "bar",
          stack: "share",
          barMaxWidth: 42,
          data: welfareAnalysis.rows.map((r) => r.dwlSharePct),
          itemStyle: { color: "#E3120B" },
        },
      ],
    }),
    [welfareAnalysis.rows]
  );

  // ECharts Welfare B: Net Change (ΔCS, ΔPS, ΔDWL) vs Uniform Monopoly
  const welfareDeltaOption = useMemo<echarts.EChartsOption>(
    () => ({
      ...TERMINAL_CHART_BASE,
      tooltip: {
        trigger: "axis",
        axisPointer: { type: "shadow" },
        backgroundColor: "#FFFFFF",
        borderColor: "#D6D1C7",
        borderWidth: 1,
        textStyle: { color: "#121212", fontSize: 11 },
      },
      legend: { top: 0, textStyle: { fontSize: 10, color: "#3F3D39" } },
      grid: { left: 56, right: 20, top: 34, bottom: 28 },
      xAxis: {
        type: "category",
        data: welfareAnalysis.discriminationRows.map((r) => r.shortLabel),
        axisLabel: { color: "#121212", fontSize: 11, fontWeight: 600 },
      },
      yAxis: {
        type: "value",
        name: "Δ jt Rp",
        axisLabel: { color: "#59554E", fontSize: 10 },
        splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
      },
      series: [
        {
          name: "Δ Surplus Konsumen",
          type: "bar",
          barMaxWidth: 26,
          data: welfareAnalysis.discriminationRows.map((r) => r.deltaCsVsUniformMIdr),
          itemStyle: { color: "#006BA2" },
        },
        {
          name: "Δ Surplus Produsen",
          type: "bar",
          barMaxWidth: 26,
          data: welfareAnalysis.discriminationRows.map((r) => r.deltaPsVsUniformMIdr),
          itemStyle: { color: "#146C43" },
        },
        {
          name: "Δ Deadweight Loss",
          type: "bar",
          barMaxWidth: 26,
          data: welfareAnalysis.discriminationRows.map((r) => r.deltaDwlVsUniformMIdr),
          itemStyle: { color: "#E3120B" },
        },
      ],
    }),
    [welfareAnalysis.discriminationRows]
  );

  // ECharts Welfare C: Deep CS/PS Breakdown (Seg A CS, Seg B CS, PS Gross, DWL)
  const deepBreakdownOption = useMemo<echarts.EChartsOption>(
    () => ({
      ...TERMINAL_CHART_BASE,
      tooltip: {
        trigger: "axis",
        axisPointer: { type: "shadow" },
        backgroundColor: "#FFFFFF",
        borderColor: "#D6D1C7",
        borderWidth: 1,
        textStyle: { color: "#121212", fontSize: 11 },
      },
      legend: { top: 0, textStyle: { fontSize: 10, color: "#3F3D39" } },
      grid: { left: 56, right: 20, top: 36, bottom: 28 },
      xAxis: {
        type: "category",
        data: deepBreakdown.rows.map((r) => r.shortLabel),
        axisLabel: { color: "#121212", fontSize: 10, fontWeight: 600 },
      },
      yAxis: {
        type: "value",
        name: "jt Rp",
        axisLabel: { color: "#59554E", fontSize: 10 },
        splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
      },
      series: [
        {
          name: "CS Segmen A (Inelastis)",
          type: "bar",
          stack: "deep",
          barMaxWidth: 40,
          data: deepBreakdown.rows.map((r) => r.csSegAMIdr),
          itemStyle: { color: "#006BA2" },
        },
        {
          name: "CS Segmen B (Elastis)",
          type: "bar",
          stack: "deep",
          barMaxWidth: 40,
          data: deepBreakdown.rows.map((r) => r.csSegBMIdr),
          itemStyle: { color: "#38BDF8" },
        },
        {
          name: "Surplus Produsen Kotor (PS)",
          type: "bar",
          stack: "deep",
          barMaxWidth: 40,
          data: deepBreakdown.rows.map((r) => r.psGrossMIdr),
          itemStyle: { color: "#146C43" },
        },
        {
          name: "Deadweight Loss (DWL)",
          type: "bar",
          stack: "deep",
          barMaxWidth: 40,
          data: deepBreakdown.rows.map((r) => r.dwlMIdr),
          itemStyle: { color: "#E3120B" },
        },
      ],
    }),
    [deepBreakdown.rows]
  );

  // ECharts Tax A: Price-Wedge & Harberger DWL Triangle
  const taxWedgeOption = useMemo<echarts.EChartsOption>(() => {
    const mc = params.marginalCostKIdr;
    const mcTax = mc + taxComparison.unitTaxKIdr;
    const qTax = taxComparison.qTaxKUnits;
    const qComp = taxComparison.qCompKUnits;
    const series: echarts.SeriesOption[] = [];

    if (taxComparison.unitTaxKIdr > 0 && qTax > 0) {
      // Shaded Tax Revenue rectangle
      series.push({
        name: "Penerimaan Pajak (t × Q_t)",
        type: "custom",
        silent: true,
        z: 1,
        renderItem: (_p, api) => {
          const tl = api.coord([0, mcTax]);
          const br = api.coord([qTax, mc]);
          return {
            type: "rect",
            shape: {
              x: tl[0],
              y: Math.min(tl[1], br[1]),
              width: Math.max(1, br[0] - tl[0]),
              height: Math.max(1, Math.abs(br[1] - tl[1])),
            },
            style: { fill: "rgba(180, 83, 9, 0.22)", stroke: "#B45309", lineWidth: 1 },
          };
        },
        data: [[0]],
      });

      // Shaded Harberger DWL triangle
      if (qComp > qTax) {
        const triPts: Array<[number, number]> = [
          [qTax, mc],
          [qTax, mcTax],
          [qComp, mc],
        ];
        series.push({
          name: "DWL Harberger (½·t·ΔQ)",
          type: "custom",
          silent: true,
          z: 2,
          renderItem: (_p, api) => ({
            type: "polygon",
            shape: { points: triPts.map((pt) => api.coord(pt)) },
            style: { fill: "rgba(227, 18, 11, 0.28)", stroke: "#E3120B", lineWidth: 1 },
          }),
          data: [[0]],
        });
      }
    }

    series.push(
      {
        name: "Permintaan Agregat (D)",
        type: "line",
        z: 4,
        showSymbol: false,
        data: taxComparison.taxCurvePoints.map((pt) => [pt.q, pt.demandKIdr]),
        lineStyle: { color: "#006BA2", width: 2.3 },
        itemStyle: { color: "#006BA2" },
      },
      {
        name: "Biaya Marjinal (MC)",
        type: "line",
        z: 3,
        showSymbol: false,
        data: taxComparison.taxCurvePoints.map((pt) => [pt.q, pt.mcKIdr]),
        lineStyle: { color: "#146C43", width: 2 },
        itemStyle: { color: "#146C43" },
      },
      {
        name: "MC + Pajak (t)",
        type: "line",
        z: 4,
        showSymbol: false,
        data: taxComparison.taxCurvePoints.map((pt) => [pt.q, pt.mcPlusTaxKIdr]),
        lineStyle: { color: "#B45309", width: 2, type: "dashed" },
        itemStyle: { color: "#B45309" },
      }
    );

    const maxQ = taxComparison.taxCurvePoints[taxComparison.taxCurvePoints.length - 1]?.q ?? 100;
    const maxP = Math.ceil(Math.max(params.segAInterceptKIdr, params.segBInterceptKIdr, mcTax + 20) / 20) * 20;

    return {
      ...TERMINAL_CHART_BASE,
      tooltip: {
        trigger: "axis",
        backgroundColor: "#FFFFFF",
        borderColor: "#D6D1C7",
        borderWidth: 1,
        textStyle: { color: "#121212", fontSize: 11 },
      },
      legend: { top: 0, textStyle: { fontSize: 10, color: "#3F3D39" } },
      grid: { left: 50, right: 20, top: 38, bottom: 38 },
      xAxis: {
        type: "value",
        name: "Kuantitas (rb unit)",
        nameLocation: "middle",
        nameGap: 23,
        min: 0,
        max: maxQ,
        nameTextStyle: { color: "#59554E", fontSize: 10 },
        axisLabel: { color: "#59554E", fontSize: 10 },
        splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
      },
      yAxis: {
        type: "value",
        name: "rb Rp",
        min: 0,
        max: maxP,
        nameTextStyle: { color: "#59554E", fontSize: 10 },
        axisLabel: { color: "#59554E", fontSize: 10 },
        splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
      },
      series,
    };
  }, [taxComparison, params.marginalCostKIdr, params.segAInterceptKIdr, params.segBInterceptKIdr]);

  // ECharts Tax B: 100% Allocative Efficiency Comparison Stack (CS / PS / Tax / DWL)
  const taxShareOption = useMemo<echarts.EChartsOption>(
    () => ({
      ...TERMINAL_CHART_BASE,
      tooltip: {
        trigger: "axis",
        axisPointer: { type: "shadow" },
        backgroundColor: "#FFFFFF",
        borderColor: "#D6D1C7",
        borderWidth: 1,
        textStyle: { color: "#121212", fontSize: 11 },
      },
      legend: { top: 0, textStyle: { fontSize: 10, color: "#3F3D39" } },
      grid: { left: 48, right: 20, top: 36, bottom: 28 },
      xAxis: {
        type: "category",
        data: taxComparison.outcomes.map((o) => o.shortLabel),
        axisLabel: { color: "#121212", fontSize: 10, fontWeight: 600 },
      },
      yAxis: {
        type: "value",
        min: 0,
        max: 100,
        axisLabel: { color: "#59554E", fontSize: 10, formatter: "{value}%" },
        splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
      },
      series: [
        {
          name: "Surplus Konsumen (%)",
          type: "bar",
          stack: "taxshare",
          barMaxWidth: 42,
          data: taxComparison.outcomes.map((o) => o.csSharePct),
          itemStyle: { color: "#006BA2" },
        },
        {
          name: "Surplus Produsen (%)",
          type: "bar",
          stack: "taxshare",
          barMaxWidth: 42,
          data: taxComparison.outcomes.map((o) => o.psSharePct),
          itemStyle: { color: "#146C43" },
        },
        {
          name: "Penerimaan Pajak (%)",
          type: "bar",
          stack: "taxshare",
          barMaxWidth: 42,
          data: taxComparison.outcomes.map((o) => o.taxSharePct),
          itemStyle: { color: "#B45309" },
        },
        {
          name: "Deadweight Loss (%)",
          type: "bar",
          stack: "taxshare",
          barMaxWidth: 42,
          data: taxComparison.outcomes.map((o) => o.dwlSharePct),
          itemStyle: { color: "#E3120B" },
        },
      ],
    }),
    [taxComparison.outcomes]
  );

  // ECharts Tax C: Tax Rate Sweep (DWL Quadratic vs Laffer Revenue vs Uniform DWL benchmark)
  const taxSweepOption = useMemo<echarts.EChartsOption>(
    () => ({
      ...TERMINAL_CHART_BASE,
      tooltip: {
        trigger: "axis",
        backgroundColor: "#FFFFFF",
        borderColor: "#D6D1C7",
        borderWidth: 1,
        textStyle: { color: "#121212", fontSize: 11 },
      },
      legend: { top: 0, textStyle: { fontSize: 10, color: "#3F3D39" } },
      grid: { left: 54, right: 54, top: 36, bottom: 32 },
      xAxis: {
        type: "category",
        name: "t (rb)",
        data: taxComparison.taxSweep.map((pt) => `${pt.unitTaxKIdr}`),
        axisLabel: { color: "#59554E", fontSize: 10 },
      },
      yAxis: [
        {
          type: "value",
          name: "DWL (jt Rp)",
          axisLabel: { color: "#59554E", fontSize: 10 },
          splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
        },
        {
          type: "value",
          name: "Pajak (jt Rp)",
          axisLabel: { color: "#59554E", fontSize: 10 },
          splitLine: { show: false },
        },
      ],
      series: [
        {
          name: "DWL Pajak Kuantitas",
          type: "line",
          smooth: true,
          data: taxComparison.taxSweep.map((pt) => pt.dwlTaxMIdr),
          lineStyle: { color: "#E3120B", width: 2.3 },
          itemStyle: { color: "#E3120B" },
        },
        {
          name: "DWL Monopoli Tunggal (t = 0)",
          type: "line",
          showSymbol: false,
          data: taxComparison.taxSweep.map((pt) => pt.dwlUniformNoTaxMIdr),
          lineStyle: { color: "#59554E", width: 1.8, type: "dashed" },
          itemStyle: { color: "#59554E" },
        },
        {
          name: "DWL Derajat 1 (t = 0)",
          type: "line",
          showSymbol: false,
          data: taxComparison.taxSweep.map((pt) => pt.dwlFirstNoTaxMIdr),
          lineStyle: { color: "#006BA2", width: 2, type: "dotted" },
          itemStyle: { color: "#006BA2" },
        },
        {
          name: "Penerimaan Pajak Negara",
          type: "bar",
          yAxisIndex: 1,
          barMaxWidth: 20,
          data: taxComparison.taxSweep.map((pt) => pt.taxRevenueMIdr),
          itemStyle: { color: "rgba(180, 83, 9, 0.35)" },
        },
      ],
    }),
    [taxComparison.taxSweep]
  );

  // ECharts Policy A: Segment A vs Segment B Tariff Comparison
  const policyPriceOption = useMemo<echarts.EChartsOption>(
    () => ({
      ...TERMINAL_CHART_BASE,
      tooltip: {
        trigger: "axis",
        axisPointer: { type: "shadow" },
        backgroundColor: "#FFFFFF",
        borderColor: "#D6D1C7",
        borderWidth: 1,
        textStyle: { color: "#121212", fontSize: 11 },
      },
      legend: { top: 0, textStyle: { fontSize: 10, color: "#3F3D39" } },
      grid: { left: 50, right: 20, top: 36, bottom: 28 },
      xAxis: {
        type: "category",
        data: policySim.scenarios.map((s) => s.shortLabel),
        axisLabel: { color: "#121212", fontSize: 10, fontWeight: 600 },
      },
      yAxis: {
        type: "value",
        name: "rb Rp",
        axisLabel: { color: "#59554E", fontSize: 10 },
        splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
      },
      series: [
        {
          name: "Tarif Segmen A (Mampu)",
          type: "bar",
          barMaxWidth: 26,
          data: policySim.scenarios.map((s) => s.pSegAKIdr),
          itemStyle: { color: "#B45309" },
        },
        {
          name: "Tarif Segmen B (Rentan)",
          type: "bar",
          barMaxWidth: 26,
          data: policySim.scenarios.map((s) => s.pSegBKIdr),
          itemStyle: { color: "#006BA2" },
        },
        {
          name: "Biaya Marjinal (MC)",
          type: "line",
          showSymbol: false,
          data: policySim.scenarios.map(() => params.marginalCostKIdr),
          lineStyle: { color: "#146C43", width: 1.8, type: "dashed" },
          itemStyle: { color: "#146C43" },
        },
      ],
    }),
    [policySim.scenarios, params.marginalCostKIdr]
  );

  // ECharts Policy B: Welfare Breakdown Across Policy Scenarios
  const policyWelfareOption = useMemo<echarts.EChartsOption>(
    () => ({
      ...TERMINAL_CHART_BASE,
      tooltip: {
        trigger: "axis",
        axisPointer: { type: "shadow" },
        backgroundColor: "#FFFFFF",
        borderColor: "#D6D1C7",
        borderWidth: 1,
        textStyle: { color: "#121212", fontSize: 11 },
      },
      legend: { top: 0, textStyle: { fontSize: 10, color: "#3F3D39" } },
      grid: { left: 56, right: 20, top: 36, bottom: 28 },
      xAxis: {
        type: "category",
        data: policySim.scenarios.map((s) => s.shortLabel),
        axisLabel: { color: "#121212", fontSize: 10, fontWeight: 600 },
      },
      yAxis: {
        type: "value",
        name: "jt Rp",
        axisLabel: { color: "#59554E", fontSize: 10 },
        splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
      },
      series: [
        {
          name: "CS Segmen A (Mampu)",
          type: "bar",
          stack: "pol",
          barMaxWidth: 38,
          data: policySim.scenarios.map((s) => s.csSegAMIdr),
          itemStyle: { color: "#006BA2" },
        },
        {
          name: "CS Segmen B (Rentan)",
          type: "bar",
          stack: "pol",
          barMaxWidth: 38,
          data: policySim.scenarios.map((s) => s.csSegBMIdr),
          itemStyle: { color: "#38BDF8" },
        },
        {
          name: "Surplus Produsen (PS)",
          type: "bar",
          stack: "pol",
          barMaxWidth: 38,
          data: policySim.scenarios.map((s) => s.psGrossMIdr),
          itemStyle: { color: "#146C43" },
        },
        {
          name: "Deadweight Loss (DWL)",
          type: "bar",
          stack: "pol",
          barMaxWidth: 38,
          data: policySim.scenarios.map((s) => s.dwlMIdr),
          itemStyle: { color: "#E3120B" },
        },
      ],
    }),
    [policySim.scenarios]
  );

  // ECharts Policy C: Profit Margin Cap Sweep
  const policyMarginSweepOption = useMemo<echarts.EChartsOption>(
    () => ({
      ...TERMINAL_CHART_BASE,
      tooltip: {
        trigger: "axis",
        backgroundColor: "#FFFFFF",
        borderColor: "#D6D1C7",
        borderWidth: 1,
        textStyle: { color: "#121212", fontSize: 11 },
      },
      legend: { top: 0, textStyle: { fontSize: 10, color: "#3F3D39" } },
      grid: { left: 56, right: 54, top: 36, bottom: 32 },
      xAxis: {
        type: "category",
        name: "Batas %",
        data: policySim.marginSweep.map((pt) => `${pt.maxProfitMarginPct}%`),
        axisLabel: { color: "#59554E", fontSize: 10 },
      },
      yAxis: [
        {
          type: "value",
          name: "Laba / DWL (jt)",
          axisLabel: { color: "#59554E", fontSize: 10 },
          splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
        },
        {
          type: "value",
          name: "Output B (rb)",
          axisLabel: { color: "#59554E", fontSize: 10 },
          splitLine: { show: false },
        },
      ],
      series: [
        {
          name: "Laba Bersih Operator (π)",
          type: "line",
          smooth: true,
          data: policySim.marginSweep.map((pt) => pt.netProfitMIdr),
          lineStyle: { color: "#146C43", width: 2.3 },
          itemStyle: { color: "#146C43" },
          markLine: {
            symbol: "none",
            silent: true,
            data: [{ yAxis: 0, lineStyle: { color: "#121212", type: "dashed", width: 1 } }],
          },
        },
        {
          name: "Deadweight Loss (DWL)",
          type: "line",
          smooth: true,
          data: policySim.marginSweep.map((pt) => pt.dwlMIdr),
          lineStyle: { color: "#E3120B", width: 2 },
          itemStyle: { color: "#E3120B" },
        },
        {
          name: "Output Konsumen Rentan (B)",
          type: "bar",
          yAxisIndex: 1,
          barMaxWidth: 20,
          data: policySim.marginSweep.map((pt) => pt.segBOutputKUnits),
          itemStyle: { color: "rgba(0, 107, 162, 0.35)" },
        },
      ],
    }),
    [policySim.marginSweep]
  );

  const activeColor = regimeColor(params.pricingRegime);

  return (
    <section
      id="monopoly-pricing-simulator"
      className="rounded-md border border-[#D6D1C7] bg-[#FFFFFF] p-4 sm:p-6 space-y-5"
    >
      {/* Header */}
      <div className="flex flex-col gap-3 border-b border-[#EDE9E0] pb-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="space-y-1.5 max-w-3xl">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium uppercase tracking-wider text-[#59554E]">
            <Crown className="h-3.5 w-3.5 text-[#B45309]" aria-hidden="true" />
            <span>Ekonomi Mikro</span>
            <span className="text-[#C8C2B7]">·</span>
            <span>{activeCase.categoryTag}</span>
          </div>
          <h2 className="font-serif text-xl sm:text-2xl font-bold tracking-tight text-[#121212]">
            Simulator Penentuan Harga Monopoli &amp; Diskriminasi Harga
          </h2>
          <p className="text-xs sm:text-sm leading-relaxed text-[#59554E]">
            Bandingkan secara langsung lima rezim pada pasar yang sama: persaingan sempurna, monopoli harga tunggal (<em>MR = MC</em>), serta diskriminasi harga derajat 1 (sempurna), derajat 2 (harga blok/volume), dan derajat 3 (segmentasi elastisitas).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            className="inline-flex items-center rounded border px-2.5 py-1 text-[11px] font-semibold"
            style={{
              borderColor: activeColor,
              color: activeColor,
              backgroundColor: "#FAF8F5",
            }}
          >
            {result.active.label}
          </span>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex min-h-[34px] items-center gap-1.5 whitespace-nowrap rounded border border-[#D6D1C7] bg-[#FAF8F5] px-2.5 py-1 text-xs font-medium text-[#121212] transition-colors hover:border-[#121212]"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Reset
          </button>
        </div>
      </div>

      {/* Case Selector & Presets */}
      <div className="flex flex-col gap-3 rounded border border-[#EDE9E0] bg-[#FAF8F5] p-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <label
            htmlFor="monopoly-case-select"
            className="text-[11px] font-semibold uppercase tracking-wide text-[#59554E]"
          >
            Kasus:
          </label>
          <select
            id="monopoly-case-select"
            value={selectedCaseId}
            onChange={(e) => handleSelectCase(e.target.value)}
            className="min-h-[34px] rounded border border-[#D6D1C7] bg-white px-2.5 py-1 text-xs font-medium text-[#121212] focus:border-[#121212] focus:outline-none"
          >
            {MONOPOLY_CASE_STUDIES.map((cs) => (
              <option key={cs.id} value={cs.id}>
                {cs.shortLabel} ({cs.categoryTag})
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-[11px] font-medium text-[#59554E]">
            Prasetel:
          </span>
          {MONOPOLY_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => handleApplyPreset(preset.id)}
              className="inline-flex min-h-[30px] items-center whitespace-nowrap rounded border border-[#D6D1C7] bg-white px-2 py-1 text-[11px] font-medium text-[#3F3D39] transition-colors hover:border-[#121212] hover:text-[#121212]"
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      {statusNotice && (
        <div
          className={`rounded border px-3 py-2 text-xs ${
            statusNotice.tone === "warn"
              ? "border-[#B45309]/40 bg-[#FFFBEB] text-[#92400E]"
              : "border-[#D6D1C7] bg-[#FAF8F5] text-[#3F3D39]"
          }`}
        >
          {statusNotice.text}
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <KpiCard
          title="Laba Bersih (π)"
          value={fmtSignedJt(result.active.profitMIdr)}
          deltaText={`vs Tunggal ${fmtSignedJt(result.uniform.profitMIdr)}`}
          deltaTone={result.active.profitMIdr >= 0 ? "positive" : "negative"}
        />
        <KpiCard
          title="Surplus Konsumen (CS)"
          value={`Rp ${fmtNum(result.active.consumerSurplusMIdr)} jt`}
          deltaText={`Tangkap ${fmtNum(result.active.captureSharePct)}% TS`}
          deltaTone={result.active.consumerSurplusMIdr > 0 ? "neutral" : "warning"}
        />
        <KpiCard
          title="Deadweight Loss (DWL)"
          value={`Rp ${fmtNum(result.active.deadweightLossMIdr)} jt`}
          deltaText={`Kompetitif Rp 0 jt`}
          deltaTone={result.active.deadweightLossMIdr <= 1 ? "positive" : "negative"}
        />
        <KpiCard
          title="Output Total (Q*)"
          value={`${fmtNum(result.active.totalOutputKUnits)} rb`}
          deltaText={`Komp. ${fmtNum(result.competitive.totalOutputKUnits)} rb`}
          deltaTone="neutral"
        />
        <KpiCard
          title="Indeks Lerner Rata-rata"
          value={fmtNum(result.active.lernerIndex, 2)}
          deltaText={`P_avg Rp ${fmtNum(result.active.avgPriceKIdr)} rb`}
          deltaTone="warning"
        />
      </div>

      {/* Tabs */}
      <div
        role="tablist"
        aria-label="Tab Simulator Monopoli & Diskriminasi Harga"
        className="flex items-center gap-1 overflow-x-auto border-b border-[#EDE9E0]"
      >
        {[
          { id: "model", label: "Kurva & Rezim Harga", icon: Sliders },
          { id: "welfare", label: "Analisis Surplus & DWL", icon: Scale },
          { id: "policy", label: "Subsidi Silang & Margin", icon: ShieldCheck },
          { id: "sensitivity", label: "Perbandingan & Sensitivitas", icon: TrendingUp },
          { id: "cases", label: "Kasus RI & Klasik", icon: Globe },
          { id: "scenarios", label: `Tersimpan (${savedScenarios.length})`, icon: Bookmark },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id as MonopolyTab)}
              className={`inline-flex min-h-[38px] shrink-0 items-center gap-1.5 whitespace-nowrap border-b-2 px-3 py-2 text-xs font-semibold transition-colors ${
                active
                  ? "border-[#121212] text-[#121212]"
                  : "border-transparent text-[#59554E] hover:text-[#121212]"
              }`}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: MODEL & PRICING REGIMES */}
      {activeTab === "model" && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
            {/* Left Controls */}
            <div className="xl:col-span-4 space-y-4 rounded border border-[#EDE9E0] bg-[#FAF8F5] p-3.5">
              {/* Regime Selector */}
              <div className="space-y-2">
                <h3 className="border-b border-[#E6E2DA] pb-1 text-[11px] font-bold uppercase tracking-wider text-[#121212]">
                  Pilih Rezim Harga Aktif
                </h3>
                <div className="grid grid-cols-2 gap-1.5">
                  {(
                    [
                      "uniform",
                      "first_degree",
                      "second_degree",
                      "third_degree",
                      "competitive",
                    ] as PricingRegime[]
                  ).map((reg) => {
                    const active = params.pricingRegime === reg;
                    return (
                      <button
                        key={reg}
                        type="button"
                        onClick={() =>
                          setParams((prev) => ({ ...prev, pricingRegime: reg }))
                        }
                        className={`rounded border px-2 py-1.5 text-[11px] font-semibold transition-colors ${
                          reg === "competitive" ? "col-span-2" : ""
                        } ${
                          active
                            ? "border-[#121212] bg-[#121212] text-white"
                            : "border-[#D6D1C7] bg-white text-[#3F3D39] hover:border-[#121212]"
                        }`}
                      >
                        {REGIME_LABELS[reg].short}
                      </button>
                    );
                  })}
                </div>
              </div>

              {SLIDER_GROUPS.map((group) => (
                <div key={group.title} className="space-y-2.5">
                  <h3 className="border-b border-[#E6E2DA] pb-1 text-[11px] font-bold uppercase tracking-wider text-[#121212]">
                    {group.title}
                  </h3>
                  {group.items.map((spec) => (
                    <div key={spec.key} className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <label
                          htmlFor={`mono-${spec.key}`}
                          className="font-medium text-[#121212]"
                        >
                          {spec.label}
                        </label>
                        <span className="font-mono-tabular font-semibold text-[#121212]">
                          {params[spec.key]} {spec.unit}
                        </span>
                      </div>
                      <input
                        id={`mono-${spec.key}`}
                        type="range"
                        min={spec.min}
                        max={spec.max}
                        step={spec.step}
                        value={params[spec.key]}
                        onChange={(e) =>
                          setParams((prev) => ({
                            ...prev,
                            [spec.key]: Number(e.target.value),
                          }))
                        }
                        className="h-1.5 w-full cursor-pointer accent-[#121212]"
                      />
                      <p className="text-[10px] text-[#6E685E]">{spec.hint}</p>
                    </div>
                  ))}
                </div>
              ))}
            </div>

            {/* Right Charts */}
            <div className="xl:col-span-8 space-y-4">
              <div className="rounded border border-[#EDE9E0] bg-white p-3.5 space-y-2">
                <h3 className="text-sm font-bold text-[#121212]">
                  Kurva Permintaan Agregat, MR, MC &amp; Struktur Harga Aktif
                </h3>
                <ChartContainer
                  title="Kurva Monopoli, Permintaan Agregat & Blok Harga"
                  option={aggregateOption}
                  height={320}
                  embedded
                />
              </div>

              <div className="rounded border border-[#D6D1C7] bg-[#FAF8F5] px-4 py-3 text-xs leading-relaxed text-[#3F3D39]">
                <span className="font-bold text-[#121212]">
                  Ringkasan Rezim ({result.active.shortLabel}):{" "}
                </span>
                {result.policySummary}
              </div>

              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <div className="rounded border border-[#EDE9E0] bg-white p-3.5 space-y-2">
                  <h3 className="text-sm font-bold text-[#121212]">
                    Segmentasi Derajat 3 (Segmen A vs Segmen B)
                  </h3>
                  <ChartContainer
                    title="Perbandingan Harga & Indeks Lerner Antarsegmen"
                    option={segmentsOption}
                    height={235}
                    embedded
                  />
                </div>

                {/* Block Pricing Table (Derajat 2) */}
                <div className="rounded border border-[#EDE9E0] bg-white p-3.5 space-y-2.5">
                  <h3 className="text-sm font-bold text-[#121212]">
                    Skema 3 Blok Volume (Diskriminasi Derajat 2)
                  </h3>
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#D6D1C7] text-[10px] font-semibold uppercase tracking-wider text-[#59554E]">
                        <th className="py-1.5 pr-2">Blok</th>
                        <th className="py-1.5 px-1.5 text-right">Rentang</th>
                        <th className="py-1.5 px-1.5 text-right">Tarif</th>
                        <th className="py-1.5 pl-1.5 text-right">TR</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EDE9E0]">
                      {result.blocks.map((bl) => (
                        <tr key={bl.tier}>
                          <td className="py-2 pr-2 font-medium text-[#121212]">
                            {bl.tier}
                          </td>
                          <td className="py-2 px-1.5 text-right font-mono-tabular text-[#59554E]">
                            {bl.qRangeLabel}
                          </td>
                          <td className="py-2 px-1.5 text-right font-mono-tabular font-semibold text-[#0F766E]">
                            Rp {fmtNum(bl.priceKIdr)} rb
                          </td>
                          <td className="py-2 pl-1.5 text-right font-mono-tabular text-[#121212]">
                            Rp {fmtNum(bl.revenueMIdr)} jt
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <p className="text-[11px] leading-snug text-[#6E685E]">
                    Selisih tarif Derajat 3 (P_A − P_B):{" "}
                    <strong className="font-mono-tabular text-[#121212]">
                      Rp {fmtNum(result.priceGapABKIdr)} rb/unit
                    </strong>{" "}
                    (arbitrase {params.arbitrageLeakagePct}%).
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* 5-Regime Comparison Table */}
          <div className="rounded border border-[#EDE9E0] bg-white p-3.5 space-y-2.5">
            <h3 className="text-sm font-bold text-[#121212]">
              Matriks Perbandingan 5 Rezim Harga pada Pasar yang Sama
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[700px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#D6D1C7] text-[10px] font-semibold uppercase tracking-wider text-[#59554E]">
                    <th className="py-2 pr-3">Rezim Harga</th>
                    <th className="py-2 px-2 text-right">Output (rb)</th>
                    <th className="py-2 px-2 text-right">P Rata-rata</th>
                    <th className="py-2 px-2 text-right">Laba (π)</th>
                    <th className="py-2 px-2 text-right">Surplus Kons.</th>
                    <th className="py-2 px-2 text-right">DWL</th>
                    <th className="py-2 px-2 text-right">Lerner</th>
                    <th className="py-2 pl-2 text-right">Tangkap TS</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDE9E0]">
                  {result.allRegimes.map((r) => {
                    const isActive = r.regime === params.pricingRegime;
                    return (
                      <tr
                        key={r.regime}
                        onClick={() =>
                          setParams((prev) => ({ ...prev, pricingRegime: r.regime }))
                        }
                        className={`cursor-pointer transition-colors ${
                          isActive ? "bg-[#FAF8F5] font-semibold" : "hover:bg-[#FAF8F5]"
                        }`}
                      >
                        <td className="py-2 pr-3 text-[#121212]">
                          <span style={{ color: regimeColor(r.regime) }} className="mr-1.5">
                            ■
                          </span>
                          {r.label}
                        </td>
                        <td className="py-2 px-2 text-right font-mono-tabular">
                          {fmtNum(r.totalOutputKUnits)}
                        </td>
                        <td className="py-2 px-2 text-right font-mono-tabular">
                          Rp {fmtNum(r.avgPriceKIdr)} rb
                        </td>
                        <td
                          className={`py-2 px-2 text-right font-mono-tabular ${
                            r.profitMIdr >= 0 ? "text-[#146C43]" : "text-[#E3120B]"
                          }`}
                        >
                          {fmtSignedJt(r.profitMIdr)}
                        </td>
                        <td className="py-2 px-2 text-right font-mono-tabular text-[#006BA2]">
                          Rp {fmtNum(r.consumerSurplusMIdr)} jt
                        </td>
                        <td className="py-2 px-2 text-right font-mono-tabular text-[#E3120B]">
                          Rp {fmtNum(r.deadweightLossMIdr)} jt
                        </td>
                        <td className="py-2 px-2 text-right font-mono-tabular">
                          {fmtNum(r.lernerIndex, 2)}
                        </td>
                        <td className="py-2 pl-2 text-right font-mono-tabular">
                          {fmtNum(r.captureSharePct)}%
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: CONSUMER SURPLUS, PRODUCER SURPLUS & DWL ANALYSIS */}
      {activeTab === "welfare" && (
        <div className="space-y-5">
          {/* Sub-view switcher */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded border border-[#EDE9E0] bg-[#FAF8F5] px-3 py-2">
            <div className="flex flex-wrap items-center gap-1">
              {[
                { id: "overview", label: "Ringkasan Surplus & DWL" },
                { id: "breakdown", label: "Breakdown Mendalam CS & PS" },
                { id: "tax_compare", label: "Derajat 1 vs Pajak Kuantitas" },
              ].map((sub) => {
                const isActive = welfareView === sub.id;
                return (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => setWelfareView(sub.id as WelfareView)}
                    className={`rounded border px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                      isActive
                        ? "border-[#121212] bg-[#121212] text-white"
                        : "border-[#D6D1C7] bg-white text-[#3F3D39] hover:border-[#121212]"
                    }`}
                  >
                    {sub.label}
                  </button>
                );
              })}
            </div>
            <span className="font-mono-tabular text-[11px] text-[#59554E]">
              Acuan TS₀ Kompetitif: <strong className="text-[#121212]">Rp {fmtNum(welfareAnalysis.tsCompMIdr)} jt</strong>
            </span>
          </div>

          {welfareView === "overview" && (
            <div className="space-y-5">
              {/* Top 3 Tier Highlight Cards */}
              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                {welfareAnalysis.discriminationRows.map((row) => (
                  <div
                    key={row.regime}
                    className="flex flex-col justify-between rounded border border-[#D6D1C7] bg-[#FAF8F5] p-3.5 space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#121212]">
                        {row.label}
                      </span>
                      <span
                        className="font-mono-tabular text-[11px] font-semibold"
                        style={{ color: regimeColor(row.regime) }}
                      >
                        Efisiensi {fmtNum(row.efficiencyPct)}%
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-2 font-mono-tabular text-[11px]">
                      <div className="rounded border border-[#EDE9E0] bg-white px-2 py-1.5">
                        <div className="text-[9px] uppercase text-[#59554E]">CS</div>
                        <div className="font-bold text-[#006BA2]">
                          {fmtNum(row.csMIdr, 0)}
                        </div>
                        <div className="text-[9px] text-[#6E685E]">
                          Δ {row.deltaCsVsUniformMIdr > 0 ? "+" : ""}
                          {fmtNum(row.deltaCsVsUniformMIdr, 0)}
                        </div>
                      </div>
                      <div className="rounded border border-[#EDE9E0] bg-white px-2 py-1.5">
                        <div className="text-[9px] uppercase text-[#59554E]">PS</div>
                        <div className="font-bold text-[#146C43]">
                          {fmtNum(row.psMIdr, 0)}
                        </div>
                        <div className="text-[9px] text-[#6E685E]">
                          Δ {row.deltaPsVsUniformMIdr > 0 ? "+" : ""}
                          {fmtNum(row.deltaPsVsUniformMIdr, 0)}
                        </div>
                      </div>
                      <div className="rounded border border-[#EDE9E0] bg-white px-2 py-1.5">
                        <div className="text-[9px] uppercase text-[#59554E]">DWL</div>
                        <div className="font-bold text-[#E3120B]">
                          {fmtNum(row.dwlMIdr, 0)}
                        </div>
                        <div className="text-[9px] text-[#6E685E]">
                          Δ {row.deltaDwlVsUniformMIdr > 0 ? "+" : ""}
                          {fmtNum(row.deltaDwlVsUniformMIdr, 0)}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="text-[#59554E] leading-snug">
                        {row.welfareVerdict}
                      </span>
                      <div className="flex shrink-0 items-center gap-2">
                        {row.regime === "first_degree" && (
                          <button
                            type="button"
                            onClick={() => setWelfareView("tax_compare")}
                            className="font-semibold text-[#B45309] hover:underline"
                          >
                            vs Pajak t
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setParams((prev) => ({ ...prev, pricingRegime: row.regime }));
                            setActiveTab("model");
                          }}
                          className="font-semibold text-[#006BA2] hover:underline"
                        >
                          Lihat Kurva
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Two Charts Side-by-Side */}
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <div className="rounded border border-[#EDE9E0] bg-white p-3.5 space-y-2">
                  <h3 className="text-sm font-bold text-[#121212]">
                    Proporsi Surplus Konsumen, Produsen &amp; DWL (% dari TS₀)
                  </h3>
                  <p className="text-[11px] text-[#59554E]">
                    Menunjukkan pergeseran distribusi (pemerataan vs laba) sekaligus efisiensi alokatif tiap tingkat diskriminasi.
                  </p>
                  <ChartContainer
                    title="Proporsi Kesejahteraan 100% Antar Rezim"
                    option={welfareShareOption}
                    height={260}
                    embedded
                  />
                </div>

                <div className="rounded border border-[#EDE9E0] bg-white p-3.5 space-y-2">
                  <h3 className="text-sm font-bold text-[#121212]">
                    Perubahan Bersih vs Monopoli Harga Tunggal (Δ jt Rp)
                  </h3>
                  <p className="text-[11px] text-[#59554E]">
                    Batang negatif pada DWL berarti efisiensi membaik; batang negatif pada CS berarti surplus berpindah ke produsen.
                  </p>
                  <ChartContainer
                    title="Perubahan CS, PS & DWL vs Monopoli Tunggal"
                    option={welfareDeltaOption}
                    height={260}
                    embedded
                  />
                </div>
              </div>

              {/* Dynamic Synthesis Callout */}
              <div className="rounded border border-[#D6D1C7] bg-[#FAF8F5] px-4 py-3 text-xs leading-relaxed text-[#3F3D39]">
                <span className="font-bold text-[#121212]">
                  Sintesis Efisiensi vs Pemerataan:{" "}
                </span>
                {welfareAnalysis.efficiencyNote}
              </div>

              {/* Detailed Full Table */}
              <div className="rounded border border-[#EDE9E0] bg-white p-3.5 space-y-2.5">
                <h3 className="text-sm font-bold text-[#121212]">
                  Dekomposisi Lengkap CS, PS &amp; DWL (Acuan TS₀ = Rp {fmtNum(welfareAnalysis.tsCompMIdr)} jt)
                </h3>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[740px] border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#D6D1C7] text-[10px] font-semibold uppercase tracking-wider text-[#59554E]">
                        <th className="py-2 pr-3">Rezim Harga</th>
                        <th className="py-2 px-2 text-right">CS (jt / %)</th>
                        <th className="py-2 px-2 text-right">PS (jt / %)</th>
                        <th className="py-2 px-2 text-right">DWL (jt / %)</th>
                        <th className="py-2 px-2 text-right">ΔCS vs Tunggal</th>
                        <th className="py-2 px-2 text-right">ΔPS vs Tunggal</th>
                        <th className="py-2 px-2 text-right">ΔDWL vs Tunggal</th>
                        <th className="py-2 pl-2 text-right">Efisiensi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EDE9E0]">
                      {welfareAnalysis.rows.map((r) => (
                        <tr key={r.regime} className="hover:bg-[#FAF8F5]">
                          <td className="py-2 pr-3 font-medium text-[#121212]">
                            {r.label}
                          </td>
                          <td className="py-2 px-2 text-right font-mono-tabular text-[#006BA2]">
                            {fmtNum(r.csMIdr)} ({fmtNum(r.csSharePct)}%)
                          </td>
                          <td className="py-2 px-2 text-right font-mono-tabular text-[#146C43]">
                            {fmtNum(r.psMIdr)} ({fmtNum(r.psSharePct)}%)
                          </td>
                          <td className="py-2 px-2 text-right font-mono-tabular text-[#E3120B]">
                            {fmtNum(r.dwlMIdr)} ({fmtNum(r.dwlSharePct)}%)
                          </td>
                          <td
                            className={`py-2 px-2 text-right font-mono-tabular ${
                              r.deltaCsVsUniformMIdr > 0
                                ? "text-[#146C43]"
                                : r.deltaCsVsUniformMIdr < 0
                                ? "text-[#E3120B]"
                                : "text-[#59554E]"
                            }`}
                          >
                            {r.deltaCsVsUniformMIdr > 0 ? "+" : ""}
                            {fmtNum(r.deltaCsVsUniformMIdr)}
                          </td>
                          <td
                            className={`py-2 px-2 text-right font-mono-tabular ${
                              r.deltaPsVsUniformMIdr > 0
                                ? "text-[#146C43]"
                                : r.deltaPsVsUniformMIdr < 0
                                ? "text-[#E3120B]"
                                : "text-[#59554E]"
                            }`}
                          >
                            {r.deltaPsVsUniformMIdr > 0 ? "+" : ""}
                            {fmtNum(r.deltaPsVsUniformMIdr)}
                          </td>
                          <td
                            className={`py-2 px-2 text-right font-mono-tabular font-semibold ${
                              r.deltaDwlVsUniformMIdr < 0
                                ? "text-[#146C43]"
                                : r.deltaDwlVsUniformMIdr > 0
                                ? "text-[#E3120B]"
                                : "text-[#59554E]"
                            }`}
                          >
                            {r.deltaDwlVsUniformMIdr > 0 ? "+" : ""}
                            {fmtNum(r.deltaDwlVsUniformMIdr)}
                          </td>
                          <td className="py-2 pl-2 text-right font-mono-tabular font-semibold text-[#121212]">
                            {fmtNum(r.efficiencyPct)}%
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* 3rd-Degree Per-Segment Welfare Shift Table */}
              <div className="rounded border border-[#EDE9E0] bg-white p-3.5 space-y-2.5">
                <h3 className="text-sm font-bold text-[#121212]">
                  Dampak Diskriminasi Derajat 3 per Segmen (Segmen A vs Segmen B)
                </h3>
                <p className="text-[11px] text-[#59554E]">
                  Segmen inelastis (A) umumnya kehilangan surplus konsumen akibat tarif lebih tinggi, sedangkan segmen elastis (B) justru berpotensi memperoleh tambahan surplus konsumen.
                </p>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[680px] border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#D6D1C7] text-[10px] font-semibold uppercase tracking-wider text-[#59554E]">
                        <th className="py-2 pr-3">Segmen</th>
                        <th className="py-2 px-2 text-right">P Tunggal → D3</th>
                        <th className="py-2 px-2 text-right">CS (Δ vs Tunggal)</th>
                        <th className="py-2 px-2 text-right">PS (Δ vs Tunggal)</th>
                        <th className="py-2 pl-2 text-right">DWL (Δ vs Tunggal)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EDE9E0]">
                      {welfareAnalysis.thirdDegreeSegments.map((sg) => (
                        <tr key={sg.segmentId} className="hover:bg-[#FAF8F5]">
                          <td className="py-2 pr-3 font-medium text-[#121212]">
                            {sg.label}
                          </td>
                          <td className="py-2 px-2 text-right font-mono-tabular">
                            Rp {fmtNum(sg.uniformPriceKIdr)} →{" "}
                            <strong>Rp {fmtNum(sg.discPriceKIdr)} rb</strong>
                          </td>
                          <td className="py-2 px-2 text-right font-mono-tabular text-[#006BA2]">
                            {fmtNum(sg.csDiscMIdr)} (
                            {sg.deltaCsMIdr > 0 ? "+" : ""}
                            {fmtNum(sg.deltaCsMIdr)})
                          </td>
                          <td className="py-2 px-2 text-right font-mono-tabular text-[#146C43]">
                            {fmtNum(sg.psDiscMIdr)} (
                            {sg.deltaPsMIdr > 0 ? "+" : ""}
                            {fmtNum(sg.deltaPsMIdr)})
                          </td>
                          <td className="py-2 pl-2 text-right font-mono-tabular text-[#E3120B]">
                            {fmtNum(sg.dwlDiscMIdr)} (
                            {sg.deltaDwlMIdr > 0 ? "+" : ""}
                            {fmtNum(sg.deltaDwlMIdr)})
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* SUB-VIEW B: DEEP CONSUMER & PRODUCER SURPLUS BREAKDOWN */}
          {welfareView === "breakdown" && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                <div className="rounded border border-[#D6D1C7] bg-[#FAF8F5] p-3.5 space-y-1">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-[#59554E]">
                    CS Kompetitif Segmen A (Inelastis)
                  </div>
                  <div className="font-mono-tabular text-lg font-bold text-[#006BA2]">
                    Rp {fmtNum(deepBreakdown.csCompSegAMIdr)} jt
                  </div>
                  <p className="text-[11px] text-[#59554E]">
                    Potensi surplus maksimum dari pelanggan bernilai tinggi saat P = MC.
                  </p>
                </div>
                <div className="rounded border border-[#D6D1C7] bg-[#FAF8F5] p-3.5 space-y-1">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-[#59554E]">
                    CS Kompetitif Segmen B (Elastis)
                  </div>
                  <div className="font-mono-tabular text-lg font-bold text-[#0284C7]">
                    Rp {fmtNum(deepBreakdown.csCompSegBMIdr)} jt
                  </div>
                  <p className="text-[11px] text-[#59554E]">
                    Potensi surplus maksimum dari pelanggan sensitif harga saat P = MC.
                  </p>
                </div>
                <div className="rounded border border-[#D6D1C7] bg-[#FAF8F5] p-3.5 space-y-1">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-[#59554E]">
                    Biaya Tetap (FC) pada Rezim Aktif
                  </div>
                  <div className="font-mono-tabular text-lg font-bold text-[#121212]">
                    Rp {fmtNum(params.fixedCostMIdr)} jt
                  </div>
                  <p className="text-[11px] text-[#59554E]">
                    Memisahkan surplus produsen kotor (TR−TVC) dari laba ekonomi bersih (π).
                  </p>
                </div>
              </div>

              <div className="rounded border border-[#EDE9E0] bg-white p-3.5 space-y-2">
                <h3 className="text-sm font-bold text-[#121212]">
                  Dekomposisi Surplus Konsumen (Segmen A &amp; B), Surplus Produsen &amp; DWL (jt Rp)
                </h3>
                <p className="text-[11px] text-[#59554E]">
                  Setiap batang berjumlah sama dengan total surplus kompetitif (TS₀ = Rp {fmtNum(deepBreakdown.tsCompMIdr)} jt), memperlihatkan segmen mana yang paling banyak menyumbang transfer ke produsen.
                </p>
                <ChartContainer
                  title="Breakdown Mendalam CS Segmen A, B, PS & DWL"
                  option={deepBreakdownOption}
                  height={280}
                  embedded
                />
              </div>

              <div className="rounded border border-[#D6D1C7] bg-[#FAF8F5] px-4 py-3 text-xs leading-relaxed text-[#3F3D39]">
                <span className="font-bold text-[#121212]">
                  Analisis Transfer Kesejahteraan:{" "}
                </span>
                {deepBreakdown.synthesisNote}
              </div>

              <div className="rounded border border-[#EDE9E0] bg-white p-3.5 space-y-2.5">
                <h3 className="text-sm font-bold text-[#121212]">
                  Tabel Breakdown Mendalam Konsumen &amp; Produsen per Rezim
                </h3>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[840px] border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#D6D1C7] text-[10px] font-semibold uppercase tracking-wider text-[#59554E]">
                        <th className="py-2 pr-3">Rezim Harga</th>
                        <th className="py-2 px-2 text-right">CS Seg. A</th>
                        <th className="py-2 px-2 text-right">CS Seg. B</th>
                        <th className="py-2 px-2 text-right">Total CS</th>
                        <th className="py-2 px-2 text-right">PS Kotor</th>
                        <th className="py-2 px-2 text-right">Biaya Tetap</th>
                        <th className="py-2 px-2 text-right">Laba Bersih (π)</th>
                        <th className="py-2 px-2 text-right">DWL</th>
                        <th className="py-2 pl-2 text-right">CS / PS / DWL</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EDE9E0]">
                      {deepBreakdown.rows.map((r) => (
                        <tr key={r.regime} className="hover:bg-[#FAF8F5]">
                          <td className="py-2 pr-3">
                            <div className="font-medium text-[#121212]">{r.label}</div>
                            <div className="text-[10px] text-[#6E685E]">{r.distributionNote}</div>
                          </td>
                          <td className="py-2 px-2 text-right font-mono-tabular text-[#006BA2]">
                            {fmtNum(r.csSegAMIdr)}
                          </td>
                          <td className="py-2 px-2 text-right font-mono-tabular text-[#0284C7]">
                            {fmtNum(r.csSegBMIdr)}
                          </td>
                          <td className="py-2 px-2 text-right font-mono-tabular font-semibold text-[#006BA2]">
                            {fmtNum(r.csTotalMIdr)}
                          </td>
                          <td className="py-2 px-2 text-right font-mono-tabular text-[#146C43]">
                            {fmtNum(r.psGrossMIdr)}
                          </td>
                          <td className="py-2 px-2 text-right font-mono-tabular text-[#59554E]">
                            {fmtNum(r.fixedCostMIdr)}
                          </td>
                          <td
                            className={`py-2 px-2 text-right font-mono-tabular font-semibold ${
                              r.netProfitMIdr >= 0 ? "text-[#146C43]" : "text-[#E3120B]"
                            }`}
                          >
                            {fmtSignedJt(r.netProfitMIdr)}
                          </td>
                          <td className="py-2 px-2 text-right font-mono-tabular text-[#E3120B]">
                            {fmtNum(r.dwlMIdr)}
                          </td>
                          <td className="py-2 pl-2 text-right font-mono-tabular text-[11px] text-[#3F3D39] whitespace-nowrap">
                            {fmtNum(r.csRetainedPct, 0)}% / {fmtNum(r.psCapturedPct, 0)}% / {fmtNum(r.dwlLostPct, 0)}%
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* SUB-VIEW C: PERFECT PRICE DISCRIMINATION (D1) VS QUANTITY TAX */}
          {welfareView === "tax_compare" && (
            <div className="space-y-5">
              {/* Interactive Unit Tax Slider Bar */}
              <div className="grid grid-cols-1 gap-4 rounded border border-[#D6D1C7] bg-[#FAF8F5] p-3.5 lg:grid-cols-12 lg:items-center">
                <div className="lg:col-span-5 space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <label htmlFor="mono-unit-tax" className="font-bold text-[#121212]">
                      Tarif Pajak Kuantitas (t per unit)
                    </label>
                    <span className="font-mono-tabular font-bold text-[#B45309]">
                      Rp {fmtNum(unitTaxKIdr, 0)} rb/unit
                    </span>
                  </div>
                  <input
                    id="mono-unit-tax"
                    type="range"
                    min={0}
                    max={90}
                    step={2}
                    value={unitTaxKIdr}
                    onChange={(e) => setUnitTaxKIdr(Number(e.target.value))}
                    className="h-1.5 w-full cursor-pointer accent-[#B45309]"
                  />
                  <p className="text-[10px] text-[#6E685E]">
                    Menggeser biaya marjinal efektif dari MC ke MC + t (tanpa batas harga regulator).
                  </p>
                </div>

                <div className="lg:col-span-7 grid grid-cols-2 gap-2 sm:grid-cols-4 font-mono-tabular text-[11px]">
                  <div className="rounded border border-[#EDE9E0] bg-white px-2.5 py-2">
                    <div className="text-[9px] uppercase text-[#59554E]">Q₀ → Q_t</div>
                    <div className="font-bold text-[#121212]">
                      {fmtNum(taxComparison.qCompKUnits)} → {fmtNum(taxComparison.qTaxKUnits)} rb
                    </div>
                  </div>
                  <div className="rounded border border-[#EDE9E0] bg-white px-2.5 py-2">
                    <div className="text-[9px] uppercase text-[#59554E]">DWL Pajak</div>
                    <div className="font-bold text-[#E3120B]">
                      Rp {fmtNum(taxComparison.outcomes[1].dwlMIdr)} jt
                    </div>
                  </div>
                  <div className="rounded border border-[#EDE9E0] bg-white px-2.5 py-2">
                    <div className="text-[9px] uppercase text-[#59554E]">Pajak Negara</div>
                    <div className="font-bold text-[#B45309]">
                      Rp {fmtNum(taxComparison.outcomes[1].taxRevenueMIdr)} jt
                    </div>
                  </div>
                  <div className="rounded border border-[#EDE9E0] bg-white px-2.5 py-2">
                    <div className="text-[9px] uppercase text-[#59554E]">t* Setara Monopoli</div>
                    <div className="font-bold text-[#006BA2]">
                      Rp {fmtNum(taxComparison.equivalentTaxForUniformKIdr)} rb
                    </div>
                  </div>
                </div>
              </div>

              {/* 2 Charts: Harberger Wedge + 100% Efficiency Stack */}
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <div className="rounded border border-[#EDE9E0] bg-white p-3.5 space-y-2">
                  <h3 className="text-sm font-bold text-[#121212]">
                    Diagram Baji Pajak Kuantitas &amp; Segitiga Harberger (DWL)
                  </h3>
                  <p className="text-[11px] text-[#59554E]">
                    Area merah adalah kehilangan efisiensi (DWL = ½·t·ΔQ) yang tidak terjadi pada diskriminasi sempurna tanpa pajak.
                  </p>
                  <ChartContainer
                    title="Diagram Baji Pajak Kuantitas & Segitiga DWL"
                    option={taxWedgeOption}
                    height={265}
                    embedded
                  />
                </div>

                <div className="rounded border border-[#EDE9E0] bg-white p-3.5 space-y-2">
                  <h3 className="text-sm font-bold text-[#121212]">
                    Distribusi &amp; Efisiensi Alokatif (% dari TS₀)
                  </h3>
                  <p className="text-[11px] text-[#59554E]">
                    Diskriminasi sempurna + pajak menghasilkan DWL yang identik dengan pasar kompetitif berpajak, hanya berbeda pemilik surplus (PS vs CS).
                  </p>
                  <ChartContainer
                    title="Perbandingan Efisiensi Alokatif D1 vs Pajak Kuantitas"
                    option={taxShareOption}
                    height={265}
                    embedded
                  />
                </div>
              </div>

              {/* Callout Summary */}
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <div className="rounded border border-[#D6D1C7] bg-[#FAF8F5] px-4 py-3 text-xs leading-relaxed text-[#3F3D39]">
                  <span className="font-bold text-[#121212]">Efisiensi vs Distribusi: </span>
                  {taxComparison.comparisonSummary}
                </div>
                <div className="rounded border border-[#D6D1C7] bg-[#FAF8F5] px-4 py-3 text-xs leading-relaxed text-[#3F3D39]">
                  <span className="font-bold text-[#121212]">Perbandingan dengan Monopoli Tunggal: </span>
                  {taxComparison.harbergerInsight}
                </div>
              </div>

              {/* Full-width Tax Sweep Chart */}
              <div className="rounded border border-[#EDE9E0] bg-white p-3.5 space-y-2">
                <h3 className="text-sm font-bold text-[#121212]">
                  Sensitivitas Tarif Pajak: DWL Kuadratik vs Penerimaan Negara (Kurva Laffer)
                </h3>
                <p className="text-[11px] text-[#59554E]">
                  Setiap kenaikan tarif pajak menggandakan tinggi &amp; alas segitiga DWL (tumbuh kuadratik), sementara DWL diskriminasi derajat 1 tanpa pajak tetap nol.
                </p>
                <ChartContainer
                  title="Sweep Tarif Pajak Kuantitas t=0..90 rb"
                  option={taxSweepOption}
                  height={255}
                  embedded
                />
              </div>

              {/* 4-Row Comparison Matrix */}
              <div className="rounded border border-[#EDE9E0] bg-white p-3.5 space-y-2.5">
                <h3 className="text-sm font-bold text-[#121212]">
                  Matriks Efisiensi Alokatif: Diskriminasi Sempurna vs Pajak Kuantitas
                </h3>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[780px] border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#D6D1C7] text-[10px] font-semibold uppercase tracking-wider text-[#59554E]">
                        <th className="py-2 pr-3">Skenario Kebijakan / Pasar</th>
                        <th className="py-2 px-2 text-right">Output (rb)</th>
                        <th className="py-2 px-2 text-right">CS (jt)</th>
                        <th className="py-2 px-2 text-right">PS (jt)</th>
                        <th className="py-2 px-2 text-right">Pajak (jt)</th>
                        <th className="py-2 px-2 text-right">DWL (jt)</th>
                        <th className="py-2 pl-2 text-right">Efisiensi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EDE9E0]">
                      {taxComparison.outcomes.map((o) => (
                        <tr key={o.id} className="hover:bg-[#FAF8F5]">
                          <td className="py-2 pr-3">
                            <div className="font-medium text-[#121212]">{o.label}</div>
                            <div className="text-[10px] text-[#6E685E]">{o.verdict}</div>
                          </td>
                          <td className="py-2 px-2 text-right font-mono-tabular">
                            {fmtNum(o.outputKUnits)}
                          </td>
                          <td className="py-2 px-2 text-right font-mono-tabular text-[#006BA2]">
                            {fmtNum(o.csMIdr)}
                          </td>
                          <td className="py-2 px-2 text-right font-mono-tabular text-[#146C43]">
                            {fmtNum(o.psMIdr)}
                          </td>
                          <td className="py-2 px-2 text-right font-mono-tabular text-[#B45309]">
                            {fmtNum(o.taxRevenueMIdr)}
                          </td>
                          <td className="py-2 px-2 text-right font-mono-tabular font-semibold text-[#E3120B]">
                            {fmtNum(o.dwlMIdr)}
                          </td>
                          <td className="py-2 pl-2 text-right font-mono-tabular font-bold text-[#121212]">
                            {fmtNum(o.allocativeEfficiencyPct)}%
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: CROSS-SUBSIDY & MAX PROFIT MARGIN CAP SIMULATION */}
      {activeTab === "policy" && (
        <div className="space-y-5">
          {/* Interactive Controls & Presets */}
          <div className="rounded border border-[#D6D1C7] bg-[#FAF8F5] p-3.5 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E6E2DA] pb-2">
              <div>
                <h3 className="text-sm font-bold text-[#121212]">
                  Simulasi Subsidi Silang (Segmen A → B) &amp; Pembatasan Margin Laba Maksimal
                </h3>
                <p className="text-[11px] text-[#59554E]">
                  Dana subsidi silang bersifat berimbang anggaran (<em>revenue-neutral</em>) dari pungutan segmen mampu untuk menurunkan tarif konsumen rentan.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  { label: "PSO Moderat", s: 14, m: 38 },
                  { label: "Proteksi Rentan Kuat", s: 28, m: 32 },
                  { label: "Batas Margin Ketat", s: 18, m: 18 },
                ].map((pr) => (
                  <button
                    key={pr.label}
                    type="button"
                    onClick={() => {
                      setCrossSubsidySurchargeKIdr(pr.s);
                      setMaxProfitMarginPct(pr.m);
                    }}
                    className="rounded border border-[#D6D1C7] bg-white px-2.5 py-1 text-[11px] font-medium text-[#3F3D39] transition-colors hover:border-[#121212] hover:text-[#121212]"
                  >
                    {pr.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-center">
              <div className="lg:col-span-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <label htmlFor="mono-cross-sub" className="font-semibold text-[#121212]">
                      Pungutan Subsidi Silang (A → B)
                    </label>
                    <span className="font-mono-tabular font-bold text-[#B45309]">
                      Rp {fmtNum(crossSubsidySurchargeKIdr, 0)} rb/unit
                    </span>
                  </div>
                  <input
                    id="mono-cross-sub"
                    type="range"
                    min={0}
                    max={45}
                    step={2}
                    value={crossSubsidySurchargeKIdr}
                    onChange={(e) => setCrossSubsidySurchargeKIdr(Number(e.target.value))}
                    className="h-1.5 w-full cursor-pointer accent-[#B45309]"
                  />
                  <p className="text-[10px] text-[#6E685E]">
                    Tambahan tarif pada Segmen A untuk mensubsidi Segmen B.
                  </p>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <label htmlFor="mono-margin-cap" className="font-semibold text-[#121212]">
                      Batas Margin Laba Maksimal
                    </label>
                    <span className="font-mono-tabular font-bold text-[#006BA2]">
                      {fmtNum(maxProfitMarginPct, 0)}%
                    </span>
                  </div>
                  <input
                    id="mono-margin-cap"
                    type="range"
                    min={5}
                    max={65}
                    step={1}
                    value={maxProfitMarginPct}
                    onChange={(e) => setMaxProfitMarginPct(Number(e.target.value))}
                    className="h-1.5 w-full cursor-pointer accent-[#006BA2]"
                  />
                  <p className="text-[10px] text-[#6E685E]">
                    Setara batas harga P ≤ Rp {fmtNum(policySim.marginCapPriceKIdr)} rb/unit.
                  </p>
                </div>
              </div>

              <div className="lg:col-span-6 grid grid-cols-2 gap-2 sm:grid-cols-4 font-mono-tabular text-[11px]">
                <div className="rounded border border-[#EDE9E0] bg-white px-2.5 py-2">
                  <div className="text-[9px] uppercase text-[#59554E]">Tarif Rentan B</div>
                  <div className="font-bold text-[#006BA2]">
                    Rp {fmtNum(policySim.combined.pSegBKIdr)} rb
                  </div>
                  <div className="text-[9px] text-[#6E685E]">
                    dari {fmtNum(policySim.baseline.pSegBKIdr)} rb
                  </div>
                </div>
                <div className="rounded border border-[#EDE9E0] bg-white px-2.5 py-2">
                  <div className="text-[9px] uppercase text-[#59554E]">Dana Subsidi</div>
                  <div className="font-bold text-[#B45309]">
                    Rp {fmtNum(policySim.combined.subsidyPoolMIdr)} jt
                  </div>
                  <div className="text-[9px] text-[#6E685E]">
                    −Rp {fmtNum(policySim.combined.subsidyPerUnitBKIdr)}/unit B
                  </div>
                </div>
                <div className="rounded border border-[#EDE9E0] bg-white px-2.5 py-2">
                  <div className="text-[9px] uppercase text-[#59554E]">Margin Aktual</div>
                  <div className="font-bold text-[#146C43]">
                    {fmtNum(policySim.combined.firmOperatingMarginPct)}%
                  </div>
                  <div className="text-[9px] text-[#6E685E]">
                    Batas {fmtNum(maxProfitMarginPct, 0)}%
                  </div>
                </div>
                <div className="rounded border border-[#EDE9E0] bg-white px-2.5 py-2">
                  <div className="text-[9px] uppercase text-[#59554E]">Margin Impas</div>
                  <div className="font-bold text-[#121212]">
                    {policySim.breakEvenMarginPct !== null
                      ? `${fmtNum(policySim.breakEvenMarginPct)}%`
                      : "N/A"}
                  </div>
                  <div className="text-[9px] text-[#6E685E]">Tutup FC {fmtNum(params.fixedCostMIdr, 0)}</div>
                </div>
              </div>
            </div>
          </div>

          {/* 2 Side-by-side charts */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="rounded border border-[#EDE9E0] bg-white p-3.5 space-y-2">
              <h3 className="text-sm font-bold text-[#121212]">
                Perbandingan Tarif Segmen A (Mampu) vs Segmen B (Rentan)
              </h3>
              <p className="text-[11px] text-[#59554E]">
                Subsidi silang melebarkan selisih tarif A−B demi melindungi daya beli kelompok rentan; batas margin menurunkan tarif tertinggi.
              </p>
              <ChartContainer
                title="Perbandingan Tarif Segmen A vs Segmen B per Kebijakan"
                option={policyPriceOption}
                height={260}
                embedded
              />
            </div>

            <div className="rounded border border-[#EDE9E0] bg-white p-3.5 space-y-2">
              <h3 className="text-sm font-bold text-[#121212]">
                Dampak Kesejahteraan: CS A, CS B, PS &amp; DWL (jt Rp)
              </h3>
              <p className="text-[11px] text-[#59554E]">
                Setiap skenario tetap menjaga identitas CS_A + CS_B + PS + DWL = TS₀ (Rp {fmtNum(policySim.tsCompMIdr)} jt).
              </p>
              <ChartContainer
                title="Dampak Kesejahteraan Kebijakan Subsidi Silang & Margin"
                option={policyWelfareOption}
                height={260}
                embedded
              />
            </div>
          </div>

          {/* Policy & Sustainability Callouts */}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <div className="rounded border border-[#D6D1C7] bg-[#FAF8F5] px-4 py-3 text-xs leading-relaxed text-[#3F3D39]">
              <span className="font-bold text-[#121212]">Dampak Keterjangkauan: </span>
              {policySim.policySummary}
              {policySim.combined.vulnerableBelowMc && (
                <span className="mt-1 block font-semibold text-[#006BA2]">
                  Catatan: Tarif konsumen rentan berada di bawah biaya marjinal (skema PSO/subsidi penuh).
                </span>
              )}
            </div>
            <div
              className={`rounded border px-4 py-3 text-xs leading-relaxed ${
                policySim.combined.viableAfterFixedCost
                  ? "border-[#146C43]/40 bg-[#F0FDF4] text-[#14532D]"
                  : "border-[#E3120B]/40 bg-[#FEF2F2] text-[#7F1D1D]"
              }`}
            >
              <span className="font-bold">Keberlanjutan Operator: </span>
              {policySim.sustainabilityNote}
            </div>
          </div>

          {/* Margin Cap Sweep Chart */}
          <div className="rounded border border-[#EDE9E0] bg-white p-3.5 space-y-2">
            <h3 className="text-sm font-bold text-[#121212]">
              Sensitivitas Batas Margin Laba Maksimal (5%–65%): Laba, DWL &amp; Akses Segmen B
            </h3>
            <p className="text-[11px] text-[#59554E]">
              Memperketat batas margin menekan DWL dan memperluas output Segmen B, tetapi melewati titik impas membuat laba bersih operator negatif.
            </p>
            <ChartContainer
              title="Sensitivitas Batas Margin Laba terhadap Laba, DWL & Output B"
              option={policyMarginSweepOption}
              height={255}
              embedded
            />
          </div>

          {/* Policy Matrix Table */}
          <div className="rounded border border-[#EDE9E0] bg-white p-3.5 space-y-2.5">
            <h3 className="text-sm font-bold text-[#121212]">
              Matriks Perbandingan 4 Skenario Kebijakan Regulasi
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#D6D1C7] text-[10px] font-semibold uppercase tracking-wider text-[#59554E]">
                    <th className="py-2 pr-3">Skenario Kebijakan</th>
                    <th className="py-2 px-2 text-right">Tarif A / B (rb)</th>
                    <th className="py-2 px-2 text-right">Output B (Δ)</th>
                    <th className="py-2 px-2 text-right">CS B (Δ)</th>
                    <th className="py-2 px-2 text-right">Subsidi (jt)</th>
                    <th className="py-2 px-2 text-right">Margin Op.</th>
                    <th className="py-2 px-2 text-right">Laba (π)</th>
                    <th className="py-2 px-2 text-right">DWL</th>
                    <th className="py-2 pl-2 text-right">Efisiensi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDE9E0]">
                  {policySim.scenarios.map((s) => (
                    <tr
                      key={s.id}
                      className={`hover:bg-[#FAF8F5] ${
                        s.id === "combined_policy" ? "bg-[#FAF8F5] font-medium" : ""
                      }`}
                    >
                      <td className="py-2 pr-3">
                        <div className="font-semibold text-[#121212]">{s.label}</div>
                        <div className="text-[10px] text-[#6E685E]">{s.verdict}</div>
                      </td>
                      <td className="py-2 px-2 text-right font-mono-tabular whitespace-nowrap">
                        {fmtNum(s.pSegAKIdr)} /{" "}
                        <span className="font-semibold text-[#006BA2]">
                          {fmtNum(s.pSegBKIdr)}
                        </span>
                      </td>
                      <td className="py-2 px-2 text-right font-mono-tabular whitespace-nowrap">
                        {fmtNum(s.qSegBKUnits)} ({s.deltaOutputBVulnerableKUnits > 0 ? "+" : ""}
                        {fmtNum(s.deltaOutputBVulnerableKUnits)})
                      </td>
                      <td className="py-2 px-2 text-right font-mono-tabular text-[#006BA2] whitespace-nowrap">
                        {fmtNum(s.csSegBMIdr)} ({s.deltaCsBVulnerableMIdr > 0 ? "+" : ""}
                        {fmtNum(s.deltaCsBVulnerableMIdr)})
                      </td>
                      <td className="py-2 px-2 text-right font-mono-tabular text-[#B45309]">
                        {fmtNum(s.subsidyPoolMIdr)}
                      </td>
                      <td className="py-2 px-2 text-right font-mono-tabular">
                        {fmtNum(s.firmOperatingMarginPct)}%
                      </td>
                      <td
                        className={`py-2 px-2 text-right font-mono-tabular font-semibold ${
                          s.netProfitMIdr >= 0 ? "text-[#146C43]" : "text-[#E3120B]"
                        }`}
                      >
                        {fmtSignedJt(s.netProfitMIdr)}
                      </td>
                      <td className="py-2 px-2 text-right font-mono-tabular text-[#E3120B]">
                        {fmtNum(s.dwlMIdr)}
                      </td>
                      <td className="py-2 pl-2 text-right font-mono-tabular font-bold text-[#121212]">
                        {fmtNum(s.efficiencyPct)}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: SENSITIVITY & WELFARE COMPARISON */}
      {activeTab === "sensitivity" && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <div className="rounded border border-[#EDE9E0] bg-white p-3.5 space-y-2">
            <h3 className="text-sm font-bold text-[#121212]">
              Distribusi Kesejahteraan 5 Rezim
            </h3>
            <p className="text-[11px] text-[#59554E]">
              Total tinggi batang selalu sama dengan total surplus kompetitif (CS + PS + DWL = TS₀).
            </p>
            <ChartContainer
              title="Distribusi Surplus & DWL 5 Rezim"
              option={regimeStackOption}
              height={250}
              embedded
            />
          </div>

          <div className="rounded border border-[#EDE9E0] bg-white p-3.5 space-y-2">
            <h3 className="text-sm font-bold text-[#121212]">
              Sensitivitas Biaya Marjinal (MC) &amp; Lerner
            </h3>
            <p className="text-[11px] text-[#59554E]">
              Kenaikan MC menaikkan harga monopoli tetapi menyusutkan margin markup relatif (indeks Lerner).
            </p>
            <ChartContainer
              title="Sensitivitas Harga Monopoli terhadap MC"
              option={mcSweepOption}
              height={250}
              embedded
            />
          </div>

          <div className="rounded border border-[#EDE9E0] bg-white p-3.5 space-y-2">
            <h3 className="text-sm font-bold text-[#121212]">
              Dampak Kebocoran Arbitrase (Derajat 3)
            </h3>
            <p className="text-[11px] text-[#59554E]">
              Makin mudah pembeli menjual ulang antar segmen, makin cepat selisih tarif dan laba ekstra terkikis.
            </p>
            <ChartContainer
              title="Sensitivitas Laba Derajat 3 terhadap Arbitrase"
              option={arbitrageOption}
              height={250}
              embedded
            />
          </div>
        </div>
      )}

      {/* TAB 3: CASE STUDIES */}
      {activeTab === "cases" && (
        <div className="space-y-4">
          <div className="rounded border border-[#EDE9E0] bg-white p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-[#121212]">
                  Perbandingan Studi Kasus Pasar Indonesia &amp; Teori Klasik
                </h3>
                <p className="text-[11px] text-[#59554E]">
                  Klik salah satu kartu kasus untuk memuat rezim harga &amp; parameternya ke kurva utama.
                </p>
              </div>
              <div className="flex items-center gap-1 rounded border border-[#D6D1C7] bg-[#FAF8F5] p-0.5">
                <button
                  type="button"
                  onClick={() => setGlobalMode("profit_dwl")}
                  className={`rounded px-2.5 py-1 text-[11px] font-medium transition-colors ${
                    globalMode === "profit_dwl"
                      ? "bg-[#121212] text-white"
                      : "text-[#59554E] hover:text-[#121212]"
                  }`}
                >
                  Laba &amp; DWL
                </button>
                <button
                  type="button"
                  onClick={() => setGlobalMode("cs_output")}
                  className={`rounded px-2.5 py-1 text-[11px] font-medium transition-colors ${
                    globalMode === "cs_output"
                      ? "bg-[#121212] text-white"
                      : "text-[#59554E] hover:text-[#121212]"
                  }`}
                >
                  CS &amp; Output
                </button>
              </div>
            </div>
            <ChartContainer
              title="Perbandingan Studi Kasus Monopoli & Diskriminasi Harga"
              option={benchmarkOption}
              height={270}
              embedded
            />
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            {benchmarkResults.map(({ cs, sim }) => {
              const isSelected = cs.id === selectedCaseId;
              return (
                <article
                  key={cs.id}
                  className={`flex flex-col justify-between rounded border p-3.5 space-y-3 transition-colors ${
                    isSelected
                      ? "border-[#121212] bg-[#FAF8F5]"
                      : "border-[#EDE9E0] bg-white hover:border-[#D6D1C7]"
                  }`}
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-[10px] font-semibold uppercase tracking-wider text-[#59554E]">
                      <span>{cs.categoryTag}</span>
                      <span className="font-mono-tabular">{cs.period}</span>
                    </div>
                    <h4 className="text-sm font-bold text-[#121212]">
                      {cs.episode}
                    </h4>
                    <p className="text-[11px] leading-relaxed text-[#59554E]">
                      {cs.contextSummary}
                    </p>
                    <p className="border-t border-[#EDE9E0] pt-1.5 text-[11px] leading-relaxed text-[#3F3D39]">
                      <span className="font-semibold text-[#121212]">
                        Pelajaran:{" "}
                      </span>
                      {cs.structuralLesson}
                    </p>
                  </div>
                  <div className="space-y-2 border-t border-[#EDE9E0] pt-2">
                    <div className="grid grid-cols-3 gap-1.5 text-center font-mono-tabular text-[11px]">
                      <div className="rounded border border-[#EDE9E0] bg-[#FAF8F5] px-1.5 py-1">
                        <div className="text-[9px] text-[#6E685E]">Rezim</div>
                        <div className="font-semibold text-[#121212]">
                          {sim.active.shortLabel}
                        </div>
                      </div>
                      <div className="rounded border border-[#EDE9E0] bg-[#FAF8F5] px-1.5 py-1">
                        <div className="text-[9px] text-[#6E685E]">Laba</div>
                        <div className="font-semibold text-[#146C43]">
                          {fmtNum(sim.active.profitMIdr, 0)}
                        </div>
                      </div>
                      <div className="rounded border border-[#EDE9E0] bg-[#FAF8F5] px-1.5 py-1">
                        <div className="text-[9px] text-[#6E685E]">DWL</div>
                        <div className="font-semibold text-[#E3120B]">
                          {fmtNum(sim.active.deadweightLossMIdr, 0)}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleLoadCase(cs)}
                      className="inline-flex min-h-[32px] w-full items-center justify-center rounded border border-[#121212] bg-white px-3 py-1 text-xs font-semibold text-[#121212] transition-colors hover:bg-[#121212] hover:text-white"
                    >
                      Muat ke Kurva Harga
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 4: SAVED SCENARIOS */}
      {activeTab === "scenarios" && (
        <div className="space-y-4">
          <div className="flex flex-col gap-2 rounded border border-[#EDE9E0] bg-[#FAF8F5] p-3.5 sm:flex-row sm:items-center">
            <input
              type="text"
              value={scenarioName}
              onChange={(e) => setScenarioName(e.target.value)}
              placeholder="Nama skenario (mis. Maskapai Peak Season D3)..."
              className="min-h-[36px] flex-1 rounded border border-[#D6D1C7] bg-white px-3 py-1.5 text-xs text-[#121212] focus:border-[#121212] focus:outline-none"
            />
            <button
              type="button"
              onClick={handleSaveScenario}
              className="inline-flex min-h-[36px] shrink-0 items-center justify-center gap-1.5 rounded bg-[#121212] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#2C2B29]"
            >
              <Save className="h-3.5 w-3.5" aria-hidden="true" />
              Simpan Skenario
            </button>
            {savedScenarios.length > 0 && (
              <button
                type="button"
                onClick={handleClearScenarios}
                className="inline-flex min-h-[36px] shrink-0 items-center justify-center gap-1.5 rounded border border-[#D6D1C7] bg-white px-3 py-1.5 text-xs font-medium text-[#E3120B] transition-colors hover:border-[#E3120B]"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                Hapus Semua
              </button>
            )}
          </div>

          {savedScenarios.length === 0 ? (
            <div className="rounded border border-dashed border-[#D6D1C7] bg-[#FAF8F5] px-4 py-8 text-center text-xs text-[#59554E]">
              Belum ada skenario tersimpan. Simpan hingga 6 konfigurasi harga monopoli atau diskriminasi untuk dibandingkan.
            </div>
          ) : (
            <div className="overflow-x-auto rounded border border-[#EDE9E0]">
              <table className="w-full min-w-[660px] border-collapse text-left text-xs">
                <thead className="bg-[#FAF8F5]">
                  <tr className="border-b border-[#D6D1C7] text-[10px] font-semibold uppercase tracking-wider text-[#59554E]">
                    <th className="py-2 pl-3 pr-2">Nama Skenario</th>
                    <th className="py-2 px-2">Kasus</th>
                    <th className="py-2 px-2">Rezim</th>
                    <th className="py-2 px-2 text-right">Laba (π)</th>
                    <th className="py-2 px-2 text-right">CS</th>
                    <th className="py-2 px-2 text-right">DWL</th>
                    <th className="py-2 px-2 text-right">Lerner</th>
                    <th className="py-2 pl-2 pr-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDE9E0] bg-white">
                  {savedScenarios.map((sc) => (
                    <tr key={sc.id} className="hover:bg-[#FAF8F5]">
                      <td className="py-2 pl-3 pr-2 font-semibold text-[#121212]">
                        {sc.name}
                      </td>
                      <td className="py-2 px-2 text-[#59554E]">{sc.caseLabel}</td>
                      <td className="py-2 px-2 font-medium text-[#121212]">
                        {sc.activeRegimeLabel}
                      </td>
                      <td className="py-2 px-2 text-right font-mono-tabular text-[#146C43]">
                        {fmtSignedJt(sc.profitMIdr)}
                      </td>
                      <td className="py-2 px-2 text-right font-mono-tabular text-[#006BA2]">
                        Rp {fmtNum(sc.consumerSurplusMIdr)} jt
                      </td>
                      <td className="py-2 px-2 text-right font-mono-tabular text-[#E3120B]">
                        Rp {fmtNum(sc.deadweightLossMIdr)} jt
                      </td>
                      <td className="py-2 px-2 text-right font-mono-tabular">
                        {fmtNum(sc.lernerIndex, 2)}
                      </td>
                      <td className="py-2 pl-2 pr-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedCaseId(sc.caseId);
                            setParams({ ...sc.params });
                            setActiveTab("model");
                            setStatusNotice({
                              text: `Skenario "${sc.name}" dimuat kembali.`,
                              tone: "info",
                            });
                          }}
                          className="mr-2 font-semibold text-[#006BA2] hover:underline"
                        >
                          Muat
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteScenario(sc.id)}
                          className="font-medium text-[#E3120B] hover:underline"
                        >
                          Hapus
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
