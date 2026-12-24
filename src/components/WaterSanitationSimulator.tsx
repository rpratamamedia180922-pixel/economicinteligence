import { useMemo, useState } from "react";
import * as echarts from "echarts";
import {
  Bookmark,
  Droplets,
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
  DEFAULT_WATER_PARAMS,
  SavedWaterScenario,
  WATER_CASE_STUDIES,
  WATER_PRESETS,
  WaterCaseStudy,
  WaterSanitationParams,
  WaterSystemStatus,
  buildBlockTariffSweep,
  buildGroundwaterRegulationSweep,
  buildNrwCostRecoverySweep,
  clearWaterScenarios,
  deleteWaterScenario,
  loadSavedWaterScenarios,
  runWaterSanitationSimulation,
  saveWaterScenario,
} from "../engines/waterSanitationEngine";

type WaterTab = "dynamics" | "sensitivity" | "cases" | "scenarios";
type TimelineMode = "security_sanitation" | "cost_recovery";
type GlobalMode = "security_nrw" | "recovery_sanitation";

function statusColor(status: WaterSystemStatus): string {
  if (status === "Ketahanan Air Tinggi & Sanitasi Universal") return "#146C43";
  if (status === "Reformasi NRW & Transisi Tarif") return "#006BA2";
  if (status === "Tarif Murah Merata & Defisit PDAM") return "#B45309";
  return "#E3120B";
}

function statusTone(
  status: WaterSystemStatus
): "positive" | "negative" | "warning" | "neutral" {
  if (status === "Ketahanan Air Tinggi & Sanitasi Universal") return "positive";
  if (status === "Reformasi NRW & Transisi Tarif") return "neutral";
  if (status === "Tarif Murah Merata & Defisit PDAM") return "warning";
  return "negative";
}

interface SliderSpec {
  key: keyof WaterSanitationParams;
  label: string;
  min: number;
  max: number;
  step: number;
  unit: string;
  hint: string;
}

const TARIFF_EFFICIENCY_SLIDERS: SliderSpec[] = [
  {
    key: "lifelineTariffKIdrM3",
    label: "Tarif Blok Dasar MBR (Lifeline)",
    min: 1,
    max: 12,
    step: 0.5,
    unit: "rb Rp/m³",
    hint: "Tarif terjangkau bagi konsumsi pokok rumah tangga miskin yang sudah tersambung pipa.",
  },
  {
    key: "upperBlockTariffKIdrM3",
    label: "Tarif Blok Atas, Niaga & Industri",
    min: 4,
    max: 30,
    step: 0.5,
    unit: "rb Rp/m³",
    hint: "Tarif progresif pencegah pemborosan sekaligus sumber dana subsidi silang bagi MBR.",
  },
  {
    key: "nrwLeakagePct",
    label: "Kebocoran Pipa (Non-Revenue Water)",
    min: 5,
    max: 60,
    step: 1,
    unit: "%",
    hint: "Air yang hilang akibat pipa bocor, meteran rusak, atau sambungan ilegal sebelum tertagih.",
  },
  {
    key: "utilityBillingEfficiencyPct",
    label: "Efisiensi Penagihan & Tata Kelola PDAM",
    min: 45,
    max: 98,
    step: 1,
    unit: "%",
    hint: "Menentukan seberapa besar tagihan air yang benar-benar berubah menjadi kas investasi utilitas.",
  },
  {
    key: "poorConnectionSubsidyPct",
    label: "Subsidi Sambungan Pipa MBR",
    min: 0,
    max: 100,
    step: 5,
    unit: "%",
    hint: "Bantuan biaya pasang awal agar warga miskin bebas dari ketergantungan air jerigen mahal.",
  },
];

const RESOURCE_SANITATION_SLIDERS: SliderSpec[] = [
  {
    key: "groundwaterRegulationIdx",
    label: "Pajak & Regulasi Air Tanah",
    min: 10,
    max: 95,
    step: 1,
    unit: "poin",
    hint: "Penegakan meteran dan pembatasan sumur dalam guna mencegah tragedi milik bersama & amblesan tanah.",
  },
  {
    key: "recycledDesalSharePct",
    label: "Porsi Daur Ulang & Desalinasi (NEWater)",
    min: 0,
    max: 65,
    step: 1,
    unit: "%",
    hint: "Diversifikasi pasokan air tahan kekeringan seperti model Four National Taps Singapura.",
  },
  {
    key: "pipeSanitationCapexT",
    label: "Belanja Modal Pipa & IPAL Sanitasi",
    min: 0.5,
    max: 15,
    step: 0.5,
    unit: "Rp T/thn",
    hint: "Investasi tahunan perluasan jaringan perpipaan dan pengolahan air limbah domestik.",
  },
  {
    key: "climateDroughtStressIdx",
    label: "Tekanan Kekeringan & Iklim",
    min: 15,
    max: 95,
    step: 1,
    unit: "poin",
    hint: "Risiko kemarau panjang yang menyusutkan debit waduk dan sungai baku (skenario Day Zero).",
  },
  {
    key: "urbanDemandGrowthIdx",
    label: "Tekanan Permintaan Penduduk & Industri",
    min: 25,
    max: 95,
    step: 1,
    unit: "poin",
    hint: "Pertumbuhan konsumsi air kota akibat urbanisasi dan aktivitas ekonomi padat air.",
  },
];

export function WaterSanitationSimulator() {
  const [activeTab, setActiveTab] = useState<WaterTab>("dynamics");
  const [selectedCaseId, setSelectedCaseId] = useState<string>(
    WATER_CASE_STUDIES[0].id
  );
  const [params, setParams] = useState<WaterSanitationParams>({
    ...DEFAULT_WATER_PARAMS,
  });
  const [timelineMode, setTimelineMode] =
    useState<TimelineMode>("security_sanitation");
  const [globalMode, setGlobalMode] = useState<GlobalMode>("security_nrw");
  const [savedScenarios, setSavedScenarios] = useState<SavedWaterScenario[]>(
    () => loadSavedWaterScenarios()
  );
  const [scenarioName, setScenarioName] = useState<string>("");
  const [statusNotice, setStatusNotice] = useState<{
    text: string;
    tone: "info" | "warn";
  } | null>(null);

  const activeCase =
    WATER_CASE_STUDIES.find((c) => c.id === selectedCaseId) ??
    WATER_CASE_STUDIES[0];

  const result = useMemo(
    () => runWaterSanitationSimulation(params),
    [params]
  );

  const nrwSweep = useMemo(
    () =>
      activeTab === "sensitivity" ? buildNrwCostRecoverySweep(params) : [],
    [activeTab, params]
  );

  const tariffSweep = useMemo(
    () => (activeTab === "sensitivity" ? buildBlockTariffSweep(params) : []),
    [activeTab, params]
  );

  const gwSweep = useMemo(
    () =>
      activeTab === "sensitivity"
        ? buildGroundwaterRegulationSweep(params)
        : [],
    [activeTab, params]
  );

  const globalBenchmarks = useMemo(() => {
    return WATER_CASE_STUDIES.map((cs) => ({
      cs,
      sim: runWaterSanitationSimulation(cs.defaultParams),
    }));
  }, []);

  const handleSelectCase = (id: string) => {
    const next = WATER_CASE_STUDIES.find((c) => c.id === id);
    if (!next) return;
    setSelectedCaseId(id);
    setParams({ ...next.defaultParams });
    setStatusNotice({
      text: `Studi kasus ${next.shortLabel} dimuat (${next.categoryTag}).`,
      tone: "info",
    });
  };

  const handleApplyPreset = (presetId: string) => {
    const preset = WATER_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setParams({ ...preset.params });
    setStatusNotice({
      text: `Prasetel "${preset.label}" diterapkan ke simulator air bersih & sanitasi.`,
      tone: "info",
    });
  };

  const handleReset = () => {
    setSelectedCaseId(WATER_CASE_STUDIES[0].id);
    setParams({ ...DEFAULT_WATER_PARAMS });
    setStatusNotice({
      text: "Parameter dikembalikan ke basis Jakarta — Penurunan Muka Tanah & NRW Tinggi.",
      tone: "info",
    });
  };

  const handleLoadCase = (cs: WaterCaseStudy) => {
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
    const next = saveWaterScenario(trimmed, activeCase, params, result);
    setSavedScenarios(next);
    setScenarioName("");
    setStatusNotice({
      text: `Skenario "${trimmed}" tersimpan (${next.length}/6 slot terisi).`,
      tone: "info",
    });
  };

  const handleLoadScenario = (sc: SavedWaterScenario) => {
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
    const isSecurity = timelineMode === "security_sanitation";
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
      yAxis: [
        {
          type: "value",
          name: isSecurity ? "Persentase (%)" : "Cost Recovery (%)",
          nameTextStyle: { color: "#006BA2", fontSize: 10 },
          splitLine: { lineStyle: { color: "#EDE9E0" } },
          axisLabel: { color: "#006BA2", fontSize: 11 },
        },
      ],
      series: isSecurity
        ? [
            {
              name: "Ketahanan Air — Kebijakan Aktif (%)",
              type: "line",
              smooth: true,
              lineStyle: { width: 2.5, color: "#006BA2" },
              itemStyle: { color: "#006BA2" },
              areaStyle: { color: "rgba(0, 107, 162, 0.08)" },
              data: result.timeline.map((t) => t.waterSecurityPct),
            },
            {
              name: "Ketahanan Air — Tanpa Reformasi (%)",
              type: "line",
              smooth: true,
              lineStyle: { width: 2, type: "dashed", color: "#E3120B" },
              itemStyle: { color: "#E3120B" },
              data: result.timeline.map((t) => t.unreformedSecurityPct),
            },
            {
              name: "Akses Pipa & Sanitasi Aman (%)",
              type: "line",
              smooth: true,
              lineStyle: { width: 2.5, color: "#146C43" },
              itemStyle: { color: "#146C43" },
              data: result.timeline.map((t) => t.safeWaterSanitationPct),
            },
          ]
        : [
            {
              name: "Rasio Kecukupan Biaya PDAM (%)",
              type: "line",
              smooth: true,
              lineStyle: { width: 2.5, color: "#006BA2" },
              itemStyle: { color: "#006BA2" },
              areaStyle: { color: "rgba(0, 107, 162, 0.09)" },
              data: result.timeline.map((t) => t.costRecoveryRatioPct),
            },
          ],
    };
  }, [result.timeline, timelineMode]);

  // Tab 1 Chart B: 4 Water User Segments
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
          name: "Tarif Efektif (rb Rp/m³)",
          nameTextStyle: { color: "#B45309", fontSize: 10 },
          splitLine: { lineStyle: { color: "#EDE9E0" } },
          axisLabel: { color: "#B45309", fontSize: 11 },
        },
        {
          type: "value",
          name: "Porsi Pendapatan (%)",
          nameTextStyle: { color: "#006BA2", fontSize: 10 },
          splitLine: { show: false },
          axisLabel: { color: "#006BA2", fontSize: 11 },
        },
      ],
      series: [
        {
          name: "Tarif Efektif (rb Rp/m³)",
          type: "bar",
          barMaxWidth: 26,
          itemStyle: { color: "#B45309" },
          data: result.segments.map((s) => s.effectiveTariffKIdrM3),
        },
        {
          name: "Kontribusi Pendapatan PDAM (%)",
          type: "bar",
          yAxisIndex: 1,
          barMaxWidth: 26,
          itemStyle: { color: "rgba(0, 107, 162, 0.72)" },
          data: result.segments.map((s) => s.revenueSharePct),
        },
      ],
    };
  }, [result.segments]);

  // Tab 2 Chart A: NRW Leakage vs Cost Recovery & Water Security
  const nrwSweepOption = useMemo<echarts.EChartsCoreOption>(() => {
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
        data: nrwSweep.map((d) => `${d.nrwLeakagePct}%`),
        axisLine: { lineStyle: { color: "#D6D1C7" } },
        axisLabel: { color: "#59554E", fontSize: 11 },
      },
      yAxis: [
        {
          type: "value",
          name: "Cost Recovery (%)",
          nameTextStyle: { color: "#006BA2", fontSize: 10 },
          splitLine: { lineStyle: { color: "#EDE9E0" } },
          axisLabel: { color: "#006BA2", fontSize: 11 },
        },
        {
          type: "value",
          name: "Ketahanan Air (%)",
          nameTextStyle: { color: "#146C43", fontSize: 10 },
          splitLine: { show: false },
          axisLabel: { color: "#146C43", fontSize: 11 },
        },
      ],
      series: [
        {
          name: "Rasio Cost Recovery PDAM (%)",
          type: "line",
          smooth: true,
          lineStyle: { width: 2.5, color: "#006BA2" },
          itemStyle: { color: "#006BA2" },
          data: nrwSweep.map((d) => d.costRecoveryRatioPct),
        },
        {
          name: "Ketahanan Cadangan Air (%)",
          type: "line",
          yAxisIndex: 1,
          smooth: true,
          lineStyle: { width: 2.5, color: "#146C43" },
          itemStyle: { color: "#146C43" },
          data: nrwSweep.map((d) => d.waterSecurityPct),
        },
      ],
    };
  }, [nrwSweep]);

  // Tab 2 Chart B: Progressive Block Tariff Sweep
  const tariffSweepOption = useMemo<echarts.EChartsCoreOption>(() => {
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
        data: tariffSweep.map((d) => `Rp ${d.upperBlockTariffKIdrM3} rb`),
        axisLine: { lineStyle: { color: "#D6D1C7" } },
        axisLabel: { color: "#59554E", fontSize: 11 },
      },
      yAxis: [
        {
          type: "value",
          name: "Konsumsi (L/org/hr)",
          nameTextStyle: { color: "#B45309", fontSize: 10 },
          splitLine: { lineStyle: { color: "#EDE9E0" } },
          axisLabel: { color: "#B45309", fontSize: 11 },
        },
        {
          type: "value",
          name: "Subsidi Silang (Rp T)",
          nameTextStyle: { color: "#146C43", fontSize: 10 },
          splitLine: { show: false },
          axisLabel: { color: "#146C43", fontSize: 11 },
        },
      ],
      series: [
        {
          name: "Konsumsi Air Rata-Rata (L/org/hr)",
          type: "line",
          smooth: true,
          lineStyle: { width: 2.5, color: "#B45309" },
          itemStyle: { color: "#B45309" },
          data: tariffSweep.map((d) => d.avgConsumptionLitersPerCapita),
        },
        {
          name: "Dana Subsidi Silang MBR (Rp T/thn)",
          type: "bar",
          yAxisIndex: 1,
          barMaxWidth: 20,
          itemStyle: { color: "rgba(20, 108, 67, 0.35)" },
          data: tariffSweep.map((d) => d.crossSubsidyPoolTrillionIdr),
        },
      ],
    };
  }, [tariffSweep]);

  // Tab 2 Chart C: Groundwater Regulation & Tragedy of the Commons
  const gwSweepOption = useMemo<echarts.EChartsCoreOption>(() => {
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
        data: gwSweep.map((d) => `${d.groundwaterRegulationIdx} pt`),
        axisLine: { lineStyle: { color: "#D6D1C7" } },
        axisLabel: { color: "#59554E", fontSize: 11 },
      },
      yAxis: [
        {
          type: "value",
          name: "Indeks Deplesi Akuifer (0–100)",
          nameTextStyle: { color: "#E3120B", fontSize: 10 },
          splitLine: { lineStyle: { color: "#EDE9E0" } },
          axisLabel: { color: "#E3120B", fontSize: 11 },
        },
      ],
      series: [
        {
          name: "Risiko Deplesi — Kekeringan Tinggi (85 pt)",
          type: "line",
          smooth: true,
          lineStyle: { width: 2.5, color: "#E3120B" },
          itemStyle: { color: "#E3120B" },
          data: gwSweep.map((d) => d.depletionHighDroughtIdx),
        },
        {
          name: "Risiko Deplesi — Curah Hujan Normal (30 pt)",
          type: "line",
          smooth: true,
          lineStyle: { width: 2.5, type: "dashed", color: "#146C43" },
          itemStyle: { color: "#146C43" },
          data: gwSweep.map((d) => d.depletionLowDroughtIdx),
        },
      ],
    };
  }, [gwSweep]);

  // Tab 3 Chart: Indonesia & Global Water Cities
  const globalBenchmarkOption = useMemo<echarts.EChartsCoreOption>(() => {
    const labels = globalBenchmarks.map((b) => b.cs.shortLabel);
    const isSecurity = globalMode === "security_nrw";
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
      yAxis: [
        {
          type: "value",
          name: "Persentase (%)",
          nameTextStyle: { color: "#59554E", fontSize: 10 },
          splitLine: { lineStyle: { color: "#EDE9E0" } },
          axisLabel: { color: "#59554E", fontSize: 11 },
        },
      ],
      series: isSecurity
        ? [
            {
              name: "Ketahanan Cadangan Air (%)",
              type: "bar",
              barMaxWidth: 26,
              itemStyle: { color: "#006BA2" },
              data: globalBenchmarks.map((b) => b.sim.waterSecurityPct),
            },
            {
              name: "Kebocoran Pipa / NRW Efektif (%)",
              type: "bar",
              barMaxWidth: 26,
              itemStyle: { color: "#E3120B" },
              data: globalBenchmarks.map((b) => b.sim.effectiveNrwPct),
            },
          ]
        : [
            {
              name: "Rasio Cost Recovery PDAM (%)",
              type: "bar",
              barMaxWidth: 26,
              itemStyle: { color: "#B45309" },
              data: globalBenchmarks.map((b) => b.sim.costRecoveryRatioPct),
            },
            {
              name: "Akses Pipa & Sanitasi Aman (%)",
              type: "bar",
              barMaxWidth: 26,
              itemStyle: { color: "#146C43" },
              data: globalBenchmarks.map((b) => b.sim.safeWaterSanitationPct),
            },
          ],
    };
  }, [globalBenchmarks, globalMode]);

  return (
    <section
      id="water-sanitation-simulator"
      className="glass-bento p-5 space-y-5 scroll-mt-28"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E6E2DA] pb-3.5">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#59554E]">
            <Droplets className="h-3.5 w-3.5 text-[#006BA2]" aria-hidden="true" />
            <span>Tarif Blok Progresif &amp; Subsidi Silang</span>
            <span aria-hidden="true">·</span>
            <span>Kebocoran Pipa (NRW)</span>
            <span aria-hidden="true">·</span>
            <span>Tragedi Air Tanah &amp; Day Zero</span>
          </div>
          <h2 className="mt-1 font-serif text-xl font-bold leading-snug text-[#121212]">
            Simulator Ekonomi Air Bersih, Sanitasi &amp; Sumber Daya Langka
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-[#59554E] max-w-4xl">
            Uji bagaimana tarif blok progresif, penurunan kebocoran jaringan pipa (NRW), daur ulang air, dan regulasi air tanah menentukan kesehatan keuangan PDAM, keterjangkauan air rumah tangga miskin, serta ketahanan terhadap krisis Day Zero lintas studi kasus Indonesia dan global.
          </p>
        </div>

        <button
          type="button"
          onClick={handleReset}
          className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-[#D6D1C7] bg-white px-3 py-1.5 text-xs font-semibold text-[#121212] transition-colors duration-150 hover:border-[#006BA2] hover:text-[#006BA2]"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          Reset Basis Jakarta
        </button>
      </div>

      {/* Case Selector Strip */}
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="mr-1 text-[11px] font-semibold text-[#59554E]">
          Kota &amp; Benchmark:
        </span>
        {WATER_CASE_STUDIES.map((cs) => {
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
          title="Cadangan & Ketahanan Air"
          value={`${result.waterSecurityPct.toFixed(1)}%`}
          deltaText={`Deplesi Akuifer: ${result.groundwaterDepletionIdx.toFixed(0)}/100`}
          deltaTone={
            result.waterSecurityPct >= 72
              ? "positive"
              : result.waterSecurityPct >= 46
              ? "warning"
              : "negative"
          }
          meta={[
            `Konsumsi ${result.avgConsumptionLitersPerCapita.toFixed(0)} L/hr`,
            `NEWater ${params.recycledDesalSharePct}%`,
          ]}
        />
        <KpiCard
          title="Kebocoran Air / NRW"
          value={`${result.effectiveNrwPct.toFixed(1)}%`}
          deltaText={`Cost Recovery: ${result.costRecoveryRatioPct.toFixed(1)}%`}
          deltaTone={
            result.effectiveNrwPct <= 18
              ? "positive"
              : result.effectiveNrwPct <= 35
              ? "warning"
              : "negative"
          }
          meta={[
            `Penagihan ${params.utilityBillingEfficiencyPct}%`,
            `Silang Rp ${result.crossSubsidyPoolTrillionIdr.toFixed(2)} T`,
          ]}
        />
        <KpiCard
          title="Akses Sanitasi & Pipa"
          value={`${result.safeWaterSanitationPct.toFixed(1)}%`}
          deltaText={`Beban MBR: ${result.poorHouseholdBurdenPct.toFixed(1)}% pendapatan`}
          deltaTone={
            result.safeWaterSanitationPct >= 85
              ? "positive"
              : result.safeWaterSanitationPct >= 62
              ? "warning"
              : "negative"
          }
          meta={[
            `Manfaat Sehat Rp ${result.healthBenefitTrillionIdr.toFixed(1)} T`,
            `Capex Rp ${params.pipeSanitationCapexT.toFixed(1)} T`,
          ]}
        />
        <KpiCard
          title="Status Sistem Air Kota"
          value={
            result.waterSystemStatus === "Ketahanan Air Tinggi & Sanitasi Universal"
              ? "Ketahanan Tinggi"
              : result.waterSystemStatus === "Reformasi NRW & Transisi Tarif"
              ? "Reformasi Aktif"
              : result.waterSystemStatus === "Tarif Murah Merata & Defisit PDAM"
              ? "Defisit PDAM"
              : "Risiko Day Zero"
          }
          deltaText={result.waterSystemStatus}
          deltaTone={statusTone(result.waterSystemStatus)}
          meta={[
            `Regulasi GW ${params.groundwaterRegulationIdx} pt`,
            `Kekeringan ${params.climateDroughtStressIdx} pt`,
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
              Prasetel Kebijakan Air &amp; Sanitasi
            </div>
            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {WATER_PRESETS.map((preset) => (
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

          {/* Group 1: Tarif Blok, NRW & Subsidi */}
          <div className="rounded-lg border border-[#D6D1C7] bg-white p-4 space-y-3">
            <div className="border-b border-[#EDE9E0] pb-2 text-xs font-semibold text-[#121212]">
              Tarif Blok Progresif, NRW &amp; Tata Kelola PDAM
            </div>
            {TARIFF_EFFICIENCY_SLIDERS.map((s) => (
              <div key={s.key} className="space-y-1">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <label
                    htmlFor={`water-${s.key}`}
                    className="font-medium text-[#121212]"
                  >
                    {s.label}
                  </label>
                  <span className="font-mono-tabular shrink-0 font-bold text-[#B45309]">
                    {params[s.key]} {s.unit}
                  </span>
                </div>
                <input
                  id={`water-${s.key}`}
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

          {/* Group 2: Akuifer, Daur Ulang & Sanitasi */}
          <div className="rounded-lg border border-[#D6D1C7] bg-white p-4 space-y-3">
            <div className="border-b border-[#EDE9E0] pb-2 text-xs font-semibold text-[#121212]">
              Regulasi Air Tanah, Daur Ulang &amp; Tekanan Iklim
            </div>
            {RESOURCE_SANITATION_SLIDERS.map((s) => (
              <div key={s.key} className="space-y-1">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <label
                    htmlFor={`water-${s.key}`}
                    className="font-medium text-[#121212]"
                  >
                    {s.label}
                  </label>
                  <span className="font-mono-tabular shrink-0 font-bold text-[#006BA2]">
                    {params[s.key]} {s.unit}
                  </span>
                </div>
                <input
                  id={`water-${s.key}`}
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
            aria-label="Tab analisis simulator air bersih dan sanitasi"
            className="flex items-center gap-1 overflow-x-auto rounded-md border border-[#D6D1C7] bg-[#FAF8F5] p-1"
          >
            {[
              {
                id: "dynamics" as const,
                label: "Dinamika 10 Thn & Pengguna",
                icon: Droplets,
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
                Diagnosis Sistem Air ({activeCase.shortLabel})
              </span>
              <span
                className="font-mono-tabular font-bold"
                style={{ color: statusColor(result.waterSystemStatus) }}
              >
                {result.waterSystemStatus}
              </span>
            </div>
            <p className="text-xs leading-relaxed text-[#2C2A27]">
              {result.policySummary}
            </p>
          </div>

          {/* TAB 1: 10-YEAR DYNAMICS & 4 USER SEGMENTS */}
          {activeTab === "dynamics" && (
            <div className="space-y-4">
              <ChartContainer
                title="Dinamika 10 Tahun — Ketahanan Air, Sanitasi & Cost Recovery PDAM"
                subtitle="Membandingkan jalur reformasi tarif blok & NRW melawan skenario tanpa perbaikan jaringan"
                option={timelineChartOption}
                height={265}
                rightSlot={
                  <div className="flex items-center gap-1 rounded border border-[#D6D1C7] bg-[#FAF8F5] p-0.5">
                    <button
                      type="button"
                      onClick={() => setTimelineMode("security_sanitation")}
                      className={`whitespace-nowrap shrink-0 rounded px-2 py-1 text-[11px] font-medium transition-colors ${
                        timelineMode === "security_sanitation"
                          ? "bg-[#121212] text-white"
                          : "text-[#3F3D39] hover:text-[#121212]"
                      }`}
                    >
                      Ketahanan &amp; Sanitasi
                    </button>
                    <button
                      type="button"
                      onClick={() => setTimelineMode("cost_recovery")}
                      className={`whitespace-nowrap shrink-0 rounded px-2 py-1 text-[11px] font-medium transition-colors ${
                        timelineMode === "cost_recovery"
                          ? "bg-[#121212] text-white"
                          : "text-[#3F3D39] hover:text-[#121212]"
                      }`}
                    >
                      Cost Recovery
                    </button>
                  </div>
                }
              />

              <ChartContainer
                title="Tarif Efektif & Kontribusi Pendapatan Lintas 4 Kelompok Pengguna"
                subtitle="Menunjukkan mekanisme subsidi silang dari niaga & industri untuk melindungi tarif dasar rumah tangga miskin"
                option={segmentsChartOption}
                height={260}
              />

              {/* 4-Segment Breakdown Table */}
              <div className="overflow-x-auto rounded-lg border border-[#D6D1C7] bg-white">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#E6E2DA] bg-[#FAF8F5] text-[11px] font-semibold text-[#59554E]">
                    <tr>
                      <th className="px-3 py-2">Kelompok Pengguna</th>
                      <th className="px-3 py-2 text-right">Tarif Efektif</th>
                      <th className="px-3 py-2 text-right">Pemakaian</th>
                      <th className="px-3 py-2 text-right">Porsi Kas</th>
                      <th className="px-3 py-2">Peran Subsidi Silang</th>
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
                        <td className="font-mono-tabular px-3 py-2 text-right font-semibold text-[#B45309]">
                          Rp {seg.effectiveTariffKIdrM3.toFixed(1)} rb
                        </td>
                        <td className="font-mono-tabular px-3 py-2 text-right text-[#3F3D39]">
                          {seg.dailyUseLitersPerUnit.toLocaleString("id-ID")} L/hr
                        </td>
                        <td className="font-mono-tabular px-3 py-2 text-right font-bold text-[#006BA2]">
                          {seg.revenueSharePct.toFixed(1)}%
                        </td>
                        <td className="px-3 py-2 text-[11px] text-[#3F3D39]">
                          {seg.crossSubsidyNote}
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
                title="Sensitivitas 1 — Kebocoran Pipa NRW (5%–60%) vs Cost Recovery PDAM"
                subtitle="Menurunkan kebocoran jaringan adalah cara tercepat menyehatkan keuangan utilitas dan menambah cadangan air"
                option={nrwSweepOption}
                height={250}
              />

              <ChartContainer
                title="Sensitivitas 2 — Tarif Blok Atas (Rp 4–30 rb/m³) & Dana Subsidi Silang"
                subtitle="Tarif progresif atas memangkas pemborosan per kapita sekaligus membiayai koneksi aman warga miskin"
                option={tariffSweepOption}
                height={245}
              />

              <ChartContainer
                title="Sensitivitas 3 — Regulasi Air Tanah & Risiko Tragedi Milik Bersama"
                subtitle="Pembatasan sumur dalam dan pajak akuifer menekan risiko deplesi tajam bahkan di bawah tekanan kekeringan tinggi"
                option={gwSweepOption}
                height={245}
              />
            </div>
          )}

          {/* TAB 3: INDONESIA & GLOBAL CASE STUDIES */}
          {activeTab === "cases" && (
            <div className="space-y-4">
              <ChartContainer
                title="Perbandingan Lintas Kota — Jakarta, Surabaya & RI vs Singapura, Cape Town & Phnom Penh"
                subtitle="Bandingkan ketahanan cadangan air, tingkat kebocoran NRW, cost recovery utilitas, dan akses sanitasi"
                option={globalBenchmarkOption}
                height={265}
                rightSlot={
                  <div className="flex items-center gap-1 rounded border border-[#D6D1C7] bg-[#FAF8F5] p-0.5">
                    <button
                      type="button"
                      onClick={() => setGlobalMode("security_nrw")}
                      className={`whitespace-nowrap shrink-0 rounded px-2 py-1 text-[11px] font-medium transition-colors ${
                        globalMode === "security_nrw"
                          ? "bg-[#121212] text-white"
                          : "text-[#3F3D39] hover:text-[#121212]"
                      }`}
                    >
                      Ketahanan vs NRW
                    </button>
                    <button
                      type="button"
                      onClick={() => setGlobalMode("recovery_sanitation")}
                      className={`whitespace-nowrap shrink-0 rounded px-2 py-1 text-[11px] font-medium transition-colors ${
                        globalMode === "recovery_sanitation"
                          ? "bg-[#121212] text-white"
                          : "text-[#3F3D39] hover:text-[#121212]"
                      }`}
                    >
                      Recovery vs Sanitasi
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
                      <span>Tahan: {sim.waterSecurityPct.toFixed(0)}%</span>
                      <span>NRW: {sim.effectiveNrwPct.toFixed(1)}%</span>
                      <span>Recovery: {sim.costRecoveryRatioPct.toFixed(0)}%</span>
                      <span>Sanitasi: {sim.safeWaterSanitationPct.toFixed(0)}%</span>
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
                      Simpan Skenario Air Bersih &amp; Sanitasi (Maks. 6 Slot)
                    </h3>
                    <p className="text-[11px] text-[#59554E]">
                      Simpan kombinasi tarif blok, kebocoran NRW, regulasi air tanah, dan daur ulang di browser lokal.
                    </p>
                  </div>
                  {savedScenarios.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setSavedScenarios(clearWaterScenarios());
                        setStatusNotice({
                          text: "Semua skenario air bersih & sanitasi tersimpan telah dihapus.",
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
                    placeholder="Contoh: Jakarta NRW 16% + Tarif Atas 20 rb + Regulasi GW 75"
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
                  Belum ada skenario air bersih &amp; sanitasi tersimpan. Sesuaikan slider di kiri lalu simpan skenario Anda di sini.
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
                              {sc.caseLabel} · {sc.waterSystemStatus}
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
                                setSavedScenarios(deleteWaterScenario(sc.id))
                              }
                              className="rounded border border-[#D6D1C7] bg-white p-1 text-[#59554E] hover:border-[#B91C1C] hover:text-[#B91C1C]"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </div>

                        <div className="font-mono-tabular flex flex-wrap items-center gap-3 text-[11px] text-[#3F3D39]">
                          <span>Tahan: {sc.waterSecurityPct.toFixed(0)}%</span>
                          <span>NRW: {sc.effectiveNrwPct.toFixed(1)}%</span>
                          <span>Rec: {sc.costRecoveryRatioPct.toFixed(0)}%</span>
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
                          <th className="px-3 py-2 text-right">Ketahanan</th>
                          <th className="px-3 py-2 text-right">NRW</th>
                          <th className="px-3 py-2 text-right">Cost Recovery</th>
                          <th className="px-3 py-2 text-right">Sanitasi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EDE9E0]">
                        {savedScenarios.map((sc) => (
                          <tr key={`tbl-${sc.id}`}>
                            <td className="px-3 py-2 font-semibold text-[#121212]">
                              {sc.name}
                            </td>
                            <td className="font-mono-tabular px-3 py-2 text-right font-semibold text-[#006BA2]">
                              {sc.waterSecurityPct.toFixed(1)}%
                            </td>
                            <td className="font-mono-tabular px-3 py-2 text-right text-[#E3120B]">
                              {sc.effectiveNrwPct.toFixed(1)}%
                            </td>
                            <td className="font-mono-tabular px-3 py-2 text-right text-[#B45309]">
                              {sc.costRecoveryRatioPct.toFixed(1)}%
                            </td>
                            <td className="font-mono-tabular px-3 py-2 text-right font-bold text-[#146C43]">
                              {sc.safeWaterSanitationPct.toFixed(1)}%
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
