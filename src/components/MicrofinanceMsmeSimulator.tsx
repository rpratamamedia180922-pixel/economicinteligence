import { useMemo, useState } from "react";
import * as echarts from "echarts";
import {
  Bookmark,
  Building2,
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
  DEFAULT_MICROFINANCE_PARAMS,
  MICROFINANCE_CASE_STUDIES,
  MICROFINANCE_PRESETS,
  MicrofinanceCaseStudy,
  MicrofinanceParams,
  MicrofinanceSystemStatus,
  SavedMicrofinanceScenario,
  buildDigitalGroupScoringSweep,
  buildKurSubsidyGraduationSweep,
  buildStiglitzWeissRateSweep,
  clearMicrofinanceScenarios,
  deleteMicrofinanceScenario,
  loadSavedMicrofinanceScenarios,
  runMicrofinanceSimulation,
  saveMicrofinanceScenario,
} from "../engines/microfinanceMsmeEngine";

type MicrofinanceTab = "dynamics" | "sensitivity" | "cases" | "scenarios";
type TimelineMode = "graduation_inclusion" | "npl_path";
type GlobalMode = "graduation_npl" | "inclusion_rentenir";

function statusColor(status: MicrofinanceSystemStatus): string {
  if (status === "Ekosistem Inklusif & UMKM Naik Kelas") return "#146C43";
  if (status === "Akses Terjaga & Risiko Terkendali") return "#006BA2";
  if (status === "Jebakan Subsidi & Ketergantungan Kredit") return "#B45309";
  return "#E3120B";
}

function statusTone(
  status: MicrofinanceSystemStatus
): "positive" | "negative" | "warning" | "neutral" {
  if (status === "Ekosistem Inklusif & UMKM Naik Kelas") return "positive";
  if (status === "Akses Terjaga & Risiko Terkendali") return "neutral";
  if (status === "Jebakan Subsidi & Ketergantungan Kredit") return "warning";
  return "negative";
}

interface SliderSpec {
  key: keyof MicrofinanceParams;
  label: string;
  min: number;
  max: number;
  step: number;
  unit: string;
  hint: string;
}

const CREDIT_MECHANISM_SLIDERS: SliderSpec[] = [
  {
    key: "lendingInterestRate",
    label: "Suku Bunga Efektif Kredit Mikro",
    min: 4,
    max: 36,
    step: 1,
    unit: "%",
    hint: "Melewati ~20–24%, seleksi merugikan Stiglitz–Weiss memicu gagal bayar dan menurunkan laba bank.",
  },
  {
    key: "kurInterestSubsidy",
    label: "Subsidi Bunga Program Publik (KUR)",
    min: 0,
    max: 14,
    step: 1,
    unit: "%",
    hint: "Beban bunga yang ditanggung APBN untuk menekan bunga akhir debitur UMKM.",
  },
  {
    key: "groupLiabilityStrength",
    label: "Tanggung Renteng Kelompok (Mekaar)",
    min: 0,
    max: 95,
    step: 1,
    unit: "poin",
    hint: "Pemantauan sebaya dan pertemuan mingguan ala PNM Mekaar & Grameen Bank.",
  },
  {
    key: "digitalCashflowScoring",
    label: "Skor Arus Kas Digital (QRIS)",
    min: 10,
    max: 95,
    step: 1,
    unit: "poin",
    hint: "Penilaian kelayakan dari riwayat transaksi QRIS/dompet digital untuk menggantikan agunan fisik.",
  },
  {
    key: "collateralRequirement",
    label: "Syarat Agunan Fisik (% Plafon)",
    min: 0,
    max: 100,
    step: 2,
    unit: "%",
    hint: "Rasio aset tanah/kendaraan yang diminta bank jika tanpa skor digital atau tanggung renteng.",
  },
];

const GRADUATION_RISK_SLIDERS: SliderSpec[] = [
  {
    key: "mentoringGraduationSupport",
    label: "Pendampingan Usaha & Kurasi Naik Kelas",
    min: 10,
    max: 95,
    step: 1,
    unit: "poin",
    hint: "Pelatihan pembukuan, akses rantai pasok, dan transisi ke kredit komersial.",
  },
  {
    key: "creditGuaranteeCoverage",
    label: "Cakupan Penjaminan Kredit (Askrindo)",
    min: 10,
    max: 90,
    step: 2,
    unit: "%",
    hint: "Porsi risiko gagal bayar yang ditanggung lembaga penjaminan kredit UMKM.",
  },
  {
    key: "onboardingCostFriction",
    label: "Biaya Survei & Akuisisi Kredit",
    min: 1.0,
    max: 12.0,
    step: 0.2,
    unit: "%",
    hint: "Biaya operasional verifikasi lapangan per pencairan kredit mikro.",
  },
  {
    key: "macroIncomeShock",
    label: "Tekanan Daya Beli & Risiko Panen",
    min: 0,
    max: 75,
    step: 1,
    unit: "poin",
    hint: "Guncangan omzet warung, cuaca ekstrem pertanian, dan perlambatan ekonomi.",
  },
  {
    key: "informalMoneylenderGap",
    label: "Daya Jangkau Agen Penggeser Rentenir",
    min: 10,
    max: 95,
    step: 1,
    unit: "poin",
    hint: "Kecepatan pencairan dan jangkauan agen laku pandai (seperti BRILink) di pasar tradisional.",
  },
];

export function MicrofinanceMsmeSimulator() {
  const [activeTab, setActiveTab] = useState<MicrofinanceTab>("dynamics");
  const [selectedCaseId, setSelectedCaseId] = useState<string>(
    MICROFINANCE_CASE_STUDIES[0].id
  );
  const [params, setParams] = useState<MicrofinanceParams>({
    ...DEFAULT_MICROFINANCE_PARAMS,
  });
  const [timelineMode, setTimelineMode] = useState<TimelineMode>(
    "graduation_inclusion"
  );
  const [globalMode, setGlobalMode] = useState<GlobalMode>("graduation_npl");
  const [savedScenarios, setSavedScenarios] = useState<
    SavedMicrofinanceScenario[]
  >(() => loadSavedMicrofinanceScenarios());
  const [scenarioName, setScenarioName] = useState<string>("");
  const [statusNotice, setStatusNotice] = useState<{
    text: string;
    tone: "info" | "warn";
  } | null>(null);

  const activeCase =
    MICROFINANCE_CASE_STUDIES.find((c) => c.id === selectedCaseId) ??
    MICROFINANCE_CASE_STUDIES[0];

  const result = useMemo(
    () => runMicrofinanceSimulation(params),
    [params]
  );

  const rateSweep = useMemo(
    () =>
      activeTab === "sensitivity" ? buildStiglitzWeissRateSweep(params) : [],
    [activeTab, params]
  );

  const digitalSweep = useMemo(
    () =>
      activeTab === "sensitivity"
        ? buildDigitalGroupScoringSweep(params)
        : [],
    [activeTab, params]
  );

  const kurSweep = useMemo(
    () =>
      activeTab === "sensitivity"
        ? buildKurSubsidyGraduationSweep(params)
        : [],
    [activeTab, params]
  );

  const globalBenchmarks = useMemo(() => {
    return MICROFINANCE_CASE_STUDIES.map((cs) => ({
      cs,
      sim: runMicrofinanceSimulation(cs.defaultParams),
    }));
  }, []);

  const handleSelectCase = (id: string) => {
    const next = MICROFINANCE_CASE_STUDIES.find((c) => c.id === id);
    if (!next) return;
    setSelectedCaseId(id);
    setParams({ ...next.defaultParams });
    setStatusNotice({
      text: `Studi kasus ${next.shortLabel} dimuat (${next.categoryTag}).`,
      tone: "info",
    });
  };

  const handleApplyPreset = (presetId: string) => {
    const preset = MICROFINANCE_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setParams({ ...preset.params });
    setStatusNotice({
      text: `Prasetel "${preset.label}" diterapkan ke simulator kredit mikro.`,
      tone: "info",
    });
  };

  const handleReset = () => {
    setSelectedCaseId(MICROFINANCE_CASE_STUDIES[0].id);
    setParams({ ...DEFAULT_MICROFINANCE_PARAMS });
    setStatusNotice({
      text: "Parameter dikembalikan ke basis Ekosistem KUR, BRI & PNM Mekaar Indonesia.",
      tone: "info",
    });
  };

  const handleLoadCase = (cs: MicrofinanceCaseStudy) => {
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
    const next = saveMicrofinanceScenario(trimmed, activeCase, params, result);
    setSavedScenarios(next);
    setScenarioName("");
    setStatusNotice({
      text: `Skenario "${trimmed}" tersimpan (${next.length}/6 slot terisi).`,
      tone: "info",
    });
  };

  const handleLoadScenario = (sc: SavedMicrofinanceScenario) => {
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
    const isGrad = timelineMode === "graduation_inclusion";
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
      yAxis: isGrad
        ? [
            {
              type: "value",
              name: "Naik Kelas (%/thn)",
              nameTextStyle: { color: "#146C43", fontSize: 10 },
              splitLine: { lineStyle: { color: "#EDE9E0" } },
              axisLabel: { color: "#146C43", fontSize: 11 },
            },
            {
              type: "value",
              name: "Skor Inklusi",
              nameTextStyle: { color: "#006BA2", fontSize: 10 },
              splitLine: { show: false },
              axisLabel: { color: "#006BA2", fontSize: 11 },
            },
          ]
        : [
            {
              type: "value",
              name: "Rasio NPL (%)",
              nameTextStyle: { color: "#E3120B", fontSize: 10 },
              splitLine: { lineStyle: { color: "#EDE9E0" } },
              axisLabel: { color: "#E3120B", fontSize: 11 },
            },
          ],
      series: isGrad
        ? [
            {
              name: "UMKM Naik Kelas — Kebijakan Aktif (%/thn)",
              type: "line",
              smooth: true,
              lineStyle: { width: 2.5, color: "#146C43" },
              itemStyle: { color: "#146C43" },
              data: result.timeline.map((t) => t.msmeGraduationRatePct),
            },
            {
              name: "Baseline Subsidi Pasif Tanpa Pendampingan (%/thn)",
              type: "line",
              smooth: true,
              lineStyle: { width: 2, type: "dashed", color: "#B45309" },
              itemStyle: { color: "#B45309" },
              data: result.timeline.map((t) => t.passiveSubsidyGraduationPct),
            },
            {
              name: "Indeks Inklusi Keuangan",
              type: "bar",
              yAxisIndex: 1,
              barMaxWidth: 18,
              itemStyle: { color: "rgba(0, 107, 162, 0.28)" },
              data: result.timeline.map((t) => t.inclusionAccessIdx),
            },
          ]
        : [
            {
              name: "Rasio Gagal Bayar NPL — Kebijakan Aktif (%)",
              type: "line",
              smooth: true,
              lineStyle: { width: 2.5, color: "#006BA2" },
              itemStyle: { color: "#006BA2" },
              data: result.timeline.map((t) => t.nplDefaultRatePct),
            },
            {
              name: "Jalur Subsidi Pasif & Risiko Moral Hazard (%)",
              type: "line",
              smooth: true,
              lineStyle: { width: 2, type: "dashed", color: "#E3120B" },
              itemStyle: { color: "#E3120B" },
              data: result.timeline.map((t) => t.passiveSubsidyNplPct),
            },
          ],
    };
  }, [result.timeline, timelineMode]);

  // Tab 1 Chart B: 4 MSME Segments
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
          name: "Indeks Akses (0–100)",
          nameTextStyle: { color: "#006BA2", fontSize: 10 },
          splitLine: { lineStyle: { color: "#EDE9E0" } },
          axisLabel: { color: "#006BA2", fontSize: 11 },
        },
        {
          type: "value",
          name: "NPL / Naik Kelas (%)",
          nameTextStyle: { color: "#59554E", fontSize: 10 },
          splitLine: { show: false },
          axisLabel: { color: "#59554E", fontSize: 11 },
        },
      ],
      series: [
        {
          name: "Indeks Akses Kredit",
          type: "bar",
          barMaxWidth: 26,
          itemStyle: { color: "#006BA2" },
          data: result.segments.map((s) => s.creditAccessIdx),
        },
        {
          name: "UMKM Naik Kelas (%/thn)",
          type: "bar",
          yAxisIndex: 1,
          barMaxWidth: 22,
          itemStyle: { color: "#146C43" },
          data: result.segments.map((s) => s.graduationRatePct),
        },
        {
          name: "Rasio Gagal Bayar NPL (%)",
          type: "line",
          yAxisIndex: 1,
          smooth: true,
          lineStyle: { width: 2.5, color: "#E3120B" },
          itemStyle: { color: "#E3120B" },
          data: result.segments.map((s) => s.segmentNplPct),
        },
      ],
    };
  }, [result.segments]);

  // Tab 2 Chart A: Stiglitz-Weiss Inverted-U Lender Net Yield & NPL Sweep
  const rateSweepOption = useMemo<echarts.EChartsCoreOption>(() => {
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
        data: rateSweep.map((d) => `${d.lendingInterestRate}%`),
        axisLine: { lineStyle: { color: "#D6D1C7" } },
        axisLabel: { color: "#59554E", fontSize: 11 },
      },
      yAxis: [
        {
          type: "value",
          name: "Imbal Hasil Bank (%)",
          nameTextStyle: { color: "#006BA2", fontSize: 10 },
          splitLine: { lineStyle: { color: "#EDE9E0" } },
          axisLabel: { color: "#006BA2", fontSize: 11 },
        },
        {
          type: "value",
          name: "NPL / Penjatahan (%)",
          nameTextStyle: { color: "#E3120B", fontSize: 10 },
          splitLine: { show: false },
          axisLabel: { color: "#E3120B", fontSize: 11 },
        },
      ],
      series: [
        {
          name: "Imbal Hasil Bersih Bank — Kurva U-Terbalik (%)",
          type: "line",
          smooth: true,
          lineStyle: { width: 2.8, color: "#006BA2" },
          itemStyle: { color: "#006BA2" },
          data: rateSweep.map((d) => d.lenderNetYieldPct),
        },
        {
          name: "Rasio Gagal Bayar NPL (%)",
          type: "line",
          yAxisIndex: 1,
          smooth: true,
          lineStyle: { width: 2.5, color: "#E3120B" },
          itemStyle: { color: "#E3120B" },
          data: rateSweep.map((d) => d.nplDefaultRatePct),
        },
        {
          name: "Celah Penjatahan Kredit (%)",
          type: "bar",
          yAxisIndex: 1,
          barMaxWidth: 16,
          itemStyle: { color: "rgba(180, 83, 9, 0.28)" },
          data: rateSweep.map((d) => d.creditRationingGapPct),
        },
      ],
    };
  }, [rateSweep]);

  // Tab 2 Chart B: Digital Cashflow Scoring replacing Physical Collateral & Rentenir
  const digitalSweepOption = useMemo<echarts.EChartsCoreOption>(() => {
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
        data: digitalSweep.map((d) => `${d.digitalCashflowScoring} pt`),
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
          name: "Pergeseran dari Rentenir (%)",
          type: "line",
          smooth: true,
          lineStyle: { width: 2.5, color: "#146C43" },
          itemStyle: { color: "#146C43" },
          data: digitalSweep.map((d) => d.moneylenderDisplacementPct),
        },
        {
          name: "Hambatan Agunan Efektif (%)",
          type: "line",
          smooth: true,
          lineStyle: { width: 2.5, color: "#B45309" },
          itemStyle: { color: "#B45309" },
          data: digitalSweep.map((d) => d.effectiveCollateralBurdenPct),
        },
        {
          name: "Rasio Gagal Bayar NPL (%)",
          type: "line",
          smooth: true,
          lineStyle: { width: 2.2, color: "#E3120B" },
          itemStyle: { color: "#E3120B" },
          data: digitalSweep.map((d) => d.nplDefaultRatePct),
        },
      ],
    };
  }, [digitalSweep]);

  // Tab 2 Chart C: KUR Subsidy Fiscal Cost vs Graduation (Strong vs Weak Mentoring)
  const kurSweepOption = useMemo<echarts.EChartsCoreOption>(() => {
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
        data: kurSweep.map((d) => `${d.kurInterestSubsidy}%`),
        axisLine: { lineStyle: { color: "#D6D1C7" } },
        axisLabel: { color: "#59554E", fontSize: 11 },
      },
      yAxis: [
        {
          type: "value",
          name: "Naik Kelas (%/thn)",
          nameTextStyle: { color: "#146C43", fontSize: 10 },
          splitLine: { lineStyle: { color: "#EDE9E0" } },
          axisLabel: { color: "#146C43", fontSize: 11 },
        },
        {
          type: "value",
          name: "Beban APBN (Rp T)",
          nameTextStyle: { color: "#B45309", fontSize: 10 },
          splitLine: { show: false },
          axisLabel: { color: "#B45309", fontSize: 11 },
        },
      ],
      series: [
        {
          name: "Naik Kelas dgn Pendampingan Kuat (85 pt)",
          type: "line",
          smooth: true,
          lineStyle: { width: 2.5, color: "#146C43" },
          itemStyle: { color: "#146C43" },
          data: kurSweep.map((d) => d.graduationStrongMentoringPct),
        },
        {
          name: "Naik Kelas Tanpa Pendampingan (20 pt)",
          type: "line",
          smooth: true,
          lineStyle: { width: 2.2, type: "dashed", color: "#E3120B" },
          itemStyle: { color: "#E3120B" },
          data: kurSweep.map((d) => d.graduationWeakMentoringPct),
        },
        {
          name: "Beban Fiskal Subsidi KUR (Rp T/thn)",
          type: "bar",
          yAxisIndex: 1,
          barMaxWidth: 18,
          itemStyle: { color: "rgba(180, 83, 9, 0.28)" },
          data: kurSweep.map((d) => d.fiscalSubsidyTrillionIdr),
        },
      ],
    };
  }, [kurSweep]);

  // Tab 3 Chart: Indonesia vs Global Benchmarks
  const globalBenchmarkOption = useMemo<echarts.EChartsCoreOption>(() => {
    const labels = globalBenchmarks.map((b) => b.cs.shortLabel);
    const isGrad = globalMode === "graduation_npl";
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
        name: isGrad ? "Persentase (%)" : "Skor / Persentase",
        nameTextStyle: { color: "#59554E", fontSize: 10 },
        splitLine: { lineStyle: { color: "#EDE9E0" } },
        axisLabel: { color: "#59554E", fontSize: 11 },
      },
      series: isGrad
        ? [
            {
              name: "UMKM Naik Kelas (%/thn)",
              type: "bar",
              barMaxWidth: 26,
              itemStyle: { color: "#146C43" },
              data: globalBenchmarks.map((b) => b.sim.msmeGraduationRatePct),
            },
            {
              name: "Rasio Gagal Bayar NPL (%)",
              type: "bar",
              barMaxWidth: 26,
              itemStyle: { color: "#E3120B" },
              data: globalBenchmarks.map((b) => b.sim.nplDefaultRatePct),
            },
          ]
        : [
            {
              name: "Skor Inklusi Keuangan (0–100)",
              type: "bar",
              barMaxWidth: 26,
              itemStyle: { color: "#006BA2" },
              data: globalBenchmarks.map((b) => b.sim.inclusionAccessIdx),
            },
            {
              name: "Pergeseran dari Rentenir (%)",
              type: "bar",
              barMaxWidth: 26,
              itemStyle: { color: "#146C43" },
              data: globalBenchmarks.map(
                (b) => b.sim.moneylenderDisplacementPct
              ),
            },
          ],
    };
  }, [globalBenchmarks, globalMode]);

  return (
    <section
      id="microfinance-msme-simulator"
      className="glass-bento p-5 space-y-5 scroll-mt-28"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E6E2DA] pb-3.5">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#59554E]">
            <Building2 className="h-3.5 w-3.5 text-[#146C43]" aria-hidden="true" />
            <span>Penjatahan Kredit Stiglitz–Weiss</span>
            <span aria-hidden="true">·</span>
            <span>Tanggung Renteng &amp; QRIS</span>
            <span aria-hidden="true">·</span>
            <span>KUR &amp; UMKM Naik Kelas</span>
          </div>
          <h2 className="mt-1 font-serif text-xl font-bold leading-snug text-[#121212]">
            Simulator Kredit Mikro, UMKM &amp; Keuangan Inklusif
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-[#59554E] max-w-4xl">
            Simulasikan keseimbangan antara suku bunga efektif, subsidi KUR, tanggung renteng kelompok ala PNM Mekaar/Grameen, dan skor arus kas digital QRIS dalam menggantikan agunan fisik, menekan NPL, menggeser rentenir, serta mendorong UMKM naik kelas.
          </p>
        </div>

        <button
          type="button"
          onClick={handleReset}
          className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-[#D6D1C7] bg-white px-3 py-1.5 text-xs font-semibold text-[#121212] transition-colors duration-150 hover:border-[#E3120B] hover:text-[#E3120B]"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          Reset Basis KUR &amp; Mekaar
        </button>
      </div>

      {/* Case Selector Strip */}
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="mr-1 text-[11px] font-semibold text-[#59554E]">
          Ekosistem &amp; Benchmark:
        </span>
        {MICROFINANCE_CASE_STUDIES.map((cs) => {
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
          title="Skor Inklusi & Akses UMKM"
          value={`${result.inclusionAccessIdx.toFixed(0)} / 100`}
          deltaText={`Geser Rentenir: ${result.moneylenderDisplacementPct.toFixed(0)}%`}
          deltaTone={
            result.inclusionAccessIdx >= 74
              ? "positive"
              : result.inclusionAccessIdx >= 55
              ? "neutral"
              : "warning"
          }
          meta={[
            `Agunan Efektif ${result.effectiveCollateralBurdenPct.toFixed(0)}%`,
            `Penjatahan ${result.creditRationingGapPct.toFixed(0)}%`,
          ]}
        />
        <KpiCard
          title="Laju UMKM Naik Kelas"
          value={`${result.msmeGraduationRatePct.toFixed(1)}% / thn`}
          deltaText={`Subsidi KUR: Rp ${result.fiscalSubsidyTrillionIdr.toFixed(1)} T`}
          deltaTone={
            result.msmeGraduationRatePct >= 18.5
              ? "positive"
              : result.msmeGraduationRatePct >= 12.0
              ? "warning"
              : "negative"
          }
          meta={[
            `Bunga Debitur ${result.effectiveBorrowerRatePct.toFixed(1)}%`,
            `Pendampingan ${params.mentoringGraduationSupport} pt`,
          ]}
        />
        <KpiCard
          title="Rasio Gagal Bayar (NPL)"
          value={`${result.nplDefaultRatePct.toFixed(1)}%`}
          deltaText={`Imbal Hasil Bank: ${result.lenderNetYieldPct >= 0 ? "+" : ""}${result.lenderNetYieldPct.toFixed(1)}%`}
          deltaTone={
            result.nplDefaultRatePct <= 4.8
              ? "positive"
              : result.nplDefaultRatePct <= 8.5
              ? "warning"
              : "negative"
          }
          meta={[
            `Renteng ${params.groupLiabilityStrength} pt`,
            `QRIS ${params.digitalCashflowScoring} pt`,
          ]}
        />
        <KpiCard
          title="Status Ekosistem Kredit Mikro"
          value={
            result.microfinanceStatus === "Ekosistem Inklusif & UMKM Naik Kelas"
              ? "Inklusif & Naik Kelas"
              : result.microfinanceStatus === "Akses Terjaga & Risiko Terkendali"
              ? "Akses Terkendali"
              : result.microfinanceStatus === "Jebakan Subsidi & Ketergantungan Kredit"
              ? "Jebakan Subsidi"
              : "Penjatahan & NPL"
          }
          deltaText={result.microfinanceStatus}
          deltaTone={statusTone(result.microfinanceStatus)}
          meta={[
            `Penjaminan ${params.creditGuaranteeCoverage}%`,
            `Syok ${params.macroIncomeShock} pt`,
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
              <Sliders className="h-3.5 w-3.5 text-[#146C43]" aria-hidden="true" />
              Prasetel Kebijakan Kredit Mikro &amp; UMKM
            </div>
            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {MICROFINANCE_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  title={preset.description}
                  onClick={() => handleApplyPreset(preset.id)}
                  className="rounded border border-[#D6D1C7] bg-white px-2.5 py-2 text-left text-[11px] font-medium text-[#121212] transition-colors duration-150 hover:border-[#146C43] hover:text-[#146C43]"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          {/* Group 1: Bunga, Tanggung Renteng & Digital Scoring */}
          <div className="rounded-lg border border-[#D6D1C7] bg-white p-4 space-y-3">
            <div className="border-b border-[#EDE9E0] pb-2 text-xs font-semibold text-[#121212]">
              Suku Bunga, Tanggung Renteng &amp; Skor Digital
            </div>
            {CREDIT_MECHANISM_SLIDERS.map((s) => (
              <div key={s.key} className="space-y-1">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <label
                    htmlFor={`msme-${s.key}`}
                    className="font-medium text-[#121212]"
                  >
                    {s.label}
                  </label>
                  <span className="font-mono-tabular shrink-0 font-bold text-[#006BA2]">
                    {params[s.key]} {s.unit}
                  </span>
                </div>
                <input
                  id={`msme-${s.key}`}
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

          {/* Group 2: Pendampingan, Penjaminan & Risiko */}
          <div className="rounded-lg border border-[#D6D1C7] bg-white p-4 space-y-3">
            <div className="border-b border-[#EDE9E0] pb-2 text-xs font-semibold text-[#121212]">
              Pendampingan Naik Kelas, Penjaminan &amp; Risiko
            </div>
            {GRADUATION_RISK_SLIDERS.map((s) => (
              <div key={s.key} className="space-y-1">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <label
                    htmlFor={`msme-${s.key}`}
                    className="font-medium text-[#121212]"
                  >
                    {s.label}
                  </label>
                  <span className="font-mono-tabular shrink-0 font-bold text-[#146C43]">
                    {params[s.key]} {s.unit}
                  </span>
                </div>
                <input
                  id={`msme-${s.key}`}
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
            aria-label="Tab analisis simulator kredit mikro dan UMKM"
            className="flex items-center gap-1 overflow-x-auto rounded-md border border-[#D6D1C7] bg-[#FAF8F5] p-1"
          >
            {[
              { id: "dynamics" as const, label: "Dinamika 10 Thn & Segmen", icon: Building2 },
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
                Diagnosis Ekosistem Kredit Mikro ({activeCase.shortLabel})
              </span>
              <span
                className="font-mono-tabular font-bold"
                style={{ color: statusColor(result.microfinanceStatus) }}
              >
                {result.microfinanceStatus}
              </span>
            </div>
            <p className="text-xs leading-relaxed text-[#2C2A27]">
              {result.policySummary}
            </p>
          </div>

          {/* TAB 1: 10-YEAR DYNAMICS & 4 MSME SEGMENTS */}
          {activeTab === "dynamics" && (
            <div className="space-y-4">
              <ChartContainer
                title="Dinamika 10 Tahun — Laju UMKM Naik Kelas, Inklusi & Rasio NPL"
                subtitle="Membandingkan jalur pendampingan + skor digital aktif melawan skenario subsidi pasif tanpa naik kelas"
                option={timelineChartOption}
                height={265}
                rightSlot={
                  <div className="flex items-center gap-1 rounded border border-[#D6D1C7] bg-[#FAF8F5] p-0.5">
                    <button
                      type="button"
                      onClick={() => setTimelineMode("graduation_inclusion")}
                      className={`whitespace-nowrap shrink-0 rounded px-2 py-1 text-[11px] font-medium transition-colors ${
                        timelineMode === "graduation_inclusion"
                          ? "bg-[#121212] text-white"
                          : "text-[#3F3D39] hover:text-[#121212]"
                      }`}
                    >
                      Naik Kelas &amp; Inklusi
                    </button>
                    <button
                      type="button"
                      onClick={() => setTimelineMode("npl_path")}
                      className={`whitespace-nowrap shrink-0 rounded px-2 py-1 text-[11px] font-medium transition-colors ${
                        timelineMode === "npl_path"
                          ? "bg-[#121212] text-white"
                          : "text-[#3F3D39] hover:text-[#121212]"
                      }`}
                    >
                      Tren NPL
                    </button>
                  </div>
                }
              />

              <ChartContainer
                title="Akses Pembiayaan, Kelulusan & NPL Lintas 4 Segmen UMKM"
                subtitle="Menyoroti efektivitas tanggung renteng pada Ultra Mikro dan kerentanan musiman sektor pertanian rakyat"
                option={segmentsChartOption}
                height={260}
              />

              {/* 4-Segment MSME Breakdown Table */}
              <div className="overflow-x-auto rounded-lg border border-[#D6D1C7] bg-white">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#E6E2DA] bg-[#FAF8F5] text-[11px] font-semibold text-[#59554E]">
                    <tr>
                      <th className="px-3 py-2">Segmen Usaha</th>
                      <th className="px-3 py-2 text-right">Akses Kredit</th>
                      <th className="px-3 py-2 text-right">Naik Kelas</th>
                      <th className="px-3 py-2 text-right">Rasio NPL</th>
                      <th className="px-3 py-2">Mekanisme Utama</th>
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
                          {seg.creditAccessIdx.toFixed(0)}/100
                        </td>
                        <td className="font-mono-tabular px-3 py-2 text-right font-semibold text-[#146C43]">
                          {seg.graduationRatePct.toFixed(1)}%
                        </td>
                        <td className="font-mono-tabular px-3 py-2 text-right font-bold text-[#E3120B]">
                          {seg.segmentNplPct.toFixed(1)}%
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
                title="Sensitivitas 1 — Kurva U-Terbalik Stiglitz–Weiss (Suku Bunga 4%–36%)"
                subtitle="Melewati ambang bunga optimal (~20–24%), seleksi merugikan mengerek NPL dan membalikkan imbal hasil bersih bank ke zona negatif"
                option={rateSweepOption}
                height={255}
              />

              <ChartContainer
                title="Sensitivitas 2 — Skor Arus Kas Digital QRIS (10–95 poin)"
                subtitle="Jejak transaksi digital menggantikan agunan fisik sertifikat, menekan NPL, dan memindahkan pelaku usaha dari rentenir"
                option={digitalSweepOption}
                height={245}
              />

              <ChartContainer
                title="Sensitivitas 3 — Efektivitas Subsidi Bunga KUR (0%–14%)"
                subtitle="Subsidi bunga APBN jauh lebih efektif meluluskan UMKM ke kredit komersial bila dipadukan dengan pendampingan pembukuan yang kuat"
                option={kurSweepOption}
                height={245}
              />
            </div>
          )}

          {/* TAB 3: INDONESIA & GLOBAL CASE STUDIES */}
          {activeTab === "cases" && (
            <div className="space-y-4">
              <ChartContainer
                title="Perbandingan Lintas Negara — Indonesia KUR/Mekaar/P2P vs Bangladesh, Kenya, India & Brasil"
                subtitle="Bandingkan laju UMKM naik kelas, rasio gagal bayar (NPL), skor inklusi keuangan, dan pergeseran rentenir"
                option={globalBenchmarkOption}
                height={265}
                rightSlot={
                  <div className="flex items-center gap-1 rounded border border-[#D6D1C7] bg-[#FAF8F5] p-0.5">
                    <button
                      type="button"
                      onClick={() => setGlobalMode("graduation_npl")}
                      className={`whitespace-nowrap shrink-0 rounded px-2 py-1 text-[11px] font-medium transition-colors ${
                        globalMode === "graduation_npl"
                          ? "bg-[#121212] text-white"
                          : "text-[#3F3D39] hover:text-[#121212]"
                      }`}
                    >
                      Naik Kelas vs NPL
                    </button>
                    <button
                      type="button"
                      onClick={() => setGlobalMode("inclusion_rentenir")}
                      className={`whitespace-nowrap shrink-0 rounded px-2 py-1 text-[11px] font-medium transition-colors ${
                        globalMode === "inclusion_rentenir"
                          ? "bg-[#121212] text-white"
                          : "text-[#3F3D39] hover:text-[#121212]"
                      }`}
                    >
                      Inklusi vs Rentenir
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
                        ? "border-[#146C43] bg-[#F6FBF8]"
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
                        className="shrink-0 whitespace-nowrap rounded border border-[#D6D1C7] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#121212] hover:border-[#146C43] hover:text-[#146C43]"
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
                      <span>Inklusi: {sim.inclusionAccessIdx.toFixed(0)}</span>
                      <span>Naik Kelas: {sim.msmeGraduationRatePct.toFixed(1)}%</span>
                      <span>NPL: {sim.nplDefaultRatePct.toFixed(1)}%</span>
                      <span>Laba Bank: {sim.lenderNetYieldPct >= 0 ? "+" : ""}{sim.lenderNetYieldPct.toFixed(1)}%</span>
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
                      Simpan Skenario Kredit Mikro &amp; UMKM (Maks. 6 Slot)
                    </h3>
                    <p className="text-[11px] text-[#59554E]">
                      Simpan kombinasi subsidi KUR, tanggung renteng, dan skor digital QRIS di browser lokal.
                    </p>
                  </div>
                  {savedScenarios.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setSavedScenarios(clearMicrofinanceScenarios());
                        setStatusNotice({
                          text: "Semua skenario kredit mikro tersimpan telah dihapus.",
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
                    placeholder="Contoh: KUR 6% + QRIS 84 pt + Pendampingan 80"
                    className="min-w-[220px] flex-1 rounded border border-[#D6D1C7] bg-white px-3 py-1.5 text-xs text-[#121212] focus:border-[#146C43] focus:outline-none"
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
                  Belum ada skenario kredit mikro &amp; UMKM tersimpan. Sesuaikan slider di kiri lalu simpan skenario Anda di sini.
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
                              {sc.caseLabel} · {sc.microfinanceStatus}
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
                                setSavedScenarios(
                                  deleteMicrofinanceScenario(sc.id)
                                )
                              }
                              className="rounded border border-[#D6D1C7] bg-white p-1 text-[#59554E] hover:border-[#B91C1C] hover:text-[#B91C1C]"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </div>

                        <div className="font-mono-tabular flex flex-wrap items-center gap-3 text-[11px] text-[#3F3D39]">
                          <span>Inklusi: {sc.inclusionAccessIdx.toFixed(0)}</span>
                          <span>Naik Kelas: {sc.msmeGraduationRatePct.toFixed(1)}%</span>
                          <span>NPL: {sc.nplDefaultRatePct.toFixed(1)}%</span>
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
                          <th className="px-3 py-2 text-right">Inklusi</th>
                          <th className="px-3 py-2 text-right">Naik Kelas</th>
                          <th className="px-3 py-2 text-right">NPL</th>
                          <th className="px-3 py-2 text-right">Imbal Hasil Bank</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EDE9E0]">
                        {savedScenarios.map((sc) => (
                          <tr key={`tbl-${sc.id}`}>
                            <td className="px-3 py-2 font-semibold text-[#121212]">
                              {sc.name}
                            </td>
                            <td className="font-mono-tabular px-3 py-2 text-right">
                              {sc.inclusionAccessIdx.toFixed(0)}/100
                            </td>
                            <td className="font-mono-tabular px-3 py-2 text-right font-semibold text-[#146C43]">
                              {sc.msmeGraduationRatePct.toFixed(1)}%
                            </td>
                            <td className="font-mono-tabular px-3 py-2 text-right text-[#E3120B]">
                              {sc.nplDefaultRatePct.toFixed(1)}%
                            </td>
                            <td className="font-mono-tabular px-3 py-2 text-right font-bold">
                              {sc.lenderNetYieldPct >= 0 ? "+" : ""}
                              {sc.lenderNetYieldPct.toFixed(1)}%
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
