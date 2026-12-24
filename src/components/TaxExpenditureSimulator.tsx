import { useMemo, useState } from "react";
import * as echarts from "echarts";
import {
  BarChart3,
  FileSpreadsheet,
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
  DEFAULT_TAX_EXPENDITURE_PARAMS,
  SavedTaxExpScenario,
  TAX_EXPENDITURE_CASE_STUDIES,
  TAX_EXPENDITURE_PRESETS,
  TaxExpCaseStudy,
  TaxExpEffectivenessRating,
  TaxExpenditureParams,
  buildTargetingPrecisionSweep,
  buildVatExemptionScaleSweep,
  clearTaxExpScenarios,
  deleteTaxExpScenario,
  loadSavedTaxExpScenarios,
  runTaxExpenditureSimulation,
  saveTaxExpScenario,
} from "../engines/taxExpenditureEngine";

type TaxExpTab = "composition" | "reform" | "sensitivity" | "cases";

function fmtNum(v: number, digits = 1): string {
  return v.toLocaleString("id-ID", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

function ratingColor(rating: TaxExpEffectivenessRating): string {
  if (rating === "Tidak Efektif (Bocor / Sunset Review)") return "#E3120B";
  if (rating === "Moderat (Perlu Penajaman)") return "#B45309";
  return "#146C43";
}

interface TaxExpSliderSpec {
  key: keyof TaxExpenditureParams;
  label: string;
  min: number;
  max: number;
  step: number;
  unit: string;
  digits: number;
  hint: string;
}

const TAX_EXP_SLIDER_GROUPS: Array<{
  title: string;
  items: TaxExpSliderSpec[];
}> = [
  {
    title: "Portofolio Belanja Perpajakan per Instrumen (APBN)",
    items: [
      {
        key: "vatExemptionTrillion",
        label: "Pembebasan & PPN DTP",
        min: 80,
        max: 320,
        step: 5,
        unit: "Rp T",
        digits: 0,
        hint: "Pengecualian PPN barang pokok/jasa strategis dan insentif PPN DTP properti/EV.",
      },
      {
        key: "citAllowanceAndUmkmTrillion",
        label: "Fasilitas PPh, Supertax R&D & UMKM",
        min: 30,
        max: 180,
        step: 4,
        unit: "Rp T",
        digits: 0,
        hint: "Tax allowance, supertax deduction vokasi/R&D (200–300%), serta PPh Final UMKM 0,5%.",
      },
      {
        key: "customsAndKekTrillion",
        label: "Bea Masuk DTP & Kawasan Ekonomi (KEK)",
        min: 15,
        max: 100,
        step: 3,
        unit: "Rp T",
        digits: 0,
        hint: "Pembebasan bea masuk bahan baku manufaktur, barang modal industri, dan fasilitas FTZ/KEK.",
      },
      {
        key: "targetedCreditsTrillion",
        label: "Kredit Pajak & PPh 21 DTP Strategis",
        min: 10,
        max: 90,
        step: 2,
        unit: "Rp T",
        digits: 0,
        hint: "Insentif PPh 21 DTP sektor padat karya/pariwisata serta kredit pajak transisi energi.",
      },
    ],
  },
  {
    title: "Ketepatan Sasaran, Pengganda & Tata Kelola",
    items: [
      {
        key: "targetingPrecisionPct",
        label: "Ketepatan Sasaran Penerima",
        min: 25,
        max: 92,
        step: 1,
        unit: "%",
        digits: 0,
        hint: "Proporsi belanja pajak yang benar-benar memicu aktivitas tambahan (sisanya deadweight leakage).",
      },
      {
        key: "sectoralMultiplier",
        label: "Pengganda Nilai Tambah Sektor Strategis",
        min: 0.8,
        max: 2.6,
        step: 0.05,
        unit: "x",
        digits: 2,
        hint: "Tambahan output & PDB per Rp 1 insentif produktif melalui rantai pasok dan serapan tenaga kerja.",
      },
      {
        key: "sunsetReviewStrictnessPct",
        label: "Ketegasan Sunset Clause & Audit BKF",
        min: 10,
        max: 95,
        step: 1,
        unit: "%",
        digits: 0,
        hint: "Kedisiplinan evaluasi manfaat-biaya dan pencabutan fasilitas yang sudah usang/tidak efektif.",
      },
      {
        key: "baselineTaxRatioPct",
        label: "Tax Ratio Potensial Pra-Insentif",
        min: 9.0,
        max: 16.0,
        step: 0.2,
        unit: "% PDB",
        digits: 1,
        hint: "Rasio penerimaan pajak potensial terhadap PDB sebelum dikurangi belanja perpajakan bersih.",
      },
      {
        key: "gdpTrillion",
        label: "PDB Nominal Nasional",
        min: 18000,
        max: 30000,
        step: 500,
        unit: "Rp T",
        digits: 0,
        hint: "Ukuran ekonomi nasional untuk mengkalibrasi porsi belanja perpajakan terhadap PDB.",
      },
    ],
  },
];

export function TaxExpenditureSimulator() {
  const [selectedCaseId, setSelectedCaseId] = useState<string>(
    TAX_EXPENDITURE_CASE_STUDIES[0].id
  );
  const [params, setParams] = useState<TaxExpenditureParams>({
    ...DEFAULT_TAX_EXPENDITURE_PARAMS,
  });
  const [activeTab, setActiveTab] = useState<TaxExpTab>("composition");
  const [scenarioName, setScenarioName] = useState("");
  const [savedScenarios, setSavedScenarios] = useState<SavedTaxExpScenario[]>(
    () => loadSavedTaxExpScenarios()
  );

  const activeCase: TaxExpCaseStudy = useMemo(
    () =>
      TAX_EXPENDITURE_CASE_STUDIES.find((c) => c.id === selectedCaseId) ??
      TAX_EXPENDITURE_CASE_STUDIES[0],
    [selectedCaseId]
  );

  const result = useMemo(() => runTaxExpenditureSimulation(params), [params]);
  const precisionSweep = useMemo(
    () => buildTargetingPrecisionSweep(params),
    [params]
  );
  const vatScaleSweep = useMemo(
    () => buildVatExemptionScaleSweep(params),
    [params]
  );

  const updateParam = (key: keyof TaxExpenditureParams, value: number) => {
    setParams((prev) => ({ ...prev, [key]: value }));
  };

  const handleSelectCase = (caseId: string) => {
    const found = TAX_EXPENDITURE_CASE_STUDIES.find((c) => c.id === caseId);
    if (!found) return;
    setSelectedCaseId(caseId);
    setParams({ ...found.params });
  };

  const handleApplyPreset = (presetParams: TaxExpenditureParams) => {
    setParams({ ...presetParams });
  };

  const handleReset = () => {
    setParams({ ...activeCase.params });
  };

  const handleSaveScenario = () => {
    const label =
      scenarioName.trim() ||
      `Tax Exp ${fmtNum(result.grossTaxExpPctGdp, 2)}% PDB · Sasaran ${params.targetingPrecisionPct}%`;
    const next = saveTaxExpScenario(label, activeCase, params, result);
    setSavedScenarios(next);
    setScenarioName("");
  };

  const handleLoadSaved = (item: SavedTaxExpScenario) => {
    setSelectedCaseId(item.caseId);
    setParams({ ...item.params });
    setActiveTab("composition");
  };

  const handleDeleteSaved = (id: string) => {
    setSavedScenarios(deleteTaxExpScenario(id));
  };

  const handleClearSaved = () => {
    setSavedScenarios(clearTaxExpScenarios());
  };

  // Chart 1: Breakdown by Instrument (Leakage vs Induced Recovery vs Net Cost)
  const compositionOption = useMemo<echarts.EChartsOption>(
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
      grid: { left: 54, right: 52, top: 38, bottom: 38 },
      xAxis: {
        type: "category",
        data: result.instrumentBreakdown.map((item) => item.label),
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
          name: "Nilai Fiskal (Rp T)",
          nameTextStyle: { color: "#59554E", fontSize: 10 },
          axisLabel: { color: "#59554E", fontSize: 10, formatter: "Rp {value}T" },
          splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
        },
        {
          type: "value",
          name: "Rasio Manfaat / Biaya (x)",
          nameTextStyle: { color: "#006BA2", fontSize: 10 },
          axisLabel: { color: "#006BA2", fontSize: 10, formatter: "{value}x" },
          splitLine: { show: false },
        },
      ],
      series: [
        {
          name: "Beban Fiskal Bersih APBN (Rp T)",
          type: "bar",
          barMaxWidth: 26,
          data: result.instrumentBreakdown.map((item) => item.netFiscalCostTrillion),
          itemStyle: { color: "#121212" },
        },
        {
          name: "Pemulihan Pajak Sekunder (Rp T)",
          type: "bar",
          barMaxWidth: 26,
          data: result.instrumentBreakdown.map(
            (item) => item.inducedTaxRecoveryTrillion
          ),
          itemStyle: { color: "#146C43" },
        },
        {
          name: "Kebocoran Deadweight / Redundansi (Rp T)",
          type: "bar",
          barMaxWidth: 26,
          data: result.instrumentBreakdown.map(
            (item) => item.redundancyLeakageTrillion
          ),
          itemStyle: { color: "#E3120B" },
        },
        {
          name: "Rasio Manfaat-Biaya (x)",
          type: "line",
          yAxisIndex: 1,
          data: result.instrumentBreakdown.map((item) => item.benefitToCostRatio),
          lineStyle: { color: "#006BA2", width: 2.5 },
          itemStyle: { color: "#006BA2" },
        },
      ],
    }),
    [result.instrumentBreakdown]
  );

  // Chart 2: Reform Benchmarks + 5-Year Sunset Trajectory
  const reformOption = useMemo<echarts.EChartsOption>(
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
      grid: { left: 54, right: 54, top: 38, bottom: 38 },
      xAxis: {
        type: "category",
        data: result.strategyBenchmarks.map((b) => b.label),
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
          name: "Nilai (Rp T)",
          nameTextStyle: { color: "#59554E", fontSize: 10 },
          axisLabel: { color: "#59554E", fontSize: 10, formatter: "Rp {value}T" },
          splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
        },
        {
          type: "value",
          name: "Pemulihan Pajak (%)",
          nameTextStyle: { color: "#146C43", fontSize: 10 },
          axisLabel: { color: "#146C43", fontSize: 10, formatter: "{value}%" },
          splitLine: { show: false },
        },
      ],
      series: [
        {
          name: "Beban Fiskal Bersih APBN (Rp T)",
          type: "bar",
          barMaxWidth: 28,
          data: result.strategyBenchmarks.map((b) => b.netFiscalDrainTrillion),
          itemStyle: { color: "#E3120B" },
        },
        {
          name: "Nilai Tambah PDB Tercipta (Rp T)",
          type: "bar",
          barMaxWidth: 28,
          data: result.strategyBenchmarks.map((b) => b.gdpGainTrillion),
          itemStyle: { color: "#006BA2" },
        },
        {
          name: "Rasio Pemulihan Pajak (%)",
          type: "line",
          yAxisIndex: 1,
          data: result.strategyBenchmarks.map((b) => b.recoveryPct),
          lineStyle: { color: "#146C43", width: 2.5 },
          itemStyle: { color: "#146C43" },
        },
      ],
    }),
    [result.strategyBenchmarks]
  );

  // Chart 3A: Targeting Precision Sweep
  const precisionSweepOption = useMemo<echarts.EChartsOption>(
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
        name: "Ketepatan Sasaran (%)",
        nameLocation: "middle",
        nameGap: 22,
        data: precisionSweep.map((s) => `${s.paramValue}%`),
        nameTextStyle: { color: "#59554E", fontSize: 10 },
        axisLabel: { color: "#59554E", fontSize: 10 },
      },
      yAxis: [
        {
          type: "value",
          name: "Pemulihan Pajak (%)",
          nameTextStyle: { color: "#146C43", fontSize: 10 },
          axisLabel: { color: "#146C43", fontSize: 10, formatter: "{value}%" },
          splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
        },
        {
          type: "value",
          name: "Benefit / Cost (x)",
          nameTextStyle: { color: "#006BA2", fontSize: 10 },
          axisLabel: { color: "#006BA2", fontSize: 10, formatter: "{value}x" },
          splitLine: { show: false },
        },
      ],
      series: [
        {
          name: "Rasio Pemulihan Pajak (%)",
          type: "bar",
          barMaxWidth: 24,
          data: precisionSweep.map((s) => s.recoveryPct),
          itemStyle: { color: "#146C43" },
        },
        {
          name: "Rasio Manfaat-Biaya (x)",
          type: "line",
          yAxisIndex: 1,
          data: precisionSweep.map((s) => s.benefitToCostRatio),
          lineStyle: { color: "#006BA2", width: 2.5 },
          itemStyle: { color: "#006BA2" },
        },
      ],
    }),
    [precisionSweep]
  );

  // Chart 3B: VAT Exemption Scale Sweep
  const vatSweepOption = useMemo<echarts.EChartsOption>(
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
        name: "Skala Pembebasan PPN (Rp T)",
        nameLocation: "middle",
        nameGap: 22,
        data: vatScaleSweep.map((s) => `Rp ${s.paramValue}T`),
        nameTextStyle: { color: "#59554E", fontSize: 10 },
        axisLabel: { color: "#59554E", fontSize: 10 },
      },
      yAxis: [
        {
          type: "value",
          name: "Tax Ratio Efektif (% PDB)",
          nameTextStyle: { color: "#E3120B", fontSize: 10 },
          axisLabel: { color: "#E3120B", fontSize: 10, formatter: "{value}%" },
          splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
        },
        {
          type: "value",
          name: "Belanja Pajak (% PDB)",
          nameTextStyle: { color: "#B45309", fontSize: 10 },
          axisLabel: { color: "#B45309", fontSize: 10, formatter: "{value}%" },
          splitLine: { show: false },
        },
      ],
      series: [
        {
          name: "Tax Ratio Efektif Neto (% PDB)",
          type: "line",
          data: vatScaleSweep.map((s) => s.effectiveTaxRatioPct),
          lineStyle: { color: "#E3120B", width: 2.5 },
          itemStyle: { color: "#E3120B" },
        },
        {
          name: "Total Belanja Perpajakan (% PDB)",
          type: "bar",
          yAxisIndex: 1,
          barMaxWidth: 24,
          data: vatScaleSweep.map((s) => s.grossPctGdp),
          itemStyle: { color: "#B45309" },
        },
      ],
    }),
    [vatScaleSweep]
  );

  return (
    <section
      id="tax-expenditure-simulator"
      className="rounded-md border border-[#D6D1C7] bg-[#FFFFFF] p-4 sm:p-6 space-y-5"
    >
      {/* Header */}
      <div className="flex flex-col gap-3 border-b border-[#EDE9E0] pb-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="space-y-1.5 max-w-3xl">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium uppercase tracking-wider text-[#59554E]">
            <FileSpreadsheet className="h-3.5 w-3.5 text-[#006BA2]" aria-hidden="true" />
            <span>Ekonomi Fiskal</span>
            <span className="text-[#C8C2B7]">·</span>
            <span>{activeCase.categoryTag}</span>
          </div>
          <h2 className="font-serif text-xl sm:text-2xl font-bold tracking-tight text-[#121212]">
            Analisis Belanja Perpajakan (Tax Expenditure) &amp; Insentif Sektor Strategis
          </h2>
          <p className="text-xs sm:text-sm leading-relaxed text-[#59554E]">
            Ukur efektivitas penerimaan negara dan pengganda nilai tambah PDB dari pembebasan PPN, fasilitas PPh/supertax R&amp;D, bea masuk KEK, serta kredit pajak strategis di bawah prinsip transparansi anggaran Stanley Surrey dan sunset review APBN.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            className="inline-flex items-center rounded border px-2.5 py-1 text-[11px] font-semibold"
            style={{
              borderColor: ratingColor(result.effectivenessRating),
              color: ratingColor(result.effectivenessRating),
              backgroundColor: "#FAF8F5",
            }}
          >
            Efektivitas: {result.effectivenessRating}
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
              htmlFor="taxexp-case-select"
              className="text-[11px] font-semibold uppercase tracking-wider text-[#59554E]"
            >
              Studi Kasus APBN &amp; Teori Klasik
            </label>
            <span className="font-mono-tabular text-[11px] text-[#787268]">
              {activeCase.period}
            </span>
          </div>
          <select
            id="taxexp-case-select"
            value={selectedCaseId}
            onChange={(e) => handleSelectCase(e.target.value)}
            className="w-full rounded border border-[#D6D1C7] bg-white px-2.5 py-1.5 text-xs font-medium text-[#121212] focus:border-[#006BA2] focus:outline-none"
          >
            {TAX_EXPENDITURE_CASE_STUDIES.map((cs) => (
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
            Skenario Cepat Struktur Belanja Perpajakan
          </div>
          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 xl:grid-cols-3">
            {TAX_EXPENDITURE_PRESETS.map((preset) => (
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
          title="Belanja Perpajakan Bruto"
          value={`Rp ${fmtNum(result.grossTaxExpTrillion, 0)} T`}
          deltaText={`${fmtNum(result.grossTaxExpPctGdp, 2)}% PDB · ${fmtNum(result.grossShareOfPotentialTaxPct, 1)}% dari pajak potensial`}
          deltaTone={
            result.grossTaxExpPctGdp > 1.9 ? "negative" : "neutral"
          }
        />
        <KpiCard
          title="Pemulihan Pajak & Kebocoran"
          value={`${fmtNum(result.revenueRecoveryPct, 1)}%`}
          deltaText={`Pajak balik Rp ${fmtNum(result.totalInducedRecoveryTrillion, 1)} T · Deadweight Rp ${fmtNum(result.totalLeakageTrillion, 1)} T`}
          deltaTone={
            result.revenueRecoveryPct >= 25
              ? "positive"
              : result.revenueRecoveryPct < 14
                ? "negative"
                : "warning"
          }
        />
        <KpiCard
          title="Beban Bersih & Tax Ratio Neto"
          value={`${fmtNum(result.effectiveTaxRatioPct, 2)}% PDB`}
          deltaText={`Beban bersih APBN Rp ${fmtNum(result.netFiscalDrainTrillion, 1)} T vs potensi ${fmtNum(params.baselineTaxRatioPct, 1)}%`}
          deltaTone={
            result.effectiveTaxRatioPct >= params.baselineTaxRatioPct - 1.1
              ? "positive"
              : "warning"
          }
        />
        <KpiCard
          title="Rasio Manfaat / Biaya (BCR)"
          value={`${fmtNum(result.benefitToCostRatio, 2)}x`}
          deltaText={`Nilai tambah PDB +Rp ${fmtNum(result.totalGdpValueAddedTrillion, 0)} T · ${result.effectivenessRating}`}
          deltaTone={
            result.effectivenessRating === "Efektif (Multiplier Tinggi)"
              ? "positive"
              : result.effectivenessRating === "Moderat (Perlu Penajaman)"
                ? "warning"
                : "negative"
          }
        />
      </div>

      {/* Main Split Layout */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Controls Column */}
        <div className="lg:col-span-4 space-y-4">
          {TAX_EXP_SLIDER_GROUPS.map((group) => (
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
                  return (
                    <div key={spec.key} className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <label
                          htmlFor={`taxexp-slider-${spec.key}`}
                          className="font-medium text-[#121212]"
                        >
                          {spec.label}
                        </label>
                        <span className="font-mono-tabular font-semibold text-[#006BA2]">
                          {fmtNum(val, spec.digits)} {spec.unit}
                        </span>
                      </div>
                      <input
                        id={`taxexp-slider-${spec.key}`}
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
            aria-label="Tampilan analisis belanja perpajakan dan sektor strategis"
            className="flex flex-wrap gap-1.5 border-b border-[#EDE9E0] pb-2"
          >
            {[
              {
                id: "composition" as TaxExpTab,
                label: "Komposisi Instrumen & Kebocoran",
                icon: TrendingUp,
              },
              {
                id: "reform" as TaxExpTab,
                label: "Strategi Reformasi & Sunset Review",
                icon: BarChart3,
              },
              {
                id: "sensitivity" as TaxExpTab,
                label: "Sensitivitas Sasaran & Skala PPN",
                icon: Sliders,
              },
              {
                id: "cases" as TaxExpTab,
                label: "Kasus APBN, Teori & Tersimpan",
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

          {activeTab === "composition" && (
            <div className="space-y-4">
              <div className="rounded border border-[#E6E2DA] bg-[#FAF8F5] p-3">
                <ChartContainer
                  title="Efektivitas Belanja Perpajakan per Instrumen: Beban Bersih vs Pemulihan vs Kebocoran"
                  subtitle="Membandingkan besarnya tax expenditure per pos APBN dengan pajak sekunder yang kembali dan rasio manfaat-biaya."
                  option={compositionOption}
                  height={330}
                  embedded
                />
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <div className="rounded border border-[#E6E2DA] bg-[#FAF8F5] p-3 space-y-1">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[#006BA2]">
                    Diagnosis Beban &amp; Penerimaan Negara
                  </div>
                  <p className="text-xs leading-relaxed text-[#121212]">
                    {result.diagnosisText}
                  </p>
                </div>
                <div className="rounded border border-[#E6E2DA] bg-[#FAF8F5] p-3 space-y-1">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[#146C43]">
                    Rekomendasi Sunset Clause &amp; Sektor Strategis
                  </div>
                  <p className="text-xs leading-relaxed text-[#121212]">
                    {result.sunsetAdviceText}
                  </p>
                </div>
              </div>
            </div>
          )}

          {activeTab === "reform" && (
            <div className="space-y-4">
              <div className="rounded border border-[#E6E2DA] bg-[#FAF8F5] p-3">
                <ChartContainer
                  title="Komparasi 4 Arsitektur Reformasi Belanja Perpajakan"
                  subtitle="Mengadu pembebasan umum tanpa evaluasi melawan sunset clause tertarget, konversi ke kredit pajak kinerja, dan subsidi on-budget."
                  option={reformOption}
                  height={305}
                  embedded
                />
              </div>

              <div className="overflow-x-auto rounded border border-[#E6E2DA]">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#E6E2DA] bg-[#FAF8F5] text-[11px] font-semibold text-[#59554E]">
                    <tr>
                      <th className="px-3 py-2">Instrumen / Strategi</th>
                      <th className="px-3 py-2 text-right">Bruto (Rp T)</th>
                      <th className="px-3 py-2 text-right">Kebocoran</th>
                      <th className="px-3 py-2 text-right">Pemulihan Pajak</th>
                      <th className="px-3 py-2 text-right">Nilai Tambah PDB</th>
                      <th className="px-3 py-2 text-right">BCR</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EDE9E0]">
                    {result.instrumentBreakdown.map((row) => (
                      <tr key={row.id} className="hover:bg-[#FAF8F5]">
                        <td className="px-3 py-2 font-medium text-[#121212]">
                          {row.label}
                        </td>
                        <td className="px-3 py-2 text-right font-mono-tabular text-[#59554E]">
                          Rp {fmtNum(row.grossCostTrillion, 1)} T
                        </td>
                        <td className="px-3 py-2 text-right font-mono-tabular text-[#E3120B]">
                          Rp {fmtNum(row.redundancyLeakageTrillion, 1)} T
                        </td>
                        <td className="px-3 py-2 text-right font-mono-tabular text-[#146C43]">
                          Rp {fmtNum(row.inducedTaxRecoveryTrillion, 1)} T
                        </td>
                        <td className="px-3 py-2 text-right font-mono-tabular text-[#006BA2]">
                          Rp {fmtNum(row.gdpValueAddedTrillion, 1)} T
                        </td>
                        <td className="px-3 py-2 text-right font-mono-tabular font-semibold text-[#121212]">
                          {fmtNum(row.benefitToCostRatio, 2)}x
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
                  title="Sensitivitas Ketepatan Sasaran (30%–90%)"
                  subtitle="Menunjukkan lonjakan rasio manfaat-biaya dan pemulihan pajak ketika deadweight loss ditekan."
                  option={precisionSweepOption}
                  height={290}
                  embedded
                />
              </div>
              <div className="rounded border border-[#E6E2DA] bg-[#FAF8F5] p-3">
                <ChartContainer
                  title="Sensitivitas Skala Pembebasan PPN (Rp 90–315 T)"
                  subtitle="Ekspansi pengecualian PPN memperbesar porsi belanja perpajakan thd PDB dan menggerus tax ratio neto."
                  option={vatSweepOption}
                  height={290}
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
                    Simpan Skenario Simulasi (Maks 6 Lokal)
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
                    placeholder="Contoh: Pangkas PPN + Supertax Vokasi 80% Sasaran"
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
                            Bruto Rp {fmtNum(item.grossTaxExpTrillion, 0)}T ({fmtNum(item.grossTaxExpPctGdp, 2)}% PDB) · BCR {fmtNum(item.benefitToCostRatio, 2)}x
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
                    Belum ada skenario tersimpan. Simpan variasi struktur PPN, PPh, bea masuk KEK, atau sunset clause untuk perbandingan.
                  </p>
                )}
              </div>

              {/* Case Studies Reference Cards */}
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {TAX_EXPENDITURE_CASE_STUDIES.map((cs) => {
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
