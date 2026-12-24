import { useMemo, useState } from "react";
import * as echarts from "echarts";
import {
  Activity,
  Bookmark,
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
  DEFAULT_FOOD_PARAMS,
  FOOD_CASE_STUDIES,
  FOOD_PRESETS,
  FoodCaseStudy,
  FoodInflationParams,
  FoodSecurityStatus,
  SavedFoodScenario,
  buildBufferTradeoffSweep,
  buildElNinoStockSweep,
  buildImportCorridorSweep,
  clearFoodScenarios,
  deleteFoodScenario,
  loadSavedFoodScenarios,
  runFoodInflationSimulation,
  saveFoodScenario,
} from "../engines/foodInflationEngine";

type FoodTab = "food" | "sensitivity" | "cases" | "scenarios";
type ElNinoMetric = "inflation" | "stockout";
type ImportMetric = "inflation" | "fiscal";
type GlobalMode = "inflation_fiscal" | "stock_q40";

function statusColor(status: FoodSecurityStatus): string {
  if (status === "Terkendali & Aman") return "#146C43";
  if (status === "Waspada Koridor Harga") return "#006BA2";
  if (status === "Rawan Defisit Stok") return "#B45309";
  return "#E3120B";
}

function statusTone(
  status: FoodSecurityStatus
): "positive" | "negative" | "neutral" {
  if (status === "Terkendali & Aman") return "positive";
  if (status === "Krisis Inflasi Bergejolak") return "negative";
  return "neutral";
}

export function FoodInflationSimulator() {
  const [activeTab, setActiveTab] = useState<FoodTab>("food");
  const [selectedCaseId, setSelectedCaseId] = useState<string>(
    FOOD_CASE_STUDIES[0].id
  );
  const [params, setParams] = useState<FoodInflationParams>({
    ...DEFAULT_FOOD_PARAMS,
  });
  const [elNinoMetric, setElNinoMetric] = useState<ElNinoMetric>("inflation");
  const [importMetric, setImportMetric] = useState<ImportMetric>("inflation");
  const [globalMode, setGlobalMode] =
    useState<GlobalMode>("inflation_fiscal");
  const [savedScenarios, setSavedScenarios] = useState<SavedFoodScenario[]>(
    () => loadSavedFoodScenarios()
  );
  const [scenarioName, setScenarioName] = useState<string>("");
  const [statusNotice, setStatusNotice] = useState<{
    text: string;
    tone: "info" | "warn";
  } | null>(null);

  const activeCase =
    FOOD_CASE_STUDIES.find((c) => c.id === selectedCaseId) ??
    FOOD_CASE_STUDIES[0];

  const result = useMemo(() => runFoodInflationSimulation(params), [params]);

  const elNinoSweep = useMemo(
    () => (activeTab === "sensitivity" ? buildElNinoStockSweep(params) : []),
    [activeTab, params]
  );

  const importSweep = useMemo(
    () =>
      activeTab === "sensitivity" ? buildImportCorridorSweep(params) : [],
    [activeTab, params]
  );

  const bufferSweep = useMemo(
    () =>
      activeTab === "sensitivity" ? buildBufferTradeoffSweep(params) : [],
    [activeTab, params]
  );

  const globalBenchmarks = useMemo(() => {
    return FOOD_CASE_STUDIES.map((cs) => ({
      cs,
      sim: runFoodInflationSimulation(cs.defaultParams),
    }));
  }, []);

  const handleSelectCase = (id: string) => {
    const next = FOOD_CASE_STUDIES.find((c) => c.id === id);
    if (!next) return;
    setSelectedCaseId(id);
    setParams({ ...next.defaultParams });
    setStatusNotice({
      text: `Studi kasus ${next.shortLabel} aktif (${next.categoryTag}).`,
      tone: "info",
    });
  };

  const handleApplyPreset = (presetId: string) => {
    const preset = FOOD_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setParams((prev) => ({ ...prev, ...preset.params }));
    setStatusNotice({
      text: `Prasetel "${preset.label}" diterapkan ke simulasi pangan.`,
      tone: "info",
    });
  };

  const handleReset = () => {
    setSelectedCaseId(FOOD_CASE_STUDIES[0].id);
    setParams({ ...DEFAULT_FOOD_PARAMS });
    setStatusNotice({
      text: "Parameter dikembalikan ke basis El Niño & Beras Indonesia.",
      tone: "info",
    });
  };

  const handleLoadCase = (cs: FoodCaseStudy) => {
    setSelectedCaseId(cs.id);
    setParams({ ...cs.defaultParams });
    setActiveTab("food");
    setStatusNotice({
      text: `Studi kasus ${cs.episode} dimuat ke Sandbox.`,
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
    const next = saveFoodScenario(trimmed, activeCase, params, result);
    setSavedScenarios(next);
    setScenarioName("");
    setStatusNotice({
      text: `Skenario "${trimmed}" tersimpan (${next.length}/6 slot terisi).`,
      tone: "info",
    });
  };

  const handleLoadScenario = (sc: SavedFoodScenario) => {
    setSelectedCaseId(sc.caseId);
    setParams({ ...sc.params });
    setActiveTab("food");
    setStatusNotice({
      text: `Skenario "${sc.name}" dimuat kembali ke Sandbox.`,
      tone: "info",
    });
  };

  // Tab 1 Chart A: 24-Month Price Corridor (HPP-HET) & CBP Buffer Stock
  const corridorChartOption = useMemo<echarts.EChartsCoreOption>(() => {
    const labels = result.timeline.map((d) => d.label);
    return {
      ...TERMINAL_CHART_BASE,
      legend: { top: 0, textStyle: { fontSize: 10, color: "#4A4640" } },
      grid: { top: 44, left: 48, right: 48, bottom: 28, containLabel: true },
      tooltip: {
        trigger: "axis",
        backgroundColor: "#FFFFFF",
        borderColor: "#121212",
        borderWidth: 1,
        textStyle: { color: "#121212", fontSize: 11 },
      },
      xAxis: {
        type: "category",
        data: labels,
        axisLabel: { fontSize: 10, color: "#59554E" },
      },
      yAxis: [
        {
          type: "value",
          name: "Indeks Harga (HPP=100)",
          min: 90,
          nameTextStyle: { fontSize: 10, color: "#59554E" },
          splitLine: { lineStyle: { color: "#EDE9E0" } },
          axisLabel: { fontSize: 10, color: "#59554E" },
        },
        {
          type: "value",
          name: "Stok CBP (Bulan)",
          min: 0,
          max: 5.5,
          nameTextStyle: { fontSize: 10, color: "#006BA2" },
          splitLine: { show: false },
          axisLabel: { fontSize: 10, color: "#59554E" },
        },
      ],
      series: [
        {
          name: "Cadangan Beras CBP (Bln)",
          type: "bar",
          yAxisIndex: 1,
          barMaxWidth: 14,
          data: result.timeline.map((d) => d.bufferStockMonths),
          itemStyle: { color: "rgba(0, 107, 162, 0.25)" },
        },
        {
          name: "Harga Pasar Beras",
          type: "line",
          yAxisIndex: 0,
          smooth: false,
          symbolSize: 5,
          data: result.timeline.map((d) => d.ricePriceIdx),
          lineStyle: { color: "#E3120B", width: 2.5 },
          itemStyle: { color: "#E3120B" },
        },
        {
          name: "Batas Atas HET",
          type: "line",
          yAxisIndex: 0,
          symbol: "none",
          data: result.timeline.map((d) => d.hetCeilingIdx),
          lineStyle: { color: "#B45309", width: 1.5, type: "dashed" },
        },
        {
          name: "Harga Dasar HPP",
          type: "line",
          yAxisIndex: 0,
          symbol: "none",
          data: result.timeline.map((d) => d.hppFloorIdx),
          lineStyle: { color: "#146C43", width: 1.5, type: "dotted" },
        },
      ],
    };
  }, [result]);

  // Tab 1 Chart B: Quintile Incidence (Price Squeeze vs Targeted Food Aid Net Welfare)
  const quintileChartOption = useMemo<echarts.EChartsCoreOption>(() => {
    const labels = result.quintiles.map((q) => q.quintile);
    return {
      ...TERMINAL_CHART_BASE,
      legend: { top: 0, textStyle: { fontSize: 10, color: "#4A4640" } },
      grid: { top: 44, left: 48, right: 24, bottom: 28, containLabel: true },
      tooltip: {
        trigger: "axis",
        backgroundColor: "#FFFFFF",
        borderColor: "#121212",
        borderWidth: 1,
        textStyle: { color: "#121212", fontSize: 11 },
      },
      xAxis: {
        type: "category",
        data: labels,
        axisLabel: { fontSize: 10, color: "#121212" },
      },
      yAxis: {
        type: "value",
        name: "Dampak (% Pendapatan RT)",
        nameTextStyle: { fontSize: 10, color: "#59554E" },
        splitLine: { lineStyle: { color: "#EDE9E0" } },
        axisLabel: { fontSize: 10, color: "#59554E" },
      },
      series: [
        {
          name: "Erosi Daya Beli Harga Pangan",
          type: "bar",
          barMaxWidth: 20,
          data: result.quintiles.map((q) => -q.priceLossPctIncome),
          itemStyle: { color: "#E3120B" },
        },
        {
          name: "Manfaat Bansos Pangan (+%)",
          type: "bar",
          barMaxWidth: 20,
          data: result.quintiles.map((q) => q.foodAidGainPctIncome),
          itemStyle: { color: "#006BA2" },
        },
        {
          name: "Kesejahteraan Bersih RT",
          type: "line",
          smooth: false,
          symbolSize: 8,
          data: result.quintiles.map((q) => q.netWelfarePctIncome),
          lineStyle: { color: "#146C43", width: 2.5 },
          itemStyle: { color: "#146C43" },
        },
      ],
    };
  }, [result]);

  // Tab 1 Chart C: SPHP Operations, Imports & Volatile Food CPI Contribution
  const interventionChartOption = useMemo<echarts.EChartsCoreOption>(() => {
    const labels = result.timeline.map((d) => d.label);
    return {
      ...TERMINAL_CHART_BASE,
      legend: { top: 0, textStyle: { fontSize: 10, color: "#4A4640" } },
      grid: { top: 44, left: 48, right: 48, bottom: 28, containLabel: true },
      tooltip: {
        trigger: "axis",
        backgroundColor: "#FFFFFF",
        borderColor: "#121212",
        borderWidth: 1,
        textStyle: { color: "#121212", fontSize: 11 },
      },
      xAxis: {
        type: "category",
        data: labels,
        axisLabel: { fontSize: 10, color: "#59554E" },
      },
      yAxis: [
        {
          type: "value",
          name: "Pasokan (% Kebutuhan Bln)",
          nameTextStyle: { fontSize: 10, color: "#59554E" },
          splitLine: { lineStyle: { color: "#EDE9E0" } },
          axisLabel: { fontSize: 10, color: "#59554E" },
        },
        {
          type: "value",
          name: "Andil Inflasi IHK (%)",
          nameTextStyle: { fontSize: 10, color: "#B45309" },
          splitLine: { show: false },
          axisLabel: { fontSize: 10, color: "#59554E" },
        },
      ],
      series: [
        {
          name: "Operasi Pasar SPHP",
          type: "bar",
          stack: "supply",
          barMaxWidth: 12,
          data: result.timeline.map((d) => d.sphpReleasePctDemand),
          itemStyle: { color: "#006BA2" },
        },
        {
          name: "Kedatangan Impor",
          type: "bar",
          stack: "supply",
          barMaxWidth: 12,
          data: result.timeline.map((d) => d.importArrivalPctDemand),
          itemStyle: { color: "#3EBCD2" },
        },
        {
          name: "Andil Inflasi Pangan ke IHK (%)",
          type: "line",
          yAxisIndex: 1,
          smooth: false,
          symbolSize: 5,
          data: result.timeline.map((d) => d.cpiContributionPct),
          lineStyle: { color: "#B45309", width: 2.2 },
          itemStyle: { color: "#B45309" },
        },
      ],
    };
  }, [result]);

  // Tab 2 Heatmap 1: El Nino Shock × Initial Buffer Stock
  const elNinoHeatmapOption = useMemo<echarts.EChartsCoreOption | null>(() => {
    if (elNinoSweep.length === 0) return null;
    const xCats = Array.from(
      new Set(elNinoSweep.map((c) => `${c.elNinoHarvestShockPct}%`))
    );
    const yCats = Array.from(
      new Set(elNinoSweep.map((c) => `${c.initialBufferStockMonths} bln`))
    );
    const shks = Array.from(
      new Set(elNinoSweep.map((c) => c.elNinoHarvestShockPct))
    );
    const stks = Array.from(
      new Set(elNinoSweep.map((c) => c.initialBufferStockMonths))
    );

    const data = elNinoSweep.map((c) => [
      shks.indexOf(c.elNinoHarvestShockPct),
      stks.indexOf(c.initialBufferStockMonths),
      elNinoMetric === "inflation"
        ? c.peakVolatileInflationPct
        : c.stockoutMonths,
    ]);

    return {
      ...TERMINAL_CHART_BASE,
      grid: { top: 20, left: 68, right: 20, bottom: 52, containLabel: true },
      tooltip: {
        trigger: "item",
        backgroundColor: "#FFFFFF",
        borderColor: "#121212",
        borderWidth: 1,
        textStyle: { color: "#121212", fontSize: 11 },
        formatter: (p: unknown) => {
          const item = p as { value: [number, number, number] };
          const [xi, yi, val] = item.value;
          const label =
            elNinoMetric === "inflation"
              ? `Inflasi Puncak: ${val.toFixed(1)}%`
              : `Bulan Defisit Stok: ${val} bln`;
          return `Kejutan Panen: ${xCats[xi]}<br/>Stok Awal CBP: ${yCats[yi]}<br/><b>${label}</b>`;
        },
      },
      xAxis: {
        type: "category",
        data: xCats,
        name: "Kejutan Panen El Niño",
        nameLocation: "middle",
        nameGap: 26,
        nameTextStyle: { fontSize: 10, color: "#59554E" },
        axisLabel: { fontSize: 10, color: "#121212" },
      },
      yAxis: {
        type: "category",
        data: yCats,
        name: "Stok Awal",
        nameTextStyle: { fontSize: 10, color: "#59554E" },
        axisLabel: { fontSize: 10, color: "#121212" },
      },
      visualMap: {
        min: 0,
        max: elNinoMetric === "inflation" ? 45 : 14,
        calculable: false,
        orient: "horizontal",
        left: "center",
        bottom: 2,
        itemHeight: 90,
        itemWidth: 10,
        textStyle: { fontSize: 10, color: "#59554E" },
        inRange: {
          color: ["#146C43", "#F3EFE7", "#E3120B"],
        },
      },
      series: [
        {
          type: "heatmap",
          data,
          label: {
            show: true,
            fontSize: 10,
            color: "#121212",
            formatter: (p: unknown) => {
              const item = p as { value: [number, number, number] };
              return elNinoMetric === "inflation"
                ? `${item.value[2].toFixed(1)}%`
                : `${item.value[2]}b`;
            },
          },
          itemStyle: { borderColor: "#FFFFFF", borderWidth: 1.5 },
        },
      ],
    };
  }, [elNinoSweep, elNinoMetric]);

  // Tab 2 Heatmap 2: Import Quota Agility × HPP-HET Corridor Width
  const importHeatmapOption = useMemo<echarts.EChartsCoreOption | null>(() => {
    if (importSweep.length === 0) return null;
    const xCats = Array.from(
      new Set(importSweep.map((c) => `${c.importQuotaCapacityPct}%`))
    );
    const yCats = Array.from(
      new Set(importSweep.map((c) => `+${c.priceCorridorWidthPct}%`))
    );
    const imps = Array.from(
      new Set(importSweep.map((c) => c.importQuotaCapacityPct))
    );
    const cors = Array.from(
      new Set(importSweep.map((c) => c.priceCorridorWidthPct))
    );

    const data = importSweep.map((c) => [
      imps.indexOf(c.importQuotaCapacityPct),
      cors.indexOf(c.priceCorridorWidthPct),
      importMetric === "inflation"
        ? c.peakVolatileInflationPct
        : c.fiscalCostPctApbn,
    ]);

    return {
      ...TERMINAL_CHART_BASE,
      grid: { top: 20, left: 68, right: 20, bottom: 52, containLabel: true },
      tooltip: {
        trigger: "item",
        backgroundColor: "#FFFFFF",
        borderColor: "#121212",
        borderWidth: 1,
        textStyle: { color: "#121212", fontSize: 11 },
        formatter: (p: unknown) => {
          const item = p as { value: [number, number, number] };
          const [xi, yi, val] = item.value;
          const label =
            importMetric === "inflation"
              ? `Inflasi Puncak: ${val.toFixed(1)}%`
              : `Biaya Anggaran: ${val.toFixed(2)}% APBN`;
          return `Kecepatan Impor: ${xCats[xi]}<br/>Lebar Koridor HET: ${yCats[yi]}<br/><b>${label}</b>`;
        },
      },
      xAxis: {
        type: "category",
        data: xCats,
        name: "Kecepatan Kuota Impor",
        nameLocation: "middle",
        nameGap: 26,
        nameTextStyle: { fontSize: 10, color: "#59554E" },
        axisLabel: { fontSize: 10, color: "#121212" },
      },
      yAxis: {
        type: "category",
        data: yCats,
        name: "Koridor HET",
        nameTextStyle: { fontSize: 10, color: "#59554E" },
        axisLabel: { fontSize: 10, color: "#121212" },
      },
      visualMap: {
        min: importMetric === "inflation" ? 4 : 0.4,
        max: importMetric === "inflation" ? 40 : 2.5,
        calculable: false,
        orient: "horizontal",
        left: "center",
        bottom: 2,
        itemHeight: 90,
        itemWidth: 10,
        textStyle: { fontSize: 10, color: "#59554E" },
        inRange:
          importMetric === "inflation"
            ? { color: ["#146C43", "#F3EFE7", "#E3120B"] }
            : { color: ["#006BA2", "#F3EFE7", "#B45309"] },
      },
      series: [
        {
          type: "heatmap",
          data,
          label: {
            show: true,
            fontSize: 10,
            color: "#121212",
            formatter: (p: unknown) => {
              const item = p as { value: [number, number, number] };
              return importMetric === "inflation"
                ? `${item.value[2].toFixed(1)}%`
                : `${item.value[2].toFixed(2)}`;
            },
          },
          itemStyle: { borderColor: "#FFFFFF", borderWidth: 1.5 },
        },
      ],
    };
  }, [importSweep, importMetric]);

  // Tab 2 Curve 3: Buffer Stock Efficiency & Fiscal Trade-Off
  const bufferTradeoffOption = useMemo<echarts.EChartsCoreOption | null>(() => {
    if (bufferSweep.length === 0) return null;
    return {
      ...TERMINAL_CHART_BASE,
      legend: { top: 0, textStyle: { fontSize: 10, color: "#4A4640" } },
      grid: { top: 40, left: 48, right: 48, bottom: 28, containLabel: true },
      tooltip: {
        trigger: "axis",
        backgroundColor: "#FFFFFF",
        borderColor: "#121212",
        borderWidth: 1,
        textStyle: { color: "#121212", fontSize: 11 },
      },
      xAxis: {
        type: "category",
        data: bufferSweep.map((p) => `${p.initialBufferStockMonths} bln`),
        axisLabel: { fontSize: 10, color: "#121212" },
      },
      yAxis: [
        {
          type: "value",
          name: "Inflasi Puncak & APBN (%)",
          nameTextStyle: { fontSize: 10, color: "#59554E" },
          splitLine: { lineStyle: { color: "#EDE9E0" } },
          axisLabel: { fontSize: 10, color: "#59554E" },
        },
        {
          type: "value",
          name: "Skor Stabilitas (0-100)",
          min: 0,
          max: 100,
          nameTextStyle: { fontSize: 10, color: "#146C43" },
          splitLine: { show: false },
          axisLabel: { fontSize: 10, color: "#59554E" },
        },
      ],
      series: [
        {
          name: "Inflasi Pangan Puncak (%)",
          type: "line",
          yAxisIndex: 0,
          symbolSize: 7,
          data: bufferSweep.map((p) => p.peakVolatileInflationPct),
          lineStyle: { color: "#E3120B", width: 2.3 },
          itemStyle: { color: "#E3120B" },
        },
        {
          name: "Biaya Fiskal (% APBN)",
          type: "line",
          yAxisIndex: 0,
          symbolSize: 6,
          data: bufferSweep.map((p) => p.fiscalCostPctApbn),
          lineStyle: { color: "#B45309", width: 2, type: "dashed" },
          itemStyle: { color: "#B45309" },
        },
        {
          name: "Skor Stabilitas Ketahanan",
          type: "bar",
          yAxisIndex: 1,
          barMaxWidth: 18,
          data: bufferSweep.map((p) => p.stabilityScore),
          itemStyle: { color: "rgba(20, 108, 67, 0.25)" },
        },
      ],
    };
  }, [bufferSweep]);

  // Tab 3 Chart: Cross-Country Case Comparison
  const globalComparisonOption = useMemo<echarts.EChartsCoreOption>(() => {
    const labels = globalBenchmarks.map((b) => b.cs.shortLabel);
    if (globalMode === "inflation_fiscal") {
      return {
        ...TERMINAL_CHART_BASE,
        legend: { top: 0, textStyle: { fontSize: 10, color: "#4A4640" } },
        grid: { top: 44, left: 48, right: 48, bottom: 32, containLabel: true },
        tooltip: {
          trigger: "axis",
          backgroundColor: "#FFFFFF",
          borderColor: "#121212",
          borderWidth: 1,
          textStyle: { color: "#121212", fontSize: 11 },
        },
        xAxis: {
          type: "category",
          data: labels,
          axisLabel: { fontSize: 10, color: "#121212", interval: 0 },
        },
        yAxis: [
          {
            type: "value",
            name: "Inflasi Puncak (%)",
            nameTextStyle: { fontSize: 10, color: "#E3120B" },
            splitLine: { lineStyle: { color: "#EDE9E0" } },
            axisLabel: { fontSize: 10, color: "#59554E" },
          },
          {
            type: "value",
            name: "Biaya (% APBN)",
            nameTextStyle: { fontSize: 10, color: "#006BA2" },
            splitLine: { show: false },
            axisLabel: { fontSize: 10, color: "#59554E" },
          },
        ],
        series: [
          {
            name: "Inflasi Pangan Puncak (%)",
            type: "bar",
            yAxisIndex: 0,
            barMaxWidth: 20,
            data: globalBenchmarks.map((b) => b.sim.peakVolatileInflationPct),
            itemStyle: { color: "#E3120B" },
          },
          {
            name: "Biaya Fiskal Ketahanan (% APBN)",
            type: "bar",
            yAxisIndex: 1,
            barMaxWidth: 20,
            data: globalBenchmarks.map((b) => b.sim.fiscalCostPctApbn),
            itemStyle: { color: "#006BA2" },
          },
        ],
      };
    }

    return {
      ...TERMINAL_CHART_BASE,
      legend: { top: 0, textStyle: { fontSize: 10, color: "#4A4640" } },
      grid: { top: 44, left: 48, right: 48, bottom: 32, containLabel: true },
      tooltip: {
        trigger: "axis",
        backgroundColor: "#FFFFFF",
        borderColor: "#121212",
        borderWidth: 1,
        textStyle: { color: "#121212", fontSize: 11 },
      },
      xAxis: {
        type: "category",
        data: labels,
        axisLabel: { fontSize: 10, color: "#121212", interval: 0 },
      },
      yAxis: [
        {
          type: "value",
          name: "Stok Minimum (Bln)",
          nameTextStyle: { fontSize: 10, color: "#146C43" },
          splitLine: { lineStyle: { color: "#EDE9E0" } },
          axisLabel: { fontSize: 10, color: "#59554E" },
        },
        {
          type: "value",
          name: "Kesejahteraan Q40 (%)",
          nameTextStyle: { fontSize: 10, color: "#B45309" },
          splitLine: { show: false },
          axisLabel: { fontSize: 10, color: "#59554E" },
        },
      ],
      series: [
        {
          name: "Cadangan Stok Terendah (Bln)",
          type: "bar",
          yAxisIndex: 0,
          barMaxWidth: 20,
          data: globalBenchmarks.map((b) => b.sim.minBufferStockMonths),
          itemStyle: { color: "#146C43" },
        },
        {
          name: "Kesejahteraan Bersih Q1–Q2 (%)",
          type: "line",
          yAxisIndex: 1,
          symbolSize: 8,
          data: globalBenchmarks.map((b) => b.sim.bottom40NetWelfarePct),
          lineStyle: { color: "#B45309", width: 2.3 },
          itemStyle: { color: "#B45309" },
        },
      ],
    };
  }, [globalBenchmarks, globalMode]);

  return (
    <section
      id="food-inflation-simulator"
      className="rounded-md border border-[#D6D1C7] bg-[#FAF8F5] p-5 space-y-5"
    >
      {/* Header Row */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E6E2DA] pb-4">
        <div className="max-w-3xl space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium text-[#59554E]">
            <span>Makro &amp; Kebijakan</span>
            <span aria-hidden="true">·</span>
            <span>Model Stok Penyangga Williams–Wright &amp; Koridor HPP–HET</span>
            <span aria-hidden="true">·</span>
            <span
              className="font-semibold"
              style={{ color: statusColor(result.securityStatus) }}
            >
              {result.securityStatus}
            </span>
          </div>
          <h2 className="font-serif text-xl font-bold text-[#121212]">
            Simulator Ketahanan Pangan, Stabilisasi Stok &amp; Inflasi Bergejolak
          </h2>
          <p className="text-xs leading-relaxed text-[#59554E]">
            Uji bagaimana kejutan panen El Niño, cadangan beras Bulog (CBP),
            operasi pasar SPHP, kecepatan kuota impor, dan bansos pangan
            mengendalikan inflasi bergejolak IHK serta daya beli 40% rumah tangga
            terbawah selama 24 bulan.
          </p>
        </div>

        <button
          type="button"
          onClick={handleReset}
          className="inline-flex min-h-[36px] items-center gap-1.5 whitespace-nowrap rounded border border-[#D6D1C7] bg-white px-3 py-1.5 text-xs font-medium text-[#121212] transition-colors hover:border-[#E3120B] hover:text-[#E3120B]"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          Reset Basis RI
        </button>
      </div>

      {/* Top 4 KPI Strip */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          title="Inflasi Bergejolak Puncak"
          value={`+${result.peakVolatileInflationPct.toFixed(1)}%`}
          deltaText={`Andil IHK: +${result.peakCpiContributionPct.toFixed(2)}%`}
          deltaTone={
            result.peakVolatileInflationPct <= 10
              ? "positive"
              : result.peakVolatileInflationPct >= 18
              ? "negative"
              : "neutral"
          }
          meta={[
            `Indeks puncak: ${result.peakRicePriceIdx.toFixed(1)}`,
            `Rata-rata 24 bln: +${result.avgVolatileInflationPct.toFixed(1)}%`,
          ]}
        />
        <KpiCard
          title="Cadangan Stok & Koridor HET"
          value={`${result.minBufferStockMonths.toFixed(2)} bln min`}
          deltaText={
            result.stockoutMonths > 0
              ? `Defisit kritis ${result.stockoutMonths} bln`
              : "Stok aman tanpa kekosongan"
          }
          deltaTone={result.stockoutMonths === 0 ? "positive" : "negative"}
          meta={[
            `Akhir B24: ${result.endingBufferStockMonths.toFixed(2)} bln`,
            `Lampaui HET: ${result.monthsAboveHet} bln`,
          ]}
        />
        <KpiCard
          title="Kesejahteraan 40% Terbawah"
          value={`${result.bottom40NetWelfarePct >= 0 ? "+" : ""}${result.bottom40NetWelfarePct.toFixed(2)}%`}
          deltaText={`Skor Stabilitas: ${result.stabilityScore.toFixed(1)}/100`}
          deltaTone={
            result.bottom40NetWelfarePct >= -0.3 ? "positive" : "negative"
          }
          meta={[
            `Bansos Q1–Q2: ${params.targetedFoodAidPct}%`,
            `Porsi pangan Q1: ${result.quintiles[0].foodSharePct}%`,
          ]}
        />
        <KpiCard
          title="Biaya Fiskal Ketahanan"
          value={`${result.fiscalCostPctApbn.toFixed(2)}% APBN`}
          deltaText={result.securityStatus}
          deltaTone={statusTone(result.securityStatus)}
          meta={[
            `El Niño: -${params.elNinoHarvestShockPct}% panen`,
            `Harga dunia: ${params.globalRicePriceShockPct >= 0 ? "+" : ""}${params.globalRicePriceShockPct}%`,
          ]}
        />
      </div>

      {/* Inline Status Notice */}
      {statusNotice && (
        <div
          role="status"
          className={`flex items-center justify-between gap-2 rounded border px-3 py-2 text-xs ${
            statusNotice.tone === "warn"
              ? "border-[#B45309]/40 bg-[#FFFBEB] text-[#92400E]"
              : "border-[#006BA2]/30 bg-white text-[#121212]"
          }`}
        >
          <span>{statusNotice.text}</span>
          <button
            type="button"
            onClick={() => setStatusNotice(null)}
            className="text-[11px] font-medium text-[#59554E] hover:text-[#121212]"
          >
            Tutup
          </button>
        </div>
      )}

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left Control Deck */}
        <aside className="space-y-4 rounded border border-[#D6D1C7] bg-white p-4 lg:col-span-4">
          {/* Case Study Selector */}
          <div className="space-y-1.5">
            <label
              htmlFor="food-case-select"
              className="flex items-center gap-1.5 text-xs font-semibold text-[#121212]"
            >
              <Globe className="h-3.5 w-3.5 text-[#006BA2]" aria-hidden="true" />
              Skenario Empiris (RI &amp; Global)
            </label>
            <select
              id="food-case-select"
              value={selectedCaseId}
              onChange={(e) => handleSelectCase(e.target.value)}
              className="w-full rounded border border-[#D6D1C7] bg-[#FAF8F5] px-2.5 py-2 text-xs font-medium text-[#121212] focus:border-[#006BA2] focus:outline-none"
            >
              {FOOD_CASE_STUDIES.map((cs) => (
                <option key={cs.id} value={cs.id}>
                  {cs.episode} ({cs.periodLabel})
                </option>
              ))}
            </select>
            <p className="text-[11px] leading-relaxed text-[#59554E]">
              {activeCase.subtitleId}
            </p>
          </div>

          {/* 4 Quick Presets */}
          <div className="space-y-1.5 border-t border-[#EDE9E0] pt-3">
            <span className="text-[11px] font-semibold text-[#3F3D39]">
              Prasetel Cepat Kebijakan
            </span>
            <div className="grid grid-cols-2 gap-1.5">
              {FOOD_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleApplyPreset(preset.id)}
                  title={preset.description}
                  className="rounded border border-[#D6D1C7] bg-[#FAF8F5] px-2 py-1.5 text-left text-[11px] font-medium text-[#121212] transition-colors hover:border-[#006BA2] hover:bg-white"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          {/* 10 Parameter Sliders */}
          <div className="space-y-3 border-t border-[#EDE9E0] pt-3">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#121212]">
              <Sliders className="h-3.5 w-3.5 text-[#E3120B]" aria-hidden="true" />
              Parameter Pasar &amp; Stok (10 Kendali)
            </div>

            <SliderControl
              id="food-elnino"
              label="Kejutan Panen El Niño"
              valueDisplay={`-${params.elNinoHarvestShockPct}%`}
              value={params.elNinoHarvestShockPct}
              min={0}
              max={35}
              step={1}
              onChange={(v) =>
                setParams((p) => ({ ...p, elNinoHarvestShockPct: v }))
              }
            />
            <SliderControl
              id="food-stock"
              label="Cadangan Stok Awal (CBP)"
              valueDisplay={`${params.initialBufferStockMonths.toFixed(1)} bln`}
              value={params.initialBufferStockMonths}
              min={0.2}
              max={4.5}
              step={0.1}
              onChange={(v) =>
                setParams((p) => ({ ...p, initialBufferStockMonths: v }))
              }
            />
            <SliderControl
              id="food-sphp"
              label="Ambang Pemicu SPHP (+HPP)"
              valueDisplay={`+${params.sphpTriggerThresholdPct}%`}
              value={params.sphpTriggerThresholdPct}
              min={2}
              max={25}
              step={1}
              onChange={(v) =>
                setParams((p) => ({ ...p, sphpTriggerThresholdPct: v }))
              }
            />
            <SliderControl
              id="food-corridor"
              label="Lebar Koridor Harga HPP–HET"
              valueDisplay={`+${params.priceCorridorWidthPct}%`}
              value={params.priceCorridorWidthPct}
              min={6}
              max={32}
              step={1}
              onChange={(v) =>
                setParams((p) => ({ ...p, priceCorridorWidthPct: v }))
              }
            />
            <SliderControl
              id="food-import"
              label="Kapasitas & Kelincahan Impor"
              valueDisplay={`${params.importQuotaCapacityPct}%`}
              value={params.importQuotaCapacityPct}
              min={0}
              max={100}
              step={5}
              onChange={(v) =>
                setParams((p) => ({ ...p, importQuotaCapacityPct: v }))
              }
            />
            <SliderControl
              id="food-aid"
              label="Bansos Pangan Terarah (Q1–Q2)"
              valueDisplay={`${params.targetedFoodAidPct}%`}
              value={params.targetedFoodAidPct}
              min={0}
              max={60}
              step={2}
              onChange={(v) =>
                setParams((p) => ({ ...p, targetedFoodAidPct: v }))
              }
            />
            <SliderControl
              id="food-friction"
              label="Friksi Logistik & Penimbunan"
              valueDisplay={`${params.logisticsFrictionPct}%`}
              value={params.logisticsFrictionPct}
              min={2}
              max={28}
              step={1}
              onChange={(v) =>
                setParams((p) => ({ ...p, logisticsFrictionPct: v }))
              }
            />
            <SliderControl
              id="food-global"
              label="Kejutan Harga Beras Global & Kurs"
              valueDisplay={`${params.globalRicePriceShockPct >= 0 ? "+" : ""}${params.globalRicePriceShockPct}%`}
              value={params.globalRicePriceShockPct}
              min={-5}
              max={65}
              step={1}
              onChange={(v) =>
                setParams((p) => ({ ...p, globalRicePriceShockPct: v }))
              }
            />
            <SliderControl
              id="food-elast"
              label="Elastisitas Permintaan Pangan"
              valueDisplay={params.foodDemandElasticity.toFixed(2)}
              value={params.foodDemandElasticity}
              min={0.08}
              max={0.45}
              step={0.01}
              onChange={(v) =>
                setParams((p) => ({ ...p, foodDemandElasticity: v }))
              }
            />
            <SliderControl
              id="food-irr"
              label="Efisiensi Irigasi & Pascapanen"
              valueDisplay={`+${params.irrigationEfficiencyPctYr.toFixed(1)}%/thn`}
              value={params.irrigationEfficiencyPctYr}
              min={0}
              max={6}
              step={0.2}
              onChange={(v) =>
                setParams((p) => ({ ...p, irrigationEfficiencyPctYr: v }))
              }
            />
          </div>

          {/* Save Scenario Input */}
          <div className="space-y-2 border-t border-[#EDE9E0] pt-3">
            <label
              htmlFor="food-save-name"
              className="flex items-center gap-1.5 text-xs font-semibold text-[#121212]"
            >
              <Bookmark className="h-3.5 w-3.5 text-[#006BA2]" aria-hidden="true" />
              Simpan Skenario (Maks 6)
            </label>
            <div className="flex gap-2">
              <input
                id="food-save-name"
                type="text"
                value={scenarioName}
                onChange={(e) => setScenarioName(e.target.value)}
                placeholder="Mis. CBP 2.5 bln + SPHP cepat"
                className="min-w-0 flex-1 rounded border border-[#D6D1C7] bg-[#FAF8F5] px-2.5 py-1.5 text-xs text-[#121212] placeholder:text-[#787268] focus:border-[#006BA2] focus:outline-none"
              />
              <button
                type="button"
                onClick={handleSaveScenario}
                className="inline-flex shrink-0 items-center gap-1 rounded bg-[#121212] px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#006BA2]"
              >
                <Save className="h-3.5 w-3.5" aria-hidden="true" />
                Simpan
              </button>
            </div>
          </div>
        </aside>

        {/* Right Analysis Stage */}
        <div className="space-y-4 lg:col-span-8">
          {/* Sub-Tab Selector */}
          <div
            role="tablist"
            aria-label="Tab analisis simulator ketahanan pangan"
            className="flex flex-wrap items-center gap-1.5 rounded border border-[#D6D1C7] bg-white p-1.5"
          >
            {(
              [
                { id: "food", label: "Stok & Inflasi 24 Bln", icon: Activity },
                { id: "sensitivity", label: "Sensitivitas", icon: TrendingUp },
                { id: "cases", label: "Kasus RI & Global", icon: Globe },
                {
                  id: "scenarios",
                  label: `Tersimpan (${savedScenarios.length})`,
                  icon: Bookmark,
                },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex min-h-[34px] items-center gap-1.5 whitespace-nowrap rounded px-3 py-1.5 text-xs font-medium transition-colors ${
                    active
                      ? "bg-[#121212] text-white"
                      : "text-[#3F3D39] hover:bg-[#F4F1EA] hover:text-[#121212]"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* TAB 1: 24-Month Dynamics & Quintile Incidence */}
          {activeTab === "food" && (
            <div className="space-y-4">
              <div className="rounded border border-[#D6D1C7] bg-white">
                <ChartContainer
                  title="Koridor Harga Beras (HPP–HET) & Cadangan CBP 24 Bulan"
                  subtitle="Indeks harga pasar domestik terhadap batas lantai HPP (100) dan atap HET, serta kedalaman stok penyangga Bulog."
                  option={corridorChartOption}
                  height={285}
                  embedded
                  enableZoom
                />
              </div>

              <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
                <div className="rounded border border-[#D6D1C7] bg-white">
                  <ChartContainer
                    title="Operasi SPHP, Impor & Andil Inflasi IHK"
                    subtitle="Pelepasan stok SPHP dan kedatangan impor meredam kontribusi komponen bergejolak terhadap IHK."
                    option={interventionChartOption}
                    height={250}
                    embedded
                  />
                </div>
                <div className="rounded border border-[#D6D1C7] bg-white">
                  <ChartContainer
                    title="Insiden Harga & Bansos per Kuintil (Q1–Q5)"
                    subtitle="Kelompok Q1–Q2 menanggung porsi belanja pangan tertinggi namun paling terlindungi oleh bansos terarah."
                    option={quintileChartOption}
                    height={250}
                    embedded
                  />
                </div>
              </div>

              {/* Diagnostic Narrative Strip */}
              <div className="rounded border border-[#D6D1C7] bg-white p-4 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-[#121212]">
                    Diagnosis Stabilisasi &amp; Ketahanan Pangan
                  </span>
                  <span
                    className="font-mono-tabular font-semibold"
                    style={{ color: statusColor(result.securityStatus) }}
                  >
                    {result.securityStatus}
                  </span>
                </div>
                <p className="text-xs leading-relaxed text-[#3F3D39]">
                  {result.narrativeId}
                </p>
              </div>
            </div>
          )}

          {/* TAB 2: Sensitivity 2D Heatmaps & Buffer Stock Curve */}
          {activeTab === "sensitivity" && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
                <div className="rounded border border-[#D6D1C7] bg-white">
                  <ChartContainer
                    title="Peta Sensitivitas: El Niño × Stok Awal CBP"
                    subtitle="Menunjukkan batas aman cadangan awal menghadapi keparahan kejutan panen."
                    option={elNinoHeatmapOption}
                    height={290}
                    embedded
                    rightSlot={
                      <div className="flex rounded border border-[#D6D1C7] bg-[#FAF8F5] p-0.5 text-[10px]">
                        <button
                          type="button"
                          onClick={() => setElNinoMetric("inflation")}
                          className={`rounded px-2 py-0.5 font-medium ${
                            elNinoMetric === "inflation"
                              ? "bg-[#121212] text-white"
                              : "text-[#59554E]"
                          }`}
                        >
                          Inflasi Puncak
                        </button>
                        <button
                          type="button"
                          onClick={() => setElNinoMetric("stockout")}
                          className={`rounded px-2 py-0.5 font-medium ${
                            elNinoMetric === "stockout"
                              ? "bg-[#121212] text-white"
                              : "text-[#59554E]"
                          }`}
                        >
                          Defisit Stok
                        </button>
                      </div>
                    }
                  />
                </div>

                <div className="rounded border border-[#D6D1C7] bg-white">
                  <ChartContainer
                    title="Peta Sensitivitas: Impor × Koridor HET"
                    subtitle="Kombinasi kelincahan impor dan lebar koridor harga dalam menekan gejolak vs biaya anggaran."
                    option={importHeatmapOption}
                    height={290}
                    embedded
                    rightSlot={
                      <div className="flex rounded border border-[#D6D1C7] bg-[#FAF8F5] p-0.5 text-[10px]">
                        <button
                          type="button"
                          onClick={() => setImportMetric("inflation")}
                          className={`rounded px-2 py-0.5 font-medium ${
                            importMetric === "inflation"
                              ? "bg-[#121212] text-white"
                              : "text-[#59554E]"
                          }`}
                        >
                          Inflasi Puncak
                        </button>
                        <button
                          type="button"
                          onClick={() => setImportMetric("fiscal")}
                          className={`rounded px-2 py-0.5 font-medium ${
                            importMetric === "fiscal"
                              ? "bg-[#121212] text-white"
                              : "text-[#59554E]"
                          }`}
                        >
                          Biaya APBN
                        </button>
                      </div>
                    }
                  />
                </div>
              </div>

              <div className="rounded border border-[#D6D1C7] bg-white">
                <ChartContainer
                  title="Kurva Trade-Off Target Cadangan Stok Penyangga (0,25–4,0 Bulan)"
                  subtitle="Mempertebal stok memangkas lonjakan inflasi bergejolak secara tajam hingga titik jenuh, lalu menaikkan biaya penyimpanan gudang."
                  option={bufferTradeoffOption}
                  height={265}
                  embedded
                />
              </div>
            </div>
          )}

          {/* TAB 3: Indonesia & Global Case Studies */}
          {activeTab === "cases" && (
            <div className="space-y-4">
              <div className="rounded border border-[#D6D1C7] bg-white">
                <ChartContainer
                  title="Perbandingan Kinerja Stabilisasi Pangan: Indonesia &amp; Global"
                  subtitle="Evaluasi lintas rezim berdasarkan puncak inflasi pangan bergejolak, biaya APBN, stok terendah, dan daya beli Q1–Q2."
                  option={globalComparisonOption}
                  height={270}
                  embedded
                  rightSlot={
                    <div className="flex rounded border border-[#D6D1C7] bg-[#FAF8F5] p-0.5 text-[10px]">
                      <button
                        type="button"
                        onClick={() => setGlobalMode("inflation_fiscal")}
                        className={`rounded px-2 py-0.5 font-medium ${
                          globalMode === "inflation_fiscal"
                            ? "bg-[#121212] text-white"
                            : "text-[#59554E]"
                        }`}
                      >
                        Inflasi vs APBN
                      </button>
                      <button
                        type="button"
                        onClick={() => setGlobalMode("stock_q40")}
                        className={`rounded px-2 py-0.5 font-medium ${
                          globalMode === "stock_q40"
                            ? "bg-[#121212] text-white"
                            : "text-[#59554E]"
                        }`}
                      >
                        Stok vs Q1–Q2
                      </button>
                    </div>
                  }
                />
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {globalBenchmarks.map(({ cs, sim }) => {
                  const isActive = cs.id === selectedCaseId;
                  return (
                    <div
                      key={cs.id}
                      className={`flex flex-col justify-between rounded border bg-white p-4 space-y-3 ${
                        isActive
                          ? "border-[#006BA2]"
                          : "border-[#D6D1C7]"
                      }`}
                    >
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#59554E]">
                          <span>{cs.categoryTag}</span>
                          <span aria-hidden="true">·</span>
                          <span>{cs.periodLabel}</span>
                        </div>
                        <h4 className="font-serif text-sm font-bold text-[#121212]">
                          {cs.episode}
                        </h4>
                        <p className="text-[11px] leading-relaxed text-[#3F3D39]">
                          {cs.noteId}
                        </p>
                        <p className="text-[11px] font-medium text-[#006BA2]">
                          Pelajaran: {cs.keyLessonId}
                        </p>
                      </div>

                      <div className="space-y-2 border-t border-[#EDE9E0] pt-2.5">
                        <div className="grid grid-cols-3 gap-2 text-[11px] font-mono-tabular">
                          <div>
                            <div className="text-[10px] text-[#787268]">
                              Inflasi Puncak
                            </div>
                            <div className="font-semibold text-[#E3120B]">
                              +{sim.peakVolatileInflationPct.toFixed(1)}%
                            </div>
                          </div>
                          <div>
                            <div className="text-[10px] text-[#787268]">
                              Stok Min
                            </div>
                            <div className="font-semibold text-[#121212]">
                              {sim.minBufferStockMonths.toFixed(2)} bln
                            </div>
                          </div>
                          <div>
                            <div className="text-[10px] text-[#787268]">
                              Biaya APBN
                            </div>
                            <div className="font-semibold text-[#006BA2]">
                              {sim.fiscalCostPctApbn.toFixed(2)}%
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleLoadCase(cs)}
                          className="w-full rounded border border-[#D6D1C7] bg-[#FAF8F5] px-3 py-1.5 text-xs font-medium text-[#121212] transition-colors hover:border-[#006BA2] hover:bg-white hover:text-[#006BA2]"
                        >
                          Muat ke Sandbox
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 4: Saved Scenarios (Max 6) */}
          {activeTab === "scenarios" && (
            <div className="rounded border border-[#D6D1C7] bg-white p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EDE9E0] pb-2.5">
                <div>
                  <h3 className="font-serif text-sm font-bold text-[#121212]">
                    Perbandingan Skenario Ketahanan Pangan Tersimpan
                  </h3>
                  <p className="text-[11px] text-[#59554E]">
                    Tersimpan lokal di peramban (maksimal 6 skenario terbaru).
                  </p>
                </div>
                {savedScenarios.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setSavedScenarios(clearFoodScenarios());
                      setStatusNotice({
                        text: "Seluruh skenario tersimpan dibersihkan.",
                        tone: "info",
                      });
                    }}
                    className="inline-flex items-center gap-1 rounded border border-[#D6D1C7] px-2.5 py-1 text-[11px] font-medium text-[#B91C1C] hover:border-[#B91C1C]"
                  >
                    <Trash2 className="h-3 w-3" aria-hidden="true" />
                    Bersihkan Semua
                  </button>
                )}
              </div>

              {savedScenarios.length === 0 ? (
                <div className="rounded border border-dashed border-[#D6D1C7] bg-[#FAF8F5] p-6 text-center text-xs text-[#59554E]">
                  Belum ada skenario tersimpan. Atur parameter di panel kiri lalu
                  masukkan nama dan klik Simpan.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#E6E2DA] text-[11px] text-[#59554E]">
                        <th className="py-2 pr-3">Skenario</th>
                        <th className="py-2 pr-3">Basis Kasus</th>
                        <th className="py-2 pr-3">Inflasi Puncak</th>
                        <th className="py-2 pr-3">Defisit Stok</th>
                        <th className="py-2 pr-3">Q1–Q2 Bersih</th>
                        <th className="py-2 pr-3">Biaya APBN</th>
                        <th className="py-2 pr-3">Status</th>
                        <th className="py-2 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EDE9E0] font-mono-tabular">
                      {savedScenarios.map((sc) => (
                        <tr key={sc.id} className="hover:bg-[#FAF8F5]">
                          <td className="py-2 pr-3 font-sans font-medium text-[#121212]">
                            {sc.name}
                            <div className="text-[10px] font-normal text-[#787268]">
                              {sc.createdAt}
                            </div>
                          </td>
                          <td className="py-2 pr-3 font-sans text-[#59554E]">
                            {sc.episodeLabel}
                          </td>
                          <td className="py-2 pr-3 font-semibold text-[#E3120B]">
                            +{sc.peakVolatileInflationPct.toFixed(1)}%
                          </td>
                          <td className="py-2 pr-3 text-[#121212]">
                            {sc.stockoutMonths} bln
                          </td>
                          <td className="py-2 pr-3 text-[#121212]">
                            {sc.bottom40NetWelfarePct >= 0 ? "+" : ""}
                            {sc.bottom40NetWelfarePct.toFixed(2)}%
                          </td>
                          <td className="py-2 pr-3 text-[#006BA2]">
                            {sc.fiscalCostPctApbn.toFixed(2)}%
                          </td>
                          <td
                            className="py-2 pr-3 font-sans text-[11px] font-semibold"
                            style={{ color: statusColor(sc.securityStatus) }}
                          >
                            {sc.securityStatus}
                          </td>
                          <td className="py-2 text-right font-sans">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleLoadScenario(sc)}
                                className="rounded border border-[#D6D1C7] px-2 py-0.5 text-[11px] font-medium text-[#006BA2] hover:border-[#006BA2]"
                              >
                                Muat
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setSavedScenarios(deleteFoodScenario(sc.id))
                                }
                                aria-label={`Hapus skenario ${sc.name}`}
                                className="rounded border border-[#D6D1C7] p-1 text-[#59554E] hover:border-[#B91C1C] hover:text-[#B91C1C]"
                              >
                                <Trash2 className="h-3 w-3" aria-hidden="true" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

interface SliderControlProps {
  id: string;
  label: string;
  valueDisplay: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
}

function SliderControl({
  id,
  label,
  valueDisplay,
  value,
  min,
  max,
  step,
  onChange,
}: SliderControlProps) {
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-2 text-[11px]">
        <label htmlFor={id} className="font-medium text-[#3F3D39]">
          {label}
        </label>
        <span className="font-mono-tabular font-semibold text-[#121212]">
          {valueDisplay}
        </span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-1.5 w-full cursor-pointer accent-[#E3120B]"
      />
    </div>
  );
}
