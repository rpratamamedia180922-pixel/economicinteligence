import { useMemo, useState } from "react";
import * as echarts from "echarts";
import {
  Bookmark,
  Globe,
  HeartPulse,
  RotateCcw,
  Save,
  Sliders,
  Trash2,
  TrendingUp,
} from "lucide-react";
import { ChartContainer, TERMINAL_CHART_BASE } from "./ChartContainer";
import { KpiCard } from "./UiPrimitives";
import {
  DEFAULT_HEALTH_PARAMS,
  HEALTH_CASE_STUDIES,
  HEALTH_PRESETS,
  HealthCaseStudy,
  HealthPandemicParams,
  HealthSystemStatus,
  SavedHealthScenario,
  buildCollectionSpiralSweep,
  buildCopaymentTradeoffSweep,
  buildPreventiveBurdenSweep,
  clearHealthScenarios,
  deleteHealthScenario,
  loadSavedHealthScenarios,
  runHealthPandemicSimulation,
  saveHealthScenario,
} from "../engines/healthPandemicEngine";

type HealthTab = "dynamics" | "sensitivity" | "cases" | "scenarios";
type TimelineMode = "claim_reserve" | "productivity";
type GlobalMode = "claim_coverage" | "oop_productivity";

function statusColor(status: HealthSystemStatus): string {
  if (status === "JKN Berkelanjutan & Proteksi Semesta") return "#146C43";
  if (status === "Keseimbangan Aktuarial Terjaga") return "#006BA2";
  if (status === "Tekanan Pandemi & Defisit Klaim") return "#B45309";
  return "#E3120B";
}

function statusTone(
  status: HealthSystemStatus
): "positive" | "negative" | "warning" | "neutral" {
  if (status === "JKN Berkelanjutan & Proteksi Semesta") return "positive";
  if (status === "Keseimbangan Aktuarial Terjaga") return "neutral";
  if (status === "Tekanan Pandemi & Defisit Klaim") return "warning";
  return "negative";
}

interface SliderSpec {
  key: keyof HealthPandemicParams;
  label: string;
  min: number;
  max: number;
  step: number;
  unit: string;
  hint: string;
}

const POOL_GOVERNANCE_SLIDERS: SliderSpec[] = [
  {
    key: "universalCoverageRate",
    label: "Cakupan Kepesertaan Aktif (UHC)",
    min: 40,
    max: 99,
    step: 1,
    unit: "%",
    hint: "Proporsi penduduk terlindungi aktif dalam satu pool asuransi nasional.",
  },
  {
    key: "informalActiveCollection",
    label: "Kolektibilitas Iuran Sektor Informal",
    min: 25,
    max: 95,
    step: 1,
    unit: "%",
    hint: "Tingkat kepatuhan bayar peserta mandiri PBPU (kunci menekan seleksi merugikan).",
  },
  {
    key: "pbiFiscalSubsidyPct",
    label: "Porsi Subsidi Premi PBI (APBN/APBD)",
    min: 10,
    max: 65,
    step: 1,
    unit: "%",
    hint: "Porsi kelompok miskin/rentan yang iurannya dibayar penuh oleh anggaran publik.",
  },
  {
    key: "providerProspectiveShare",
    label: "Pembayaran Prospektif (INA-CBGs)",
    min: 20,
    max: 95,
    step: 1,
    unit: "%",
    hint: "Porsi tarif paket/kapitasi tetap dibanding pembayaran berbasis volume (fee-for-service).",
  },
  {
    key: "digitalClaimAudit",
    label: "Audit Klaim Digital & Anti-Fraud",
    min: 15,
    max: 95,
    step: 1,
    unit: "poin",
    hint: "Deteksi otomatis klaim berulang, upcoding RS, dan pemborosan resep.",
  },
];

const PREVENTION_SHOCK_SLIDERS: SliderSpec[] = [
  {
    key: "preventivePrimaryShare",
    label: "Belanja Preventif & Gatekeeping FKTP",
    min: 10,
    max: 55,
    step: 1,
    unit: "%",
    hint: "Alokasi puskesmas/klinik primer untuk skrining dini diabetes, hipertensi & imunisasi.",
  },
  {
    key: "copaymentShare",
    label: "Urun Biaya Pasien Non-PBI (Copay)",
    min: 0,
    max: 35,
    step: 1,
    unit: "%",
    hint: "Menekan utilisasi berlebih (moral hazard), namun berisiko membebani pasien.",
  },
  {
    key: "hospitalBedCapacityIdx",
    label: "Kapasitas RS, Dokter & Standar KRIS",
    min: 25,
    max: 95,
    step: 1,
    unit: "poin",
    hint: "Ketersediaan tempat tidur standar, ICU, dan tenaga medis antardaerah.",
  },
  {
    key: "pandemicShockSeverity",
    label: "Intensitas Guncangan Pandemi / Wabah",
    min: 0,
    max: 80,
    step: 2,
    unit: "poin",
    hint: "Lonjakan rawat inap mendadak dan hari kerja hilang akibat wabah menular.",
  },
  {
    key: "medicalInflationRate",
    label: "Inflasi Biaya Medis & Farmasi",
    min: 2,
    max: 14,
    step: 0.5,
    unit: "%/thn",
    hint: "Kenaikan harga alat kesehatan, obat impor, dan teknologi diagnostik.",
  },
];

export function HealthPandemicSimulator() {
  const [activeTab, setActiveTab] = useState<HealthTab>("dynamics");
  const [selectedCaseId, setSelectedCaseId] = useState<string>(
    HEALTH_CASE_STUDIES[0].id
  );
  const [params, setParams] = useState<HealthPandemicParams>({
    ...DEFAULT_HEALTH_PARAMS,
  });
  const [timelineMode, setTimelineMode] =
    useState<TimelineMode>("claim_reserve");
  const [globalMode, setGlobalMode] = useState<GlobalMode>("claim_coverage");
  const [savedScenarios, setSavedScenarios] = useState<SavedHealthScenario[]>(
    () => loadSavedHealthScenarios()
  );
  const [scenarioName, setScenarioName] = useState<string>("");
  const [statusNotice, setStatusNotice] = useState<{
    text: string;
    tone: "info" | "warn";
  } | null>(null);

  const activeCase =
    HEALTH_CASE_STUDIES.find((c) => c.id === selectedCaseId) ??
    HEALTH_CASE_STUDIES[0];

  const result = useMemo(
    () => runHealthPandemicSimulation(params),
    [params]
  );

  const collectionSweep = useMemo(
    () =>
      activeTab === "sensitivity" ? buildCollectionSpiralSweep(params) : [],
    [activeTab, params]
  );

  const preventiveSweep = useMemo(
    () =>
      activeTab === "sensitivity" ? buildPreventiveBurdenSweep(params) : [],
    [activeTab, params]
  );

  const copaySweep = useMemo(
    () =>
      activeTab === "sensitivity" ? buildCopaymentTradeoffSweep(params) : [],
    [activeTab, params]
  );

  const globalBenchmarks = useMemo(() => {
    return HEALTH_CASE_STUDIES.map((cs) => ({
      cs,
      sim: runHealthPandemicSimulation(cs.defaultParams),
    }));
  }, []);

  const handleSelectCase = (id: string) => {
    const next = HEALTH_CASE_STUDIES.find((c) => c.id === id);
    if (!next) return;
    setSelectedCaseId(id);
    setParams({ ...next.defaultParams });
    setStatusNotice({
      text: `Studi kasus ${next.shortLabel} dimuat (${next.categoryTag}).`,
      tone: "info",
    });
  };

  const handleApplyPreset = (presetId: string) => {
    const preset = HEALTH_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setParams({ ...preset.params });
    setStatusNotice({
      text: `Prasetel "${preset.label}" diterapkan ke simulasi ekonomi kesehatan.`,
      tone: "info",
    });
  };

  const handleReset = () => {
    setSelectedCaseId(HEALTH_CASE_STUDIES[0].id);
    setParams({ ...DEFAULT_HEALTH_PARAMS });
    setStatusNotice({
      text: "Parameter dikembalikan ke basis JKN-BPJS & Transisi KRIS Indonesia.",
      tone: "info",
    });
  };

  const handleLoadCase = (cs: HealthCaseStudy) => {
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
    const next = saveHealthScenario(trimmed, activeCase, params, result);
    setSavedScenarios(next);
    setScenarioName("");
    setStatusNotice({
      text: `Skenario "${trimmed}" tersimpan (${next.length}/6 slot terisi).`,
      tone: "info",
    });
  };

  const handleLoadScenario = (sc: SavedHealthScenario) => {
    setSelectedCaseId(sc.caseId);
    setParams({ ...sc.params });
    setActiveTab("dynamics");
    setStatusNotice({
      text: `Skenario "${sc.name}" dimuat kembali ke simulator.`,
      tone: "info",
    });
  };

  // Tab 1 Chart A: 12-Year Claim Ratio & Health Capital Productivity
  const timelineChartOption = useMemo<echarts.EChartsCoreOption>(() => {
    const labels = result.timeline.map((t) => t.label);
    const isClaim = timelineMode === "claim_reserve";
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
      yAxis: isClaim
        ? [
            {
              type: "value",
              name: "Rasio Klaim (%)",
              nameTextStyle: { color: "#59554E", fontSize: 10 },
              splitLine: { lineStyle: { color: "#EDE9E0" } },
              axisLabel: { color: "#59554E", fontSize: 11 },
            },
            {
              type: "value",
              name: "Cadangan (Bln)",
              nameTextStyle: { color: "#146C43", fontSize: 10 },
              splitLine: { show: false },
              axisLabel: { color: "#146C43", fontSize: 11 },
            },
          ]
        : [
            {
              type: "value",
              name: "Produktivitas Kerja",
              nameTextStyle: { color: "#59554E", fontSize: 10 },
              splitLine: { lineStyle: { color: "#EDE9E0" } },
              axisLabel: { color: "#59554E", fontSize: 11 },
            },
          ],
      series: isClaim
        ? [
            {
              name: "Rasio Klaim Aktif (%)",
              type: "line",
              smooth: true,
              lineStyle: { width: 2.5, color: "#006BA2" },
              itemStyle: { color: "#006BA2" },
              data: result.timeline.map((t) => t.claimRatioPct),
            },
            {
              name: "Jalur Kuratif Tanpa Preventif (%)",
              type: "line",
              smooth: true,
              lineStyle: { width: 2, type: "dashed", color: "#E3120B" },
              itemStyle: { color: "#E3120B" },
              data: result.timeline.map((t) => t.curativeOnlyClaimRatioPct),
            },
            {
              name: "Cadangan DJS (Bulan Klaim)",
              type: "bar",
              yAxisIndex: 1,
              barMaxWidth: 18,
              itemStyle: { color: "rgba(20, 108, 67, 0.3)" },
              data: result.timeline.map((t) => t.reserveMonths),
            },
          ]
        : [
            {
              name: "Produktivitas Modal Kesehatan Grossman",
              type: "line",
              smooth: true,
              lineStyle: { width: 2.5, color: "#146C43" },
              itemStyle: { color: "#146C43" },
              areaStyle: { color: "rgba(20, 108, 67, 0.09)" },
              data: result.timeline.map((t) => t.healthyProductivityIdx),
            },
            {
              name: "Baseline Tanpa Preventif",
              type: "line",
              smooth: true,
              lineStyle: { width: 2, type: "dashed", color: "#66625A" },
              itemStyle: { color: "#66625A" },
              data: result.timeline.map((t) => t.curativeOnlyProductivityIdx),
            },
          ],
    };
  }, [result.timeline, timelineMode]);

  // Tab 1 Chart B: Contribution vs Claim across 4 Participant Segments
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
      grid: { top: 38, left: 48, right: 20, bottom: 24, containLabel: true },
      xAxis: {
        type: "category",
        data: labels,
        axisLine: { lineStyle: { color: "#D6D1C7" } },
        axisLabel: { color: "#59554E", fontSize: 10.5 },
      },
      yAxis: {
        type: "value",
        name: "Indeks (Basis Iuran = 100)",
        nameTextStyle: { color: "#59554E", fontSize: 10 },
        splitLine: { lineStyle: { color: "#EDE9E0" } },
        axisLabel: { color: "#59554E", fontSize: 11 },
      },
      series: [
        {
          name: "Kontribusi Iuran Efektif",
          type: "bar",
          barMaxWidth: 28,
          itemStyle: { color: "#006BA2" },
          data: result.segments.map((s) => s.contributionIdx),
        },
        {
          name: "Beban Klaim Medis",
          type: "bar",
          barMaxWidth: 28,
          itemStyle: { color: "#E3120B" },
          data: result.segments.map((s) => s.claimCostIdx),
        },
      ],
    };
  }, [result.segments]);

  // Tab 2 Chart A: Akerlof Adverse Selection Death-Spiral Sweep
  const collectionSweepOption = useMemo<echarts.EChartsCoreOption>(() => {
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
        data: collectionSweep.map((d) => `${d.informalActiveCollection}%`),
        axisLine: { lineStyle: { color: "#D6D1C7" } },
        axisLabel: { color: "#59554E", fontSize: 11 },
      },
      yAxis: [
        {
          type: "value",
          name: "Rasio Klaim (%)",
          nameTextStyle: { color: "#E3120B", fontSize: 10 },
          splitLine: { lineStyle: { color: "#EDE9E0" } },
          axisLabel: { color: "#E3120B", fontSize: 11 },
        },
        {
          type: "value",
          name: "Saldo DJS (Rp T)",
          nameTextStyle: { color: "#146C43", fontSize: 10 },
          splitLine: { show: false },
          axisLabel: { color: "#146C43", fontSize: 11 },
        },
      ],
      series: [
        {
          name: "Rasio Klaim Aktuarial (%)",
          type: "line",
          smooth: true,
          lineStyle: { width: 2.5, color: "#E3120B" },
          itemStyle: { color: "#E3120B" },
          data: collectionSweep.map((d) => d.claimRatioPct),
        },
        {
          name: "Surplus / Defisit DJS (Rp T/thn)",
          type: "bar",
          yAxisIndex: 1,
          barMaxWidth: 20,
          itemStyle: { color: "rgba(20, 108, 67, 0.35)" },
          data: collectionSweep.map((d) => d.djsNetBalanceTrillionIdr),
        },
      ],
    };
  }, [collectionSweep]);

  // Tab 2 Chart B: Preventive Primary Share vs Catastrophic Burden & Labor Productivity
  const preventiveSweepOption = useMemo<echarts.EChartsCoreOption>(() => {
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
        data: preventiveSweep.map((d) => `${d.preventivePrimaryShare}%`),
        axisLine: { lineStyle: { color: "#D6D1C7" } },
        axisLabel: { color: "#59554E", fontSize: 11 },
      },
      yAxis: {
        type: "value",
        name: "Indeks (0–100)",
        nameTextStyle: { color: "#59554E", fontSize: 10 },
        splitLine: { lineStyle: { color: "#EDE9E0" } },
        axisLabel: { color: "#59554E", fontSize: 11 },
      },
      series: [
        {
          name: "Beban Penyakit Katastropik",
          type: "line",
          smooth: true,
          lineStyle: { width: 2.5, color: "#B45309" },
          itemStyle: { color: "#B45309" },
          data: preventiveSweep.map((d) => d.catastrophicCaseBurdenIdx),
        },
        {
          name: "Produktivitas Tenaga Kerja Sehat",
          type: "line",
          smooth: true,
          lineStyle: { width: 2.5, color: "#146C43" },
          itemStyle: { color: "#146C43" },
          data: preventiveSweep.map((d) => d.healthyProductivityIdx),
        },
      ],
    };
  }, [preventiveSweep]);

  // Tab 2 Chart C: Arrow Moral Hazard vs Catastrophic OOP Trade-off
  const copaySweepOption = useMemo<echarts.EChartsCoreOption>(() => {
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
        data: copaySweep.map((d) => `${d.copaymentShare}%`),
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
          name: "Utilisasi Berlebih / Moral Hazard (%)",
          type: "line",
          smooth: true,
          lineStyle: { width: 2.5, color: "#006BA2" },
          itemStyle: { color: "#006BA2" },
          data: copaySweep.map((d) => d.excessUtilizationPct),
        },
        {
          name: "Risiko Belanja Katastropik OOP (%)",
          type: "line",
          smooth: true,
          lineStyle: { width: 2.5, color: "#E3120B" },
          itemStyle: { color: "#E3120B" },
          data: copaySweep.map((d) => d.catastrophicOopPct),
        },
      ],
    };
  }, [copaySweep]);

  // Tab 3 Chart: Indonesia & Global Benchmarks
  const globalBenchmarkOption = useMemo<echarts.EChartsCoreOption>(() => {
    const labels = globalBenchmarks.map((b) => b.cs.shortLabel);
    const isClaimCov = globalMode === "claim_coverage";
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
        name: isClaimCov ? "Persentase (%)" : "OOP (%) / Skor",
        nameTextStyle: { color: "#59554E", fontSize: 10 },
        splitLine: { lineStyle: { color: "#EDE9E0" } },
        axisLabel: { color: "#59554E", fontSize: 11 },
      },
      series: isClaimCov
        ? [
            {
              name: "Rasio Klaim Aktuarial (%)",
              type: "bar",
              barMaxWidth: 26,
              itemStyle: { color: "#E3120B" },
              data: globalBenchmarks.map((b) => b.sim.claimRatioPct),
            },
            {
              name: "Cakupan Kepesertaan Aktif (%)",
              type: "bar",
              barMaxWidth: 26,
              itemStyle: { color: "#006BA2" },
              data: globalBenchmarks.map(
                (b) => b.cs.defaultParams.universalCoverageRate
              ),
            },
          ]
        : [
            {
              name: "Risiko Katastropik OOP (%)",
              type: "bar",
              barMaxWidth: 26,
              itemStyle: { color: "#B45309" },
              data: globalBenchmarks.map((b) => b.sim.catastrophicOopPct),
            },
            {
              name: "Produktivitas Pekerja Sehat (0–100)",
              type: "bar",
              barMaxWidth: 26,
              itemStyle: { color: "#146C43" },
              data: globalBenchmarks.map((b) => b.sim.healthyProductivityIdx),
            },
          ],
    };
  }, [globalBenchmarks, globalMode]);

  return (
    <section
      id="health-pandemic-simulator"
      className="glass-bento p-5 space-y-5 scroll-mt-28"
    >
      {/* Header & Case Strip */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E6E2DA] pb-3.5">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#59554E]">
            <HeartPulse className="h-3.5 w-3.5 text-[#E3120B]" aria-hidden="true" />
            <span>Seleksi Merugikan Akerlof</span>
            <span aria-hidden="true">·</span>
            <span>Bahaya Moral Arrow</span>
            <span aria-hidden="true">·</span>
            <span>Modal Kesehatan Grossman &amp; JKN</span>
          </div>
          <h2 className="mt-1 font-serif text-xl font-bold leading-snug text-[#121212]">
            Simulator Ekonomi Kesehatan, Asuransi JKN &amp; Risiko Pandemi
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-[#59554E] max-w-4xl">
            Evaluasi keberlanjutan aktuaria BPJS Kesehatan (JKN), efek seleksi merugikan peserta informal, pertukaran antara urun biaya dengan beban katastropik pasien, dan penghematan jangka panjang dari layanan primer preventif FKTP.
          </p>
        </div>

        <button
          type="button"
          onClick={handleReset}
          className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-[#D6D1C7] bg-white px-3 py-1.5 text-xs font-semibold text-[#121212] transition-colors duration-150 hover:border-[#E3120B] hover:text-[#E3120B]"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          Reset Basis JKN &amp; KRIS
        </button>
      </div>

      {/* Case Selector Strip */}
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="mr-1 text-[11px] font-semibold text-[#59554E]">
          Sistem &amp; Benchmark:
        </span>
        {HEALTH_CASE_STUDIES.map((cs) => {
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
          title="Rasio Klaim Dana Jaminan"
          value={`${result.claimRatioPct.toFixed(1)}%`}
          deltaText={`Beban Seleksi: +${result.adverseSelectionDragPct.toFixed(1)}%`}
          deltaTone={
            result.claimRatioPct <= 97.5
              ? "positive"
              : result.claimRatioPct <= 103
              ? "warning"
              : "negative"
          }
          meta={[
            `Moral Hazard ${result.excessUtilizationPct.toFixed(1)}%`,
            `Audit ${params.digitalClaimAudit} pt`,
          ]}
        />
        <KpiCard
          title="Neraca Surplus/Defisit DJS"
          value={`${result.djsNetBalanceTrillionIdr >= 0 ? "+" : "-"}Rp ${Math.abs(result.djsNetBalanceTrillionIdr).toFixed(1)} T`}
          deltaText={`Cadangan: ${result.reserveMonths.toFixed(1)} bln`}
          deltaTone={
            result.djsNetBalanceTrillionIdr >= 0
              ? "positive"
              : result.djsNetBalanceTrillionIdr >= -10
              ? "warning"
              : "negative"
          }
          meta={[
            `UHC ${params.universalCoverageRate}%`,
            `PBPU Aktif ${params.informalActiveCollection}%`,
          ]}
        />
        <KpiCard
          title="Risiko Katastropik OOP"
          value={`${result.catastrophicOopPct.toFixed(1)}% RT`}
          deltaText={`Katastropik Penyakit: ${result.catastrophicCaseBurdenIdx.toFixed(0)}/100`}
          deltaTone={
            result.catastrophicOopPct <= 8.5
              ? "positive"
              : result.catastrophicOopPct <= 14
              ? "warning"
              : "negative"
          }
          meta={[
            `Urun Biaya ${params.copaymentShare}%`,
            `PBI ${params.pbiFiscalSubsidyPct}%`,
          ]}
        />
        <KpiCard
          title="Ketahanan Kesehatan & Pandemi"
          value={`${result.healthyProductivityIdx.toFixed(0)} / 100`}
          deltaText={result.healthSystemStatus}
          deltaTone={statusTone(result.healthSystemStatus)}
          meta={[
            `Preventif ${params.preventivePrimaryShare}%`,
            `Pandemi ${params.pandemicShockSeverity} pt`,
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
              <Sliders className="h-3.5 w-3.5 text-[#E3120B]" aria-hidden="true" />
              Prasetel Kebijakan JKN &amp; Pandemi
            </div>
            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {HEALTH_PRESETS.map((preset) => (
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

          {/* Group 1: Kepesertaan, Kolektibilitas & Pembayaran */}
          <div className="rounded-lg border border-[#D6D1C7] bg-white p-4 space-y-3">
            <div className="border-b border-[#EDE9E0] pb-2 text-xs font-semibold text-[#121212]">
              Kepesertaan JKN, Seleksi &amp; Audit Klaim
            </div>
            {POOL_GOVERNANCE_SLIDERS.map((s) => (
              <div key={s.key} className="space-y-1">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <label
                    htmlFor={`health-${s.key}`}
                    className="font-medium text-[#121212]"
                  >
                    {s.label}
                  </label>
                  <span className="font-mono-tabular shrink-0 font-bold text-[#006BA2]">
                    {params[s.key]} {s.unit}
                  </span>
                </div>
                <input
                  id={`health-${s.key}`}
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

          {/* Group 2: Preventif FKTP, KRIS & Guncangan Pandemi */}
          <div className="rounded-lg border border-[#D6D1C7] bg-white p-4 space-y-3">
            <div className="border-b border-[#EDE9E0] pb-2 text-xs font-semibold text-[#121212]">
              Layanan Primer, Kapasitas &amp; Risiko Pandemi
            </div>
            {PREVENTION_SHOCK_SLIDERS.map((s) => (
              <div key={s.key} className="space-y-1">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <label
                    htmlFor={`health-${s.key}`}
                    className="font-medium text-[#121212]"
                  >
                    {s.label}
                  </label>
                  <span className="font-mono-tabular shrink-0 font-bold text-[#E3120B]">
                    {params[s.key]} {s.unit}
                  </span>
                </div>
                <input
                  id={`health-${s.key}`}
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

        {/* RIGHT VISUAL STAGE */}
        <div className="space-y-4 lg:col-span-7">
          {/* Tab Switcher */}
          <div
            role="tablist"
            aria-label="Tab analisis simulator kesehatan dan JKN"
            className="flex items-center gap-1 overflow-x-auto rounded-md border border-[#D6D1C7] bg-[#FAF8F5] p-1"
          >
            {[
              { id: "dynamics" as const, label: "Dinamika 12 Thn & Segmen", icon: HeartPulse },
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
                Diagnosis Sistem Kesehatan ({activeCase.shortLabel})
              </span>
              <span
                className="font-mono-tabular font-bold"
                style={{ color: statusColor(result.healthSystemStatus) }}
              >
                {result.healthSystemStatus}
              </span>
            </div>
            <p className="text-xs leading-relaxed text-[#2C2A27]">
              {result.policySummary}
            </p>
          </div>

          {/* TAB 1: 12-YEAR DYNAMICS & 4 RISK SEGMENTS */}
          {activeTab === "dynamics" && (
            <div className="space-y-4">
              <ChartContainer
                title="Dinamika 12 Tahun — Rasio Klaim, Cadangan DJS & Modal Kesehatan"
                subtitle="Membandingkan jalur reformasi layanan primer FKTP melawan skenario kuratif tanpa pencegahan"
                option={timelineChartOption}
                height={265}
                rightSlot={
                  <div className="flex items-center gap-1 rounded border border-[#D6D1C7] bg-[#FAF8F5] p-0.5">
                    <button
                      type="button"
                      onClick={() => setTimelineMode("claim_reserve")}
                      className={`whitespace-nowrap shrink-0 rounded px-2 py-1 text-[11px] font-medium transition-colors ${
                        timelineMode === "claim_reserve"
                          ? "bg-[#121212] text-white"
                          : "text-[#3F3D39] hover:text-[#121212]"
                      }`}
                    >
                      Klaim &amp; Cadangan
                    </button>
                    <button
                      type="button"
                      onClick={() => setTimelineMode("productivity")}
                      className={`whitespace-nowrap shrink-0 rounded px-2 py-1 text-[11px] font-medium transition-colors ${
                        timelineMode === "productivity"
                          ? "bg-[#121212] text-white"
                          : "text-[#3F3D39] hover:text-[#121212]"
                      }`}
                    >
                      Produktivitas Kerja
                    </button>
                  </div>
                }
              />

              <ChartContainer
                title="Neraca Iuran vs Beban Klaim Lintas 4 Segmen Risiko"
                subtitle="Menyoroti subsidi silang pekerja formal (PPU) terhadap risiko seleksi merugikan sektor mandiri (PBPU)"
                option={segmentsChartOption}
                height={260}
              />

              {/* 4-Segment Risk Table */}
              <div className="overflow-x-auto rounded-lg border border-[#D6D1C7] bg-white">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#E6E2DA] bg-[#FAF8F5] text-[11px] font-semibold text-[#59554E]">
                    <tr>
                      <th className="px-3 py-2">Segmen Peserta</th>
                      <th className="px-3 py-2 text-right">Indeks Iuran</th>
                      <th className="px-3 py-2 text-right">Indeks Klaim</th>
                      <th className="px-3 py-2 text-right">Rasio Klaim</th>
                      <th className="px-3 py-2">Karakteristik Risiko</th>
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
                        <td className="font-mono-tabular px-3 py-2 text-right text-[#006BA2]">
                          {seg.contributionIdx.toFixed(1)}
                        </td>
                        <td className="font-mono-tabular px-3 py-2 text-right text-[#E3120B]">
                          {seg.claimCostIdx.toFixed(1)}
                        </td>
                        <td className="font-mono-tabular px-3 py-2 text-right font-bold text-[#121212]">
                          {seg.segmentClaimRatioPct.toFixed(1)}%
                        </td>
                        <td className="px-3 py-2 text-[11px] text-[#3F3D39]">
                          {seg.riskNote}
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
                title="Sensitivitas 1 — Spiral Seleksi Merugikan Akerlof (Kolektibilitas Informal 25%–95%)"
                subtitle="Ketika kolektibilitas PBPU melemah, peserta berisiko tinggi mendominasi klaim dan mendorong defisit DJS"
                option={collectionSweepOption}
                height={250}
              />

              <ChartContainer
                title="Sensitivitas 2 — Pangsa Belanja Preventif FKTP (10%–55%)"
                subtitle="Meningkatkan layanan primer menekan klaim penyakit katastropik sekaligus mengangkat produktivitas tenaga kerja"
                option={preventiveSweepOption}
                height={240}
              />

              <ChartContainer
                title="Sensitivitas 3 — Pertukaran Urun Biaya Arrow (0%–35%)"
                subtitle="Cost-sharing menekan utilisasi berlebih (moral hazard), namun meningkatkan kerentanan belanja katastropik keluarga"
                option={copaySweepOption}
                height={240}
              />
            </div>
          )}

          {/* TAB 3: INDONESIA & GLOBAL CASE STUDIES */}
          {activeTab === "cases" && (
            <div className="space-y-4">
              <ChartContainer
                title="Perbandingan Lintas Negara — JKN Indonesia vs Thailand, Jepang, Jerman & AS"
                subtitle="Bandingkan rasio klaim aktuaria, cakupan aktif semesta, beban OOP pasien, dan produktivitas modal kesehatan"
                option={globalBenchmarkOption}
                height={265}
                rightSlot={
                  <div className="flex items-center gap-1 rounded border border-[#D6D1C7] bg-[#FAF8F5] p-0.5">
                    <button
                      type="button"
                      onClick={() => setGlobalMode("claim_coverage")}
                      className={`whitespace-nowrap shrink-0 rounded px-2 py-1 text-[11px] font-medium transition-colors ${
                        globalMode === "claim_coverage"
                          ? "bg-[#121212] text-white"
                          : "text-[#3F3D39] hover:text-[#121212]"
                      }`}
                    >
                      Klaim vs UHC
                    </button>
                    <button
                      type="button"
                      onClick={() => setGlobalMode("oop_productivity")}
                      className={`whitespace-nowrap shrink-0 rounded px-2 py-1 text-[11px] font-medium transition-colors ${
                        globalMode === "oop_productivity"
                          ? "bg-[#121212] text-white"
                          : "text-[#3F3D39] hover:text-[#121212]"
                      }`}
                    >
                      OOP vs Produktivitas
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
                    <div className="border-t border-[#EDE9E0] pt-1.5 text-[11px] leading-relaxed text-[#59554E]">
                      <strong className="text-[#121212]">Pelajaran Struktural:</strong>{" "}
                      {cs.structuralLesson}
                    </div>
                    <div className="font-mono-tabular flex flex-wrap items-center gap-3 border-t border-[#EDE9E0] pt-2 text-[11px] text-[#3F3D39]">
                      <span>Klaim: {sim.claimRatioPct.toFixed(1)}%</span>
                      <span>OOP: {sim.catastrophicOopPct.toFixed(1)}%</span>
                      <span>Kerja: {sim.healthyProductivityIdx.toFixed(0)}</span>
                      <span>Cadangan: {sim.reserveMonths.toFixed(1)} bln</span>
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
                      Simpan Skenario Kebijakan JKN (Maks. 6 Slot)
                    </h3>
                    <p className="text-[11px] text-[#59554E]">
                      Simpan kombinasi iuran PBPU, belanja preventif FKTP, dan ketahanan pandemi di browser lokal.
                    </p>
                  </div>
                  {savedScenarios.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setSavedScenarios(clearHealthScenarios());
                        setStatusNotice({
                          text: "Semua skenario kesehatan tersimpan telah dihapus.",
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
                    placeholder="Contoh: JKN Preventif 40% + PBPU 80%"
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
                  Belum ada skenario ekonomi kesehatan tersimpan. Sesuaikan slider di kiri lalu simpan skenario Anda di sini.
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
                              {sc.caseLabel} · {sc.healthSystemStatus}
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
                                setSavedScenarios(deleteHealthScenario(sc.id))
                              }
                              className="rounded border border-[#D6D1C7] bg-white p-1 text-[#59554E] hover:border-[#B91C1C] hover:text-[#B91C1C]"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </div>

                        <div className="font-mono-tabular flex flex-wrap items-center gap-3 text-[11px] text-[#3F3D39]">
                          <span>Klaim: {sc.claimRatioPct.toFixed(1)}%</span>
                          <span>DJS: {sc.djsNetBalanceTrillionIdr >= 0 ? "+" : ""}{sc.djsNetBalanceTrillionIdr.toFixed(1)} T</span>
                          <span>OOP: {sc.catastrophicOopPct.toFixed(1)}%</span>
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
                          <th className="px-3 py-2 text-right">Rasio Klaim</th>
                          <th className="px-3 py-2 text-right">Saldo DJS</th>
                          <th className="px-3 py-2 text-right">Katastropik OOP</th>
                          <th className="px-3 py-2 text-right">Produktivitas</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EDE9E0]">
                        {savedScenarios.map((sc) => (
                          <tr key={`tbl-${sc.id}`}>
                            <td className="px-3 py-2 font-semibold text-[#121212]">
                              {sc.name}
                            </td>
                            <td className="font-mono-tabular px-3 py-2 text-right">
                              {sc.claimRatioPct.toFixed(1)}%
                            </td>
                            <td className="font-mono-tabular px-3 py-2 text-right">
                              {sc.djsNetBalanceTrillionIdr >= 0 ? "+" : "-"}Rp{" "}
                              {Math.abs(sc.djsNetBalanceTrillionIdr).toFixed(1)} T
                            </td>
                            <td className="font-mono-tabular px-3 py-2 text-right">
                              {sc.catastrophicOopPct.toFixed(1)}%
                            </td>
                            <td className="font-mono-tabular px-3 py-2 text-right font-bold">
                              {sc.healthyProductivityIdx.toFixed(0)}/100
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
