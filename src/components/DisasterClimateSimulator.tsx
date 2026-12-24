import { useMemo, useState } from "react";
import * as echarts from "echarts";
import {
  Bookmark,
  CloudLightning,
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
  DEFAULT_DISASTER_PARAMS,
  DISASTER_CASE_STUDIES,
  DISASTER_PRESETS,
  DisasterCaseStudy,
  DisasterClimateParams,
  DisasterSystemStatus,
  SavedDisasterScenario,
  buildMitigationBcrSweep,
  buildParametricSamaritanSweep,
  buildPayoutLagSweep,
  clearDisasterScenarios,
  deleteDisasterScenario,
  loadSavedDisasterScenarios,
  runDisasterClimateSimulation,
  saveDisasterScenario,
} from "../engines/disasterClimateEngine";

type DisasterTab = "dynamics" | "sensitivity" | "cases" | "scenarios";
type TimelineMode = "output_rebound" | "fiscal_shock";
type GlobalMode = "loss_recovery" | "insurance_deficit";

function statusColor(status: DisasterSystemStatus): string {
  if (status === "Ketahanan Iklim & Parametrik Optimal") return "#146C43";
  if (status === "Rekonstruksi Terkendali & Adaptasi Tumbuh") return "#006BA2";
  if (status === "Jebakan Bantuan Ad-Hoc & Defisit Fiskal") return "#B45309";
  return "#E3120B";
}

function statusTone(
  status: DisasterSystemStatus
): "positive" | "negative" | "warning" | "neutral" {
  if (status === "Ketahanan Iklim & Parametrik Optimal") return "positive";
  if (status === "Rekonstruksi Terkendali & Adaptasi Tumbuh") return "neutral";
  if (status === "Jebakan Bantuan Ad-Hoc & Defisit Fiskal") return "warning";
  return "negative";
}

interface SliderSpec {
  key: keyof DisasterClimateParams;
  label: string;
  min: number;
  max: number;
  step: number;
  unit: string;
  hint: string;
}

const MITIGATION_SLIDERS: SliderSpec[] = [
  {
    key: "hazardIntensityIdx",
    label: "Intensitas Bahaya Alam & Iklim",
    min: 10,
    max: 95,
    step: 1,
    unit: "poin",
    hint: "Skala paparan gempa bumi, banjir rob, topan, serta anomali iklim ekstrem.",
  },
  {
    key: "mitigationAdaptationInvest",
    label: "Investasi Mitigasi & Adaptasi Pra-Bencana",
    min: 0.2,
    max: 4.0,
    step: 0.1,
    unit: "% PDB",
    hint: "Anggaran tanggul pesisir, drainase kota, restorasi mangrove & penguatan infrastruktur.",
  },
  {
    key: "buildingCodeResilience",
    label: "Ketahanan Kode Bangunan & Tata Ruang",
    min: 15,
    max: 95,
    step: 1,
    unit: "poin",
    hint: "Kepatuhan standar tahan gempa/banjir dan pembatasan izin di zona rawan likuifaksi.",
  },
  {
    key: "earlyWarningCoverage",
    label: "Cakupan Sistem Peringatan Dini",
    min: 20,
    max: 98,
    step: 1,
    unit: "%",
    hint: "Jangkauan sensor tsunami/cuaca & kesiapsiagaan evakuasi tingkat desa/kota.",
  },
  {
    key: "buildBackBetterStrength",
    label: "Kualitas Rekonstruksi (Build Back Better)",
    min: 10,
    max: 95,
    step: 1,
    unit: "poin",
    hint: "Membangun kembali lebih tahan iklim agar aset produktif tidak berulang kali hancur.",
  },
];

const FINANCING_SLIDERS: SliderSpec[] = [
  {
    key: "parametricInsuranceShare",
    label: "Porsi Asuransi Parametrik & CAT Bond",
    min: 0,
    max: 85,
    step: 1,
    unit: "%",
    hint: "Pencairan otomatis berbasis indeks gempa/curah hujan untuk memotong jeda likuiditas.",
  },
  {
    key: "emergencyReserveBufferPct",
    label: "Cadangan Dana Siap Pakai (PFB)",
    min: 0.2,
    max: 3.5,
    step: 0.1,
    unit: "% PDB",
    hint: "Ukuran Pooling Fund Bencana atau dana abadi kontinjensi pra-bencana.",
  },
  {
    key: "payoutDisbursementLagDays",
    label: "Jeda Pencairan Dana Pemulihan",
    min: 5,
    max: 180,
    step: 5,
    unit: "hari",
    hint: "Keterlambatan birokrasi klaim memperpanjang terhentinya aktivitas ekonomi UMKM & warga.",
  },
  {
    key: "aidSamaritanHazardIdx",
    label: "Risiko Bantuan Ad-Hoc (Samaritan's Dilemma)",
    min: 10,
    max: 90,
    step: 1,
    unit: "poin",
    hint: "Ekspektasi talangan darurat tanpa syarat yang menurunkan minat membeli asuransi mandiri.",
  },
  {
    key: "fiscalDebtHeadroomIdx",
    label: "Ruang Fiskal & Kredit Kontinjensi",
    min: 20,
    max: 95,
    step: 1,
    unit: "poin",
    hint: "Kapasitas APBN/APBD menyerap syok bencana serta akses fasilitas CAT-DDO.",
  },
];

export function DisasterClimateSimulator() {
  const [activeTab, setActiveTab] = useState<DisasterTab>("dynamics");
  const [selectedCaseId, setSelectedCaseId] = useState<string>(
    DISASTER_CASE_STUDIES[0].id
  );
  const [params, setParams] = useState<DisasterClimateParams>({
    ...DEFAULT_DISASTER_PARAMS,
  });
  const [timelineMode, setTimelineMode] =
    useState<TimelineMode>("output_rebound");
  const [globalMode, setGlobalMode] = useState<GlobalMode>("loss_recovery");
  const [savedScenarios, setSavedScenarios] = useState<SavedDisasterScenario[]>(
    () => loadSavedDisasterScenarios()
  );
  const [scenarioName, setScenarioName] = useState<string>("");
  const [statusNotice, setStatusNotice] = useState<{
    text: string;
    tone: "info" | "warn";
  } | null>(null);

  const activeCase =
    DISASTER_CASE_STUDIES.find((c) => c.id === selectedCaseId) ??
    DISASTER_CASE_STUDIES[0];

  const result = useMemo(
    () => runDisasterClimateSimulation(params),
    [params]
  );

  const mitigationSweep = useMemo(
    () => (activeTab === "sensitivity" ? buildMitigationBcrSweep(params) : []),
    [activeTab, params]
  );

  const lagSweep = useMemo(
    () => (activeTab === "sensitivity" ? buildPayoutLagSweep(params) : []),
    [activeTab, params]
  );

  const parametricSweep = useMemo(
    () =>
      activeTab === "sensitivity"
        ? buildParametricSamaritanSweep(params)
        : [],
    [activeTab, params]
  );

  const globalBenchmarks = useMemo(() => {
    return DISASTER_CASE_STUDIES.map((cs) => ({
      cs,
      sim: runDisasterClimateSimulation(cs.defaultParams),
    }));
  }, []);

  const handleSelectCase = (id: string) => {
    const next = DISASTER_CASE_STUDIES.find((c) => c.id === id);
    if (!next) return;
    setSelectedCaseId(id);
    setParams({ ...next.defaultParams });
    setStatusNotice({
      text: `Studi kasus ${next.shortLabel} dimuat (${next.categoryTag}).`,
      tone: "info",
    });
  };

  const handleApplyPreset = (presetId: string) => {
    const preset = DISASTER_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setParams({ ...preset.params });
    setStatusNotice({
      text: `Prasetel "${preset.label}" diterapkan ke simulator bencana dan iklim.`,
      tone: "info",
    });
  };

  const handleReset = () => {
    setSelectedCaseId(DISASTER_CASE_STUDIES[0].id);
    setParams({ ...DEFAULT_DISASTER_PARAMS });
    setStatusNotice({
      text: "Parameter dikembalikan ke basis Pooling Fund Bencana (PFB) Indonesia.",
      tone: "info",
    });
  };

  const handleLoadCase = (cs: DisasterCaseStudy) => {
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
    const next = saveDisasterScenario(trimmed, activeCase, params, result);
    setSavedScenarios(next);
    setScenarioName("");
    setStatusNotice({
      text: `Skenario "${trimmed}" tersimpan (${next.length}/6 slot terisi).`,
      tone: "info",
    });
  };

  const handleLoadScenario = (sc: SavedDisasterScenario) => {
    setSelectedCaseId(sc.caseId);
    setParams({ ...sc.params });
    setActiveTab("dynamics");
    setStatusNotice({
      text: `Skenario "${sc.name}" dimuat kembali ke simulator.`,
      tone: "info",
    });
  };

  // Tab 1 Chart A: 12-Year Capital/Output Recovery & Fiscal Deficit
  const timelineChartOption = useMemo<echarts.EChartsCoreOption>(() => {
    const labels = result.timeline.map((t) => t.label);
    const isOutput = timelineMode === "output_rebound";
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
      yAxis: isOutput
        ? [
            {
              type: "value",
              name: "Indeks Output (100)",
              nameTextStyle: { color: "#146C43", fontSize: 10 },
              splitLine: { lineStyle: { color: "#EDE9E0" } },
              axisLabel: { color: "#146C43", fontSize: 11 },
            },
            {
              type: "value",
              name: "Dividen Adaptasi (%)",
              nameTextStyle: { color: "#006BA2", fontSize: 10 },
              splitLine: { show: false },
              axisLabel: { color: "#006BA2", fontSize: 11 },
            },
          ]
        : [
            {
              type: "value",
              name: "Defisit Fiskal (% PDB)",
              nameTextStyle: { color: "#E3120B", fontSize: 10 },
              splitLine: { lineStyle: { color: "#EDE9E0" } },
              axisLabel: { color: "#E3120B", fontSize: 11 },
            },
          ],
      series: isOutput
        ? [
            {
              name: "Output Modal — Strategi Aktif (Syok Thn 3)",
              type: "line",
              smooth: true,
              lineStyle: { width: 2.5, color: "#146C43" },
              itemStyle: { color: "#146C43" },
              data: result.timeline.map((t) => t.capitalOutputIdx),
            },
            {
              name: "Jalur Reaktif Tanpa Mitigasi",
              type: "line",
              smooth: true,
              lineStyle: { width: 2, type: "dashed", color: "#E3120B" },
              itemStyle: { color: "#E3120B" },
              data: result.timeline.map((t) => t.reactiveNoMitigationIdx),
            },
            {
              name: "Keunggulan Kumulatif Adaptasi (%)",
              type: "bar",
              yAxisIndex: 1,
              barMaxWidth: 18,
              itemStyle: { color: "rgba(0, 107, 162, 0.25)" },
              data: result.timeline.map((t) => t.cumulativeAdaptationGainPct),
            },
          ]
        : [
            {
              name: "Defisit Fiskal dgn Parametrik & PFB (% PDB)",
              type: "line",
              smooth: true,
              lineStyle: { width: 2.5, color: "#006BA2" },
              itemStyle: { color: "#006BA2" },
              areaStyle: { color: "rgba(0, 107, 162, 0.08)" },
              data: result.timeline.map((t) => t.fiscalDeficitPctGdp),
            },
            {
              name: "Defisit Fiskal Reaktif Tanpa Asuransi (% PDB)",
              type: "line",
              smooth: true,
              lineStyle: { width: 2, type: "dashed", color: "#E3120B" },
              itemStyle: { color: "#E3120B" },
              data: result.timeline.map((t) => t.reactiveDeficitPctGdp),
            },
          ],
    };
  }, [result.timeline, timelineMode]);

  // Tab 1 Chart B: 4 Exposure Segments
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
          name: "Asuransi / Kemiskinan",
          nameTextStyle: { color: "#006BA2", fontSize: 10 },
          splitLine: { lineStyle: { color: "#EDE9E0" } },
          axisLabel: { color: "#006BA2", fontSize: 11 },
        },
        {
          type: "value",
          name: "Kerugian (% PDB)",
          nameTextStyle: { color: "#E3120B", fontSize: 10 },
          splitLine: { show: false },
          axisLabel: { color: "#E3120B", fontSize: 11 },
        },
      ],
      series: [
        {
          name: "Cakupan Asuransi (%)",
          type: "bar",
          barMaxWidth: 26,
          itemStyle: { color: "#006BA2" },
          data: result.segments.map((s) => s.insuranceCoveragePct),
        },
        {
          name: "Indeks Risiko Kemiskinan (0–100)",
          type: "bar",
          barMaxWidth: 26,
          itemStyle: { color: "#B45309" },
          data: result.segments.map((s) => s.povertyRiskIdx),
        },
        {
          name: "Kerugian Langsung (% PDB)",
          type: "line",
          yAxisIndex: 1,
          smooth: true,
          lineStyle: { width: 2.5, color: "#E3120B" },
          itemStyle: { color: "#E3120B" },
          data: result.segments.map((s) => s.directLossPctGdp),
        },
      ],
    };
  }, [result.segments]);

  // Tab 2 Chart A: Mitigation & Adaptation Investment vs EAL & BCR
  const mitigationSweepOption = useMemo<echarts.EChartsCoreOption>(() => {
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
        data: mitigationSweep.map(
          (d) => `${d.mitigationAdaptationInvest.toFixed(1)}%`
        ),
        axisLine: { lineStyle: { color: "#D6D1C7" } },
        axisLabel: { color: "#59554E", fontSize: 11 },
      },
      yAxis: [
        {
          type: "value",
          name: "Kerugian (% PDB)",
          nameTextStyle: { color: "#E3120B", fontSize: 10 },
          splitLine: { lineStyle: { color: "#EDE9E0" } },
          axisLabel: { color: "#E3120B", fontSize: 11 },
        },
        {
          type: "value",
          name: "Rasio Manfaat-Biaya (x)",
          nameTextStyle: { color: "#146C43", fontSize: 10 },
          splitLine: { show: false },
          axisLabel: { color: "#146C43", fontSize: 11 },
        },
      ],
      series: [
        {
          name: "Total Kerugian Ekonomi (% PDB)",
          type: "line",
          smooth: true,
          lineStyle: { width: 2.5, color: "#E3120B" },
          itemStyle: { color: "#E3120B" },
          data: mitigationSweep.map((d) => d.totalEconomicLossPctGdp),
        },
        {
          name: "Kerugian Aset Langsung / EAL (% PDB)",
          type: "line",
          smooth: true,
          lineStyle: { width: 2, type: "dashed", color: "#B45309" },
          itemStyle: { color: "#B45309" },
          data: mitigationSweep.map((d) => d.expectedAnnualLossPctGdp),
        },
        {
          name: "Rasio Manfaat-Biaya Adaptasi (BCR)",
          type: "bar",
          yAxisIndex: 1,
          barMaxWidth: 18,
          itemStyle: { color: "rgba(20, 108, 67, 0.32)" },
          data: mitigationSweep.map((d) => d.adaptationBcrRatio),
        },
      ],
    };
  }, [mitigationSweep]);

  // Tab 2 Chart B: Payout Disbursement Lag vs Indirect Output Loss & Poverty Trap
  const lagSweepOption = useMemo<echarts.EChartsCoreOption>(() => {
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
        data: lagSweep.map((d) => `${d.payoutDisbursementLagDays} hr`),
        axisLine: { lineStyle: { color: "#D6D1C7" } },
        axisLabel: { color: "#59554E", fontSize: 11 },
      },
      yAxis: [
        {
          type: "value",
          name: "Output Hilang (% PDB)",
          nameTextStyle: { color: "#E3120B", fontSize: 10 },
          splitLine: { lineStyle: { color: "#EDE9E0" } },
          axisLabel: { color: "#E3120B", fontSize: 11 },
        },
        {
          type: "value",
          name: "Pemulihan (bln) / Miskin (%)",
          nameTextStyle: { color: "#B45309", fontSize: 10 },
          splitLine: { show: false },
          axisLabel: { color: "#B45309", fontSize: 11 },
        },
      ],
      series: [
        {
          name: "Kerugian Output Tidak Langsung (% PDB)",
          type: "line",
          smooth: true,
          lineStyle: { width: 2.5, color: "#E3120B" },
          itemStyle: { color: "#E3120B" },
          data: lagSweep.map((d) => d.indirectOutputLossPctGdp),
        },
        {
          name: "Waktu Pemulihan Ekonomi (Bulan)",
          type: "line",
          yAxisIndex: 1,
          smooth: true,
          lineStyle: { width: 2.4, color: "#006BA2" },
          itemStyle: { color: "#006BA2" },
          data: lagSweep.map((d) => d.recoveryMonths),
        },
        {
          name: "Risiko Jatuh Miskin Baru (%)",
          type: "bar",
          yAxisIndex: 1,
          barMaxWidth: 16,
          itemStyle: { color: "rgba(180, 83, 9, 0.3)" },
          data: lagSweep.map((d) => d.povertyTrapRiskPct),
        },
      ],
    };
  }, [lagSweep]);

  // Tab 2 Chart C: Parametric Insurance Share under High vs Low Samaritan's Dilemma
  const parametricSweepOption = useMemo<echarts.EChartsCoreOption>(() => {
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
        data: parametricSweep.map((d) => `${d.parametricInsuranceShare}%`),
        axisLine: { lineStyle: { color: "#D6D1C7" } },
        axisLabel: { color: "#59554E", fontSize: 11 },
      },
      yAxis: [
        {
          type: "value",
          name: "Syok Defisit (% PDB)",
          nameTextStyle: { color: "#E3120B", fontSize: 10 },
          splitLine: { lineStyle: { color: "#EDE9E0" } },
          axisLabel: { color: "#E3120B", fontSize: 11 },
        },
        {
          type: "value",
          name: "Pemulihan (Bulan)",
          nameTextStyle: { color: "#006BA2", fontSize: 10 },
          splitLine: { show: false },
          axisLabel: { color: "#006BA2", fontSize: 11 },
        },
      ],
      series: [
        {
          name: "Defisit APBN (Samaritan Tinggi 82 pt)",
          type: "line",
          smooth: true,
          lineStyle: { width: 2.5, type: "dashed", color: "#E3120B" },
          itemStyle: { color: "#E3120B" },
          data: parametricSweep.map((d) => d.deficitHighSamaritanPct),
        },
        {
          name: "Defisit APBN (Samaritan Rendah 18 pt)",
          type: "line",
          smooth: true,
          lineStyle: { width: 2.5, color: "#146C43" },
          itemStyle: { color: "#146C43" },
          data: parametricSweep.map((d) => d.deficitLowSamaritanPct),
        },
        {
          name: "Pemulihan Parametrik Disiplin (Bulan)",
          type: "bar",
          yAxisIndex: 1,
          barMaxWidth: 16,
          itemStyle: { color: "rgba(0, 107, 162, 0.25)" },
          data: parametricSweep.map((d) => d.recoveryLowSamaritanMo),
        },
      ],
    };
  }, [parametricSweep]);

  // Tab 3 Chart: Indonesia & Global Case Studies
  const globalBenchmarkOption = useMemo<echarts.EChartsCoreOption>(() => {
    const labels = globalBenchmarks.map((b) => b.cs.shortLabel);
    const isLoss = globalMode === "loss_recovery";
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
      yAxis: isLoss
        ? [
            {
              type: "value",
              name: "Total Kerugian (% PDB)",
              nameTextStyle: { color: "#E3120B", fontSize: 10 },
              splitLine: { lineStyle: { color: "#EDE9E0" } },
              axisLabel: { color: "#E3120B", fontSize: 11 },
            },
            {
              type: "value",
              name: "Pemulihan (Bulan)",
              nameTextStyle: { color: "#006BA2", fontSize: 10 },
              splitLine: { show: false },
              axisLabel: { color: "#006BA2", fontSize: 11 },
            },
          ]
        : [
            {
              type: "value",
              name: "Cakupan Asuransi (%)",
              nameTextStyle: { color: "#146C43", fontSize: 10 },
              splitLine: { lineStyle: { color: "#EDE9E0" } },
              axisLabel: { color: "#146C43", fontSize: 11 },
            },
            {
              type: "value",
              name: "Syok Defisit (% PDB)",
              nameTextStyle: { color: "#B45309", fontSize: 10 },
              splitLine: { show: false },
              axisLabel: { color: "#B45309", fontSize: 11 },
            },
          ],
      series: isLoss
        ? [
            {
              name: "Total Kerugian Ekonomi (% PDB)",
              type: "bar",
              barMaxWidth: 26,
              itemStyle: { color: "#E3120B" },
              data: globalBenchmarks.map((b) => b.sim.totalEconomicLossPctGdp),
            },
            {
              name: "Waktu Pemulihan (Bulan)",
              type: "bar",
              yAxisIndex: 1,
              barMaxWidth: 26,
              itemStyle: { color: "#006BA2" },
              data: globalBenchmarks.map((b) => b.sim.recoveryMonths),
            },
          ]
        : [
            {
              name: "Cakupan Asuransi & Cadangan (%)",
              type: "bar",
              barMaxWidth: 26,
              itemStyle: { color: "#146C43" },
              data: globalBenchmarks.map((b) => b.sim.insuranceCoveragePct),
            },
            {
              name: "Syok Defisit APBN (% PDB)",
              type: "bar",
              yAxisIndex: 1,
              barMaxWidth: 26,
              itemStyle: { color: "#B45309" },
              data: globalBenchmarks.map((b) => b.sim.fiscalDeficitShockPctGdp),
            },
          ],
    };
  }, [globalBenchmarks, globalMode]);

  return (
    <section
      id="disaster-climate-simulator"
      className="glass-bento p-5 space-y-5 scroll-mt-28"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E6E2DA] pb-3.5">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#59554E]">
            <CloudLightning
              className="h-3.5 w-3.5 text-[#006BA2]"
              aria-hidden="true"
            />
            <span>Kerugian Hallegatte &amp; EAL</span>
            <span aria-hidden="true">·</span>
            <span>Asuransi Parametrik &amp; CAT Bond</span>
            <span aria-hidden="true">·</span>
            <span>PFB &amp; Build Back Better</span>
          </div>
          <h2 className="mt-1 font-serif text-xl font-bold leading-snug text-[#121212]">
            Simulator Ekonomi Bencana Alam, Asuransi Iklim &amp; Rekonstruksi
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-[#59554E] max-w-4xl">
            Bandingkan efisiensi investasi mitigasi pra-bencana terhadap biaya tanggap darurat, uji dampak jeda pencairan klaim pada output ekonomi tidak langsung, serta evaluasi peran Pooling Fund Bencana (PFB), obligasi katastrofe, dan penanggulangan Samaritan&apos;s Dilemma.
          </p>
        </div>

        <button
          type="button"
          onClick={handleReset}
          className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-[#D6D1C7] bg-white px-3 py-1.5 text-xs font-semibold text-[#121212] transition-colors duration-150 hover:border-[#006BA2] hover:text-[#006BA2]"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          Reset Basis PFB RI
        </button>
      </div>

      {/* Case Selector Strip */}
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="mr-1 text-[11px] font-semibold text-[#59554E]">
          Skema &amp; Benchmark:
        </span>
        {DISASTER_CASE_STUDIES.map((cs) => {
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
          title="Kerugian Tahunan (% PDB)"
          value={`${result.totalEconomicLossPctGdp.toFixed(2)}% PDB`}
          deltaText={`Aset ${result.expectedAnnualLossPctGdp.toFixed(2)}% · Output ${result.indirectOutputLossPctGdp.toFixed(2)}%`}
          deltaTone={
            result.totalEconomicLossPctGdp <= 2.25
              ? "positive"
              : result.totalEconomicLossPctGdp <= 3.6
              ? "warning"
              : "negative"
          }
          meta={[
            `BCR Adaptasi ${result.adaptationBcrRatio.toFixed(2)}x`,
            `Bahaya ${params.hazardIntensityIdx} pt`,
          ]}
        />
        <KpiCard
          title="Waktu Pemulihan Ekonomi"
          value={`${result.recoveryMonths.toFixed(1)} bln`}
          deltaText={`Jeda Klaim: ${params.payoutDisbursementLagDays} hari`}
          deltaTone={
            result.recoveryMonths <= 14.5
              ? "positive"
              : result.recoveryMonths <= 24.0
              ? "warning"
              : "negative"
          }
          meta={[
            `BBB ${params.buildBackBetterStrength} pt`,
            `Risiko Miskin ${result.povertyTrapRiskPct.toFixed(1)}%`,
          ]}
        />
        <KpiCard
          title="Rasio Perlindungan Asuransi"
          value={`${result.insuranceCoveragePct.toFixed(1)}%`}
          deltaText={`Jurang Proteksi: ${result.insuranceProtectionGapPct.toFixed(1)}%`}
          deltaTone={
            result.insuranceCoveragePct >= 58
              ? "positive"
              : result.insuranceCoveragePct >= 36
              ? "warning"
              : "negative"
          }
          meta={[
            `Parametrik ${params.parametricInsuranceShare}%`,
            `PFB ${params.emergencyReserveBufferPct.toFixed(1)}% PDB`,
          ]}
        />
        <KpiCard
          title="Status Ketahanan Iklim"
          value={
            result.disasterSystemStatus ===
            "Ketahanan Iklim & Parametrik Optimal"
              ? "Ketahanan Optimal"
              : result.disasterSystemStatus ===
                "Rekonstruksi Terkendali & Adaptasi Tumbuh"
              ? "Adaptasi Terkendali"
              : result.disasterSystemStatus ===
                "Jebakan Bantuan Ad-Hoc & Defisit Fiskal"
              ? "Jebakan Ad-Hoc"
              : "Krisis Jurang Proteksi"
          }
          deltaText={result.disasterSystemStatus}
          deltaTone={statusTone(result.disasterSystemStatus)}
          meta={[
            `Defisit +${result.fiscalDeficitShockPctGdp.toFixed(2)}% PDB`,
            `Samaritan ${params.aidSamaritanHazardIdx} pt`,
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
              Prasetel Kebijakan Bencana &amp; Asuransi Iklim
            </div>
            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {DISASTER_PRESETS.map((preset) => (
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

          {/* Group 1: Mitigasi Pra-Bencana & Build Back Better */}
          <div className="rounded-lg border border-[#D6D1C7] bg-white p-4 space-y-3">
            <div className="border-b border-[#EDE9E0] pb-2 text-xs font-semibold text-[#121212]">
              Bahaya Alam, Mitigasi &amp; Rekonstruksi
            </div>
            {MITIGATION_SLIDERS.map((s) => (
              <div key={s.key} className="space-y-1">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <label
                    htmlFor={`disaster-${s.key}`}
                    className="font-medium text-[#121212]"
                  >
                    {s.label}
                  </label>
                  <span className="font-mono-tabular shrink-0 font-bold text-[#146C43]">
                    {params[s.key]} {s.unit}
                  </span>
                </div>
                <input
                  id={`disaster-${s.key}`}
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

          {/* Group 2: Pembiayaan Risiko & Asuransi Parametrik */}
          <div className="rounded-lg border border-[#D6D1C7] bg-white p-4 space-y-3">
            <div className="border-b border-[#EDE9E0] pb-2 text-xs font-semibold text-[#121212]">
              Asuransi Parametrik, PFB &amp; Risiko Fiskal
            </div>
            {FINANCING_SLIDERS.map((s) => (
              <div key={s.key} className="space-y-1">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <label
                    htmlFor={`disaster-${s.key}`}
                    className="font-medium text-[#121212]"
                  >
                    {s.label}
                  </label>
                  <span className="font-mono-tabular shrink-0 font-bold text-[#006BA2]">
                    {params[s.key]} {s.unit}
                  </span>
                </div>
                <input
                  id={`disaster-${s.key}`}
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
            aria-label="Tab analisis simulator bencana alam dan asuransi iklim"
            className="flex items-center gap-1 overflow-x-auto rounded-md border border-[#D6D1C7] bg-[#FAF8F5] p-1"
          >
            {[
              {
                id: "dynamics" as const,
                label: "Dinamika 12 Thn & Segmen",
                icon: CloudLightning,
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
                Diagnosis Ketahanan Iklim &amp; Fiskal ({activeCase.shortLabel})
              </span>
              <span
                className="font-mono-tabular font-bold"
                style={{ color: statusColor(result.disasterSystemStatus) }}
              >
                {result.disasterSystemStatus}
              </span>
            </div>
            <p className="text-xs leading-relaxed text-[#2C2A27]">
              {result.policySummary}
            </p>
          </div>

          {/* TAB 1: 12-YEAR DYNAMICS & 4 EXPOSURE SEGMENTS */}
          {activeTab === "dynamics" && (
            <div className="space-y-4">
              <ChartContainer
                title="Dinamika 12 Tahun — Pemulihan Output & Defisit Fiskal (Bencana Thn 3)"
                subtitle="Membandingkan strategi adaptasi & parametrik aktif melawan jalur reaktif tanpa mitigasi"
                option={timelineChartOption}
                height={265}
                rightSlot={
                  <div className="flex items-center gap-1 rounded border border-[#D6D1C7] bg-[#FAF8F5] p-0.5">
                    <button
                      type="button"
                      onClick={() => setTimelineMode("output_rebound")}
                      className={`whitespace-nowrap shrink-0 rounded px-2 py-1 text-[11px] font-medium transition-colors ${
                        timelineMode === "output_rebound"
                          ? "bg-[#121212] text-white"
                          : "text-[#3F3D39] hover:text-[#121212]"
                      }`}
                    >
                      Pemulihan Output
                    </button>
                    <button
                      type="button"
                      onClick={() => setTimelineMode("fiscal_shock")}
                      className={`whitespace-nowrap shrink-0 rounded px-2 py-1 text-[11px] font-medium transition-colors ${
                        timelineMode === "fiscal_shock"
                          ? "bg-[#121212] text-white"
                          : "text-[#3F3D39] hover:text-[#121212]"
                      }`}
                    >
                      Defisit Fiskal
                    </button>
                  </div>
                }
              />

              <ChartContainer
                title="Kerugian Aset, Cakupan Asuransi & Risiko Kemiskinan Lintas 4 Segmen"
                subtitle="Menyoroti jurang proteksi terbesar di sektor pertanian rakyat dan UMKM lokal"
                option={segmentsChartOption}
                height={260}
              />

              {/* 4-Segment Exposure Breakdown Table */}
              <div className="overflow-x-auto rounded-lg border border-[#D6D1C7] bg-white">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#E6E2DA] bg-[#FAF8F5] text-[11px] font-semibold text-[#59554E]">
                    <tr>
                      <th className="px-3 py-2">Segmen Eksposur</th>
                      <th className="px-3 py-2 text-right">Kerugian (% PDB)</th>
                      <th className="px-3 py-2 text-right">Cakupan Asuransi</th>
                      <th className="px-3 py-2 text-right">Risiko Miskin</th>
                      <th className="px-3 py-2">Strategi Kunci</th>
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
                        <td className="font-mono-tabular px-3 py-2 text-right font-bold text-[#E3120B]">
                          {seg.directLossPctGdp.toFixed(2)}%
                        </td>
                        <td className="font-mono-tabular px-3 py-2 text-right font-semibold text-[#006BA2]">
                          {seg.insuranceCoveragePct.toFixed(1)}%
                        </td>
                        <td className="font-mono-tabular px-3 py-2 text-right font-semibold text-[#B45309]">
                          {seg.povertyRiskIdx.toFixed(0)}/100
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
                title="Sensitivitas 1 — Investasi Mitigasi Pra-Bencana (0.2%–4.0% PDB)"
                subtitle="Meningkatkan adaptasi menurunkan kerugian tahunan (EAL) sekaligus menghasilkan rasio manfaat-biaya (BCR) yang tinggi"
                option={mitigationSweepOption}
                height={255}
              />

              <ChartContainer
                title="Sensitivitas 2 — Jeda Pencairan Klaim (5–180 Hari) vs Output Tidak Langsung"
                subtitle="Keterlambatan pencairan dana melipatgandakan kerugian ekonomi sekunder dan risiko rumah tangga jatuh miskin"
                option={lagSweepOption}
                height={245}
              />

              <ChartContainer
                title="Sensitivitas 3 — Asuransi Parametrik (0%–85%) vs Samaritan's Dilemma"
                subtitle="Proteksi parametrik jauh lebih kuat meredam defisit APBN ketika bantuan darurat ad-hoc tidak mendesak keluar asuransi"
                option={parametricSweepOption}
                height={245}
              />
            </div>
          )}

          {/* TAB 3: INDONESIA & GLOBAL CASE STUDIES */}
          {activeTab === "cases" && (
            <div className="space-y-4">
              <ChartContainer
                title="Perbandingan Lintas Negara — Indonesia PFB/Aceh vs Jepang, Filipina, Meksiko & Karibia"
                subtitle="Bandingkan total kerugian % PDB, lama pemulihan, cakupan asuransi, serta syok defisit fiskal"
                option={globalBenchmarkOption}
                height={265}
                rightSlot={
                  <div className="flex items-center gap-1 rounded border border-[#D6D1C7] bg-[#FAF8F5] p-0.5">
                    <button
                      type="button"
                      onClick={() => setGlobalMode("loss_recovery")}
                      className={`whitespace-nowrap shrink-0 rounded px-2 py-1 text-[11px] font-medium transition-colors ${
                        globalMode === "loss_recovery"
                          ? "bg-[#121212] text-white"
                          : "text-[#3F3D39] hover:text-[#121212]"
                      }`}
                    >
                      Kerugian vs Pulih
                    </button>
                    <button
                      type="button"
                      onClick={() => setGlobalMode("insurance_deficit")}
                      className={`whitespace-nowrap shrink-0 rounded px-2 py-1 text-[11px] font-medium transition-colors ${
                        globalMode === "insurance_deficit"
                          ? "bg-[#121212] text-white"
                          : "text-[#3F3D39] hover:text-[#121212]"
                      }`}
                    >
                      Asuransi vs Defisit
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
                      <span>Rugi: {sim.totalEconomicLossPctGdp.toFixed(2)}%</span>
                      <span>Pulih: {sim.recoveryMonths.toFixed(1)} bln</span>
                      <span>Asuransi: {sim.insuranceCoveragePct.toFixed(0)}%</span>
                      <span>Defisit: +{sim.fiscalDeficitShockPctGdp.toFixed(2)}%</span>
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
                      Simpan Skenario Bencana &amp; Asuransi Iklim (Maks. 6 Slot)
                    </h3>
                    <p className="text-[11px] text-[#59554E]">
                      Simpan kombinasi mitigasi pra-bencana, PFB, asuransi parametrik, dan jeda klaim di browser lokal.
                    </p>
                  </div>
                  {savedScenarios.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setSavedScenarios(clearDisasterScenarios());
                        setStatusNotice({
                          text: "Semua skenario bencana tersimpan telah dihapus.",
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
                    placeholder="Contoh: PFB 2% PDB + Parametrik 65% + Cair 14 Hr"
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
                  Belum ada skenario bencana alam &amp; asuransi iklim tersimpan. Sesuaikan slider di kiri lalu simpan skenario Anda di sini.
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
                              {sc.caseLabel} · {sc.disasterSystemStatus}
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
                                setSavedScenarios(deleteDisasterScenario(sc.id))
                              }
                              className="rounded border border-[#D6D1C7] bg-white p-1 text-[#59554E] hover:border-[#B91C1C] hover:text-[#B91C1C]"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </div>

                        <div className="font-mono-tabular flex flex-wrap items-center gap-3 text-[11px] text-[#3F3D39]">
                          <span>Rugi: {sc.totalEconomicLossPctGdp.toFixed(2)}% PDB</span>
                          <span>Pulih: {sc.recoveryMonths.toFixed(1)} bln</span>
                          <span>Asuransi: {sc.insuranceCoveragePct.toFixed(0)}%</span>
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
                          <th className="px-3 py-2 text-right">Kerugian</th>
                          <th className="px-3 py-2 text-right">Pemulihan</th>
                          <th className="px-3 py-2 text-right">Asuransi</th>
                          <th className="px-3 py-2 text-right">Syok Defisit</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EDE9E0]">
                        {savedScenarios.map((sc) => (
                          <tr key={`tbl-${sc.id}`}>
                            <td className="px-3 py-2 font-semibold text-[#121212]">
                              {sc.name}
                            </td>
                            <td className="font-mono-tabular px-3 py-2 text-right text-[#E3120B]">
                              {sc.totalEconomicLossPctGdp.toFixed(2)}% PDB
                            </td>
                            <td className="font-mono-tabular px-3 py-2 text-right font-semibold text-[#006BA2]">
                              {sc.recoveryMonths.toFixed(1)} bln
                            </td>
                            <td className="font-mono-tabular px-3 py-2 text-right font-semibold text-[#146C43]">
                              {sc.insuranceCoveragePct.toFixed(1)}%
                            </td>
                            <td className="font-mono-tabular px-3 py-2 text-right font-bold">
                              +{sc.fiscalDeficitShockPctGdp.toFixed(2)}% PDB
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
