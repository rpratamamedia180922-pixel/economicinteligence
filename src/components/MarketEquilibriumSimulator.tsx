import { useMemo, useState } from "react";
import * as echarts from "echarts";
import {
  Bookmark,
  Globe,
  RotateCcw,
  Save,
  Scale,
  Sliders,
  Trash2,
  TrendingUp,
} from "lucide-react";
import { ChartContainer, TERMINAL_CHART_BASE } from "./ChartContainer";
import { KpiCard } from "./UiPrimitives";
import {
  DEFAULT_MARKET_PARAMS,
  MARKET_CASE_STUDIES,
  MARKET_PRESETS,
  MarketCaseStudy,
  MarketEquilibriumParams,
  MarketPolicyStatus,
  PriceControlMode,
  SavedMarketScenario,
  StatutoryTaxSide,
  buildElasticityIncidenceSweep,
  buildLafferTaxSweep,
  buildPriceControlSweep,
  clearMarketScenarios,
  deleteMarketScenario,
  loadSavedMarketScenarios,
  runMarketEquilibriumSimulation,
  saveMarketScenario,
} from "../engines/marketEquilibriumEngine";

type MarketTab = "curve" | "sensitivity" | "cases" | "scenarios";
type GlobalCompareMode = "dwl_qty" | "incidence_fiscal";

function statusColor(status: MarketPolicyStatus): string {
  if (status === "Ekuilibrium Kompetitif Efisien") return "#146C43";
  if (status === "Intervensi Pajak & Deadweight Loss") return "#B45309";
  if (status === "Subsidi Harga & Beban Fiskal") return "#006BA2";
  return "#E3120B";
}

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

interface SliderSpec {
  key: keyof Pick<
    MarketEquilibriumParams,
    | "demandInterceptKIdr"
    | "supplyInterceptKIdr"
    | "demandElasticityIdx"
    | "supplyElasticityIdx"
    | "demandShiftKIdr"
    | "supplyShiftKIdr"
  >;
  label: string;
  min: number;
  max: number;
  step: number;
  unit: string;
  hint: string;
}

const MARKET_SLIDERS: SliderSpec[] = [
  {
    key: "demandInterceptKIdr",
    label: "Kemauan Bayar Maks (A)",
    min: 80,
    max: 220,
    step: 5,
    unit: "rb Rp",
    hint: "Titik potong sumbu harga kurva permintaan dasar.",
  },
  {
    key: "supplyInterceptKIdr",
    label: "Biaya Minimum Penjual (C)",
    min: 0,
    max: 80,
    step: 2,
    unit: "rb Rp",
    hint: "Titik potong sumbu harga kurva penawaran dasar.",
  },
  {
    key: "demandElasticityIdx",
    label: "Elastisitas Permintaan",
    min: 15,
    max: 95,
    step: 1,
    unit: "poin",
    hint: "Makin tinggi makin landai (pembeli sensitif harga).",
  },
  {
    key: "supplyElasticityIdx",
    label: "Elastisitas Penawaran",
    min: 15,
    max: 95,
    step: 1,
    unit: "poin",
    hint: "Makin tinggi makin landai (pasokan fleksibel).",
  },
  {
    key: "demandShiftKIdr",
    label: "Guncangan Permintaan",
    min: -35,
    max: 35,
    step: 2,
    unit: "rb Rp",
    hint: "Positif menggeser permintaan ke kanan/atas.",
  },
  {
    key: "supplyShiftKIdr",
    label: "Guncangan Penawaran",
    min: -35,
    max: 35,
    step: 2,
    unit: "rb Rp",
    hint: "Positif menurunkan biaya & menggeser penawaran ke kanan.",
  },
];

export function MarketEquilibriumSimulator() {
  const [activeTab, setActiveTab] = useState<MarketTab>("curve");
  const [selectedCaseId, setSelectedCaseId] = useState<string>(
    MARKET_CASE_STUDIES[0].id
  );
  const [params, setParams] = useState<MarketEquilibriumParams>({
    ...DEFAULT_MARKET_PARAMS,
  });
  const [globalMode, setGlobalMode] = useState<GlobalCompareMode>("dwl_qty");
  const [savedScenarios, setSavedScenarios] = useState<SavedMarketScenario[]>(
    () => loadSavedMarketScenarios()
  );
  const [scenarioName, setScenarioName] = useState<string>("");
  const [statusNotice, setStatusNotice] = useState<{
    text: string;
    tone: "info" | "warn";
  } | null>(null);

  const activeCase =
    MARKET_CASE_STUDIES.find((c) => c.id === selectedCaseId) ??
    MARKET_CASE_STUDIES[0];

  const result = useMemo(
    () => runMarketEquilibriumSimulation(params),
    [params]
  );

  const lafferSweep = useMemo(
    () => (activeTab === "sensitivity" ? buildLafferTaxSweep(params) : []),
    [activeTab, params]
  );

  const elasticitySweep = useMemo(
    () =>
      activeTab === "sensitivity" ? buildElasticityIncidenceSweep(params) : [],
    [activeTab, params]
  );

  const controlSweep = useMemo(
    () => (activeTab === "sensitivity" ? buildPriceControlSweep(params) : []),
    [activeTab, params]
  );

  const benchmarkResults = useMemo(
    () =>
      MARKET_CASE_STUDIES.map((cs) => ({
        cs,
        sim: runMarketEquilibriumSimulation(cs.defaultParams),
      })),
    []
  );

  const handleSelectCase = (id: string) => {
    const next = MARKET_CASE_STUDIES.find((c) => c.id === id);
    if (!next) return;
    setSelectedCaseId(id);
    setParams({ ...next.defaultParams });
    setStatusNotice({
      text: `Studi kasus ${next.shortLabel} dimuat (${next.categoryTag}).`,
      tone: "info",
    });
  };

  const handleApplyPreset = (presetId: string) => {
    const preset = MARKET_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setParams({ ...preset.params });
    setStatusNotice({
      text: `Prasetel "${preset.label}" diterapkan.`,
      tone: "info",
    });
  };

  const handleReset = () => {
    setSelectedCaseId(MARKET_CASE_STUDIES[0].id);
    setParams({ ...DEFAULT_MARKET_PARAMS });
    setStatusNotice({
      text: "Parameter dikembalikan ke nilai bawaan.",
      tone: "info",
    });
  };

  const handleLoadCase = (cs: MarketCaseStudy) => {
    setSelectedCaseId(cs.id);
    setParams({ ...cs.defaultParams });
    setActiveTab("curve");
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
    const next = saveMarketScenario(trimmed, activeCase, params, result);
    setSavedScenarios(next);
    setScenarioName("");
    setStatusNotice({
      text: `Skenario "${trimmed}" tersimpan (${next.length}/6 slot).`,
      tone: "info",
    });
  };

  const handleDeleteScenario = (id: string) => {
    setSavedScenarios(deleteMarketScenario(id));
    setStatusNotice({
      text: "Skenario dihapus dari penyimpanan lokal.",
      tone: "info",
    });
  };

  const handleClearScenarios = () => {
    setSavedScenarios(clearMarketScenarios());
    setStatusNotice({
      text: "Seluruh skenario tersimpan telah dibersihkan.",
      tone: "info",
    });
  };

  // ECharts 1: Interactive Marshallian Cross + Shaded CS/PS/Tax/DWL Polygons
  const crossOption = useMemo<echarts.EChartsOption>(() => {
    const makePolySeries = (
      name: string,
      color: string,
      points: Array<[number, number]>
    ): echarts.SeriesOption => ({
      name,
      type: "custom",
      silent: true,
      z: 1,
      renderItem: (_p, api) => {
        if (points.length < 3) return null;
        return {
          type: "polygon",
          shape: {
            points: points.map((pt) => api.coord(pt)),
          },
          style: {
            fill: color,
            stroke: "transparent",
          },
        };
      },
      data: points.length >= 3 ? [[0]] : [],
    });

    const demandData = result.curves.map((c) => [c.q, c.demandKIdr]);
    const supplyData = result.curves.map((c) => [c.q, c.supplyKIdr]);
    const shiftedSupplyData = result.curves
      .filter((c) => c.shiftedSupplyKIdr !== null)
      .map((c) => [c.q, c.shiftedSupplyKIdr as number]);
    const shiftedDemandData = result.curves
      .filter((c) => c.shiftedDemandKIdr !== null)
      .map((c) => [c.q, c.shiftedDemandKIdr as number]);

    const markLines: Array<Record<string, unknown>> = [
      {
        xAxis: result.qTradedKUnits,
        lineStyle: { color: "#787268", type: "dotted", width: 1.2 },
        label: {
          show: true,
          position: "insideEndTop",
          formatter: `Qt=${fmtNum(result.qTradedKUnits)}`,
          color: "#59554E",
          fontSize: 10,
        },
      },
    ];

    if (params.controlMode === "ceiling") {
      markLines.push({
        yAxis: params.priceCeilingKIdr,
        lineStyle: { color: "#E3120B", type: "dashed", width: 2 },
        label: {
          show: true,
          position: "insideEndTop",
          formatter: `HET: Rp ${params.priceCeilingKIdr} rb`,
          color: "#E3120B",
          fontSize: 10,
          fontWeight: 700,
        },
      });
    } else if (params.controlMode === "floor") {
      markLines.push({
        yAxis: params.priceFloorKIdr,
        lineStyle: { color: "#B45309", type: "dashed", width: 2 },
        label: {
          show: true,
          position: "insideEndTop",
          formatter: `HPP: Rp ${params.priceFloorKIdr} rb`,
          color: "#B45309",
          fontSize: 10,
          fontWeight: 700,
        },
      });
    }

    const eqPoints: Array<{
      name: string;
      value: [number, number];
      itemStyle: { color: string };
    }> = [
      {
        name: `Ekuilibrium Awal (Q₀=${fmtNum(result.q0KUnits)}, P₀=${fmtNum(result.p0KIdr)})`,
        value: [result.q0KUnits, result.p0KIdr],
        itemStyle: { color: "#59554E" },
      },
    ];

    if (result.qTradedKUnits > 0 && Math.abs(result.pBuyerKIdr - result.p0KIdr) > 0.2) {
      eqPoints.push({
        name: `Harga Pembeli (Qt=${fmtNum(result.qTradedKUnits)}, Pb=${fmtNum(result.pBuyerKIdr)})`,
        value: [result.qTradedKUnits, result.pBuyerKIdr],
        itemStyle: { color: "#006BA2" },
      });
    }
    if (result.qTradedKUnits > 0 && Math.abs(result.pSellerKIdr - result.p0KIdr) > 0.2) {
      eqPoints.push({
        name: `Harga Penjual (Qt=${fmtNum(result.qTradedKUnits)}, Ps=${fmtNum(result.pSellerKIdr)})`,
        value: [result.qTradedKUnits, result.pSellerKIdr],
        itemStyle: { color: "#146C43" },
      });
    }

    const series: echarts.SeriesOption[] = [
      makePolySeries(
        result.polygons.cs.name,
        result.polygons.cs.color,
        result.polygons.cs.points
      ),
      makePolySeries(
        result.polygons.ps.name,
        result.polygons.ps.color,
        result.polygons.ps.points
      ),
    ];

    if (result.polygons.gov) {
      series.push(
        makePolySeries(
          result.polygons.gov.name,
          result.polygons.gov.color,
          result.polygons.gov.points
        )
      );
    }
    if (result.polygons.dwl) {
      series.push(
        makePolySeries(
          result.polygons.dwl.name,
          result.polygons.dwl.color,
          result.polygons.dwl.points
        )
      );
    }

    series.push(
      {
        name: "Permintaan (D)",
        type: "line",
        z: 4,
        showSymbol: false,
        data: demandData,
        lineStyle: { color: "#006BA2", width: 2.5 },
        itemStyle: { color: "#006BA2" },
      },
      {
        name: "Penawaran (S)",
        type: "line",
        z: 4,
        showSymbol: false,
        data: supplyData,
        lineStyle: { color: "#146C43", width: 2.5 },
        itemStyle: { color: "#146C43" },
        markLine: {
          symbol: "none",
          silent: true,
          data: markLines as never,
        },
      }
    );

    if (shiftedSupplyData.length > 0) {
      series.push({
        name: params.unitTaxKIdr > 0 ? "Penawaran + Pajak (S')" : "Penawaran + Subsidi (S')",
        type: "line",
        z: 3,
        showSymbol: false,
        data: shiftedSupplyData,
        lineStyle: { color: "#B45309", width: 1.8, type: "dashed" },
        itemStyle: { color: "#B45309" },
      });
    }
    if (shiftedDemandData.length > 0) {
      series.push({
        name: params.unitTaxKIdr > 0 ? "Permintaan − Pajak (D')" : "Permintaan + Subsidi (D')",
        type: "line",
        z: 3,
        showSymbol: false,
        data: shiftedDemandData,
        lineStyle: { color: "#B45309", width: 1.8, type: "dashed" },
        itemStyle: { color: "#B45309" },
      });
    }

    series.push({
      name: "Titik Keseimbangan",
      type: "scatter",
      z: 6,
      symbolSize: 9,
      data: eqPoints,
    });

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
          if (item.seriesName === "Titik Keseimbangan" && item.name) {
            return `<strong>${item.name}</strong>`;
          }
          if (Array.isArray(item.value) && item.value.length >= 2) {
            return `<strong>${item.seriesName}</strong><br/>Q = ${fmtNum(item.value[0])} rb unit<br/>P = Rp ${fmtNum(item.value[1])} rb`;
          }
          return item.seriesName ?? "";
        },
      },
      grid: { left: 54, right: 24, top: 28, bottom: 44 },
      xAxis: {
        type: "value",
        name: "Kuantitas (ribu unit)",
        nameLocation: "middle",
        nameGap: 26,
        min: 0,
        max: result.qMaxPlot,
        nameTextStyle: { color: "#59554E", fontSize: 11 },
        axisLabel: { color: "#59554E", fontSize: 10 },
        splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
      },
      yAxis: {
        type: "value",
        name: "Harga (rb Rp)",
        min: 0,
        max: result.pMaxPlot,
        nameTextStyle: { color: "#59554E", fontSize: 10 },
        axisLabel: { color: "#59554E", fontSize: 10 },
        splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
      },
      series,
    };
  }, [result, params.controlMode, params.priceCeilingKIdr, params.priceFloorKIdr, params.unitTaxKIdr]);

  // ECharts 2: Welfare Decomposition Comparison (Baseline vs Active)
  const welfareOption = useMemo<echarts.EChartsOption>(() => {
    const netGov = result.govBalanceMIdr >= 0 ? result.govBalanceMIdr : 0;
    const subsidyOut = result.govBalanceMIdr < 0 ? result.govBalanceMIdr : 0;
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
      grid: { left: 56, right: 20, top: 34, bottom: 26 },
      xAxis: {
        type: "category",
        data: ["Pasar Bebas (Awal)", "Kondisi Aktif"],
        axisLabel: { color: "#121212", fontSize: 11, fontWeight: 600 },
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
          stack: "welfare",
          barMaxWidth: 56,
          data: [result.cs0MIdr, result.consumerSurplusMIdr],
          itemStyle: { color: "#006BA2" },
        },
        {
          name: "Surplus Produsen",
          type: "bar",
          stack: "welfare",
          barMaxWidth: 56,
          data: [result.ps0MIdr, result.producerSurplusMIdr],
          itemStyle: { color: "#146C43" },
        },
        {
          name: "Penerimaan Pajak",
          type: "bar",
          stack: "welfare",
          barMaxWidth: 56,
          data: [0, netGov],
          itemStyle: { color: "#B45309" },
        },
        {
          name: "Deadweight Loss",
          type: "bar",
          stack: "welfare",
          barMaxWidth: 56,
          data: [0, result.deadweightLossMIdr],
          itemStyle: { color: "#E3120B" },
        },
        ...(subsidyOut < 0
          ? [
              {
                name: "Beban Subsidi",
                type: "bar" as const,
                stack: "welfare",
                barMaxWidth: 56,
                data: [0, subsidyOut],
                itemStyle: { color: "#0F766E" },
              },
            ]
          : []),
      ],
    };
  }, [result]);

  // ECharts 3: Laffer Tax Sweep
  const lafferOption = useMemo<echarts.EChartsOption>(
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
      grid: { left: 48, right: 20, top: 34, bottom: 28 },
      xAxis: {
        type: "category",
        data: lafferSweep.map((d) => `${d.unitTaxKIdr}`),
        axisLabel: { color: "#59554E", fontSize: 10 },
      },
      yAxis: {
        type: "value",
        name: "jt Rp",
        axisLabel: { color: "#59554E", fontSize: 10 },
        splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
      },
      series: [
        {
          name: "Penerimaan Pajak",
          type: "line",
          smooth: true,
          data: lafferSweep.map((d) => d.govRevenueMIdr),
          lineStyle: { color: "#146C43", width: 2.2 },
          itemStyle: { color: "#146C43" },
        },
        {
          name: "Deadweight Loss",
          type: "bar",
          data: lafferSweep.map((d) => d.deadweightLossMIdr),
          itemStyle: { color: "#E3120B", opacity: 0.72 },
          barMaxWidth: 20,
        },
      ],
    }),
    [lafferSweep]
  );

  // ECharts 4: Elasticity Incidence Sweep
  const incidenceOption = useMemo<echarts.EChartsOption>(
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
      grid: { left: 44, right: 20, top: 34, bottom: 28 },
      xAxis: {
        type: "category",
        data: elasticitySweep.map((d) => String(d.demandElasticityIdx)),
        axisLabel: { color: "#59554E", fontSize: 10 },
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
          name: "Beban Konsumen (%)",
          type: "line",
          data: elasticitySweep.map((d) => d.consumerBurdenSharePct),
          lineStyle: { color: "#006BA2", width: 2.2 },
          itemStyle: { color: "#006BA2" },
        },
        {
          name: "Beban Produsen (%)",
          type: "line",
          data: elasticitySweep.map((d) => d.producerBurdenSharePct),
          lineStyle: { color: "#146C43", width: 2.2 },
          itemStyle: { color: "#146C43" },
        },
      ],
    }),
    [elasticitySweep]
  );

  // ECharts 5: Price Control Shortage / Surplus Sweep
  const controlOption = useMemo<echarts.EChartsOption>(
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
      grid: { left: 44, right: 20, top: 34, bottom: 28 },
      xAxis: {
        type: "category",
        data: controlSweep.map((d) => `${d.controlPriceKIdr}`),
        axisLabel: { color: "#59554E", fontSize: 10 },
      },
      yAxis: {
        type: "value",
        name: "rb unit",
        axisLabel: { color: "#59554E", fontSize: 10 },
        splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
      },
      series: [
        {
          name: "Kelangkaan (HET)",
          type: "bar",
          data: controlSweep.map((d) => d.shortageKUnits),
          itemStyle: { color: "#E3120B" },
          barMaxWidth: 20,
        },
        {
          name: "Surplus Pasokan (HPP)",
          type: "bar",
          data: controlSweep.map((d) => d.surplusKUnits),
          itemStyle: { color: "#B45309" },
          barMaxWidth: 20,
        },
      ],
    }),
    [controlSweep]
  );

  // ECharts 6: Global / Indonesian Case Comparison
  const benchmarkOption = useMemo<echarts.EChartsOption>(() => {
    const labels = benchmarkResults.map((b) => b.cs.shortLabel);
    if (globalMode === "dwl_qty") {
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
        grid: { left: 48, right: 48, top: 34, bottom: 42 },
        xAxis: {
          type: "category",
          data: labels,
          axisLabel: { color: "#59554E", fontSize: 10, interval: 0, rotate: 12 },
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
            name: "Volume (rb)",
            axisLabel: { color: "#59554E", fontSize: 10 },
            splitLine: { show: false },
          },
        ],
        series: [
          {
            name: "Deadweight Loss (jt Rp)",
            type: "bar",
            data: benchmarkResults.map((b) => b.sim.deadweightLossMIdr),
            itemStyle: { color: "#E3120B" },
            barMaxWidth: 28,
          },
          {
            name: "Volume Transaksi (rb unit)",
            type: "line",
            yAxisIndex: 1,
            data: benchmarkResults.map((b) => b.sim.qTradedKUnits),
            lineStyle: { color: "#006BA2", width: 2.2 },
            itemStyle: { color: "#006BA2" },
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
      grid: { left: 48, right: 48, top: 34, bottom: 42 },
      xAxis: {
        type: "category",
        data: labels,
        axisLabel: { color: "#59554E", fontSize: 10, interval: 0, rotate: 12 },
      },
      yAxis: [
        {
          type: "value",
          name: "Fiskal (jt Rp)",
          axisLabel: { color: "#59554E", fontSize: 10 },
          splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
        },
        {
          type: "value",
          name: "Beban Konsumen %",
          min: 0,
          max: 100,
          axisLabel: { color: "#59554E", fontSize: 10, formatter: "{value}%" },
          splitLine: { show: false },
        },
      ],
      series: [
        {
          name: "Saldo Fiskal Pajak/Subsidi (jt Rp)",
          type: "bar",
          data: benchmarkResults.map((b) => ({
            value: b.sim.govBalanceMIdr,
            itemStyle: {
              color: b.sim.govBalanceMIdr >= 0 ? "#146C43" : "#0F766E",
            },
          })),
          barMaxWidth: 28,
        },
        {
          name: "Porsi Beban Konsumen (%)",
          type: "line",
          yAxisIndex: 1,
          data: benchmarkResults.map((b) => b.sim.consumerTaxBurdenSharePct),
          lineStyle: { color: "#006BA2", width: 2.2 },
          itemStyle: { color: "#006BA2" },
        },
      ],
    };
  }, [benchmarkResults, globalMode]);

  const badgeColor = statusColor(result.status);

  return (
    <section
      id="market-equilibrium-simulator"
      className="rounded-md border border-[#D6D1C7] bg-[#FFFFFF] p-4 sm:p-6 space-y-5"
    >
      {/* Header */}
      <div className="flex flex-col gap-3 border-b border-[#EDE9E0] pb-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="space-y-1.5 max-w-3xl">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium uppercase tracking-wider text-[#59554E]">
            <Scale className="h-3.5 w-3.5 text-[#006BA2]" aria-hidden="true" />
            <span>Ekonomi Mikro</span>
            <span className="text-[#C8C2B7]">·</span>
            <span>{activeCase.categoryTag}</span>
          </div>
          <h2 className="font-serif text-xl sm:text-2xl font-bold tracking-tight text-[#121212]">
            Simulator Keseimbangan Pasar, Pajak &amp; Kontrol Harga
          </h2>
          <p className="text-xs sm:text-sm leading-relaxed text-[#59554E]">
            Eksplorasi interaktif <em>Marshallian cross</em>, pembagian beban pajak menurut elastisitas, subsidi per unit, batas harga atas (HET), dan harga dasar (HPP) lengkap dengan arsir surplus konsumen, surplus produsen, serta <em>deadweight loss</em>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            className="inline-flex items-center rounded border px-2.5 py-1 text-[11px] font-semibold"
            style={{
              borderColor: badgeColor,
              color: badgeColor,
              backgroundColor: "#FAF8F5",
            }}
          >
            {result.status}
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
            htmlFor="market-case-select"
            className="text-[11px] font-semibold uppercase tracking-wide text-[#59554E]"
          >
            Kasus:
          </label>
          <select
            id="market-case-select"
            value={selectedCaseId}
            onChange={(e) => handleSelectCase(e.target.value)}
            className="min-h-[34px] rounded border border-[#D6D1C7] bg-white px-2.5 py-1 text-xs font-medium text-[#121212] focus:border-[#121212] focus:outline-none"
          >
            {MARKET_CASE_STUDIES.map((cs) => (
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
          {MARKET_PRESETS.map((preset) => (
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
          title="Volume Transaksi (Qt)"
          value={`${fmtNum(result.qTradedKUnits)} rb`}
          deltaText={`Awal ${fmtNum(result.q0KUnits)} rb`}
          deltaTone={result.qTradedKUnits >= result.q0KUnits ? "positive" : "warning"}
        />
        <KpiCard
          title="Harga Pembeli / Penjual"
          value={`Rp ${fmtNum(result.pBuyerKIdr)} rb`}
          deltaText={`Penjual Rp ${fmtNum(result.pSellerKIdr)} rb`}
          deltaTone="neutral"
        />
        <KpiCard
          title={
            result.shortageKUnits > 0
              ? "Kelangkaan Pasar"
              : result.surplusKUnits > 0
              ? "Surplus Pasokan"
              : "Keseimbangan Stok"
          }
          value={
            result.shortageKUnits > 0
              ? `${fmtNum(result.shortageKUnits)} rb`
              : result.surplusKUnits > 0
              ? `${fmtNum(result.surplusKUnits)} rb`
              : "0 rb"
          }
          deltaText={
            result.shortageKUnits > 0
              ? "Shortage (HET)"
              : result.surplusKUnits > 0
              ? "Surplus (HPP)"
              : "Seimbang"
          }
          deltaTone={
            result.shortageKUnits > 0 || result.surplusKUnits > 0
              ? "negative"
              : "positive"
          }
        />
        <KpiCard
          title={result.govBalanceMIdr < 0 ? "Beban Subsidi" : "Penerimaan Pajak"}
          value={fmtSignedJt(result.govBalanceMIdr)}
          deltaText={`Kons. ${fmtNum(result.consumerTaxBurdenSharePct)}% · Prod. ${fmtNum(result.producerTaxBurdenSharePct)}%`}
          deltaTone={result.govBalanceMIdr >= 0 ? "positive" : "warning"}
        />
        <KpiCard
          title="Deadweight Loss (DWL)"
          value={`Rp ${fmtNum(result.deadweightLossMIdr)} jt`}
          deltaText={`Total ${fmtNum(result.totalSurplusMIdr)} jt`}
          deltaTone={result.deadweightLossMIdr <= 0.5 ? "positive" : "negative"}
        />
      </div>

      {/* Tabs */}
      <div
        role="tablist"
        aria-label="Tab Simulator Keseimbangan Pasar, Pajak & Kontrol Harga"
        className="flex items-center gap-1 overflow-x-auto border-b border-[#EDE9E0]"
      >
        {[
          { id: "curve", label: "Kurva Pasar & Kesejahteraan", icon: Sliders },
          { id: "sensitivity", label: "Elastisitas & Sensitivitas", icon: TrendingUp },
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
              onClick={() => setActiveTab(tab.id as MarketTab)}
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

      {/* TAB 1: MARSHALLIAN CROSS, CONTROLS & WELFARE TABLE */}
      {activeTab === "curve" && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
            {/* Left Sliders */}
            <div className="xl:col-span-4 space-y-4 rounded border border-[#EDE9E0] bg-[#FAF8F5] p-3.5">
              {/* Group 1: Demand & Supply */}
              <div className="space-y-2.5">
                <h3 className="border-b border-[#E6E2DA] pb-1 text-[11px] font-bold uppercase tracking-wider text-[#121212]">
                  Permintaan &amp; Penawaran
                </h3>
                {MARKET_SLIDERS.map((spec) => (
                  <div key={spec.key} className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <label htmlFor={`mkt-${spec.key}`} className="font-medium text-[#121212]">
                        {spec.label}
                      </label>
                      <span className="font-mono-tabular font-semibold text-[#121212]">
                        {params[spec.key]} {spec.unit}
                      </span>
                    </div>
                    <input
                      id={`mkt-${spec.key}`}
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

              {/* Group 2: Tax / Subsidy & Statutory Side */}
              <div className="space-y-2.5">
                <h3 className="border-b border-[#E6E2DA] pb-1 text-[11px] font-bold uppercase tracking-wider text-[#121212]">
                  Pajak Spesifik &amp; Subsidi
                </h3>
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <label htmlFor="mkt-unitTaxKIdr" className="font-medium text-[#121212]">
                      {params.unitTaxKIdr < 0 ? "Subsidi per Unit" : "Pajak per Unit"}
                    </label>
                    <span className="font-mono-tabular font-semibold text-[#121212]">
                      {params.unitTaxKIdr > 0 ? "+" : ""}
                      {params.unitTaxKIdr} rb Rp
                    </span>
                  </div>
                  <input
                    id="mkt-unitTaxKIdr"
                    type="range"
                    min={-40}
                    max={60}
                    step={2}
                    value={params.unitTaxKIdr}
                    onChange={(e) =>
                      setParams((prev) => ({
                        ...prev,
                        unitTaxKIdr: Number(e.target.value),
                      }))
                    }
                    className="h-1.5 w-full cursor-pointer accent-[#121212]"
                  />
                  <p className="text-[10px] text-[#6E685E]">
                    Negatif = subsidi harga · Positif = pajak/cukai spesifik.
                  </p>
                </div>

                <div className="space-y-1.5">
                  <span className="block text-[11px] font-medium text-[#121212]">
                    Sisi Pemungutan Hukum (Uji Invariansi)
                  </span>
                  <div className="grid grid-cols-2 gap-1 rounded border border-[#D6D1C7] bg-white p-0.5">
                    {(
                      [
                        { id: "seller", label: "Dipungut Penjual" },
                        { id: "buyer", label: "Dipungut Pembeli" },
                      ] as Array<{ id: StatutoryTaxSide; label: string }>
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() =>
                          setParams((prev) => ({ ...prev, statutorySide: opt.id }))
                        }
                        className={`rounded px-2 py-1 text-[11px] font-semibold transition-colors ${
                          params.statutorySide === opt.id
                            ? "bg-[#121212] text-white"
                            : "text-[#59554E] hover:text-[#121212]"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Group 3: Price Controls */}
              <div className="space-y-2.5">
                <h3 className="border-b border-[#E6E2DA] pb-1 text-[11px] font-bold uppercase tracking-wider text-[#121212]">
                  Kontrol Harga (HET / HPP)
                </h3>
                <div className="grid grid-cols-3 gap-1 rounded border border-[#D6D1C7] bg-white p-0.5">
                  {(
                    [
                      { id: "none", label: "Bebas" },
                      { id: "ceiling", label: "HET Atas" },
                      { id: "floor", label: "HPP Bawah" },
                    ] as Array<{ id: PriceControlMode; label: string }>
                  ).map((mode) => (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() =>
                        setParams((prev) => ({ ...prev, controlMode: mode.id }))
                      }
                      className={`rounded px-2 py-1 text-[11px] font-semibold transition-colors ${
                        params.controlMode === mode.id
                          ? "bg-[#121212] text-white"
                          : "text-[#59554E] hover:text-[#121212]"
                      }`}
                    >
                      {mode.label}
                    </button>
                  ))}
                </div>

                {params.controlMode === "ceiling" && (
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <label htmlFor="mkt-ceiling" className="font-medium text-[#121212]">
                        Batas Harga Atas (HET)
                      </label>
                      <span className="font-mono-tabular font-semibold text-[#E3120B]">
                        Rp {params.priceCeilingKIdr} rb
                      </span>
                    </div>
                    <input
                      id="mkt-ceiling"
                      type="range"
                      min={20}
                      max={150}
                      step={2}
                      value={params.priceCeilingKIdr}
                      onChange={(e) =>
                        setParams((prev) => ({
                          ...prev,
                          priceCeilingKIdr: Number(e.target.value),
                        }))
                      }
                      className="h-1.5 w-full cursor-pointer accent-[#E3120B]"
                    />
                  </div>
                )}

                {params.controlMode === "floor" && (
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <label htmlFor="mkt-floor" className="font-medium text-[#121212]">
                        Harga Dasar (HPP)
                      </label>
                      <span className="font-mono-tabular font-semibold text-[#B45309]">
                        Rp {params.priceFloorKIdr} rb
                      </span>
                    </div>
                    <input
                      id="mkt-floor"
                      type="range"
                      min={20}
                      max={160}
                      step={2}
                      value={params.priceFloorKIdr}
                      onChange={(e) =>
                        setParams((prev) => ({
                          ...prev,
                          priceFloorKIdr: Number(e.target.value),
                        }))
                      }
                      className="h-1.5 w-full cursor-pointer accent-[#B45309]"
                    />
                  </div>
                )}
              </div>
            </div>

            {/* Right Charts */}
            <div className="xl:col-span-8 space-y-4">
              <div className="rounded border border-[#EDE9E0] bg-white p-3.5 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-[#121212]">
                      Diagram Keseimbangan Pasar &amp; Arsir Kesejahteraan
                    </h3>
                    <p className="text-[11px] text-[#59554E]">
                      Elastisitas titik di ekuilibrium awal: |Ed| = {fmtNum(result.demandElasticityAtEq, 2)} · Es = {fmtNum(result.supplyElasticityAtEq, 2)}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5 text-[10px] text-[#3F3D39]">
                    <span className="inline-flex items-center gap-1">
                      <span className="inline-block h-2.5 w-2.5 bg-[#006BA2]/40 border border-[#006BA2]" />
                      Surplus Kons.
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="inline-block h-2.5 w-2.5 bg-[#146C43]/40 border border-[#146C43]" />
                      Surplus Prod.
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="inline-block h-2.5 w-2.5 bg-[#B45309]/40 border border-[#B45309]" />
                      Pajak/Subsidi
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="inline-block h-2.5 w-2.5 bg-[#E3120B]/40 border border-[#E3120B]" />
                      DWL
                    </span>
                  </div>
                </div>
                <ChartContainer
                  title="Kurva Penawaran, Permintaan & Arsir Kesejahteraan"
                  option={crossOption}
                  height={330}
                  embedded
                />
              </div>

              <div className="rounded border border-[#D6D1C7] bg-[#FAF8F5] px-4 py-3 text-xs leading-relaxed text-[#3F3D39]">
                <span className="font-bold text-[#121212]">
                  Analisis Kebijakan ({activeCase.shortLabel}):{" "}
                </span>
                {result.policySummary}
              </div>

              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <div className="rounded border border-[#EDE9E0] bg-white p-3.5 space-y-2">
                  <h3 className="text-sm font-bold text-[#121212]">
                    Dekomposisi Kesejahteraan Sosial
                  </h3>
                  <ChartContainer
                    title="Dekomposisi Kesejahteraan Awal vs Aktif"
                    option={welfareOption}
                    height={230}
                    embedded
                  />
                </div>

                {/* Incidence Split Visual Card */}
                <div className="rounded border border-[#EDE9E0] bg-white p-3.5 flex flex-col justify-between space-y-3">
                  <div className="space-y-1">
                    <h3 className="text-sm font-bold text-[#121212]">
                      Pembagian Beban Pajak &amp; Invariansi Hukum
                    </h3>
                    <p className="text-[11px] text-[#59554E]">
                      Ditentukan oleh rasio elastisitas relatif (b / (b + d)), bukan siapa yang memungut pajak secara hukum.
                    </p>
                  </div>

                  <div className="space-y-2">
                    <div className="flex h-6 w-full overflow-hidden rounded border border-[#D6D1C7]">
                      <div
                        className="flex items-center justify-center bg-[#006BA2] text-[10px] font-semibold text-white"
                        style={{ width: `${result.consumerTaxBurdenSharePct}%` }}
                      >
                        {result.consumerTaxBurdenSharePct >= 18
                          ? `${fmtNum(result.consumerTaxBurdenSharePct)}%`
                          : ""}
                      </div>
                      <div
                        className="flex items-center justify-center bg-[#146C43] text-[10px] font-semibold text-white"
                        style={{ width: `${result.producerTaxBurdenSharePct}%` }}
                      >
                        {result.producerTaxBurdenSharePct >= 18
                          ? `${fmtNum(result.producerTaxBurdenSharePct)}%`
                          : ""}
                      </div>
                    </div>
                    <div className="flex items-center justify-between text-xs font-mono-tabular">
                      <span className="text-[#006BA2] font-semibold">
                        Konsumen: {fmtNum(result.consumerTaxBurdenSharePct)}% ({fmtNum(result.consumerBurdenPerUnitKIdr)} rb/unit)
                      </span>
                      <span className="text-[#146C43] font-semibold">
                        Produsen: {fmtNum(result.producerTaxBurdenSharePct)}% ({fmtNum(result.producerBurdenPerUnitKIdr)} rb/unit)
                      </span>
                    </div>
                  </div>

                  <div className="rounded border border-[#EDE9E0] bg-[#FAF8F5] px-3 py-2 text-[11px] text-[#3F3D39]">
                    Sisi pemungutan aktif:{" "}
                    <strong className="text-[#121212]">
                      {params.statutorySide === "seller" ? "Penjual (kurva S bergeser)" : "Pembeli (kurva D bergeser)"}
                    </strong>
                    . Ubah sakelar di kiri untuk memverifikasi harga efektif &amp; DWL tidak berubah.
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Welfare Table */}
          <div className="rounded border border-[#EDE9E0] bg-white p-3.5 space-y-2.5">
            <h3 className="text-sm font-bold text-[#121212]">
              Tabel Neraca Kesejahteraan Pasar (Identitas CS + PS + GR + DWL = TS₀)
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#D6D1C7] text-[10px] font-semibold uppercase tracking-wider text-[#59554E]">
                    <th className="py-2 pr-3">Komponen Kesejahteraan</th>
                    <th className="py-2 px-2 text-right">Pasar Bebas</th>
                    <th className="py-2 px-2 text-right">Kondisi Aktif</th>
                    <th className="py-2 px-2 text-right">Selisih (Δ)</th>
                    <th className="py-2 pl-3">Keterangan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDE9E0]">
                  {result.welfareTable.map((row) => (
                    <tr key={row.metric} className="hover:bg-[#FAF8F5]">
                      <td className="py-2 pr-3 font-medium text-[#121212]">
                        {row.metric}
                      </td>
                      <td className="py-2 px-2 text-right font-mono-tabular text-[#59554E]">
                        {fmtNum(row.baseline)} {row.unit}
                      </td>
                      <td className="py-2 px-2 text-right font-mono-tabular font-semibold text-[#121212]">
                        {fmtNum(row.current)} {row.unit}
                      </td>
                      <td
                        className={`py-2 px-2 text-right font-mono-tabular font-semibold ${
                          row.delta > 0.05
                            ? row.metric.includes("Deadweight")
                              ? "text-[#E3120B]"
                              : "text-[#146C43]"
                            : row.delta < -0.05
                            ? "text-[#E3120B]"
                            : "text-[#59554E]"
                        }`}
                      >
                        {row.delta > 0 ? "+" : ""}
                        {fmtNum(row.delta)} {row.unit}
                      </td>
                      <td className="py-2 pl-3 text-[11px] text-[#6E685E]">
                        {row.note}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: SENSITIVITY SWEEPS */}
      {activeTab === "sensitivity" && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <div className="rounded border border-[#EDE9E0] bg-white p-3.5 space-y-2">
            <h3 className="text-sm font-bold text-[#121212]">
              Kurva Laffer &amp; DWL vs Tarif Pajak
            </h3>
            <p className="text-[11px] text-[#59554E]">
              Penerimaan naik lalu turun setelah tarif puncak, sementara DWL tumbuh kuadratik.
            </p>
            <ChartContainer
              title="Kurva Laffer & Deadweight Loss"
              option={lafferOption}
              height={250}
              embedded
            />
          </div>

          <div className="rounded border border-[#EDE9E0] bg-white p-3.5 space-y-2">
            <h3 className="text-sm font-bold text-[#121212]">
              Insidensi Pajak vs Elastisitas Permintaan
            </h3>
            <p className="text-[11px] text-[#59554E]">
              Makin elastis permintaan (indeks tinggi), makin besar beban berpindah ke produsen.
            </p>
            <ChartContainer
              title="Insidensi Beban Pajak vs Elastisitas"
              option={incidenceOption}
              height={250}
              embedded
            />
          </div>

          <div className="rounded border border-[#EDE9E0] bg-white p-3.5 space-y-2">
            <h3 className="text-sm font-bold text-[#121212]">
              Kelangkaan &amp; Surplus vs Kontrol Harga
            </h3>
            <p className="text-[11px] text-[#59554E]">
              Harga di bawah ekuilibrium memicu shortage; harga di atas memicu surplus pasokan.
            </p>
            <ChartContainer
              title="Kelangkaan & Surplus Kontrol Harga"
              option={controlOption}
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
                  Pilih salah satu kartu di bawah untuk memuat parameter ke panggung kurva utama.
                </p>
              </div>
              <div className="flex items-center gap-1 rounded border border-[#D6D1C7] bg-[#FAF8F5] p-0.5">
                <button
                  type="button"
                  onClick={() => setGlobalMode("dwl_qty")}
                  className={`rounded px-2.5 py-1 text-[11px] font-medium transition-colors ${
                    globalMode === "dwl_qty"
                      ? "bg-[#121212] text-white"
                      : "text-[#59554E] hover:text-[#121212]"
                  }`}
                >
                  DWL &amp; Volume
                </button>
                <button
                  type="button"
                  onClick={() => setGlobalMode("incidence_fiscal")}
                  className={`rounded px-2.5 py-1 text-[11px] font-medium transition-colors ${
                    globalMode === "incidence_fiscal"
                      ? "bg-[#121212] text-white"
                      : "text-[#59554E] hover:text-[#121212]"
                  }`}
                >
                  Fiskal &amp; Beban
                </button>
              </div>
            </div>
            <ChartContainer
              title="Perbandingan Studi Kasus Pasar Indonesia & Klasik"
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
                        <div className="text-[9px] text-[#6E685E]">Qt</div>
                        <div className="font-semibold text-[#121212]">
                          {fmtNum(sim.qTradedKUnits)} rb
                        </div>
                      </div>
                      <div className="rounded border border-[#EDE9E0] bg-[#FAF8F5] px-1.5 py-1">
                        <div className="text-[9px] text-[#6E685E]">DWL</div>
                        <div className="font-semibold text-[#E3120B]">
                          {fmtNum(sim.deadweightLossMIdr)}
                        </div>
                      </div>
                      <div className="rounded border border-[#EDE9E0] bg-[#FAF8F5] px-1.5 py-1">
                        <div className="text-[9px] text-[#6E685E]">Beban K</div>
                        <div className="font-semibold text-[#006BA2]">
                          {fmtNum(sim.consumerTaxBurdenSharePct)}%
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleLoadCase(cs)}
                      className="inline-flex min-h-[32px] w-full items-center justify-center rounded border border-[#121212] bg-white px-3 py-1 text-xs font-semibold text-[#121212] transition-colors hover:bg-[#121212] hover:text-white"
                    >
                      Muat ke Kurva Pasar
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
              placeholder="Nama skenario (mis. Cukai MBDK 25 rb)..."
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
              Belum ada skenario tersimpan. Simpan hingga 6 konfigurasi pasar, pajak, atau kontrol harga untuk dibandingkan.
            </div>
          ) : (
            <div className="overflow-x-auto rounded border border-[#EDE9E0]">
              <table className="w-full min-w-[680px] border-collapse text-left text-xs">
                <thead className="bg-[#FAF8F5]">
                  <tr className="border-b border-[#D6D1C7] text-[10px] font-semibold uppercase tracking-wider text-[#59554E]">
                    <th className="py-2 pl-3 pr-2">Nama Skenario</th>
                    <th className="py-2 px-2">Kasus</th>
                    <th className="py-2 px-2 text-right">Volume (Qt)</th>
                    <th className="py-2 px-2 text-right">Harga Pembeli</th>
                    <th className="py-2 px-2 text-right">Fiskal (GR)</th>
                    <th className="py-2 px-2 text-right">DWL</th>
                    <th className="py-2 px-2">Status</th>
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
                      <td className="py-2 px-2 text-right font-mono-tabular text-[#121212]">
                        {fmtNum(sc.qTradedKUnits)} rb
                      </td>
                      <td className="py-2 px-2 text-right font-mono-tabular text-[#006BA2]">
                        Rp {fmtNum(sc.pBuyerKIdr)} rb
                      </td>
                      <td className="py-2 px-2 text-right font-mono-tabular text-[#146C43]">
                        {fmtSignedJt(sc.govBalanceMIdr)}
                      </td>
                      <td className="py-2 px-2 text-right font-mono-tabular text-[#E3120B]">
                        Rp {fmtNum(sc.deadweightLossMIdr)} jt
                      </td>
                      <td className="py-2 px-2 font-semibold" style={{ color: statusColor(sc.status) }}>
                        {sc.status}
                      </td>
                      <td className="py-2 pl-2 pr-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedCaseId(sc.caseId);
                            setParams({ ...sc.params });
                            setActiveTab("curve");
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
