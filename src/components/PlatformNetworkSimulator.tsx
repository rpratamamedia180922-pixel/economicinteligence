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
  DEFAULT_PLATFORM_PARAMS,
  PLATFORM_CASE_STUDIES,
  PLATFORM_PRESETS,
  PlatformCaseStudy,
  PlatformEconomyParams,
  PlatformMarketStructure,
  SavedPlatformScenario,
  buildInteroperabilitySweep,
  buildNetworkMultiHomingSweep,
  buildTakeRateSwitchingSweep,
  clearPlatformScenarios,
  deletePlatformScenario,
  loadSavedPlatformScenarios,
  runPlatformNetworkSimulation,
  savePlatformScenario,
} from "../engines/platformNetworkEngine";

type PlatformTab = "network" | "sensitivity" | "cases" | "scenarios";
type TippingMetric = "share" | "hhi";
type ExtractionMetric = "profit" | "welfare";
type GlobalMetricMode = "share_hhi" | "takerate_surplus";

function structureColor(structure: PlatformMarketStructure): string {
  if (structure === "Kompetitif") return "#146C43";
  if (structure === "Oligopoli") return "#006BA2";
  if (structure === "Tipping") return "#B45309";
  return "#E3120B";
}

function structureTone(
  structure: PlatformMarketStructure
): "positive" | "negative" | "neutral" {
  if (structure === "Kompetitif") return "positive";
  if (structure === "Monopoli Digital") return "negative";
  return "neutral";
}

export function PlatformNetworkSimulator() {
  const [activeTab, setActiveTab] = useState<PlatformTab>("network");
  const [selectedCaseId, setSelectedCaseId] = useState<string>(
    PLATFORM_CASE_STUDIES[0].id
  );
  const [params, setParams] = useState<PlatformEconomyParams>({
    ...DEFAULT_PLATFORM_PARAMS,
  });
  const [tippingMetric, setTippingMetric] = useState<TippingMetric>("share");
  const [extractionMetric, setExtractionMetric] =
    useState<ExtractionMetric>("welfare");
  const [globalMetricMode, setGlobalMetricMode] =
    useState<GlobalMetricMode>("share_hhi");
  const [savedScenarios, setSavedScenarios] = useState<SavedPlatformScenario[]>(() =>
    loadSavedPlatformScenarios()
  );
  const [scenarioName, setScenarioName] = useState<string>("");
  const [statusNotice, setStatusNotice] = useState<{
    text: string;
    tone: "info" | "warn";
  } | null>(null);

  const activeCase =
    PLATFORM_CASE_STUDIES.find((c) => c.id === selectedCaseId) ??
    PLATFORM_CASE_STUDIES[0];

  const result = useMemo(
    () => runPlatformNetworkSimulation(params),
    [params]
  );

  // Lazy sweeps for Sensitivity tab
  const networkMhSweep = useMemo(
    () =>
      activeTab === "sensitivity" ? buildNetworkMultiHomingSweep(params) : [],
    [activeTab, params]
  );

  const takeSwitchSweep = useMemo(
    () =>
      activeTab === "sensitivity" ? buildTakeRateSwitchingSweep(params) : [],
    [activeTab, params]
  );

  const interopSweep = useMemo(
    () =>
      activeTab === "sensitivity" ? buildInteroperabilitySweep(params) : [],
    [activeTab, params]
  );

  // Benchmarks across all 6 Indonesia & global ecosystems
  const globalBenchmarks = useMemo(() => {
    return PLATFORM_CASE_STUDIES.map((cs) => ({
      cs,
      sim: runPlatformNetworkSimulation(cs.defaultParams),
    }));
  }, []);

  const handleSelectCase = (id: string) => {
    const next = PLATFORM_CASE_STUDIES.find((c) => c.id === id);
    if (!next) return;
    setSelectedCaseId(id);
    setParams({ ...next.defaultParams });
    setStatusNotice({
      text: `Ekosistem ${next.shortLabel} aktif (${next.categoryTag}).`,
      tone: "info",
    });
  };

  const handleApplyPreset = (presetId: string) => {
    const preset = PLATFORM_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setParams((prev) => ({ ...prev, ...preset.params }));
    setStatusNotice({
      text: `Preset "${preset.label}" diterapkan ke simulasi.`,
      tone: "info",
    });
  };

  const handleReset = () => {
    setSelectedCaseId(PLATFORM_CASE_STUDIES[0].id);
    setParams({ ...DEFAULT_PLATFORM_PARAMS });
    setStatusNotice({
      text: "Parameter dikembalikan ke basis E-Commerce Indonesia.",
      tone: "info",
    });
  };

  const handleLoadCase = (cs: PlatformCaseStudy) => {
    setSelectedCaseId(cs.id);
    setParams({ ...cs.defaultParams });
    setActiveTab("network");
    setStatusNotice({
      text: `Studi kasus ${cs.ecosystem} dimuat ke Sandbox.`,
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
    const next = savePlatformScenario(trimmed, activeCase, params, result);
    setSavedScenarios(next);
    setScenarioName("");
    setStatusNotice({
      text: `Skenario "${trimmed}" tersimpan (${next.length}/6 slot terisi).`,
      tone: "info",
    });
  };

  const handleLoadScenario = (sc: SavedPlatformScenario) => {
    setSelectedCaseId(sc.caseId);
    setParams({ ...sc.params });
    setActiveTab("network");
    setStatusNotice({
      text: `Skenario "${sc.name}" dimuat kembali ke Sandbox.`,
      tone: "info",
    });
  };

  // Tab 1 Chart A: S-Curve Network Utility & Critical Mass (Tipping Point)
  const criticalMassChartOption = useMemo<echarts.EChartsCoreOption>(() => {
    const labels = result.networkCurve.map((p) => `${p.adoptionPct}%`);
    return {
      ...TERMINAL_CHART_BASE,
      legend: { top: 0, textStyle: { fontSize: 10, color: "#4A4640" } },
      grid: { top: 42, left: 48, right: 24, bottom: 34, containLabel: true },
      tooltip: {
        trigger: "axis",
        backgroundColor: "#FFFFFF",
        borderColor: "#121212",
        borderWidth: 1,
        textStyle: { color: "#121212", fontSize: 11 },
      },
      xAxis: {
        type: "category",
        name: "Tingkat Adopsi Pasar (%)",
        nameLocation: "middle",
        nameGap: 22,
        data: labels,
        axisLabel: { fontSize: 10, color: "#59554E" },
      },
      yAxis: {
        type: "value",
        name: "Indeks Nilai / Biaya",
        nameTextStyle: { fontSize: 10, color: "#59554E" },
        splitLine: { lineStyle: { color: "#EDE9E0" } },
        axisLabel: { fontSize: 10, color: "#59554E" },
      },
      series: [
        {
          name: "Nilai Jaringan Dua Sisi",
          type: "line",
          smooth: true,
          symbolSize: 4,
          data: result.networkCurve.map((p) => p.networkUtilityIndex),
          lineStyle: { color: "#006BA2", width: 2.5 },
          itemStyle: { color: "#006BA2" },
          areaStyle: { color: "rgba(0, 107, 162, 0.08)" },
          markPoint:
            result.criticalMassPct !== null
              ? {
                  symbolSize: 44,
                  itemStyle: { color: "#E3120B" },
                  label: {
                    color: "#FFFFFF",
                    fontSize: 9,
                    formatter: `Kritis\n${result.criticalMassPct}%`,
                  },
                  data: [
                    {
                      name: "Massa Kritis",
                      coord: [
                        `${result.criticalMassPct}%`,
                        result.networkCurve.find(
                          (c) => c.adoptionPct === result.criticalMassPct
                        )?.networkUtilityIndex ?? 0,
                      ],
                    },
                  ],
                }
              : undefined,
        },
        {
          name: "Biaya Efektif & Friksi Adopsi",
          type: "line",
          smooth: true,
          symbol: "none",
          data: result.networkCurve.map((p) => p.effectiveCostIndex),
          lineStyle: { color: "#B45309", width: 2, type: "dashed" },
        },
        {
          name: "Nilai Bersih Pengguna",
          type: "line",
          smooth: true,
          symbol: "none",
          data: result.networkCurve.map((p) => p.netUserValueIndex),
          lineStyle: { color: "#146C43", width: 1.8 },
        },
      ],
    };
  }, [result]);

  // Tab 1 Chart B: 36-Quarter Market Share Evolution & Operating Profit
  const competitionChartOption = useMemo<echarts.EChartsCoreOption>(() => {
    const labels = result.timeline.map((p) => p.label);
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
          name: "Pangsa Pasar (%)",
          nameTextStyle: { fontSize: 10, color: "#59554E" },
          min: 0,
          max: 100,
          splitLine: { lineStyle: { color: "#EDE9E0" } },
          axisLabel: { fontSize: 10, color: "#59554E" },
        },
        {
          type: "value",
          name: "Laba Operasi (Indeks)",
          nameTextStyle: { fontSize: 10, color: "#146C43" },
          splitLine: { show: false },
          axisLabel: { fontSize: 10, color: "#59554E" },
        },
      ],
      series: [
        {
          name: "Pangsa Platform A (%)",
          type: "line",
          smooth: true,
          symbol: "none",
          data: result.timeline.map((d) => d.shareAPct),
          lineStyle: { color: "#006BA2", width: 2.5 },
        },
        {
          name: "Pangsa Penantang B (%)",
          type: "line",
          smooth: true,
          symbol: "none",
          data: result.timeline.map((d) => d.shareBPct),
          lineStyle: { color: "#E3120B", width: 2, type: "dashed" },
        },
        {
          name: "Tumpang Tindih Multi-Homing (%)",
          type: "line",
          smooth: true,
          symbol: "none",
          data: result.timeline.map((d) => d.overlapMultiHomingPct),
          lineStyle: { color: "#B45309", width: 1.8, type: "dotted" },
        },
        {
          name: "Laba Operasi Platform A",
          type: "bar",
          yAxisIndex: 1,
          barMaxWidth: 7,
          data: result.timeline.map((d) => ({
            value: d.operatingProfitIndex,
            itemStyle: {
              color:
                d.operatingProfitIndex >= 0
                  ? "rgba(20, 108, 67, 0.45)"
                  : "rgba(227, 18, 11, 0.45)",
            },
          })),
        },
      ],
    };
  }, [result]);

  // Tab 2 Heatmap 1: Network Strength × Multi-Homing Rate
  const tippingHeatmapOption = useMemo<echarts.EChartsCoreOption>(() => {
    const strengths = [0.4, 0.7, 1.0, 1.25, 1.5, 1.75];
    const multiHomings = [10, 25, 40, 55, 70, 85];
    const isShare = tippingMetric === "share";

    const data = networkMhSweep.map((cell) => [
      strengths.indexOf(cell.networkStrength),
      multiHomings.indexOf(cell.multiHomingPct),
      isShare ? cell.dominantSharePct : cell.hhi,
    ]);

    return {
      ...TERMINAL_CHART_BASE,
      tooltip: {
        position: "top",
        backgroundColor: "#FFFFFF",
        borderColor: "#121212",
        borderWidth: 1,
        textStyle: { color: "#121212", fontSize: 11 },
        formatter: (paramsObj: unknown) => {
          const p = paramsObj as { data?: [number, number, number] };
          if (!p.data) return "";
          const [xi, yi, v] = p.data;
          return `Efek Jaringan <b>${strengths[xi]}x</b> · Multi-Homing <b>${multiHomings[yi]}%</b><br/>${
            isShare ? "Pangsa Dominan" : "Indeks HHI"
          }: <b>${isShare ? `${v.toFixed(1)}%` : Math.round(v)}</b>`;
        },
      },
      grid: { top: 20, left: 60, right: 20, bottom: 52, containLabel: true },
      xAxis: {
        type: "category",
        name: "Kekuatan Efek Jaringan (α, β)",
        nameLocation: "middle",
        nameGap: 26,
        data: strengths.map((s) => `${s.toFixed(2)}x`),
        axisLabel: { fontSize: 10, color: "#121212" },
      },
      yAxis: {
        type: "category",
        name: "Multi-Homing (%)",
        nameTextStyle: { fontSize: 10, color: "#59554E" },
        data: multiHomings.map((m) => `${m}%`),
        axisLabel: { fontSize: 10, color: "#121212" },
      },
      visualMap: {
        min: isShare ? 50 : 4800,
        max: isShare ? 97 : 9500,
        calculable: false,
        orient: "horizontal",
        left: "center",
        bottom: 0,
        itemHeight: 120,
        textStyle: { fontSize: 10, color: "#59554E" },
        inRange: {
          color: ["#146C43", "#B8DFC9", "#FAF8F5", "#F4D3CE", "#C73E3A"],
        },
      },
      series: [
        {
          name: "Matriks Tipping",
          type: "heatmap",
          data,
          label: {
            show: true,
            fontSize: 10,
            fontFamily: "IBM Plex Mono, monospace",
            color: "#121212",
            formatter: (paramsObj: unknown) => {
              const p = paramsObj as { data?: [number, number, number] };
              if (!p.data) return "";
              const v = p.data[2];
              return isShare ? `${v.toFixed(0)}%` : `${Math.round(v / 100) / 10}k`;
            },
          },
          itemStyle: { borderColor: "#FFFFFF", borderWidth: 1.5 },
        },
      ],
    };
  }, [networkMhSweep, tippingMetric]);

  // Tab 2 Heatmap 2: Take-Rate × Switching Cost
  const extractionHeatmapOption = useMemo<echarts.EChartsCoreOption>(() => {
    const takeRates = [3, 8, 13, 18, 24, 30];
    const switchingCosts = [10, 25, 45, 65, 80, 95];
    const isProfit = extractionMetric === "profit";

    const data = takeSwitchSweep.map((cell) => [
      takeRates.indexOf(cell.takeRatePct),
      switchingCosts.indexOf(cell.switchingCostIndex),
      isProfit ? cell.profitIndex : cell.totalWelfareIndex,
    ]);

    return {
      ...TERMINAL_CHART_BASE,
      tooltip: {
        position: "top",
        backgroundColor: "#FFFFFF",
        borderColor: "#121212",
        borderWidth: 1,
        textStyle: { color: "#121212", fontSize: 11 },
        formatter: (paramsObj: unknown) => {
          const p = paramsObj as { data?: [number, number, number] };
          if (!p.data) return "";
          const [xi, yi, v] = p.data;
          return `Take-Rate <b>${takeRates[xi]}%</b> · Switching Cost <b>${switchingCosts[yi]}</b><br/>${
            isProfit ? "Laba Platform" : "Total Surplus Ekosistem"
          }: <b>${v.toFixed(1)}</b>`;
        },
      },
      grid: { top: 20, left: 60, right: 20, bottom: 52, containLabel: true },
      xAxis: {
        type: "category",
        name: "Take-Rate Komisi (%)",
        nameLocation: "middle",
        nameGap: 26,
        data: takeRates.map((r) => `${r}%`),
        axisLabel: { fontSize: 10, color: "#121212" },
      },
      yAxis: {
        type: "category",
        name: "Switching Cost",
        nameTextStyle: { fontSize: 10, color: "#59554E" },
        data: switchingCosts.map((s) => `${s}`),
        axisLabel: { fontSize: 10, color: "#121212" },
      },
      visualMap: {
        min: isProfit ? -5 : 65,
        max: isProfit ? 30 : 145,
        calculable: false,
        orient: "horizontal",
        left: "center",
        bottom: 0,
        itemHeight: 120,
        textStyle: { fontSize: 10, color: "#59554E" },
        inRange: {
          color: ["#C73E3A", "#F4D3CE", "#FAF8F5", "#B8DFC9", "#146C43"],
        },
      },
      series: [
        {
          name: "Matriks Monetisasi",
          type: "heatmap",
          data,
          label: {
            show: true,
            fontSize: 10,
            fontFamily: "IBM Plex Mono, monospace",
            color: "#121212",
            formatter: (paramsObj: unknown) => {
              const p = paramsObj as { data?: [number, number, number] };
              if (!p.data) return "";
              return `${p.data[2].toFixed(0)}`;
            },
          },
          itemStyle: { borderColor: "#FFFFFF", borderWidth: 1.5 },
        },
      ],
    };
  }, [takeSwitchSweep, extractionMetric]);

  // Tab 2 Chart 3: Open Interoperability Regulation Sweep
  const interopChartOption = useMemo<echarts.EChartsCoreOption>(() => {
    return {
      ...TERMINAL_CHART_BASE,
      legend: { top: 0, textStyle: { fontSize: 10, color: "#4A4640" } },
      grid: { top: 40, left: 52, right: 48, bottom: 38, containLabel: true },
      tooltip: {
        trigger: "axis",
        backgroundColor: "#FFFFFF",
        borderColor: "#121212",
        borderWidth: 1,
        textStyle: { color: "#121212", fontSize: 11 },
      },
      xAxis: {
        type: "category",
        name: "Mandat Interoperabilitas Terbuka (%)",
        nameLocation: "middle",
        nameGap: 24,
        data: interopSweep.map((p) => `${p.interoperabilityPct}%`),
        axisLabel: { fontSize: 10, color: "#59554E" },
      },
      yAxis: [
        {
          type: "value",
          name: "Indeks HHI Pasar",
          nameTextStyle: { fontSize: 10, color: "#E3120B" },
          min: 4500,
          max: 10000,
          splitLine: { lineStyle: { color: "#EDE9E0" } },
          axisLabel: { fontSize: 10, color: "#59554E" },
        },
        {
          type: "value",
          name: "Surplus Ekosistem",
          nameTextStyle: { fontSize: 10, color: "#146C43" },
          splitLine: { show: false },
          axisLabel: { fontSize: 10, color: "#59554E" },
        },
      ],
      series: [
        {
          name: "Konsentrasi Pasar (HHI)",
          type: "line",
          smooth: true,
          symbolSize: 6,
          data: interopSweep.map((p) => p.hhi),
          lineStyle: { color: "#E3120B", width: 2.3 },
          itemStyle: { color: "#E3120B" },
        },
        {
          name: "Total Surplus Ekosistem",
          type: "line",
          yAxisIndex: 1,
          smooth: true,
          symbolSize: 6,
          data: interopSweep.map((p) => p.totalWelfareIndex),
          lineStyle: { color: "#146C43", width: 2.3 },
          itemStyle: { color: "#146C43" },
        },
        {
          name: "Surplus Penjual / UMKM",
          type: "line",
          yAxisIndex: 1,
          smooth: true,
          symbolSize: 5,
          data: interopSweep.map((p) => p.sellerSurplusIndex),
          lineStyle: { color: "#006BA2", width: 2, type: "dashed" },
          itemStyle: { color: "#006BA2" },
        },
      ],
    };
  }, [interopSweep]);

  // Tab 3 Chart: Cross-Ecosystem Indonesia vs Global Benchmark
  const globalChartOption = useMemo<echarts.EChartsCoreOption>(() => {
    const labels = globalBenchmarks.map((b) => b.cs.shortLabel);
    const isShareHhi = globalMetricMode === "share_hhi";

    return {
      ...TERMINAL_CHART_BASE,
      legend: { top: 0, textStyle: { fontSize: 10, color: "#4A4640" } },
      grid: { top: 42, left: 48, right: 48, bottom: 32, containLabel: true },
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
      yAxis: isShareHhi
        ? [
            {
              type: "value",
              name: "Pangsa Dominan (%)",
              nameTextStyle: { fontSize: 10, color: "#006BA2" },
              min: 40,
              max: 100,
              splitLine: { lineStyle: { color: "#EDE9E0" } },
              axisLabel: { fontSize: 10, color: "#59554E" },
            },
            {
              type: "value",
              name: "Indeks HHI",
              nameTextStyle: { fontSize: 10, color: "#E3120B" },
              min: 4500,
              max: 10000,
              splitLine: { show: false },
              axisLabel: { fontSize: 10, color: "#59554E" },
            },
          ]
        : [
            {
              type: "value",
              name: "Take-Rate Efektif (%)",
              nameTextStyle: { fontSize: 10, color: "#B45309" },
              min: 0,
              max: 35,
              splitLine: { lineStyle: { color: "#EDE9E0" } },
              axisLabel: { fontSize: 10, color: "#59554E" },
            },
            {
              type: "value",
              name: "Surplus Ekosistem",
              nameTextStyle: { fontSize: 10, color: "#146C43" },
              splitLine: { show: false },
              axisLabel: { fontSize: 10, color: "#59554E" },
            },
          ],
      series: isShareHhi
        ? [
            {
              name: "Pangsa Platform Dominan (%)",
              type: "bar",
              barMaxWidth: 28,
              data: globalBenchmarks.map((b) => b.sim.dominantSharePct),
              itemStyle: { color: "#006BA2" },
            },
            {
              name: "Indeks Konsentrasi HHI",
              type: "line",
              yAxisIndex: 1,
              symbolSize: 8,
              data: globalBenchmarks.map((b) => b.sim.finalHhi),
              lineStyle: { color: "#E3120B", width: 2.3 },
              itemStyle: { color: "#E3120B" },
            },
          ]
        : [
            {
              name: "Take-Rate Efektif (%)",
              type: "bar",
              barMaxWidth: 28,
              data: globalBenchmarks.map((b) => b.sim.effectiveTakeRatePct),
              itemStyle: { color: "#B45309" },
            },
            {
              name: "Total Surplus Ekosistem",
              type: "line",
              yAxisIndex: 1,
              symbolSize: 8,
              data: globalBenchmarks.map((b) => b.sim.totalEcosystemSurplus),
              lineStyle: { color: "#146C43", width: 2.3 },
              itemStyle: { color: "#146C43" },
            },
          ],
    };
  }, [globalBenchmarks, globalMetricMode]);

  return (
    <section
      id="platform-network-simulator"
      className="scroll-mt-28 rounded-md border border-[#D6D1C7] bg-[#FFFFFF] p-5 md:p-6 space-y-5"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#EDE9E0] pb-4">
        <div className="space-y-1 max-w-3xl">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#59554E]">
            <span>Pasar &amp; Global</span>
            <span aria-hidden="true">·</span>
            <span>Pasar Dua Sisi (Rochet–Tirole) &amp; Interoperabilitas</span>
            <span aria-hidden="true">·</span>
            <span>{activeCase.periodLabel}</span>
          </div>
          <h2 className="font-serif text-xl md:text-2xl font-bold text-[#121212] text-balance">
            Simulator Ekonomi Digital &amp; Efek Jaringan Platform
          </h2>
          <p className="text-sm text-[#59554E] leading-relaxed">
            Eksplorasi kurva massa kritis (<span className="italic">tipping point</span>),
            subsidi silang dua sisi, peran <span className="italic">multi-homing</span>,
            serta dampak regulasi interoperabilitas terbuka dan batas{" "}
            <span className="italic">take-rate</span> terhadap monopoli digital dan
            kesejahteraan UMKM.
          </p>
        </div>

        <button
          type="button"
          onClick={handleReset}
          className="inline-flex items-center gap-1.5 rounded-md border border-[#D6D1C7] bg-[#FAF8F5] px-3.5 py-2 text-xs font-medium text-[#121212] transition-colors hover:border-[#121212] whitespace-nowrap shrink-0"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          Reset
        </button>
      </div>

      {/* Tabs & Ecosystem Selector */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Tampilan Simulator Ekonomi Digital dan Platform"
          className="flex items-center gap-1 overflow-x-auto rounded-md border border-[#EDE9E0] bg-[#FAF8F5] p-1"
        >
          {(
            [
              { id: "network", label: "Jaringan & Pasar Dua Sisi", icon: Activity },
              { id: "sensitivity", label: "Sensitivitas", icon: Sliders },
              { id: "cases", label: "Kasus RI & Global", icon: Globe },
              {
                id: "scenarios",
                label: `Tersimpan (${savedScenarios.length})`,
                icon: Bookmark,
              },
            ] as const
          ).map(({ id, label, icon: Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(id)}
                className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? "bg-[#FFFFFF] text-[#121212] border border-[#D6D1C7]"
                    : "text-[#59554E] border border-transparent hover:text-[#121212]"
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                {label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1 overflow-x-auto">
          {PLATFORM_CASE_STUDIES.map((cs) => {
            const active = cs.id === selectedCaseId;
            return (
              <button
                key={cs.id}
                type="button"
                onClick={() => handleSelectCase(cs.id)}
                className={`rounded px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 border ${
                  active
                    ? "border-[#121212] bg-[#121212] text-[#FFFFFF]"
                    : "border-[#D6D1C7] bg-[#FAF8F5] text-[#59554E] hover:border-[#121212] hover:text-[#121212]"
                }`}
              >
                {cs.shortLabel}
              </button>
            );
          })}
        </div>
      </div>

      {/* Inline status notice */}
      {statusNotice && (
        <div
          role="status"
          className={`flex items-center justify-between gap-3 rounded-md border px-3.5 py-2 text-xs ${
            statusNotice.tone === "warn"
              ? "border-[#B45309]/50 bg-[#FEF7EC] text-[#7A3806]"
              : "border-[#D6D1C7] bg-[#FAF8F5] text-[#121212]"
          }`}
        >
          <span>{statusNotice.text}</span>
          <button
            type="button"
            onClick={() => setStatusNotice(null)}
            className="text-[#59554E] hover:text-[#121212] whitespace-nowrap shrink-0"
          >
            Tutup
          </button>
        </div>
      )}

      {/* 4 KPI Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard
          title="Pangsa Platform Dominan"
          value={`${result.dominantSharePct.toFixed(1)}%`}
          deltaText={`A ${result.finalShareAPct.toFixed(1)}% · B ${result.finalShareBPct.toFixed(1)}%`}
          deltaTone={
            result.dominantSharePct < 60
              ? "positive"
              : result.dominantSharePct < 80
              ? "neutral"
              : "negative"
          }
          meta={[
            result.criticalMassPct !== null
              ? `Massa kritis: ${result.criticalMassPct}%`
              : "Tanpa hambatan adopsi awal",
          ]}
        />
        <KpiCard
          title="Konsentrasi Pasar (HHI)"
          value={`${result.finalHhi.toLocaleString("id-ID")}`}
          deltaText={`Struktur: ${result.marketStructure}`}
          deltaTone={structureTone(result.marketStructure)}
          meta={[
            `Multi-homing ${params.multiHomingPct}% · Interop ${params.interoperabilityPct}%`,
          ]}
        />
        <KpiCard
          title="Laba & Take-Rate Efektif"
          value={`${result.finalProfitIndex >= 0 ? "+" : ""}${result.finalProfitIndex.toFixed(1)} idx`}
          deltaText={`Take-rate ${result.effectiveTakeRatePct.toFixed(1)}%${
            result.capBinding ? " (dibatasi cap)" : ""
          }`}
          deltaTone={result.finalProfitIndex >= 0 ? "positive" : "negative"}
          meta={[`Laba kumulatif 36Q: ${result.cumulativeProfitIndex.toFixed(0)}`]}
        />
        <KpiCard
          title="Surplus Total Ekosistem"
          value={`${result.totalEcosystemSurplus.toFixed(1)} idx`}
          deltaText={`Pembeli ${result.finalConsumerSurplus.toFixed(0)} · Penjual ${result.finalSellerSurplus.toFixed(0)}`}
          deltaTone={result.totalEcosystemSurplus >= 95 ? "positive" : "neutral"}
          meta={[`Switching cost: ${params.switchingCostIndex}/100`]}
        />
      </div>

      {/* TAB 1: NETWORK & TWO-SIDED SANDBOX */}
      {activeTab === "network" && (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-12 items-start">
          <div className="xl:col-span-8 space-y-4">
            <ChartContainer
              title={`Kurva Nilai Jaringan & Massa Kritis — ${activeCase.shortLabel}`}
              subtitle="Perpotongan antara utilitas efek jaringan dua sisi (kurva S) dan biaya adopsi efektif menandai titik tipping"
              option={criticalMassChartOption}
              height={295}
            />
            <ChartContainer
              title="Dinamika Pangsa Pasar 36 Kuartal & Profitabilitas Platform"
              subtitle="Evolusi persaingan Platform A vs Penantang B, irisan multi-homing, dan transisi dari fase subsidi ke profitabilitas"
              option={competitionChartOption}
              height={280}
            />

            {/* Diagnostic Summary & Save Scenario */}
            <div className="rounded-md border border-[#EDE9E0] bg-[#FAF8F5] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-[#121212]">
                  Diagnosis Struktur Pasar &amp; Kesejahteraan
                </span>
                <span
                  className="font-semibold"
                  style={{ color: structureColor(result.marketStructure) }}
                >
                  {result.marketStructure} · HHI {result.finalHhi}
                </span>
              </div>
              <p className="text-sm text-[#121212] leading-relaxed">
                {result.narrativeId}
              </p>
              <p className="text-xs text-[#59554E] leading-relaxed">
                {activeCase.noteId}
              </p>

              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#E6E2DA]">
                <input
                  type="text"
                  value={scenarioName}
                  onChange={(e) => setScenarioName(e.target.value)}
                  placeholder="Nama skenario platform (maks. 6 tersimpan)..."
                  aria-label="Nama skenario ekonomi digital"
                  className="min-w-[200px] flex-1 rounded-md border border-[#D6D1C7] bg-[#FFFFFF] px-3 py-1.5 text-xs text-[#121212] placeholder:text-[#787268] focus:border-[#121212] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleSaveScenario}
                  className="inline-flex items-center gap-1.5 rounded-md bg-[#121212] px-4 py-1.5 text-xs font-medium text-[#FFFFFF] transition-colors hover:bg-[#2B2B2B] whitespace-nowrap shrink-0"
                >
                  <Save className="h-3.5 w-3.5" aria-hidden="true" />
                  Simpan Skenario
                </button>
              </div>
            </div>
          </div>

          {/* Control Deck */}
          <div className="xl:col-span-4 rounded-md border border-[#EDE9E0] bg-[#FAF8F5] p-4 space-y-4">
            <div className="space-y-2 border-b border-[#E6E2DA] pb-3">
              <div className="text-xs font-semibold text-[#121212]">
                Preset Strategi &amp; Regulasi
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {PLATFORM_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleApplyPreset(preset.id)}
                    title={preset.description}
                    className="rounded border border-[#D6D1C7] bg-[#FFFFFF] px-2.5 py-2 text-left text-xs font-medium text-[#121212] transition-colors hover:border-[#006BA2] hover:text-[#006BA2] whitespace-nowrap truncate"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Group 1: Network Effects & Structure */}
            <div className="space-y-2.5 border-b border-[#E6E2DA] pb-3">
              <div className="text-xs font-semibold text-[#121212]">
                1. Efek Jaringan &amp; Friksi Struktur
              </div>
              <SliderControl
                id="plt-alpha"
                label="Efek Jaringan Pembeli → Penjual (α)"
                valueDisplay={`${params.alphaBuyerToSeller.toFixed(2)}x`}
                min={20}
                max={180}
                step={5}
                value={Math.round(params.alphaBuyerToSeller * 100)}
                onChange={(v) =>
                  setParams((p) => ({ ...p, alphaBuyerToSeller: v / 100 }))
                }
              />
              <SliderControl
                id="plt-beta"
                label="Efek Jaringan Penjual → Pembeli (β)"
                valueDisplay={`${params.betaSellerToBuyer.toFixed(2)}x`}
                min={20}
                max={180}
                step={5}
                value={Math.round(params.betaSellerToBuyer * 100)}
                onChange={(v) =>
                  setParams((p) => ({ ...p, betaSellerToBuyer: v / 100 }))
                }
              />
              <SliderControl
                id="plt-switch"
                label="Biaya Perpindahan (Switching Cost)"
                valueDisplay={`${params.switchingCostIndex}/100`}
                min={0}
                max={100}
                step={2}
                value={params.switchingCostIndex}
                onChange={(v) => setParams((p) => ({ ...p, switchingCostIndex: v }))}
              />
              <SliderControl
                id="plt-mh"
                label="Tingkat Multi-Homing Pengguna"
                valueDisplay={`${params.multiHomingPct}%`}
                min={0}
                max={100}
                step={2}
                value={params.multiHomingPct}
                onChange={(v) => setParams((p) => ({ ...p, multiHomingPct: v }))}
                hint="Mencegah penguncian monopoli tunggal"
              />
            </div>

            {/* Group 2: Monetization & Subsidy */}
            <div className="space-y-2.5 border-b border-[#E6E2DA] pb-3">
              <div className="text-xs font-semibold text-[#121212]">
                2. Monetisasi &amp; Subsidi Akuisisi
              </div>
              <SliderControl
                id="plt-take"
                label="Take-Rate Komisi Penjual"
                valueDisplay={`${params.takeRatePct.toFixed(1)}%`}
                min={10}
                max={350}
                step={5}
                value={Math.round(params.takeRatePct * 10)}
                onChange={(v) => setParams((p) => ({ ...p, takeRatePct: v / 10 }))}
              />
              <SliderControl
                id="plt-sub"
                label="Subsidi Sisi Pembeli (% GMV)"
                valueDisplay={`${params.consumerSubsidyPct.toFixed(1)}%`}
                min={0}
                max={150}
                step={5}
                value={Math.round(params.consumerSubsidyPct * 10)}
                onChange={(v) =>
                  setParams((p) => ({ ...p, consumerSubsidyPct: v / 10 }))
                }
              />
              <SliderControl
                id="plt-mc"
                label="Biaya Marjinal Digital (% GMV)"
                valueDisplay={`${params.marginalCostPct.toFixed(1)}%`}
                min={2}
                max={100}
                step={2}
                value={Math.round(params.marginalCostPct * 10)}
                onChange={(v) => setParams((p) => ({ ...p, marginalCostPct: v / 10 }))}
              />
            </div>

            {/* Group 3: Competition & Regulation */}
            <div className="space-y-2.5">
              <div className="text-xs font-semibold text-[#121212]">
                3. Regulasi &amp; Penantang Pasar
              </div>
              <SliderControl
                id="plt-interop"
                label="Mandat Interoperabilitas Terbuka"
                valueDisplay={`${params.interoperabilityPct}%`}
                min={0}
                max={100}
                step={5}
                value={params.interoperabilityPct}
                onChange={(v) => setParams((p) => ({ ...p, interoperabilityPct: v }))}
                hint="Standar terbuka ala QRIS / EU DMA"
              />
              <SliderControl
                id="plt-cap"
                label="Batas Atas Regulasi Take-Rate"
                valueDisplay={`${params.takeRateCapPct.toFixed(1)}%`}
                min={50}
                max={350}
                step={5}
                value={Math.round(params.takeRateCapPct * 10)}
                onChange={(v) => setParams((p) => ({ ...p, takeRateCapPct: v / 10 }))}
              />
              <SliderControl
                id="plt-agg"
                label="Agresivitas Harga Penantang B"
                valueDisplay={`${params.challengerAggression.toFixed(2)}x`}
                min={50}
                max={150}
                step={5}
                value={Math.round(params.challengerAggression * 100)}
                onChange={(v) =>
                  setParams((p) => ({ ...p, challengerAggression: v / 100 }))
                }
              />
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: SENSITIVITY */}
      {activeTab === "sensitivity" && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#121212]">
                  Matriks 1: Efek Jaringan × Multi-Homing
                </span>
                <div className="inline-flex rounded border border-[#D6D1C7] bg-[#FAF8F5] p-0.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setTippingMetric("share")}
                    className={`rounded px-2 py-0.5 whitespace-nowrap ${
                      tippingMetric === "share"
                        ? "bg-[#121212] text-white"
                        : "text-[#59554E]"
                    }`}
                  >
                    Pangsa %
                  </button>
                  <button
                    type="button"
                    onClick={() => setTippingMetric("hhi")}
                    className={`rounded px-2 py-0.5 whitespace-nowrap ${
                      tippingMetric === "hhi"
                        ? "bg-[#121212] text-white"
                        : "text-[#59554E]"
                    }`}
                  >
                    Indeks HHI
                  </button>
                </div>
              </div>
              <ChartContainer
                title="Peta Batas Tipping & Konsentrasi Pasar"
                subtitle="Zona merah di kanan bawah menandakan penguncian winner-take-all akibat multi-homing rendah"
                option={tippingHeatmapOption}
                height={300}
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#121212]">
                  Matriks 2: Take-Rate × Switching Cost
                </span>
                <div className="inline-flex rounded border border-[#D6D1C7] bg-[#FAF8F5] p-0.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setExtractionMetric("welfare")}
                    className={`rounded px-2 py-0.5 whitespace-nowrap ${
                      extractionMetric === "welfare"
                        ? "bg-[#121212] text-white"
                        : "text-[#59554E]"
                    }`}
                  >
                    Surplus Total
                  </button>
                  <button
                    type="button"
                    onClick={() => setExtractionMetric("profit")}
                    className={`rounded px-2 py-0.5 whitespace-nowrap ${
                      extractionMetric === "profit"
                        ? "bg-[#121212] text-white"
                        : "text-[#59554E]"
                    }`}
                  >
                    Laba Platform
                  </button>
                </div>
              </div>
              <ChartContainer
                title="Trade-Off Monetisasi Platform vs Kesejahteraan Ekosistem"
                subtitle="Kenaikan take-rate & switching cost meningkatkan laba jangka pendek tetapi menggerus surplus total"
                option={extractionHeatmapOption}
                height={300}
              />
            </div>
          </div>

          <ChartContainer
            title="Dampak Mandat Interoperabilitas Terbuka (0%–100%)"
            subtitle="Keterbukaan standar menurunkan konsentrasi HHI sekaligus memperbesar surplus penjual dan total nilai jaringan"
            option={interopChartOption}
            height={260}
          />

          <div className="overflow-x-auto rounded-md border border-[#EDE9E0]">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#FAF8F5] text-[#59554E] border-b border-[#EDE9E0]">
                <tr>
                  <th className="px-3.5 py-2.5 font-medium">Interoperabilitas</th>
                  <th className="px-3.5 py-2.5 font-medium text-right">Pangsa Dominan</th>
                  <th className="px-3.5 py-2.5 font-medium text-right">Indeks HHI</th>
                  <th className="px-3.5 py-2.5 font-medium text-right">Surplus Konsumen</th>
                  <th className="px-3.5 py-2.5 font-medium text-right">Surplus Penjual</th>
                  <th className="px-3.5 py-2.5 font-medium text-right">Total Surplus</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDE9E0] font-mono tabular-nums">
                {interopSweep.map((row) => (
                  <tr key={row.interoperabilityPct} className="hover:bg-[#FAF8F5]/70">
                    <td className="px-3.5 py-2 text-[#121212] font-medium">
                      {row.interoperabilityPct}%
                    </td>
                    <td className="px-3.5 py-2 text-right text-[#006BA2]">
                      {row.dominantSharePct.toFixed(1)}%
                    </td>
                    <td className="px-3.5 py-2 text-right text-[#E3120B]">
                      {row.hhi.toLocaleString("id-ID")}
                    </td>
                    <td className="px-3.5 py-2 text-right text-[#121212]">
                      {row.consumerSurplusIndex.toFixed(1)}
                    </td>
                    <td className="px-3.5 py-2 text-right text-[#006BA2]">
                      {row.sellerSurplusIndex.toFixed(1)}
                    </td>
                    <td className="px-3.5 py-2 text-right text-[#146C43] font-semibold">
                      {row.totalWelfareIndex.toFixed(1)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: INDONESIA & GLOBAL CASE STUDIES */}
      {activeTab === "cases" && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#121212]">
              Perbandingan Ekosistem Digital Indonesia vs Benchmark Global
            </span>
            <div className="inline-flex rounded border border-[#D6D1C7] bg-[#FAF8F5] p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setGlobalMetricMode("share_hhi")}
                className={`rounded px-3 py-1 whitespace-nowrap ${
                  globalMetricMode === "share_hhi"
                    ? "bg-[#121212] text-white"
                    : "text-[#59554E]"
                }`}
              >
                Pangsa &amp; HHI
              </button>
              <button
                type="button"
                onClick={() => setGlobalMetricMode("takerate_surplus")}
                className={`rounded px-3 py-1 whitespace-nowrap ${
                  globalMetricMode === "takerate_surplus"
                    ? "bg-[#121212] text-white"
                    : "text-[#59554E]"
                }`}
              >
                Take-Rate &amp; Surplus
              </button>
            </div>
          </div>

          <ChartContainer
            title={
              globalMetricMode === "share_hhi"
                ? "Konsentrasi Pasar & Dominasi Platform Lintas Ekosistem"
                : "Beban Komisi (Take-Rate) vs Total Surplus Ekosistem"
            }
            subtitle="Menunjukkan kontras antara ekosistem terbuka (QRIS/UPI, EU DMA) dan ekosistem tertutup (App Store, Amazon)"
            option={globalChartOption}
            height={290}
          />

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {globalBenchmarks.map(({ cs, sim }) => (
              <article
                key={cs.id}
                className="flex flex-col justify-between rounded-md border border-[#D6D1C7] bg-[#FAF8F5] p-4 space-y-3"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs text-[#59554E]">
                    <span>{cs.categoryTag}</span>
                    <span
                      className="font-semibold shrink-0"
                      style={{ color: structureColor(sim.marketStructure) }}
                    >
                      {sim.marketStructure}
                    </span>
                  </div>
                  <div>
                    <h3 className="font-serif text-base font-bold text-[#121212]">
                      {cs.ecosystem}
                    </h3>
                    <div className="text-xs text-[#59554E]">{cs.subtitleId}</div>
                  </div>
                  <p className="text-xs text-[#4A4640] leading-relaxed">
                    {cs.keyLessonId}
                  </p>
                </div>

                <div className="space-y-3 pt-2 border-t border-[#E6E2DA]">
                  <div className="grid grid-cols-3 gap-2 font-mono text-[11px] tabular-nums">
                    <div>
                      <div className="text-[#59554E] font-sans">Take-Rate</div>
                      <div className="font-semibold text-[#B45309]">
                        {sim.effectiveTakeRatePct.toFixed(1)}%
                      </div>
                    </div>
                    <div>
                      <div className="text-[#59554E] font-sans">Dominan</div>
                      <div className="font-semibold text-[#006BA2]">
                        {sim.dominantSharePct.toFixed(0)}%
                      </div>
                    </div>
                    <div>
                      <div className="text-[#59554E] font-sans">Surplus</div>
                      <div className="font-semibold text-[#146C43]">
                        {sim.totalEcosystemSurplus.toFixed(0)} idx
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleLoadCase(cs)}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-[#121212] bg-[#FFFFFF] px-3 py-2 text-xs font-medium text-[#121212] transition-colors hover:bg-[#121212] hover:text-[#FFFFFF]"
                  >
                    <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />
                    Muat ke Sandbox
                  </button>
                </div>
              </article>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: SAVED SCENARIOS */}
      {activeTab === "scenarios" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-[#59554E]">
              Simpan hingga 6 konfigurasi platform digital untuk membandingkan dampak
              multi-homing, subsidi, take-rate, dan interoperabilitas terhadap HHI dan
              surplus sosial.
            </p>
            {savedScenarios.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setSavedScenarios(clearPlatformScenarios());
                  setStatusNotice({
                    text: "Seluruh skenario tersimpan telah dihapus.",
                    tone: "info",
                  });
                }}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#D6D1C7] px-3 py-1.5 text-xs text-[#E3120B] hover:border-[#E3120B] whitespace-nowrap shrink-0"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                Hapus Semua
              </button>
            )}
          </div>

          {savedScenarios.length === 0 ? (
            <div className="rounded-md border border-[#EDE9E0] bg-[#FAF8F5] px-6 py-10 text-center space-y-2">
              <p className="text-sm font-medium text-[#121212]">
                Belum ada skenario tersimpan
              </p>
              <p className="text-xs text-[#59554E]">
                Sesuaikan parameter pada tab Jaringan &amp; Pasar Dua Sisi lalu beri nama
                dan klik Simpan Skenario.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-md border border-[#EDE9E0]">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#FAF8F5] text-[#59554E] border-b border-[#EDE9E0]">
                  <tr>
                    <th className="px-3.5 py-2.5 font-medium">Nama Skenario</th>
                    <th className="px-3.5 py-2.5 font-medium">Ekosistem &amp; Pengaturan</th>
                    <th className="px-3.5 py-2.5 font-medium text-right">Dominan</th>
                    <th className="px-3.5 py-2.5 font-medium text-right">HHI</th>
                    <th className="px-3.5 py-2.5 font-medium text-right">Take-Rate</th>
                    <th className="px-3.5 py-2.5 font-medium text-right">Surplus</th>
                    <th className="px-3.5 py-2.5 font-medium text-right">Struktur</th>
                    <th className="px-3.5 py-2.5 font-medium text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDE9E0]">
                  {savedScenarios.map((sc) => (
                    <tr key={sc.id} className="hover:bg-[#FAF8F5]/70">
                      <td className="px-3.5 py-2.5">
                        <div className="font-medium text-[#121212]">{sc.name}</div>
                        <div className="text-[11px] text-[#59554E]">{sc.createdAt}</div>
                      </td>
                      <td className="px-3.5 py-2.5 text-[#59554E]">
                        {sc.ecosystemLabel} · MH {sc.params.multiHomingPct}% · Interop{" "}
                        {sc.params.interoperabilityPct}%
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-[#006BA2]">
                        {sc.dominantSharePct.toFixed(1)}%
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-[#121212]">
                        {sc.finalHhi.toLocaleString("id-ID")}
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-[#B45309]">
                        {sc.effectiveTakeRatePct.toFixed(1)}%
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-[#146C43]">
                        {sc.totalEcosystemSurplus.toFixed(1)}
                      </td>
                      <td
                        className="px-3.5 py-2.5 text-right font-semibold"
                        style={{ color: structureColor(sc.marketStructure) }}
                      >
                        {sc.marketStructure}
                      </td>
                      <td className="px-3.5 py-2.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleLoadScenario(sc)}
                            className="text-[#006BA2] hover:underline font-medium"
                          >
                            Muat
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setSavedScenarios(deletePlatformScenario(sc.id))
                            }
                            aria-label={`Hapus skenario ${sc.name}`}
                            className="text-[#59554E] hover:text-[#E3120B]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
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
    </section>
  );
}

interface SliderControlProps {
  id: string;
  label: string;
  valueDisplay: string;
  min: number;
  max: number;
  step: number;
  value: number;
  hint?: string;
  onChange: (value: number) => void;
}

function SliderControl({
  id,
  label,
  valueDisplay,
  min,
  max,
  step,
  value,
  hint,
  onChange,
}: SliderControlProps) {
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-2 text-xs">
        <label htmlFor={id} className="font-medium text-[#121212]">
          {label}
        </label>
        <span className="font-mono tabular-nums font-semibold text-[#121212]">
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
        className="w-full accent-[#006BA2] cursor-pointer"
      />
      {hint && <div className="text-[11px] text-[#59554E]">{hint}</div>}
    </div>
  );
}
