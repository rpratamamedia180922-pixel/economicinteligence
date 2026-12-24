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
  ANTITRUST_CASE_STUDIES,
  ANTITRUST_PRESETS,
  AntitrustCartelParams,
  AntitrustCaseStudy,
  AntitrustSystemStatus,
  DEFAULT_ANTITRUST_PARAMS,
  SavedAntitrustScenario,
  buildDeterrenceLeniencySweep,
  buildHhiLernerSweep,
  buildMergerWilliamsonSweep,
  clearAntitrustScenarios,
  deleteAntitrustScenario,
  loadSavedAntitrustScenarios,
  runAntitrustCartelSimulation,
  saveAntitrustScenario,
} from "../engines/antitrustCartelEngine";

type AntitrustTab = "dynamics" | "sensitivity" | "cases" | "scenarios";
type TimelineMode = "markup_survival" | "consumer_surplus";
type GlobalMode = "markup_cartel" | "hhi_deterrence";

function statusColor(status: AntitrustSystemStatus): string {
  if (status === "Pasar Kompetitif & Daya Gentar Kuat") return "#146C43";
  if (status === "Konsentrasi Moderat & Pengawasan Aktif") return "#006BA2";
  if (status === "Uji Merger Kritis (Trade-Off Williamson)") return "#B45309";
  return "#E3120B";
}

function statusTone(
  status: AntitrustSystemStatus
): "positive" | "negative" | "warning" | "neutral" {
  if (status === "Pasar Kompetitif & Daya Gentar Kuat") return "positive";
  if (status === "Konsentrasi Moderat & Pengawasan Aktif") return "neutral";
  if (status === "Uji Merger Kritis (Trade-Off Williamson)") return "warning";
  return "negative";
}

interface SliderSpec {
  key: keyof AntitrustCartelParams;
  label: string;
  min: number;
  max: number;
  step: number;
  unit: string;
  hint: string;
}

const MARKET_STRUCTURE_SLIDERS: SliderSpec[] = [
  {
    key: "hhiConcentrationIdx",
    label: "Konsentrasi Pasar Awal (HHI)",
    min: 800,
    max: 6500,
    step: 50,
    unit: "poin",
    hint: "Skala 0–10.000; di atas 1.800–2.500 tergolong pasar terkonsentrasi tinggi.",
  },
  {
    key: "mergerDeltaHhi",
    label: "Tambahan Konsentrasi Merger (ΔHHI)",
    min: 0,
    max: 2000,
    step: 20,
    unit: "poin",
    hint: "Lonjakan konsentrasi akibat akuisisi pesaing horizontal.",
  },
  {
    key: "demandElasticityAbs",
    label: "Elastisitas Harga Permintaan (|ε|)",
    min: 0.4,
    max: 2.8,
    step: 0.1,
    unit: "rasio",
    hint: "Semakin rendah elastisitas (seperti pangan pokok), semakin besar markup monopoli.",
  },
  {
    key: "collusionIncentiveIdx",
    label: "Insentif Kolusi & Transparansi Tarif",
    min: 10,
    max: 95,
    step: 1,
    unit: "poin",
    hint: "Kemudahan koordinasi harga atau pembagian kuota antar-pemain oligopoli.",
  },
  {
    key: "entryBarrierHeight",
    label: "Hambatan Masuk & Efek Jaringan",
    min: 10,
    max: 95,
    step: 1,
    unit: "poin",
    hint: "Skala modal, lisensi terbatas, dan efek pengunci ekosistem yang menghalangi pesaing baru.",
  },
];

const ENFORCEMENT_SLIDERS: SliderSpec[] = [
  {
    key: "detectionProbabilityPct",
    label: "Probabilitas Deteksi Kartel",
    min: 5,
    max: 75,
    step: 1,
    unit: "%",
    hint: "Peluang otoritas persaingan (KPPU/FTC/EU) menemukan bukti kolusi harga atau tender.",
  },
  {
    key: "finePenaltyMultiple",
    label: "Plafon Denda Kartel (% Omzet)",
    min: 1,
    max: 20,
    step: 1,
    unit: "% omzet",
    hint: "Proporsional terhadap pendapatan tahunan untuk menciptakan efek jera Becker–Stigler.",
  },
  {
    key: "leniencyWhistleblowerIdx",
    label: "Program Pengampunan Pelapor (Leniency)",
    min: 0,
    max: 95,
    step: 1,
    unit: "poin",
    hint: "Pembebasan sanksi bagi anggota kartel pertama yang membongkar persekongkolan.",
  },
  {
    key: "mergerEfficiencySavingsPct",
    label: "Sinergi Efisiensi Biaya Merger",
    min: 0,
    max: 18,
    step: 0.5,
    unit: "%",
    hint: "Penurunan biaya marginal akibat skala ekonomi pasca-merger (Uji Williamson).",
  },
  {
    key: "enforcementBudgetIdx",
    label: "Kapasitas Investigasi & Audit Digital",
    min: 15,
    max: 95,
    step: 1,
    unit: "poin",
    hint: "Sumber daya forensik data, pemantauan harga algoritmik, dan litigator KPPU.",
  },
];

export function AntitrustCartelSimulator() {
  const [activeTab, setActiveTab] = useState<AntitrustTab>("dynamics");
  const [selectedCaseId, setSelectedCaseId] = useState<string>(
    ANTITRUST_CASE_STUDIES[0].id
  );
  const [params, setParams] = useState<AntitrustCartelParams>({
    ...DEFAULT_ANTITRUST_PARAMS,
  });
  const [timelineMode, setTimelineMode] =
    useState<TimelineMode>("markup_survival");
  const [globalMode, setGlobalMode] = useState<GlobalMode>("markup_cartel");
  const [savedScenarios, setSavedScenarios] = useState<
    SavedAntitrustScenario[]
  >(() => loadSavedAntitrustScenarios());
  const [scenarioName, setScenarioName] = useState<string>("");
  const [statusNotice, setStatusNotice] = useState<{
    text: string;
    tone: "info" | "warn";
  } | null>(null);

  const activeCase =
    ANTITRUST_CASE_STUDIES.find((c) => c.id === selectedCaseId) ??
    ANTITRUST_CASE_STUDIES[0];

  const result = useMemo(
    () => runAntitrustCartelSimulation(params),
    [params]
  );

  const deterrenceSweep = useMemo(
    () =>
      activeTab === "sensitivity" ? buildDeterrenceLeniencySweep(params) : [],
    [activeTab, params]
  );

  const hhiSweep = useMemo(
    () => (activeTab === "sensitivity" ? buildHhiLernerSweep(params) : []),
    [activeTab, params]
  );

  const mergerSweep = useMemo(
    () =>
      activeTab === "sensitivity" ? buildMergerWilliamsonSweep(params) : [],
    [activeTab, params]
  );

  const globalBenchmarks = useMemo(() => {
    return ANTITRUST_CASE_STUDIES.map((cs) => ({
      cs,
      sim: runAntitrustCartelSimulation(cs.defaultParams),
    }));
  }, []);

  const handleSelectCase = (id: string) => {
    const next = ANTITRUST_CASE_STUDIES.find((c) => c.id === id);
    if (!next) return;
    setSelectedCaseId(id);
    setParams({ ...next.defaultParams });
    setStatusNotice({
      text: `Studi kasus ${next.shortLabel} dimuat (${next.categoryTag}).`,
      tone: "info",
    });
  };

  const handleApplyPreset = (presetId: string) => {
    const preset = ANTITRUST_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setParams({ ...preset.params });
    setStatusNotice({
      text: `Prasetel "${preset.label}" diterapkan ke simulator persaingan usaha.`,
      tone: "info",
    });
  };

  const handleReset = () => {
    setSelectedCaseId(ANTITRUST_CASE_STUDIES[0].id);
    setParams({ ...DEFAULT_ANTITRUST_PARAMS });
    setStatusNotice({
      text: "Parameter dikembalikan ke basis Pengawasan KPPU Pangan & Penerbangan RI.",
      tone: "info",
    });
  };

  const handleLoadCase = (cs: AntitrustCaseStudy) => {
    setSelectedCaseId(cs.id);
    setParams({ ...cs.defaultParams });
    setActiveTab("dynamics");
    setStatusNotice({
      text: `Studi kasus ${cs.episode} dimuat ke panggung simulasi.`,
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
    const next = saveAntitrustScenario(trimmed, activeCase, params, result);
    setSavedScenarios(next);
    setScenarioName("");
    setStatusNotice({
      text: `Skenario "${trimmed}" tersimpan (${next.length}/6 slot terisi).`,
      tone: "info",
    });
  };

  const handleLoadScenario = (sc: SavedAntitrustScenario) => {
    setSelectedCaseId(sc.caseId);
    setParams({ ...sc.params });
    setActiveTab("dynamics");
    setStatusNotice({
      text: `Skenario "${sc.name}" dimuat kembali ke simulator.`,
      tone: "info",
    });
  };

  // Tab 1 Chart A: 10-Year Dynamics
  const timelineChartOption = useMemo<echarts.EChartsCoreOption>(() => {
    const labels = result.timeline.map((t) => t.label);
    const isMarkup = timelineMode === "markup_survival";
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
        data: labels,
        axisLine: { lineStyle: { color: "#D6D1C7" } },
        axisLabel: { color: "#59554E", fontSize: 11 },
      },
      yAxis: isMarkup
        ? [
            {
              type: "value",
              name: "Markup Lerner (%)",
              nameTextStyle: { color: "#006BA2", fontSize: 10 },
              splitLine: { lineStyle: { color: "#EDE9E0" } },
              axisLabel: { color: "#006BA2", fontSize: 11 },
            },
            {
              type: "value",
              name: "Kartel Bertahan (%)",
              nameTextStyle: { color: "#E3120B", fontSize: 10 },
              splitLine: { show: false },
              axisLabel: { color: "#E3120B", fontSize: 11 },
            },
          ]
        : [
            {
              type: "value",
              name: "Surplus Konsumen (0–100)",
              nameTextStyle: { color: "#146C43", fontSize: 10 },
              splitLine: { lineStyle: { color: "#EDE9E0" } },
              axisLabel: { color: "#146C43", fontSize: 11 },
            },
          ],
      series: isMarkup
        ? [
            {
              name: "Markup Lerner — Penegakan Aktif (%)",
              type: "line",
              smooth: true,
              lineStyle: { width: 2.5, color: "#006BA2" },
              itemStyle: { color: "#006BA2" },
              data: result.timeline.map((t) => t.lernerMarkupPct),
            },
            {
              name: "Jalur Tanpa Penegakan Hukum (%)",
              type: "line",
              smooth: true,
              lineStyle: { width: 2, type: "dashed", color: "#E3120B" },
              itemStyle: { color: "#E3120B" },
              data: result.timeline.map((t) => t.noEnforcementMarkupPct),
            },
            {
              name: "Probabilitas Kartel Bertahan (%)",
              type: "bar",
              yAxisIndex: 1,
              barMaxWidth: 18,
              itemStyle: { color: "rgba(227, 18, 11, 0.24)" },
              data: result.timeline.map((t) => t.cartelSurvivalProbPct),
            },
          ]
        : [
            {
              name: "Surplus Konsumen — Penegakan Aktif",
              type: "line",
              smooth: true,
              lineStyle: { width: 2.5, color: "#146C43" },
              itemStyle: { color: "#146C43" },
              areaStyle: { color: "rgba(20, 108, 67, 0.09)" },
              data: result.timeline.map((t) => t.consumerSurplusIdx),
            },
            {
              name: "Baseline Tanpa Pengawasan",
              type: "line",
              smooth: true,
              lineStyle: { width: 2, type: "dashed", color: "#66625A" },
              itemStyle: { color: "#66625A" },
              data: result.timeline.map((t) => t.noEnforcementSurplusIdx),
            },
          ],
    };
  }, [result.timeline, timelineMode]);

  // Tab 1 Chart B: 4 Market Segments
  const segmentsChartOption = useMemo<echarts.EChartsCoreOption>(() => {
    const labels = result.segments.map((s) => s.label);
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
        data: labels,
        axisLine: { lineStyle: { color: "#D6D1C7" } },
        axisLabel: { color: "#59554E", fontSize: 10.5 },
      },
      yAxis: [
        {
          type: "value",
          name: "Indeks HHI",
          nameTextStyle: { color: "#006BA2", fontSize: 10 },
          splitLine: { lineStyle: { color: "#EDE9E0" } },
          axisLabel: { color: "#006BA2", fontSize: 11 },
        },
        {
          type: "value",
          name: "Markup / DWL (%)",
          nameTextStyle: { color: "#E3120B", fontSize: 10 },
          splitLine: { show: false },
          axisLabel: { color: "#E3120B", fontSize: 11 },
        },
      ],
      series: [
        {
          name: "Indeks Konsentrasi HHI",
          type: "bar",
          barMaxWidth: 26,
          itemStyle: { color: "#006BA2" },
          data: result.segments.map((s) => s.segmentHhi),
        },
        {
          name: "Markup Lerner (%)",
          type: "line",
          yAxisIndex: 1,
          smooth: true,
          lineStyle: { width: 2.5, color: "#E3120B" },
          itemStyle: { color: "#E3120B" },
          data: result.segments.map((s) => s.lernerMarkupPct),
        },
        {
          name: "Deadweight Loss (% Omzet)",
          type: "bar",
          yAxisIndex: 1,
          barMaxWidth: 18,
          itemStyle: { color: "rgba(180, 83, 9, 0.35)" },
          data: result.segments.map((s) => s.deadweightLossPct),
        },
      ],
    };
  }, [result.segments]);

  // Tab 2 Chart A: Detection Probability & Leniency Deterrence Sweep
  const deterrenceSweepOption = useMemo<echarts.EChartsCoreOption>(() => {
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
        data: deterrenceSweep.map((d) => `${d.detectionProbabilityPct}%`),
        axisLine: { lineStyle: { color: "#D6D1C7" } },
        axisLabel: { color: "#59554E", fontSize: 11 },
      },
      yAxis: [
        {
          type: "value",
          name: "Kartel Bertahan (%)",
          nameTextStyle: { color: "#E3120B", fontSize: 10 },
          splitLine: { lineStyle: { color: "#EDE9E0" } },
          axisLabel: { color: "#E3120B", fontSize: 11 },
        },
        {
          type: "value",
          name: "Ekspektasi Denda (%)",
          nameTextStyle: { color: "#006BA2", fontSize: 10 },
          splitLine: { show: false },
          axisLabel: { color: "#006BA2", fontSize: 11 },
        },
      ],
      series: [
        {
          name: "Kartel Bertahan — Tanpa Leniency (10 pt)",
          type: "line",
          smooth: true,
          lineStyle: { width: 2.5, type: "dashed", color: "#E3120B" },
          itemStyle: { color: "#E3120B" },
          data: deterrenceSweep.map((d) => d.survivalWeakLeniencyPct),
        },
        {
          name: "Kartel Bertahan — Leniency Kuat (85 pt)",
          type: "line",
          smooth: true,
          lineStyle: { width: 2.5, color: "#146C43" },
          itemStyle: { color: "#146C43" },
          data: deterrenceSweep.map((d) => d.survivalStrongLeniencyPct),
        },
        {
          name: "Ekspektasi Denda Becker (% Omzet)",
          type: "bar",
          yAxisIndex: 1,
          barMaxWidth: 16,
          itemStyle: { color: "rgba(0, 107, 162, 0.25)" },
          data: deterrenceSweep.map((d) => d.expectedFinePct),
        },
      ],
    };
  }, [deterrenceSweep]);

  // Tab 2 Chart B: HHI Concentration vs Lerner Markup & Deadweight Loss
  const hhiSweepOption = useMemo<echarts.EChartsCoreOption>(() => {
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
        data: hhiSweep.map((d) => `${d.hhiConcentrationIdx}`),
        axisLine: { lineStyle: { color: "#D6D1C7" } },
        axisLabel: { color: "#59554E", fontSize: 11 },
      },
      yAxis: [
        {
          type: "value",
          name: "Markup / DWL (%)",
          nameTextStyle: { color: "#E3120B", fontSize: 10 },
          splitLine: { lineStyle: { color: "#EDE9E0" } },
          axisLabel: { color: "#E3120B", fontSize: 11 },
        },
        {
          type: "value",
          name: "Surplus Konsumen",
          nameTextStyle: { color: "#146C43", fontSize: 10 },
          splitLine: { show: false },
          axisLabel: { color: "#146C43", fontSize: 11 },
        },
      ],
      series: [
        {
          name: "Markup Indeks Lerner (%)",
          type: "line",
          smooth: true,
          lineStyle: { width: 2.5, color: "#E3120B" },
          itemStyle: { color: "#E3120B" },
          data: hhiSweep.map((d) => d.lernerMarkupPct),
        },
        {
          name: "Deadweight Loss (% Omzet)",
          type: "bar",
          barMaxWidth: 18,
          itemStyle: { color: "rgba(180, 83, 9, 0.32)" },
          data: hhiSweep.map((d) => d.deadweightLossPct),
        },
        {
          name: "Surplus Konsumen (0–100)",
          type: "line",
          yAxisIndex: 1,
          smooth: true,
          lineStyle: { width: 2.5, color: "#146C43" },
          itemStyle: { color: "#146C43" },
          data: hhiSweep.map((d) => d.consumerSurplusIdx),
        },
      ],
    };
  }, [hhiSweep]);

  // Tab 2 Chart C: Williamson Merger Efficiency Trade-off
  const mergerSweepOption = useMemo<echarts.EChartsCoreOption>(() => {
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
        data: mergerSweep.map((d) => `${d.mergerEfficiencySavingsPct}%`),
        axisLine: { lineStyle: { color: "#D6D1C7" } },
        axisLabel: { color: "#59554E", fontSize: 11 },
      },
      yAxis: [
        {
          type: "value",
          name: "Perubahan Harga / Kesejahteraan (%)",
          nameTextStyle: { color: "#59554E", fontSize: 10 },
          splitLine: { lineStyle: { color: "#EDE9E0" } },
          axisLabel: { color: "#59554E", fontSize: 11 },
        },
      ],
      series: [
        {
          name: "Perubahan Harga Bersih Konsumen (%)",
          type: "line",
          smooth: true,
          lineStyle: { width: 2.5, color: "#E3120B" },
          itemStyle: { color: "#E3120B" },
          data: mergerSweep.map((d) => d.netPriceChangePct),
        },
        {
          name: "Kesejahteraan Bersih Williamson (%)",
          type: "bar",
          barMaxWidth: 20,
          itemStyle: { color: "rgba(20, 108, 67, 0.35)" },
          data: mergerSweep.map((d) => d.netMergerWelfareDelta),
        },
      ],
    };
  }, [mergerSweep]);

  // Tab 3 Chart: Indonesia & Global Case Studies
  const globalBenchmarkOption = useMemo<echarts.EChartsCoreOption>(() => {
    const labels = globalBenchmarks.map((b) => b.cs.shortLabel);
    const isMarkup = globalMode === "markup_cartel";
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
      yAxis: isMarkup
        ? [
            {
              type: "value",
              name: "Persentase (%)",
              nameTextStyle: { color: "#59554E", fontSize: 10 },
              splitLine: { lineStyle: { color: "#EDE9E0" } },
              axisLabel: { color: "#59554E", fontSize: 11 },
            },
          ]
        : [
            {
              type: "value",
              name: "HHI Pasca-Merger",
              nameTextStyle: { color: "#006BA2", fontSize: 10 },
              splitLine: { lineStyle: { color: "#EDE9E0" } },
              axisLabel: { color: "#006BA2", fontSize: 11 },
            },
            {
              type: "value",
              name: "Ekspektasi Denda (%)",
              nameTextStyle: { color: "#146C43", fontSize: 10 },
              splitLine: { show: false },
              axisLabel: { color: "#146C43", fontSize: 11 },
            },
          ],
      series: isMarkup
        ? [
            {
              name: "Markup Indeks Lerner (%)",
              type: "bar",
              barMaxWidth: 26,
              itemStyle: { color: "#B45309" },
              data: globalBenchmarks.map((b) => b.sim.lernerMarkupPct),
            },
            {
              name: "Probabilitas Kartel Bertahan (%)",
              type: "bar",
              barMaxWidth: 26,
              itemStyle: { color: "#E3120B" },
              data: globalBenchmarks.map((b) => b.sim.cartelSurvivalProbPct),
            },
          ]
        : [
            {
              name: "Indeks HHI Pasca-Merger",
              type: "bar",
              barMaxWidth: 26,
              itemStyle: { color: "#006BA2" },
              data: globalBenchmarks.map((b) => b.sim.postMergerHhi),
            },
            {
              name: "Ekspektasi Denda Becker (% Omzet)",
              type: "bar",
              yAxisIndex: 1,
              barMaxWidth: 26,
              itemStyle: { color: "#146C43" },
              data: globalBenchmarks.map((b) => b.sim.expectedFinePct),
            },
          ],
    };
  }, [globalBenchmarks, globalMode]);

  return (
    <section
      id="antitrust-cartel-simulator"
      className="glass-bento p-5 space-y-5 scroll-mt-28"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E6E2DA] pb-3.5">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#59554E]">
            <Scale className="h-3.5 w-3.5 text-[#006BA2]" aria-hidden="true" />
            <span>HHI &amp; Indeks Lerner</span>
            <span aria-hidden="true">·</span>
            <span>Deterensi Kartel Becker–Stigler</span>
            <span aria-hidden="true">·</span>
            <span>Leniency &amp; Uji Merger Williamson</span>
          </div>
          <h2 className="mt-1 font-serif text-xl font-bold leading-snug text-[#121212]">
            Simulator Ekonomi Persaingan Usaha, Kartel &amp; Pengawasan Monopoli
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-[#59554E] max-w-4xl">
            Analisis bagaimana konsentrasi pasar (HHI), denda kartel proporsional omzet, program pengampunan pelapor (leniency), dan uji efisiensi merger Williamson menentukan markup harga, kerugian bobot mati, serta surplus konsumen lintas industri Indonesia dan global.
          </p>
        </div>

        <button
          type="button"
          onClick={handleReset}
          className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-[#D6D1C7] bg-white px-3 py-1.5 text-xs font-semibold text-[#121212] transition-colors duration-150 hover:border-[#006BA2] hover:text-[#006BA2]"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          Reset Basis KPPU RI
        </button>
      </div>

      {/* Case Selector Strip */}
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="mr-1 text-[11px] font-semibold text-[#59554E]">
          Otoritas &amp; Benchmark:
        </span>
        {ANTITRUST_CASE_STUDIES.map((cs) => {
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
          title="Konsentrasi HHI Pasca-Merger"
          value={result.postMergerHhi.toLocaleString("id-ID")}
          deltaText={`ΔHHI: +${params.mergerDeltaHhi} pt`}
          deltaTone={
            result.postMergerHhi <= 1800
              ? "positive"
              : result.postMergerHhi <= 2800
              ? "warning"
              : "negative"
          }
          meta={[
            `Elastisitas ${params.demandElasticityAbs.toFixed(1)}`,
            `Hambatan ${params.entryBarrierHeight} pt`,
          ]}
        />
        <KpiCard
          title="Markup Harga (Lerner)"
          value={`${result.lernerMarkupPct.toFixed(1)}%`}
          deltaText={`DWL: ${result.deadweightLossPct.toFixed(2)}% omzet`}
          deltaTone={
            result.lernerMarkupPct <= 22
              ? "positive"
              : result.lernerMarkupPct <= 35
              ? "warning"
              : "negative"
          }
          meta={[
            `Surplus ${result.consumerSurplusIdx.toFixed(0)}/100`,
            `Uji Harga ${result.netPriceChangePct >= 0 ? "+" : ""}${result.netPriceChangePct.toFixed(1)}%`,
          ]}
        />
        <KpiCard
          title="Risiko Kartel Bertahan"
          value={`${result.cartelSurvivalProbPct.toFixed(1)}%`}
          deltaText={`Denda Efektif: ${result.expectedFinePct.toFixed(2)}% omzet`}
          deltaTone={
            result.cartelSurvivalProbPct <= 24
              ? "positive"
              : result.cartelSurvivalProbPct <= 52
              ? "warning"
              : "negative"
          }
          meta={[
            `Deteksi Efektif ${result.effectiveDetectionPct.toFixed(0)}%`,
            `Leniency ${params.leniencyWhistleblowerIdx} pt`,
          ]}
        />
        <KpiCard
          title="Status Persaingan Pasar"
          value={
            result.antitrustStatus === "Pasar Kompetitif & Daya Gentar Kuat"
              ? "Kompetitif & Kuat"
              : result.antitrustStatus ===
                "Konsentrasi Moderat & Pengawasan Aktif"
              ? "Moderat & Diawasi"
              : result.antitrustStatus ===
                "Uji Merger Kritis (Trade-Off Williamson)"
              ? "Uji Williamson"
              : "Kartel & Monopoli"
          }
          deltaText={result.antitrustStatus}
          deltaTone={statusTone(result.antitrustStatus)}
          meta={[
            `Williamson ${result.netMergerWelfareDelta >= 0 ? "+" : ""}${result.netMergerWelfareDelta.toFixed(1)}%`,
            `Anggaran ${params.enforcementBudgetIdx} pt`,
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
              Prasetel Kebijakan Persaingan &amp; Kartel
            </div>
            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {ANTITRUST_PRESETS.map((preset) => (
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

          {/* Group 1: Struktur Pasar & Kolusi */}
          <div className="rounded-lg border border-[#D6D1C7] bg-white p-4 space-y-3">
            <div className="border-b border-[#EDE9E0] pb-2 text-xs font-semibold text-[#121212]">
              Konsentrasi HHI, Kolusi &amp; Hambatan Masuk
            </div>
            {MARKET_STRUCTURE_SLIDERS.map((s) => (
              <div key={s.key} className="space-y-1">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <label
                    htmlFor={`antitrust-${s.key}`}
                    className="font-medium text-[#121212]"
                  >
                    {s.label}
                  </label>
                  <span className="font-mono-tabular shrink-0 font-bold text-[#B45309]">
                    {params[s.key]} {s.unit}
                  </span>
                </div>
                <input
                  id={`antitrust-${s.key}`}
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

          {/* Group 2: Penegakan Hukum, Denda & Efisiensi Merger */}
          <div className="rounded-lg border border-[#D6D1C7] bg-white p-4 space-y-3">
            <div className="border-b border-[#EDE9E0] pb-2 text-xs font-semibold text-[#121212]">
              Penegakan Hukum, Leniency &amp; Uji Merger
            </div>
            {ENFORCEMENT_SLIDERS.map((s) => (
              <div key={s.key} className="space-y-1">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <label
                    htmlFor={`antitrust-${s.key}`}
                    className="font-medium text-[#121212]"
                  >
                    {s.label}
                  </label>
                  <span className="font-mono-tabular shrink-0 font-bold text-[#006BA2]">
                    {params[s.key]} {s.unit}
                  </span>
                </div>
                <input
                  id={`antitrust-${s.key}`}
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
            aria-label="Tab analisis simulator persaingan usaha dan kartel"
            className="flex items-center gap-1 overflow-x-auto rounded-md border border-[#D6D1C7] bg-[#FAF8F5] p-1"
          >
            {[
              {
                id: "dynamics" as const,
                label: "Dinamika 10 Thn & Sektor",
                icon: Scale,
              },
              {
                id: "sensitivity" as const,
                label: "Sensitivitas",
                icon: TrendingUp,
              },
              { id: "cases" as const, label: "Kasus RI & Global", icon: Globe },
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
                Diagnosis Persaingan Pasar ({activeCase.shortLabel})
              </span>
              <span
                className="font-mono-tabular font-bold"
                style={{ color: statusColor(result.antitrustStatus) }}
              >
                {result.antitrustStatus}
              </span>
            </div>
            <p className="text-xs leading-relaxed text-[#2C2A27]">
              {result.policySummary}
            </p>
          </div>

          {/* TAB 1: 10-YEAR DYNAMICS & 4 MARKET SEGMENTS */}
          {activeTab === "dynamics" && (
            <div className="space-y-4">
              <ChartContainer
                title="Dinamika 10 Tahun — Markup Lerner, Kartel & Surplus Konsumen"
                subtitle="Membandingkan penegakan hukum aktif KPPU melawan jalur tanpa pengawasan monopoli"
                option={timelineChartOption}
                height={265}
                rightSlot={
                  <div className="flex items-center gap-1 rounded border border-[#D6D1C7] bg-[#FAF8F5] p-0.5">
                    <button
                      type="button"
                      onClick={() => setTimelineMode("markup_survival")}
                      className={`whitespace-nowrap shrink-0 rounded px-2 py-1 text-[11px] font-medium transition-colors ${
                        timelineMode === "markup_survival"
                          ? "bg-[#121212] text-white"
                          : "text-[#3F3D39] hover:text-[#121212]"
                      }`}
                    >
                      Markup &amp; Kartel
                    </button>
                    <button
                      type="button"
                      onClick={() => setTimelineMode("consumer_surplus")}
                      className={`whitespace-nowrap shrink-0 rounded px-2 py-1 text-[11px] font-medium transition-colors ${
                        timelineMode === "consumer_surplus"
                          ? "bg-[#121212] text-white"
                          : "text-[#3F3D39] hover:text-[#121212]"
                      }`}
                    >
                      Surplus Konsumen
                    </button>
                  </div>
                }
              />

              <ChartContainer
                title="Konsentrasi HHI, Markup Lerner & Kerugian Bobot Mati Lintas 4 Sektor"
                subtitle="Menyoroti tingginya sensitivitas harga pada sektor pangan pokok yang inelastis dan efek jaringan platform digital"
                option={segmentsChartOption}
                height={260}
              />

              {/* 4-Segment Breakdown Table */}
              <div className="overflow-x-auto rounded-lg border border-[#D6D1C7] bg-white">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#E6E2DA] bg-[#FAF8F5] text-[11px] font-semibold text-[#59554E]">
                    <tr>
                      <th className="px-3 py-2">Sektor Industri</th>
                      <th className="px-3 py-2 text-right">Indeks HHI</th>
                      <th className="px-3 py-2 text-right">Markup Lerner</th>
                      <th className="px-3 py-2 text-right">DWL (% Omzet)</th>
                      <th className="px-3 py-2">Fokus Regulasi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EDE9E0]">
                    {result.segments.map((seg) => (
                      <tr key={seg.segmentId} className="hover:bg-[#FAF8F5]/70">
                        <td className="px-3 py-2">
                          <div className="font-semibold text-[#121212]">
                            {seg.label}
                          </div>
                          <div className="text-[11px] text-[#59554E]">
                            {seg.description}
                          </div>
                        </td>
                        <td className="font-mono-tabular px-3 py-2 text-right font-semibold text-[#006BA2]">
                          {seg.segmentHhi.toLocaleString("id-ID")}
                        </td>
                        <td className="font-mono-tabular px-3 py-2 text-right font-bold text-[#E3120B]">
                          {seg.lernerMarkupPct.toFixed(1)}%
                        </td>
                        <td className="font-mono-tabular px-3 py-2 text-right font-semibold text-[#B45309]">
                          {seg.deadweightLossPct.toFixed(2)}%
                        </td>
                        <td className="px-3 py-2 text-[11px] text-[#3F3D39]">
                          {seg.structuralNote}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 2: SENSITIVITY SWEEPS */}
          {activeTab === "sensitivity" && (
            <div className="space-y-4">
              <ChartContainer
                title="Sensitivitas 1 — Probabilitas Deteksi (5%–75%) & Program Leniency"
                subtitle="Memadukan deteksi digital dengan pengampunan pelapor meruntuhkan kartel jauh lebih cepat dibanding denda saja"
                option={deterrenceSweepOption}
                height={255}
              />

              <ChartContainer
                title="Sensitivitas 2 — Konsentrasi Pasar HHI (800–6.500) vs Indeks Lerner"
                subtitle="Kenaikan konsentrasi mendorong markup harga dan kerugian bobot mati sekaligus menggerus surplus konsumen"
                option={hhiSweepOption}
                height={245}
              />

              <ChartContainer
                title="Sensitivitas 3 — Uji Efisiensi Merger Williamson (Sinergi Biaya 0%–18%)"
                subtitle="Menunjukkan titik impas penghematan biaya marginal yang diperlukan agar merger tidak menaikkan harga konsumen"
                option={mergerSweepOption}
                height={245}
              />
            </div>
          )}

          {/* TAB 3: INDONESIA & GLOBAL CASE STUDIES */}
          {activeTab === "cases" && (
            <div className="space-y-4">
              <ChartContainer
                title="Perbandingan Lintas Yurisdiksi — KPPU RI vs Uni Eropa DMA, AS FTC, Jepang & Korea"
                subtitle="Bandingkan markup Lerner, risiko kartel bertahan, indeks HHI, dan daya gentar denda Becker–Stigler"
                option={globalBenchmarkOption}
                height={265}
                rightSlot={
                  <div className="flex items-center gap-1 rounded border border-[#D6D1C7] bg-[#FAF8F5] p-0.5">
                    <button
                      type="button"
                      onClick={() => setGlobalMode("markup_cartel")}
                      className={`whitespace-nowrap shrink-0 rounded px-2 py-1 text-[11px] font-medium transition-colors ${
                        globalMode === "markup_cartel"
                          ? "bg-[#121212] text-white"
                          : "text-[#3F3D39] hover:text-[#121212]"
                      }`}
                    >
                      Markup vs Kartel
                    </button>
                    <button
                      type="button"
                      onClick={() => setGlobalMode("hhi_deterrence")}
                      className={`whitespace-nowrap shrink-0 rounded px-2 py-1 text-[11px] font-medium transition-colors ${
                        globalMode === "hhi_deterrence"
                          ? "bg-[#121212] text-white"
                          : "text-[#3F3D39] hover:text-[#121212]"
                      }`}
                    >
                      HHI vs Denda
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
                      <span>HHI: {sim.postMergerHhi.toLocaleString("id-ID")}</span>
                      <span>Markup: {sim.lernerMarkupPct.toFixed(1)}%</span>
                      <span>Kartel: {sim.cartelSurvivalProbPct.toFixed(0)}%</span>
                      <span>Denda: {sim.expectedFinePct.toFixed(2)}%</span>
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
                      Simpan Skenario Persaingan Usaha &amp; Kartel (Maks. 6 Slot)
                    </h3>
                    <p className="text-[11px] text-[#59554E]">
                      Simpan kombinasi HHI, denda omzet, program leniency, dan efisiensi merger di browser lokal.
                    </p>
                  </div>
                  {savedScenarios.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setSavedScenarios(clearAntitrustScenarios());
                        setStatusNotice({
                          text: "Semua skenario persaingan usaha tersimpan telah dihapus.",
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
                    placeholder="Contoh: Denda 12% + Leniency 85 pt + ΔHHI 200"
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
                  Belum ada skenario persaingan usaha &amp; kartel tersimpan. Sesuaikan slider di kiri lalu simpan skenario Anda di sini.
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
                              {sc.caseLabel} · {sc.antitrustStatus}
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
                                setSavedScenarios(deleteAntitrustScenario(sc.id))
                              }
                              className="rounded border border-[#D6D1C7] bg-white p-1 text-[#59554E] hover:border-[#B91C1C] hover:text-[#B91C1C]"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </div>

                        <div className="font-mono-tabular flex flex-wrap items-center gap-3 text-[11px] text-[#3F3D39]">
                          <span>HHI: {sc.postMergerHhi.toLocaleString("id-ID")}</span>
                          <span>Markup: {sc.lernerMarkupPct.toFixed(1)}%</span>
                          <span>Kartel: {sc.cartelSurvivalProbPct.toFixed(1)}%</span>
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
                          <th className="px-3 py-2 text-right">HHI</th>
                          <th className="px-3 py-2 text-right">Markup</th>
                          <th className="px-3 py-2 text-right">Kartel</th>
                          <th className="px-3 py-2 text-right">Surplus Konsumen</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EDE9E0]">
                        {savedScenarios.map((sc) => (
                          <tr key={`tbl-${sc.id}`}>
                            <td className="px-3 py-2 font-semibold text-[#121212]">
                              {sc.name}
                            </td>
                            <td className="font-mono-tabular px-3 py-2 text-right font-semibold text-[#006BA2]">
                              {sc.postMergerHhi.toLocaleString("id-ID")}
                            </td>
                            <td className="font-mono-tabular px-3 py-2 text-right text-[#B45309]">
                              {sc.lernerMarkupPct.toFixed(1)}%
                            </td>
                            <td className="font-mono-tabular px-3 py-2 text-right font-semibold text-[#E3120B]">
                              {sc.cartelSurvivalProbPct.toFixed(1)}%
                            </td>
                            <td className="font-mono-tabular px-3 py-2 text-right font-bold text-[#146C43]">
                              {sc.consumerSurplusIdx.toFixed(0)}/100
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
