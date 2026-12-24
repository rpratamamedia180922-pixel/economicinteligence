import { useMemo, useState } from "react";
import * as echarts from "echarts";
import {
  BarChart3,
  Globe,
  Landmark,
  RotateCcw,
  Save,
  Sliders,
  Trash2,
  TrendingUp,
} from "lucide-react";
import { ChartContainer, TERMINAL_CHART_BASE } from "./ChartContainer";
import { KpiCard } from "./UiPrimitives";
import {
  DEFAULT_LAFFER_PARAMS,
  LAFFER_CASE_STUDIES,
  LAFFER_PRESETS,
  LafferCaseStudy,
  LafferTaxParams,
  LafferZoneStatus,
  SavedLafferScenario,
  buildEnforcementSensitivity,
  buildInformalitySensitivity,
  clearLafferScenarios,
  deleteLafferScenario,
  loadSavedLafferScenarios,
  runLafferSimulation,
  saveLafferScenario,
} from "../engines/lafferTaxEngine";

type LafferTab = "curve" | "base_projection" | "sensitivity" | "cases";

function fmtNum(v: number, digits = 2): string {
  return v.toLocaleString("id-ID", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

function zoneColor(zone: LafferZoneStatus): string {
  if (zone === "Zona Prohibitive") return "#E3120B";
  if (zone === "Dekat Puncak Optimal") return "#146C43";
  return "#006BA2";
}

interface LafferSliderSpec {
  key: keyof LafferTaxParams;
  label: string;
  min: number;
  max: number;
  step: number;
  unit: string;
  digits: number;
  hint: string;
}

const LAFFER_SLIDER_GROUPS: Array<{
  title: string;
  items: LafferSliderSpec[];
}> = [
  {
    title: "Kebijakan Tarif & Struktur Basis Pajak",
    items: [
      {
        key: "effectiveTaxRatePct",
        label: "Tarif Pajak Efektif Rata-Rata",
        min: 5,
        max: 85,
        step: 1,
        unit: "%",
        digits: 0,
        hint: "Beban tarif gabungan PPh, PPN, dan cukai atas kegiatan ekonomi formal.",
      },
      {
        key: "indirectTaxSharePct",
        label: "Bauran Pajak Konsumsi (PPN/Cukai)",
        min: 20,
        max: 80,
        step: 2,
        unit: "%",
        digits: 0,
        hint: "Porsi pajak tidak langsung; PPN lebih sulit dihindari sepenuhnya oleh jalur informal.",
      },
      {
        key: "productiveSpendingEffPct",
        label: "Efisiensi Belanja Produktif APBN",
        min: 10,
        max: 90,
        step: 5,
        unit: "%",
        digits: 0,
        hint: "Kualitas infrastruktur & modal manusia yang balik mendorong pertumbuhan PDB.",
      },
    ],
  },
  {
    title: "Sektor Informal & Penegakan Administrasi",
    items: [
      {
        key: "initialInformalSharePct",
        label: "Pangsa Awal Sektor Informal",
        min: 10,
        max: 65,
        step: 1,
        unit: "%",
        digits: 0,
        hint: "Ukuran ekonomi bayangan yang belum tercatat atau belum patuh pajak.",
      },
      {
        key: "informalMigrationElasticity",
        label: "Elastisitas Migrasi ke Informal",
        min: 0.2,
        max: 1.8,
        step: 0.05,
        unit: "×",
        digits: 2,
        hint: "Kecepatan pelaku usaha berpindah ke transaksi tunai/informal saat tarif naik.",
      },
      {
        key: "taxEnforcementIndexPct",
        label: "Indeks Penegakan & Digitalisasi (Coretax)",
        min: 10,
        max: 95,
        step: 5,
        unit: "%",
        digits: 0,
        hint: "Kekuatan pengawasan faktur elektronik, integrasi NIK-NPWP, dan audit berbasis data.",
      },
    ],
  },
];

export function LafferTaxSimulator() {
  const [activeTab, setActiveTab] = useState<LafferTab>("curve");
  const [selectedCaseId, setSelectedCaseId] = useState<string>(
    LAFFER_CASE_STUDIES[0].id
  );
  const [params, setParams] = useState<LafferTaxParams>({
    ...DEFAULT_LAFFER_PARAMS,
  });
  const [savedScenarios, setSavedScenarios] = useState<SavedLafferScenario[]>(
    () => loadSavedLafferScenarios()
  );
  const [scenarioName, setScenarioName] = useState<string>("");
  const [notice, setNotice] = useState<{
    text: string;
    tone: "info" | "warn";
  } | null>(null);

  const activeCase =
    LAFFER_CASE_STUDIES.find((c) => c.id === selectedCaseId) ??
    LAFFER_CASE_STUDIES[0];

  const result = useMemo(() => runLafferSimulation(params), [params]);

  const enfSweep = useMemo(
    () =>
      activeTab === "sensitivity" ? buildEnforcementSensitivity(params) : [],
    [activeTab, params]
  );

  const infSweep = useMemo(
    () =>
      activeTab === "sensitivity" ? buildInformalitySensitivity(params) : [],
    [activeTab, params]
  );

  const caseBenchmarks = useMemo(
    () =>
      LAFFER_CASE_STUDIES.map((cs) => ({
        cs,
        sim: runLafferSimulation(cs.params),
      })),
    []
  );

  const handleSelectCase = (id: string) => {
    const next = LAFFER_CASE_STUDIES.find((c) => c.id === id);
    if (!next) return;
    setSelectedCaseId(id);
    setParams({ ...next.params });
    setNotice({
      text: `Studi kasus "${next.shortLabel}" dimuat (${next.categoryTag}).`,
      tone: "info",
    });
  };

  const handleApplyPreset = (presetId: string) => {
    const pr = LAFFER_PRESETS.find((item) => item.id === presetId);
    if (!pr) return;
    setParams({ ...pr.params });
    setNotice({
      text: `Prasetel "${pr.label}" diterapkan.`,
      tone: "info",
    });
  };

  const handleReset = () => {
    setSelectedCaseId(LAFFER_CASE_STUDIES[0].id);
    setParams({ ...DEFAULT_LAFFER_PARAMS });
    setNotice({
      text: "Parameter dikembalikan ke acuan APBN & Coretax Indonesia.",
      tone: "info",
    });
  };

  const handleLoadCase = (cs: LafferCaseStudy) => {
    setSelectedCaseId(cs.id);
    setParams({ ...cs.params });
    setActiveTab("curve");
    setNotice({
      text: `Studi kasus "${cs.episode}" dimuat ke panggung Kurva Laffer.`,
      tone: "info",
    });
  };

  const handleSaveScenario = () => {
    const trimmed = scenarioName.trim();
    if (!trimmed) {
      setNotice({
        text: "Masukkan nama skenario sebelum menyimpan.",
        tone: "warn",
      });
      return;
    }
    const next = saveLafferScenario(trimmed, activeCase, params, result);
    setSavedScenarios(next);
    setScenarioName("");
    setNotice({
      text: `Skenario "${trimmed}" disimpan (tersimpan ${next.length}/6).`,
      tone: "info",
    });
  };

  // Chart 1: Interactive Laffer Curve (0%..90%) with active marker, τ* peak, & enforcement regimes
  const lafferCurveOption = useMemo<echarts.EChartsOption>(() => {
    const activeXLabel = `${params.effectiveTaxRatePct}%`;
    return {
      ...TERMINAL_CHART_BASE,
      tooltip: {
        trigger: "axis",
        backgroundColor: "#FFFFFF",
        borderColor: "#D6D1C7",
        borderWidth: 1,
        textStyle: { color: "#121212", fontSize: 11 },
      },
      legend: { top: 0, textStyle: { fontSize: 10, color: "#3F3D39" } },
      grid: { left: 48, right: 24, top: 42, bottom: 36 },
      xAxis: {
        type: "value",
        min: 0,
        max: 90,
        interval: 10,
        name: "Tarif Pajak Efektif (%)",
        nameLocation: "middle",
        nameGap: 22,
        nameTextStyle: { color: "#59554E", fontSize: 10 },
        axisLabel: { color: "#59554E", fontSize: 10, formatter: "{value}%" },
        splitLine: { lineStyle: { color: "#F1EEE7", type: "dashed" } },
      },
      yAxis: {
        type: "value",
        name: "Rasio Pajak (% PDB)",
        nameTextStyle: { color: "#59554E", fontSize: 10 },
        axisLabel: { color: "#59554E", fontSize: 10, formatter: "{value}%" },
        splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
      },
      series: [
        {
          name: "Kurva Laffer Aktif",
          type: "line",
          smooth: true,
          showSymbol: false,
          data: result.curve.map((pt) => [pt.taxRatePct, pt.revenuePctGdp]),
          lineStyle: { color: "#006BA2", width: 2.8 },
          itemStyle: { color: "#006BA2" },
          markLine: {
            silent: true,
            symbol: "none",
            lineStyle: { color: "#146C43", type: "dashed", width: 1.6 },
            label: {
              formatter: `Puncak τ* (${result.optimalTaxRatePct}%)`,
              color: "#146C43",
              fontSize: 10,
              fontWeight: 700,
              position: "insideEndTop",
            },
            data: [{ xAxis: result.optimalTaxRatePct }],
          },
          markPoint: {
            symbolSize: 38,
            label: { fontSize: 9, color: "#FFFFFF", fontWeight: 700 },
            data: [
              {
                name: "Posisi Aktif",
                coord: [params.effectiveTaxRatePct, result.taxRatioPct],
                value: activeXLabel,
                itemStyle: { color: zoneColor(result.lafferZone) },
              },
              {
                name: "Puncak Laffer",
                coord: [result.optimalTaxRatePct, result.maxTaxRevenuePct],
                value: `${result.optimalTaxRatePct}%`,
                itemStyle: { color: "#146C43" },
              },
            ],
          },
        },
        {
          name: "Skenario Coretax Kuat (90%)",
          type: "line",
          smooth: true,
          showSymbol: false,
          data: result.curve.map((pt) => [
            pt.taxRatePct,
            pt.strongEnforcementRevenuePctGdp,
          ]),
          lineStyle: { color: "#146C43", width: 1.8, type: "dashed" },
          itemStyle: { color: "#146C43" },
        },
        {
          name: "Penegakan Lemah (20%)",
          type: "line",
          smooth: true,
          showSymbol: false,
          data: result.curve.map((pt) => [
            pt.taxRatePct,
            pt.weakEnforcementRevenuePctGdp,
          ]),
          lineStyle: { color: "#E3120B", width: 1.8, type: "dotted" },
          itemStyle: { color: "#E3120B" },
        },
      ],
    };
  }, [params.effectiveTaxRatePct, result]);

  // Chart 2A: Formal vs Informal Erosion & Harberger Deadweight Loss across Tax Rates
  const baseErosionOption = useMemo<echarts.EChartsOption>(
    () => ({
      ...TERMINAL_CHART_BASE,
      tooltip: {
        trigger: "axis",
        backgroundColor: "#FFFFFF",
        borderColor: "#D6D1C7",
        borderWidth: 1,
        textStyle: { color: "#121212", fontSize: 11 },
      },
      legend: { top: 0, textStyle: { fontSize: 10, color: "#3F3D39" } },
      grid: { left: 48, right: 48, top: 40, bottom: 32 },
      xAxis: {
        type: "category",
        data: result.curve.map((pt) => `${pt.taxRatePct}%`),
        axisLabel: { color: "#59554E", fontSize: 10, interval: 3 },
      },
      yAxis: [
        {
          type: "value",
          name: "Pangsa Basis (% PDB)",
          max: 100,
          nameTextStyle: { color: "#59554E", fontSize: 10 },
          axisLabel: { color: "#59554E", fontSize: 10, formatter: "{value}%" },
          splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
        },
        {
          type: "value",
          name: "Deadweight Loss (%)",
          nameTextStyle: { color: "#E3120B", fontSize: 10 },
          axisLabel: { color: "#E3120B", fontSize: 10, formatter: "{value}%" },
          splitLine: { show: false },
        },
      ],
      series: [
        {
          name: "Basis Pajak Formal (%)",
          type: "bar",
          stack: "base",
          data: result.curve.map((pt) => pt.formalBaseSharePct),
          itemStyle: { color: "#006BA2" },
        },
        {
          name: "Sektor Informal / Bayangan (%)",
          type: "bar",
          stack: "base",
          data: result.curve.map((pt) => pt.informalSharePct),
          itemStyle: { color: "#B45309" },
        },
        {
          name: "Deadweight Loss Harberger (%)",
          type: "line",
          yAxisIndex: 1,
          smooth: true,
          data: result.curve.map((pt) => pt.deadweightLossPct),
          lineStyle: { color: "#E3120B", width: 2.3 },
          itemStyle: { color: "#E3120B" },
        },
      ],
    }),
    [result.curve]
  );

  // Chart 2B: 5-Year APBN Tax Ratio Reform Trajectory
  const fiveYearOption = useMemo<echarts.EChartsOption>(
    () => ({
      ...TERMINAL_CHART_BASE,
      tooltip: {
        trigger: "axis",
        backgroundColor: "#FFFFFF",
        borderColor: "#D6D1C7",
        borderWidth: 1,
        textStyle: { color: "#121212", fontSize: 11 },
      },
      legend: { top: 0, textStyle: { fontSize: 10, color: "#3F3D39" } },
      grid: { left: 48, right: 48, top: 40, bottom: 30 },
      xAxis: {
        type: "category",
        data: result.fiveYearProjection.map((y) => y.yearLabel),
        axisLabel: { color: "#59554E", fontSize: 10 },
      },
      yAxis: [
        {
          type: "value",
          name: "Rasio Pajak (% PDB)",
          nameTextStyle: { color: "#59554E", fontSize: 10 },
          axisLabel: { color: "#59554E", fontSize: 10, formatter: "{value}%" },
          splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
        },
        {
          type: "value",
          name: "Sektor Informal (%)",
          nameTextStyle: { color: "#B45309", fontSize: 10 },
          axisLabel: { color: "#B45309", fontSize: 10, formatter: "{value}%" },
          splitLine: { show: false },
        },
      ],
      series: [
        {
          name: "Rasio Pajak Reformasi Coretax (%)",
          type: "line",
          smooth: true,
          data: result.fiveYearProjection.map((y) => y.reformTaxRatioPct),
          lineStyle: { color: "#146C43", width: 2.5 },
          itemStyle: { color: "#146C43" },
        },
        {
          name: "Rasio Pajak Status Quo (%)",
          type: "line",
          smooth: true,
          data: result.fiveYearProjection.map((y) => y.baselineTaxRatioPct),
          lineStyle: { color: "#8C857B", width: 2.0, type: "dashed" },
          itemStyle: { color: "#8C857B" },
        },
        {
          name: "Sektor Informal Reformasi (%)",
          type: "bar",
          yAxisIndex: 1,
          barMaxWidth: 26,
          data: result.fiveYearProjection.map((y) => y.reformInformalPct),
          itemStyle: { color: "#B45309" },
        },
      ],
    }),
    [result.fiveYearProjection]
  );

  // Chart 3A: Enforcement Sweep
  const enfSweepOption = useMemo<echarts.EChartsOption>(
    () => ({
      ...TERMINAL_CHART_BASE,
      tooltip: {
        trigger: "axis",
        backgroundColor: "#FFFFFF",
        borderColor: "#D6D1C7",
        borderWidth: 1,
        textStyle: { color: "#121212", fontSize: 11 },
      },
      legend: { top: 0, textStyle: { fontSize: 10, color: "#3F3D39" } },
      grid: { left: 48, right: 48, top: 38, bottom: 36 },
      xAxis: {
        type: "category",
        name: "Indeks Penegakan & Coretax (%)",
        nameLocation: "middle",
        nameGap: 22,
        data: enfSweep.map((s) => `${s.paramValuePct}%`),
        nameTextStyle: { color: "#59554E", fontSize: 10 },
        axisLabel: { color: "#59554E", fontSize: 10 },
      },
      yAxis: [
        {
          type: "value",
          name: "Rasio Pajak (% PDB)",
          nameTextStyle: { color: "#59554E", fontSize: 10 },
          axisLabel: { color: "#59554E", fontSize: 10, formatter: "{value}%" },
          splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
        },
        {
          type: "value",
          name: "Sektor Informal (%)",
          nameTextStyle: { color: "#B45309", fontSize: 10 },
          axisLabel: { color: "#B45309", fontSize: 10, formatter: "{value}%" },
          splitLine: { show: false },
        },
      ],
      series: [
        {
          name: "Rasio Pajak Aktif (% PDB)",
          type: "line",
          data: enfSweep.map((s) => s.taxRatioPct),
          lineStyle: { color: "#146C43", width: 2.5 },
          itemStyle: { color: "#146C43" },
        },
        {
          name: "Puncak Maksimal Laffer (% PDB)",
          type: "line",
          data: enfSweep.map((s) => s.maxTaxRevenuePct),
          lineStyle: { color: "#006BA2", width: 2.0, type: "dashed" },
          itemStyle: { color: "#006BA2" },
        },
        {
          name: "Sektor Informal (%)",
          type: "bar",
          yAxisIndex: 1,
          barMaxWidth: 24,
          data: enfSweep.map((s) => s.informalShadowSharePct),
          itemStyle: { color: "#B45309" },
        },
      ],
    }),
    [enfSweep]
  );

  // Chart 3B: Informality Sweep
  const infSweepOption = useMemo<echarts.EChartsOption>(
    () => ({
      ...TERMINAL_CHART_BASE,
      tooltip: {
        trigger: "axis",
        backgroundColor: "#FFFFFF",
        borderColor: "#D6D1C7",
        borderWidth: 1,
        textStyle: { color: "#121212", fontSize: 11 },
      },
      legend: { top: 0, textStyle: { fontSize: 10, color: "#3F3D39" } },
      grid: { left: 48, right: 48, top: 38, bottom: 36 },
      xAxis: {
        type: "category",
        name: "Pangsa Awal Ekonomi Informal (%)",
        nameLocation: "middle",
        nameGap: 22,
        data: infSweep.map((s) => `${s.paramValuePct}%`),
        nameTextStyle: { color: "#59554E", fontSize: 10 },
        axisLabel: { color: "#59554E", fontSize: 10 },
      },
      yAxis: [
        {
          type: "value",
          name: "Rasio Pajak (% PDB)",
          nameTextStyle: { color: "#59554E", fontSize: 10 },
          axisLabel: { color: "#59554E", fontSize: 10, formatter: "{value}%" },
          splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
        },
        {
          type: "value",
          name: "Puncak Optimal τ* (%)",
          nameTextStyle: { color: "#121212", fontSize: 10 },
          axisLabel: { color: "#121212", fontSize: 10, formatter: "{value}%" },
          splitLine: { show: false },
        },
      ],
      series: [
        {
          name: "Rasio Pajak Aktif (% PDB)",
          type: "line",
          data: infSweep.map((s) => s.taxRatioPct),
          lineStyle: { color: "#E3120B", width: 2.5 },
          itemStyle: { color: "#E3120B" },
        },
        {
          name: "Puncak Optimal τ* (%)",
          type: "bar",
          yAxisIndex: 1,
          barMaxWidth: 24,
          data: infSweep.map((s) => s.optimalTaxRatePct),
          itemStyle: { color: "#006BA2" },
        },
      ],
    }),
    [infSweep]
  );

  // Chart 4: Case Study Benchmark
  const benchmarkOption = useMemo<echarts.EChartsOption>(
    () => ({
      ...TERMINAL_CHART_BASE,
      tooltip: {
        trigger: "axis",
        axisPointer: { type: "shadow" },
        backgroundColor: "#FFFFFF",
        borderColor: "#D6D1C7",
        borderWidth: 1,
        textStyle: { color: "#121212", fontSize: 11 },
      },
      legend: { top: 0, textStyle: { fontSize: 10, color: "#3F3D39" } },
      grid: { left: 48, right: 48, top: 38, bottom: 46 },
      xAxis: {
        type: "category",
        data: caseBenchmarks.map((b) => b.cs.shortLabel),
        axisLabel: { color: "#59554E", fontSize: 10, interval: 0, rotate: 12 },
      },
      yAxis: [
        {
          type: "value",
          name: "Rasio Pajak (% PDB)",
          nameTextStyle: { color: "#59554E", fontSize: 10 },
          axisLabel: { color: "#59554E", fontSize: 10, formatter: "{value}%" },
          splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
        },
        {
          type: "value",
          name: "Tarif & Puncak τ* (%)",
          nameTextStyle: { color: "#59554E", fontSize: 10 },
          axisLabel: { color: "#59554E", fontSize: 10, formatter: "{value}%" },
          splitLine: { show: false },
        },
      ],
      series: [
        {
          name: "Rasio Pajak (% PDB)",
          type: "bar",
          barMaxWidth: 22,
          data: caseBenchmarks.map((b) => b.sim.taxRatioPct),
          itemStyle: { color: "#006BA2" },
        },
        {
          name: "Tarif Efektif (%)",
          type: "line",
          yAxisIndex: 1,
          data: caseBenchmarks.map((b) => b.cs.params.effectiveTaxRatePct),
          lineStyle: { color: "#E3120B", width: 2.2 },
          itemStyle: { color: "#E3120B" },
        },
        {
          name: "Puncak Laffer τ* (%)",
          type: "line",
          yAxisIndex: 1,
          data: caseBenchmarks.map((b) => b.sim.optimalTaxRatePct),
          lineStyle: { color: "#146C43", width: 2.2, type: "dashed" },
          itemStyle: { color: "#146C43" },
        },
      ],
    }),
    [caseBenchmarks]
  );

  return (
    <section
      id="laffer-tax-simulator"
      className="rounded-md border border-[#D6D1C7] bg-[#FFFFFF] p-4 sm:p-6 space-y-5"
    >
      {/* Header */}
      <div className="flex flex-col gap-3 border-b border-[#EDE9E0] pb-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="space-y-1.5 max-w-3xl">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium uppercase tracking-wider text-[#59554E]">
            <Landmark className="h-3.5 w-3.5 text-[#006BA2]" aria-hidden="true" />
            <span>Ekonomi Fiskal</span>
            <span className="text-[#C8C2B7]">·</span>
            <span>{activeCase.categoryTag}</span>
          </div>
          <h2 className="font-serif text-xl sm:text-2xl font-bold tracking-tight text-[#121212]">
            Simulator Kurva Laffer, Rasio Pajak &amp; Sektor Informal
          </h2>
          <p className="text-xs sm:text-sm leading-relaxed text-[#59554E]">
            Uji batas optimal tarif pajak (τ*), ukur kebocoran basis pajak menuju ekonomi bayangan (<em>shadow economy</em>), serta simulasikan dampak digitalisasi administrasi pajak (Coretax) terhadap penerimaan APBN.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            className="inline-flex items-center rounded border px-2.5 py-1 text-[11px] font-semibold"
            style={{
              borderColor: zoneColor(result.lafferZone),
              color: zoneColor(result.lafferZone),
              backgroundColor: "#FAF8F5",
            }}
          >
            {result.lafferZone} (τ* = {result.optimalTaxRatePct}%)
          </span>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex min-h-[34px] items-center gap-1.5 whitespace-nowrap rounded border border-[#D6D1C7] bg-[#FAF8F5] px-2.5 py-1 text-xs font-medium text-[#121212] transition-colors hover:border-[#121212]"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Reset
          </button>
        </div>
      </div>

      {/* Case Selector & Presets */}
      <div className="flex flex-col gap-3 rounded border border-[#EDE9E0] bg-[#FAF8F5] p-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <label
            htmlFor="laffer-case-select"
            className="text-[11px] font-semibold uppercase tracking-wide text-[#59554E]"
          >
            Kasus:
          </label>
          <select
            id="laffer-case-select"
            value={selectedCaseId}
            onChange={(e) => handleSelectCase(e.target.value)}
            className="min-h-[34px] rounded border border-[#D6D1C7] bg-white px-2.5 py-1 text-xs font-medium text-[#121212] focus:border-[#121212] focus:outline-none"
          >
            {LAFFER_CASE_STUDIES.map((cs) => (
              <option key={cs.id} value={cs.id}>
                {cs.shortLabel} ({cs.categoryTag})
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-[11px] font-medium text-[#59554E]">
            Prasetel:
          </span>
          {LAFFER_PRESETS.map((pr) => (
            <button
              key={pr.id}
              type="button"
              onClick={() => handleApplyPreset(pr.id)}
              className="inline-flex min-h-[30px] items-center whitespace-nowrap rounded border border-[#D6D1C7] bg-white px-2 py-1 text-[11px] font-medium text-[#3F3D39] transition-colors hover:border-[#121212] hover:text-[#121212]"
            >
              {pr.label}
            </button>
          ))}
        </div>
      </div>

      {notice && (
        <div
          className={`rounded border px-3 py-2 text-xs ${
            notice.tone === "warn"
              ? "border-[#B45309]/40 bg-[#FFFBEB] text-[#92400E]"
              : "border-[#D6D1C7] bg-[#FAF8F5] text-[#3F3D39]"
          }`}
        >
          {notice.text}
        </div>
      )}

      {/* 4 Summary KPIs */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard
          title="Rasio Pajak (% PDB)"
          value={`${fmtNum(result.taxRatioPct, 2)}%`}
          deltaText={`≈ Rp ${fmtNum(result.estimatedApbnRevenueT, 0)} T · Slope ${result.marginalRevenueSlope >= 0 ? "+" : ""}${fmtNum(result.marginalRevenueSlope, 2)}%`}
          deltaTone={result.marginalRevenueSlope >= 0 ? "positive" : "negative"}
        />
        <KpiCard
          title="Puncak Optimal Laffer (τ*)"
          value={`${result.optimalTaxRatePct}%`}
          deltaText={`Maksimum ${fmtNum(result.maxTaxRevenuePct, 2)}% PDB (jarak ${fmtNum(result.revenueGapToPeakPct, 2)}%)`}
          deltaTone="neutral"
        />
        <KpiCard
          title="Pangsa Sektor Informal"
          value={`${fmtNum(result.informalShadowSharePct, 1)}%`}
          deltaText={`Basis formal ${fmtNum(result.formalBaseSharePct, 1)}% · Hilang ${fmtNum(result.evasionLeakagePct, 2)}% PDB`}
          deltaTone={result.informalShadowSharePct >= 45 ? "warning" : "neutral"}
        />
        <KpiCard
          title="Deadweight Loss & Output"
          value={`${fmtNum(result.deadweightLossPct, 2)}%`}
          deltaText={`Indeks output riil ${fmtNum(result.realOutputIndex, 1)} (vs 100)`}
          deltaTone={result.lafferZone === "Zona Prohibitive" ? "negative" : "neutral"}
        />
      </div>

      {/* Tabs */}
      <div
        role="tablist"
        aria-label="Tab Simulator Kurva Laffer & Ekonomi Fiskal"
        className="flex items-center gap-1 overflow-x-auto border-b border-[#EDE9E0]"
      >
        {[
          { id: "curve", label: "Kurva Laffer & Zona Optimal", icon: Sliders },
          {
            id: "base_projection",
            label: "Basis Informal & Proyeksi 5T",
            icon: BarChart3,
          },
          {
            id: "sensitivity",
            label: "Sensitivitas Coretax & Informal",
            icon: TrendingUp,
          },
          {
            id: "cases",
            label: `Kasus APBN, Klasik & Tersimpan (${savedScenarios.length})`,
            icon: Globe,
          },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id as LafferTab)}
              className={`inline-flex min-h-[38px] shrink-0 items-center gap-1.5 whitespace-nowrap border-b-2 px-3 py-2 text-xs font-semibold transition-colors ${
                active
                  ? "border-[#121212] text-[#121212]"
                  : "border-transparent text-[#59554E] hover:text-[#121212]"
              }`}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: LAFFER CURVE & PARAMETERS */}
      {activeTab === "curve" && (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
          <div className="xl:col-span-4 space-y-4 rounded border border-[#EDE9E0] bg-[#FAF8F5] p-3.5">
            {LAFFER_SLIDER_GROUPS.map((group) => (
              <div key={group.title} className="space-y-2.5">
                <h3 className="border-b border-[#E6E2DA] pb-1 text-[11px] font-bold uppercase tracking-wider text-[#121212]">
                  {group.title}
                </h3>
                {group.items.map((spec) => (
                  <div key={spec.key} className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <label
                        htmlFor={`laffer-${spec.key}`}
                        className="font-medium text-[#121212]"
                      >
                        {spec.label}
                      </label>
                      <span className="font-mono-tabular font-semibold text-[#121212]">
                        {fmtNum(params[spec.key], spec.digits)} {spec.unit}
                      </span>
                    </div>
                    <input
                      id={`laffer-${spec.key}`}
                      type="range"
                      min={spec.min}
                      max={spec.max}
                      step={spec.step}
                      value={params[spec.key]}
                      onChange={(e) =>
                        setParams((prev) => ({
                          ...prev,
                          [spec.key]: Number(e.target.value),
                        }))
                      }
                      className="w-full accent-[#121212]"
                    />
                    <p className="text-[10px] leading-snug text-[#59554E]">
                      {spec.hint}
                    </p>
                  </div>
                ))}
              </div>
            ))}
          </div>

          <div className="xl:col-span-8 space-y-4">
            <div className="rounded border border-[#EDE9E0] bg-white p-3.5 space-y-2">
              <h3 className="text-sm font-bold text-[#121212]">
                Kurva Laffer (0%–90% Tarif) &amp; Pergeseran Administrasi Pajak
              </h3>
              <p className="text-[11px] text-[#59554E]">
                Garis biru menampilkan penerimaan pajak (% PDB) saat ini. Perhatikan bagaimana kurva penegakan digital kuat (hijau putus-putus, 90%) mengangkat potensi rasio pajak di seluruh spektrum tarif dibanding penegakan lemah (merah titik, 20%).
              </p>
              <ChartContainer
                title="Posisi Tarif Aktif vs Puncak Kurva Laffer (τ*)"
                option={lafferCurveOption}
                height={330}
                embedded
              />
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <div className="rounded border border-[#D6D1C7] bg-[#FAF8F5] p-3.5 space-y-1">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#121212]">
                  Diagnosis Zona Laffer ({result.lafferZone})
                </div>
                <p className="text-xs leading-relaxed text-[#3F3D39]">
                  {result.diagnosisText}
                </p>
              </div>
              <div className="rounded border border-[#D6D1C7] bg-[#FAF8F5] p-3.5 space-y-1">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#121212]">
                  Strategi Ekstensifikasi Basis Pajak
                </div>
                <p className="text-xs leading-relaxed text-[#3F3D39]">
                  {result.reformStrategyText}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: FORMAL/INFORMAL BASE DECOMPOSITION & 5-YEAR PROJECTION */}
      {activeTab === "base_projection" && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="rounded border border-[#EDE9E0] bg-white p-3.5 space-y-2">
              <h3 className="text-sm font-bold text-[#121212]">
                Erosi Basis Pajak Formal ke Sektor Informal &amp; Deadweight Loss
              </h3>
              <p className="text-[11px] text-[#59554E]">
                Ketika tarif naik melampaui ambang kepatuhan, pangsa ekonomi formal menyusut sementara beban efisiensi (Harberger DWL) meningkat secara kuadratik.
              </p>
              <ChartContainer
                title="Komposisi Basis Formal vs Informal & DWL"
                option={baseErosionOption}
                height={280}
                embedded
              />
            </div>

            <div className="rounded border border-[#EDE9E0] bg-white p-3.5 space-y-2">
              <h3 className="text-sm font-bold text-[#121212]">
                Proyeksi 5 Tahun: Status Quo vs Reformasi Digital (Coretax)
              </h3>
              <p className="text-[11px] text-[#59554E]">
                Membandingkan jalur rasio pajak apabila tarif tetap {params.effectiveTaxRatePct}% dengan penguatan penegakan administrasi bertahap (+6,5% indeks/tahun) vs skenario pasif.
              </p>
              <ChartContainer
                title="Lintasan Rasio Pajak & Formalisasi 5 Tahun"
                option={fiveYearOption}
                height={280}
                embedded
              />
            </div>
          </div>

          <div className="rounded border border-[#EDE9E0] bg-white p-3.5 space-y-2.5">
            <h3 className="text-sm font-bold text-[#121212]">
              Tabel Proyeksi Rasio Pajak &amp; Penyusutan Sektor Informal (5 Tahun)
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[600px] border-collapse text-right text-xs font-mono-tabular">
                <thead>
                  <tr className="border-b border-[#D6D1C7] bg-[#FAF8F5] text-[10px] font-semibold uppercase tracking-wider text-[#59554E]">
                    <th className="py-2 pl-3 pr-2 text-left">Periode</th>
                    <th className="py-2 px-2">Rasio Pajak Status Quo</th>
                    <th className="py-2 px-2 text-[#146C43]">
                      Rasio Pajak Reformasi
                    </th>
                    <th className="py-2 px-2 text-[#006BA2]">
                      Tambahan Ruang Fiskal
                    </th>
                    <th className="py-2 px-2">Informal Status Quo</th>
                    <th className="py-2 pl-2 pr-3 text-[#B45309]">
                      Informal Reformasi
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDE9E0]">
                  {result.fiveYearProjection.map((row) => {
                    const gain = row.reformTaxRatioPct - row.baselineTaxRatioPct;
                    return (
                      <tr key={row.yearIndex} className="hover:bg-[#FAF8F5]">
                        <td className="py-2 pl-3 pr-2 text-left font-semibold text-[#121212]">
                          {row.yearLabel}
                        </td>
                        <td className="py-2 px-2">
                          {fmtNum(row.baselineTaxRatioPct, 2)}%
                        </td>
                        <td className="py-2 px-2 font-semibold text-[#146C43]">
                          {fmtNum(row.reformTaxRatioPct, 2)}%
                        </td>
                        <td className="py-2 px-2 font-semibold text-[#006BA2]">
                          +{fmtNum(Math.max(0, gain), 2)}% PDB
                        </td>
                        <td className="py-2 px-2">
                          {fmtNum(row.baselineInformalPct, 1)}%
                        </td>
                        <td className="py-2 pl-2 pr-3 font-semibold text-[#B45309]">
                          {fmtNum(row.reformInformalPct, 1)}%
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: ENFORCEMENT & INFORMALITY SENSITIVITY SWEEPS */}
      {activeTab === "sensitivity" && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="rounded border border-[#EDE9E0] bg-white p-3.5 space-y-2">
            <h3 className="text-sm font-bold text-[#121212]">
              Sensitivitas Penegakan Pajak &amp; Coretax (15%–90%)
            </h3>
            <p className="text-[11px] text-[#59554E]">
              Penguatan administrasi dan kepatuhan digital menekan kebocoran ke ekonomi bayangan serta meningkatkan rasio pajak aktual maupun puncak maksimum Laffer.
            </p>
            <ChartContainer
              title="Dampak Penegakan Pajak terhadap Rasio Pajak & Informalitas"
              option={enfSweepOption}
              height={290}
              embedded
            />
          </div>

          <div className="rounded border border-[#EDE9E0] bg-white p-3.5 space-y-2">
            <h3 className="text-sm font-bold text-[#121212]">
              Sensitivitas Pangsa Ekonomi Informal (15%–65%)
            </h3>
            <p className="text-[11px] text-[#59554E]">
              Semakin besar sektor informal struktural, semakin rendah rasio pajak yang terkumpul dan semakin sempit batas puncak tarif optimal τ*.
            </p>
            <ChartContainer
              title="Dampak Informalitas terhadap Rasio Pajak & Puncak τ*"
              option={infSweepOption}
              height={290}
              embedded
            />
          </div>
        </div>
      )}

      {/* TAB 4: CASE STUDIES & SAVED SCENARIOS */}
      {activeTab === "cases" && (
        <div className="space-y-5">
          {/* Save Scenario Controls */}
          <div className="flex flex-col gap-2 rounded border border-[#EDE9E0] bg-[#FAF8F5] p-3.5 sm:flex-row sm:items-center">
            <input
              type="text"
              value={scenarioName}
              onChange={(e) => setScenarioName(e.target.value)}
              placeholder="Simpan skenario fiskal aktif (mis. Reformasi Coretax 2026)..."
              className="min-h-[36px] flex-1 rounded border border-[#D6D1C7] bg-white px-3 py-1.5 text-xs text-[#121212] focus:border-[#121212] focus:outline-none"
            />
            <button
              type="button"
              onClick={handleSaveScenario}
              className="inline-flex min-h-[36px] shrink-0 items-center justify-center gap-1.5 rounded bg-[#121212] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#2C2B29]"
            >
              <Save className="h-3.5 w-3.5" aria-hidden="true" />
              Simpan Skenario
            </button>
            {savedScenarios.length > 0 && (
              <button
                type="button"
                onClick={() => setSavedScenarios(clearLafferScenarios())}
                className="inline-flex min-h-[36px] shrink-0 items-center justify-center gap-1.5 rounded border border-[#D6D1C7] bg-white px-3 py-1.5 text-xs font-medium text-[#E3120B] transition-colors hover:border-[#E3120B]"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                Hapus Semua
              </button>
            )}
          </div>

          {/* Saved Scenarios Table */}
          {savedScenarios.length > 0 && (
            <div className="overflow-x-auto rounded border border-[#EDE9E0]">
              <table className="w-full min-w-[640px] border-collapse text-left text-xs">
                <thead className="bg-[#FAF8F5]">
                  <tr className="border-b border-[#D6D1C7] text-[10px] font-semibold uppercase tracking-wider text-[#59554E]">
                    <th className="py-2 pl-3 pr-2">Nama Skenario</th>
                    <th className="py-2 px-2">Kasus Acuan</th>
                    <th className="py-2 px-2 text-right">Tarif</th>
                    <th className="py-2 px-2 text-right">Rasio Pajak</th>
                    <th className="py-2 px-2 text-right">Puncak τ*</th>
                    <th className="py-2 px-2 text-right">Informal</th>
                    <th className="py-2 px-2 text-right">Zona</th>
                    <th className="py-2 pl-2 pr-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDE9E0] bg-white">
                  {savedScenarios.map((sc) => (
                    <tr key={sc.id} className="hover:bg-[#FAF8F5]">
                      <td className="py-2 pl-3 pr-2 font-semibold text-[#121212]">
                        {sc.name}
                      </td>
                      <td className="py-2 px-2 text-[#59554E]">{sc.caseLabel}</td>
                      <td className="py-2 px-2 text-right font-mono-tabular">
                        {sc.params.effectiveTaxRatePct}%
                      </td>
                      <td className="py-2 px-2 text-right font-mono-tabular text-[#006BA2]">
                        {fmtNum(sc.taxRatioPct, 2)}%
                      </td>
                      <td className="py-2 px-2 text-right font-mono-tabular text-[#146C43]">
                        {sc.optimalTaxRatePct}%
                      </td>
                      <td className="py-2 px-2 text-right font-mono-tabular text-[#B45309]">
                        {fmtNum(sc.informalShadowSharePct, 1)}%
                      </td>
                      <td className="py-2 px-2 text-right font-medium">
                        {sc.lafferZone}
                      </td>
                      <td className="py-2 pl-2 pr-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedCaseId(sc.caseId);
                            setParams({ ...sc.params });
                            setActiveTab("curve");
                            setNotice({
                              text: `Skenario "${sc.name}" dimuat kembali.`,
                              tone: "info",
                            });
                          }}
                          className="mr-2 font-semibold text-[#006BA2] hover:underline"
                        >
                          Muat
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setSavedScenarios(deleteLafferScenario(sc.id))
                          }
                          className="font-medium text-[#E3120B] hover:underline"
                        >
                          Hapus
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Benchmark Chart */}
          <div className="rounded border border-[#EDE9E0] bg-white p-3.5 space-y-2">
            <h3 className="text-sm font-bold text-[#121212]">
              Perbandingan 6 Studi Kasus APBN Indonesia &amp; Teori Klasik Kurva Laffer
            </h3>
            <ChartContainer
              title="Rasio Pajak, Tarif Efektif & Puncak Optimal τ* Antar Kasus"
              option={benchmarkOption}
              height={260}
              embedded
            />
          </div>

          {/* Case Study Cards */}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            {caseBenchmarks.map(({ cs, sim }) => {
              const isSelected = cs.id === selectedCaseId;
              return (
                <article
                  key={cs.id}
                  className={`flex flex-col justify-between rounded border p-3.5 space-y-3 ${
                    isSelected
                      ? "border-[#121212] bg-[#FAF8F5]"
                      : "border-[#EDE9E0] bg-white"
                  }`}
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-[#59554E]">
                      <span>{cs.categoryTag}</span>
                      <span className="font-mono-tabular">{cs.period}</span>
                    </div>
                    <h4 className="text-sm font-bold text-[#121212]">
                      {cs.episode}
                    </h4>
                    <p className="text-[11px] leading-relaxed text-[#59554E]">
                      {cs.contextSummary}
                    </p>
                    <p className="border-t border-[#EDE9E0] pt-1.5 text-[11px] leading-relaxed text-[#3F3D39]">
                      <span className="font-semibold text-[#121212]">
                        Pelajaran:{" "}
                      </span>
                      {cs.fiscalLesson}
                    </p>
                  </div>

                  <div className="space-y-2 border-t border-[#EDE9E0] pt-2">
                    <div className="grid grid-cols-3 gap-1.5 text-center font-mono-tabular text-[11px]">
                      <div className="rounded border border-[#EDE9E0] bg-[#FAF8F5] px-1.5 py-1">
                        <div className="text-[9px] text-[#6E685E]">Tarif / τ*</div>
                        <div className="font-semibold text-[#121212]">
                          {cs.params.effectiveTaxRatePct}% / {sim.optimalTaxRatePct}%
                        </div>
                      </div>
                      <div className="rounded border border-[#EDE9E0] bg-[#FAF8F5] px-1.5 py-1">
                        <div className="text-[9px] text-[#6E685E]">Tax Ratio</div>
                        <div className="font-semibold text-[#006BA2]">
                          {fmtNum(sim.taxRatioPct, 2)}%
                        </div>
                      </div>
                      <div className="rounded border border-[#EDE9E0] bg-[#FAF8F5] px-1.5 py-1">
                        <div className="text-[9px] text-[#6E685E]">Informal</div>
                        <div className="font-semibold text-[#B45309]">
                          {fmtNum(sim.informalShadowSharePct, 1)}%
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleLoadCase(cs)}
                      className="inline-flex min-h-[32px] w-full items-center justify-center rounded border border-[#121212] bg-white px-3 py-1 text-xs font-semibold text-[#121212] transition-colors hover:bg-[#121212] hover:text-white"
                    >
                      Muat ke Simulator
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
