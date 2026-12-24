import { useMemo, useState } from "react";
import * as echarts from "echarts";
import {
  Bookmark,
  Compass,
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
  DEFAULT_TOURISM_PARAMS,
  SavedTourismScenario,
  TOURISM_CASE_STUDIES,
  TOURISM_PRESETS,
  TourismCaseStudy,
  TourismDestinationStatus,
  TourismEventsParams,
  buildLeakageMultiplierSweep,
  buildMegaEventCapexSweep,
  buildTourismTaxSweep,
  clearTourismScenarios,
  deleteTourismScenario,
  loadSavedTourismScenarios,
  runTourismEventsSimulation,
  saveTourismScenario,
} from "../engines/tourismEventsEngine";

type TourismTab = "dynamics" | "sensitivity" | "cases" | "scenarios";
type TimelineMode = "value_pressure" | "event_fiscal";
type GlobalMode = "value_leakage" | "capacity_multiplier";

function statusColor(status: TourismDestinationStatus): string {
  if (status === "Wisata Berkualitas & Rantai Lokal Kuat") return "#146C43";
  if (status === "Ekspansi Seimbang & Pengelolaan Aktif") return "#006BA2";
  if (status === "Jebakan Mega-Event & Kebocoran Tinggi") return "#B45309";
  return "#E3120B";
}

function statusTone(
  status: TourismDestinationStatus
): "positive" | "negative" | "warning" | "neutral" {
  if (status === "Wisata Berkualitas & Rantai Lokal Kuat") return "positive";
  if (status === "Ekspansi Seimbang & Pengelolaan Aktif") return "neutral";
  if (status === "Jebakan Mega-Event & Kebocoran Tinggi") return "warning";
  return "negative";
}

interface SliderSpec {
  key: keyof TourismEventsParams;
  label: string;
  min: number;
  max: number;
  step: number;
  unit: string;
  hint: string;
}

const DEMAND_LEAKAGE_SLIDERS: SliderSpec[] = [
  {
    key: "annualVisitorsMillion",
    label: "Kunjungan Wisatawan Tahunan",
    min: 0.5,
    max: 30,
    step: 0.5,
    unit: "jt org/thn",
    hint: "Total arus wisatawan domestik dan mancanegara sebelum respons tarif pajak wisata.",
  },
  {
    key: "avgSpendPerVisitMillionIdr",
    label: "Rata-Rata Belanja per Kunjungan",
    min: 1.5,
    max: 25,
    step: 0.5,
    unit: "jt Rp",
    hint: "Menentukan apakah strategi destinasi berbasis kuantitas murah atau kualitas belanja tinggi.",
  },
  {
    key: "importLeakagePct",
    label: "Rasio Kebocoran Impor & Repatriasi",
    min: 10,
    max: 75,
    step: 1,
    unit: "%",
    hint: "Porsi belanja yang keluar dari daerah melalui pangan/BBM impor dan laba jaringan asing.",
  },
  {
    key: "localSmeSharePct",
    label: "Penyerapan UMKM & Rantai Pasok Lokal",
    min: 15,
    max: 85,
    step: 1,
    unit: "%",
    hint: "Memperkuat efek pengganda Keynesian dan menahan kebocoran ekonomi ke luar daerah.",
  },
  {
    key: "seasonalityVolatilityIdx",
    label: "Volatilitas Musim Puncak (Peak Season)",
    min: 15,
    max: 90,
    step: 1,
    unit: "poin",
    hint: "Konsentrasi turis pada bulan tertentu memperbesar beban kemacetan dan tenaga kerja menganggur.",
  },
];

const CAPACITY_EVENT_SLIDERS: SliderSpec[] = [
  {
    key: "carryingCapacityIdx",
    label: "Kapasitas Daya Dukung Destinasi",
    min: 20,
    max: 95,
    step: 1,
    unit: "poin",
    hint: "Daya tampung air bersih, pengelolaan sampah, jalan, dan ekosistem kawasan wisata.",
  },
  {
    key: "tourismTaxPerVisitKIdr",
    label: "Tarif Pajak Wisata / Konservasi",
    min: 0,
    max: 300,
    step: 10,
    unit: "rb Rp",
    hint: "Pungutan Pigouvian per kunjungan untuk meredam overtourism dan membiayai konservasi.",
  },
  {
    key: "megaEventCapexTrillionIdr",
    label: "Belanja Modal Mega-Event (Capex)",
    min: 0,
    max: 25,
    step: 0.5,
    unit: "Rp T",
    hint: "Investasi publik stadion, sirkuit, atau infrastruktur khusus acara olahraga/konser besar.",
  },
  {
    key: "postEventUtilizationPct",
    label: "Utilisasi Fasilitas Pasca-Acara",
    min: 10,
    max: 95,
    step: 1,
    unit: "%",
    hint: "Menentukan apakah fasilitas memberi manfaat jangka panjang atau menjadi white elephant.",
  },
  {
    key: "housingPressureSensitivity",
    label: "Tekanan Sewa Hunian Warga Lokal",
    min: 15,
    max: 90,
    step: 1,
    unit: "poin",
    hint: "Sensitivitas kenaikan sewa rumah/kost akibat alih fungsi ke sewa wisata jangka pendek.",
  },
];

export function TourismEventsSimulator() {
  const [activeTab, setActiveTab] = useState<TourismTab>("dynamics");
  const [selectedCaseId, setSelectedCaseId] = useState<string>(
    TOURISM_CASE_STUDIES[0].id
  );
  const [params, setParams] = useState<TourismEventsParams>({
    ...DEFAULT_TOURISM_PARAMS,
  });
  const [timelineMode, setTimelineMode] =
    useState<TimelineMode>("value_pressure");
  const [globalMode, setGlobalMode] = useState<GlobalMode>("value_leakage");
  const [savedScenarios, setSavedScenarios] = useState<SavedTourismScenario[]>(
    () => loadSavedTourismScenarios()
  );
  const [scenarioName, setScenarioName] = useState<string>("");
  const [statusNotice, setStatusNotice] = useState<{
    text: string;
    tone: "info" | "warn";
  } | null>(null);

  const activeCase =
    TOURISM_CASE_STUDIES.find((c) => c.id === selectedCaseId) ??
    TOURISM_CASE_STUDIES[0];

  const result = useMemo(() => runTourismEventsSimulation(params), [params]);

  const leakageSweep = useMemo(
    () =>
      activeTab === "sensitivity" ? buildLeakageMultiplierSweep(params) : [],
    [activeTab, params]
  );

  const taxSweep = useMemo(
    () => (activeTab === "sensitivity" ? buildTourismTaxSweep(params) : []),
    [activeTab, params]
  );

  const megaEventSweep = useMemo(
    () => (activeTab === "sensitivity" ? buildMegaEventCapexSweep(params) : []),
    [activeTab, params]
  );

  const globalBenchmarks = useMemo(() => {
    return TOURISM_CASE_STUDIES.map((cs) => ({
      cs,
      sim: runTourismEventsSimulation(cs.defaultParams),
    }));
  }, []);

  const handleSelectCase = (id: string) => {
    const next = TOURISM_CASE_STUDIES.find((c) => c.id === id);
    if (!next) return;
    setSelectedCaseId(id);
    setParams({ ...next.defaultParams });
    setStatusNotice({
      text: `Studi kasus ${next.shortLabel} dimuat (${next.categoryTag}).`,
      tone: "info",
    });
  };

  const handleApplyPreset = (presetId: string) => {
    const preset = TOURISM_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setParams({ ...preset.params });
    setStatusNotice({
      text: `Prasetel "${preset.label}" diterapkan ke simulator pariwisata & event.`,
      tone: "info",
    });
  };

  const handleReset = () => {
    setSelectedCaseId(TOURISM_CASE_STUDIES[0].id);
    setParams({ ...DEFAULT_TOURISM_PARAMS });
    setStatusNotice({
      text: "Parameter dikembalikan ke basis Bali — Wisata Massal & Pungutan Wisatawan.",
      tone: "info",
    });
  };

  const handleLoadCase = (cs: TourismCaseStudy) => {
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
    const next = saveTourismScenario(trimmed, activeCase, params, result);
    setSavedScenarios(next);
    setScenarioName("");
    setStatusNotice({
      text: `Skenario "${trimmed}" tersimpan (${next.length}/6 slot terisi).`,
      tone: "info",
    });
  };

  const handleLoadScenario = (sc: SavedTourismScenario) => {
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
    const isValue = timelineMode === "value_pressure";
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
      yAxis: isValue
        ? [
            {
              type: "value",
              name: "Nilai Tambah (Rp T)",
              nameTextStyle: { color: "#146C43", fontSize: 10 },
              splitLine: { lineStyle: { color: "#EDE9E0" } },
              axisLabel: { color: "#146C43", fontSize: 11 },
            },
            {
              type: "value",
              name: "Tekanan Kapasitas (%)",
              nameTextStyle: { color: "#E3120B", fontSize: 10 },
              splitLine: { show: false },
              axisLabel: { color: "#E3120B", fontSize: 11 },
            },
          ]
        : [
            {
              type: "value",
              name: "Saldo Fiskal Kumulatif (Rp T)",
              nameTextStyle: { color: "#006BA2", fontSize: 10 },
              splitLine: { lineStyle: { color: "#EDE9E0" } },
              axisLabel: { color: "#006BA2", fontSize: 11 },
            },
          ],
      series: isValue
        ? [
            {
              name: "Nilai Tambah Bersih — Dikelola (Rp T)",
              type: "line",
              smooth: true,
              lineStyle: { width: 2.5, color: "#146C43" },
              itemStyle: { color: "#146C43" },
              areaStyle: { color: "rgba(20, 108, 67, 0.08)" },
              data: result.timeline.map((t) => t.netLocalValueAddedT),
            },
            {
              name: "Nilai Tambah — Tanpa Pengelolaan (Rp T)",
              type: "line",
              smooth: true,
              lineStyle: { width: 2, type: "dashed", color: "#66625A" },
              itemStyle: { color: "#66625A" },
              data: result.timeline.map((t) => t.unmanagedValueAddedT),
            },
            {
              name: "Tekanan Daya Dukung (%)",
              type: "line",
              yAxisIndex: 1,
              smooth: true,
              lineStyle: { width: 2.3, color: "#B45309" },
              itemStyle: { color: "#B45309" },
              data: result.timeline.map((t) => t.carryingCapacityPressurePct),
            },
            {
              name: "Tekanan Tanpa Pajak Wisata (%)",
              type: "line",
              yAxisIndex: 1,
              smooth: true,
              lineStyle: { width: 2, type: "dashed", color: "#E3120B" },
              itemStyle: { color: "#E3120B" },
              data: result.timeline.map((t) => t.unmanagedPressurePct),
            },
          ]
        : [
            {
              name: "Saldo Fiskal Kumulatif Mega-Event (Rp T)",
              type: "bar",
              barMaxWidth: 26,
              itemStyle: {
                color: (p: { value: number }) =>
                  p.value >= 0 ? "#146C43" : "#E3120B",
              },
              data: result.timeline.map((t) => t.eventFiscalCumulativeT),
            },
          ],
    };
  }, [result.timeline, timelineMode]);

  // Tab 1 Chart B: 4 Tourism Segments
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
          name: "Belanja / Retensi (Rp T)",
          nameTextStyle: { color: "#146C43", fontSize: 10 },
          splitLine: { lineStyle: { color: "#EDE9E0" } },
          axisLabel: { color: "#146C43", fontSize: 11 },
        },
        {
          type: "value",
          name: "Kebocoran (%)",
          nameTextStyle: { color: "#E3120B", fontSize: 10 },
          splitLine: { show: false },
          axisLabel: { color: "#E3120B", fontSize: 11 },
        },
      ],
      series: [
        {
          name: "Belanja Bruto (Rp T)",
          type: "bar",
          barMaxWidth: 24,
          itemStyle: { color: "rgba(0, 107, 162, 0.45)" },
          data: result.segments.map((s) => s.grossSpendTrillionIdr),
        },
        {
          name: "Tertahan Lokal (Rp T)",
          type: "bar",
          barMaxWidth: 24,
          itemStyle: { color: "#146C43" },
          data: result.segments.map((s) => s.localRetainedTrillionIdr),
        },
        {
          name: "Rasio Kebocoran (%)",
          type: "line",
          yAxisIndex: 1,
          smooth: true,
          lineStyle: { width: 2.5, color: "#E3120B" },
          itemStyle: { color: "#E3120B" },
          data: result.segments.map((s) => s.leakagePct),
        },
      ],
    };
  }, [result.segments]);

  // Tab 2 Chart A: Import Leakage vs Keynesian Multiplier
  const leakageSweepOption = useMemo<echarts.EChartsCoreOption>(() => {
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
        data: leakageSweep.map((d) => `${d.importLeakagePct}%`),
        axisLine: { lineStyle: { color: "#D6D1C7" } },
        axisLabel: { color: "#59554E", fontSize: 11 },
      },
      yAxis: [
        {
          type: "value",
          name: "Pengganda Lokal (×)",
          nameTextStyle: { color: "#006BA2", fontSize: 10 },
          splitLine: { lineStyle: { color: "#EDE9E0" } },
          axisLabel: { color: "#006BA2", fontSize: 11 },
        },
      ],
      series: [
        {
          name: "Multiplier — UMKM Kuat (78%)",
          type: "line",
          smooth: true,
          lineStyle: { width: 2.5, color: "#146C43" },
          itemStyle: { color: "#146C43" },
          data: leakageSweep.map((d) => d.multiplierStrongSme),
        },
        {
          name: "Multiplier — UMKM Lemah (24%)",
          type: "line",
          smooth: true,
          lineStyle: { width: 2.5, type: "dashed", color: "#B45309" },
          itemStyle: { color: "#B45309" },
          data: leakageSweep.map((d) => d.multiplierWeakSme),
        },
      ],
    };
  }, [leakageSweep]);

  // Tab 2 Chart B: Pigouvian Tourist Tax Sweep
  const taxSweepOption = useMemo<echarts.EChartsCoreOption>(() => {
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
        data: taxSweep.map((d) => `Rp ${d.tourismTaxPerVisitKIdr} rb`),
        axisLine: { lineStyle: { color: "#D6D1C7" } },
        axisLabel: { color: "#59554E", fontSize: 11 },
      },
      yAxis: [
        {
          type: "value",
          name: "Tekanan Kapasitas (%)",
          nameTextStyle: { color: "#E3120B", fontSize: 10 },
          splitLine: { lineStyle: { color: "#EDE9E0" } },
          axisLabel: { color: "#E3120B", fontSize: 11 },
        },
        {
          type: "value",
          name: "Dana Konservasi (Rp T)",
          nameTextStyle: { color: "#006BA2", fontSize: 10 },
          splitLine: { show: false },
          axisLabel: { color: "#006BA2", fontSize: 11 },
        },
      ],
      series: [
        {
          name: "Tekanan Daya Dukung (%)",
          type: "line",
          smooth: true,
          lineStyle: { width: 2.5, color: "#E3120B" },
          itemStyle: { color: "#E3120B" },
          data: taxSweep.map((d) => d.carryingCapacityPressurePct),
        },
        {
          name: "Penerimaan Pajak Wisata (Rp T/thn)",
          type: "bar",
          yAxisIndex: 1,
          barMaxWidth: 20,
          itemStyle: { color: "rgba(0, 107, 162, 0.35)" },
          data: taxSweep.map((d) => d.tourismTaxRevenueTrillionIdr),
        },
      ],
    };
  }, [taxSweep]);

  // Tab 2 Chart C: Mega-Event Capex & White Elephant Risk
  const megaEventSweepOption = useMemo<echarts.EChartsCoreOption>(() => {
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
        data: megaEventSweep.map((d) => `Rp ${d.megaEventCapexTrillionIdr} T`),
        axisLine: { lineStyle: { color: "#D6D1C7" } },
        axisLabel: { color: "#59554E", fontSize: 11 },
      },
      yAxis: [
        {
          type: "value",
          name: "Saldo Fiskal / Thn (Rp T)",
          nameTextStyle: { color: "#59554E", fontSize: 10 },
          splitLine: { lineStyle: { color: "#EDE9E0" } },
          axisLabel: { color: "#59554E", fontSize: 11 },
        },
      ],
      series: [
        {
          name: "Utilisasi Pasca-Event Tinggi (85%)",
          type: "line",
          smooth: true,
          lineStyle: { width: 2.5, color: "#146C43" },
          itemStyle: { color: "#146C43" },
          data: megaEventSweep.map((d) => d.fiscalNetHighUtilT),
        },
        {
          name: "Utilisasi Rendah — White Elephant (20%)",
          type: "line",
          smooth: true,
          lineStyle: { width: 2.5, type: "dashed", color: "#E3120B" },
          itemStyle: { color: "#E3120B" },
          data: megaEventSweep.map((d) => d.fiscalNetLowUtilT),
        },
      ],
    };
  }, [megaEventSweep]);

  // Tab 3 Chart: Indonesia & Global Case Studies
  const globalBenchmarkOption = useMemo<echarts.EChartsCoreOption>(() => {
    const labels = globalBenchmarks.map((b) => b.cs.shortLabel);
    const isValue = globalMode === "value_leakage";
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
      yAxis: isValue
        ? [
            {
              type: "value",
              name: "Nilai Tambah (Rp T)",
              nameTextStyle: { color: "#146C43", fontSize: 10 },
              splitLine: { lineStyle: { color: "#EDE9E0" } },
              axisLabel: { color: "#146C43", fontSize: 11 },
            },
            {
              type: "value",
              name: "Kebocoran (%)",
              nameTextStyle: { color: "#B45309", fontSize: 10 },
              splitLine: { show: false },
              axisLabel: { color: "#B45309", fontSize: 11 },
            },
          ]
        : [
            {
              type: "value",
              name: "Daya Dukung (%)",
              nameTextStyle: { color: "#E3120B", fontSize: 10 },
              splitLine: { lineStyle: { color: "#EDE9E0" } },
              axisLabel: { color: "#E3120B", fontSize: 11 },
            },
            {
              type: "value",
              name: "Multiplier (×)",
              nameTextStyle: { color: "#006BA2", fontSize: 10 },
              splitLine: { show: false },
              axisLabel: { color: "#006BA2", fontSize: 11 },
            },
          ],
      series: isValue
        ? [
            {
              name: "Nilai Tambah Lokal Bersih (Rp T)",
              type: "bar",
              barMaxWidth: 26,
              itemStyle: { color: "#146C43" },
              data: globalBenchmarks.map(
                (b) => b.sim.netLocalValueAddedTrillionIdr
              ),
            },
            {
              name: "Kebocoran Impor Efektif (%)",
              type: "bar",
              yAxisIndex: 1,
              barMaxWidth: 26,
              itemStyle: { color: "#B45309" },
              data: globalBenchmarks.map((b) => b.sim.importLeakageEffectivePct),
            },
          ]
        : [
            {
              name: "Tekanan Daya Dukung (%)",
              type: "bar",
              barMaxWidth: 26,
              itemStyle: { color: "#E3120B" },
              data: globalBenchmarks.map(
                (b) => b.sim.carryingCapacityPressurePct
              ),
            },
            {
              name: "Efek Pengganda Lokal (×)",
              type: "bar",
              yAxisIndex: 1,
              barMaxWidth: 26,
              itemStyle: { color: "#006BA2" },
              data: globalBenchmarks.map((b) => b.sim.localMultiplier),
            },
          ],
    };
  }, [globalBenchmarks, globalMode]);

  return (
    <section
      id="tourism-events-simulator"
      className="glass-bento p-5 space-y-5 scroll-mt-28"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E6E2DA] pb-3.5">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#59554E]">
            <Compass className="h-3.5 w-3.5 text-[#146C43]" aria-hidden="true" />
            <span>Efek Pengganda Keynesian &amp; Kebocoran</span>
            <span aria-hidden="true">·</span>
            <span>Pajak Wisata Pigouvian</span>
            <span aria-hidden="true">·</span>
            <span>Biaya-Manfaat Mega-Event</span>
          </div>
          <h2 className="mt-1 font-serif text-xl font-bold leading-snug text-[#121212]">
            Simulator Ekonomi Pariwisata, Acara Besar &amp; Efek Pengganda
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-[#59554E] max-w-4xl">
            Hitung nilai tambah lokal bersih dari pariwisata dan acara besar setelah dikoreksi kebocoran impor, biaya lingkungan overtourism, tekanan harga sewa warga, serta risiko fasilitas terbengkalai pasca-event lintas studi kasus Indonesia dan global.
          </p>
        </div>

        <button
          type="button"
          onClick={handleReset}
          className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-[#D6D1C7] bg-white px-3 py-1.5 text-xs font-semibold text-[#121212] transition-colors duration-150 hover:border-[#006BA2] hover:text-[#006BA2]"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          Reset Basis Bali
        </button>
      </div>

      {/* Case Selector Strip */}
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="mr-1 text-[11px] font-semibold text-[#59554E]">
          Destinasi &amp; Benchmark:
        </span>
        {TOURISM_CASE_STUDIES.map((cs) => {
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
          title="Efek Pengganda Lokal"
          value={`${result.localMultiplier.toFixed(2)}×`}
          deltaText={`Kebocoran Efektif: ${result.importLeakageEffectivePct.toFixed(1)}%`}
          deltaTone={
            result.localMultiplier >= 1.52
              ? "positive"
              : result.localMultiplier >= 1.32
              ? "warning"
              : "negative"
          }
          meta={[
            `UMKM ${params.localSmeSharePct}%`,
            `Kerja ${result.localJobsThousand.toLocaleString("id-ID")} rb`,
          ]}
        />
        <KpiCard
          title="Nilai Tambah Bersih"
          value={`Rp ${result.netLocalValueAddedTrillionIdr.toFixed(1)} T`}
          deltaText={`Belanja Bruto: Rp ${result.grossSpendTrillionIdr.toFixed(1)} T`}
          deltaTone={
            result.netLocalValueAddedTrillionIdr >= 60
              ? "positive"
              : result.netLocalValueAddedTrillionIdr >= 20
              ? "neutral"
              : "negative"
          }
          meta={[
            `Wisatawan ${result.effectiveVisitorsMillion.toFixed(1)} jt`,
            `Pajak Rp ${result.tourismTaxRevenueTrillionIdr.toFixed(2)} T`,
          ]}
        />
        <KpiCard
          title="Tekanan Daya Dukung"
          value={`${result.carryingCapacityPressurePct.toFixed(1)}%`}
          deltaText={`Inflasi Sewa Warga: +${result.housingCrowdingOutPct.toFixed(1)}%`}
          deltaTone={
            result.carryingCapacityPressurePct <= 78
              ? "positive"
              : result.carryingCapacityPressurePct <= 100
              ? "warning"
              : "negative"
          }
          meta={[
            `Fiskal Event ${result.eventFiscalNetTrillionIdr >= 0 ? "+" : ""}Rp ${result.eventFiscalNetTrillionIdr.toFixed(2)} T`,
            `Utilisasi ${params.postEventUtilizationPct}%`,
          ]}
        />
        <KpiCard
          title="Status Ekonomi Destinasi"
          value={
            result.destinationStatus === "Wisata Berkualitas & Rantai Lokal Kuat"
              ? "Berkualitas & Kuat"
              : result.destinationStatus ===
                "Ekspansi Seimbang & Pengelolaan Aktif"
              ? "Seimbang & Aktif"
              : result.destinationStatus ===
                "Jebakan Mega-Event & Kebocoran Tinggi"
              ? "Risiko White Elephant"
              : "Overtourism"
          }
          deltaText={result.destinationStatus}
          deltaTone={statusTone(result.destinationStatus)}
          meta={[
            `Capex Rp ${params.megaEventCapexTrillionIdr.toFixed(1)} T`,
            `Tarif Rp ${params.tourismTaxPerVisitKIdr} rb`,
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
              Prasetel Strategi Pariwisata &amp; Mega-Event
            </div>
            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {TOURISM_PRESETS.map((preset) => (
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

          {/* Group 1: Permintaan Wisata & Rantai Pasok Lokal */}
          <div className="rounded-lg border border-[#D6D1C7] bg-white p-4 space-y-3">
            <div className="border-b border-[#EDE9E0] pb-2 text-xs font-semibold text-[#121212]">
              Belanja Wisatawan, Kebocoran &amp; Rantai Pasok Lokal
            </div>
            {DEMAND_LEAKAGE_SLIDERS.map((s) => (
              <div key={s.key} className="space-y-1">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <label
                    htmlFor={`tourism-${s.key}`}
                    className="font-medium text-[#121212]"
                  >
                    {s.label}
                  </label>
                  <span className="font-mono-tabular shrink-0 font-bold text-[#146C43]">
                    {params[s.key]} {s.unit}
                  </span>
                </div>
                <input
                  id={`tourism-${s.key}`}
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

          {/* Group 2: Daya Dukung, Pajak Wisata & Mega-Event */}
          <div className="rounded-lg border border-[#D6D1C7] bg-white p-4 space-y-3">
            <div className="border-b border-[#EDE9E0] pb-2 text-xs font-semibold text-[#121212]">
              Daya Dukung, Pajak Konservasi &amp; Investasi Mega-Event
            </div>
            {CAPACITY_EVENT_SLIDERS.map((s) => (
              <div key={s.key} className="space-y-1">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <label
                    htmlFor={`tourism-${s.key}`}
                    className="font-medium text-[#121212]"
                  >
                    {s.label}
                  </label>
                  <span className="font-mono-tabular shrink-0 font-bold text-[#B45309]">
                    {params[s.key]} {s.unit}
                  </span>
                </div>
                <input
                  id={`tourism-${s.key}`}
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
        </div>

        {/* RIGHT VISUAL STAGE */}
        <div className="space-y-4 lg:col-span-7">
          {/* Tab Switcher */}
          <div
            role="tablist"
            aria-label="Tab analisis simulator ekonomi pariwisata dan acara besar"
            className="flex items-center gap-1 overflow-x-auto rounded-md border border-[#D6D1C7] bg-[#FAF8F5] p-1"
          >
            {[
              {
                id: "dynamics" as const,
                label: "Dinamika 10 Thn & Segmen",
                icon: Compass,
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
                Diagnosis Destinasi ({activeCase.shortLabel})
              </span>
              <span
                className="font-mono-tabular font-bold"
                style={{ color: statusColor(result.destinationStatus) }}
              >
                {result.destinationStatus}
              </span>
            </div>
            <p className="text-xs leading-relaxed text-[#2C2A27]">
              {result.policySummary}
            </p>
          </div>

          {/* TAB 1: 10-YEAR DYNAMICS & 4 TOURISM SEGMENTS */}
          {activeTab === "dynamics" && (
            <div className="space-y-4">
              <ChartContainer
                title="Dinamika 10 Tahun — Nilai Tambah Lokal, Overtourism & Neraca Event"
                subtitle="Membandingkan pengelolaan pajak konservasi & rantai lokal melawan jalur tanpa batas daya dukung"
                option={timelineChartOption}
                height={265}
                rightSlot={
                  <div className="flex items-center gap-1 rounded border border-[#D6D1C7] bg-[#FAF8F5] p-0.5">
                    <button
                      type="button"
                      onClick={() => setTimelineMode("value_pressure")}
                      className={`whitespace-nowrap shrink-0 rounded px-2 py-1 text-[11px] font-medium transition-colors ${
                        timelineMode === "value_pressure"
                          ? "bg-[#121212] text-white"
                          : "text-[#3F3D39] hover:text-[#121212]"
                      }`}
                    >
                      Nilai &amp; Kapasitas
                    </button>
                    <button
                      type="button"
                      onClick={() => setTimelineMode("event_fiscal")}
                      className={`whitespace-nowrap shrink-0 rounded px-2 py-1 text-[11px] font-medium transition-colors ${
                        timelineMode === "event_fiscal"
                          ? "bg-[#121212] text-white"
                          : "text-[#3F3D39] hover:text-[#121212]"
                      }`}
                    >
                      Fiskal Mega-Event
                    </button>
                  </div>
                }
              />

              <ChartContainer
                title="Distribusi Belanja, Retensi Lokal & Kebocoran Lintas 4 Segmen Wisata"
                subtitle="Kuliner/UMKM dan Ekraf menahan nilai tambah lokal jauh lebih tinggi dibanding sektor padat impor"
                option={segmentsChartOption}
                height={260}
              />

              {/* 4-Segment Breakdown Table */}
              <div className="overflow-x-auto rounded-lg border border-[#D6D1C7] bg-white">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#E6E2DA] bg-[#FAF8F5] text-[11px] font-semibold text-[#59554E]">
                    <tr>
                      <th className="px-3 py-2">Segmen Pariwisata</th>
                      <th className="px-3 py-2 text-right">Tertahan Lokal</th>
                      <th className="px-3 py-2 text-right">Kebocoran</th>
                      <th className="px-3 py-2 text-right">Tenaga Kerja</th>
                      <th className="px-3 py-2">Fokus Kebijakan</th>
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
                        <td className="font-mono-tabular px-3 py-2 text-right font-bold text-[#146C43]">
                          Rp {seg.localRetainedTrillionIdr.toFixed(1)} T
                        </td>
                        <td className="font-mono-tabular px-3 py-2 text-right font-semibold text-[#E3120B]">
                          {seg.leakagePct.toFixed(1)}%
                        </td>
                        <td className="font-mono-tabular px-3 py-2 text-right font-semibold text-[#006BA2]">
                          {seg.jobsThousand.toLocaleString("id-ID")} rb
                        </td>
                        <td className="px-3 py-2 text-[11px] text-[#3F3D39]">
                          {seg.policyNote}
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
                title="Sensitivitas 1 — Kebocoran Impor (10%–75%) vs Efek Pengganda Lokal"
                subtitle="Rantai pasok UMKM yang kuat melipatgandakan dampak belanja wisatawan di daerah dibanding enklave impor"
                option={leakageSweepOption}
                height={250}
              />

              <ChartContainer
                title="Sensitivitas 2 — Pajak Wisata Pigouvian (Rp 0–300 rb/kunjungan)"
                subtitle="Pungutan konservasi menurunkan tekanan daya dukung overtourism sekaligus menghimpun dana perlindungan lingkungan"
                option={taxSweepOption}
                height={245}
              />

              <ChartContainer
                title="Sensitivitas 3 — Belanja Modal Mega-Event (Rp 0–25 T) & Risiko White Elephant"
                subtitle="Utilisasi pasca-acara yang rendah mengubah investasi besar menjadi beban defisit fiskal tahunan"
                option={megaEventSweepOption}
                height={245}
              />
            </div>
          )}

          {/* TAB 3: INDONESIA & GLOBAL CASE STUDIES */}
          {activeTab === "cases" && (
            <div className="space-y-4">
              <ChartContainer
                title="Perbandingan Lintas Destinasi — Bali, Mandalika & Bajo/Jogja vs Jepang, Venesia & Olimpiade"
                subtitle="Bandingkan nilai tambah lokal bersih, kebocoran impor, tekanan daya dukung, dan efek pengganda Keynesian"
                option={globalBenchmarkOption}
                height={265}
                rightSlot={
                  <div className="flex items-center gap-1 rounded border border-[#D6D1C7] bg-[#FAF8F5] p-0.5">
                    <button
                      type="button"
                      onClick={() => setGlobalMode("value_leakage")}
                      className={`whitespace-nowrap shrink-0 rounded px-2 py-1 text-[11px] font-medium transition-colors ${
                        globalMode === "value_leakage"
                          ? "bg-[#121212] text-white"
                          : "text-[#3F3D39] hover:text-[#121212]"
                      }`}
                    >
                      Nilai vs Kebocoran
                    </button>
                    <button
                      type="button"
                      onClick={() => setGlobalMode("capacity_multiplier")}
                      className={`whitespace-nowrap shrink-0 rounded px-2 py-1 text-[11px] font-medium transition-colors ${
                        globalMode === "capacity_multiplier"
                          ? "bg-[#121212] text-white"
                          : "text-[#3F3D39] hover:text-[#121212]"
                      }`}
                    >
                      Kapasitas vs Multiplier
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
                      <span>Multiplier: {sim.localMultiplier.toFixed(2)}×</span>
                      <span>
                        Bersih: Rp {sim.netLocalValueAddedTrillionIdr.toFixed(1)} T
                      </span>
                      <span>Daya Dukung: {sim.carryingCapacityPressurePct.toFixed(0)}%</span>
                      <span>Bocor: {sim.importLeakageEffectivePct.toFixed(0)}%</span>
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
                      Simpan Skenario Pariwisata &amp; Event (Maks. 6 Slot)
                    </h3>
                    <p className="text-[11px] text-[#59554E]">
                      Simpan kombinasi kunjungan, kebocoran impor, pajak wisata, dan investasi mega-event di browser lokal.
                    </p>
                  </div>
                  {savedScenarios.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setSavedScenarios(clearTourismScenarios());
                        setStatusNotice({
                          text: "Semua skenario pariwisata & event tersimpan telah dihapus.",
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
                    placeholder="Contoh: Bali Pajak 200 rb + UMKM 75% + Capex 3 T"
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
                  Belum ada skenario pariwisata &amp; acara besar tersimpan. Sesuaikan slider di kiri lalu simpan skenario Anda di sini.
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
                              {sc.caseLabel} · {sc.destinationStatus}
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
                                setSavedScenarios(deleteTourismScenario(sc.id))
                              }
                              className="rounded border border-[#D6D1C7] bg-white p-1 text-[#59554E] hover:border-[#B91C1C] hover:text-[#B91C1C]"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </div>

                        <div className="font-mono-tabular flex flex-wrap items-center gap-3 text-[11px] text-[#3F3D39]">
                          <span>Mult: {sc.localMultiplier.toFixed(2)}×</span>
                          <span>
                            Bersih: Rp {sc.netLocalValueAddedTrillionIdr.toFixed(1)} T
                          </span>
                          <span>
                            Kapasitas: {sc.carryingCapacityPressurePct.toFixed(0)}%
                          </span>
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
                          <th className="px-3 py-2 text-right">Multiplier</th>
                          <th className="px-3 py-2 text-right">Nilai Bersih</th>
                          <th className="px-3 py-2 text-right">Daya Dukung</th>
                          <th className="px-3 py-2 text-right">Fiskal Event</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EDE9E0]">
                        {savedScenarios.map((sc) => (
                          <tr key={`tbl-${sc.id}`}>
                            <td className="px-3 py-2 font-semibold text-[#121212]">
                              {sc.name}
                            </td>
                            <td className="font-mono-tabular px-3 py-2 text-right font-semibold text-[#006BA2]">
                              {sc.localMultiplier.toFixed(2)}×
                            </td>
                            <td className="font-mono-tabular px-3 py-2 text-right font-bold text-[#146C43]">
                              Rp {sc.netLocalValueAddedTrillionIdr.toFixed(1)} T
                            </td>
                            <td className="font-mono-tabular px-3 py-2 text-right text-[#B45309]">
                              {sc.carryingCapacityPressurePct.toFixed(1)}%
                            </td>
                            <td className="font-mono-tabular px-3 py-2 text-right font-semibold text-[#E3120B]">
                              {sc.eventFiscalNetTrillionIdr >= 0 ? "+" : ""}
                              Rp {sc.eventFiscalNetTrillionIdr.toFixed(2)} T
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
