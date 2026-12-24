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
  DEFAULT_FISCAL_SPACE_PARAMS,
  FISCAL_SPACE_CASE_STUDIES,
  FISCAL_SPACE_PRESETS,
  FiscalSpaceCaseStudy,
  FiscalSpaceParams,
  FiscalSpaceRating,
  STATUTORY_DEBT_CEILING_PCT,
  STATUTORY_DEFICIT_LIMIT_PCT,
  SavedFiscalSpaceScenario,
  buildPrimaryBalanceSweep,
  buildYieldShockSweep,
  clearFiscalSpaceScenarios,
  deleteFiscalSpaceScenario,
  loadSavedFiscalSpaceScenarios,
  runFiscalSpaceSimulation,
  saveFiscalSpaceScenario,
} from "../engines/fiscalSpaceEngine";

type FiscalSpaceTab = "trajectory" | "allocation" | "sensitivity" | "cases";

function fmtNum(v: number, digits = 2): string {
  return v.toLocaleString("id-ID", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

function fmtSignedPct(v: number, digits = 2): string {
  const sign = v > 0 ? "+" : v < 0 ? "−" : "";
  return `${sign}${fmtNum(Math.abs(v), digits)}%`;
}

function ratingColor(rating: FiscalSpaceRating): string {
  if (rating === "Terbatas / Tertekan") return "#E3120B";
  if (rating === "Menyempit (Waspada)") return "#B45309";
  return "#146C43";
}

interface FiscalSpaceSliderSpec {
  key: keyof FiscalSpaceParams;
  label: string;
  min: number;
  max: number;
  step: number;
  unit: string;
  digits: number;
  hint: string;
}

const FISCAL_SPACE_SLIDER_GROUPS: Array<{
  title: string;
  items: FiscalSpaceSliderSpec[];
}> = [
  {
    title: "Stok Utang, Defisit Primer & Suku Bunga",
    items: [
      {
        key: "initialDebtPct",
        label: "Rasio Utang Awal terhadap PDB",
        min: 15,
        max: 120,
        step: 0.5,
        unit: "% PDB",
        digits: 1,
        hint: "Posisi stok utang pemerintah saat ini relatif terhadap PDB (acuan RI ~39,5%).",
      },
      {
        key: "primaryBalancePct",
        label: "Keseimbangan Primer APBN",
        min: -6.0,
        max: 4.0,
        step: 0.1,
        unit: "% PDB",
        digits: 1,
        hint: "Negatif berarti defisit primer (belanja non-bunga melampaui pendapatan negara).",
      },
      {
        key: "effectiveYieldPct",
        label: "Imbal Hasil / Kupon SBN Rata-Rata (r)",
        min: 3.0,
        max: 10.5,
        step: 0.1,
        unit: "%",
        digits: 1,
        hint: "Biaya bunga efektif portofolio surat utang negara & pinjaman.",
      },
      {
        key: "nominalGrowthPct",
        label: "Pertumbuhan PDB Nominal (g)",
        min: 2.0,
        max: 12.0,
        step: 0.2,
        unit: "%",
        digits: 1,
        hint: "Penjumlahan pertumbuhan riil dan inflasi PDB yang mengikis rasio utang.",
      },
    ],
  },
  {
    title: "Pendapatan, Belanja Mengikat & Risiko Valas",
    items: [
      {
        key: "stateRevenuePct",
        label: "Pendapatan Negara (% PDB)",
        min: 9.0,
        max: 35.0,
        step: 0.2,
        unit: "% PDB",
        digits: 1,
        hint: "Basis penerimaan APBN penentu kemampuan membayar bunga utang.",
      },
      {
        key: "mandatorySpendingPct",
        label: "Belanja Mengikat & TKDD (% PDB)",
        min: 5.0,
        max: 22.0,
        step: 0.2,
        unit: "% PDB",
        digits: 1,
        hint: "Alokasi wajib pegawai, transfer daerah, dan subsidi dasar sebelum ruang diskresioner.",
      },
      {
        key: "fxDebtSharePct",
        label: "Pangsa Utang Valas",
        min: 0,
        max: 60,
        step: 2,
        unit: "%",
        digits: 0,
        hint: "Porsi utang berdenominasi mata uang asing yang peka terhadap pelemahan Rupiah.",
      },
      {
        key: "fxDepreciationPct",
        label: "Tekanan Kurs Valas Tahunan",
        min: -5.0,
        max: 15.0,
        step: 0.5,
        unit: "%/thn",
        digits: 1,
        hint: "Positif berarti Rupiah melemah sehingga nilai stok utang valas membesar dalam Rp.",
      },
      {
        key: "yieldSensitivityBps",
        label: "Premi Risiko Endogen (>45% PDB)",
        min: 0,
        max: 15,
        step: 1,
        unit: "bps/%",
        digits: 0,
        hint: "Tambahan yield SBN tiap +1% rasio utang yang melampaui ambang 45% PDB.",
      },
    ],
  },
];

export function FiscalSpaceSimulator() {
  const [activeTab, setActiveTab] = useState<FiscalSpaceTab>("trajectory");
  const [selectedCaseId, setSelectedCaseId] = useState<string>(
    FISCAL_SPACE_CASE_STUDIES[0].id
  );
  const [params, setParams] = useState<FiscalSpaceParams>({
    ...DEFAULT_FISCAL_SPACE_PARAMS,
  });
  const [savedScenarios, setSavedScenarios] = useState<
    SavedFiscalSpaceScenario[]
  >(() => loadSavedFiscalSpaceScenarios());
  const [scenarioName, setScenarioName] = useState<string>("");
  const [notice, setNotice] = useState<{
    text: string;
    tone: "info" | "warn";
  } | null>(null);

  const activeCase =
    FISCAL_SPACE_CASE_STUDIES.find((c) => c.id === selectedCaseId) ??
    FISCAL_SPACE_CASE_STUDIES[0];

  const result = useMemo(() => runFiscalSpaceSimulation(params, 2025), [params]);

  const primarySweep = useMemo(
    () =>
      activeTab === "sensitivity" ? buildPrimaryBalanceSweep(params) : [],
    [activeTab, params]
  );

  const yieldSweep = useMemo(
    () => (activeTab === "sensitivity" ? buildYieldShockSweep(params) : []),
    [activeTab, params]
  );

  const handleSelectCase = (id: string) => {
    const next = FISCAL_SPACE_CASE_STUDIES.find((c) => c.id === id);
    if (!next) return;
    setSelectedCaseId(id);
    setParams({ ...next.params });
    setNotice({
      text: `Studi kasus "${next.shortLabel}" dimuat (${next.categoryTag}).`,
      tone: "info",
    });
  };

  const handleApplyPreset = (presetId: string) => {
    const pr = FISCAL_SPACE_PRESETS.find((item) => item.id === presetId);
    if (!pr) return;
    setParams({ ...pr.params });
    setNotice({
      text: `Prasetel "${pr.label}" diterapkan.`,
      tone: "info",
    });
  };

  const handleReset = () => {
    setSelectedCaseId(FISCAL_SPACE_CASE_STUDIES[0].id);
    setParams({ ...DEFAULT_FISCAL_SPACE_PARAMS });
    setNotice({
      text: "Parameter kalkulator ruang fiskal dikembalikan ke acuan APBN 2025.",
      tone: "info",
    });
  };

  const handleLoadCase = (cs: FiscalSpaceCaseStudy) => {
    setSelectedCaseId(cs.id);
    setParams({ ...cs.params });
    setActiveTab("trajectory");
    setNotice({
      text: `Studi kasus "${cs.episode}" dimuat ke panggung simulasi.`,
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
    const next = saveFiscalSpaceScenario(trimmed, activeCase, params, result);
    setSavedScenarios(next);
    setScenarioName("");
    setNotice({
      text: `Skenario "${trimmed}" disimpan (${next.length}/6 tersimpan).`,
      tone: "info",
    });
  };

  // Chart 1A: 7-Year Debt-to-GDP vs Stress Scenario vs 60% Statutory Ceiling
  const debtPathOption = useMemo<echarts.EChartsOption>(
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
      grid: { left: 48, right: 24, top: 40, bottom: 30 },
      xAxis: {
        type: "category",
        data: result.trajectory.map((pt) => pt.label),
        axisLabel: { color: "#59554E", fontSize: 10 },
      },
      yAxis: {
        type: "value",
        name: "Rasio Utang (% PDB)",
        nameTextStyle: { color: "#59554E", fontSize: 10 },
        axisLabel: { color: "#59554E", fontSize: 10, formatter: "{value}%" },
        splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
      },
      series: [
        {
          name: "Rasio Utang Dasar (% PDB)",
          type: "line",
          smooth: true,
          data: result.trajectory.map((pt) => pt.debtToGdpPct),
          lineStyle: { color: "#006BA2", width: 2.8 },
          itemStyle: { color: "#006BA2" },
          markLine: {
            silent: true,
            symbol: "none",
            lineStyle: { color: "#E3120B", type: "dashed", width: 1.6 },
            label: {
              formatter: `Batas UU Keuangan Negara (${STATUTORY_DEBT_CEILING_PCT}%)`,
              color: "#E3120B",
              fontSize: 10,
              fontWeight: 700,
              position: "insideEndTop",
            },
            data: [{ yAxis: STATUTORY_DEBT_CEILING_PCT }],
          },
        },
        {
          name: "Skenario Stres (Yield +150 bps & g −1,5%)",
          type: "line",
          smooth: true,
          data: result.trajectory.map((pt) => pt.stressDebtToGdpPct),
          lineStyle: { color: "#B45309", width: 2.1, type: "dashed" },
          itemStyle: { color: "#B45309" },
        },
      ],
    }),
    [result.trajectory]
  );

  // Chart 1B: Primary Balance + Interest Payment = Overall Fiscal Balance vs -3% Limit
  const deficitDecompOption = useMemo<echarts.EChartsOption>(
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
      grid: { left: 48, right: 24, top: 40, bottom: 30 },
      xAxis: {
        type: "category",
        data: result.trajectory.map((pt) => pt.label),
        axisLabel: { color: "#59554E", fontSize: 10 },
      },
      yAxis: {
        type: "value",
        name: "Keseimbangan (% PDB)",
        nameTextStyle: { color: "#59554E", fontSize: 10 },
        axisLabel: { color: "#59554E", fontSize: 10, formatter: "{value}%" },
        splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
      },
      series: [
        {
          name: "Keseimbangan Primer",
          type: "bar",
          stack: "fiscal",
          data: result.trajectory.map((pt) => pt.primaryBalancePct),
          itemStyle: { color: "#006BA2" },
        },
        {
          name: "Beban Bunga Utang (−)",
          type: "bar",
          stack: "fiscal",
          data: result.trajectory.map((pt) => -pt.interestPaymentPct),
          itemStyle: { color: "#E3120B" },
        },
        {
          name: "Defisit Keseluruhan (% PDB)",
          type: "line",
          smooth: true,
          data: result.trajectory.map((pt) => pt.overallBalancePct),
          lineStyle: { color: "#121212", width: 2.4 },
          itemStyle: { color: "#121212" },
          markLine: {
            silent: true,
            symbol: "none",
            lineStyle: { color: "#E3120B", type: "dotted", width: 1.5 },
            label: {
              formatter: `Batas Defisit −${STATUTORY_DEFICIT_LIMIT_PCT.toFixed(1)}% PDB`,
              color: "#E3120B",
              fontSize: 10,
              fontWeight: 700,
              position: "insideEndBottom",
            },
            data: [{ yAxis: -STATUTORY_DEFICIT_LIMIT_PCT }],
          },
        },
      ],
    }),
    [result.trajectory]
  );

  // Chart 2: Fiscal Space Crowding-Out (Mandatory + Interest vs Discretionary Free Space)
  const allocationOption = useMemo<echarts.EChartsOption>(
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
      grid: { left: 48, right: 48, top: 40, bottom: 30 },
      xAxis: {
        type: "category",
        data: result.trajectory.map((pt) => pt.label),
        axisLabel: { color: "#59554E", fontSize: 10 },
      },
      yAxis: [
        {
          type: "value",
          name: "Alokasi APBN (% PDB)",
          nameTextStyle: { color: "#59554E", fontSize: 10 },
          axisLabel: { color: "#59554E", fontSize: 10, formatter: "{value}%" },
          splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
        },
        {
          type: "value",
          name: "Bunga / Pendapatan (%)",
          nameTextStyle: { color: "#E3120B", fontSize: 10 },
          axisLabel: { color: "#E3120B", fontSize: 10, formatter: "{value}%" },
          splitLine: { show: false },
        },
      ],
      series: [
        {
          name: "Belanja Mengikat & TKDD",
          type: "bar",
          stack: "rev",
          data: result.trajectory.map(() => params.mandatorySpendingPct),
          itemStyle: { color: "#8C857B" },
        },
        {
          name: "Pembayaran Bunga Utang",
          type: "bar",
          stack: "rev",
          data: result.trajectory.map((pt) => pt.interestPaymentPct),
          itemStyle: { color: "#E3120B" },
        },
        {
          name: "Ruang Fiskal Diskresioner",
          type: "bar",
          stack: "rev",
          data: result.trajectory.map((pt) =>
            Math.max(0, pt.discretionarySpacePct)
          ),
          itemStyle: { color: "#146C43" },
        },
        {
          name: "Rasio Bunga / Pendapatan (%)",
          type: "line",
          yAxisIndex: 1,
          smooth: true,
          data: result.trajectory.map((pt) => pt.interestToRevenuePct),
          lineStyle: { color: "#B45309", width: 2.5 },
          itemStyle: { color: "#B45309" },
        },
      ],
    }),
    [result.trajectory, params.mandatorySpendingPct]
  );

  // Chart 3A: Primary Balance Sweep
  const primarySweepOption = useMemo<echarts.EChartsOption>(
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
        name: "Keseimbangan Primer (% PDB)",
        nameLocation: "middle",
        nameGap: 22,
        data: primarySweep.map((s) => `${s.paramValuePct >= 0 ? "+" : ""}${s.paramValuePct}%`),
        nameTextStyle: { color: "#59554E", fontSize: 10 },
        axisLabel: { color: "#59554E", fontSize: 10 },
      },
      yAxis: [
        {
          type: "value",
          name: "Utang 2032 (% PDB)",
          nameTextStyle: { color: "#59554E", fontSize: 10 },
          axisLabel: { color: "#59554E", fontSize: 10, formatter: "{value}%" },
          splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
        },
        {
          type: "value",
          name: "Ruang Bebas (% PDB)",
          nameTextStyle: { color: "#146C43", fontSize: 10 },
          axisLabel: { color: "#146C43", fontSize: 10, formatter: "{value}%" },
          splitLine: { show: false },
        },
      ],
      series: [
        {
          name: "Rasio Utang 2032 (%)",
          type: "line",
          data: primarySweep.map((s) => s.terminalDebtPct),
          lineStyle: { color: "#006BA2", width: 2.5 },
          itemStyle: { color: "#006BA2" },
        },
        {
          name: "Ruang Fiskal Diskresioner 2032 (%)",
          type: "bar",
          yAxisIndex: 1,
          barMaxWidth: 24,
          data: primarySweep.map((s) => s.terminalDiscretionarySpacePct),
          itemStyle: { color: "#146C43" },
        },
      ],
    }),
    [primarySweep]
  );

  // Chart 3B: Yield Shock Sweep
  const yieldSweepOption = useMemo<echarts.EChartsOption>(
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
        name: "Imbal Hasil / Yield SBN (%)",
        nameLocation: "middle",
        nameGap: 22,
        data: yieldSweep.map((s) => `${fmtNum(s.paramValuePct, 1)}%`),
        nameTextStyle: { color: "#59554E", fontSize: 10 },
        axisLabel: { color: "#59554E", fontSize: 10 },
      },
      yAxis: [
        {
          type: "value",
          name: "Bunga / Pendapatan (%)",
          nameTextStyle: { color: "#E3120B", fontSize: 10 },
          axisLabel: { color: "#E3120B", fontSize: 10, formatter: "{value}%" },
          splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
        },
        {
          type: "value",
          name: "Utang 2032 (% PDB)",
          nameTextStyle: { color: "#006BA2", fontSize: 10 },
          axisLabel: { color: "#006BA2", fontSize: 10, formatter: "{value}%" },
          splitLine: { show: false },
        },
      ],
      series: [
        {
          name: "Beban Bunga / Penerimaan 2032 (%)",
          type: "line",
          data: yieldSweep.map((s) => s.terminalInterestToRevPct),
          lineStyle: { color: "#E3120B", width: 2.5 },
          itemStyle: { color: "#E3120B" },
        },
        {
          name: "Rasio Utang 2032 (% PDB)",
          type: "bar",
          yAxisIndex: 1,
          barMaxWidth: 24,
          data: yieldSweep.map((s) => s.terminalDebtPct),
          itemStyle: { color: "#006BA2" },
        },
      ],
    }),
    [yieldSweep]
  );

  return (
    <section
      id="fiscal-space-simulator"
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
            Kalkulator Rasio Utang terhadap PDB &amp; Ruang Fiskal (Fiscal Space)
          </h2>
          <p className="text-xs sm:text-sm leading-relaxed text-[#59554E]">
            Simulasikan dinamika stok utang 7 tahun (2025–2032), dekomposisi defisit primer dan pembayaran bunga, rasio beban bunga terhadap pendapatan negara, serta ruang fiskal diskresioner di bawah batas UU Keuangan Negara.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            className="inline-flex items-center rounded border px-2.5 py-1 text-[11px] font-semibold"
            style={{
              borderColor: ratingColor(result.fiscalSpaceRating),
              color: ratingColor(result.fiscalSpaceRating),
              backgroundColor: "#FAF8F5",
            }}
          >
            Ruang Fiskal: {result.fiscalSpaceRating}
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
            htmlFor="fspace-case-select"
            className="text-[11px] font-semibold uppercase tracking-wide text-[#59554E]"
          >
            Kasus:
          </label>
          <select
            id="fspace-case-select"
            value={selectedCaseId}
            onChange={(e) => handleSelectCase(e.target.value)}
            className="min-h-[34px] rounded border border-[#D6D1C7] bg-white px-2.5 py-1 text-xs font-medium text-[#121212] focus:border-[#121212] focus:outline-none"
          >
            {FISCAL_SPACE_CASE_STUDIES.map((cs) => (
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
          {FISCAL_SPACE_PRESETS.map((pr) => (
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
          title="Rasio Utang 2032 (T+7)"
          value={`${fmtNum(result.terminalDebtPct, 1)}% PDB`}
          deltaText={`${fmtSignedPct(result.debtChange7YrPct, 1)} vs awal · Headroom 60%: ${fmtNum(result.debtHeadroomVs60Pct, 1)}%`}
          deltaTone={
            result.debtHeadroomVs60Pct <= 0
              ? "negative"
              : result.debtChange7YrPct > 3
                ? "warning"
                : "positive"
          }
        />
        <KpiCard
          title="Defisit Keseluruhan 2032"
          value={fmtSignedPct(result.terminalOverallBalancePct, 2)}
          deltaText={`Bunga −${fmtNum(result.terminalInterestPaymentPct, 2)}% · Margin UU −3%: ${fmtSignedPct(result.deficitHeadroomVs3Pct, 2)}`}
          deltaTone={
            result.deficitHeadroomVs3Pct < 0
              ? "negative"
              : result.deficitHeadroomVs3Pct < 0.6
                ? "warning"
                : "positive"
          }
        />
        <KpiCard
          title="Beban Bunga / Pendapatan"
          value={`${fmtNum(result.terminalInterestToRevenuePct, 1)}%`}
          deltaText={`Awal ${fmtNum(result.year0InterestToRevenuePct, 1)}% · Selisih efektif (r−g): ${fmtSignedPct(result.effectiveRateGrowthGapPct, 1)}`}
          deltaTone={
            result.terminalInterestToRevenuePct >= 25
              ? "negative"
              : result.terminalInterestToRevenuePct >= 18
                ? "warning"
                : "neutral"
          }
        />
        <KpiCard
          title="Ruang Fiskal Diskresioner"
          value={`${fmtNum(result.terminalDiscretionarySpacePct, 2)}% PDB`}
          deltaText={`Primer penstabil utang: ${fmtSignedPct(result.stabilizingPrimaryBalancePct, 2)} PDB`}
          deltaTone={
            result.terminalDiscretionarySpacePct <= 0.5
              ? "negative"
              : result.terminalDiscretionarySpacePct <= 2.0
                ? "warning"
                : "positive"
          }
        />
      </div>

      {/* Tabs */}
      <div
        role="tablist"
        aria-label="Tab Kalkulator Rasio Utang & Ruang Fiskal"
        className="flex items-center gap-1 overflow-x-auto border-b border-[#EDE9E0]"
      >
        {[
          { id: "trajectory", label: "Utang & Defisit 7 Tahun", icon: Sliders },
          {
            id: "allocation",
            label: "Alokasi Ruang Fiskal & Matriks",
            icon: BarChart3,
          },
          {
            id: "sensitivity",
            label: "Sensitivitas Primer & Yield",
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
              onClick={() => setActiveTab(tab.id as FiscalSpaceTab)}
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

      {/* TAB 1: DEBT & OVERALL DEFICIT 7-YEAR TRAJECTORY */}
      {activeTab === "trajectory" && (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
          <div className="xl:col-span-4 space-y-4 rounded border border-[#EDE9E0] bg-[#FAF8F5] p-3.5">
            {FISCAL_SPACE_SLIDER_GROUPS.map((group) => (
              <div key={group.title} className="space-y-2.5">
                <h3 className="border-b border-[#E6E2DA] pb-1 text-[11px] font-bold uppercase tracking-wider text-[#121212]">
                  {group.title}
                </h3>
                {group.items.map((spec) => (
                  <div key={spec.key} className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <label
                        htmlFor={`fspace-${spec.key}`}
                        className="font-medium text-[#121212]"
                      >
                        {spec.label}
                      </label>
                      <span className="font-mono-tabular font-semibold text-[#121212]">
                        {(spec.key === "primaryBalancePct" ||
                          spec.key === "fxDepreciationPct") &&
                        params[spec.key] > 0
                          ? "+"
                          : ""}
                        {fmtNum(params[spec.key], spec.digits)} {spec.unit}
                      </span>
                    </div>
                    <input
                      id={`fspace-${spec.key}`}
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
                Lintasan Rasio Utang terhadap PDB (2025–2032) &amp; Uji Stres SBN
              </h3>
              <p className="text-[11px] text-[#59554E]">
                Membandingkan jalur dasar terhadap skenario stres pasar obligasi (+150 bps yield &amp; −1,5% pertumbuhan PDB nominal) beserta batas hukum 60% PDB.
              </p>
              <ChartContainer
                title="Proyeksi Rasio Utang Jangka Menengah"
                option={debtPathOption}
                height={270}
                embedded
              />
            </div>

            <div className="rounded border border-[#EDE9E0] bg-white p-3.5 space-y-2">
              <h3 className="text-sm font-bold text-[#121212]">
                Dekomposisi Defisit Fiskal: Defisit Primer + Pembayaran Bunga Utang
              </h3>
              <ChartContainer
                title="Keseimbangan Primer, Beban Bunga & Defisit Total vs Batas −3%"
                option={deficitDecompOption}
                height={240}
                embedded
              />
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <div className="rounded border border-[#D6D1C7] bg-[#FAF8F5] p-3.5 space-y-1">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#121212]">
                  Keberlanjutan Utang &amp; Pagu Defisit −3%
                </div>
                <p className="text-xs leading-relaxed text-[#3F3D39]">
                  {result.diagnosisText}
                </p>
              </div>
              <div className="rounded border border-[#D6D1C7] bg-[#FAF8F5] p-3.5 space-y-1">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#121212]">
                  Crowding-Out Bunga &amp; Ruang Diskresioner
                </div>
                <p className="text-xs leading-relaxed text-[#3F3D39]">
                  {result.crowdingOutText}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: FISCAL SPACE ALLOCATION, MATRIX & 7-YEAR LEDGER */}
      {activeTab === "allocation" && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="lg:col-span-6 rounded border border-[#EDE9E0] bg-white p-3.5 space-y-2">
              <h3 className="text-sm font-bold text-[#121212]">
                Alokasi Pendapatan APBN: Belanja Mengikat, Bunga &amp; Ruang Bebas
              </h3>
              <p className="text-[11px] text-[#59554E]">
                Menunjukkan bagaimana kenaikan beban bunga perlahan menyempitkan porsi ruang fiskal diskresioner untuk pembangunan produktif.
              </p>
              <ChartContainer
                title="Crowding-Out Ruang Fiskal Jangka Menengah"
                option={allocationOption}
                height={280}
                embedded
              />
            </div>

            <div className="lg:col-span-6 rounded border border-[#EDE9E0] bg-white p-3.5 space-y-2.5">
              <h3 className="text-sm font-bold text-[#121212]">
                Matriks Ketahanan Utang 2032: Defisit Primer × Pertumbuhan (g)
              </h3>
              <p className="text-[11px] text-[#59554E]">
                Menampilkan proyeksi rasio utang pada 2032 (% PDB). Hijau menandakan utang stabil di bawah pagu 60% dan terkendali.
              </p>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-center text-xs font-mono-tabular">
                  <thead>
                    <tr className="border-b border-[#D6D1C7] bg-[#FAF8F5] text-[10px] font-semibold text-[#59554E]">
                      <th className="py-2 px-2 text-left">Primer \ Growth</th>
                      {result.sustainabilityMatrix[0]?.cells.map((c) => (
                        <th key={c.nominalGrowthPct} className="py-2 px-1.5">
                          g {fmtNum(c.nominalGrowthPct, 1)}%
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EDE9E0]">
                    {result.sustainabilityMatrix.map((row) => (
                      <tr key={row.primaryBalancePct}>
                        <td className="py-2 px-2 text-left font-semibold text-[#121212]">
                          {fmtSignedPct(row.primaryBalancePct, 1)}
                        </td>
                        {row.cells.map((cell) => (
                          <td
                            key={cell.nominalGrowthPct}
                            className={`py-2 px-1.5 font-semibold ${
                              cell.terminalDebtPct >= STATUTORY_DEBT_CEILING_PCT
                                ? "bg-[#FEF2F2] text-[#E3120B]"
                                : cell.isSustainable
                                  ? "bg-[#ECFDF5] text-[#146C43]"
                                  : "bg-[#FFFBEB] text-[#B45309]"
                            }`}
                          >
                            {fmtNum(cell.terminalDebtPct, 1)}%
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          <div className="rounded border border-[#EDE9E0] bg-white p-3.5 space-y-2.5">
            <h3 className="text-sm font-bold text-[#121212]">
              Tabel Proyeksi Utang &amp; Ruang Fiskal Tahunan (2025–2032)
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] border-collapse text-right text-xs font-mono-tabular">
                <thead>
                  <tr className="border-b border-[#D6D1C7] bg-[#FAF8F5] text-[10px] font-semibold uppercase tracking-wider text-[#59554E]">
                    <th className="py-2 pl-3 pr-2 text-left">Tahun</th>
                    <th className="py-2 px-2 text-[#006BA2]">Utang/PDB</th>
                    <th className="py-2 px-2 text-[#B45309]">Stres Utang</th>
                    <th className="py-2 px-2">Yield Efektif</th>
                    <th className="py-2 px-2 text-[#E3120B]">Beban Bunga</th>
                    <th className="py-2 px-2">Defisit Total</th>
                    <th className="py-2 px-2">Bunga/Pendapatan</th>
                    <th className="py-2 pl-2 pr-3 text-[#146C43]">
                      Ruang Diskresioner
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDE9E0]">
                  {result.trajectory.map((row) => (
                    <tr key={row.year} className="hover:bg-[#FAF8F5]">
                      <td className="py-1.5 pl-3 pr-2 text-left font-semibold text-[#121212]">
                        {row.label}
                      </td>
                      <td className="py-1.5 px-2 font-semibold text-[#006BA2]">
                        {fmtNum(row.debtToGdpPct, 2)}%
                      </td>
                      <td className="py-1.5 px-2 text-[#B45309]">
                        {fmtNum(row.stressDebtToGdpPct, 2)}%
                      </td>
                      <td className="py-1.5 px-2">
                        {fmtNum(row.effectiveYieldPct, 2)}%
                      </td>
                      <td className="py-1.5 px-2 text-[#E3120B]">
                        {fmtNum(row.interestPaymentPct, 2)}%
                      </td>
                      <td
                        className={`py-1.5 px-2 font-semibold ${
                          row.breachesDeficitLimit
                            ? "text-[#E3120B]"
                            : "text-[#121212]"
                        }`}
                      >
                        {fmtSignedPct(row.overallBalancePct, 2)}
                      </td>
                      <td className="py-1.5 px-2">
                        {fmtNum(row.interestToRevenuePct, 1)}%
                      </td>
                      <td className="py-1.5 pl-2 pr-3 font-semibold text-[#146C43]">
                        {fmtNum(row.discretionarySpacePct, 2)}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: SENSITIVITY SWEEPS */}
      {activeTab === "sensitivity" && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="rounded border border-[#EDE9E0] bg-white p-3.5 space-y-2">
            <h3 className="text-sm font-bold text-[#121212]">
              Sensitivitas Keseimbangan Primer (−4,0% hingga +1,5% PDB)
            </h3>
            <p className="text-[11px] text-[#59554E]">
              Mempersempit defisit primer secara bertahap tidak hanya menahan lonjakan rasio utang 2032, tetapi juga membebaskan ruang fiskal diskresioner dari beban bunga.
            </p>
            <ChartContainer
              title="Dampak Defisit Primer terhadap Utang & Ruang Fiskal"
              option={primarySweepOption}
              height={290}
              embedded
            />
          </div>

          <div className="rounded border border-[#EDE9E0] bg-white p-3.5 space-y-2">
            <h3 className="text-sm font-bold text-[#121212]">
              Sensitivitas Yield SBN (4,0%–10,0%) terhadap Beban Bunga
            </h3>
            <p className="text-[11px] text-[#59554E]">
              Kenaikan suku bunga obligasi global atau domestik langsung mendongkrak porsi pendapatan negara yang terserap untuk membayar bunga.
            </p>
            <ChartContainer
              title="Pengaruh Yield SBN terhadap Bunga/Pendapatan & Utang 2032"
              option={yieldSweepOption}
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
              placeholder="Simpan skenario ruang fiskal (mis. Konsolidasi Primer 2028)..."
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
                onClick={() => setSavedScenarios(clearFiscalSpaceScenarios())}
                className="inline-flex min-h-[36px] shrink-0 items-center justify-center gap-1.5 rounded border border-[#D6D1C7] bg-white px-3 py-1.5 text-xs font-medium text-[#E3120B] transition-colors hover:border-[#E3120B]"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                Hapus Semua
              </button>
            )}
          </div>

          {savedScenarios.length > 0 && (
            <div className="overflow-x-auto rounded border border-[#EDE9E0]">
              <table className="w-full min-w-[640px] border-collapse text-left text-xs">
                <thead className="bg-[#FAF8F5]">
                  <tr className="border-b border-[#D6D1C7] text-[10px] font-semibold uppercase tracking-wider text-[#59554E]">
                    <th className="py-2 pl-3 pr-2">Nama Skenario</th>
                    <th className="py-2 px-2">Kasus Acuan</th>
                    <th className="py-2 px-2 text-right">Primer</th>
                    <th className="py-2 px-2 text-right">Utang 2032</th>
                    <th className="py-2 px-2 text-right">Bunga/Rev</th>
                    <th className="py-2 px-2 text-right">Ruang Bebas</th>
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
                        {fmtSignedPct(sc.params.primaryBalancePct, 1)}
                      </td>
                      <td className="py-2 px-2 text-right font-mono-tabular text-[#006BA2]">
                        {fmtNum(sc.terminalDebtPct, 1)}%
                      </td>
                      <td className="py-2 px-2 text-right font-mono-tabular text-[#E3120B]">
                        {fmtNum(sc.terminalInterestToRevenuePct, 1)}%
                      </td>
                      <td className="py-2 px-2 text-right font-mono-tabular text-[#146C43]">
                        {fmtNum(sc.terminalDiscretionarySpacePct, 2)}%
                      </td>
                      <td className="py-2 pl-2 pr-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedCaseId(sc.caseId);
                            setParams({ ...sc.params });
                            setActiveTab("trajectory");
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
                            setSavedScenarios(deleteFiscalSpaceScenario(sc.id))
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

          {/* Case Study Cards */}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {FISCAL_SPACE_CASE_STUDIES.map((cs) => {
              const sim = runFiscalSpaceSimulation(cs.params, 2025);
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
                        <div className="text-[9px] text-[#6E685E]">Utang 2032</div>
                        <div className="font-semibold text-[#006BA2]">
                          {fmtNum(sim.terminalDebtPct, 1)}%
                        </div>
                      </div>
                      <div className="rounded border border-[#EDE9E0] bg-[#FAF8F5] px-1.5 py-1">
                        <div className="text-[9px] text-[#6E685E]">Bunga/Rev</div>
                        <div className="font-semibold text-[#E3120B]">
                          {fmtNum(sim.terminalInterestToRevenuePct, 1)}%
                        </div>
                      </div>
                      <div className="rounded border border-[#EDE9E0] bg-[#FAF8F5] px-1.5 py-1">
                        <div className="text-[9px] text-[#6E685E]">Ruang Bebas</div>
                        <div className="font-semibold text-[#146C43]">
                          {fmtNum(sim.terminalDiscretionarySpacePct, 2)}%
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
