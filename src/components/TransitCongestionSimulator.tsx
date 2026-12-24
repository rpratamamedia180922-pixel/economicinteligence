import { useMemo, useState } from "react";
import * as echarts from "echarts";
import {
  Bookmark,
  Globe,
  RotateCcw,
  Save,
  Sliders,
  TrainFront,
  Trash2,
  TrendingUp,
} from "lucide-react";
import { ChartContainer, TERMINAL_CHART_BASE } from "./ChartContainer";
import { KpiCard } from "./UiPrimitives";
import {
  DEFAULT_TRANSIT_PARAMS,
  SavedTransitScenario,
  TRANSIT_CASE_STUDIES,
  TRANSIT_PRESETS,
  TransitCaseStudy,
  TransitCongestionParams,
  TransitMobilityStatus,
  buildErpPricingSweep,
  buildInducedDemandSweep,
  buildMohringFrequencySweep,
  clearTransitScenarios,
  deleteTransitScenario,
  loadSavedTransitScenarios,
  runTransitCongestionSimulation,
  saveTransitScenario,
} from "../engines/transitCongestionEngine";

type TransitTab = "dynamics" | "sensitivity" | "cases" | "scenarios";
type TimelineMode = "transit_commute" | "emissions";
type GlobalMode = "transit_commute" | "loss_vc";

function statusColor(status: TransitMobilityStatus): string {
  if (status === "Mobilitas Berkelanjutan & Efek Mohring") return "#146C43";
  if (status === "Transisi Moderat & Integrasi Bertahap") return "#006BA2";
  if (status === "Jebakan Induced Demand (Ekspansi Jalan)") return "#B45309";
  return "#E3120B";
}

function statusTone(
  status: TransitMobilityStatus
): "positive" | "negative" | "warning" | "neutral" {
  if (status === "Mobilitas Berkelanjutan & Efek Mohring") return "positive";
  if (status === "Transisi Moderat & Integrasi Bertahap") return "neutral";
  if (status === "Jebakan Induced Demand (Ekspansi Jalan)") return "warning";
  return "negative";
}

interface SliderSpec {
  key: keyof TransitCongestionParams;
  label: string;
  min: number;
  max: number;
  step: number;
  unit: string;
  hint: string;
}

const ROAD_PRICING_SLIDERS: SliderSpec[] = [
  {
    key: "congestionChargeFee",
    label: "Tarif Jalan Berbayar (ERP)",
    min: 0,
    max: 80,
    step: 2,
    unit: "rb Rp/hr",
    hint: "Pajak kemacetan Pigouvian harian untuk menutup selisih biaya pribadi dan biaya sosial.",
  },
  {
    key: "roadCapacityExpansionIdx",
    label: "Ekspansi Kapasitas Lajur Jalan",
    min: 20,
    max: 95,
    step: 1,
    unit: "poin",
    hint: "Pelebaran jalan arteri atau tol dalam kota; rawan habis terisi jika tanpa ERP.",
  },
  {
    key: "inducedDemandElasticity",
    label: "Elastisitas Induced Demand",
    min: 0.1,
    max: 1.2,
    step: 0.05,
    unit: "rasio",
    hint: "Seberapa kuat pelebaran jalan memancing perjalanan kendaraan pribadi baru (paradoks Downs–Thomson).",
  },
  {
    key: "parkingFeePricingIdx",
    label: "Tarif Parkir Disinsentif CBD",
    min: 10,
    max: 95,
    step: 1,
    unit: "poin",
    hint: "Penetapan tarif parkir mahal berbasis zona di pusat bisnis untuk menekan mobil pribadi.",
  },
  {
    key: "vehicleTaxFuelPriceIdx",
    label: "Pajak Kendaraan / COE & BBM Pasar",
    min: 15,
    max: 95,
    step: 1,
    unit: "poin",
    hint: "Pengendalian kepemilikan kendaraan (model COE Singapura) serta penghapusan subsidi BBM.",
  },
];

const TRANSIT_SUPPLY_SLIDERS: SliderSpec[] = [
  {
    key: "transitFrequencyIdx",
    label: "Frekuensi Armada BRT / MRT / KRL",
    min: 15,
    max: 95,
    step: 1,
    unit: "poin",
    hint: "Keandalan jadwal & headway rapat yang memicu efek Mohring (waktu tunggu makin singkat).",
  },
  {
    key: "transitFareSubsidyPct",
    label: "Subsidi Tarif Integrasi (PSO)",
    min: 0,
    max: 85,
    step: 1,
    unit: "%",
    hint: "Porsi tarif angkutan umum yang ditanggung pemerintah agar terjangkau lintas pendapatan.",
  },
  {
    key: "lastMileConnectivityIdx",
    label: "Konektivitas Feeder & Last-Mile",
    min: 15,
    max: 95,
    step: 1,
    unit: "poin",
    hint: "Kualitas angkutan pengumpan, trotoar pejalan kaki, jalur sepeda, dan Park & Ride.",
  },
  {
    key: "erpRevenueRecycleToTransitPct",
    label: "Daur Ulang Pendapatan ERP ke Transit",
    min: 0,
    max: 100,
    step: 5,
    unit: "%",
    hint: "Porsi penerimaan ERP yang dialokasikan khusus (earmarking) ke ekspansi BRT/MRT dan PSO.",
  },
  {
    key: "urbanCommuteDemandIdx",
    label: "Tekanan Komuter & Kepadatan CBD",
    min: 30,
    max: 98,
    step: 1,
    unit: "poin",
    hint: "Skala populasi metropolitan dan pemusatan lapangan kerja yang membebani koridor utama.",
  },
];

export function TransitCongestionSimulator() {
  const [activeTab, setActiveTab] = useState<TransitTab>("dynamics");
  const [selectedCaseId, setSelectedCaseId] = useState<string>(
    TRANSIT_CASE_STUDIES[0].id
  );
  const [params, setParams] = useState<TransitCongestionParams>({
    ...DEFAULT_TRANSIT_PARAMS,
  });
  const [timelineMode, setTimelineMode] =
    useState<TimelineMode>("transit_commute");
  const [globalMode, setGlobalMode] = useState<GlobalMode>("transit_commute");
  const [savedScenarios, setSavedScenarios] = useState<SavedTransitScenario[]>(
    () => loadSavedTransitScenarios()
  );
  const [scenarioName, setScenarioName] = useState<string>("");
  const [statusNotice, setStatusNotice] = useState<{
    text: string;
    tone: "info" | "warn";
  } | null>(null);

  const activeCase =
    TRANSIT_CASE_STUDIES.find((c) => c.id === selectedCaseId) ??
    TRANSIT_CASE_STUDIES[0];

  const result = useMemo(
    () => runTransitCongestionSimulation(params),
    [params]
  );

  const erpSweep = useMemo(
    () => (activeTab === "sensitivity" ? buildErpPricingSweep(params) : []),
    [activeTab, params]
  );

  const mohringSweep = useMemo(
    () =>
      activeTab === "sensitivity" ? buildMohringFrequencySweep(params) : [],
    [activeTab, params]
  );

  const inducedSweep = useMemo(
    () => (activeTab === "sensitivity" ? buildInducedDemandSweep(params) : []),
    [activeTab, params]
  );

  const globalBenchmarks = useMemo(() => {
    return TRANSIT_CASE_STUDIES.map((cs) => ({
      cs,
      sim: runTransitCongestionSimulation(cs.defaultParams),
    }));
  }, []);

  const handleSelectCase = (id: string) => {
    const next = TRANSIT_CASE_STUDIES.find((c) => c.id === id);
    if (!next) return;
    setSelectedCaseId(id);
    setParams({ ...next.defaultParams });
    setStatusNotice({
      text: `Studi kasus ${next.shortLabel} dimuat (${next.categoryTag}).`,
      tone: "info",
    });
  };

  const handleApplyPreset = (presetId: string) => {
    const preset = TRANSIT_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setParams({ ...preset.params });
    setStatusNotice({
      text: `Prasetel "${preset.label}" diterapkan ke simulator transportasi perkotaan.`,
      tone: "info",
    });
  };

  const handleReset = () => {
    setSelectedCaseId(TRANSIT_CASE_STUDIES[0].id);
    setParams({ ...DEFAULT_TRANSIT_PARAMS });
    setStatusNotice({
      text: "Parameter dikembalikan ke basis Jakarta — TransJakarta, MRT/KRL & Rencana ERP.",
      tone: "info",
    });
  };

  const handleLoadCase = (cs: TransitCaseStudy) => {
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
    const next = saveTransitScenario(trimmed, activeCase, params, result);
    setSavedScenarios(next);
    setScenarioName("");
    setStatusNotice({
      text: `Skenario "${trimmed}" tersimpan (${next.length}/6 slot terisi).`,
      tone: "info",
    });
  };

  const handleLoadScenario = (sc: SavedTransitScenario) => {
    setSelectedCaseId(sc.caseId);
    setParams({ ...sc.params });
    setActiveTab("dynamics");
    setStatusNotice({
      text: `Skenario "${sc.name}" dimuat kembali ke simulator.`,
      tone: "info",
    });
  };

  // Tab 1 Chart A: 10-Year Trajectory
  const timelineChartOption = useMemo<echarts.EChartsCoreOption>(() => {
    const labels = result.timeline.map((t) => t.label);
    const isTransit = timelineMode === "transit_commute";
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
      yAxis: isTransit
        ? [
            {
              type: "value",
              name: "Pangsa Transit (%)",
              nameTextStyle: { color: "#146C43", fontSize: 10 },
              splitLine: { lineStyle: { color: "#EDE9E0" } },
              axisLabel: { color: "#146C43", fontSize: 11 },
            },
            {
              type: "value",
              name: "Waktu Tempuh (Mnt)",
              nameTextStyle: { color: "#E3120B", fontSize: 10 },
              splitLine: { show: false },
              axisLabel: { color: "#E3120B", fontSize: 11 },
            },
          ]
        : [
            {
              type: "value",
              name: "Indeks Emisi (0–100)",
              nameTextStyle: { color: "#B45309", fontSize: 10 },
              splitLine: { lineStyle: { color: "#EDE9E0" } },
              axisLabel: { color: "#B45309", fontSize: 11 },
            },
          ],
      series: isTransit
        ? [
            {
              name: "Pangsa Transit — Kebijakan Aktif (%)",
              type: "line",
              smooth: true,
              lineStyle: { width: 2.5, color: "#146C43" },
              itemStyle: { color: "#146C43" },
              areaStyle: { color: "rgba(20, 108, 67, 0.08)" },
              data: result.timeline.map((t) => t.transitModeSharePct),
            },
            {
              name: "Pangsa Transit — Tanpa ERP (%)",
              type: "line",
              smooth: true,
              lineStyle: { width: 2, type: "dashed", color: "#66625A" },
              itemStyle: { color: "#66625A" },
              data: result.timeline.map((t) => t.noErpTransitSharePct),
            },
            {
              name: "Waktu Tempuh Aktif (Mnt)",
              type: "line",
              yAxisIndex: 1,
              smooth: true,
              lineStyle: { width: 2.5, color: "#006BA2" },
              itemStyle: { color: "#006BA2" },
              data: result.timeline.map((t) => t.avgCommuteMinutes),
            },
            {
              name: "Waktu Tempuh Tanpa ERP (Mnt)",
              type: "line",
              yAxisIndex: 1,
              smooth: true,
              lineStyle: { width: 2, type: "dashed", color: "#E3120B" },
              itemStyle: { color: "#E3120B" },
              data: result.timeline.map((t) => t.noErpCommuteMinutes),
            },
          ]
        : [
            {
              name: "Indeks Emisi — Kebijakan Aktif",
              type: "line",
              smooth: true,
              lineStyle: { width: 2.5, color: "#146C43" },
              itemStyle: { color: "#146C43" },
              areaStyle: { color: "rgba(20, 108, 67, 0.08)" },
              data: result.timeline.map((t) => t.urbanEmissionIdx),
            },
            {
              name: "Indeks Emisi — Tanpa ERP & Prioritas Transit",
              type: "line",
              smooth: true,
              lineStyle: { width: 2.2, type: "dashed", color: "#E3120B" },
              itemStyle: { color: "#E3120B" },
              data: result.timeline.map((t) => t.noErpEmissionIdx),
            },
          ],
    };
  }, [result.timeline, timelineMode]);

  // Tab 1 Chart B: 4 Commuter Modes
  const modesChartOption = useMemo<echarts.EChartsCoreOption>(() => {
    const labels = result.modes.map((m) => m.label);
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
          name: "Pangsa Moda (%)",
          nameTextStyle: { color: "#146C43", fontSize: 10 },
          splitLine: { lineStyle: { color: "#EDE9E0" } },
          axisLabel: { color: "#146C43", fontSize: 11 },
        },
        {
          type: "value",
          name: "Biaya (rb Rp) / Kec. (km/j)",
          nameTextStyle: { color: "#006BA2", fontSize: 10 },
          splitLine: { show: false },
          axisLabel: { color: "#006BA2", fontSize: 11 },
        },
      ],
      series: [
        {
          name: "Pangsa Moda (%)",
          type: "bar",
          barMaxWidth: 28,
          itemStyle: { color: "#146C43" },
          data: result.modes.map((m) => m.modeSharePct),
        },
        {
          name: "Biaya Harian (rb Rp)",
          type: "bar",
          yAxisIndex: 1,
          barMaxWidth: 22,
          itemStyle: { color: "rgba(180, 83, 9, 0.72)" },
          data: result.modes.map((m) => m.avgTripCostKIdr),
        },
        {
          name: "Kecepatan Rata-Rata (km/jam)",
          type: "line",
          yAxisIndex: 1,
          smooth: true,
          lineStyle: { width: 2.5, color: "#006BA2" },
          itemStyle: { color: "#006BA2" },
          data: result.modes.map((m) => m.avgSpeedKmh),
        },
      ],
    };
  }, [result.modes]);

  // Tab 2 Chart A: Pigouvian ERP Pricing Sweep
  const erpSweepOption = useMemo<echarts.EChartsCoreOption>(() => {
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
        data: erpSweep.map((d) => `Rp ${d.congestionChargeFee} rb`),
        axisLine: { lineStyle: { color: "#D6D1C7" } },
        axisLabel: { color: "#59554E", fontSize: 11 },
      },
      yAxis: [
        {
          type: "value",
          name: "Waktu (Mnt) / Rp T",
          nameTextStyle: { color: "#006BA2", fontSize: 10 },
          splitLine: { lineStyle: { color: "#EDE9E0" } },
          axisLabel: { color: "#006BA2", fontSize: 11 },
        },
        {
          type: "value",
          name: "Rugi Kemacetan (% PDRB)",
          nameTextStyle: { color: "#E3120B", fontSize: 10 },
          splitLine: { show: false },
          axisLabel: { color: "#E3120B", fontSize: 11 },
        },
      ],
      series: [
        {
          name: "Waktu Tempuh Rata-Rata (Mnt)",
          type: "line",
          smooth: true,
          lineStyle: { width: 2.5, color: "#006BA2" },
          itemStyle: { color: "#006BA2" },
          data: erpSweep.map((d) => d.avgCommuteMinutes),
        },
        {
          name: "Pendapatan ERP Bruto (Rp T/thn)",
          type: "bar",
          barMaxWidth: 18,
          itemStyle: { color: "rgba(20, 108, 67, 0.35)" },
          data: erpSweep.map((d) => d.erpGrossRevenueTrillionIdr),
        },
        {
          name: "Kerugian Kemacetan (% PDRB)",
          type: "line",
          yAxisIndex: 1,
          smooth: true,
          lineStyle: { width: 2.5, color: "#E3120B" },
          itemStyle: { color: "#E3120B" },
          data: erpSweep.map((d) => d.congestionLossPctGdp),
        },
      ],
    };
  }, [erpSweep]);

  // Tab 2 Chart B: Mohring Effect (Transit Frequency with vs without ERP)
  const mohringSweepOption = useMemo<echarts.EChartsCoreOption>(() => {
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
        data: mohringSweep.map((d) => `${d.transitFrequencyIdx} pt`),
        axisLine: { lineStyle: { color: "#D6D1C7" } },
        axisLabel: { color: "#59554E", fontSize: 11 },
      },
      yAxis: [
        {
          type: "value",
          name: "Pangsa Transit (%)",
          nameTextStyle: { color: "#146C43", fontSize: 10 },
          splitLine: { lineStyle: { color: "#EDE9E0" } },
          axisLabel: { color: "#146C43", fontSize: 11 },
        },
        {
          type: "value",
          name: "Hemat Tunggu (Mnt)",
          nameTextStyle: { color: "#006BA2", fontSize: 10 },
          splitLine: { show: false },
          axisLabel: { color: "#006BA2", fontSize: 11 },
        },
      ],
      series: [
        {
          name: "Pangsa Transit — Dengan ERP Aktif (%)",
          type: "line",
          smooth: true,
          lineStyle: { width: 2.5, color: "#146C43" },
          itemStyle: { color: "#146C43" },
          data: mohringSweep.map((d) => d.shareWithErpPct),
        },
        {
          name: "Pangsa Transit — Tanpa ERP (%)",
          type: "line",
          smooth: true,
          lineStyle: { width: 2.2, type: "dashed", color: "#B45309" },
          itemStyle: { color: "#B45309" },
          data: mohringSweep.map((d) => d.shareNoErpPct),
        },
        {
          name: "Hemat Waktu Tunggu Efek Mohring (Mnt)",
          type: "bar",
          yAxisIndex: 1,
          barMaxWidth: 16,
          itemStyle: { color: "rgba(0, 107, 162, 0.25)" },
          data: mohringSweep.map((d) => d.waitSavingWithErpMin),
        },
      ],
    };
  }, [mohringSweep]);

  // Tab 2 Chart C: Road Expansion & Induced Demand Paradox
  const inducedSweepOption = useMemo<echarts.EChartsCoreOption>(() => {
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
        data: inducedSweep.map((d) => `${d.roadCapacityExpansionIdx} pt`),
        axisLine: { lineStyle: { color: "#D6D1C7" } },
        axisLabel: { color: "#59554E", fontSize: 11 },
      },
      yAxis: [
        {
          type: "value",
          name: "Rasio V/C Jalan",
          nameTextStyle: { color: "#E3120B", fontSize: 10 },
          splitLine: { lineStyle: { color: "#EDE9E0" } },
          axisLabel: { color: "#E3120B", fontSize: 11 },
        },
      ],
      series: [
        {
          name: "Rasio V/C — Induced Demand Tinggi (1,05)",
          type: "line",
          smooth: true,
          lineStyle: { width: 2.5, color: "#E3120B" },
          itemStyle: { color: "#E3120B" },
          data: inducedSweep.map((d) => d.vcHighElasticity),
        },
        {
          name: "Rasio V/C — Induced Demand Rendah (0,15)",
          type: "line",
          smooth: true,
          lineStyle: { width: 2.5, type: "dashed", color: "#146C43" },
          itemStyle: { color: "#146C43" },
          data: inducedSweep.map((d) => d.vcLowElasticity),
        },
      ],
    };
  }, [inducedSweep]);

  // Tab 3 Chart: Indonesia & Global Cities Benchmark
  const globalBenchmarkOption = useMemo<echarts.EChartsCoreOption>(() => {
    const labels = globalBenchmarks.map((b) => b.cs.shortLabel);
    const isTransit = globalMode === "transit_commute";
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
      yAxis: isTransit
        ? [
            {
              type: "value",
              name: "Pangsa Transit (%)",
              nameTextStyle: { color: "#146C43", fontSize: 10 },
              splitLine: { lineStyle: { color: "#EDE9E0" } },
              axisLabel: { color: "#146C43", fontSize: 11 },
            },
            {
              type: "value",
              name: "Waktu (Mnt)",
              nameTextStyle: { color: "#006BA2", fontSize: 10 },
              splitLine: { show: false },
              axisLabel: { color: "#006BA2", fontSize: 11 },
            },
          ]
        : [
            {
              type: "value",
              name: "Rugi Kemacetan (% PDRB)",
              nameTextStyle: { color: "#E3120B", fontSize: 10 },
              splitLine: { lineStyle: { color: "#EDE9E0" } },
              axisLabel: { color: "#E3120B", fontSize: 11 },
            },
            {
              type: "value",
              name: "Rasio V/C Jalan",
              nameTextStyle: { color: "#B45309", fontSize: 10 },
              splitLine: { show: false },
              axisLabel: { color: "#B45309", fontSize: 11 },
            },
          ],
      series: isTransit
        ? [
            {
              name: "Pangsa Angkutan Massal (%)",
              type: "bar",
              barMaxWidth: 26,
              itemStyle: { color: "#146C43" },
              data: globalBenchmarks.map((b) => b.sim.transitModeSharePct),
            },
            {
              name: "Waktu Tempuh Rata-Rata (Mnt)",
              type: "bar",
              yAxisIndex: 1,
              barMaxWidth: 26,
              itemStyle: { color: "#006BA2" },
              data: globalBenchmarks.map((b) => b.sim.avgCommuteMinutes),
            },
          ]
        : [
            {
              name: "Kerugian Kemacetan (% PDRB)",
              type: "bar",
              barMaxWidth: 26,
              itemStyle: { color: "#E3120B" },
              data: globalBenchmarks.map((b) => b.sim.congestionLossPctGdp),
            },
            {
              name: "Rasio V/C Jalan",
              type: "bar",
              yAxisIndex: 1,
              barMaxWidth: 26,
              itemStyle: { color: "#B45309" },
              data: globalBenchmarks.map((b) => b.sim.roadVcRatio),
            },
          ],
    };
  }, [globalBenchmarks, globalMode]);

  return (
    <section
      id="transit-congestion-simulator"
      className="glass-bento p-5 space-y-5 scroll-mt-28"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E6E2DA] pb-3.5">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#59554E]">
            <TrainFront className="h-3.5 w-3.5 text-[#146C43]" aria-hidden="true" />
            <span>Fungsi Kemacetan BPR &amp; Pigouvian ERP</span>
            <span aria-hidden="true">·</span>
            <span>Paradoks Induced Demand</span>
            <span aria-hidden="true">·</span>
            <span>Efek Mohring &amp; Downs–Thomson</span>
          </div>
          <h2 className="mt-1 font-serif text-xl font-bold leading-snug text-[#121212]">
            Simulator Ekonomi Transportasi Publik, Kemacetan &amp; Jalan Berbayar
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-[#59554E] max-w-4xl">
            Eksplorasi bagaimana tarif jalan berbayar elektronik (ERP), daur ulang pendapatan ke BRT/MRT, subsidi integrasi, dan konektivitas last-mile memengaruhi pembagian 4 moda komuter, rasio kepadatan jalan (V/C), waktu tempuh, serta kerugian PDRB akibat kemacetan di Indonesia dan kota besar dunia.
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
        {TRANSIT_CASE_STUDIES.map((cs) => {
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
          title="Pangsa Angkutan Massal"
          value={`${result.transitModeSharePct.toFixed(1)}%`}
          deltaText={`Hemat Tunggu Mohring: ${result.mohringWaitSavingMin.toFixed(1)} mnt`}
          deltaTone={
            result.transitModeSharePct >= 52
              ? "positive"
              : result.transitModeSharePct >= 34
              ? "warning"
              : "negative"
          }
          meta={[
            `Frek. Efektif ${result.effectiveTransitFrequencyIdx.toFixed(0)} pt`,
            `Emisi ${result.urbanEmissionIdx.toFixed(0)}/100`,
          ]}
        />
        <KpiCard
          title="Waktu Tempuh Komuter"
          value={`${result.avgCommuteMinutes.toFixed(1)} mnt`}
          deltaText={`Rasio V/C Jalan: ${result.roadVcRatio.toFixed(2)}`}
          deltaTone={
            result.roadVcRatio <= 0.78
              ? "positive"
              : result.roadVcRatio <= 0.96
              ? "warning"
              : "negative"
          }
          meta={[
            `Gap Sosial ${result.privateVsSocialCostGapPct.toFixed(0)}%`,
            `Tarif ERP Rp ${params.congestionChargeFee} rb`,
          ]}
        />
        <KpiCard
          title="Kerugian Kemacetan"
          value={`${result.congestionLossPctGdp.toFixed(2)}% PDRB`}
          deltaText={`Saldo ERP Bersih: ${result.erpFiscalNetTrillionIdr >= 0 ? "+" : ""}Rp ${result.erpFiscalNetTrillionIdr.toFixed(2)} T`}
          deltaTone={
            result.congestionLossPctGdp <= 1.7
              ? "positive"
              : result.congestionLossPctGdp <= 2.7
              ? "warning"
              : "negative"
          }
          meta={[
            `ERP Bruto Rp ${result.erpGrossRevenueTrillionIdr.toFixed(2)} T`,
            `Daur Ulang ${params.erpRevenueRecycleToTransitPct}%`,
          ]}
        />
        <KpiCard
          title="Status Mobilitas Perkotaan"
          value={
            result.mobilityStatus === "Mobilitas Berkelanjutan & Efek Mohring"
              ? "Efek Mohring Kuat"
              : result.mobilityStatus ===
                "Transisi Moderat & Integrasi Bertahap"
              ? "Transisi Moderat"
              : result.mobilityStatus ===
                "Jebakan Induced Demand (Ekspansi Jalan)"
              ? "Jebakan Ekspansi"
              : "Kemacetan Kronis"
          }
          deltaText={result.mobilityStatus}
          deltaTone={statusTone(result.mobilityStatus)}
          meta={[
            `Induced ${params.inducedDemandElasticity.toFixed(2)}`,
            `Feeder ${params.lastMileConnectivityIdx} pt`,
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
              Prasetel Kebijakan Mobilitas &amp; ERP
            </div>
            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {TRANSIT_PRESETS.map((preset) => (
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

          {/* Group 1: Harga Kemacetan, Jalan Raya & Disinsentif */}
          <div className="rounded-lg border border-[#D6D1C7] bg-white p-4 space-y-3">
            <div className="border-b border-[#EDE9E0] pb-2 text-xs font-semibold text-[#121212]">
              Tarif ERP, Kapasitas Jalan &amp; Disinsentif Kendaraan
            </div>
            {ROAD_PRICING_SLIDERS.map((s) => (
              <div key={s.key} className="space-y-1">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <label
                    htmlFor={`transit-${s.key}`}
                    className="font-medium text-[#121212]"
                  >
                    {s.label}
                  </label>
                  <span className="font-mono-tabular shrink-0 font-bold text-[#B45309]">
                    {params[s.key]} {s.unit}
                  </span>
                </div>
                <input
                  id={`transit-${s.key}`}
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

          {/* Group 2: Pasokan Transit, Subsidi & Reinvestasi ERP */}
          <div className="rounded-lg border border-[#D6D1C7] bg-white p-4 space-y-3">
            <div className="border-b border-[#EDE9E0] pb-2 text-xs font-semibold text-[#121212]">
              Pasokan Angkutan Massal, Subsidi &amp; Reinvestasi
            </div>
            {TRANSIT_SUPPLY_SLIDERS.map((s) => (
              <div key={s.key} className="space-y-1">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <label
                    htmlFor={`transit-${s.key}`}
                    className="font-medium text-[#121212]"
                  >
                    {s.label}
                  </label>
                  <span className="font-mono-tabular shrink-0 font-bold text-[#146C43]">
                    {params[s.key]} {s.unit}
                  </span>
                </div>
                <input
                  id={`transit-${s.key}`}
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
                  className="w-full accent-[#146C43] cursor-pointer"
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
            aria-label="Tab analisis simulator transportasi publik dan kemacetan"
            className="flex items-center gap-1 overflow-x-auto rounded-md border border-[#D6D1C7] bg-[#FAF8F5] p-1"
          >
            {[
              {
                id: "dynamics" as const,
                label: "Dinamika 10 Thn & Moda",
                icon: TrainFront,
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
                Diagnosis Mobilitas Kota ({activeCase.shortLabel})
              </span>
              <span
                className="font-mono-tabular font-bold"
                style={{ color: statusColor(result.mobilityStatus) }}
              >
                {result.mobilityStatus}
              </span>
            </div>
            <p className="text-xs leading-relaxed text-[#2C2A27]">
              {result.policySummary}
            </p>
          </div>

          {/* TAB 1: 10-YEAR DYNAMICS & 4 COMMUTER MODES */}
          {activeTab === "dynamics" && (
            <div className="space-y-4">
              <ChartContainer
                title="Dinamika 10 Tahun — Pangsa Transit, Waktu Tempuh & Emisi Kota"
                subtitle="Membandingkan jalur ERP & prioritas angkutan massal melawan skenario tanpa harga kemacetan"
                option={timelineChartOption}
                height={265}
                rightSlot={
                  <div className="flex items-center gap-1 rounded border border-[#D6D1C7] bg-[#FAF8F5] p-0.5">
                    <button
                      type="button"
                      onClick={() => setTimelineMode("transit_commute")}
                      className={`whitespace-nowrap shrink-0 rounded px-2 py-1 text-[11px] font-medium transition-colors ${
                        timelineMode === "transit_commute"
                          ? "bg-[#121212] text-white"
                          : "text-[#3F3D39] hover:text-[#121212]"
                      }`}
                    >
                      Transit &amp; Waktu
                    </button>
                    <button
                      type="button"
                      onClick={() => setTimelineMode("emissions")}
                      className={`whitespace-nowrap shrink-0 rounded px-2 py-1 text-[11px] font-medium transition-colors ${
                        timelineMode === "emissions"
                          ? "bg-[#121212] text-white"
                          : "text-[#3F3D39] hover:text-[#121212]"
                      }`}
                    >
                      Emisi Perkotaan
                    </button>
                  </div>
                }
              />

              <ChartContainer
                title="Pembagian Moda, Biaya Perjalanan & Kecepatan Lintas 4 Moda Komuter"
                subtitle="Menunjukkan peralihan dari mobil pribadi & motor ke BRT dan KRL/MRT seiring integrasi ERP serta feeder"
                option={modesChartOption}
                height={260}
              />

              {/* 4-Mode Breakdown Table */}
              <div className="overflow-x-auto rounded-lg border border-[#D6D1C7] bg-white">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#E6E2DA] bg-[#FAF8F5] text-[11px] font-semibold text-[#59554E]">
                    <tr>
                      <th className="px-3 py-2">Moda Perjalanan</th>
                      <th className="px-3 py-2 text-right">Pangsa</th>
                      <th className="px-3 py-2 text-right">Biaya/Trip</th>
                      <th className="px-3 py-2 text-right">Kecepatan</th>
                      <th className="px-3 py-2">Implikasi Kebijakan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EDE9E0]">
                    {result.modes.map((m) => (
                      <tr key={m.modeId} className="hover:bg-[#FAF8F5]/70">
                        <td className="px-3 py-2">
                          <div className="font-semibold text-[#121212]">
                            {m.label}
                          </div>
                          <div className="text-[11px] text-[#59554E]">
                            {m.description}
                          </div>
                        </td>
                        <td className="font-mono-tabular px-3 py-2 text-right font-bold text-[#146C43]">
                          {m.modeSharePct.toFixed(1)}%
                        </td>
                        <td className="font-mono-tabular px-3 py-2 text-right font-semibold text-[#B45309]">
                          Rp {m.avgTripCostKIdr.toFixed(1)} rb
                        </td>
                        <td className="font-mono-tabular px-3 py-2 text-right font-semibold text-[#006BA2]">
                          {m.avgSpeedKmh.toFixed(1)} km/j
                        </td>
                        <td className="px-3 py-2 text-[11px] text-[#3F3D39]">
                          {m.policyNote}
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
                title="Sensitivitas 1 — Tarif Jalan Berbayar ERP (Rp 0–80 rb/hari) Pigouvian"
                subtitle="Meningkatkan tarif ERP memangkas waktu tempuh dan kerugian kemacetan sekaligus menghimpun dana reinvestasi"
                option={erpSweepOption}
                height={255}
              />

              <ChartContainer
                title="Sensitivitas 2 — Efek Mohring pada Frekuensi Angkutan Massal (15–95 pt)"
                subtitle="Siklus positif peningkatan frekuensi dan penurunan waktu tunggu bekerja jauh lebih kuat saat ERP aktif"
                option={mohringSweepOption}
                height={245}
              />

              <ChartContainer
                title="Sensitivitas 3 — Ekspansi Lajur Jalan & Paradoks Induced Demand"
                subtitle="Pada elastisitas tinggi (1,05), pelebaran jalan gagal menahan rasio V/C dibanding pada elastisitas rendah (0,15)"
                option={inducedSweepOption}
                height={245}
              />
            </div>
          )}

          {/* TAB 3: INDONESIA & GLOBAL CASE STUDIES */}
          {activeTab === "cases" && (
            <div className="space-y-4">
              <ChartContainer
                title="Perbandingan Lintas Kota — Jakarta & Bandung/Surabaya vs Singapura, London, Stockholm & Bogotá"
                subtitle="Bandingkan pangsa angkutan massal, waktu tempuh komuter, kerugian kemacetan (% PDRB), dan rasio V/C jalan"
                option={globalBenchmarkOption}
                height={265}
                rightSlot={
                  <div className="flex items-center gap-1 rounded border border-[#D6D1C7] bg-[#FAF8F5] p-0.5">
                    <button
                      type="button"
                      onClick={() => setGlobalMode("transit_commute")}
                      className={`whitespace-nowrap shrink-0 rounded px-2 py-1 text-[11px] font-medium transition-colors ${
                        globalMode === "transit_commute"
                          ? "bg-[#121212] text-white"
                          : "text-[#3F3D39] hover:text-[#121212]"
                      }`}
                    >
                      Transit vs Waktu
                    </button>
                    <button
                      type="button"
                      onClick={() => setGlobalMode("loss_vc")}
                      className={`whitespace-nowrap shrink-0 rounded px-2 py-1 text-[11px] font-medium transition-colors ${
                        globalMode === "loss_vc"
                          ? "bg-[#121212] text-white"
                          : "text-[#3F3D39] hover:text-[#121212]"
                      }`}
                    >
                      Rugi vs V/C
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
                      <span>Transit: {sim.transitModeSharePct.toFixed(1)}%</span>
                      <span>Waktu: {sim.avgCommuteMinutes.toFixed(1)} mnt</span>
                      <span>V/C: {sim.roadVcRatio.toFixed(2)}</span>
                      <span>Rugi: {sim.congestionLossPctGdp.toFixed(2)}%</span>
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
                      Simpan Skenario Transportasi &amp; ERP (Maks. 6 Slot)
                    </h3>
                    <p className="text-[11px] text-[#59554E]">
                      Simpan kombinasi tarif ERP, frekuensi BRT/MRT, subsidi PSO, dan konektivitas feeder di browser lokal.
                    </p>
                  </div>
                  {savedScenarios.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setSavedScenarios(clearTransitScenarios());
                        setStatusNotice({
                          text: "Semua skenario transportasi & ERP tersimpan telah dihapus.",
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
                    placeholder="Contoh: Jakarta ERP 50 rb + Daur Ulang 90% + Feeder 80 pt"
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
                  Belum ada skenario transportasi publik &amp; ERP tersimpan. Sesuaikan slider di kiri lalu simpan skenario Anda di sini.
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
                              {sc.caseLabel} · {sc.mobilityStatus}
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
                                setSavedScenarios(deleteTransitScenario(sc.id))
                              }
                              className="rounded border border-[#D6D1C7] bg-white p-1 text-[#59554E] hover:border-[#B91C1C] hover:text-[#B91C1C]"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </div>

                        <div className="font-mono-tabular flex flex-wrap items-center gap-3 text-[11px] text-[#3F3D39]">
                          <span>Transit: {sc.transitModeSharePct.toFixed(1)}%</span>
                          <span>Waktu: {sc.avgCommuteMinutes.toFixed(1)} mnt</span>
                          <span>V/C: {sc.roadVcRatio.toFixed(2)}</span>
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
                          <th className="px-3 py-2 text-right">Pangsa Transit</th>
                          <th className="px-3 py-2 text-right">Waktu Tempuh</th>
                          <th className="px-3 py-2 text-right">Rasio V/C</th>
                          <th className="px-3 py-2 text-right">Rugi Kemacetan</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EDE9E0]">
                        {savedScenarios.map((sc) => (
                          <tr key={`tbl-${sc.id}`}>
                            <td className="px-3 py-2 font-semibold text-[#121212]">
                              {sc.name}
                            </td>
                            <td className="font-mono-tabular px-3 py-2 text-right font-bold text-[#146C43]">
                              {sc.transitModeSharePct.toFixed(1)}%
                            </td>
                            <td className="font-mono-tabular px-3 py-2 text-right font-semibold text-[#006BA2]">
                              {sc.avgCommuteMinutes.toFixed(1)} mnt
                            </td>
                            <td className="font-mono-tabular px-3 py-2 text-right text-[#B45309]">
                              {sc.roadVcRatio.toFixed(2)}
                            </td>
                            <td className="font-mono-tabular px-3 py-2 text-right font-semibold text-[#E3120B]">
                              {sc.congestionLossPctGdp.toFixed(2)}% PDRB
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
