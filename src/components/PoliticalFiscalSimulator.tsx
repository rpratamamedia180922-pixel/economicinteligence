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
  DEFAULT_POLITICAL_PARAMS,
  GovernanceStatus,
  POLITICAL_CASE_STUDIES,
  POLITICAL_PRESETS,
  PoliticalCaseStudy,
  PoliticalFiscalParams,
  SavedPoliticalScenario,
  buildDecentralizationTradeoffSweep,
  buildElectionRuleSweep,
  buildTransferTransparencySweep,
  clearPoliticalScenarios,
  deletePoliticalScenario,
  loadSavedPoliticalScenarios,
  runPoliticalFiscalSimulation,
  savePoliticalScenario,
} from "../engines/politicalFiscalEngine";

type PoliticalTab = "political" | "sensitivity" | "cases" | "scenarios";
type ElectionMetric = "deficit" | "inflation";
type TransferMetric = "service" | "flypaper";
type GlobalMode = "deficit_service" | "flypaper_gov";

function statusColor(status: GovernanceStatus): string {
  if (status === "Disiplin & Layanan Unggul") return "#146C43";
  if (status === "Desentralisasi Berimbang") return "#006BA2";
  if (status === "Distorsi Siklus Pemilu") return "#B45309";
  return "#E3120B";
}

function statusTone(
  status: GovernanceStatus
): "positive" | "negative" | "neutral" {
  if (status === "Disiplin & Layanan Unggul") return "positive";
  if (status === "Bahaya Moral & Defisit Struktural") return "negative";
  return "neutral";
}

export function PoliticalFiscalSimulator() {
  const [activeTab, setActiveTab] = useState<PoliticalTab>("political");
  const [selectedCaseId, setSelectedCaseId] = useState<string>(
    POLITICAL_CASE_STUDIES[0].id
  );
  const [params, setParams] = useState<PoliticalFiscalParams>({
    ...DEFAULT_POLITICAL_PARAMS,
  });
  const [electionMetric, setElectionMetric] =
    useState<ElectionMetric>("deficit");
  const [transferMetric, setTransferMetric] =
    useState<TransferMetric>("service");
  const [globalMode, setGlobalMode] = useState<GlobalMode>("deficit_service");
  const [savedScenarios, setSavedScenarios] = useState<
    SavedPoliticalScenario[]
  >(() => loadSavedPoliticalScenarios());
  const [scenarioName, setScenarioName] = useState<string>("");
  const [statusNotice, setStatusNotice] = useState<{
    text: string;
    tone: "info" | "warn";
  } | null>(null);

  const activeCase =
    POLITICAL_CASE_STUDIES.find((c) => c.id === selectedCaseId) ??
    POLITICAL_CASE_STUDIES[0];

  const result = useMemo(
    () => runPoliticalFiscalSimulation(params),
    [params]
  );

  const electionSweep = useMemo(
    () => (activeTab === "sensitivity" ? buildElectionRuleSweep(params) : []),
    [activeTab, params]
  );

  const transferSweep = useMemo(
    () =>
      activeTab === "sensitivity" ? buildTransferTransparencySweep(params) : [],
    [activeTab, params]
  );

  const decenSweep = useMemo(
    () =>
      activeTab === "sensitivity"
        ? buildDecentralizationTradeoffSweep(params)
        : [],
    [activeTab, params]
  );

  const globalBenchmarks = useMemo(() => {
    return POLITICAL_CASE_STUDIES.map((cs) => ({
      cs,
      sim: runPoliticalFiscalSimulation(cs.defaultParams),
    }));
  }, []);

  const handleSelectCase = (id: string) => {
    const next = POLITICAL_CASE_STUDIES.find((c) => c.id === id);
    if (!next) return;
    setSelectedCaseId(id);
    setParams({ ...next.defaultParams });
    setStatusNotice({
      text: `Studi kasus ${next.shortLabel} aktif (${next.categoryTag}).`,
      tone: "info",
    });
  };

  const handleApplyPreset = (presetId: string) => {
    const preset = POLITICAL_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setParams((prev) => ({ ...prev, ...preset.params }));
    setStatusNotice({
      text: `Prasetel "${preset.label}" diterapkan ke simulasi ekonomi politik.`,
      tone: "info",
    });
  };

  const handleReset = () => {
    setSelectedCaseId(POLITICAL_CASE_STUDIES[0].id);
    setParams({ ...DEFAULT_POLITICAL_PARAMS });
    setStatusNotice({
      text: "Parameter dikembalikan ke basis Otonomi Daerah & Pilkada Indonesia.",
      tone: "info",
    });
  };

  const handleLoadCase = (cs: PoliticalCaseStudy) => {
    setSelectedCaseId(cs.id);
    setParams({ ...cs.defaultParams });
    setActiveTab("political");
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
    const next = savePoliticalScenario(trimmed, activeCase, params, result);
    setSavedScenarios(next);
    setScenarioName("");
    setStatusNotice({
      text: `Skenario "${trimmed}" tersimpan (${next.length}/6 slot terisi).`,
      tone: "info",
    });
  };

  const handleLoadScenario = (sc: SavedPoliticalScenario) => {
    setSelectedCaseId(sc.caseId);
    setParams({ ...sc.params });
    setActiveTab("political");
    setStatusNotice({
      text: `Skenario "${sc.name}" dimuat kembali ke Sandbox.`,
      tone: "info",
    });
  };

  // Tab 1 Chart A: 16-Quarter Electoral Deficit, Demand Inflation & Public Service
  const cycleChartOption = useMemo<echarts.EChartsCoreOption>(() => {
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
          name: "Defisit & Inflasi (% PDB/%)",
          min: 0,
          nameTextStyle: { fontSize: 10, color: "#E3120B" },
          splitLine: { lineStyle: { color: "#EDE9E0" } },
          axisLabel: { fontSize: 10, color: "#59554E" },
        },
        {
          type: "value",
          name: "Layanan Publik (Idx)",
          min: 85,
          nameTextStyle: { fontSize: 10, color: "#006BA2" },
          splitLine: { show: false },
          axisLabel: { fontSize: 10, color: "#59554E" },
        },
      ],
      series: [
        {
          name: "Defisit Fiskal Konsolidasi (% PDB)",
          type: "bar",
          yAxisIndex: 0,
          barMaxWidth: 14,
          data: result.timeline.map((d) => d.fiscalDeficitPctGdp),
          itemStyle: { color: "rgba(227, 18, 11, 0.72)" },
        },
        {
          name: "Tambahan Inflasi Permintaan (%)",
          type: "line",
          yAxisIndex: 0,
          symbolSize: 5,
          data: result.timeline.map((d) => d.demandInflationAddPct),
          lineStyle: { color: "#B45309", width: 2.2 },
          itemStyle: { color: "#B45309" },
        },
        {
          name: "Indeks Kualitas Layanan Publik",
          type: "line",
          yAxisIndex: 1,
          symbolSize: 6,
          data: result.timeline.map((d) => d.publicServiceIdx),
          lineStyle: { color: "#006BA2", width: 2.5 },
          itemStyle: { color: "#006BA2" },
        },
      ],
    };
  }, [result]);

  // Tab 1 Chart B: Populist vs Capital Spending Composition Across 16 Quarters
  const compositionChartOption = useMemo<echarts.EChartsCoreOption>(() => {
    const labels = result.timeline.map((d) => d.label);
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
        axisLabel: { fontSize: 10, color: "#59554E" },
      },
      yAxis: {
        type: "value",
        name: "Porsi Belanja (%)",
        nameTextStyle: { fontSize: 10, color: "#59554E" },
        splitLine: { lineStyle: { color: "#EDE9E0" } },
        axisLabel: { fontSize: 10, color: "#59554E" },
      },
      series: [
        {
          name: "Belanja Populis & Pegawai Jangka Pendek (%)",
          type: "line",
          symbolSize: 5,
          data: result.timeline.map((d) => d.populistSpendSharePct),
          lineStyle: { color: "#E3120B", width: 2.3 },
          itemStyle: { color: "#E3120B" },
          areaStyle: { color: "rgba(227, 18, 11, 0.08)" },
        },
        {
          name: "Belanja Modal & Infrastruktur (%)",
          type: "line",
          symbolSize: 5,
          data: result.timeline.map((d) => d.capitalSpendSharePct),
          lineStyle: { color: "#146C43", width: 2.4 },
          itemStyle: { color: "#146C43" },
          areaStyle: { color: "rgba(20, 108, 67, 0.1)" },
        },
      ],
    };
  }, [result]);

  // Tab 1 Chart C: 3 Government Tiers Outcome (Pusat, Provinsi, Kab/Kota)
  const tiersChartOption = useMemo<echarts.EChartsCoreOption>(() => {
    const labels = result.tiers.map((t) => t.shortTier);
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
        name: "Indeks / Persen",
        nameTextStyle: { fontSize: 10, color: "#59554E" },
        splitLine: { lineStyle: { color: "#EDE9E0" } },
        axisLabel: { fontSize: 10, color: "#59554E" },
      },
      series: [
        {
          name: "Ketergantungan Transfer (%)",
          type: "bar",
          barMaxWidth: 20,
          data: result.tiers.map((t) => t.transferDependencePct),
          itemStyle: { color: "#B45309" },
        },
        {
          name: "Distorsi Flypaper (0-100)",
          type: "bar",
          barMaxWidth: 20,
          data: result.tiers.map((t) => t.flypaperDistortionIdx),
          itemStyle: { color: "#E3120B" },
        },
        {
          name: "Kualitas Layanan Publik",
          type: "line",
          symbolSize: 8,
          data: result.tiers.map((t) => t.serviceQualityIdx),
          lineStyle: { color: "#006BA2", width: 2.3 },
          itemStyle: { color: "#006BA2" },
        },
      ],
    };
  }, [result]);

  // Tab 2 Heatmap 1: Electoral Populist Impulse × Fiscal Rule Strictness
  const electionHeatmapOption = useMemo<echarts.EChartsCoreOption | null>(() => {
    if (electionSweep.length === 0) return null;
    const xCats = Array.from(
      new Set(electionSweep.map((c) => `${c.electoralPopulistImpulsePct}%`))
    );
    const yCats = Array.from(
      new Set(electionSweep.map((c) => `${c.fiscalRuleStrictnessPct}%`))
    );
    const imps = Array.from(
      new Set(electionSweep.map((c) => c.electoralPopulistImpulsePct))
    );
    const rules = Array.from(
      new Set(electionSweep.map((c) => c.fiscalRuleStrictnessPct))
    );

    const data = electionSweep.map((c) => [
      imps.indexOf(c.electoralPopulistImpulsePct),
      rules.indexOf(c.fiscalRuleStrictnessPct),
      electionMetric === "deficit"
        ? c.peakDeficitPctGdp
        : c.electoralInflationAddPct,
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
            electionMetric === "deficit"
              ? `Defisit Puncak: ${val.toFixed(2)}% PDB`
              : `Inflasi Permintaan Pemilu: +${val.toFixed(2)}%`;
          return `Dorongan Populis: ${xCats[xi]}<br/>Aturan Fiskal: ${yCats[yi]}<br/><b>${label}</b>`;
        },
      },
      xAxis: {
        type: "category",
        data: xCats,
        name: "Dorongan Populis Pemilu",
        nameLocation: "middle",
        nameGap: 26,
        nameTextStyle: { fontSize: 10, color: "#59554E" },
        axisLabel: { fontSize: 10, color: "#121212" },
      },
      yAxis: {
        type: "category",
        data: yCats,
        name: "Aturan Fiskal",
        nameTextStyle: { fontSize: 10, color: "#59554E" },
        axisLabel: { fontSize: 10, color: "#121212" },
      },
      visualMap: {
        min: electionMetric === "deficit" ? 1.5 : 0.2,
        max: electionMetric === "deficit" ? 6.5 : 4.0,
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
              return `${item.value[2].toFixed(2)}`;
            },
          },
          itemStyle: { borderColor: "#FFFFFF", borderWidth: 1.5 },
        },
      ],
    };
  }, [electionSweep, electionMetric]);

  // Tab 2 Heatmap 2: Decentralization Transfer × Budget Transparency
  const transferHeatmapOption = useMemo<echarts.EChartsCoreOption | null>(() => {
    if (transferSweep.length === 0) return null;
    const xCats = Array.from(
      new Set(transferSweep.map((c) => `${c.decentralizationTransferPct}%`))
    );
    const yCats = Array.from(
      new Set(transferSweep.map((c) => `${c.budgetTransparencyPct}%`))
    );
    const trs = Array.from(
      new Set(transferSweep.map((c) => c.decentralizationTransferPct))
    );
    const transps = Array.from(
      new Set(transferSweep.map((c) => c.budgetTransparencyPct))
    );

    const data = transferSweep.map((c) => [
      trs.indexOf(c.decentralizationTransferPct),
      transps.indexOf(c.budgetTransparencyPct),
      transferMetric === "service"
        ? c.endingPublicServiceIdx
        : c.flypaperDistortionIdx,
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
            transferMetric === "service"
              ? `Layanan Publik: ${val.toFixed(1)}`
              : `Distorsi Flypaper: ${val.toFixed(1)}/100`;
          return `Transfer DAU/DAK: ${xCats[xi]}<br/>Transparansi Audit: ${yCats[yi]}<br/><b>${label}</b>`;
        },
      },
      xAxis: {
        type: "category",
        data: xCats,
        name: "Transfer ke Daerah (% APBN)",
        nameLocation: "middle",
        nameGap: 26,
        nameTextStyle: { fontSize: 10, color: "#59554E" },
        axisLabel: { fontSize: 10, color: "#121212" },
      },
      yAxis: {
        type: "category",
        data: yCats,
        name: "Transparansi",
        nameTextStyle: { fontSize: 10, color: "#59554E" },
        axisLabel: { fontSize: 10, color: "#121212" },
      },
      visualMap: {
        min: transferMetric === "service" ? 95 : 15,
        max: transferMetric === "service" ? 132 : 70,
        calculable: false,
        orient: "horizontal",
        left: "center",
        bottom: 2,
        itemHeight: 90,
        itemWidth: 10,
        textStyle: { fontSize: 10, color: "#59554E" },
        inRange:
          transferMetric === "service"
            ? { color: ["#E3120B", "#F3EFE7", "#146C43"] }
            : { color: ["#146C43", "#F3EFE7", "#E3120B"] },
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
              return `${item.value[2].toFixed(1)}`;
            },
          },
          itemStyle: { borderColor: "#FFFFFF", borderWidth: 1.5 },
        },
      ],
    };
  }, [transferSweep, transferMetric]);

  // Tab 2 Curve 3: Decentralization Trade-Off Curve
  const decenCurveOption = useMemo<echarts.EChartsCoreOption | null>(() => {
    if (decenSweep.length === 0) return null;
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
        data: decenSweep.map((p) => `${p.decentralizationTransferPct}%`),
        axisLabel: { fontSize: 10, color: "#121212" },
      },
      yAxis: [
        {
          type: "value",
          name: "Layanan Publik & Efisiensi",
          nameTextStyle: { fontSize: 10, color: "#006BA2" },
          splitLine: { lineStyle: { color: "#EDE9E0" } },
          axisLabel: { fontSize: 10, color: "#59554E" },
        },
        {
          type: "value",
          name: "Flypaper (0-100)",
          nameTextStyle: { fontSize: 10, color: "#E3120B" },
          splitLine: { show: false },
          axisLabel: { fontSize: 10, color: "#59554E" },
        },
      ],
      series: [
        {
          name: "Indeks Layanan Publik",
          type: "line",
          yAxisIndex: 0,
          symbolSize: 7,
          data: decenSweep.map((p) => p.endingPublicServiceIdx),
          lineStyle: { color: "#006BA2", width: 2.4 },
          itemStyle: { color: "#006BA2" },
        },
        {
          name: "Skor Efisiensi Belanja (0-100)",
          type: "bar",
          yAxisIndex: 0,
          barMaxWidth: 18,
          data: decenSweep.map((p) => p.spendingEfficiencyScore),
          itemStyle: { color: "rgba(20, 108, 67, 0.28)" },
        },
        {
          name: "Distorsi Flypaper Effect",
          type: "line",
          yAxisIndex: 1,
          symbolSize: 6,
          data: decenSweep.map((p) => p.flypaperDistortionIdx),
          lineStyle: { color: "#E3120B", width: 2.2 },
          itemStyle: { color: "#E3120B" },
        },
      ],
    };
  }, [decenSweep]);

  // Tab 3 Chart: Cross-Country Political Economy Comparison
  const globalComparisonOption = useMemo<echarts.EChartsCoreOption>(() => {
    const labels = globalBenchmarks.map((b) => b.cs.shortLabel);
    if (globalMode === "deficit_service") {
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
            name: "Defisit Puncak (% PDB)",
            nameTextStyle: { fontSize: 10, color: "#E3120B" },
            splitLine: { lineStyle: { color: "#EDE9E0" } },
            axisLabel: { fontSize: 10, color: "#59554E" },
          },
          {
            type: "value",
            name: "Layanan Publik (Idx)",
            min: 90,
            nameTextStyle: { fontSize: 10, color: "#006BA2" },
            splitLine: { show: false },
            axisLabel: { fontSize: 10, color: "#59554E" },
          },
        ],
        series: [
          {
            name: "Defisit Puncak (% PDB)",
            type: "bar",
            yAxisIndex: 0,
            barMaxWidth: 20,
            data: globalBenchmarks.map((b) => b.sim.peakDeficitPctGdp),
            itemStyle: { color: "#E3120B" },
          },
          {
            name: "Indeks Layanan Publik",
            type: "line",
            yAxisIndex: 1,
            symbolSize: 8,
            data: globalBenchmarks.map((b) => b.sim.endingPublicServiceIdx),
            lineStyle: { color: "#006BA2", width: 2.3 },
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
          name: "Distorsi Flypaper (0-100)",
          nameTextStyle: { fontSize: 10, color: "#B45309" },
          splitLine: { lineStyle: { color: "#EDE9E0" } },
          axisLabel: { fontSize: 10, color: "#59554E" },
        },
        {
          type: "value",
          name: "Skor Tata Kelola (0-100)",
          nameTextStyle: { fontSize: 10, color: "#146C43" },
          splitLine: { show: false },
          axisLabel: { fontSize: 10, color: "#59554E" },
        },
      ],
      series: [
        {
          name: "Distorsi Flypaper Effect",
          type: "bar",
          yAxisIndex: 0,
          barMaxWidth: 20,
          data: globalBenchmarks.map((b) => b.sim.flypaperDistortionIdx),
          itemStyle: { color: "#B45309" },
        },
        {
          name: "Skor Tata Kelola Fiskal",
          type: "line",
          yAxisIndex: 1,
          symbolSize: 8,
          data: globalBenchmarks.map((b) => b.sim.governanceScore),
          lineStyle: { color: "#146C43", width: 2.3 },
          itemStyle: { color: "#146C43" },
        },
      ],
    };
  }, [globalBenchmarks, globalMode]);

  return (
    <section
      id="political-fiscal-simulator"
      className="rounded-md border border-[#D6D1C7] bg-[#FAF8F5] p-5 space-y-5"
    >
      {/* Header Row */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E6E2DA] pb-4">
        <div className="max-w-3xl space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium text-[#59554E]">
            <span>Makro &amp; Kebijakan</span>
            <span aria-hidden="true">·</span>
            <span>Siklus Politik Nordhaus–Rogoff &amp; Desentralisasi Tiebout–Oates</span>
            <span aria-hidden="true">·</span>
            <span
              className="font-semibold"
              style={{ color: statusColor(result.status) }}
            >
              {result.status}
            </span>
          </div>
          <h2 className="font-serif text-xl font-bold text-[#121212]">
            Simulator Ekonomi Politik, Siklus Pemilu &amp; Desentralisasi Fiskal
          </h2>
          <p className="text-xs leading-relaxed text-[#59554E]">
            Uji bagaimana dorongan belanja populis menjelang pemilu, porsi
            transfer DAU/DAK, aturan batas defisit 3% PDB, risiko{" "}
            <em>bailout</em> daerah, dan transparansi audit menentukan kualitas
            layanan publik serta stabilitas fiskal selama siklus 16 kuartal.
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

      {/* Top 4 KPI Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          title="Lonjakan Defisit Pemilu"
          value={`${result.peakDeficitPctGdp.toFixed(2)}% PDB`}
          deltaText={`Ayunan pemilu: +${result.electoralDeficitSwingPct.toFixed(2)}%`}
          deltaTone={
            result.peakDeficitPctGdp <= 3.0
              ? "positive"
              : result.peakDeficitPctGdp >= 4.5
              ? "negative"
              : "neutral"
          }
          meta={[
            `Rata-rata 16Q: ${result.avgDeficitPctGdp.toFixed(2)}% PDB`,
            `Inflasi pemilu: +${result.electoralInflationAddPct.toFixed(2)}%`,
          ]}
        />
        <KpiCard
          title="Layanan Publik & Belanja Modal"
          value={`${result.endingPublicServiceIdx.toFixed(1)} idx`}
          deltaText={`Porsi modal rata-rata: ${result.capitalSpendAvgPct.toFixed(1)}%`}
          deltaTone={
            result.endingPublicServiceIdx >= 112 ? "positive" : "neutral"
          }
          meta={[
            `Puncak populis: ${result.populistSpendPeakPct.toFixed(1)}%`,
            `Mandat modal: ${params.capitalFloorMandatePct}%`,
          ]}
        />
        <KpiCard
          title="Efek Flypaper & Efisiensi"
          value={`${result.flypaperDistortionIdx.toFixed(1)}/100`}
          deltaText={`Efisiensi belanja: ${result.spendingEfficiencyScore.toFixed(1)}/100`}
          deltaTone={
            result.flypaperDistortionIdx <= 35
              ? "positive"
              : result.flypaperDistortionIdx >= 60
              ? "negative"
              : "neutral"
          }
          meta={[
            `Transfer daerah: ${params.decentralizationTransferPct}%`,
            `Otonomi PAD: ${params.localTaxAutonomyPct}%`,
          ]}
        />
        <KpiCard
          title="Skor Tata Kelola & Status"
          value={`${result.governanceScore.toFixed(1)}/100`}
          deltaText={result.status}
          deltaTone={statusTone(result.status)}
          meta={[
            `Aturan defisit: ${params.fiscalRuleStrictnessPct}%`,
            `Transparansi: ${params.budgetTransparencyPct}%`,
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
          <div className="space-y-1.5">
            <label
              htmlFor="pol-case-select"
              className="flex items-center gap-1.5 text-xs font-semibold text-[#121212]"
            >
              <Globe className="h-3.5 w-3.5 text-[#006BA2]" aria-hidden="true" />
              Skenario Empiris (RI &amp; Global)
            </label>
            <select
              id="pol-case-select"
              value={selectedCaseId}
              onChange={(e) => handleSelectCase(e.target.value)}
              className="w-full rounded border border-[#D6D1C7] bg-[#FAF8F5] px-2.5 py-2 text-xs font-medium text-[#121212] focus:border-[#006BA2] focus:outline-none"
            >
              {POLITICAL_CASE_STUDIES.map((cs) => (
                <option key={cs.id} value={cs.id}>
                  {cs.episode} ({cs.periodLabel})
                </option>
              ))}
            </select>
            <p className="text-[11px] leading-relaxed text-[#59554E]">
              {activeCase.subtitleId}
            </p>
          </div>

          <div className="space-y-1.5 border-t border-[#EDE9E0] pt-3">
            <span className="text-[11px] font-semibold text-[#3F3D39]">
              Prasetel Cepat Kebijakan
            </span>
            <div className="grid grid-cols-2 gap-1.5">
              {POLITICAL_PRESETS.map((preset) => (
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
              Parameter Politik &amp; Fiskal (10 Kendali)
            </div>

            <SliderControl
              id="pol-populist"
              label="Dorongan Belanja Populis Pemilu"
              valueDisplay={`${params.electoralPopulistImpulsePct}%`}
              value={params.electoralPopulistImpulsePct}
              min={0}
              max={40}
              step={1}
              onChange={(v) =>
                setParams((p) => ({ ...p, electoralPopulistImpulsePct: v }))
              }
            />
            <SliderControl
              id="pol-transfer"
              label="Transfer Pusat ke Daerah (DAU/DAK)"
              valueDisplay={`${params.decentralizationTransferPct}%`}
              value={params.decentralizationTransferPct}
              min={5}
              max={60}
              step={1}
              onChange={(v) =>
                setParams((p) => ({ ...p, decentralizationTransferPct: v }))
              }
            />
            <SliderControl
              id="pol-pad"
              label="Otonomi Pajak Daerah (PAD)"
              valueDisplay={`${params.localTaxAutonomyPct}%`}
              value={params.localTaxAutonomyPct}
              min={5}
              max={75}
              step={1}
              onChange={(v) =>
                setParams((p) => ({ ...p, localTaxAutonomyPct: v }))
              }
            />
            <SliderControl
              id="pol-rule"
              label="Ketegasan Aturan Batas Defisit"
              valueDisplay={`${params.fiscalRuleStrictnessPct}%`}
              value={params.fiscalRuleStrictnessPct}
              min={10}
              max={95}
              step={1}
              onChange={(v) =>
                setParams((p) => ({ ...p, fiscalRuleStrictnessPct: v }))
              }
            />
            <SliderControl
              id="pol-transp"
              label="Transparansi Anggaran & Audit"
              valueDisplay={`${params.budgetTransparencyPct}%`}
              value={params.budgetTransparencyPct}
              min={15}
              max={95}
              step={1}
              onChange={(v) =>
                setParams((p) => ({ ...p, budgetTransparencyPct: v }))
              }
            />
            <SliderControl
              id="pol-council"
              label="Independensi Dewan Fiskal & BI"
              valueDisplay={`${params.fiscalCouncilIndependencePct}%`}
              value={params.fiscalCouncilIndependencePct}
              min={10}
              max={95}
              step={1}
              onChange={(v) =>
                setParams((p) => ({ ...p, fiscalCouncilIndependencePct: v }))
              }
            />
            <SliderControl
              id="pol-frag"
              label="Fragmentasi Koalisi Parlemen"
              valueDisplay={`${params.coalitionFragmentationIdx} blok`}
              value={params.coalitionFragmentationIdx}
              min={1}
              max={8}
              step={1}
              onChange={(v) =>
                setParams((p) => ({ ...p, coalitionFragmentationIdx: v }))
              }
            />
            <SliderControl
              id="pol-bailout"
              label="Ekspektasi Bailout Utang Daerah"
              valueDisplay={`${params.subnationalBailoutRiskPct}%`}
              value={params.subnationalBailoutRiskPct}
              min={0}
              max={85}
              step={2}
              onChange={(v) =>
                setParams((p) => ({ ...p, subnationalBailoutRiskPct: v }))
              }
            />
            <SliderControl
              id="pol-capacity"
              label="Kapasitas Birokrasi & e-Budgeting"
              valueDisplay={`${params.bureaucracyCapacityPct}%`}
              value={params.bureaucracyCapacityPct}
              min={20}
              max={95}
              step={2}
              onChange={(v) =>
                setParams((p) => ({ ...p, bureaucracyCapacityPct: v }))
              }
            />
            <SliderControl
              id="pol-capfloor"
              label="Mandat Belanja Modal Infrastruktur"
              valueDisplay={`${params.capitalFloorMandatePct}%`}
              value={params.capitalFloorMandatePct}
              min={10}
              max={55}
              step={1}
              onChange={(v) =>
                setParams((p) => ({ ...p, capitalFloorMandatePct: v }))
              }
            />
          </div>

          <div className="space-y-2 border-t border-[#EDE9E0] pt-3">
            <label
              htmlFor="pol-save-name"
              className="flex items-center gap-1.5 text-xs font-semibold text-[#121212]"
            >
              <Bookmark className="h-3.5 w-3.5 text-[#006BA2]" aria-hidden="true" />
              Simpan Skenario (Maks 6)
            </label>
            <div className="flex gap-2">
              <input
                id="pol-save-name"
                type="text"
                value={scenarioName}
                onChange={(e) => setScenarioName(e.target.value)}
                placeholder="Mis. UU HKPD + Audit 85%"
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
          <div
            role="tablist"
            aria-label="Tab analisis simulator ekonomi politik"
            className="flex flex-wrap items-center gap-1.5 rounded border border-[#D6D1C7] bg-white p-1.5"
          >
            {(
              [
                {
                  id: "political",
                  label: "Siklus 16Q & Pusat–Daerah",
                  icon: Activity,
                },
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

          {/* TAB 1: 16-Quarter Electoral Cycle & Tier Outcomes */}
          {activeTab === "political" && (
            <div className="space-y-4">
              <div className="rounded border border-[#D6D1C7] bg-white">
                <ChartContainer
                  title="Siklus Anggaran Pemilu 16 Kuartal: Defisit, Inflasi & Layanan Publik"
                  subtitle="K9–K13 mencerminkan periode tahun politik menjelang pemilu yang berpotensi menekan defisit apabila aturan fiskal lemah."
                  option={cycleChartOption}
                  height={280}
                  embedded
                  enableZoom
                />
              </div>

              <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
                <div className="rounded border border-[#D6D1C7] bg-white">
                  <ChartContainer
                    title="Belanja Populis vs Belanja Modal Infrastruktur"
                    subtitle="Crowding-out investasi jangka panjang terjadi saat belanja populis pra-pemilu tidak dibatasi mandat modal."
                    option={compositionChartOption}
                    height={250}
                    embedded
                  />
                </div>
                <div className="rounded border border-[#D6D1C7] bg-white">
                  <ChartContainer
                    title="Dampak Fiskal per Tingkatan Pemerintahan"
                    subtitle="Perbandingan ketergantungan transfer, efek flypaper, dan kualitas layanan antara Pusat, Provinsi, dan Kab/Kota."
                    option={tiersChartOption}
                    height={250}
                    embedded
                  />
                </div>
              </div>

              <div className="rounded border border-[#D6D1C7] bg-white p-4 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-[#121212]">
                    Diagnosis Ekonomi Politik &amp; Akuntabilitas Fiskal
                  </span>
                  <span
                    className="font-mono-tabular font-semibold"
                    style={{ color: statusColor(result.status) }}
                  >
                    {result.status}
                  </span>
                </div>
                <p className="text-xs leading-relaxed text-[#3F3D39]">
                  {result.narrativeId}
                </p>
              </div>
            </div>
          )}

          {/* TAB 2: Sensitivity 2D Heatmaps & Decentralization Curve */}
          {activeTab === "sensitivity" && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
                <div className="rounded border border-[#D6D1C7] bg-white">
                  <ChartContainer
                    title="Peta Sensitivitas: Populis Pemilu × Aturan Fiskal"
                    subtitle="Seberapa jauh aturan batas defisit mampu meredam ayunan fiskal dan tekanan inflasi tahun politik."
                    option={electionHeatmapOption}
                    height={290}
                    embedded
                    rightSlot={
                      <div className="flex rounded border border-[#D6D1C7] bg-[#FAF8F5] p-0.5 text-[10px]">
                        <button
                          type="button"
                          onClick={() => setElectionMetric("deficit")}
                          className={`rounded px-2 py-0.5 font-medium ${
                            electionMetric === "deficit"
                              ? "bg-[#121212] text-white"
                              : "text-[#59554E]"
                          }`}
                        >
                          Defisit Puncak
                        </button>
                        <button
                          type="button"
                          onClick={() => setElectionMetric("inflation")}
                          className={`rounded px-2 py-0.5 font-medium ${
                            electionMetric === "inflation"
                              ? "bg-[#121212] text-white"
                              : "text-[#59554E]"
                          }`}
                        >
                          Inflasi Pemilu
                        </button>
                      </div>
                    }
                  />
                </div>

                <div className="rounded border border-[#D6D1C7] bg-white">
                  <ChartContainer
                    title="Peta Sensitivitas: Transfer Daerah × Transparansi"
                    subtitle="Menunjukkan bahwa transfer DAU/DAK hanya efektif menaikkan layanan bila disertai audit dan transparansi tinggi."
                    option={transferHeatmapOption}
                    height={290}
                    embedded
                    rightSlot={
                      <div className="flex rounded border border-[#D6D1C7] bg-[#FAF8F5] p-0.5 text-[10px]">
                        <button
                          type="button"
                          onClick={() => setTransferMetric("service")}
                          className={`rounded px-2 py-0.5 font-medium ${
                            transferMetric === "service"
                              ? "bg-[#121212] text-white"
                              : "text-[#59554E]"
                          }`}
                        >
                          Layanan Publik
                        </button>
                        <button
                          type="button"
                          onClick={() => setTransferMetric("flypaper")}
                          className={`rounded px-2 py-0.5 font-medium ${
                            transferMetric === "flypaper"
                              ? "bg-[#121212] text-white"
                              : "text-[#59554E]"
                          }`}
                        >
                          Flypaper Effect
                        </button>
                      </div>
                    }
                  />
                </div>
              </div>

              <div className="rounded border border-[#D6D1C7] bg-white">
                <ChartContainer
                  title="Kurva Trade-Off Desentralisasi Fiskal (Transfer 5%–60% APBN)"
                  subtitle="Desentralisasi moderat mendekatkan anggaran ke kebutuhan warga, namun transfer ekstrem tanpa PAD memperbesar efek flypaper."
                  option={decenCurveOption}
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
                  title="Perbandingan Tata Kelola Fiskal: Indonesia vs Benchmark Global"
                  subtitle="Evaluasi lintas institusi berdasarkan defisit puncak pemilu, layanan publik, distorsi flypaper, dan skor tata kelola."
                  option={globalComparisonOption}
                  height={270}
                  embedded
                  rightSlot={
                    <div className="flex rounded border border-[#D6D1C7] bg-[#FAF8F5] p-0.5 text-[10px]">
                      <button
                        type="button"
                        onClick={() => setGlobalMode("deficit_service")}
                        className={`rounded px-2 py-0.5 font-medium ${
                          globalMode === "deficit_service"
                            ? "bg-[#121212] text-white"
                            : "text-[#59554E]"
                        }`}
                      >
                        Defisit &amp; Layanan
                      </button>
                      <button
                        type="button"
                        onClick={() => setGlobalMode("flypaper_gov")}
                        className={`rounded px-2 py-0.5 font-medium ${
                          globalMode === "flypaper_gov"
                            ? "bg-[#121212] text-white"
                            : "text-[#59554E]"
                        }`}
                      >
                        Flypaper &amp; Skor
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
                        isActive ? "border-[#006BA2]" : "border-[#D6D1C7]"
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
                              Defisit Puncak
                            </div>
                            <div className="font-semibold text-[#E3120B]">
                              {sim.peakDeficitPctGdp.toFixed(2)}%
                            </div>
                          </div>
                          <div>
                            <div className="text-[10px] text-[#787268]">
                              Layanan Publik
                            </div>
                            <div className="font-semibold text-[#006BA2]">
                              {sim.endingPublicServiceIdx.toFixed(1)}
                            </div>
                          </div>
                          <div>
                            <div className="text-[10px] text-[#787268]">
                              Flypaper
                            </div>
                            <div className="font-semibold text-[#B45309]">
                              {sim.flypaperDistortionIdx.toFixed(1)}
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

          {/* TAB 4: Saved Scenarios */}
          {activeTab === "scenarios" && (
            <div className="rounded border border-[#D6D1C7] bg-white p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EDE9E0] pb-2.5">
                <div>
                  <h3 className="font-serif text-sm font-bold text-[#121212]">
                    Perbandingan Skenario Ekonomi Politik Tersimpan
                  </h3>
                  <p className="text-[11px] text-[#59554E]">
                    Tersimpan lokal di peramban (maksimal 6 skenario terbaru).
                  </p>
                </div>
                {savedScenarios.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setSavedScenarios(clearPoliticalScenarios());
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
                        <th className="py-2 pr-3">Defisit Puncak</th>
                        <th className="py-2 pr-3">Layanan Publik</th>
                        <th className="py-2 pr-3">Flypaper</th>
                        <th className="py-2 pr-3">Tata Kelola</th>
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
                            {sc.peakDeficitPctGdp.toFixed(2)}%
                          </td>
                          <td className="py-2 pr-3 text-[#006BA2]">
                            {sc.endingPublicServiceIdx.toFixed(1)}
                          </td>
                          <td className="py-2 pr-3 text-[#B45309]">
                            {sc.flypaperDistortionIdx.toFixed(1)}
                          </td>
                          <td className="py-2 pr-3 text-[#146C43]">
                            {sc.governanceScore.toFixed(1)}
                          </td>
                          <td
                            className="py-2 pr-3 font-sans text-[11px] font-semibold"
                            style={{ color: statusColor(sc.status) }}
                          >
                            {sc.status}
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
                                  setSavedScenarios(
                                    deletePoliticalScenario(sc.id)
                                  )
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
