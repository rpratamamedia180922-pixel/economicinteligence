import { useMemo, useState } from "react";
import * as echarts from "echarts";
import {
  Anchor,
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
  ConnectivityStatus,
  DEFAULT_MARITIME_PARAMS,
  MARITIME_CASE_STUDIES,
  MARITIME_PRESETS,
  MaritimeCaseStudy,
  MaritimeLogisticsParams,
  SavedMaritimeScenario,
  buildBackhaulSubsidySweep,
  buildBunkerResilienceSweep,
  buildDwellTimeLogisticsSweep,
  clearMaritimeScenarios,
  deleteMaritimeScenario,
  loadSavedMaritimeScenarios,
  runMaritimeLogisticsSimulation,
  saveMaritimeScenario,
} from "../engines/maritimeLogisticsEngine";

type MaritimeTab = "corridors" | "sensitivity" | "cases" | "scenarios";
type TimelineMetric = "logistics" | "disparity";
type BunkerMetric = "logistics" | "disparity";
type GlobalBenchmarkMode = "cost_disparity" | "backhaul_connectivity";

function statusColor(status: ConnectivityStatus): string {
  if (status === "Koridor Terintegrasi & Efisien") return "#146C43";
  if (status === "Transisi Tol Laut Produktif") return "#006BA2";
  if (status === "Ketergantungan Subsidi Angkut") return "#B45309";
  return "#E3120B";
}

function statusTone(
  status: ConnectivityStatus
): "positive" | "negative" | "warning" | "neutral" {
  if (status === "Koridor Terintegrasi & Efisien") return "positive";
  if (status === "Transisi Tol Laut Produktif") return "neutral";
  if (status === "Ketergantungan Subsidi Angkut") return "warning";
  return "negative";
}

interface SliderSpec {
  key: keyof MaritimeLogisticsParams;
  label: string;
  min: number;
  max: number;
  step: number;
  unit: string;
  hint: string;
}

const INFRA_SLIDERS: SliderSpec[] = [
  {
    key: "dwellDays",
    label: "Waktu Inap Pelabuhan (Dwell Time)",
    min: 1.5,
    max: 8.0,
    step: 0.1,
    unit: "hari",
    hint: "Rata-rata waktu bongkar muat hingga keluar gerbang pelabuhan.",
  },
  {
    key: "backhaulRatio",
    label: "Rasio Muatan Balik Timur–Barat",
    min: 10,
    max: 85,
    step: 1,
    unit: "%",
    hint: "Persentase kapasitas kapal terisi komoditas balik dari wilayah tujuan.",
  },
  {
    key: "hubSpokeIndex",
    label: "Konsolidasi Hub & Spoke",
    min: 20,
    max: 95,
    step: 1,
    unit: "poin",
    hint: "Keteraturan jadwal pelabuhan pengumpul (hub) dan pengumpan (feeder).",
  },
  {
    key: "coldChainShare",
    label: "Pangsa Rantai Dingin Perikanan",
    min: 10,
    max: 90,
    step: 1,
    unit: "%",
    hint: "Ketersediaan kontainer berpendingin dan gudang beku kawasan timur.",
  },
  {
    key: "customsDigital",
    label: "Otomasi Manifes & Bea Cukai",
    min: 20,
    max: 95,
    step: 1,
    unit: "poin",
    hint: "Efisiensi layanan digital satu pintu (INSW/single submission).",
  },
];

const POLICY_SHOCK_SLIDERS: SliderSpec[] = [
  {
    key: "tolLautSubsidy",
    label: "Subsidi Tarif Angkut Tol Laut (PSO)",
    min: 0,
    max: 70,
    step: 1,
    unit: "%",
    hint: "Diskon tarif pengapalan rute perintis yang ditanggung APBN.",
  },
  {
    key: "fleetEfficiency",
    label: "Modernisasi Armada & Kabotase",
    min: 25,
    max: 95,
    step: 1,
    unit: "poin",
    hint: "Usia kapal, konsumsi bahan bakar, dan produktivitas muatan Ro-Ro/kontainer.",
  },
  {
    key: "easternOutputGrowth",
    label: "Pertumbuhan Industri Kawasan Timur",
    min: 1,
    max: 10,
    step: 0.5,
    unit: "%/thn",
    hint: "Laju ekspansi hilirisasi perikanan, agro, dan manufaktur regional.",
  },
  {
    key: "bunkerShock",
    label: "Guncangan Harga BBM Kapal",
    min: -20,
    max: 80,
    step: 5,
    unit: "%",
    hint: "Deviasi harga bahan bakar maritim dan biaya kepatuhan karbon.",
  },
  {
    key: "weatherDisruption",
    label: "Risiko Cuaca & Chokepoint Selat",
    min: 5,
    max: 75,
    step: 1,
    unit: "%",
    hint: "Frekuensi keterlambatan akibat gelombang tinggi atau kepadatan selat.",
  },
];

export function MaritimeLogisticsSimulator() {
  const [activeTab, setActiveTab] = useState<MaritimeTab>("corridors");
  const [selectedCaseId, setSelectedCaseId] = useState<string>(
    MARITIME_CASE_STUDIES[0].id
  );
  const [params, setParams] = useState<MaritimeLogisticsParams>({
    ...DEFAULT_MARITIME_PARAMS,
  });
  const [timelineMetric, setTimelineMetric] =
    useState<TimelineMetric>("logistics");
  const [bunkerMetric, setBunkerMetric] = useState<BunkerMetric>("logistics");
  const [globalMode, setGlobalMode] =
    useState<GlobalBenchmarkMode>("cost_disparity");
  const [savedScenarios, setSavedScenarios] = useState<SavedMaritimeScenario[]>(
    () => loadSavedMaritimeScenarios()
  );
  const [scenarioName, setScenarioName] = useState<string>("");
  const [statusNotice, setStatusNotice] = useState<{
    text: string;
    tone: "info" | "warn";
  } | null>(null);

  const activeCase =
    MARITIME_CASE_STUDIES.find((c) => c.id === selectedCaseId) ??
    MARITIME_CASE_STUDIES[0];

  const result = useMemo(
    () => runMaritimeLogisticsSimulation(params),
    [params]
  );

  const backhaulSweep = useMemo(
    () =>
      activeTab === "sensitivity" ? buildBackhaulSubsidySweep(params) : [],
    [activeTab, params]
  );

  const dwellSweep = useMemo(
    () =>
      activeTab === "sensitivity" ? buildDwellTimeLogisticsSweep(params) : [],
    [activeTab, params]
  );

  const bunkerSweep = useMemo(
    () =>
      activeTab === "sensitivity" ? buildBunkerResilienceSweep(params) : [],
    [activeTab, params]
  );

  const globalBenchmarks = useMemo(() => {
    return MARITIME_CASE_STUDIES.map((cs) => ({
      cs,
      sim: runMaritimeLogisticsSimulation(cs.defaultParams),
    }));
  }, []);

  const handleSelectCase = (id: string) => {
    const next = MARITIME_CASE_STUDIES.find((c) => c.id === id);
    if (!next) return;
    setSelectedCaseId(id);
    setParams({ ...next.defaultParams });
    setStatusNotice({
      text: `Studi kasus ${next.shortLabel} dimuat (${next.categoryTag}).`,
      tone: "info",
    });
  };

  const handleApplyPreset = (presetId: string) => {
    const preset = MARITIME_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setParams({ ...preset.params });
    setStatusNotice({
      text: `Prasetel "${preset.label}" diterapkan ke simulasi maritim.`,
      tone: "info",
    });
  };

  const handleReset = () => {
    setSelectedCaseId(MARITIME_CASE_STUDIES[0].id);
    setParams({ ...DEFAULT_MARITIME_PARAMS });
    setStatusNotice({
      text: "Parameter dikembalikan ke basis Koridor Indonesia Timur (Tol Laut).",
      tone: "info",
    });
  };

  const handleLoadCase = (cs: MaritimeCaseStudy) => {
    setSelectedCaseId(cs.id);
    setParams({ ...cs.defaultParams });
    setActiveTab("corridors");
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
    const next = saveMaritimeScenario(trimmed, activeCase, params, result);
    setSavedScenarios(next);
    setScenarioName("");
    setStatusNotice({
      text: `Skenario "${trimmed}" tersimpan (${next.length}/6 slot terisi).`,
      tone: "info",
    });
  };

  const handleLoadScenario = (sc: SavedMaritimeScenario) => {
    setSelectedCaseId(sc.caseId);
    setParams({ ...sc.params });
    setActiveTab("corridors");
    setStatusNotice({
      text: `Skenario "${sc.name}" dimuat kembali ke simulator.`,
      tone: "info",
    });
  };

  // Tab 1 Chart A: 12-Year Logistics Trajectory (With Reform vs Counterfactual)
  const timelineChartOption = useMemo<echarts.EChartsCoreOption>(() => {
    const labels = result.timeline.map((t) => t.label);
    const isLogistics = timelineMetric === "logistics";
    return {
      ...TERMINAL_CHART_BASE,
      legend: {
        top: 0,
        right: 0,
        itemWidth: 12,
        itemHeight: 8,
        textStyle: { fontSize: 11, color: "#3F3D39" },
      },
      grid: { top: 34, left: 48, right: 20, bottom: 24, containLabel: true },
      xAxis: {
        type: "category",
        data: labels,
        axisLine: { lineStyle: { color: "#D6D1C7" } },
        axisLabel: { color: "#59554E", fontSize: 11 },
      },
      yAxis: {
        type: "value",
        name: isLogistics ? "% PDB" : "Disparitas (%)",
        nameTextStyle: { color: "#59554E", fontSize: 10 },
        splitLine: { lineStyle: { color: "#EDE9E0" } },
        axisLabel: { color: "#59554E", fontSize: 11 },
      },
      series: [
        {
          name: isLogistics
            ? "Biaya Logistik Aktif (% PDB)"
            : "Disparitas Timur–Barat Aktif (%)",
          type: "line",
          smooth: true,
          symbol: "circle",
          symbolSize: 6,
          lineStyle: { width: 2.5, color: "#006BA2" },
          itemStyle: { color: "#006BA2" },
          areaStyle: { color: "rgba(0, 107, 162, 0.09)" },
          data: result.timeline.map((t) =>
            isLogistics ? t.logisticsCostPctGdp : t.eastWestPriceDisparityPct
          ),
        },
        {
          name: isLogistics
            ? "Baseline Tanpa Reformasi (% PDB)"
            : "Baseline Tanpa Tol Laut (%)",
          type: "line",
          smooth: true,
          symbol: "none",
          lineStyle: { width: 2, type: "dashed", color: "#E3120B" },
          itemStyle: { color: "#E3120B" },
          data: result.timeline.map((t) =>
            isLogistics
              ? t.counterfactualLogisticsPct
              : t.counterfactualDisparityPct
          ),
        },
      ],
    };
  }, [result.timeline, timelineMetric]);

  // Tab 1 Chart B: Samuelson Iceberg Cost Decomposition across 4 Archipelagic Corridors
  const corridorChartOption = useMemo<echarts.EChartsCoreOption>(() => {
    const labels = result.corridors.map((c) => c.label);
    return {
      ...TERMINAL_CHART_BASE,
      legend: {
        top: 0,
        right: 0,
        itemWidth: 10,
        itemHeight: 8,
        textStyle: { fontSize: 10.5, color: "#3F3D39" },
      },
      grid: { top: 38, left: 48, right: 20, bottom: 24, containLabel: true },
      xAxis: {
        type: "category",
        data: labels,
        axisLine: { lineStyle: { color: "#D6D1C7" } },
        axisLabel: { color: "#59554E", fontSize: 11 },
      },
      yAxis: {
        type: "value",
        name: "Beban Biaya Esberg (%)",
        nameTextStyle: { color: "#59554E", fontSize: 10 },
        splitLine: { lineStyle: { color: "#EDE9E0" } },
        axisLabel: { color: "#59554E", fontSize: 11 },
      },
      series: [
        {
          name: "Tarif Dasar Pelayaran",
          type: "bar",
          stack: "cost",
          barMaxWidth: 38,
          itemStyle: { color: "#006BA2" },
          data: result.corridors.map((c) => c.baseFreightPct),
        },
        {
          name: "Kongesti & Dwell Time",
          type: "bar",
          stack: "cost",
          barMaxWidth: 38,
          itemStyle: { color: "#B45309" },
          data: result.corridors.map((c) => c.dwellCongestionPct),
        },
        {
          name: "Penalti Muatan Balik Kosong",
          type: "bar",
          stack: "cost",
          barMaxWidth: 38,
          itemStyle: { color: "#E3120B" },
          data: result.corridors.map((c) => c.emptyBackhaulPct),
        },
        {
          name: "BBM & Risiko Cuaca",
          type: "bar",
          stack: "cost",
          barMaxWidth: 38,
          itemStyle: { color: "#66625A" },
          data: result.corridors.map((c) => c.bunkerChokepointPct),
        },
        {
          name: "Pengurangan Subsidi PSO",
          type: "bar",
          stack: "offset",
          barMaxWidth: 20,
          itemStyle: { color: "#146C43" },
          data: result.corridors.map((c) => -c.subsidyOffsetPct),
        },
      ],
    };
  }, [result.corridors]);

  // Tab 2 Chart A: Backhaul Ratio vs Tol Laut Subsidy Sensitivity
  const backhaulSweepOption = useMemo<echarts.EChartsCoreOption>(() => {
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
        data: backhaulSweep.map((d) => `${d.backhaulRatio}%`),
        axisLine: { lineStyle: { color: "#D6D1C7" } },
        axisLabel: { color: "#59554E", fontSize: 11 },
      },
      yAxis: [
        {
          type: "value",
          name: "Disparitas (%)",
          nameTextStyle: { color: "#59554E", fontSize: 10 },
          splitLine: { lineStyle: { color: "#EDE9E0" } },
          axisLabel: { color: "#59554E", fontSize: 11 },
        },
        {
          type: "value",
          name: "Beban APBN (Rp T)",
          nameTextStyle: { color: "#146C43", fontSize: 10 },
          splitLine: { show: false },
          axisLabel: { color: "#146C43", fontSize: 11 },
        },
      ],
      series: [
        {
          name: "Disparitas Tanpa Subsidi (%)",
          type: "line",
          smooth: true,
          lineStyle: { width: 2, type: "dashed", color: "#E3120B" },
          itemStyle: { color: "#E3120B" },
          data: backhaulSweep.map((d) => d.disparityZeroSubsidy),
        },
        {
          name: "Disparitas dgn Subsidi PSO (%)",
          type: "line",
          smooth: true,
          lineStyle: { width: 2.5, color: "#006BA2" },
          itemStyle: { color: "#006BA2" },
          data: backhaulSweep.map((d) => d.disparityWithSubsidy),
        },
        {
          name: "Beban Subsidi PSO (Rp T/thn)",
          type: "bar",
          yAxisIndex: 1,
          barMaxWidth: 20,
          itemStyle: { color: "rgba(20, 108, 67, 0.35)" },
          data: backhaulSweep.map((d) => d.fiscalCostWithSubsidy),
        },
      ],
    };
  }, [backhaulSweep]);

  // Tab 2 Chart B: Dwell Time vs Logistics Cost % GDP & Cold Chain Spoilage
  const dwellSweepOption = useMemo<echarts.EChartsCoreOption>(() => {
    return {
      ...TERMINAL_CHART_BASE,
      legend: {
        top: 0,
        right: 0,
        itemWidth: 12,
        itemHeight: 8,
        textStyle: { fontSize: 10.5, color: "#3F3D39" },
      },
      grid: { top: 36, left: 48, right: 20, bottom: 24, containLabel: true },
      xAxis: {
        type: "category",
        data: dwellSweep.map((d) => `${d.dwellDays} hr`),
        axisLine: { lineStyle: { color: "#D6D1C7" } },
        axisLabel: { color: "#59554E", fontSize: 11 },
      },
      yAxis: {
        type: "value",
        name: "Persentase (%)",
        nameTextStyle: { color: "#59554E", fontSize: 10 },
        splitLine: { lineStyle: { color: "#EDE9E0" } },
        axisLabel: { color: "#59554E", fontSize: 11 },
      },
      series: [
        {
          name: "Biaya Logistik (% PDB)",
          type: "line",
          smooth: true,
          lineStyle: { width: 2.5, color: "#E3120B" },
          itemStyle: { color: "#E3120B" },
          data: dwellSweep.map((d) => d.logisticsCostPctGdp),
        },
        {
          name: "Susut Rantai Dingin (%)",
          type: "line",
          smooth: true,
          lineStyle: { width: 2.2, color: "#B45309" },
          itemStyle: { color: "#B45309" },
          data: dwellSweep.map((d) => d.coldChainSpoilagePct),
        },
      ],
    };
  }, [dwellSweep]);

  // Tab 2 Chart C: Bunker Fuel Shock Resilience (Legacy vs Modern Fleet)
  const bunkerSweepOption = useMemo<echarts.EChartsCoreOption>(() => {
    const isLog = bunkerMetric === "logistics";
    return {
      ...TERMINAL_CHART_BASE,
      legend: {
        top: 0,
        right: 0,
        itemWidth: 12,
        itemHeight: 8,
        textStyle: { fontSize: 10.5, color: "#3F3D39" },
      },
      grid: { top: 36, left: 48, right: 20, bottom: 24, containLabel: true },
      xAxis: {
        type: "category",
        data: bunkerSweep.map((d) => `${d.bunkerShock >= 0 ? "+" : ""}${d.bunkerShock}%`),
        axisLine: { lineStyle: { color: "#D6D1C7" } },
        axisLabel: { color: "#59554E", fontSize: 11 },
      },
      yAxis: {
        type: "value",
        name: isLog ? "Biaya Logistik (% PDB)" : "Disparitas (%)",
        nameTextStyle: { color: "#59554E", fontSize: 10 },
        splitLine: { lineStyle: { color: "#EDE9E0" } },
        axisLabel: { color: "#59554E", fontSize: 11 },
      },
      series: [
        {
          name: "Armada Tua & Manifes Manual",
          type: "line",
          smooth: true,
          lineStyle: { width: 2.2, color: "#E3120B" },
          itemStyle: { color: "#E3120B" },
          data: bunkerSweep.map((d) =>
            isLog ? d.costLegacyFleetPct : d.disparityLegacyPct
          ),
        },
        {
          name: "Armada Modern & Digital Penuh",
          type: "line",
          smooth: true,
          lineStyle: { width: 2.5, color: "#146C43" },
          itemStyle: { color: "#146C43" },
          data: bunkerSweep.map((d) =>
            isLog ? d.costModernFleetPct : d.disparityModernPct
          ),
        },
      ],
    };
  }, [bunkerSweep, bunkerMetric]);

  // Tab 3 Chart: Global & Indonesian Corridor Benchmark Comparison
  const globalBenchmarkOption = useMemo<echarts.EChartsCoreOption>(() => {
    const labels = globalBenchmarks.map((b) => b.cs.shortLabel);
    const isCostDisparity = globalMode === "cost_disparity";
    return {
      ...TERMINAL_CHART_BASE,
      legend: {
        top: 0,
        right: 0,
        itemWidth: 12,
        itemHeight: 8,
        textStyle: { fontSize: 11, color: "#3F3D39" },
      },
      grid: { top: 38, left: 48, right: 20, bottom: 28, containLabel: true },
      xAxis: {
        type: "category",
        data: labels,
        axisLine: { lineStyle: { color: "#D6D1C7" } },
        axisLabel: { color: "#59554E", fontSize: 10.5, interval: 0, rotate: 12 },
      },
      yAxis: {
        type: "value",
        name: isCostDisparity ? "Persentase (%)" : "Skor / Persentase",
        nameTextStyle: { color: "#59554E", fontSize: 10 },
        splitLine: { lineStyle: { color: "#EDE9E0" } },
        axisLabel: { color: "#59554E", fontSize: 11 },
      },
      series: [
        {
          name: isCostDisparity
            ? "Biaya Logistik (% PDB)"
            : "Muatan Balik Efektif (%)",
          type: "bar",
          barMaxWidth: 26,
          itemStyle: { color: isCostDisparity ? "#006BA2" : "#146C43" },
          data: globalBenchmarks.map((b) =>
            isCostDisparity
              ? b.sim.logisticsCostPctGdp
              : b.sim.effectiveBackhaulPct
          ),
        },
        {
          name: isCostDisparity
            ? "Disparitas Harga Regional (%)"
            : "Indeks Konektivitas Maritim (0–100)",
          type: "bar",
          barMaxWidth: 26,
          itemStyle: { color: isCostDisparity ? "#E3120B" : "#B45309" },
          data: globalBenchmarks.map((b) =>
            isCostDisparity
              ? b.sim.eastWestPriceDisparityPct
              : b.sim.maritimeConnectivityIdx
          ),
        },
      ],
    };
  }, [globalBenchmarks, globalMode]);

  return (
    <section
      id="maritime-logistics-simulator"
      className="glass-bento p-5 space-y-5 scroll-mt-28"
    >
      {/* Header & Case Study Quick Strip */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E6E2DA] pb-3.5">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#59554E]">
            <Anchor className="h-3.5 w-3.5 text-[#006BA2]" aria-hidden="true" />
            <span>Ekonomi Spasial Krugman</span>
            <span aria-hidden="true">·</span>
            <span>Biaya Esberg Samuelson</span>
            <span aria-hidden="true">·</span>
            <span>Muatan Balik &amp; PSO Tol Laut</span>
          </div>
          <h2 className="mt-1 font-serif text-xl font-bold leading-snug text-[#121212]">
            Simulator Ekonomi Maritim, Logistik Kepulauan &amp; Biaya Tol Laut
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-[#59554E] max-w-4xl">
            Bandingkan dampak pemangkasan waktu inap pelabuhan, agregasi muatan balik rantai dingin, dan subsidi tarif Tol Laut terhadap disparitas harga antarwilayah serta daya saing biaya logistik nasional.
          </p>
        </div>

        <button
          type="button"
          onClick={handleReset}
          className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-[#D6D1C7] bg-white px-3 py-1.5 text-xs font-semibold text-[#121212] transition-colors duration-150 hover:border-[#E3120B] hover:text-[#E3120B]"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          Reset Basis RI Timur
        </button>
      </div>

      {/* Case Selector Strip */}
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="mr-1 text-[11px] font-semibold text-[#59554E]">
          Koridor &amp; Benchmark:
        </span>
        {MARITIME_CASE_STUDIES.map((cs) => {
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
          title="Biaya Logistik Nasional"
          value={`${result.logisticsCostPctGdp.toFixed(1)}% PDB`}
          deltaText={
            result.logisticsCostPctGdp <= 12.8
              ? "Setara Benchmark Global"
              : result.logisticsCostPctGdp <= 16.5
              ? "Zona Reformasi"
              : "Beban Friksi Tinggi"
          }
          deltaTone={
            result.logisticsCostPctGdp <= 12.8
              ? "positive"
              : result.logisticsCostPctGdp <= 16.5
              ? "neutral"
              : "negative"
          }
          meta={[
            `Dwell ${params.dwellDays.toFixed(1)} hr`,
            `Susut dingin ${result.coldChainSpoilagePct}%`,
          ]}
        />
        <KpiCard
          title="Disparitas Harga Timur–Barat"
          value={`+${result.eastWestPriceDisparityPct.toFixed(1)}%`}
          deltaText={`Pulau Terluar: +${result.corridors[3].netIcebergMarkupPct.toFixed(1)}%`}
          deltaTone={
            result.eastWestPriceDisparityPct <= 16.5
              ? "positive"
              : result.eastWestPriceDisparityPct <= 27.5
              ? "warning"
              : "negative"
          }
          meta={[
            `Indeks Terkirim Timur ${result.corridors[2].deliveredPriceIdx}`,
            `Subsidi ${params.tolLautSubsidy}%`,
          ]}
        />
        <KpiCard
          title="Muatan Balik & Beban APBN"
          value={`${result.effectiveBackhaulPct.toFixed(1)}%`}
          deltaText={`PSO Rp ${result.annualFiscalSubsidyTrillionIdr.toFixed(2)} T/thn`}
          deltaTone={
            result.effectiveBackhaulPct >= 55
              ? "positive"
              : result.effectiveBackhaulPct >= 35
              ? "neutral"
              : "warning"
          }
          meta={[
            `Efisiensi Subsidi ${result.subsidyEfficiencyScore}/100`,
            `Rantai Dingin ${params.coldChainShare}%`,
          ]}
        />
        <KpiCard
          title="Status Konektivitas Maritim"
          value={`${result.maritimeConnectivityIdx.toFixed(0)} / 100`}
          deltaText={result.connectivityStatus}
          deltaTone={statusTone(result.connectivityStatus)}
          meta={[
            `Hub & Spoke ${params.hubSpokeIndex} poin`,
            `Armada ${params.fleetEfficiency} poin`,
          ]}
        />
      </div>

      {/* Main Two-Zone Educational Sandbox */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-start">
        {/* LEFT CONTROL DECK (Sliders + Quick Presets) */}
        <div className="space-y-4 lg:col-span-5">
          {/* Quick Presets */}
          <div className="rounded-lg border border-[#D6D1C7] bg-[#FAF8F5] p-3.5 space-y-2.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#121212]">
              <Sliders className="h-3.5 w-3.5 text-[#E3120B]" aria-hidden="true" />
              Prasetel Eksperimen Kebijakan Maritim
            </div>
            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {MARITIME_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  title={preset.description}
                  onClick={() => handleApplyPreset(preset.id)}
                  className="rounded border border-[#D6D1C7] bg-white px-2.5 py-2 text-left text-[11px] font-medium text-[#121212] transition-colors duration-150 hover:border-[#E3120B] hover:text-[#E3120B]"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          {/* Group 1: Pelabuhan, Muatan Balik & Digital */}
          <div className="rounded-lg border border-[#D6D1C7] bg-white p-4 space-y-3">
            <div className="border-b border-[#EDE9E0] pb-2 text-xs font-semibold text-[#121212]">
              Infrastruktur Pelabuhan &amp; Muatan Balik
            </div>
            {INFRA_SLIDERS.map((s) => (
              <div key={s.key} className="space-y-1">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <label
                    htmlFor={`maritime-${s.key}`}
                    className="font-medium text-[#121212]"
                  >
                    {s.label}
                  </label>
                  <span className="font-mono-tabular shrink-0 font-bold text-[#006BA2]">
                    {params[s.key]} {s.unit}
                  </span>
                </div>
                <input
                  id={`maritime-${s.key}`}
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

          {/* Group 2: Subsidi Tol Laut, Armada & Guncangan Eksternal */}
          <div className="rounded-lg border border-[#D6D1C7] bg-white p-4 space-y-3">
            <div className="border-b border-[#EDE9E0] pb-2 text-xs font-semibold text-[#121212]">
              Subsidi Tol Laut, Armada &amp; Guncangan Eksternal
            </div>
            {POLICY_SHOCK_SLIDERS.map((s) => (
              <div key={s.key} className="space-y-1">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <label
                    htmlFor={`maritime-${s.key}`}
                    className="font-medium text-[#121212]"
                  >
                    {s.label}
                  </label>
                  <span className="font-mono-tabular shrink-0 font-bold text-[#E3120B]">
                    {s.key === "bunkerShock" && params[s.key] > 0 ? "+" : ""}
                    {params[s.key]} {s.unit}
                  </span>
                </div>
                <input
                  id={`maritime-${s.key}`}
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
                  className="w-full accent-[#E3120B] cursor-pointer"
                />
                <p className="text-[10.5px] leading-snug text-[#59554E]">
                  {s.hint}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* RIGHT VISUAL STAGE (4 Interactive Tabs) */}
        <div className="space-y-4 lg:col-span-7">
          {/* Tab Switcher */}
          <div
            role="tablist"
            aria-label="Tab analisis simulator maritim"
            className="flex items-center gap-1 overflow-x-auto rounded-md border border-[#D6D1C7] bg-[#FAF8F5] p-1"
          >
            {[
              { id: "corridors" as const, label: "Koridor 12 Tahun & Biaya Es", icon: Anchor },
              { id: "sensitivity" as const, label: "Sensitivitas", icon: TrendingUp },
              { id: "cases" as const, label: "Kasus RI & Global", icon: Globe },
              { id: "scenarios" as const, label: `Tersimpan (${savedScenarios.length})`, icon: Bookmark },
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
                Interpretasi Rezim Logistik ({activeCase.shortLabel})
              </span>
              <span
                className="font-mono-tabular font-bold"
                style={{ color: statusColor(result.connectivityStatus) }}
              >
                {result.connectivityStatus}
              </span>
            </div>
            <p className="text-xs leading-relaxed text-[#2C2A27]">
              {result.policySummary}
            </p>
          </div>

          {/* TAB 1: CORRIDORS & 12-YEAR DYNAMICS */}
          {activeTab === "corridors" && (
            <div className="space-y-4">
              <ChartContainer
                title="Dinamika 12 Tahun — Reformasi Struktural vs Tanpa Intervensi"
                subtitle="Perbandingan lintasan biaya logistik nasional (% PDB) dan disparitas harga antarwilayah"
                option={timelineChartOption}
                height={265}
                rightSlot={
                  <div className="flex items-center gap-1 rounded border border-[#D6D1C7] bg-[#FAF8F5] p-0.5">
                    <button
                      type="button"
                      onClick={() => setTimelineMetric("logistics")}
                      className={`whitespace-nowrap shrink-0 rounded px-2 py-1 text-[11px] font-medium transition-colors ${
                        timelineMetric === "logistics"
                          ? "bg-[#121212] text-white"
                          : "text-[#3F3D39] hover:text-[#121212]"
                      }`}
                    >
                      Biaya % PDB
                    </button>
                    <button
                      type="button"
                      onClick={() => setTimelineMetric("disparity")}
                      className={`whitespace-nowrap shrink-0 rounded px-2 py-1 text-[11px] font-medium transition-colors ${
                        timelineMetric === "disparity"
                          ? "bg-[#121212] text-white"
                          : "text-[#3F3D39] hover:text-[#121212]"
                      }`}
                    >
                      Disparitas %
                    </button>
                  </div>
                }
              />

              <ChartContainer
                title="Dekomposisi Biaya Esberg Samuelson per Koridor Jarak"
                subtitle="Rincian beban tarif dasar, waktu inap pelabuhan, penalti muatan balik kosong, BBM, dan potongan subsidi Tol Laut"
                option={corridorChartOption}
                height={275}
              />

              {/* 4-Corridor Tabular Summary */}
              <div className="overflow-x-auto rounded-lg border border-[#D6D1C7] bg-white">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#E6E2DA] bg-[#FAF8F5] text-[11px] font-semibold text-[#59554E]">
                    <tr>
                      <th className="px-3 py-2">Koridor &amp; Rute Contoh</th>
                      <th className="px-3 py-2 text-right">Jarak</th>
                      <th className="px-3 py-2 text-right">Dwell &amp; Kosong</th>
                      <th className="px-3 py-2 text-right">Subsidi PSO</th>
                      <th className="px-3 py-2 text-right">Markup Esberg</th>
                      <th className="px-3 py-2 text-right">Harga Terkirim</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EDE9E0]">
                    {result.corridors.map((c) => (
                      <tr key={c.corridorId} className="hover:bg-[#FAF8F5]/70">
                        <td className="px-3 py-2">
                          <div className="font-semibold text-[#121212]">
                            {c.label}
                          </div>
                          <div className="text-[11px] text-[#59554E]">
                            {c.routeExample}
                          </div>
                        </td>
                        <td className="font-mono-tabular px-3 py-2 text-right text-[#3F3D39]">
                          {c.distanceNm} nm
                        </td>
                        <td className="font-mono-tabular px-3 py-2 text-right text-[#B45309]">
                          +{(c.dwellCongestionPct + c.emptyBackhaulPct).toFixed(1)}%
                        </td>
                        <td className="font-mono-tabular px-3 py-2 text-right text-[#146C43]">
                          -{c.subsidyOffsetPct.toFixed(1)}%
                        </td>
                        <td className="font-mono-tabular px-3 py-2 text-right font-semibold text-[#E3120B]">
                          +{c.netIcebergMarkupPct.toFixed(1)}%
                        </td>
                        <td className="font-mono-tabular px-3 py-2 text-right font-bold text-[#121212]">
                          {c.deliveredPriceIdx.toFixed(1)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 2: MULTI-DIMENSIONAL SENSITIVITY SWEEPS */}
          {activeTab === "sensitivity" && (
            <div className="space-y-4">
              <ChartContainer
                title="Sensitivitas 1 — Rasio Muatan Balik vs Efektivitas Subsidi Tol Laut"
                subtitle="Membandingkan penurunan disparitas harga akibat muatan balik industri timur terhadap ketergantungan subsidi PSO APBN"
                option={backhaulSweepOption}
                height={250}
              />

              <ChartContainer
                title="Sensitivitas 2 — Dampak Waktu Inap Pelabuhan (Dwell Time 1.5–8.0 Hari)"
                subtitle="Pemangkasan dwell time memangkas biaya logistik PDB sekaligus menekan kerusakan produk rantai dingin"
                option={dwellSweepOption}
                height={240}
              />

              <ChartContainer
                title="Sensitivitas 3 — Ketahanan terhadap Guncangan Harga BBM Maritim"
                subtitle="Perbandingan dampak kenaikan harga bunker (-20% s.d. +80%) pada armada tua vs armada modern terdigitalisasi"
                option={bunkerSweepOption}
                height={240}
                rightSlot={
                  <div className="flex items-center gap-1 rounded border border-[#D6D1C7] bg-[#FAF8F5] p-0.5">
                    <button
                      type="button"
                      onClick={() => setBunkerMetric("logistics")}
                      className={`whitespace-nowrap shrink-0 rounded px-2 py-1 text-[11px] font-medium transition-colors ${
                        bunkerMetric === "logistics"
                          ? "bg-[#121212] text-white"
                          : "text-[#3F3D39] hover:text-[#121212]"
                      }`}
                    >
                      % PDB
                    </button>
                    <button
                      type="button"
                      onClick={() => setBunkerMetric("disparity")}
                      className={`whitespace-nowrap shrink-0 rounded px-2 py-1 text-[11px] font-medium transition-colors ${
                        bunkerMetric === "disparity"
                          ? "bg-[#121212] text-white"
                          : "text-[#3F3D39] hover:text-[#121212]"
                      }`}
                    >
                      Disparitas %
                    </button>
                  </div>
                }
              />
            </div>
          )}

          {/* TAB 3: INDONESIA & GLOBAL CASE STUDIES */}
          {activeTab === "cases" && (
            <div className="space-y-4">
              <ChartContainer
                title="Perbandingan Lintas Negara — Indonesia vs Benchmark Maritim Global"
                subtitle="Bandingkan kinerja biaya logistik, disparitas harga regional, muatan balik, dan konektivitas maritim"
                option={globalBenchmarkOption}
                height={265}
                rightSlot={
                  <div className="flex items-center gap-1 rounded border border-[#D6D1C7] bg-[#FAF8F5] p-0.5">
                    <button
                      type="button"
                      onClick={() => setGlobalMode("cost_disparity")}
                      className={`whitespace-nowrap shrink-0 rounded px-2 py-1 text-[11px] font-medium transition-colors ${
                        globalMode === "cost_disparity"
                          ? "bg-[#121212] text-white"
                          : "text-[#3F3D39] hover:text-[#121212]"
                      }`}
                    >
                      Biaya vs Disparitas
                    </button>
                    <button
                      type="button"
                      onClick={() => setGlobalMode("backhaul_connectivity")}
                      className={`whitespace-nowrap shrink-0 rounded px-2 py-1 text-[11px] font-medium transition-colors ${
                        globalMode === "backhaul_connectivity"
                          ? "bg-[#121212] text-white"
                          : "text-[#3F3D39] hover:text-[#121212]"
                      }`}
                    >
                      Muatan Balik vs Konektivitas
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
                        ? "border-[#006BA2] bg-[#F8FBFE]"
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
                    <div className="text-[11px] leading-relaxed text-[#59554E] border-t border-[#EDE9E0] pt-1.5">
                      <strong className="text-[#121212]">Pelajaran Struktural:</strong>{" "}
                      {cs.structuralLesson}
                    </div>
                    <div className="font-mono-tabular flex flex-wrap items-center gap-3 border-t border-[#EDE9E0] pt-2 text-[11px] text-[#3F3D39]">
                      <span>Biaya: {sim.logisticsCostPctGdp.toFixed(1)}% PDB</span>
                      <span>Disparitas: +{sim.eastWestPriceDisparityPct.toFixed(1)}%</span>
                      <span>Balik: {sim.effectiveBackhaulPct.toFixed(0)}%</span>
                      <span>Skor: {sim.maritimeConnectivityIdx.toFixed(0)}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 4: SAVED SCENARIOS (MAX 6 SLOTS) */}
          {activeTab === "scenarios" && (
            <div className="space-y-4">
              <div className="rounded-lg border border-[#D6D1C7] bg-[#FAF8F5] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-serif text-sm font-bold text-[#121212]">
                      Simpan Skenario Kebijakan Maritim (Maks. 6 Slot)
                    </h3>
                    <p className="text-[11px] text-[#59554E]">
                      Simpan konfigurasi parameter saat ini ke penyimpanan lokal browser untuk perbandingan langsung.
                    </p>
                  </div>
                  {savedScenarios.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setSavedScenarios(clearMaritimeScenarios());
                        setStatusNotice({
                          text: "Semua skenario maritim tersimpan telah dihapus.",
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
                    placeholder="Contoh: Tol Laut + Rantai Dingin Papua 60%"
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
                  Belum ada skenario maritim tersimpan. Sesuaikan slider di kiri lalu masukkan nama skenario untuk menyimpannya di sini.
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
                              {sc.caseLabel} · {sc.connectivityStatus}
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
                                setSavedScenarios(deleteMaritimeScenario(sc.id))
                              }
                              className="rounded border border-[#D6D1C7] bg-white p-1 text-[#59554E] hover:border-[#B91C1C] hover:text-[#B91C1C]"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </div>

                        <div className="font-mono-tabular flex flex-wrap items-center gap-3 text-[11px] text-[#3F3D39]">
                          <span>Logistik: {sc.logisticsCostPctGdp.toFixed(1)}% PDB</span>
                          <span>Disparitas: +{sc.eastWestPriceDisparityPct.toFixed(1)}%</span>
                          <span>Balik: {sc.effectiveBackhaulPct.toFixed(0)}%</span>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Side-by-side comparison table */}
                  <div className="overflow-x-auto rounded-lg border border-[#D6D1C7] bg-white">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-[#E6E2DA] bg-[#FAF8F5] text-[11px] font-semibold text-[#59554E]">
                        <tr>
                          <th className="px-3 py-2">Nama Skenario</th>
                          <th className="px-3 py-2 text-right">Biaya % PDB</th>
                          <th className="px-3 py-2 text-right">Disparitas Timur</th>
                          <th className="px-3 py-2 text-right">Muatan Balik</th>
                          <th className="px-3 py-2 text-right">PSO APBN</th>
                          <th className="px-3 py-2 text-right">Konektivitas</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EDE9E0]">
                        {savedScenarios.map((sc) => (
                          <tr key={`tbl-${sc.id}`}>
                            <td className="px-3 py-2 font-semibold text-[#121212]">
                              {sc.name}
                            </td>
                            <td className="font-mono-tabular px-3 py-2 text-right">
                              {sc.logisticsCostPctGdp.toFixed(1)}%
                            </td>
                            <td className="font-mono-tabular px-3 py-2 text-right">
                              +{sc.eastWestPriceDisparityPct.toFixed(1)}%
                            </td>
                            <td className="font-mono-tabular px-3 py-2 text-right">
                              {sc.effectiveBackhaulPct.toFixed(1)}%
                            </td>
                            <td className="font-mono-tabular px-3 py-2 text-right">
                              Rp {sc.annualFiscalSubsidyTrillionIdr.toFixed(2)} T
                            </td>
                            <td className="font-mono-tabular px-3 py-2 text-right font-bold">
                              {sc.maritimeConnectivityIdx.toFixed(0)}/100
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
