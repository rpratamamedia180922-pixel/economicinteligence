import { useMemo, useState } from "react";
import * as echarts from "echarts";
import {
  Bookmark,
  Globe,
  RotateCcw,
  Save,
  Sliders,
  Sparkles,
  Trash2,
  TrendingUp,
} from "lucide-react";
import { ChartContainer, TERMINAL_CHART_BASE } from "./ChartContainer";
import { KpiCard } from "./UiPrimitives";
import {
  CREATIVE_CASE_STUDIES,
  CREATIVE_PRESETS,
  CreativeCaseStudy,
  CreativeEcosystemStatus,
  CreativeIpParams,
  DEFAULT_CREATIVE_PARAMS,
  SavedCreativeScenario,
  buildIpTradeoffSweep,
  buildOriginalIpExportSweep,
  buildTakeRateWelfareSweep,
  clearCreativeScenarios,
  deleteCreativeScenario,
  loadSavedCreativeScenarios,
  runCreativeIpSimulation,
  saveCreativeScenario,
} from "../engines/creativeIpEngine";

type CreativeTab = "cycle" | "sensitivity" | "cases" | "scenarios";
type TimelineMode = "exports" | "creators";
type TakeRateMetric = "midtier" | "capture";
type GlobalMode = "exports_ip" | "midtier_royalty";

function statusColor(status: CreativeEcosystemStatus): string {
  if (status === "Ekspor IP Berdaya Saing Global") return "#146C43";
  if (status === "Transisi Ekosistem IP Orisinal") return "#006BA2";
  if (status === "Regulasi Kaku Penekan Inovasi") return "#B45309";
  return "#E3120B";
}

function statusTone(
  status: CreativeEcosystemStatus
): "positive" | "negative" | "warning" | "neutral" {
  if (status === "Ekspor IP Berdaya Saing Global") return "positive";
  if (status === "Transisi Ekosistem IP Orisinal") return "neutral";
  if (status === "Regulasi Kaku Penekan Inovasi") return "warning";
  return "negative";
}

interface SliderSpec {
  key: keyof CreativeIpParams;
  label: string;
  min: number;
  max: number;
  step: number;
  unit: string;
  hint: string;
}

const IP_INSTITUTION_SLIDERS: SliderSpec[] = [
  {
    key: "ipEnforcement",
    label: "Perlindungan & Penegakan Hak Cipta",
    min: 15,
    max: 95,
    step: 1,
    unit: "poin",
    hint: "Terlalu rendah memicu pembajakan; terlalu ekstrem (>80) menekan karya turunan.",
  },
  {
    key: "originalIpShare",
    label: "Pangsa Kepemilikan IP Orisinal",
    min: 10,
    max: 85,
    step: 1,
    unit: "%",
    hint: "Proporsi karya ber-IP milik studio lokal vs kontrak vendor subkontrak.",
  },
  {
    key: "ipFinancingAccess",
    label: "Akses Kredit Agunan HKI (PP 24/2022)",
    min: 10,
    max: 90,
    step: 1,
    unit: "poin",
    hint: "Kemudahan pembiayaan perbankan/dana publik berbasis nilai kekayaan intelektual.",
  },
  {
    key: "royaltyTransparency",
    label: "Transparansi Kolektif Royalti (LMKN)",
    min: 15,
    max: 95,
    step: 1,
    unit: "poin",
    hint: "Audit digital log streaming, sinkronisasi, dan distribusi royalti pencipta.",
  },
  {
    key: "aiRemixEfficiency",
    label: "Efisiensi Produksi AI & Lisensi Latih",
    min: 10,
    max: 90,
    step: 1,
    unit: "poin",
    hint: "Adopsi alat AI generatif disertai kejelasan kompensasi data latih karya lokal.",
  },
];

const MARKET_FRICTION_SLIDERS: SliderSpec[] = [
  {
    key: "talentSkillDensity",
    label: "Kepadatan Talenta Desain, Kode & Audio",
    min: 20,
    max: 95,
    step: 1,
    unit: "poin",
    hint: "Kualitas teknis kreator gim, animasi, musik, dan perangkat lunak kreatif.",
  },
  {
    key: "localizationExport",
    label: "Lokalisasi Multi-Bahasa & Akses Ekspor",
    min: 15,
    max: 95,
    step: 1,
    unit: "poin",
    hint: "Kesiapan distribusi global, pemasaran lintas budaya, dan kemitraan penerbit.",
  },
  {
    key: "piracyLeakage",
    label: "Tekanan Pembajakan & Distribusi Ilegal",
    min: 5,
    max: 70,
    step: 1,
    unit: "%",
    hint: "Kebocoran awal konsumsi konten tanpa pembayaran sebelum penegakan HKI.",
  },
  {
    key: "platformTakeRate",
    label: "Potongan Komisi Platform Global",
    min: 10,
    max: 45,
    step: 1,
    unit: "%",
    hint: "Persentase fee toko aplikasi, agregator streaming, dan pasar digital global.",
  },
  {
    key: "crossBorderTaxFriction",
    label: "Friksi Pajak Ganda Lintas Batas",
    min: 5,
    max: 45,
    step: 1,
    unit: "%",
    hint: "Beban withholding tax antarnegara dan biaya repatriasi pembayaran royalti.",
  },
];

export function CreativeIpSimulator() {
  const [activeTab, setActiveTab] = useState<CreativeTab>("cycle");
  const [selectedCaseId, setSelectedCaseId] = useState<string>(
    CREATIVE_CASE_STUDIES[0].id
  );
  const [params, setParams] = useState<CreativeIpParams>({
    ...DEFAULT_CREATIVE_PARAMS,
  });
  const [timelineMode, setTimelineMode] = useState<TimelineMode>("exports");
  const [takeRateMetric, setTakeRateMetric] =
    useState<TakeRateMetric>("midtier");
  const [globalMode, setGlobalMode] = useState<GlobalMode>("exports_ip");
  const [savedScenarios, setSavedScenarios] = useState<SavedCreativeScenario[]>(
    () => loadSavedCreativeScenarios()
  );
  const [scenarioName, setScenarioName] = useState<string>("");
  const [statusNotice, setStatusNotice] = useState<{
    text: string;
    tone: "info" | "warn";
  } | null>(null);

  const activeCase =
    CREATIVE_CASE_STUDIES.find((c) => c.id === selectedCaseId) ??
    CREATIVE_CASE_STUDIES[0];

  const result = useMemo(() => runCreativeIpSimulation(params), [params]);

  const ipTradeoffSweep = useMemo(
    () => (activeTab === "sensitivity" ? buildIpTradeoffSweep(params) : []),
    [activeTab, params]
  );

  const originalIpSweep = useMemo(
    () =>
      activeTab === "sensitivity" ? buildOriginalIpExportSweep(params) : [],
    [activeTab, params]
  );

  const takeRateSweep = useMemo(
    () =>
      activeTab === "sensitivity" ? buildTakeRateWelfareSweep(params) : [],
    [activeTab, params]
  );

  const globalBenchmarks = useMemo(() => {
    return CREATIVE_CASE_STUDIES.map((cs) => ({
      cs,
      sim: runCreativeIpSimulation(cs.defaultParams),
    }));
  }, []);

  const handleSelectCase = (id: string) => {
    const next = CREATIVE_CASE_STUDIES.find((c) => c.id === id);
    if (!next) return;
    setSelectedCaseId(id);
    setParams({ ...next.defaultParams });
    setStatusNotice({
      text: `Studi kasus ${next.shortLabel} dimuat (${next.categoryTag}).`,
      tone: "info",
    });
  };

  const handleApplyPreset = (presetId: string) => {
    const preset = CREATIVE_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setParams({ ...preset.params });
    setStatusNotice({
      text: `Prasetel "${preset.label}" diterapkan ke simulasi ekonomi kreatif.`,
      tone: "info",
    });
  };

  const handleReset = () => {
    setSelectedCaseId(CREATIVE_CASE_STUDIES[0].id);
    setParams({ ...DEFAULT_CREATIVE_PARAMS });
    setStatusNotice({
      text: "Parameter dikembalikan ke basis Ekosistem Gim & Animasi Indonesia.",
      tone: "info",
    });
  };

  const handleLoadCase = (cs: CreativeCaseStudy) => {
    setSelectedCaseId(cs.id);
    setParams({ ...cs.defaultParams });
    setActiveTab("cycle");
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
    const next = saveCreativeScenario(trimmed, activeCase, params, result);
    setSavedScenarios(next);
    setScenarioName("");
    setStatusNotice({
      text: `Skenario "${trimmed}" tersimpan (${next.length}/6 slot terisi).`,
      tone: "info",
    });
  };

  const handleLoadScenario = (sc: SavedCreativeScenario) => {
    setSelectedCaseId(sc.caseId);
    setParams({ ...sc.params });
    setActiveTab("cycle");
    setStatusNotice({
      text: `Skenario "${sc.name}" dimuat kembali ke simulator.`,
      tone: "info",
    });
  };

  // Tab 1 Chart A: 10-Year IP Export Compounding vs Subcontracting
  const timelineChartOption = useMemo<echarts.EChartsCoreOption>(() => {
    const labels = result.timeline.map((t) => t.label);
    const isExports = timelineMode === "exports";
    return {
      ...TERMINAL_CHART_BASE,
      legend: {
        top: 0,
        right: 0,
        itemWidth: 12,
        itemHeight: 8,
        textStyle: { fontSize: 11, color: "#3F3D39" },
      },
      grid: { top: 36, left: 48, right: 20, bottom: 24, containLabel: true },
      xAxis: {
        type: "category",
        data: labels,
        axisLine: { lineStyle: { color: "#D6D1C7" } },
        axisLabel: { color: "#59554E", fontSize: 11 },
      },
      yAxis: {
        type: "value",
        name: isExports ? "USD Miliar Eq." : "Skor / %",
        nameTextStyle: { color: "#59554E", fontSize: 10 },
        splitLine: { lineStyle: { color: "#EDE9E0" } },
        axisLabel: { color: "#59554E", fontSize: 11 },
      },
      series: isExports
        ? [
            {
              name: "Ekspor Berbasis IP Orisinal ($M)",
              type: "line",
              smooth: true,
              symbol: "circle",
              symbolSize: 6,
              lineStyle: { width: 2.5, color: "#006BA2" },
              itemStyle: { color: "#006BA2" },
              areaStyle: { color: "rgba(0, 107, 162, 0.09)" },
              data: result.timeline.map((t) => t.exportWithIpUsd),
            },
            {
              name: "Jalur Subkontrak Murni ($M)",
              type: "line",
              smooth: true,
              symbol: "none",
              lineStyle: { width: 2, type: "dashed", color: "#E3120B" },
              itemStyle: { color: "#E3120B" },
              data: result.timeline.map((t) => t.exportSubcontractUsd),
            },
          ]
        : [
            {
              name: "Kesejahteraan Kreator Menengah",
              type: "line",
              smooth: true,
              lineStyle: { width: 2.5, color: "#146C43" },
              itemStyle: { color: "#146C43" },
              data: result.timeline.map((t) => t.midTierCreatorIdx),
            },
            {
              name: "Nilai Tambah Lokal (%)",
              type: "line",
              smooth: true,
              lineStyle: { width: 2.2, color: "#006BA2" },
              itemStyle: { color: "#006BA2" },
              data: result.timeline.map((t) => t.localCapturePct),
            },
          ],
    };
  }, [result.timeline, timelineMode]);

  // Tab 1 Chart B: USD 100 Value-Chain Capture across 4 Creative Subsectors
  const subsectorChartOption = useMemo<echarts.EChartsCoreOption>(() => {
    const labels = result.subsectors.map((s) => s.label);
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
        max: 105,
        name: "Alokasi per $100 Bruto",
        nameTextStyle: { color: "#59554E", fontSize: 10 },
        splitLine: { lineStyle: { color: "#EDE9E0" } },
        axisLabel: { color: "#59554E", fontSize: 11 },
      },
      series: [
        {
          name: "Pendapatan Bersih Studio Lokal",
          type: "bar",
          stack: "usd",
          barMaxWidth: 38,
          itemStyle: { color: "#006BA2" },
          data: result.subsectors.map((s) => s.localNetCaptureUsd),
        },
        {
          name: "Sewa IP Penerbit Asing",
          type: "bar",
          stack: "usd",
          barMaxWidth: 38,
          itemStyle: { color: "#66625A" },
          data: result.subsectors.map((s) => s.foreignIpRentUsd),
        },
        {
          name: "Potongan Platform Global",
          type: "bar",
          stack: "usd",
          barMaxWidth: 38,
          itemStyle: { color: "#B45309" },
          data: result.subsectors.map((s) => s.platformCutUsd),
        },
        {
          name: "Pajak Lintas Batas",
          type: "bar",
          stack: "usd",
          barMaxWidth: 38,
          itemStyle: { color: "#3EBCD2" },
          data: result.subsectors.map((s) => s.crossBorderTaxUsd),
        },
        {
          name: "Kebocoran Pembajakan",
          type: "bar",
          stack: "usd",
          barMaxWidth: 38,
          itemStyle: { color: "#E3120B" },
          data: result.subsectors.map((s) => s.piracyLossUsd),
        },
      ],
    };
  }, [result.subsectors]);

  // Tab 2 Chart A: Landes-Posner Inverted-U IP Enforcement Sweep
  const ipTradeoffOption = useMemo<echarts.EChartsCoreOption>(() => {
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
        data: ipTradeoffSweep.map((d) => `${d.ipEnforcement} pt`),
        axisLine: { lineStyle: { color: "#D6D1C7" } },
        axisLabel: { color: "#59554E", fontSize: 11 },
      },
      yAxis: [
        {
          type: "value",
          name: "Skor (0–100)",
          nameTextStyle: { color: "#59554E", fontSize: 10 },
          splitLine: { lineStyle: { color: "#EDE9E0" } },
          axisLabel: { color: "#59554E", fontSize: 11 },
        },
        {
          type: "value",
          name: "Pembajakan (%)",
          nameTextStyle: { color: "#E3120B", fontSize: 10 },
          splitLine: { show: false },
          axisLabel: { color: "#E3120B", fontSize: 11 },
        },
      ],
      series: [
        {
          name: "Kesejahteraan Kreator Netto",
          type: "line",
          smooth: true,
          lineStyle: { width: 2.5, color: "#006BA2" },
          itemStyle: { color: "#006BA2" },
          data: ipTradeoffSweep.map((d) => d.netCreatorWelfareIdx),
        },
        {
          name: "Inovasi Kumulatif & Remix",
          type: "line",
          smooth: true,
          lineStyle: { width: 2.5, color: "#146C43" },
          itemStyle: { color: "#146C43" },
          data: ipTradeoffSweep.map((d) => d.cumulativeInnovationIdx),
        },
        {
          name: "Pembajakan Efektif (%)",
          type: "bar",
          yAxisIndex: 1,
          barMaxWidth: 18,
          itemStyle: { color: "rgba(227, 18, 11, 0.25)" },
          data: ipTradeoffSweep.map((d) => d.effectivePiracyPct),
        },
      ],
    };
  }, [ipTradeoffSweep]);

  // Tab 2 Chart B: Original IP Share vs Creative Exports & Local Capture
  const originalIpOption = useMemo<echarts.EChartsCoreOption>(() => {
    return {
      ...TERMINAL_CHART_BASE,
      legend: {
        top: 0,
        right: 0,
        itemWidth: 12,
        itemHeight: 8,
        textStyle: { fontSize: 10.5, color: "#3F3D39" },
      },
      grid: { top: 36, left: 48, right: 48, bottom: 24, containLabel: true },
      xAxis: {
        type: "category",
        data: originalIpSweep.map((d) => `${d.originalIpShare}%`),
        axisLine: { lineStyle: { color: "#D6D1C7" } },
        axisLabel: { color: "#59554E", fontSize: 11 },
      },
      yAxis: [
        {
          type: "value",
          name: "Ekspor ($M)",
          nameTextStyle: { color: "#006BA2", fontSize: 10 },
          splitLine: { lineStyle: { color: "#EDE9E0" } },
          axisLabel: { color: "#006BA2", fontSize: 11 },
        },
        {
          type: "value",
          name: "Nilai Lokal (%)",
          nameTextStyle: { color: "#146C43", fontSize: 10 },
          splitLine: { show: false },
          axisLabel: { color: "#146C43", fontSize: 11 },
        },
      ],
      series: [
        {
          name: "Ekspor Jasa Kreatif ($M)",
          type: "line",
          smooth: true,
          lineStyle: { width: 2.5, color: "#006BA2" },
          itemStyle: { color: "#006BA2" },
          data: originalIpSweep.map((d) => d.creativeExportBillionUsd),
        },
        {
          name: "Porsi Nilai Tambah Lokal (%)",
          type: "line",
          yAxisIndex: 1,
          smooth: true,
          lineStyle: { width: 2.2, color: "#146C43" },
          itemStyle: { color: "#146C43" },
          data: originalIpSweep.map((d) => d.localIpValueCapturePct),
        },
      ],
    };
  }, [originalIpSweep]);

  // Tab 2 Chart C: Platform Take-Rate vs Cross-Border Tax Friction
  const takeRateSweepOption = useMemo<echarts.EChartsCoreOption>(() => {
    const isMid = takeRateMetric === "midtier";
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
        data: takeRateSweep.map((d) => `${d.platformTakeRate}%`),
        axisLine: { lineStyle: { color: "#D6D1C7" } },
        axisLabel: { color: "#59554E", fontSize: 11 },
      },
      yAxis: {
        type: "value",
        name: isMid ? "Indeks Kreator Menengah" : "Nilai Tambah Lokal (%)",
        nameTextStyle: { color: "#59554E", fontSize: 10 },
        splitLine: { lineStyle: { color: "#EDE9E0" } },
        axisLabel: { color: "#59554E", fontSize: 11 },
      },
      series: [
        {
          name: "Friksi Pajak Lintas Batas Tinggi (35%)",
          type: "line",
          smooth: true,
          lineStyle: { width: 2.2, color: "#E3120B" },
          itemStyle: { color: "#E3120B" },
          data: takeRateSweep.map((d) =>
            isMid ? d.midTierHighTaxIdx : d.localCaptureHighTaxPct
          ),
        },
        {
          name: "Perjanjian Pajak Rendah (8%)",
          type: "line",
          smooth: true,
          lineStyle: { width: 2.5, color: "#146C43" },
          itemStyle: { color: "#146C43" },
          data: takeRateSweep.map((d) =>
            isMid ? d.midTierLowTaxIdx : d.localCaptureLowTaxPct
          ),
        },
      ],
    };
  }, [takeRateSweep, takeRateMetric]);

  // Tab 3 Chart: Global & Indonesian Case Study Comparison
  const globalBenchmarkOption = useMemo<echarts.EChartsCoreOption>(() => {
    const labels = globalBenchmarks.map((b) => b.cs.shortLabel);
    const isExp = globalMode === "exports_ip";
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
        name: isExp ? "Ekspor ($M) / Nilai (%)" : "Indeks / Poin",
        nameTextStyle: { color: "#59554E", fontSize: 10 },
        splitLine: { lineStyle: { color: "#EDE9E0" } },
        axisLabel: { color: "#59554E", fontSize: 11 },
      },
      series: [
        {
          name: isExp
            ? "Ekspor Jasa Kreatif ($M Eq.)"
            : "Kesejahteraan Kreator Menengah",
          type: "bar",
          barMaxWidth: 26,
          itemStyle: { color: "#006BA2" },
          data: globalBenchmarks.map((b) =>
            isExp ? b.sim.creativeExportBillionUsd : b.sim.midTierCreatorIdx
          ),
        },
        {
          name: isExp
            ? "Porsi Nilai Tambah Lokal (%)"
            : "Transparansi Royalti Input (poin)",
          type: "bar",
          barMaxWidth: 26,
          itemStyle: { color: "#146C43" },
          data: globalBenchmarks.map((b) =>
            isExp
              ? b.sim.localIpValueCapturePct
              : b.cs.defaultParams.royaltyTransparency
          ),
        },
      ],
    };
  }, [globalBenchmarks, globalMode]);

  return (
    <section
      id="creative-ip-simulator"
      className="glass-bento p-5 space-y-5 scroll-mt-28"
    >
      {/* Header & Case Study Strip */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E6E2DA] pb-3.5">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#59554E]">
            <Sparkles className="h-3.5 w-3.5 text-[#006BA2]" aria-hidden="true" />
            <span>Keseimbangan HKI Landes–Posner</span>
            <span aria-hidden="true">·</span>
            <span>Ekonomi Superstar Rosen</span>
            <span aria-hidden="true">·</span>
            <span>Kredit HKI &amp; Ekspor Jasa Digital</span>
          </div>
          <h2 className="mt-1 font-serif text-xl font-bold leading-snug text-[#121212]">
            Simulator Ekonomi Kreatif, Hak Cipta &amp; Ekspor Jasa Digital
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-[#59554E] max-w-4xl">
            Simulasikan pergeseran studio lokal dari subkontrak vendor menjadi pemilik IP orisinal, kurva keseimbangan perlindungan hak cipta vs inovasi kumulatif, potongan platform global, dan dampaknya pada ekspor jasa digital.
          </p>
        </div>

        <button
          type="button"
          onClick={handleReset}
          className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-[#D6D1C7] bg-white px-3 py-1.5 text-xs font-semibold text-[#121212] transition-colors duration-150 hover:border-[#E3120B] hover:text-[#E3120B]"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          Reset Basis RI Gim
        </button>
      </div>

      {/* Case Selector Strip */}
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="mr-1 text-[11px] font-semibold text-[#59554E]">
          Ekosistem &amp; Benchmark:
        </span>
        {CREATIVE_CASE_STUDIES.map((cs) => {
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
          title="Ekspor Jasa & Royalti Kreatif"
          value={`$${result.creativeExportBillionUsd.toFixed(1)} M`}
          deltaText={`Thn 10 IP: $${result.timeline[9].exportWithIpUsd.toFixed(1)} M`}
          deltaTone={
            result.creativeExportBillionUsd >= 34
              ? "positive"
              : result.creativeExportBillionUsd >= 20
              ? "neutral"
              : "warning"
          }
          meta={[
            `IP Orisinal ${params.originalIpShare}%`,
            `Lokalisasi ${params.localizationExport} pt`,
          ]}
        />
        <KpiCard
          title="Nilai Tambah Studio Lokal"
          value={`${result.localIpValueCapturePct.toFixed(1)}%`}
          deltaText={`Kebocoran Pirasi: ${result.effectivePiracyPct.toFixed(1)}%`}
          deltaTone={
            result.localIpValueCapturePct >= 48
              ? "positive"
              : result.localIpValueCapturePct >= 36
              ? "neutral"
              : "negative"
          }
          meta={[
            `Take-Rate ${params.platformTakeRate}%`,
            `Pajak Batas ${params.crossBorderTaxFriction}%`,
          ]}
        />
        <KpiCard
          title="Kesejahteraan Kreator Menengah"
          value={`${result.midTierCreatorIdx.toFixed(0)} / 100`}
          deltaText={`Inovasi Kumulatif: ${result.cumulativeInnovationIdx.toFixed(0)}/100`}
          deltaTone={
            result.midTierCreatorIdx >= 60
              ? "positive"
              : result.midTierCreatorIdx >= 47
              ? "neutral"
              : "negative"
          }
          meta={[
            `LMKN/Audit ${params.royaltyTransparency} pt`,
            `Kredit HKI ${params.ipFinancingAccess} pt`,
          ]}
        />
        <KpiCard
          title="Status Rezim Ekosistem HKI"
          value={`${result.netCreatorWelfareIdx.toFixed(0)} / 100`}
          deltaText={result.ecosystemStatus}
          deltaTone={statusTone(result.ecosystemStatus)}
          meta={[
            `Penegakan HKI ${params.ipEnforcement} pt`,
            `AI & Lisensi ${params.aiRemixEfficiency} pt`,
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
              Prasetel Kebijakan HKI &amp; Ekspor Kreatif
            </div>
            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {CREATIVE_PRESETS.map((preset) => (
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

          {/* Group 1: Institusi HKI, Pembiayaan & Inovasi */}
          <div className="rounded-lg border border-[#D6D1C7] bg-white p-4 space-y-3">
            <div className="border-b border-[#EDE9E0] pb-2 text-xs font-semibold text-[#121212]">
              Tata Kelola HKI, Pembiayaan &amp; Inovasi
            </div>
            {IP_INSTITUTION_SLIDERS.map((s) => (
              <div key={s.key} className="space-y-1">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <label
                    htmlFor={`creative-${s.key}`}
                    className="font-medium text-[#121212]"
                  >
                    {s.label}
                  </label>
                  <span className="font-mono-tabular shrink-0 font-bold text-[#006BA2]">
                    {params[s.key]} {s.unit}
                  </span>
                </div>
                <input
                  id={`creative-${s.key}`}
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

          {/* Group 2: Talenta Ekspor & Friksi Platform */}
          <div className="rounded-lg border border-[#D6D1C7] bg-white p-4 space-y-3">
            <div className="border-b border-[#EDE9E0] pb-2 text-xs font-semibold text-[#121212]">
              Talenta Ekspor &amp; Friksi Platform Global
            </div>
            {MARKET_FRICTION_SLIDERS.map((s) => (
              <div key={s.key} className="space-y-1">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <label
                    htmlFor={`creative-${s.key}`}
                    className="font-medium text-[#121212]"
                  >
                    {s.label}
                  </label>
                  <span className="font-mono-tabular shrink-0 font-bold text-[#E3120B]">
                    {params[s.key]} {s.unit}
                  </span>
                </div>
                <input
                  id={`creative-${s.key}`}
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
            aria-label="Tab analisis simulator ekonomi kreatif"
            className="flex items-center gap-1 overflow-x-auto rounded-md border border-[#D6D1C7] bg-[#FAF8F5] p-1"
          >
            {[
              { id: "cycle" as const, label: "Siklus IP 10 Thn & Nilai", icon: Sparkles },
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

          {/* Policy Diagnosis */}
          <div className="rounded-lg border border-[#D6D1C7] bg-white px-4 py-3 space-y-1">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-[#59554E]">
                Interpretasi Rezim Ekosistem ({activeCase.shortLabel})
              </span>
              <span
                className="font-mono-tabular font-bold"
                style={{ color: statusColor(result.ecosystemStatus) }}
              >
                {result.ecosystemStatus}
              </span>
            </div>
            <p className="text-xs leading-relaxed text-[#2C2A27]">
              {result.policySummary}
            </p>
          </div>

          {/* TAB 1: 10-YEAR IP CYCLE & SUBSECTOR VALUE DECOMPOSITION */}
          {activeTab === "cycle" && (
            <div className="space-y-4">
              <ChartContainer
                title="Lintasan 10 Tahun — Kepemilikan IP Orisinal vs Subkontrak Murni"
                subtitle="Efek penggandaan royalti katalog IP jangka panjang dibanding proyek vendor outsourcing"
                option={timelineChartOption}
                height={265}
                rightSlot={
                  <div className="flex items-center gap-1 rounded border border-[#D6D1C7] bg-[#FAF8F5] p-0.5">
                    <button
                      type="button"
                      onClick={() => setTimelineMode("exports")}
                      className={`whitespace-nowrap shrink-0 rounded px-2 py-1 text-[11px] font-medium transition-colors ${
                        timelineMode === "exports"
                          ? "bg-[#121212] text-white"
                          : "text-[#3F3D39] hover:text-[#121212]"
                      }`}
                    >
                      Ekspor ($M)
                    </button>
                    <button
                      type="button"
                      onClick={() => setTimelineMode("creators")}
                      className={`whitespace-nowrap shrink-0 rounded px-2 py-1 text-[11px] font-medium transition-colors ${
                        timelineMode === "creators"
                          ? "bg-[#121212] text-white"
                          : "text-[#3F3D39] hover:text-[#121212]"
                      }`}
                    >
                      Kreator &amp; Nilai
                    </button>
                  </div>
                }
              />

              <ChartContainer
                title="Pembagian Setiap $100 Pendapatan Bruto di 4 Subsektor Kreatif"
                subtitle="Distribusi nilai antara studio lokal, sewa IP asing, potongan platform, pajak lintas batas, dan pembajakan"
                option={subsectorChartOption}
                height={270}
              />

              {/* Subsector Breakdown Table */}
              <div className="overflow-x-auto rounded-lg border border-[#D6D1C7] bg-white">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#E6E2DA] bg-[#FAF8F5] text-[11px] font-semibold text-[#59554E]">
                    <tr>
                      <th className="px-3 py-2">Subsektor Kreatif</th>
                      <th className="px-3 py-2 text-right">Pembajakan</th>
                      <th className="px-3 py-2 text-right">Platform &amp; Pajak</th>
                      <th className="px-3 py-2 text-right">Sewa IP Asing</th>
                      <th className="px-3 py-2 text-right">Studio Lokal</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EDE9E0]">
                    {result.subsectors.map((s) => (
                      <tr key={s.subsectorId} className="hover:bg-[#FAF8F5]/70">
                        <td className="px-3 py-2">
                          <div className="font-semibold text-[#121212]">
                            {s.label}
                          </div>
                          <div className="text-[11px] text-[#59554E]">
                            {s.examples}
                          </div>
                        </td>
                        <td className="font-mono-tabular px-3 py-2 text-right text-[#E3120B]">
                          -${s.piracyLossUsd.toFixed(1)}
                        </td>
                        <td className="font-mono-tabular px-3 py-2 text-right text-[#B45309]">
                          -${(s.platformCutUsd + s.crossBorderTaxUsd).toFixed(1)}
                        </td>
                        <td className="font-mono-tabular px-3 py-2 text-right text-[#59554E]">
                          -${s.foreignIpRentUsd.toFixed(1)}
                        </td>
                        <td className="font-mono-tabular px-3 py-2 text-right font-bold text-[#006BA2]">
                          ${s.localNetCaptureUsd.toFixed(1)}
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
                title="Sensitivitas 1 — Kurva Trade-Off HKI Landes–Posner (15 s.d. 95 Poin)"
                subtitle="Kesejahteraan kreator memuncak di zona penegakan seimbang (~70–76 poin); regulasi terlalu kaku menekan inovasi kumulatif"
                option={ipTradeoffOption}
                height={250}
              />

              <ChartContainer
                title="Sensitivitas 2 — Ekspansi Kepemilikan IP Orisinal (10%–85%)"
                subtitle="Dampak kenaikan porsi IP mandiri terhadap lonjakan ekspor jasa digital dan penangkapan nilai lokal"
                option={originalIpOption}
                height={240}
              />

              <ChartContainer
                title="Sensitivitas 3 — Potongan Platform Global & Friksi Pajak Lintas Batas"
                subtitle="Pengaruh komisi toko aplikasi/streaming (10%–45%) terhadap pendapatan kreator kelas menengah"
                option={takeRateSweepOption}
                height={240}
                rightSlot={
                  <div className="flex items-center gap-1 rounded border border-[#D6D1C7] bg-[#FAF8F5] p-0.5">
                    <button
                      type="button"
                      onClick={() => setTakeRateMetric("midtier")}
                      className={`whitespace-nowrap shrink-0 rounded px-2 py-1 text-[11px] font-medium transition-colors ${
                        takeRateMetric === "midtier"
                          ? "bg-[#121212] text-white"
                          : "text-[#3F3D39] hover:text-[#121212]"
                      }`}
                    >
                      Kreator Menengah
                    </button>
                    <button
                      type="button"
                      onClick={() => setTakeRateMetric("capture")}
                      className={`whitespace-nowrap shrink-0 rounded px-2 py-1 text-[11px] font-medium transition-colors ${
                        takeRateMetric === "capture"
                          ? "bg-[#121212] text-white"
                          : "text-[#3F3D39] hover:text-[#121212]"
                      }`}
                    >
                      Nilai Lokal (%)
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
                title="Perbandingan Ekosistem Kreatif — Indonesia vs Benchmark Global"
                subtitle="Bandingkan skala ekspor jasa kreatif, nilai tambah IP lokal, kesejahteraan kreator, dan transparansi royalti"
                option={globalBenchmarkOption}
                height={265}
                rightSlot={
                  <div className="flex items-center gap-1 rounded border border-[#D6D1C7] bg-[#FAF8F5] p-0.5">
                    <button
                      type="button"
                      onClick={() => setGlobalMode("exports_ip")}
                      className={`whitespace-nowrap shrink-0 rounded px-2 py-1 text-[11px] font-medium transition-colors ${
                        globalMode === "exports_ip"
                          ? "bg-[#121212] text-white"
                          : "text-[#3F3D39] hover:text-[#121212]"
                      }`}
                    >
                      Ekspor vs Nilai Lokal
                    </button>
                    <button
                      type="button"
                      onClick={() => setGlobalMode("midtier_royalty")}
                      className={`whitespace-nowrap shrink-0 rounded px-2 py-1 text-[11px] font-medium transition-colors ${
                        globalMode === "midtier_royalty"
                          ? "bg-[#121212] text-white"
                          : "text-[#3F3D39] hover:text-[#121212]"
                      }`}
                    >
                      Kreator vs Royalti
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
                      <span>Ekspor: ${sim.creativeExportBillionUsd.toFixed(1)} M</span>
                      <span>Lokal: {sim.localIpValueCapturePct.toFixed(1)}%</span>
                      <span>Kreator: {sim.midTierCreatorIdx.toFixed(0)}</span>
                      <span>Inovasi: {sim.cumulativeInnovationIdx.toFixed(0)}</span>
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
                      Simpan Skenario Ekosistem Kreatif (Maks. 6 Slot)
                    </h3>
                    <p className="text-[11px] text-[#59554E]">
                      Simpan konfigurasi parameter HKI &amp; ekspor digital saat ini di browser untuk dibandingkan.
                    </p>
                  </div>
                  {savedScenarios.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setSavedScenarios(clearCreativeScenarios());
                        setStatusNotice({
                          text: "Semua skenario kreatif tersimpan telah dihapus.",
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
                    placeholder="Contoh: Kredit HKI 75 pt + IP Orisinal 65%"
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
                  Belum ada skenario ekonomi kreatif tersimpan. Atur slider di kiri lalu simpan skenario untuk membandingkan hasilnya.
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
                              {sc.caseLabel} · {sc.ecosystemStatus}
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
                                setSavedScenarios(deleteCreativeScenario(sc.id))
                              }
                              className="rounded border border-[#D6D1C7] bg-white p-1 text-[#59554E] hover:border-[#B91C1C] hover:text-[#B91C1C]"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </div>

                        <div className="font-mono-tabular flex flex-wrap items-center gap-3 text-[11px] text-[#3F3D39]">
                          <span>Ekspor: ${sc.creativeExportBillionUsd.toFixed(1)} M</span>
                          <span>Lokal: {sc.localIpValueCapturePct.toFixed(1)}%</span>
                          <span>Kreator: {sc.midTierCreatorIdx.toFixed(0)}/100</span>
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
                          <th className="px-3 py-2 text-right">Ekspor ($M)</th>
                          <th className="px-3 py-2 text-right">Nilai Lokal</th>
                          <th className="px-3 py-2 text-right">Kreator Menengah</th>
                          <th className="px-3 py-2 text-right">Inovasi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EDE9E0]">
                        {savedScenarios.map((sc) => (
                          <tr key={`tbl-${sc.id}`}>
                            <td className="px-3 py-2 font-semibold text-[#121212]">
                              {sc.name}
                            </td>
                            <td className="font-mono-tabular px-3 py-2 text-right">
                              ${sc.creativeExportBillionUsd.toFixed(1)} M
                            </td>
                            <td className="font-mono-tabular px-3 py-2 text-right">
                              {sc.localIpValueCapturePct.toFixed(1)}%
                            </td>
                            <td className="font-mono-tabular px-3 py-2 text-right">
                              {sc.midTierCreatorIdx.toFixed(0)}/100
                            </td>
                            <td className="font-mono-tabular px-3 py-2 text-right font-bold">
                              {sc.cumulativeInnovationIdx.toFixed(0)}/100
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
