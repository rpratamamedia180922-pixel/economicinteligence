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
  DEFAULT_SUPPLY_CHAIN_PARAMS,
  SUPPLY_CHAIN_CASE_STUDIES,
  SUPPLY_CHAIN_PRESETS,
  SavedSupplyChainScenario,
  SupplyChainCaseStudy,
  SupplyChainParams,
  SupplyChainResilienceStatus,
  buildRestrictionElasticitySweep,
  buildTariffSweep,
  buildTkdnTechSweep,
  clearSupplyChainScenarios,
  deleteSupplyChainScenario,
  loadSavedSupplyChainScenarios,
  runSupplyChainSimulation,
  saveSupplyChainScenario,
} from "../engines/supplyChainDownstreamEngine";

type SupplyTab = "gvc" | "sensitivity" | "cases" | "scenarios";
type RestrictionMetric = "dva" | "bottleneck";
type TkdnMetric = "cost" | "trade";
type GlobalMode = "dva_mult" | "risk_cost";

function resilienceColor(status: SupplyChainResilienceStatus): string {
  if (status === "Tangguh") return "#146C43";
  if (status === "Waspada") return "#006BA2";
  if (status === "Rentan") return "#B45309";
  return "#E3120B";
}

function resilienceTone(
  status: SupplyChainResilienceStatus
): "positive" | "negative" | "neutral" {
  if (status === "Tangguh") return "positive";
  if (status === "Disrupsi Kritis") return "negative";
  return "neutral";
}

export function SupplyChainDownstreamSimulator() {
  const [activeTab, setActiveTab] = useState<SupplyTab>("gvc");
  const [selectedCaseId, setSelectedCaseId] = useState<string>(
    SUPPLY_CHAIN_CASE_STUDIES[0].id
  );
  const [params, setParams] = useState<SupplyChainParams>({
    ...DEFAULT_SUPPLY_CHAIN_PARAMS,
  });
  const [restrictionMetric, setRestrictionMetric] =
    useState<RestrictionMetric>("dva");
  const [tkdnMetric, setTkdnMetric] = useState<TkdnMetric>("cost");
  const [globalMode, setGlobalMode] = useState<GlobalMode>("dva_mult");
  const [savedScenarios, setSavedScenarios] = useState<
    SavedSupplyChainScenario[]
  >(() => loadSavedSupplyChainScenarios());
  const [scenarioName, setScenarioName] = useState<string>("");
  const [statusNotice, setStatusNotice] = useState<{
    text: string;
    tone: "info" | "warn";
  } | null>(null);

  const activeCase =
    SUPPLY_CHAIN_CASE_STUDIES.find((c) => c.id === selectedCaseId) ??
    SUPPLY_CHAIN_CASE_STUDIES[0];

  const result = useMemo(() => runSupplyChainSimulation(params), [params]);

  // Lazy sensitivity datasets computed only on Tab 2
  const reSweep = useMemo(
    () =>
      activeTab === "sensitivity"
        ? buildRestrictionElasticitySweep(params)
        : [],
    [activeTab, params]
  );

  const ttSweep = useMemo(
    () => (activeTab === "sensitivity" ? buildTkdnTechSweep(params) : []),
    [activeTab, params]
  );

  const tariffSweep = useMemo(
    () => (activeTab === "sensitivity" ? buildTariffSweep(params) : []),
    [activeTab, params]
  );

  // Benchmarks for Tab 3
  const globalBenchmarks = useMemo(() => {
    return SUPPLY_CHAIN_CASE_STUDIES.map((cs) => ({
      cs,
      sim: runSupplyChainSimulation(cs.defaultParams),
    }));
  }, []);

  const handleSelectCase = (id: string) => {
    const next = SUPPLY_CHAIN_CASE_STUDIES.find((c) => c.id === id);
    if (!next) return;
    setSelectedCaseId(id);
    setParams({ ...next.defaultParams });
    setStatusNotice({
      text: `Studi kasus ${next.shortLabel} aktif (${next.categoryTag}).`,
      tone: "info",
    });
  };

  const handleApplyPreset = (presetId: string) => {
    const preset = SUPPLY_CHAIN_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setParams((prev) => ({ ...prev, ...preset.params }));
    setStatusNotice({
      text: `Preset "${preset.label}" diterapkan ke model Input–Output.`,
      tone: "info",
    });
  };

  const handleReset = () => {
    setSelectedCaseId(SUPPLY_CHAIN_CASE_STUDIES[0].id);
    setParams({ ...DEFAULT_SUPPLY_CHAIN_PARAMS });
    setStatusNotice({
      text: "Parameter dikembalikan ke basis Hilirisasi Nikel & EV Indonesia.",
      tone: "info",
    });
  };

  const handleLoadCase = (cs: SupplyChainCaseStudy) => {
    setSelectedCaseId(cs.id);
    setParams({ ...cs.defaultParams });
    setActiveTab("gvc");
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
    const next = saveSupplyChainScenario(trimmed, activeCase, params, result);
    setSavedScenarios(next);
    setScenarioName("");
    setStatusNotice({
      text: `Skenario "${trimmed}" tersimpan (${next.length}/6 slot terisi).`,
      tone: "info",
    });
  };

  const handleLoadScenario = (sc: SavedSupplyChainScenario) => {
    setSelectedCaseId(sc.caseId);
    setParams({ ...sc.params });
    setActiveTab("gvc");
    setStatusNotice({
      text: `Skenario "${sc.name}" dimuat kembali ke Sandbox.`,
      tone: "info",
    });
  };

  // Tab 1 Chart A: GVC Smile Curve & DVA vs FVA Decomposition
  const smileChartOption = useMemo<echarts.EChartsCoreOption>(() => {
    const stages = result.smileStages.map((s) => s.shortStage);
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
        data: stages,
        axisLabel: { fontSize: 10, color: "#121212" },
      },
      yAxis: [
        {
          type: "value",
          name: "Porsi Nilai Tambah (%)",
          nameTextStyle: { fontSize: 10, color: "#59554E" },
          min: 0,
          max: 100,
          splitLine: { lineStyle: { color: "#EDE9E0" } },
          axisLabel: { fontSize: 10, color: "#59554E" },
        },
        {
          type: "value",
          name: "Indeks Smile Curve",
          nameTextStyle: { fontSize: 10, color: "#B45309" },
          min: 0,
          max: 130,
          splitLine: { show: false },
          axisLabel: { fontSize: 10, color: "#59554E" },
        },
      ],
      series: [
        {
          name: "DVA Domestik (%)",
          type: "bar",
          stack: "va",
          barMaxWidth: 28,
          data: result.smileStages.map((s) => s.policyDvaSharePct),
          itemStyle: { color: "#006BA2" },
        },
        {
          name: "FVA Impor / Asing (%)",
          type: "bar",
          stack: "va",
          barMaxWidth: 28,
          data: result.smileStages.map((s) => s.policyFvaSharePct),
          itemStyle: { color: "#D6D1C7" },
        },
        {
          name: "Smile Curve Hilirisasi",
          type: "line",
          yAxisIndex: 1,
          smooth: true,
          symbolSize: 7,
          data: result.smileStages.map((s) => s.smileValueIndex),
          lineStyle: { color: "#146C43", width: 2.5 },
          itemStyle: { color: "#146C43" },
        },
        {
          name: "Smile Curve Basis Mentah",
          type: "line",
          yAxisIndex: 1,
          smooth: true,
          symbol: "none",
          data: result.smileStages.map((s) => s.baselineValueIndex),
          lineStyle: { color: "#B45309", width: 1.8, type: "dashed" },
        },
      ],
    };
  }, [result]);

  // Tab 1 Chart B: 24-Quarter Shock Transmission & Smelter Capacity Build-Out
  const transmissionChartOption = useMemo<echarts.EChartsCoreOption>(() => {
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
          name: "Indeks Output & Ekspor (Basis=100)",
          nameTextStyle: { fontSize: 10, color: "#59554E" },
          splitLine: { lineStyle: { color: "#EDE9E0" } },
          axisLabel: { fontSize: 10, color: "#59554E" },
        },
        {
          type: "value",
          name: "Risiko Bottleneck (0–100)",
          nameTextStyle: { fontSize: 10, color: "#E3120B" },
          min: 0,
          max: 100,
          splitLine: { show: false },
          axisLabel: { fontSize: 10, color: "#59554E" },
        },
      ],
      series: [
        {
          name: "Output Hilir / Smelter (Indeks)",
          type: "line",
          smooth: true,
          symbol: "none",
          data: result.timeline.map((d) => d.downstreamOutputIdx),
          lineStyle: { color: "#146C43", width: 2.5 },
        },
        {
          name: "Ekspor Bernilai Tambah (J-Curve)",
          type: "line",
          smooth: true,
          symbol: "none",
          data: result.timeline.map((d) => d.netValueAddedExportIdx),
          lineStyle: { color: "#006BA2", width: 2.2 },
          areaStyle: { color: "rgba(0, 107, 162, 0.08)" },
        },
        {
          name: "Output Bahan Mentah Hulu",
          type: "line",
          smooth: true,
          symbol: "none",
          data: result.timeline.map((d) => d.upstreamOutputIdx),
          lineStyle: { color: "#9C968B", width: 1.8, type: "dashed" },
        },
        {
          name: "Indeks Bottleneck",
          type: "line",
          yAxisIndex: 1,
          smooth: true,
          symbol: "none",
          data: result.timeline.map((d) => d.bottleneckIndex),
          lineStyle: { color: "#E3120B", width: 2, type: "dotted" },
        },
      ],
    };
  }, [result]);

  // Tab 2 Heatmap 1: Export Restriction × Substitution Elasticity
  const restrictionHeatmapOption = useMemo<echarts.EChartsCoreOption>(() => {
    const restrictions = [0, 20, 40, 60, 80, 100];
    const elasticities = [0.35, 0.7, 1.1, 1.5, 1.9, 2.3];
    const isDva = restrictionMetric === "dva";

    const data = reSweep.map((cell) => [
      restrictions.indexOf(cell.rawExportRestrictionPct),
      elasticities.indexOf(cell.substitutionElasticity),
      isDva ? cell.dvaSharePct : cell.bottleneckRiskScore,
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
          return `Restriksi Ekspor <b>${restrictions[xi]}%</b> · Substitusi <b>${elasticities[yi]}</b><br/>${
            isDva ? "Pangsa DVA" : "Risiko Bottleneck"
          }: <b>${v.toFixed(1)}${isDva ? "%" : "/100"}</b>`;
        },
      },
      grid: { top: 20, left: 60, right: 20, bottom: 52, containLabel: true },
      xAxis: {
        type: "category",
        name: "Restriksi Ekspor Bahan Mentah (%)",
        nameLocation: "middle",
        nameGap: 26,
        data: restrictions.map((r) => `${r}%`),
        axisLabel: { fontSize: 10, color: "#121212" },
      },
      yAxis: {
        type: "category",
        name: "Elastisitas σ",
        nameTextStyle: { fontSize: 10, color: "#59554E" },
        data: elasticities.map((e) => `${e.toFixed(2)}`),
        axisLabel: { fontSize: 10, color: "#121212" },
      },
      visualMap: {
        min: isDva ? 25 : 15,
        max: isDva ? 80 : 90,
        calculable: false,
        orient: "horizontal",
        left: "center",
        bottom: 0,
        itemHeight: 120,
        textStyle: { fontSize: 10, color: "#59554E" },
        inRange: {
          color: isDva
            ? ["#C73E3A", "#F4D3CE", "#FAF8F5", "#B8DFC9", "#146C43"]
            : ["#146C43", "#B8DFC9", "#FAF8F5", "#F4D3CE", "#C73E3A"],
        },
      },
      series: [
        {
          name: "Matriks Hilirisasi",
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
              return isDva ? `${p.data[2].toFixed(0)}%` : `${p.data[2].toFixed(0)}`;
            },
          },
          itemStyle: { borderColor: "#FFFFFF", borderWidth: 1.5 },
        },
      ],
    };
  }, [reSweep, restrictionMetric]);

  // Tab 2 Heatmap 2: TKDN × Foreign Tech Dependency
  const tkdnHeatmapOption = useMemo<echarts.EChartsCoreOption>(() => {
    const tkdns = [20, 35, 50, 65, 80, 90];
    const techs = [15, 30, 45, 60, 75, 85];
    const isCost = tkdnMetric === "cost";

    const data = ttSweep.map((cell) => [
      tkdns.indexOf(cell.localContentTargetPct),
      techs.indexOf(cell.foreignTechDependencyPct),
      isCost ? cell.costInflationPct : cell.netTradeBalanceIdx,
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
          return `TKDN <b>${tkdns[xi]}%</b> · Teknologi Impor <b>${techs[yi]}%</b><br/>${
            isCost ? "Tekanan Biaya Akhir" : "Neraca Dagang Bersih"
          }: <b>${v >= 0 ? "+" : ""}${v.toFixed(1)}${isCost ? "%" : " idx"}</b>`;
        },
      },
      grid: { top: 20, left: 60, right: 20, bottom: 52, containLabel: true },
      xAxis: {
        type: "category",
        name: "Target Kandungan Lokal / TKDN (%)",
        nameLocation: "middle",
        nameGap: 26,
        data: tkdns.map((t) => `${t}%`),
        axisLabel: { fontSize: 10, color: "#121212" },
      },
      yAxis: {
        type: "category",
        name: "Teknologi Impor",
        nameTextStyle: { fontSize: 10, color: "#59554E" },
        data: techs.map((t) => `${t}%`),
        axisLabel: { fontSize: 10, color: "#121212" },
      },
      visualMap: {
        min: isCost ? 0 : -15,
        max: isCost ? 45 : 35,
        calculable: false,
        orient: "horizontal",
        left: "center",
        bottom: 0,
        itemHeight: 120,
        textStyle: { fontSize: 10, color: "#59554E" },
        inRange: {
          color: isCost
            ? ["#146C43", "#B8DFC9", "#FAF8F5", "#F4D3CE", "#C73E3A"]
            : ["#C73E3A", "#F4D3CE", "#FAF8F5", "#B8DFC9", "#146C43"],
        },
      },
      series: [
        {
          name: "Matriks TKDN",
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
              return isCost ? `${v.toFixed(0)}%` : `${v >= 0 ? "+" : ""}${v.toFixed(0)}`;
            },
          },
          itemStyle: { borderColor: "#FFFFFF", borderWidth: 1.5 },
        },
      ],
    };
  }, [ttSweep, tkdnMetric]);

  // Tab 2 Chart 3: Destination Market Tariff Sweep
  const tariffSweepOption = useMemo<echarts.EChartsCoreOption>(() => {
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
        name: "Tarif / Hambatan Pasar Tujuan (%)",
        nameLocation: "middle",
        nameGap: 24,
        data: tariffSweep.map((p) => `${p.destinationTariffPct}%`),
        axisLabel: { fontSize: 10, color: "#59554E" },
      },
      yAxis: [
        {
          type: "value",
          name: "Indeks DVA & Biaya",
          nameTextStyle: { fontSize: 10, color: "#006BA2" },
          splitLine: { lineStyle: { color: "#EDE9E0" } },
          axisLabel: { fontSize: 10, color: "#59554E" },
        },
        {
          type: "value",
          name: "Neraca Dagang (Indeks)",
          nameTextStyle: { fontSize: 10, color: "#146C43" },
          splitLine: { show: false },
          axisLabel: { fontSize: 10, color: "#59554E" },
        },
      ],
      series: [
        {
          name: "Indeks Nilai Tambah Domestik (DVA)",
          type: "line",
          smooth: true,
          symbolSize: 6,
          data: tariffSweep.map((p) => p.dvaIndex),
          lineStyle: { color: "#006BA2", width: 2.3 },
          itemStyle: { color: "#006BA2" },
        },
        {
          name: "Neraca Perdagangan Hilir (Indeks)",
          type: "line",
          yAxisIndex: 1,
          smooth: true,
          symbolSize: 6,
          data: tariffSweep.map((p) => p.netTradeBalanceIdx),
          lineStyle: { color: "#146C43", width: 2.3 },
          itemStyle: { color: "#146C43" },
        },
        {
          name: "Tekanan Biaya Akhir (%)",
          type: "line",
          smooth: true,
          symbolSize: 5,
          data: tariffSweep.map((p) => p.costInflationPct),
          lineStyle: { color: "#E3120B", width: 2, type: "dashed" },
          itemStyle: { color: "#E3120B" },
        },
      ],
    };
  }, [tariffSweep]);

  // Tab 3 Chart: Cross-Case Comparison
  const globalChartOption = useMemo<echarts.EChartsCoreOption>(() => {
    const labels = globalBenchmarks.map((b) => b.cs.shortLabel);
    const isDvaMult = globalMode === "dva_mult";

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
      yAxis: isDvaMult
        ? [
            {
              type: "value",
              name: "Pangsa DVA (%)",
              nameTextStyle: { fontSize: 10, color: "#006BA2" },
              min: 0,
              max: 100,
              splitLine: { lineStyle: { color: "#EDE9E0" } },
              axisLabel: { fontSize: 10, color: "#59554E" },
            },
            {
              type: "value",
              name: "Pengganda Leontief (×)",
              nameTextStyle: { fontSize: 10, color: "#146C43" },
              min: 1.0,
              max: 3.2,
              splitLine: { show: false },
              axisLabel: { fontSize: 10, color: "#59554E" },
            },
          ]
        : [
            {
              type: "value",
              name: "Risiko Bottleneck (0–100)",
              nameTextStyle: { fontSize: 10, color: "#E3120B" },
              min: 0,
              max: 100,
              splitLine: { lineStyle: { color: "#EDE9E0" } },
              axisLabel: { fontSize: 10, color: "#59554E" },
            },
            {
              type: "value",
              name: "Tekanan Biaya (%)",
              nameTextStyle: { fontSize: 10, color: "#B45309" },
              splitLine: { show: false },
              axisLabel: { fontSize: 10, color: "#59554E" },
            },
          ],
      series: isDvaMult
        ? [
            {
              name: "Nilai Tambah Domestik (DVA %)",
              type: "bar",
              barMaxWidth: 28,
              data: globalBenchmarks.map((b) => b.sim.dvaSharePct),
              itemStyle: { color: "#006BA2" },
            },
            {
              name: "Pengganda Output Leontief (×)",
              type: "line",
              yAxisIndex: 1,
              symbolSize: 8,
              data: globalBenchmarks.map((b) => b.sim.leontiefMultiplier),
              lineStyle: { color: "#146C43", width: 2.3 },
              itemStyle: { color: "#146C43" },
            },
          ]
        : [
            {
              name: "Skor Risiko Bottleneck",
              type: "bar",
              barMaxWidth: 28,
              data: globalBenchmarks.map((b) => b.sim.bottleneckRiskScore),
              itemStyle: { color: "#E3120B" },
            },
            {
              name: "Tekanan Biaya Produk Akhir (%)",
              type: "line",
              yAxisIndex: 1,
              symbolSize: 8,
              data: globalBenchmarks.map((b) => b.sim.costInflationPct),
              lineStyle: { color: "#B45309", width: 2.3 },
              itemStyle: { color: "#B45309" },
            },
          ],
    };
  }, [globalBenchmarks, globalMode]);

  return (
    <section
      id="supply-chain-downstream-simulator"
      className="scroll-mt-28 rounded-md border border-[#D6D1C7] bg-[#FFFFFF] p-5 md:p-6 space-y-5"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#EDE9E0] pb-4">
        <div className="space-y-1 max-w-3xl">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#59554E]">
            <span>Pasar &amp; Global</span>
            <span aria-hidden="true">·</span>
            <span>Matriks Input–Output Leontief &amp; GVC Smile Curve</span>
            <span aria-hidden="true">·</span>
            <span>{activeCase.periodLabel}</span>
          </div>
          <h2 className="font-serif text-xl md:text-2xl font-bold text-[#121212] text-balance">
            Simulator Rantai Pasok Global &amp; Kejutan Hilirisasi
          </h2>
          <p className="text-sm text-[#59554E] leading-relaxed">
            Uji bagaimana restriksi ekspor bahan mentah, target TKDN, insentif smelter,
            dan kejutan logistik atau tarif global menjalar melalui matriks Input–Output
            Leontief 4 tahap—menghitung lonjakan Nilai Tambah Domestik (DVA) terhadap
            risiko <span className="italic">bottleneck</span> pasokan.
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

      {/* Tabs & Case Selector */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Tampilan Simulator Rantai Pasok Global dan Hilirisasi"
          className="flex items-center gap-1 overflow-x-auto rounded-md border border-[#EDE9E0] bg-[#FAF8F5] p-1"
        >
          {(
            [
              { id: "gvc", label: "Rantai Nilai & Kejutan", icon: Activity },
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
          {SUPPLY_CHAIN_CASE_STUDIES.map((cs) => {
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

      {/* Inline Status Notice */}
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
          title="Nilai Tambah Domestik (DVA)"
          value={`${result.dvaSharePct.toFixed(1)}%`}
          deltaText={`FVA Impor ${result.fvaSharePct.toFixed(1)}% · Basis ${result.baselineDvaSharePct}%`}
          deltaTone={result.dvaSharePct >= 55 ? "positive" : "neutral"}
          meta={[`Indeks DVA ekspor: ${result.dvaIndex.toFixed(1)}`]}
        />
        <KpiCard
          title="Pengganda Output Leontief"
          value={`${result.leontiefMultiplier.toFixed(2)}x`}
          deltaText={`Neraca dagang ${result.netTradeBalanceIdx >= 0 ? "+" : ""}${result.netTradeBalanceIdx.toFixed(1)} idx`}
          deltaTone={result.netTradeBalanceIdx >= 0 ? "positive" : "negative"}
          meta={[`Saldo fiskal: ${result.netFiscalBalanceIdx >= 0 ? "+" : ""}${result.netFiscalBalanceIdx.toFixed(1)}`]}
        />
        <KpiCard
          title="Tekanan Biaya Produk Akhir"
          value={`${result.costInflationPct >= 0 ? "+" : ""}${result.costInflationPct.toFixed(1)}%`}
          deltaText={`Substitusi σ = ${params.substitutionElasticity.toFixed(2)}`}
          deltaTone={
            result.costInflationPct <= 10
              ? "positive"
              : result.costInflationPct <= 22
              ? "neutral"
              : "negative"
          }
          meta={[`Tarif tujuan ${params.destinationTariffPct}% · Maritim ${params.shippingShockPct}%`]}
        />
        <KpiCard
          title="Ketahanan & Bottleneck"
          value={`${result.bottleneckRiskScore.toFixed(0)}/100`}
          deltaText={`Status: ${result.resilienceStatus}`}
          deltaTone={resilienceTone(result.resilienceStatus)}
          meta={[`Ketergantungan tek. impor: ${params.foreignTechDependencyPct}%`]}
        />
      </div>

      {/* TAB 1: GVC & SHOCK PROPAGATION */}
      {activeTab === "gvc" && (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-12 items-start">
          <div className="xl:col-span-8 space-y-4">
            <ChartContainer
              title={`Kurva Senyum Rantai Nilai (GVC Smile Curve) — ${activeCase.shortLabel}`}
              subtitle="Perbandingan porsi Nilai Tambah Domestik (DVA) vs Asing (FVA) dan pergeseran kurva nilai tambah di setiap simpul produksi"
              option={smileChartOption}
              height={295}
            />
            <ChartContainer
              title="Transmisi Kejutan & Pembangunan Kapasitas Hilir (24 Kuartal)"
              subtitle="Memperlihatkan efek J-curve ekspor bernilai tambah selama konstruksi smelter serta penyebaran risiko bottleneck"
              option={transmissionChartOption}
              height={280}
            />

            {/* Diagnostic & Save Scenario */}
            <div className="rounded-md border border-[#EDE9E0] bg-[#FAF8F5] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-[#121212]">
                  Diagnosis Input–Output &amp; Hilirisasi
                </span>
                <span
                  className="font-semibold"
                  style={{ color: resilienceColor(result.resilienceStatus) }}
                >
                  {result.resilienceStatus} · Bottleneck {result.bottleneckRiskScore.toFixed(0)}/100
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
                  placeholder="Nama skenario rantai pasok (maks. 6 tersimpan)..."
                  aria-label="Nama skenario rantai pasok dan hilirisasi"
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
                Preset Kebijakan &amp; Kejutan
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {SUPPLY_CHAIN_PRESETS.map((preset) => (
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

            {/* Group 1: Downstreaming Policy */}
            <div className="space-y-2.5 border-b border-[#E6E2DA] pb-3">
              <div className="text-xs font-semibold text-[#121212]">
                1. Kebijakan Hilirisasi &amp; TKDN
              </div>
              <SliderControl
                id="gvc-rest"
                label="Restriksi / Bea Ekspor Mentah"
                valueDisplay={`${params.rawExportRestrictionPct}%`}
                min={0}
                max={100}
                step={5}
                value={params.rawExportRestrictionPct}
                onChange={(v) =>
                  setParams((p) => ({ ...p, rawExportRestrictionPct: v }))
                }
              />
              <SliderControl
                id="gvc-sub"
                label="Insentif & Subsidi Smelter Hilir"
                valueDisplay={`${params.downstreamSubsidyPct}%`}
                min={0}
                max={40}
                step={2}
                value={params.downstreamSubsidyPct}
                onChange={(v) =>
                  setParams((p) => ({ ...p, downstreamSubsidyPct: v }))
                }
              />
              <SliderControl
                id="gvc-tkdn"
                label="Target Kandungan Lokal (TKDN)"
                valueDisplay={`${params.localContentTargetPct}%`}
                min={15}
                max={90}
                step={5}
                value={params.localContentTargetPct}
                onChange={(v) =>
                  setParams((p) => ({ ...p, localContentTargetPct: v }))
                }
              />
            </div>

            {/* Group 2: Input-Output Structure */}
            <div className="space-y-2.5 border-b border-[#E6E2DA] pb-3">
              <div className="text-xs font-semibold text-[#121212]">
                2. Struktur Input–Output &amp; Teknologi
              </div>
              <SliderControl
                id="gvc-link"
                label="Kepadatan Keterkaitan Leontief"
                valueDisplay={`${params.linkageDensity.toFixed(2)}x`}
                min={50}
                max={150}
                step={5}
                value={Math.round(params.linkageDensity * 100)}
                onChange={(v) => setParams((p) => ({ ...p, linkageDensity: v / 100 }))}
              />
              <SliderControl
                id="gvc-elast"
                label="Elastisitas Substitusi Pemasok (σ)"
                valueDisplay={`${params.substitutionElasticity.toFixed(2)}`}
                min={20}
                max={250}
                step={5}
                value={Math.round(params.substitutionElasticity * 100)}
                onChange={(v) =>
                  setParams((p) => ({ ...p, substitutionElasticity: v / 100 }))
                }
                hint="σ rendah memperparah kejutan input"
              />
              <SliderControl
                id="gvc-tech"
                label="Ketergantungan Mesin/Tek. Impor"
                valueDisplay={`${params.foreignTechDependencyPct}%`}
                min={10}
                max={85}
                step={5}
                value={params.foreignTechDependencyPct}
                onChange={(v) =>
                  setParams((p) => ({ ...p, foreignTechDependencyPct: v }))
                }
              />
            </div>

            {/* Group 3: Global Shocks & Costs */}
            <div className="space-y-2.5">
              <div className="text-xs font-semibold text-[#121212]">
                3. Kejutan Logistik &amp; Tarif Global
              </div>
              <SliderControl
                id="gvc-ship"
                label="Kejutan Ongkos Kirim Maritim"
                valueDisplay={`+${params.shippingShockPct}%`}
                min={0}
                max={50}
                step={2}
                value={params.shippingShockPct}
                onChange={(v) => setParams((p) => ({ ...p, shippingShockPct: v }))}
              />
              <SliderControl
                id="gvc-tariff"
                label="Tarif / CBAM Pasar Tujuan"
                valueDisplay={`${params.destinationTariffPct}%`}
                min={0}
                max={45}
                step={3}
                value={params.destinationTariffPct}
                onChange={(v) =>
                  setParams((p) => ({ ...p, destinationTariffPct: v }))
                }
              />
              <SliderControl
                id="gvc-adv"
                label="Keunggulan Biaya Energi/Upah RI"
                valueDisplay={`${params.domesticCostAdvantagePct >= 0 ? "+" : ""}${params.domesticCostAdvantagePct}%`}
                min={-15}
                max={25}
                step={1}
                value={params.domesticCostAdvantagePct}
                onChange={(v) =>
                  setParams((p) => ({ ...p, domesticCostAdvantagePct: v }))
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
                  Matriks 1: Restriksi Ekspor × Substitusi Pemasok (σ)
                </span>
                <div className="inline-flex rounded border border-[#D6D1C7] bg-[#FAF8F5] p-0.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setRestrictionMetric("dva")}
                    className={`rounded px-2 py-0.5 whitespace-nowrap ${
                      restrictionMetric === "dva"
                        ? "bg-[#121212] text-white"
                        : "text-[#59554E]"
                    }`}
                  >
                    Pangsa DVA %
                  </button>
                  <button
                    type="button"
                    onClick={() => setRestrictionMetric("bottleneck")}
                    className={`rounded px-2 py-0.5 whitespace-nowrap ${
                      restrictionMetric === "bottleneck"
                        ? "bg-[#121212] text-white"
                        : "text-[#59554E]"
                    }`}
                  >
                    Bottleneck
                  </button>
                </div>
              </div>
              <ChartContainer
                title="Batas Optimal Larangan Ekspor vs Kelenturan Pasokan"
                subtitle="Hilirisasi efektif meningkatkan DVA, tetapi memicu risiko bottleneck bila elastisitas σ rendah"
                option={restrictionHeatmapOption}
                height={300}
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#121212]">
                  Matriks 2: Target TKDN × Ketergantungan Teknologi Impor
                </span>
                <div className="inline-flex rounded border border-[#D6D1C7] bg-[#FAF8F5] p-0.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setTkdnMetric("cost")}
                    className={`rounded px-2 py-0.5 whitespace-nowrap ${
                      tkdnMetric === "cost"
                        ? "bg-[#121212] text-white"
                        : "text-[#59554E]"
                    }`}
                  >
                    Biaya Akhir
                  </button>
                  <button
                    type="button"
                    onClick={() => setTkdnMetric("trade")}
                    className={`rounded px-2 py-0.5 whitespace-nowrap ${
                      tkdnMetric === "trade"
                        ? "bg-[#121212] text-white"
                        : "text-[#59554E]"
                    }`}
                  >
                    Neraca Dagang
                  </button>
                </div>
              </div>
              <ChartContainer
                title="Trade-Off Kewajiban TKDN vs Kesiapan Teknologi Domestik"
                subtitle="TKDN terlalu agresif di atas kapasitas teknologi lokal menaikkan biaya produk akhir"
                option={tkdnHeatmapOption}
                height={300}
              />
            </div>
          </div>

          <ChartContainer
            title="Sensitivitas Eskalasi Tarif Pasar Tujuan / CBAM (0%–45%)"
            subtitle="Mengukur seberapa tahan arus ekspor hilir dan DVA terhadap bea masuk proteksionis di negara mitra"
            option={tariffSweepOption}
            height={260}
          />

          <div className="overflow-x-auto rounded-md border border-[#EDE9E0]">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#FAF8F5] text-[#59554E] border-b border-[#EDE9E0]">
                <tr>
                  <th className="px-3.5 py-2.5 font-medium">Tarif Tujuan</th>
                  <th className="px-3.5 py-2.5 font-medium text-right">Indeks DVA</th>
                  <th className="px-3.5 py-2.5 font-medium text-right">Neraca Dagang</th>
                  <th className="px-3.5 py-2.5 font-medium text-right">Tekanan Biaya</th>
                  <th className="px-3.5 py-2.5 font-medium text-right">Bottleneck</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDE9E0] font-mono tabular-nums">
                {tariffSweep.map((row) => (
                  <tr key={row.destinationTariffPct} className="hover:bg-[#FAF8F5]/70">
                    <td className="px-3.5 py-2 text-[#121212] font-medium">
                      {row.destinationTariffPct}%
                    </td>
                    <td className="px-3.5 py-2 text-right text-[#006BA2]">
                      {row.dvaIndex.toFixed(1)}
                    </td>
                    <td
                      className="px-3.5 py-2 text-right font-semibold"
                      style={{
                        color: row.netTradeBalanceIdx >= 0 ? "#146C43" : "#E3120B",
                      }}
                    >
                      {row.netTradeBalanceIdx >= 0 ? "+" : ""}
                      {row.netTradeBalanceIdx.toFixed(1)}
                    </td>
                    <td className="px-3.5 py-2 text-right text-[#B45309]">
                      {row.costInflationPct >= 0 ? "+" : ""}
                      {row.costInflationPct.toFixed(1)}%
                    </td>
                    <td className="px-3.5 py-2 text-right text-[#121212]">
                      {row.bottleneckRiskScore.toFixed(0)}/100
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
              Perbandingan Rantai Pasok Indonesia vs Benchmark Global
            </span>
            <div className="inline-flex rounded border border-[#D6D1C7] bg-[#FAF8F5] p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setGlobalMode("dva_mult")}
                className={`rounded px-3 py-1 whitespace-nowrap ${
                  globalMode === "dva_mult"
                    ? "bg-[#121212] text-white"
                    : "text-[#59554E]"
                }`}
              >
                DVA &amp; Pengganda
              </button>
              <button
                type="button"
                onClick={() => setGlobalMode("risk_cost")}
                className={`rounded px-3 py-1 whitespace-nowrap ${
                  globalMode === "risk_cost"
                    ? "bg-[#121212] text-white"
                    : "text-[#59554E]"
                }`}
              >
                Risiko &amp; Biaya
              </button>
            </div>
          </div>

          <ChartContainer
            title={
              globalMode === "dva_mult"
                ? "Nilai Tambah Domestik (DVA) & Pengganda Leontief Lintas Ekosistem"
                : "Risiko Bottleneck & Tekanan Biaya Produk Akhir Lintas Ekosistem"
            }
            subtitle="Membandingkan strategi hilirisasi Indonesia terhadap model nearshoring Vietnam/Meksiko, semikonduktor, dan Tiongkok"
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
                      style={{ color: resilienceColor(sim.resilienceStatus) }}
                    >
                      {sim.resilienceStatus}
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
                      <div className="text-[#59554E] font-sans">DVA</div>
                      <div className="font-semibold text-[#006BA2]">
                        {sim.dvaSharePct.toFixed(0)}%
                      </div>
                    </div>
                    <div>
                      <div className="text-[#59554E] font-sans">Leontief</div>
                      <div className="font-semibold text-[#146C43]">
                        {sim.leontiefMultiplier.toFixed(2)}x
                      </div>
                    </div>
                    <div>
                      <div className="text-[#59554E] font-sans">Risiko</div>
                      <div className="font-semibold text-[#E3120B]">
                        {sim.bottleneckRiskScore.toFixed(0)}/100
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
              Simpan hingga 6 konfigurasi rantai pasok dan kebijakan hilirisasi untuk
              membandingkan lonjakan DVA, pengganda Leontief, dan ketahanan pasokan.
            </p>
            {savedScenarios.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setSavedScenarios(clearSupplyChainScenarios());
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
                Sesuaikan parameter pada tab Rantai Nilai &amp; Kejutan lalu beri nama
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
                    <th className="px-3.5 py-2.5 font-medium text-right">Pangsa DVA</th>
                    <th className="px-3.5 py-2.5 font-medium text-right">Leontief</th>
                    <th className="px-3.5 py-2.5 font-medium text-right">Biaya Akhir</th>
                    <th className="px-3.5 py-2.5 font-medium text-right">Ketahanan</th>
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
                        {sc.ecosystemLabel} · Restriksi {sc.params.rawExportRestrictionPct}%
                        · TKDN {sc.params.localContentTargetPct}%
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-[#006BA2]">
                        {sc.dvaSharePct.toFixed(1)}%
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-[#146C43]">
                        {sc.leontiefMultiplier.toFixed(2)}x
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-[#B45309]">
                        {sc.costInflationPct >= 0 ? "+" : ""}
                        {sc.costInflationPct.toFixed(1)}%
                      </td>
                      <td
                        className="px-3.5 py-2.5 text-right font-semibold"
                        style={{ color: resilienceColor(sc.resilienceStatus) }}
                      >
                        {sc.resilienceStatus}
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
                              setSavedScenarios(deleteSupplyChainScenario(sc.id))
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
