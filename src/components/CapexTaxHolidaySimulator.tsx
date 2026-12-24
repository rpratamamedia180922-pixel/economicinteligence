import { useMemo, useState } from "react";
import * as echarts from "echarts";
import {
  BarChart3,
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
  CAPEX_FDI_CASE_STUDIES,
  CAPEX_FDI_PRESETS,
  CapexFdiCaseStudy,
  CapexFdiParams,
  DEFAULT_CAPEX_FDI_PARAMS,
  IncentiveEfficiencyRating,
  SavedCapexFdiScenario,
  buildCapexEfficiencySweep,
  buildHolidayDurationSweep,
  clearCapexFdiScenarios,
  deleteCapexFdiScenario,
  loadSavedCapexFdiScenarios,
  runCapexFdiSimulation,
  saveCapexFdiScenario,
} from "../engines/capexFdiEngine";

type CapexFdiTab = "fdi_ectr" | "strategies" | "sensitivity" | "cases";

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

function ratingColor(rating: IncentiveEfficiencyRating): string {
  if (rating === "Boros (Redundansi / Pillar Two Trap)") return "#E3120B";
  if (rating === "Moderat (Impas Jangka Panjang)") return "#B45309";
  return "#146C43";
}

interface CapexSliderSpec {
  key: keyof CapexFdiParams;
  label: string;
  min: number;
  max: number;
  step: number;
  unit: string;
  digits: number;
  hint: string;
}

const CAPEX_FDI_SLIDER_GROUPS: Array<{
  title: string;
  items: CapexSliderSpec[];
}> = [
  {
    title: "Desain PPh Badan & Insentif Tax Holiday",
    items: [
      {
        key: "statutoryCitRatePct",
        label: "Tarif PPh Badan Statuter",
        min: 10,
        max: 35,
        step: 0.5,
        unit: "%",
        digits: 1,
        hint: "Tarif PPh Badan undang-undang sebelum pembebasan (tarif RI saat ini 22%).",
      },
      {
        key: "taxHolidayYears",
        label: "Durasi Tax Holiday",
        min: 0,
        max: 20,
        step: 1,
        unit: "thn",
        digits: 0,
        hint: "Lama pembebasan/diskon pajak bagi industri pionir (PMK 130/2020: 5–20 tahun).",
      },
      {
        key: "taxHolidayReductionPct",
        label: "Persentase Diskon Tarif Holiday",
        min: 0,
        max: 100,
        step: 5,
        unit: "%",
        digits: 0,
        hint: "100% berarti pembebasan penuh PPh Badan (tarif 0%) selama masa holiday.",
      },
      {
        key: "redundancyWindfallPct",
        label: "Rasio Redundansi (Windfall FDI)",
        min: 10,
        max: 70,
        step: 2,
        unit: "%",
        digits: 0,
        hint: "Porsi proyek yang sebenarnya tetap masuk meski tanpa tax holiday (mis. demi nikel/pasar RI).",
      },
    ],
  },
  {
    title: "Belanja Modal (CapEx) & Elastisitas Investasi",
    items: [
      {
        key: "capexBudgetSharePct",
        label: "Porsi Belanja Modal thd APBN",
        min: 5,
        max: 35,
        step: 1,
        unit: "%",
        digits: 0,
        hint: "Alokasi APBN untuk infrastruktur pelabuhan, jalan tol, kawasan industri, dan listrik.",
      },
      {
        key: "publicCapexEfficiencyPct",
        label: "Indeks Efisiensi CapEx Publik (PIMA)",
        min: 20,
        max: 95,
        step: 1,
        unit: "%",
        digits: 0,
        hint: "Seberapa efektif 1 rupiah belanja modal menurunkan biaya logistik riil dibanding kebocoran/mangkrak.",
      },
      {
        key: "fdiElasticityToCost",
        label: "Elastisitas FDI thd Biaya Modal",
        min: 0.5,
        max: 3.0,
        step: 0.1,
        unit: "x",
        digits: 1,
        hint: "Kepekaan arus modal asing terhadap penurunan User Cost of Capital (Hall-Jorgenson).",
      },
      {
        key: "investmentHorizonYears",
        label: "Horizon Evaluasi Proyek",
        min: 10,
        max: 25,
        step: 1,
        unit: "thn",
        digits: 0,
        hint: "Rentang umur proyek untuk menghitung arus kas fiskal kumulatif dan titik impas.",
      },
    ],
  },
];

export function CapexTaxHolidaySimulator() {
  const [selectedCaseId, setSelectedCaseId] = useState<string>(
    CAPEX_FDI_CASE_STUDIES[0].id
  );
  const [params, setParams] = useState<CapexFdiParams>({
    ...DEFAULT_CAPEX_FDI_PARAMS,
  });
  const [activeTab, setActiveTab] = useState<CapexFdiTab>("fdi_ectr");
  const [scenarioName, setScenarioName] = useState("");
  const [savedScenarios, setSavedScenarios] = useState<SavedCapexFdiScenario[]>(
    () => loadSavedCapexFdiScenarios()
  );

  const activeCase: CapexFdiCaseStudy = useMemo(
    () =>
      CAPEX_FDI_CASE_STUDIES.find((c) => c.id === selectedCaseId) ??
      CAPEX_FDI_CASE_STUDIES[0],
    [selectedCaseId]
  );

  const result = useMemo(() => runCapexFdiSimulation(params), [params]);
  const holidaySweep = useMemo(
    () => buildHolidayDurationSweep(params),
    [params]
  );
  const capexSweep = useMemo(
    () => buildCapexEfficiencySweep(params),
    [params]
  );

  const updateParam = (key: keyof CapexFdiParams, value: number) => {
    setParams((prev) => ({ ...prev, [key]: value }));
  };

  const handleSelectCase = (caseId: string) => {
    const found = CAPEX_FDI_CASE_STUDIES.find((c) => c.id === caseId);
    if (!found) return;
    setSelectedCaseId(caseId);
    setParams({ ...found.params });
  };

  const handleApplyPreset = (presetParams: CapexFdiParams) => {
    setParams({ ...presetParams });
  };

  const handleReset = () => {
    setParams({ ...activeCase.params });
  };

  const handleSaveScenario = () => {
    const label =
      scenarioName.trim() ||
      `Holiday ${params.taxHolidayYears}th · CapEx ${params.publicCapexEfficiencyPct}%`;
    const next = saveCapexFdiScenario(label, activeCase, params, result);
    setSavedScenarios(next);
    setScenarioName("");
  };

  const handleLoadSaved = (item: SavedCapexFdiScenario) => {
    setSelectedCaseId(item.caseId);
    setParams({ ...item.params });
    setActiveTab("fdi_ectr");
  };

  const handleDeleteSaved = (id: string) => {
    setSavedScenarios(deleteCapexFdiScenario(id));
  };

  const handleClearSaved = () => {
    setSavedScenarios(clearCapexFdiScenarios());
  };

  // Chart 1: Multi-year FDI & Net Fiscal Trajectory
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
      grid: { left: 52, right: 54, top: 38, bottom: 28 },
      xAxis: {
        type: "category",
        data: result.trajectory.map((pt) => pt.label),
        axisLabel: { color: "#59554E", fontSize: 10 },
      },
      yAxis: [
        {
          type: "value",
          name: "Arus Fiskal (Rp T)",
          nameTextStyle: { color: "#59554E", fontSize: 10 },
          axisLabel: { color: "#59554E", fontSize: 10, formatter: "Rp {value}T" },
          splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
        },
        {
          type: "value",
          name: "FDI Tahunan ($B)",
          nameTextStyle: { color: "#006BA2", fontSize: 10 },
          axisLabel: { color: "#006BA2", fontSize: 10, formatter: "${value}B" },
          splitLine: { show: false },
        },
      ],
      series: [
        {
          name: "Belanja Pajak / Tax Foregone (Rp T)",
          type: "bar",
          barMaxWidth: 20,
          data: result.trajectory.map((pt) => pt.taxForegoneTrillion),
          itemStyle: { color: "#E3120B" },
        },
        {
          name: "Pajak Spillover Terinduksi (Rp T)",
          type: "bar",
          barMaxWidth: 20,
          data: result.trajectory.map((pt) => pt.inducedSpilloverTaxTrillion),
          itemStyle: { color: "#146C43" },
        },
        {
          name: "Saldo Fiskal Kumulatif (Rp T)",
          type: "line",
          smooth: true,
          data: result.trajectory.map((pt) => pt.cumulativeNetFiscalTrillion),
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
          name: "Realisasi FDI Tahunan ($ Miliar)",
          type: "line",
          yAxisIndex: 1,
          smooth: true,
          data: result.trajectory.map((pt) => pt.fdiInflowUsdBn),
          lineStyle: { color: "#006BA2", width: 2, type: "dashed" },
          itemStyle: { color: "#006BA2" },
        },
      ],
    }),
    [result.trajectory]
  );

  // Chart 2: Strategy Comparison Benchmark
  const strategyOption = useMemo<echarts.EChartsOption>(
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
        data: result.strategyComparison.map((s) => s.label),
        axisLabel: { color: "#59554E", fontSize: 10, interval: 0, width: 115, overflow: "truncate" },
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
          name: "FDI Tahunan ($B)",
          nameTextStyle: { color: "#006BA2", fontSize: 10 },
          axisLabel: { color: "#006BA2", fontSize: 10, formatter: "${value}B" },
          splitLine: { show: false },
        },
      ],
      series: [
        {
          name: "Saldo Fiskal Kumulatif (Rp T)",
          type: "bar",
          barMaxWidth: 32,
          data: result.strategyComparison.map((s) => ({
            value: s.cumulativeNetFiscalTrillion,
            itemStyle: {
              color: s.cumulativeNetFiscalTrillion >= 0 ? "#146C43" : "#E3120B",
            },
          })),
        },
        {
          name: "Arus Masuk FDI ($ Miliar/thn)",
          type: "line",
          yAxisIndex: 1,
          data: result.strategyComparison.map((s) => s.annualFdiUsdBn),
          lineStyle: { color: "#006BA2", width: 2.5 },
          itemStyle: { color: "#006BA2" },
        },
      ],
    }),
    [result.strategyComparison]
  );

  // Chart 3A: Holiday Duration Sweep
  const holidaySweepOption = useMemo<echarts.EChartsOption>(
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
        name: "Durasi Tax Holiday (Tahun)",
        nameLocation: "middle",
        nameGap: 22,
        data: holidaySweep.map((s) => `${s.paramValue} thn`),
        nameTextStyle: { color: "#59554E", fontSize: 10 },
        axisLabel: { color: "#59554E", fontSize: 10 },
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
          name: "FDI Tahunan ($B)",
          nameTextStyle: { color: "#006BA2", fontSize: 10 },
          axisLabel: { color: "#006BA2", fontSize: 10, formatter: "${value}B" },
          splitLine: { show: false },
        },
      ],
      series: [
        {
          name: "Saldo Fiskal Kumulatif (Rp T)",
          type: "bar",
          barMaxWidth: 24,
          data: holidaySweep.map((s) => ({
            value: s.cumulativeNetFiscalTrillion,
            itemStyle: {
              color: s.cumulativeNetFiscalTrillion >= 0 ? "#146C43" : "#E3120B",
            },
          })),
        },
        {
          name: "Arus FDI Tahunan ($B)",
          type: "line",
          yAxisIndex: 1,
          data: holidaySweep.map((s) => s.annualFdiUsdBn),
          lineStyle: { color: "#006BA2", width: 2.5 },
          itemStyle: { color: "#006BA2" },
        },
      ],
    }),
    [holidaySweep]
  );

  // Chart 3B: CapEx Efficiency Sweep
  const capexSweepOption = useMemo<echarts.EChartsOption>(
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
        name: "Efisiensi Belanja Modal Publik (PIMA %)",
        nameLocation: "middle",
        nameGap: 22,
        data: capexSweep.map((s) => `${s.paramValue}%`),
        nameTextStyle: { color: "#59554E", fontSize: 10 },
        axisLabel: { color: "#59554E", fontSize: 10 },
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
          name: "FDI Tahunan ($B)",
          nameTextStyle: { color: "#006BA2", fontSize: 10 },
          axisLabel: { color: "#006BA2", fontSize: 10, formatter: "${value}B" },
          splitLine: { show: false },
        },
      ],
      series: [
        {
          name: "Saldo Fiskal Kumulatif (Rp T)",
          type: "bar",
          barMaxWidth: 24,
          data: capexSweep.map((s) => ({
            value: s.cumulativeNetFiscalTrillion,
            itemStyle: {
              color: s.cumulativeNetFiscalTrillion >= 0 ? "#146C43" : "#E3120B",
            },
          })),
        },
        {
          name: "Arus FDI Tahunan ($B)",
          type: "line",
          yAxisIndex: 1,
          data: capexSweep.map((s) => s.annualFdiUsdBn),
          lineStyle: { color: "#006BA2", width: 2.5 },
          itemStyle: { color: "#006BA2" },
        },
      ],
    }),
    [capexSweep]
  );

  return (
    <section
      id="capex-tax-holiday-simulator"
      className="rounded-md border border-[#D6D1C7] bg-[#FFFFFF] p-4 sm:p-6 space-y-5"
    >
      {/* Header */}
      <div className="flex flex-col gap-3 border-b border-[#EDE9E0] pb-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="space-y-1.5 max-w-3xl">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium uppercase tracking-wider text-[#59554E]">
            <Building2 className="h-3.5 w-3.5 text-[#006BA2]" aria-hidden="true" />
            <span>Ekonomi Fiskal</span>
            <span className="text-[#C8C2B7]">·</span>
            <span>{activeCase.categoryTag}</span>
          </div>
          <h2 className="font-serif text-xl sm:text-2xl font-bold tracking-tight text-[#121212]">
            Kalkulator Efisiensi Belanja Modal (CapEx) &amp; Pajak Korporasi Efektif vs FDI
          </h2>
          <p className="text-xs sm:text-sm leading-relaxed text-[#59554E]">
            Bandingkan daya tarik investasi langsung luar negeri (FDI) dan imbal hasil fiskal bersih antara pemberian insentif tax holiday (PMK 130) melawan peningkatan efisiensi belanja modal infrastruktur publik di bawah rezim Pajak Minimum Global OECD Pillar Two (15%).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            className="inline-flex items-center rounded border px-2.5 py-1 text-[11px] font-semibold"
            style={{
              borderColor: ratingColor(result.efficiencyRating),
              color: ratingColor(result.efficiencyRating),
              backgroundColor: "#FAF8F5",
            }}
          >
            Efisiensi Insentif: {result.efficiencyRating}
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

      {/* Case Selector + OECD Pillar Two Toggle + Quick Presets */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
        <div className="lg:col-span-5 rounded border border-[#E6E2DA] bg-[#FAF8F5] p-3 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="capex-case-select"
              className="text-[11px] font-semibold uppercase tracking-wider text-[#59554E]"
            >
              Studi Kasus APBN &amp; Teori Klasik
            </label>
            <span className="font-mono-tabular text-[11px] text-[#787268]">
              {activeCase.period}
            </span>
          </div>
          <select
            id="capex-case-select"
            value={selectedCaseId}
            onChange={(e) => handleSelectCase(e.target.value)}
            className="w-full rounded border border-[#D6D1C7] bg-white px-2.5 py-1.5 text-xs font-medium text-[#121212] focus:border-[#006BA2] focus:outline-none"
          >
            {CAPEX_FDI_CASE_STUDIES.map((cs) => (
              <option key={cs.id} value={cs.id}>
                [{cs.categoryTag}] {cs.shortLabel}
              </option>
            ))}
          </select>
          <p className="text-[11px] leading-relaxed text-[#59554E]">
            {activeCase.contextSummary}
          </p>

          {/* OECD Pillar Two Toggle */}
          <div className="border-t border-[#E6E2DA] pt-2 space-y-1.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-semibold text-[#121212]">
                Rezim OECD Pillar Two (GMT 15%)
              </span>
              <span className="font-mono-tabular text-[#59554E]">
                {params.oecdPillarTwoMinPct >= 15
                  ? "Aktif (Min 15%)"
                  : "Nonaktif (0%)"}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => updateParam("oecdPillarTwoMinPct", 0)}
                className={`rounded border px-2.5 py-1.5 text-[11px] font-medium transition-colors ${
                  params.oecdPillarTwoMinPct === 0
                    ? "border-[#121212] bg-[#121212] text-white"
                    : "border-[#D6D1C7] bg-white text-[#3F3D39] hover:border-[#121212]"
                }`}
              >
                Nonaktif (Pra-2025)
              </button>
              <button
                type="button"
                onClick={() => updateParam("oecdPillarTwoMinPct", 15)}
                className={`rounded border px-2.5 py-1.5 text-[11px] font-medium transition-colors ${
                  params.oecdPillarTwoMinPct >= 15
                    ? "border-[#E3120B] bg-[#E3120B] text-white"
                    : "border-[#D6D1C7] bg-white text-[#3F3D39] hover:border-[#E3120B]"
                }`}
              >
                Aktif Pillar Two (15%)
              </button>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 rounded border border-[#E6E2DA] bg-[#FAF8F5] p-3 space-y-2">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#59554E]">
            Skenario Cepat Kebijakan Investasi &amp; CapEx
          </div>
          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 xl:grid-cols-3">
            {CAPEX_FDI_PRESETS.map((preset) => (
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
          title="Tarif Pajak Efektif (ECTR)"
          value={`${fmtNum(result.ectrPostPillarTwoPct, 1)}%`}
          deltaText={
            result.pillarTwoTopUpLeakagePct > 0
              ? `Pra-GMT ${fmtNum(result.ectrBeforePillarTwoPct, 1)}% · Kebocoran +${fmtNum(result.pillarTwoTopUpLeakagePct, 1)}%`
              : `Statuter ${fmtNum(params.statutoryCitRatePct, 1)}% · Biaya modal ${fmtNum(result.userCostOfCapitalPct, 1)}%`
          }
          deltaTone={
            result.pillarTwoTopUpLeakagePct > 0 ? "negative" : "neutral"
          }
        />
        <KpiCard
          title="Proyeksi Arus Masuk FDI"
          value={`$${fmtNum(result.annualFdiUsdBn, 1)} M/thn`}
          deltaText={`Holiday +$${fmtNum(result.fdiFromTaxHolidayUsdBn, 1)}M · CapEx +$${fmtNum(result.fdiFromCapexUsdBn, 1)}M · Windfall $${fmtNum(result.windfallRedundantFdiUsdBn, 1)}M`}
          deltaTone="positive"
        />
        <KpiCard
          title={`Saldo Fiskal Bersih (${params.investmentHorizonYears} Thn)`}
          value={fmtSignedTrillion(result.cumulativeNetFiscalTrillion)}
          deltaText={`Spillover Rp ${fmtNum(result.totalInducedSpilloverTrillion, 0)} T · Tax Foregone Rp ${fmtNum(result.totalTaxForegoneTrillion, 0)} T${
            result.breakevenYear !== null
              ? ` · Impas Thn ${result.breakevenYear}`
              : " · Belum impas"
          }`}
          deltaTone={
            result.cumulativeNetFiscalTrillion >= 0 ? "positive" : "negative"
          }
        />
        <KpiCard
          title="Biaya Fiskal / $1 Juta FDI"
          value={`Rp ${fmtNum(result.fiscalCostPerMillionFdiM, 1)} M`}
          deltaText={`Efisiensi logistik CapEx +${fmtNum(result.logisticsProductivityGainPct, 1)}% · ${result.efficiencyRating}`}
          deltaTone={
            result.efficiencyRating === "Efisien (Net Positif)"
              ? "positive"
              : result.efficiencyRating === "Moderat (Impas Jangka Panjang)"
                ? "warning"
                : "negative"
          }
        />
      </div>

      {/* Main Split Layout: Sliders (4 cols) + Charts/Tabs (8 cols) */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Controls Column */}
        <div className="lg:col-span-4 space-y-4">
          {CAPEX_FDI_SLIDER_GROUPS.map((group) => (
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
                          htmlFor={`capex-slider-${spec.key}`}
                          className="font-medium text-[#121212]"
                        >
                          {spec.label}
                        </label>
                        <span className="font-mono-tabular font-semibold text-[#006BA2]">
                          {fmtNum(val, spec.digits)} {spec.unit}
                        </span>
                      </div>
                      <input
                        id={`capex-slider-${spec.key}`}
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
            aria-label="Tampilan analisis efisiensi CapEx dan tax holiday"
            className="flex flex-wrap gap-1.5 border-b border-[#EDE9E0] pb-2"
          >
            {[
              {
                id: "fdi_ectr" as CapexFdiTab,
                label: "Kurva FDI & Arus Fiskal",
                icon: TrendingUp,
              },
              {
                id: "strategies" as CapexFdiTab,
                label: "Perbandingan Strategi Kebijakan",
                icon: BarChart3,
              },
              {
                id: "sensitivity" as CapexFdiTab,
                label: "Sensitivitas Holiday & CapEx",
                icon: Sliders,
              },
              {
                id: "cases" as CapexFdiTab,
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

          {activeTab === "fdi_ectr" && (
            <div className="space-y-4">
              <div className="rounded border border-[#E6E2DA] bg-[#FAF8F5] p-3">
                <ChartContainer
                  title={`Dinamika Belanja Pajak (Tax Foregone), Pajak Terinduksi & Realisasi FDI (Thn 1–${params.investmentHorizonYears})`}
                  subtitle="Membandingkan penerimaan pajak yang dilepas tiap tahun terhadap pajak berganda (PPh 21, PPN rantai pasok, dan PPh pasca-holiday)."
                  option={trajectoryOption}
                  height={330}
                  embedded
                />
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <div className="rounded border border-[#E6E2DA] bg-[#FAF8F5] p-3 space-y-1">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[#006BA2]">
                    Diagnosis Dampak Investasi &amp; APBN
                  </div>
                  <p className="text-xs leading-relaxed text-[#121212]">
                    {result.diagnosisText}
                  </p>
                </div>
                <div className="rounded border border-[#E6E2DA] bg-[#FAF8F5] p-3 space-y-1">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[#146C43]">
                    {result.pillarTwoTopUpLeakagePct > 0.5
                      ? "Analisis Kebocoran OECD Pillar Two"
                      : "Peran Efisiensi Belanja Modal"}
                  </div>
                  <p className="text-xs leading-relaxed text-[#121212]">
                    {result.pillarTwoAdviceText}
                  </p>
                </div>
              </div>
            </div>
          )}

          {activeTab === "strategies" && (
            <div className="space-y-4">
              <div className="rounded border border-[#E6E2DA] bg-[#FAF8F5] p-3">
                <ChartContainer
                  title="Komparasi 4 Opsi Kebijakan Fiskal untuk Menarik FDI"
                  subtitle="Mengadu strategi tanpa holiday, tax holiday agresif 15 tahun, fokus CapEx efisien 85%, dan bauran tarif PPh kompetitif 17% dalam kondisi Pillar Two & redundansi aktif saat ini."
                  option={strategyOption}
                  height={310}
                  embedded
                />
              </div>

              <div className="overflow-x-auto rounded border border-[#E6E2DA]">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#E6E2DA] bg-[#FAF8F5] text-[11px] font-semibold text-[#59554E]">
                    <tr>
                      <th className="px-3 py-2">Strategi Kebijakan</th>
                      <th className="px-3 py-2 text-right">ECTR Post-GMT</th>
                      <th className="px-3 py-2 text-right">FDI ($B/thn)</th>
                      <th className="px-3 py-2 text-right">Saldo Fiskal Bersih</th>
                      <th className="px-3 py-2 text-right">Titik Impas</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EDE9E0]">
                    {result.strategyComparison.map((row) => (
                      <tr key={row.id} className="hover:bg-[#FAF8F5]">
                        <td className="px-3 py-2 font-medium text-[#121212]">
                          {row.label}
                        </td>
                        <td className="px-3 py-2 text-right font-mono-tabular text-[#59554E]">
                          {fmtNum(row.ectrPct, 1)}%
                        </td>
                        <td className="px-3 py-2 text-right font-mono-tabular text-[#006BA2]">
                          ${fmtNum(row.annualFdiUsdBn, 1)} B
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
                        <td className="px-3 py-2 text-right font-mono-tabular text-[#59554E]">
                          {row.breakevenYear !== null
                            ? `Thn ${row.breakevenYear}`
                            : "Belum impas"}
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
                  title="Sensitivitas Durasi Tax Holiday (0–20 Tahun)"
                  subtitle="Durasi terlampau panjang menaikkan belanja pajak eksponensial dan memperparah kebocoran saat Pillar Two aktif."
                  option={holidaySweepOption}
                  height={290}
                  embedded
                />
              </div>
              <div className="rounded border border-[#E6E2DA] bg-[#FAF8F5] p-3">
                <ChartContainer
                  title="Sensitivitas Efisiensi Belanja Modal (25%–95%)"
                  subtitle="Perbaikan efisiensi tata kelola CapEx memangkas biaya logistik riil, mendorong FDI tanpa mengorbankan penerimaan PPh."
                  option={capexSweepOption}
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
                    placeholder="Contoh: Hilirisasi CapEx 85% + Pillar Two 15%"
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
                            ECTR {fmtNum(item.ectrPostPillarTwoPct, 1)}% · FDI $
                            {fmtNum(item.annualFdiUsdBn, 1)}B · Saldo{" "}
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
                    Belum ada skenario tersimpan. Simpan konfigurasi tarif, durasi holiday, atau efisiensi CapEx untuk perbandingan cepat.
                  </p>
                )}
              </div>

              {/* Case Studies Reference Cards */}
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {CAPEX_FDI_CASE_STUDIES.map((cs) => {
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
