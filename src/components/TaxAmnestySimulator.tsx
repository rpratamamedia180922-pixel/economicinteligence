import { useMemo, useState } from "react";
import * as echarts from "echarts";
import {
  BarChart3,
  Globe,
  RotateCcw,
  Save,
  ShieldCheck,
  Sliders,
  Trash2,
  TrendingUp,
} from "lucide-react";
import { ChartContainer, TERMINAL_CHART_BASE } from "./ChartContainer";
import { KpiCard } from "./UiPrimitives";
import {
  AmnestyHealthRating,
  DEFAULT_TAX_AMNESTY_PARAMS,
  SavedTaxAmnestyScenario,
  TAX_AMNESTY_CASE_STUDIES,
  TAX_AMNESTY_PRESETS,
  TaxAmnestyCaseStudy,
  TaxAmnestyParams,
  buildMoralHazardSweep,
  buildPenaltyRateSweep,
  clearTaxAmnestyScenarios,
  deleteTaxAmnestyScenario,
  loadSavedTaxAmnestyScenarios,
  runTaxAmnestySimulation,
  saveTaxAmnestyScenario,
} from "../engines/taxAmnestyEngine";

type TaxAmnestyTab = "tradeoff" | "benchmarks" | "sensitivity" | "cases";

function fmtNum(v: number, digits = 1): string {
  return v.toLocaleString("id-ID", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

function fmtSignedTrillion(v: number): string {
  const sign = v > 0 ? "+" : v < 0 ? "−" : "";
  return `${sign}Rp ${fmtNum(Math.abs(v), 1)} T`;
}

function fmtSignedPct(v: number, digits = 1): string {
  const sign = v > 0 ? "+" : v < 0 ? "−" : "";
  return `${sign}${fmtNum(Math.abs(v), digits)}%`;
}

function ratingColor(rating: AmnestyHealthRating): string {
  if (rating === "Erosi Kepatuhan (Moral Hazard)") return "#E3120B";
  if (rating === "Impas (Trade-off Seimbang)") return "#B45309";
  return "#146C43";
}

interface TaxAmnestySliderSpec {
  key: keyof TaxAmnestyParams;
  label: string;
  min: number;
  max: number;
  step: number;
  unit: string;
  digits: number;
  hint: string;
}

const TAX_AMNESTY_SLIDER_GROUPS: Array<{
  title: string;
  items: TaxAmnestySliderSpec[];
}> = [
  {
    title: "Desain Pengampunan & Tarif Uang Tebusan",
    items: [
      {
        key: "undeclaredAssetPoolTrillion",
        label: "Basis Harta Belum Terlapor",
        min: 1500,
        max: 8000,
        step: 100,
        unit: "Rp T",
        digits: 0,
        hint: "Estimasi stok kekayaan atau omzet tersembunyi di luar sistem pelaporan SPT.",
      },
      {
        key: "amnestyPenaltyRatePct",
        label: "Tarif Uang Tebusan Amnesty",
        min: 1.0,
        max: 15.0,
        step: 0.5,
        unit: "%",
        digits: 1,
        hint: "Diskon tarif pengampunan (TA 2016 RI: 2%–5%; PPS 2022: 6%–18%).",
      },
      {
        key: "declarationParticipationPct",
        label: "Tingkat Partisipasi Deklarasi",
        min: 5,
        max: 70,
        step: 1,
        unit: "%",
        digits: 0,
        hint: "Proporsi wajib pajak pemilik aset tersembunyi yang bersedia mengungkap harta.",
      },
      {
        key: "normalEffectiveTaxRatePct",
        label: "Tarif Pajak Normal Tahunan (ETR)",
        min: 12,
        max: 30,
        step: 0.5,
        unit: "%",
        digits: 1,
        hint: "Tarif PPh rata-rata pada sistem normal yang menentukan nilai biaya kehilangan kepatuhan.",
      },
    ],
  },
  {
    title: "Elastisitas Kepatuhan, Moral Hazard & Audit",
    items: [
      {
        key: "expectedRepeatAmnestyProbPct",
        label: "Ekspektasi Pengampunan Ulang",
        min: 0,
        max: 85,
        step: 5,
        unit: "%",
        digits: 0,
        hint: "Keyakinan wajib pajak bahwa pemerintah akan kembali memberi amnesty di masa depan.",
      },
      {
        key: "baselineCompliancePct",
        label: "Kepatuhan Sukarela Awal",
        min: 45,
        max: 88,
        step: 1,
        unit: "%",
        digits: 0,
        hint: "Tingkat kepatuhan formal & material penyampaian SPT sebelum program dijalankan.",
      },
      {
        key: "complianceElasticityToMoralHazard",
        label: "Elastisitas Kepatuhan thd Moral Hazard",
        min: 0.1,
        max: 1.2,
        step: 0.05,
        unit: "x",
        digits: 2,
        hint: "Kepekaan wajib pajak patuh menunda bayar pajak akibat 'sucker effect' (Andreoni 1991).",
      },
      {
        key: "postAmnestyAuditStrengthPct",
        label: "Kekuatan Audit & Integrasi Coretax/AEoI",
        min: 20,
        max: 95,
        step: 1,
        unit: "%",
        digits: 0,
        hint: "Kemampuan otoritas pajak mendeteksi aset pasca-amnesty dan mengunci basis pajak baru.",
      },
      {
        key: "horizonYears",
        label: "Horizon Evaluasi Trade-off",
        min: 5,
        max: 15,
        step: 1,
        unit: "thn",
        digits: 0,
        hint: "Rentang tahun untuk menimbang lonjakan tebusan Tahun 1 versus kepatuhan jangka panjang.",
      },
    ],
  },
];

export function TaxAmnestySimulator() {
  const [selectedCaseId, setSelectedCaseId] = useState<string>(
    TAX_AMNESTY_CASE_STUDIES[0].id
  );
  const [params, setParams] = useState<TaxAmnestyParams>({
    ...DEFAULT_TAX_AMNESTY_PARAMS,
  });
  const [activeTab, setActiveTab] = useState<TaxAmnestyTab>("tradeoff");
  const [scenarioName, setScenarioName] = useState("");
  const [savedScenarios, setSavedScenarios] = useState<
    SavedTaxAmnestyScenario[]
  >(() => loadSavedTaxAmnestyScenarios());

  const activeCase: TaxAmnestyCaseStudy = useMemo(
    () =>
      TAX_AMNESTY_CASE_STUDIES.find((c) => c.id === selectedCaseId) ??
      TAX_AMNESTY_CASE_STUDIES[0],
    [selectedCaseId]
  );

  const result = useMemo(() => runTaxAmnestySimulation(params), [params]);
  const penaltySweep = useMemo(() => buildPenaltyRateSweep(params), [params]);
  const moralHazardSweep = useMemo(
    () => buildMoralHazardSweep(params),
    [params]
  );

  const updateParam = (key: keyof TaxAmnestyParams, value: number) => {
    setParams((prev) => ({ ...prev, [key]: value }));
  };

  const handleSelectCase = (caseId: string) => {
    const found = TAX_AMNESTY_CASE_STUDIES.find((c) => c.id === caseId);
    if (!found) return;
    setSelectedCaseId(caseId);
    setParams({ ...found.params });
  };

  const handleApplyPreset = (presetParams: TaxAmnestyParams) => {
    setParams({ ...presetParams });
  };

  const handleReset = () => {
    setParams({ ...activeCase.params });
  };

  const handleSaveScenario = () => {
    const label =
      scenarioName.trim() ||
      `Tebusan ${fmtNum(params.amnestyPenaltyRatePct, 1)}% · Audit ${params.postAmnestyAuditStrengthPct}%`;
    const next = saveTaxAmnestyScenario(label, activeCase, params, result);
    setSavedScenarios(next);
    setScenarioName("");
  };

  const handleLoadSaved = (item: SavedTaxAmnestyScenario) => {
    setSelectedCaseId(item.caseId);
    setParams({ ...item.params });
    setActiveTab("tradeoff");
  };

  const handleDeleteSaved = (id: string) => {
    setSavedScenarios(deleteTaxAmnestyScenario(id));
  };

  const handleClearSaved = () => {
    setSavedScenarios(clearTaxAmnestyScenarios());
  };

  // Chart 1: Short-term Ransom Spike vs Long-term Compliance & Net Fiscal Trajectory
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
      grid: { left: 54, right: 54, top: 38, bottom: 28 },
      xAxis: {
        type: "category",
        data: result.trajectory.map((pt) => pt.label),
        axisLabel: { color: "#59554E", fontSize: 10 },
      },
      yAxis: [
        {
          type: "value",
          name: "Selisih Penerimaan (Rp T)",
          nameTextStyle: { color: "#59554E", fontSize: 10 },
          axisLabel: { color: "#59554E", fontSize: 10, formatter: "Rp {value}T" },
          splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
        },
        {
          type: "value",
          name: "Kepatuhan Sukarela (%)",
          min: 30,
          max: 95,
          nameTextStyle: { color: "#006BA2", fontSize: 10 },
          axisLabel: { color: "#006BA2", fontSize: 10, formatter: "{value}%" },
          splitLine: { show: false },
        },
      ],
      series: [
        {
          name: "Selisih Penerimaan Tahunan vs Tanpa Amnesty (Rp T)",
          type: "bar",
          barMaxWidth: 22,
          data: result.trajectory.map((pt) => ({
            value: pt.annualNetDifferenceTrillion,
            itemStyle: {
              color:
                pt.annualNetDifferenceTrillion >= 0 ? "#146C43" : "#E3120B",
            },
          })),
        },
        {
          name: "Saldo Fiskal Bersih Kumulatif (Rp T)",
          type: "line",
          smooth: true,
          data: result.trajectory.map((pt) => pt.cumulativeNetDifferenceTrillion),
          lineStyle: { color: "#121212", width: 2.5 },
          itemStyle: { color: "#121212" },
          markLine: {
            silent: true,
            symbol: "none",
            lineStyle: { color: "#787268", type: "dashed", width: 1 },
            data: [{ yAxis: 0 }],
          },
        },
        {
          name: "Tingkat Kepatuhan Sukarela (%)",
          type: "line",
          yAxisIndex: 1,
          smooth: true,
          data: result.trajectory.map((pt) => pt.complianceRatePct),
          lineStyle: { color: "#006BA2", width: 2, type: "dashed" },
          itemStyle: { color: "#006BA2" },
        },
      ],
    }),
    [result.trajectory]
  );

  // Chart 2: Policy Benchmarks Comparison
  const benchmarkOption = useMemo<echarts.EChartsOption>(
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
        data: result.policyBenchmarks.map((b) => b.label),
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
          name: "Saldo Fiskal Bersih (Rp T)",
          nameTextStyle: { color: "#146C43", fontSize: 10 },
          axisLabel: { color: "#146C43", fontSize: 10, formatter: "Rp {value}T" },
          splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
        },
        {
          type: "value",
          name: "Kepatuhan Akhir (%)",
          min: 35,
          max: 90,
          nameTextStyle: { color: "#006BA2", fontSize: 10 },
          axisLabel: { color: "#006BA2", fontSize: 10, formatter: "{value}%" },
          splitLine: { show: false },
        },
      ],
      series: [
        {
          name: "Saldo Fiskal Kumulatif vs Tanpa Amnesty (Rp T)",
          type: "bar",
          barMaxWidth: 32,
          data: result.policyBenchmarks.map((b) => ({
            value: b.cumulativeNetFiscalTrillion,
            itemStyle: {
              color:
                b.cumulativeNetFiscalTrillion >= 0 ? "#146C43" : "#E3120B",
            },
          })),
        },
        {
          name: "Kepatuhan Sukarela Akhir Horizon (%)",
          type: "line",
          yAxisIndex: 1,
          data: result.policyBenchmarks.map((b) => b.terminalCompliancePct),
          lineStyle: { color: "#006BA2", width: 2.5 },
          itemStyle: { color: "#006BA2" },
        },
      ],
    }),
    [result.policyBenchmarks]
  );

  // Chart 3A: Penalty Rate Sweep
  const penaltySweepOption = useMemo<echarts.EChartsOption>(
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
        name: "Tarif Uang Tebusan (%)",
        nameLocation: "middle",
        nameGap: 22,
        data: penaltySweep.map((s) => `${s.paramValuePct}%`),
        nameTextStyle: { color: "#59554E", fontSize: 10 },
        axisLabel: { color: "#59554E", fontSize: 10 },
      },
      yAxis: [
        {
          type: "value",
          name: "Penerimaan (Rp T)",
          nameTextStyle: { color: "#59554E", fontSize: 10 },
          axisLabel: { color: "#59554E", fontSize: 10, formatter: "Rp {value}T" },
          splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
        },
        {
          type: "value",
          name: "Kepatuhan Akhir (%)",
          nameTextStyle: { color: "#006BA2", fontSize: 10 },
          axisLabel: { color: "#006BA2", fontSize: 10, formatter: "{value}%" },
          splitLine: { show: false },
        },
      ],
      series: [
        {
          name: "Uang Tebusan Tahun 1 (Rp T)",
          type: "bar",
          barMaxWidth: 22,
          data: penaltySweep.map((s) => s.year1RansomTrillion),
          itemStyle: { color: "#B45309" },
        },
        {
          name: "Saldo Fiskal Bersih Kumulatif (Rp T)",
          type: "line",
          data: penaltySweep.map((s) => s.cumulativeNetFiscalTrillion),
          lineStyle: { color: "#146C43", width: 2.5 },
          itemStyle: { color: "#146C43" },
        },
        {
          name: "Kepatuhan Akhir (%)",
          type: "line",
          yAxisIndex: 1,
          data: penaltySweep.map((s) => s.terminalCompliancePct),
          lineStyle: { color: "#006BA2", width: 2, type: "dashed" },
          itemStyle: { color: "#006BA2" },
        },
      ],
    }),
    [penaltySweep]
  );

  // Chart 3B: Moral Hazard Repeat Expectation Sweep
  const moralHazardSweepOption = useMemo<echarts.EChartsOption>(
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
        name: "Ekspektasi Amnesty Ulang (%)",
        nameLocation: "middle",
        nameGap: 22,
        data: moralHazardSweep.map((s) => `${s.paramValuePct}%`),
        nameTextStyle: { color: "#59554E", fontSize: 10 },
        axisLabel: { color: "#59554E", fontSize: 10 },
      },
      yAxis: [
        {
          type: "value",
          name: "Saldo Bersih (Rp T)",
          nameTextStyle: { color: "#146C43", fontSize: 10 },
          axisLabel: { color: "#146C43", fontSize: 10, formatter: "Rp {value}T" },
          splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
        },
        {
          type: "value",
          name: "Kepatuhan Akhir (%)",
          nameTextStyle: { color: "#006BA2", fontSize: 10 },
          axisLabel: { color: "#006BA2", fontSize: 10, formatter: "{value}%" },
          splitLine: { show: false },
        },
      ],
      series: [
        {
          name: "Saldo Fiskal Bersih Kumulatif (Rp T)",
          type: "bar",
          barMaxWidth: 24,
          data: moralHazardSweep.map((s) => ({
            value: s.cumulativeNetFiscalTrillion,
            itemStyle: {
              color:
                s.cumulativeNetFiscalTrillion >= 0 ? "#146C43" : "#E3120B",
            },
          })),
        },
        {
          name: "Kepatuhan Sukarela Akhir (%)",
          type: "line",
          yAxisIndex: 1,
          data: moralHazardSweep.map((s) => s.terminalCompliancePct),
          lineStyle: { color: "#006BA2", width: 2.5 },
          itemStyle: { color: "#006BA2" },
        },
      ],
    }),
    [moralHazardSweep]
  );

  return (
    <section
      id="tax-amnesty-simulator"
      className="rounded-md border border-[#D6D1C7] bg-[#FFFFFF] p-4 sm:p-6 space-y-5"
    >
      {/* Header */}
      <div className="flex flex-col gap-3 border-b border-[#EDE9E0] pb-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="space-y-1.5 max-w-3xl">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium uppercase tracking-wider text-[#59554E]">
            <ShieldCheck className="h-3.5 w-3.5 text-[#006BA2]" aria-hidden="true" />
            <span>Ekonomi Fiskal</span>
            <span className="text-[#C8C2B7]">·</span>
            <span>{activeCase.categoryTag}</span>
          </div>
          <h2 className="font-serif text-xl sm:text-2xl font-bold tracking-tight text-[#121212]">
            Simulator Pengampunan Pajak (Tax Amnesty) &amp; Elastisitas Kepatuhan Sukarela
          </h2>
          <p className="text-xs sm:text-sm leading-relaxed text-[#59554E]">
            Uji trade-off penerimaan uang tebusan jangka pendek melawan risiko moral hazard dan erosi kepatuhan jangka panjang (model Andreoni), serta peran pengawasan Coretax/AEoI dalam memperluas basis pajak permanen.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            className="inline-flex items-center rounded border px-2.5 py-1 text-[11px] font-semibold"
            style={{
              borderColor: ratingColor(result.healthRating),
              color: ratingColor(result.healthRating),
              backgroundColor: "#FAF8F5",
            }}
          >
            Dampak Bersih: {result.healthRating}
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
              htmlFor="amnesty-case-select"
              className="text-[11px] font-semibold uppercase tracking-wider text-[#59554E]"
            >
              Studi Kasus APBN &amp; Teori Klasik
            </label>
            <span className="font-mono-tabular text-[11px] text-[#787268]">
              {activeCase.period}
            </span>
          </div>
          <select
            id="amnesty-case-select"
            value={selectedCaseId}
            onChange={(e) => handleSelectCase(e.target.value)}
            className="w-full rounded border border-[#D6D1C7] bg-white px-2.5 py-1.5 text-xs font-medium text-[#121212] focus:border-[#006BA2] focus:outline-none"
          >
            {TAX_AMNESTY_CASE_STUDIES.map((cs) => (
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
            Skenario Cepat Kebijakan Pengampunan Pajak
          </div>
          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 xl:grid-cols-3">
            {TAX_AMNESTY_PRESETS.map((preset) => (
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
          title="Uang Tebusan Tahun 1"
          value={`Rp ${fmtNum(result.year1RansomRevenueTrillion, 1)} T`}
          deltaText={`Deklarasi Rp ${fmtNum(result.declaredAssetTrillion, 0)} T · Partisipasi efektif ${fmtNum(result.effectiveParticipationPct, 1)}%`}
          deltaTone="positive"
        />
        <KpiCard
          title={`Kepatuhan Sukarela (Thn ${params.horizonYears})`}
          value={`${fmtNum(result.terminalCompliancePct, 1)}%`}
          deltaText={`Perubahan ${fmtSignedPct(result.netComplianceChangePct, 1)} · Awal ${fmtNum(params.baselineCompliancePct, 0)}%`}
          deltaTone={
            result.netComplianceChangePct >= 0.5
              ? "positive"
              : result.netComplianceChangePct <= -2.5
                ? "negative"
                : "warning"
          }
        />
        <KpiCard
          title={`Saldo Fiskal Bersih (${params.horizonYears} Thn)`}
          value={fmtSignedTrillion(result.cumulativeNetFiscalTrillion)}
          deltaText={`NPV ${fmtSignedTrillion(result.discountedNetFiscalTrillion)} · ${
            result.paybackBreachYear !== null
              ? `Berbalik negatif Thn ${result.paybackBreachYear}`
              : "Tidak berbalik negatif"
          }`}
          deltaTone={
            result.cumulativeNetFiscalTrillion >= 0 ? "positive" : "negative"
          }
        />
        <KpiCard
          title="Perluasan Basis vs Moral Hazard"
          value={`+${fmtNum(result.baseExpansionGainPct, 1)}% / −${fmtNum(result.moralHazardDropPct, 1)}%`}
          deltaText={`Shortfall windfall ${fmtSignedTrillion(result.shortTermWindfallTrillion)} · Kepatuhan lanjutan ${fmtSignedTrillion(result.longTermComplianceDeltaTrillion)}`}
          deltaTone={
            result.healthRating === "Net Positif (Basis Meluas)"
              ? "positive"
              : result.healthRating === "Impas (Trade-off Seimbang)"
                ? "warning"
                : "negative"
          }
        />
      </div>

      {/* Main Split Layout: Sliders (4 cols) + Charts/Tabs (8 cols) */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Controls Column */}
        <div className="lg:col-span-4 space-y-4">
          {TAX_AMNESTY_SLIDER_GROUPS.map((group) => (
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
                          htmlFor={`amnesty-slider-${spec.key}`}
                          className="font-medium text-[#121212]"
                        >
                          {spec.label}
                        </label>
                        <span className="font-mono-tabular font-semibold text-[#006BA2]">
                          {fmtNum(val, spec.digits)} {spec.unit}
                        </span>
                      </div>
                      <input
                        id={`amnesty-slider-${spec.key}`}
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
            aria-label="Tampilan analisis pengampunan pajak dan kepatuhan"
            className="flex flex-wrap gap-1.5 border-b border-[#EDE9E0] pb-2"
          >
            {[
              {
                id: "tradeoff" as TaxAmnestyTab,
                label: "Trade-off Penerimaan & Kepatuhan",
                icon: TrendingUp,
              },
              {
                id: "benchmarks" as TaxAmnestyTab,
                label: "Perbandingan 4 Desain Kebijakan",
                icon: BarChart3,
              },
              {
                id: "sensitivity" as TaxAmnestyTab,
                label: "Sensitivitas Tebusan & Moral Hazard",
                icon: Sliders,
              },
              {
                id: "cases" as TaxAmnestyTab,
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

          {activeTab === "tradeoff" && (
            <div className="space-y-4">
              <div className="rounded border border-[#E6E2DA] bg-[#FAF8F5] p-3">
                <ChartContainer
                  title={`Trade-off Jangka Pendek vs Kepatuhan Jangka Panjang (Thn 1–${params.horizonYears})`}
                  subtitle="Membandingkan lonjakan uang tebusan Tahun 1 terhadap selisih penerimaan pajak tahunan akibat dinamika kepatuhan sukarela."
                  option={trajectoryOption}
                  height={330}
                  embedded
                />
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <div className="rounded border border-[#E6E2DA] bg-[#FAF8F5] p-3 space-y-1">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[#006BA2]">
                    Diagnosis Trade-off Fiskal
                  </div>
                  <p className="text-xs leading-relaxed text-[#121212]">
                    {result.diagnosisText}
                  </p>
                </div>
                <div className="rounded border border-[#E6E2DA] bg-[#FAF8F5] p-3 space-y-1">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[#146C43]">
                    Dinamika Moral Hazard &amp; Perluasan Basis
                  </div>
                  <p className="text-xs leading-relaxed text-[#121212]">
                    {result.complianceAdviceText}
                  </p>
                </div>
              </div>
            </div>
          )}

          {activeTab === "benchmarks" && (
            <div className="space-y-4">
              <div className="rounded border border-[#E6E2DA] bg-[#FAF8F5] p-3">
                <ChartContainer
                  title="Komparasi 4 Opsi Strategi Pengampunan vs Penegakan Murni"
                  subtitle="Mengukur saldo fiskal kumulatif dan kepatuhan sukarela akhir antara tanpa amnesty, amnesty audit lemah, amnesty 1 kali + Coretax, dan amnesty berulang."
                  option={benchmarkOption}
                  height={310}
                  embedded
                />
              </div>

              <div className="overflow-x-auto rounded border border-[#E6E2DA]">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#E6E2DA] bg-[#FAF8F5] text-[11px] font-semibold text-[#59554E]">
                    <tr>
                      <th className="px-3 py-2">Desain Kebijakan</th>
                      <th className="px-3 py-2 text-right">Tebusan Thn 1</th>
                      <th className="px-3 py-2 text-right">Kepatuhan Akhir</th>
                      <th className="px-3 py-2 text-right">Saldo Fiskal Bersih</th>
                      <th className="px-3 py-2">Status Dampak</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EDE9E0]">
                    {result.policyBenchmarks.map((row) => (
                      <tr key={row.id} className="hover:bg-[#FAF8F5]">
                        <td className="px-3 py-2 font-medium text-[#121212]">
                          {row.label}
                        </td>
                        <td className="px-3 py-2 text-right font-mono-tabular text-[#59554E]">
                          Rp {fmtNum(row.year1RansomTrillion, 1)} T
                        </td>
                        <td className="px-3 py-2 text-right font-mono-tabular text-[#006BA2]">
                          {fmtNum(row.terminalCompliancePct, 1)}%
                        </td>
                        <td
                          className="px-3 py-2 text-right font-mono-tabular font-semibold"
                          style={{
                            color:
                              row.cumulativeNetFiscalTrillion >= 0
                                ? "#146C43"
                                : "#E3120B",
                          }}
                        >
                          {fmtSignedTrillion(row.cumulativeNetFiscalTrillion)}
                        </td>
                        <td
                          className="px-3 py-2 text-[11px] font-semibold"
                          style={{ color: ratingColor(row.rating) }}
                        >
                          {row.rating}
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
                  title="Sensitivitas Tarif Uang Tebusan (2%–14%)"
                  subtitle="Tarif terlalu rendah memicu ketidakadilan persepsi; tarif terlalu tinggi menekan partisipasi deklarasi."
                  option={penaltySweepOption}
                  height={290}
                  embedded
                />
              </div>
              <div className="rounded border border-[#E6E2DA] bg-[#FAF8F5] p-3">
                <ChartContainer
                  title="Sensitivitas Ekspektasi Amnesty Berulang (0%–85%)"
                  subtitle="Kenaikan keyakinan bahwa amnesty akan diulang mengikis kepatuhan sukarela dan membalikkan saldo fiskal bersih."
                  option={moralHazardSweepOption}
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
                    placeholder="Contoh: Amnesty 5% + Coretax 88% (Tanpa Ulang)"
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
                            Tebusan Rp {fmtNum(item.year1RansomRevenueTrillion, 0)}T · Kepatuhan{" "}
                            {fmtNum(item.terminalCompliancePct, 1)}% · Saldo{" "}
                            {fmtSignedTrillion(item.cumulativeNetFiscalTrillion)}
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
                    Belum ada skenario tersimpan. Simpan variasi tarif tebusan, ekspektasi pengulangan, atau audit Coretax untuk komparasi.
                  </p>
                )}
              </div>

              {/* Case Studies Reference Cards */}
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {TAX_AMNESTY_CASE_STUDIES.map((cs) => {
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
