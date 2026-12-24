import { useMemo, useState } from "react";
import * as echarts from "echarts";
import {
  BarChart3,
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
  DEFAULT_FISCAL_RULE_PARAMS,
  FISCAL_RULE_CASE_STUDIES,
  FISCAL_RULE_PRESETS,
  FiscalComplianceStatus,
  FiscalRuleCaseStudy,
  FiscalRuleParams,
  STATUTORY_DEBT_CEILING,
  STATUTORY_DEFICIT_LIMIT,
  SavedFiscalRuleScenario,
  buildNominalGrowthSweep,
  buildStructuralDeficitSweep,
  clearFiscalRuleScenarios,
  deleteFiscalRuleScenario,
  loadSavedFiscalRuleScenarios,
  runFiscalRuleSimulation,
  saveFiscalRuleScenario,
} from "../engines/fiscalRuleComplianceEngine";

type FiscalRuleTab = "trajectory" | "comparison" | "sensitivity" | "cases";

function fmtNum(v: number, digits = 1): string {
  return v.toLocaleString("id-ID", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

function fmtSignedPct(v: number, digits = 2): string {
  const sign = v > 0 ? "+" : v < 0 ? "−" : "";
  return `${sign}${fmtNum(Math.abs(v), digits)}%`;
}

function statusColor(status: FiscalComplianceStatus): string {
  if (status === "Melanggar Aturan (Breach 3% / 60%)") return "#E3120B";
  if (status === "Waspada (Ruang Sempit / Escape)") return "#B45309";
  return "#146C43";
}

function statusBadgeLabel(status: FiscalComplianceStatus): string {
  if (status === "Melanggar Aturan (Breach 3% / 60%)") {
    return "Melanggar Aturan 3% / 60%";
  }
  if (status === "Waspada (Ruang Sempit / Escape)") {
    return "Waspada / Klausul Escape";
  }
  return "Patuh UU 17/2003 (Zona Aman)";
}

interface RuleSliderSpec {
  key: keyof FiscalRuleParams;
  label: string;
  min: number;
  max: number;
  step: number;
  unit: string;
  digits: number;
  hint: string;
}

const RULE_SLIDER_GROUPS: Array<{
  title: string;
  items: RuleSliderSpec[];
}> = [
  {
    title: "Defisit Struktural & Komponen Siklikal APBN",
    items: [
      {
        key: "structuralDeficitPctGdp",
        label: "Defisit Struktural APBN",
        min: 0.5,
        max: 5.0,
        step: 0.1,
        unit: "% PDB",
        digits: 1,
        hint: "Defisit fiskal mendasar ketika output gap nol; menjaga < 2,2% memberi bantalan aman.",
      },
      {
        key: "outputGapPct",
        label: "Output Gap Ekonomi Awal",
        min: -5.0,
        max: 4.0,
        step: 0.2,
        unit: "% PDB",
        digits: 1,
        hint: "Negatif saat resesi (otomatis memperlebar defisit siklikal), positif saat ekonomi overheating.",
      },
      {
        key: "cyclicalBudgetSensitivity",
        label: "Sensitivitas Anggaran thd Siklus",
        min: 0.15,
        max: 0.55,
        step: 0.02,
        unit: "x",
        digits: 2,
        hint: "Besarnya pelebaran defisit (automatic stabilizer) per 1% penurunan output gap.",
      },
      {
        key: "fiscalConsolidationStepPct",
        label: "Kecepatan Konsolidasi Struktural",
        min: 0.0,
        max: 0.6,
        step: 0.05,
        unit: "%/thn",
        digits: 2,
        hint: "Penurunan defisit struktural tahunan menuju jangkar aman 2,2% PDB.",
      },
    ],
  },
  {
    title: "Dinamika Utang 60%, Pertumbuhan & Klausul Escape",
    items: [
      {
        key: "initialDebtPctGdp",
        label: "Stok Utang Pemerintah Awal",
        min: 20.0,
        max: 95.0,
        step: 0.5,
        unit: "% PDB",
        digits: 1,
        hint: "Rasio utang terhadap PDB saat ini (RI ~39,5% PDB; plafon UU 60,0% PDB).",
      },
      {
        key: "nominalGdpGrowthPct",
        label: "Pertumbuhan PDB Nominal",
        min: 2.0,
        max: 11.0,
        step: 0.2,
        unit: "%/thn",
        digits: 1,
        hint: "Penyebut rasio utang (g): pertumbuhan nominal 7–8% menekan utang lebih cepat.",
      },
      {
        key: "effectiveInterestRatePct",
        label: "Bunga Efektif Utang (SBN)",
        min: 3.0,
        max: 10.0,
        step: 0.2,
        unit: "%/thn",
        digits: 1,
        hint: "Biaya kupon rata-rata utang yang menentukan beban bunga tahunan APBN.",
      },
      {
        key: "escapeClauseThresholdGapPct",
        label: "Ambang Output Gap Klausul Escape",
        min: -6.0,
        max: -1.5,
        step: 0.25,
        unit: "% PDB",
        digits: 2,
        hint: "Batas kontraksi output gap yang melegalkan relaksasi sementara di atas 3% (ala Perppu 1/2020).",
      },
      {
        key: "horizonYears",
        label: "Horizon Uji Kepatuhan",
        min: 5,
        max: 20,
        step: 1,
        unit: "thn",
        digits: 0,
        hint: "Rentang proyeksi untuk menguji konvergensi utang menuju keseimbangan Domar.",
      },
    ],
  },
];

export function FiscalRuleComplianceSimulator() {
  const [selectedCaseId, setSelectedCaseId] = useState<string>(
    FISCAL_RULE_CASE_STUDIES[0].id
  );
  const [params, setParams] = useState<FiscalRuleParams>({
    ...DEFAULT_FISCAL_RULE_PARAMS,
  });
  const [activeTab, setActiveTab] = useState<FiscalRuleTab>("trajectory");
  const [scenarioName, setScenarioName] = useState("");
  const [savedScenarios, setSavedScenarios] = useState<
    SavedFiscalRuleScenario[]
  >(() => loadSavedFiscalRuleScenarios());

  const activeCase: FiscalRuleCaseStudy = useMemo(
    () =>
      FISCAL_RULE_CASE_STUDIES.find((c) => c.id === selectedCaseId) ??
      FISCAL_RULE_CASE_STUDIES[0],
    [selectedCaseId]
  );

  const result = useMemo(() => runFiscalRuleSimulation(params), [params]);
  const deficitSweep = useMemo(
    () => buildStructuralDeficitSweep(params),
    [params]
  );
  const growthSweep = useMemo(
    () => buildNominalGrowthSweep(params),
    [params]
  );

  const updateParam = (key: keyof FiscalRuleParams, value: number) => {
    setParams((prev) => ({ ...prev, [key]: value }));
  };

  const handleSelectCase = (caseId: string) => {
    const found = FISCAL_RULE_CASE_STUDIES.find((c) => c.id === caseId);
    if (!found) return;
    setSelectedCaseId(caseId);
    setParams({ ...found.params });
  };

  const handleApplyPreset = (presetParams: FiscalRuleParams) => {
    setParams({ ...presetParams });
  };

  const handleReset = () => {
    setParams({ ...activeCase.params });
  };

  const handleSaveScenario = () => {
    const label =
      scenarioName.trim() ||
      `Def. Struk ${fmtNum(params.structuralDeficitPctGdp, 1)}% · g ${fmtNum(params.nominalGdpGrowthPct, 1)}%`;
    const next = saveFiscalRuleScenario(label, activeCase, params, result);
    setSavedScenarios(next);
    setScenarioName("");
  };

  const handleLoadSaved = (item: SavedFiscalRuleScenario) => {
    setSelectedCaseId(item.caseId);
    setParams({ ...item.params });
    setActiveTab("trajectory");
  };

  const handleDeleteSaved = (id: string) => {
    setSavedScenarios(deleteFiscalRuleScenario(id));
  };

  const handleClearSaved = () => {
    setSavedScenarios(clearFiscalRuleScenarios());
  };

  // Chart 1: Trajectory of Structural & Headline Deficit vs 3% + Debt vs 60%
  const trajectoryOption = useMemo<echarts.EChartsOption>(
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
      grid: { left: 52, right: 54, top: 42, bottom: 28 },
      xAxis: {
        type: "category",
        data: result.trajectory.map((pt) => pt.label),
        axisLabel: { color: "#59554E", fontSize: 10 },
      },
      yAxis: [
        {
          type: "value",
          name: "Defisit (% PDB)",
          min: 0,
          nameTextStyle: { color: "#006BA2", fontSize: 10 },
          axisLabel: { color: "#006BA2", fontSize: 10, formatter: "{value}%" },
          splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
        },
        {
          type: "value",
          name: "Utang / PDB (%)",
          min: 0,
          nameTextStyle: { color: "#146C43", fontSize: 10 },
          axisLabel: { color: "#146C43", fontSize: 10, formatter: "{value}%" },
          splitLine: { show: false },
        },
      ],
      series: [
        {
          name: "Defisit Struktural (% PDB)",
          type: "bar",
          barMaxWidth: 18,
          data: result.trajectory.map((pt) => pt.structuralDeficitPct),
          itemStyle: { color: "#90B8CE" },
        },
        {
          name: "Defisit Aktual / Headline (% PDB)",
          type: "line",
          smooth: true,
          data: result.trajectory.map((pt) => pt.headlineDeficitPct),
          lineStyle: { color: "#006BA2", width: 2.5 },
          itemStyle: { color: "#006BA2" },
          markLine: {
            silent: true,
            symbol: "none",
            lineStyle: { color: "#E3120B", type: "dashed", width: 1.5 },
            label: {
              formatter: "Batas UU 3%",
              color: "#E3120B",
              fontSize: 10,
              position: "insideEndTop",
            },
            data: [{ yAxis: STATUTORY_DEFICIT_LIMIT }],
          },
        },
        {
          name: "Rasio Utang / PDB (%)",
          type: "line",
          yAxisIndex: 1,
          smooth: true,
          data: result.trajectory.map((pt) => pt.debtToGdpPct),
          lineStyle: { color: "#146C43", width: 2.5 },
          itemStyle: { color: "#146C43" },
          markLine: {
            silent: true,
            symbol: "none",
            lineStyle: { color: "#B45309", type: "dotted", width: 1.5 },
            label: {
              formatter: "Plafon UU 60%",
              color: "#B45309",
              fontSize: 10,
              position: "insideStartTop",
            },
            data: [{ yAxis: STATUTORY_DEBT_CEILING }],
          },
        },
      ],
    }),
    [result.trajectory]
  );

  // Chart 2: 4 Regime Benchmarks Comparison
  const comparisonOption = useMemo<echarts.EChartsOption>(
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
      grid: { left: 54, right: 54, top: 40, bottom: 38 },
      xAxis: {
        type: "category",
        data: result.regimeComparison.map((b) => b.label),
        axisLabel: {
          color: "#59554E",
          fontSize: 10,
          interval: 0,
          width: 115,
          overflow: "truncate",
        },
      },
      yAxis: [
        {
          type: "value",
          name: "Utang Puncak & Domar (%)",
          nameTextStyle: { color: "#146C43", fontSize: 10 },
          axisLabel: { color: "#146C43", fontSize: 10, formatter: "{value}%" },
          splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
        },
        {
          type: "value",
          name: "Defisit Thn 1 (% PDB)",
          nameTextStyle: { color: "#006BA2", fontSize: 10 },
          axisLabel: { color: "#006BA2", fontSize: 10, formatter: "{value}%" },
          splitLine: { show: false },
        },
      ],
      series: [
        {
          name: "Puncak Utang / PDB (%)",
          type: "bar",
          barMaxWidth: 26,
          data: result.regimeComparison.map((b) => ({
            value: b.peakDebtPctGdp,
            itemStyle: {
              color:
                b.peakDebtPctGdp > STATUTORY_DEBT_CEILING
                  ? "#E3120B"
                  : "#146C43",
            },
          })),
          markLine: {
            silent: true,
            symbol: "none",
            lineStyle: { color: "#B45309", type: "dashed", width: 1 },
            data: [{ yAxis: STATUTORY_DEBT_CEILING }],
          },
        },
        {
          name: "Keseimbangan Domar b* (% PDB)",
          type: "bar",
          barMaxWidth: 26,
          data: result.regimeComparison.map((b) => b.impliedSteadyStateDebtPct),
          itemStyle: { color: "#90B8CE" },
        },
        {
          name: "Defisit Aktual Thn 1 (% PDB)",
          type: "line",
          yAxisIndex: 1,
          data: result.regimeComparison.map((b) => b.year1HeadlineDeficitPct),
          lineStyle: { color: "#006BA2", width: 2.5 },
          itemStyle: { color: "#006BA2" },
        },
      ],
    }),
    [result.regimeComparison]
  );

  // Chart 3A: Structural Deficit Sweep (1.0% - 3.8%)
  const deficitSweepOption = useMemo<echarts.EChartsOption>(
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
      grid: { left: 52, right: 52, top: 38, bottom: 36 },
      xAxis: {
        type: "category",
        name: "Defisit Struktural (% PDB)",
        nameLocation: "middle",
        nameGap: 22,
        data: deficitSweep.map((s) => `${fmtNum(s.paramValue, 1)}%`),
        nameTextStyle: { color: "#59554E", fontSize: 10 },
        axisLabel: { color: "#59554E", fontSize: 10 },
      },
      yAxis: [
        {
          type: "value",
          name: "Utang Akhir & Domar (%)",
          nameTextStyle: { color: "#146C43", fontSize: 10 },
          axisLabel: { color: "#146C43", fontSize: 10, formatter: "{value}%" },
          splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
        },
        {
          type: "value",
          name: "Defisit Aktual Thn 1 (%)",
          nameTextStyle: { color: "#006BA2", fontSize: 10 },
          axisLabel: { color: "#006BA2", fontSize: 10, formatter: "{value}%" },
          splitLine: { show: false },
        },
      ],
      series: [
        {
          name: "Utang Akhir Horizon (% PDB)",
          type: "bar",
          barMaxWidth: 22,
          data: deficitSweep.map((s) => ({
            value: s.terminalDebtPctGdp,
            itemStyle: {
              color:
                s.terminalDebtPctGdp > STATUTORY_DEBT_CEILING
                  ? "#E3120B"
                  : "#146C43",
            },
          })),
          markLine: {
            silent: true,
            symbol: "none",
            lineStyle: { color: "#B45309", type: "dashed", width: 1 },
            data: [{ yAxis: STATUTORY_DEBT_CEILING }],
          },
        },
        {
          name: "Keseimbangan Domar b* (% PDB)",
          type: "line",
          data: deficitSweep.map((s) => s.impliedSteadyStateDebtPct),
          lineStyle: { color: "#B45309", width: 2, type: "dashed" },
          itemStyle: { color: "#B45309" },
        },
        {
          name: "Defisit Aktual Thn 1 (% PDB)",
          type: "line",
          yAxisIndex: 1,
          data: deficitSweep.map((s) => s.year1HeadlineDeficitPct),
          lineStyle: { color: "#006BA2", width: 2.5 },
          itemStyle: { color: "#006BA2" },
        },
      ],
    }),
    [deficitSweep]
  );

  // Chart 3B: Nominal GDP Growth Sweep (3.0% - 10.5%)
  const growthSweepOption = useMemo<echarts.EChartsOption>(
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
      grid: { left: 52, right: 52, top: 38, bottom: 36 },
      xAxis: {
        type: "category",
        name: "Pertumbuhan PDB Nominal g (%/thn)",
        nameLocation: "middle",
        nameGap: 22,
        data: growthSweep.map((s) => `${fmtNum(s.paramValue, 1)}%`),
        nameTextStyle: { color: "#59554E", fontSize: 10 },
        axisLabel: { color: "#59554E", fontSize: 10 },
      },
      yAxis: [
        {
          type: "value",
          name: "Utang Akhir & Domar (%)",
          nameTextStyle: { color: "#146C43", fontSize: 10 },
          axisLabel: { color: "#146C43", fontSize: 10, formatter: "{value}%" },
          splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
        },
        {
          type: "value",
          name: "Thn Melanggar (Total)",
          minInterval: 1,
          nameTextStyle: { color: "#E3120B", fontSize: 10 },
          axisLabel: { color: "#E3120B", fontSize: 10 },
          splitLine: { show: false },
        },
      ],
      series: [
        {
          name: "Utang Akhir Horizon (% PDB)",
          type: "bar",
          barMaxWidth: 22,
          data: growthSweep.map((s) => ({
            value: s.terminalDebtPctGdp,
            itemStyle: {
              color:
                s.terminalDebtPctGdp > STATUTORY_DEBT_CEILING
                  ? "#E3120B"
                  : "#146C43",
            },
          })),
          markLine: {
            silent: true,
            symbol: "none",
            lineStyle: { color: "#B45309", type: "dashed", width: 1 },
            data: [{ yAxis: STATUTORY_DEBT_CEILING }],
          },
        },
        {
          name: "Keseimbangan Domar b* (% PDB)",
          type: "line",
          data: growthSweep.map((s) => s.impliedSteadyStateDebtPct),
          lineStyle: { color: "#006BA2", width: 2.5 },
          itemStyle: { color: "#006BA2" },
        },
        {
          name: "Total Pelanggaran 3% & 60% (Thn)",
          type: "line",
          yAxisIndex: 1,
          data: growthSweep.map((s) => s.breachYearsTotal),
          lineStyle: { color: "#E3120B", width: 2, type: "dotted" },
          itemStyle: { color: "#E3120B" },
        },
      ],
    }),
    [growthSweep]
  );

  return (
    <section
      id="fiscal-rule-compliance-simulator"
      className="rounded-md border border-[#D6D1C7] bg-[#FFFFFF] p-4 sm:p-6 space-y-5"
    >
      {/* Header */}
      <div className="flex flex-col gap-3 border-b border-[#EDE9E0] pb-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="space-y-1.5 max-w-3xl">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium uppercase tracking-wider text-[#59554E]">
            <Scale className="h-3.5 w-3.5 text-[#006BA2]" aria-hidden="true" />
            <span>Ekonomi Fiskal</span>
            <span className="text-[#C8C2B7]">·</span>
            <span>{activeCase.categoryTag}</span>
          </div>
          <h2 className="font-serif text-xl sm:text-2xl font-bold tracking-tight text-[#121212]">
            Kalkulator Batas Defisit Struktural 3% PDB &amp; Aturan Utang 60% PDB
          </h2>
          <p className="text-xs sm:text-sm leading-relaxed text-[#59554E]">
            Simulasikan kepatuhan fiskal UU Keuangan Negara No. 17/2003 dengan memisahkan defisit struktural dan siklikal, menguji klausul escape saat resesi, serta menghitung titik keseimbangan utang jangka panjang Domar–Maastricht b* = d·(1+g)/g.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            className="inline-flex items-center rounded border px-2.5 py-1 text-[11px] font-semibold"
            style={{
              borderColor: statusColor(result.complianceStatus),
              color: statusColor(result.complianceStatus),
              backgroundColor: "#FAF8F5",
            }}
          >
            {statusBadgeLabel(result.complianceStatus)}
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

      {/* Case Selector + Quick Presets */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
        <div className="lg:col-span-5 rounded border border-[#E6E2DA] bg-[#FAF8F5] p-3 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="frule-case-select"
              className="text-[11px] font-semibold uppercase tracking-wider text-[#59554E]"
            >
              Studi Kasus UU 17/2003 &amp; Maastricht
            </label>
            <span className="font-mono-tabular text-[11px] text-[#787268]">
              {activeCase.period}
            </span>
          </div>
          <select
            id="frule-case-select"
            value={selectedCaseId}
            onChange={(e) => handleSelectCase(e.target.value)}
            className="w-full rounded border border-[#D6D1C7] bg-white px-2.5 py-1.5 text-xs font-medium text-[#121212] focus:border-[#006BA2] focus:outline-none"
          >
            {FISCAL_RULE_CASE_STUDIES.map((cs) => (
              <option key={cs.id} value={cs.id}>
                [{cs.categoryTag}] {cs.shortLabel}
              </option>
            ))}
          </select>
          <p className="text-[11px] leading-relaxed text-[#59554E]">
            {activeCase.contextSummary}
          </p>
        </div>

        <div className="lg:col-span-7 rounded border border-[#E6E2DA] bg-[#FAF8F5] p-3 space-y-2">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#59554E]">
            Skenario Cepat Uji Kepatuhan Fiskal
          </div>
          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 xl:grid-cols-3">
            {FISCAL_RULE_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => handleApplyPreset(preset.params)}
                className="rounded border border-[#D6D1C7] bg-white px-2.5 py-2 text-left transition-colors hover:border-[#006BA2]"
              >
                <div className="text-[11px] font-semibold text-[#121212]">
                  {preset.label}
                </div>
                <div className="mt-0.5 line-clamp-2 text-[10px] leading-snug text-[#59554E]">
                  {preset.description}
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 4 KPI Summary Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          title="Defisit Aktual Tahun 1"
          value={`${fmtNum(result.year1HeadlineDeficitPct, 2)}% PDB`}
          deltaText={`Struktural ${fmtNum(result.year1StructuralDeficitPct, 2)}% · Siklikal ${fmtSignedPct(result.year1CyclicalDeficitPct, 2)} · Ruang 3%: ${fmtSignedPct(result.year1HeadroomTo3Pct, 2)}`}
          deltaTone={
            result.year1HeadroomTo3Pct >= 0.35
              ? "positive"
              : result.year1HeadroomTo3Pct >= 0
                ? "warning"
                : "negative"
          }
        />
        <KpiCard
          title="Stok Utang Akhir & Puncak"
          value={`${fmtNum(result.terminalDebtPctGdp, 1)}% PDB`}
          deltaText={`Puncak ${fmtNum(result.peakDebtPctGdp, 1)}% PDB · Margin ke plafon 60%: ${fmtSignedPct(result.debtHeadroomTo60Pct, 1)}`}
          deltaTone={
            result.debtHeadroomTo60Pct >= 8.0
              ? "positive"
              : result.debtHeadroomTo60Pct >= 0
                ? "warning"
                : "negative"
          }
        />
        <KpiCard
          title="Utang Keseimbangan Domar (b*)"
          value={`${fmtNum(result.impliedSteadyStateDebtPct, 1)}% PDB`}
          deltaText={`Batas defisit aman utk 60% saat g = ${fmtNum(params.nominalGdpGrowthPct, 1)}%: maks ${fmtNum(result.requiredMaxDeficitFor60Pct, 2)}% PDB`}
          deltaTone={
            result.impliedSteadyStateDebtPct <= STATUTORY_DEBT_CEILING
              ? "positive"
              : "negative"
          }
        />
        <KpiCard
          title="Kepatuhan UU 17/2003 (3% & 60%)"
          value={
            result.yearsBreaching3Pct + result.yearsBreaching60Pct === 0
              ? "0 Pelanggaran"
              : `${result.yearsBreaching3Pct + result.yearsBreaching60Pct} Tahun Breach`
          }
          deltaText={`>3%: ${result.yearsBreaching3Pct} thn · >60%: ${result.yearsBreaching60Pct} thn · Escape: ${result.escapeClauseTriggeredYears} thn`}
          deltaTone={
            result.complianceStatus === "Patuh UU (Zona Aman 3% & 60%)"
              ? "positive"
              : result.complianceStatus === "Waspada (Ruang Sempit / Escape)"
                ? "warning"
                : "negative"
          }
        />
      </div>

      {/* Main Split Layout */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Controls Column */}
        <div className="lg:col-span-4 space-y-4">
          {RULE_SLIDER_GROUPS.map((group) => (
            <div
              key={group.title}
              className="rounded border border-[#E6E2DA] bg-[#FAF8F5] p-3.5 space-y-3"
            >
              <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#121212]">
                <Sliders className="h-3.5 w-3.5 text-[#006BA2]" aria-hidden="true" />
                <span>{group.title}</span>
              </div>
              <div className="space-y-3">
                {group.items.map((spec) => {
                  const val = params[spec.key];
                  const showPlus =
                    val > 0 &&
                    (spec.key === "outputGapPct" ||
                      spec.key === "escapeClauseThresholdGapPct");
                  return (
                    <div key={spec.key} className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <label
                          htmlFor={`frule-slider-${spec.key}`}
                          className="font-medium text-[#121212]"
                        >
                          {spec.label}
                        </label>
                        <span className="font-mono-tabular font-semibold text-[#006BA2]">
                          {showPlus ? "+" : ""}
                          {val < 0 ? `−${fmtNum(Math.abs(val), spec.digits)}` : fmtNum(val, spec.digits)}{" "}
                          {spec.unit}
                        </span>
                      </div>
                      <input
                        id={`frule-slider-${spec.key}`}
                        type="range"
                        min={spec.min}
                        max={spec.max}
                        step={spec.step}
                        value={val}
                        onChange={(e) =>
                          updateParam(spec.key, Number(e.target.value))
                        }
                        className="w-full accent-[#006BA2] cursor-pointer"
                      />
                      <p className="text-[10px] leading-snug text-[#59554E]">
                        {spec.hint}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        {/* Visualization & Analysis Column */}
        <div className="lg:col-span-8 space-y-4">
          {/* Tab Strip */}
          <div
            role="tablist"
            aria-label="Tampilan analisis kepatuhan batas defisit 3% dan utang 60%"
            className="flex flex-wrap gap-1.5 border-b border-[#EDE9E0] pb-2"
          >
            {[
              {
                id: "trajectory" as FiscalRuleTab,
                label: "Lintasan Defisit 3% & Utang 60%",
                icon: TrendingUp,
              },
              {
                id: "comparison" as FiscalRuleTab,
                label: "Komparasi 4 Rezim Fiskal",
                icon: BarChart3,
              },
              {
                id: "sensitivity" as FiscalRuleTab,
                label: "Sensitivitas Defisit & Pertumbuhan",
                icon: Sliders,
              },
              {
                id: "cases" as FiscalRuleTab,
                label: "Kasus UU 17/2003 & Tersimpan",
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
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex min-h-[34px] items-center gap-1.5 rounded px-3 py-1.5 text-xs font-medium transition-colors ${
                    active
                      ? "bg-[#121212] text-white"
                      : "bg-[#FAF8F5] text-[#3F3D39] hover:bg-[#EDE9E0]"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {activeTab === "trajectory" && (
            <div className="space-y-4">
              <div className="rounded border border-[#E6E2DA] bg-[#FAF8F5] p-3">
                <ChartContainer
                  title="Proyeksi Kepatuhan Batas Defisit 3% PDB & Plafon Utang 60% PDB"
                  subtitle="Memisahkan defisit struktural dan siklikal terhadap garis batas hukum 3% PDB serta mengevaluasi akumulasi utang terhadap plafon 60%."
                  option={trajectoryOption}
                  height={335}
                  embedded
                />
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <div className="rounded border border-[#E6E2DA] bg-[#FAF8F5] p-3 space-y-1">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[#006BA2]">
                    Diagnosis Defisit Struktural &amp; Dinamika Utang
                  </div>
                  <p className="text-xs leading-relaxed text-[#121212]">
                    {result.diagnosisText}
                  </p>
                </div>
                <div className="rounded border border-[#E6E2DA] bg-[#FAF8F5] p-3 space-y-1">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[#146C43]">
                    Rekomendasi Kepatuhan UU Keuangan Negara
                  </div>
                  <p className="text-xs leading-relaxed text-[#121212]">
                    {result.statutoryAdviceText}
                  </p>
                </div>
              </div>
            </div>
          )}

          {activeTab === "comparison" && (
            <div className="space-y-4">
              <div className="rounded border border-[#E6E2DA] bg-[#FAF8F5] p-3">
                <ChartContainer
                  title="Komparasi 4 Rezim Kepatuhan Aturan Fiskal"
                  subtitle="Membandingkan puncak utang, titik keseimbangan jangka panjang Domar b*, dan defisit awal lintas skenario."
                  option={comparisonOption}
                  height={305}
                  embedded
                />
              </div>

              <div className="overflow-x-auto rounded border border-[#E6E2DA]">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#E6E2DA] bg-[#FAF8F5] text-[11px] font-semibold text-[#59554E]">
                    <tr>
                      <th className="px-3 py-2">Rezim Kebijakan</th>
                      <th className="px-3 py-2 text-right">Defisit Thn 1</th>
                      <th className="px-3 py-2 text-right">Puncak Utang</th>
                      <th className="px-3 py-2 text-right">Domar b*</th>
                      <th className="px-3 py-2 text-right">Pelanggaran</th>
                      <th className="px-3 py-2">Status Kepatuhan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EDE9E0]">
                    {result.regimeComparison.map((row) => (
                      <tr key={row.id} className="hover:bg-[#FAF8F5]">
                        <td className="px-3 py-2 font-medium text-[#121212]">
                          {row.label}
                        </td>
                        <td className="px-3 py-2 text-right font-mono-tabular text-[#006BA2]">
                          {fmtNum(row.year1HeadlineDeficitPct, 2)}%
                        </td>
                        <td className="px-3 py-2 text-right font-mono-tabular text-[#121212]">
                          {fmtNum(row.peakDebtPctGdp, 1)}%
                        </td>
                        <td className="px-3 py-2 text-right font-mono-tabular text-[#59554E]">
                          {fmtNum(row.impliedSteadyStateDebtPct, 1)}%
                        </td>
                        <td className="px-3 py-2 text-right font-mono-tabular font-semibold text-[#121212]">
                          {row.breachYearsTotal} thn
                        </td>
                        <td
                          className="px-3 py-2 text-[11px] font-semibold"
                          style={{ color: statusColor(row.status) }}
                        >
                          {statusBadgeLabel(row.status)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === "sensitivity" && (
            <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
              <div className="rounded border border-[#E6E2DA] bg-[#FAF8F5] p-3">
                <ChartContainer
                  title="Sensitivitas Defisit Struktural (1,0%–3,8% PDB)"
                  subtitle="Kenaikan defisit struktural mengerek rasio utang jangka panjang Domar mendekati atau menembus plafon 60%."
                  option={deficitSweepOption}
                  height={295}
                  embedded
                />
              </div>
              <div className="rounded border border-[#E6E2DA] bg-[#FAF8F5] p-3">
                <ChartContainer
                  title="Sensitivitas Pertumbuhan PDB Nominal (3,0%–10,5%)"
                  subtitle="Pertumbuhan nominal lebih tinggi menurunkan rasio utang steady-state b* dan meminimalkan tahun pelanggaran."
                  option={growthSweepOption}
                  height={295}
                  embedded
                />
              </div>
            </div>
          )}

          {activeTab === "cases" && (
            <div className="space-y-4">
              {/* Save Scenario Controls */}
              <div className="rounded border border-[#E6E2DA] bg-[#FAF8F5] p-3 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#59554E]">
                    Simpan Skenario Kepatuhan Fiskal (Maks 6 Lokal)
                  </span>
                  {savedScenarios.length > 0 && (
                    <button
                      type="button"
                      onClick={handleClearSaved}
                      className="text-[11px] font-medium text-[#E3120B] hover:underline"
                    >
                      Hapus Semua
                    </button>
                  )}
                </div>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <input
                    type="text"
                    value={scenarioName}
                    onChange={(e) => setScenarioName(e.target.value)}
                    placeholder="Contoh: Defisit Struktural 2,0% + Pertumbuhan Nominal 7,5%"
                    className="flex-1 rounded border border-[#D6D1C7] bg-white px-2.5 py-1.5 text-xs text-[#121212] focus:border-[#006BA2] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleSaveScenario}
                    className="inline-flex min-h-[34px] items-center justify-center gap-1.5 rounded bg-[#121212] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#3F3D39]"
                  >
                    <Save className="h-3.5 w-3.5" aria-hidden="true" />
                    Simpan Skenario
                  </button>
                </div>

                {savedScenarios.length > 0 ? (
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {savedScenarios.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-start justify-between gap-2 rounded border border-[#D6D1C7] bg-white p-2.5"
                      >
                        <button
                          type="button"
                          onClick={() => handleLoadSaved(item)}
                          className="text-left flex-1 space-y-0.5"
                        >
                          <div className="text-xs font-semibold text-[#121212] hover:text-[#006BA2]">
                            {item.name}
                          </div>
                          <div className="font-mono-tabular text-[10px] text-[#59554E]">
                            Def {fmtNum(item.year1HeadlineDeficitPct, 2)}% · Utang{" "}
                            {fmtNum(item.terminalDebtPctGdp, 1)}% · Domar{" "}
                            {fmtNum(item.impliedSteadyStateDebtPct, 1)}%
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteSaved(item.id)}
                          aria-label={`Hapus skenario ${item.name}`}
                          className="rounded p-1 text-[#787268] hover:bg-[#FAF8F5] hover:text-[#E3120B]"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-[11px] text-[#787268]">
                    Belum ada skenario tersimpan. Simpan variasi defisit struktural, output gap, atau kecepatan konsolidasi untuk membandingkan kepatuhan terhadap batas 3% &amp; 60%.
                  </p>
                )}
              </div>

              {/* Case Studies Reference Cards */}
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {FISCAL_RULE_CASE_STUDIES.map((cs) => {
                  const isCurrent = cs.id === selectedCaseId;
                  return (
                    <div
                      key={cs.id}
                      className={`rounded border p-3 space-y-1.5 ${
                        isCurrent
                          ? "border-[#006BA2] bg-[#FAF8F5]"
                          : "border-[#E6E2DA] bg-white"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-[10px] font-semibold uppercase tracking-wider text-[#59554E]">
                        <span>{cs.categoryTag}</span>
                        <span className="font-mono-tabular">{cs.period}</span>
                      </div>
                      <h4 className="text-xs font-bold text-[#121212]">
                        {cs.episode}
                      </h4>
                      <p className="text-[11px] leading-relaxed text-[#59554E]">
                        {cs.contextSummary}
                      </p>
                      <p className="border-t border-[#EDE9E0] pt-1.5 text-[11px] leading-relaxed text-[#121212]">
                        <span className="font-semibold">Pelajaran Fiskal:</span>{" "}
                        {cs.fiscalLesson}
                      </p>
                      <button
                        type="button"
                        onClick={() => handleSelectCase(cs.id)}
                        className="mt-1 inline-flex items-center rounded border border-[#D6D1C7] bg-white px-2.5 py-1 text-[11px] font-medium text-[#121212] hover:border-[#006BA2] hover:text-[#006BA2]"
                      >
                        Muat Studi Kasus Ini
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
