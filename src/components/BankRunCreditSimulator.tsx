import { useMemo, useState } from "react";
import * as echarts from "echarts";
import {
  Activity,
  Bookmark,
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
  BANK_RUN_CASE_STUDIES,
  BANK_RUN_PRESETS,
  BankRunCaseStudy,
  BankRunParams,
  BankStabilityStatus,
  DEFAULT_BANK_RUN_PARAMS,
  SavedBankRunScenario,
  buildLcrUninsuredSweep,
  buildRateFireSaleSweep,
  buildSafetyNetSweep,
  clearBankRunScenarios,
  deleteBankRunScenario,
  loadSavedBankRunScenarios,
  runBankRunSimulation,
  saveBankRunScenario,
} from "../engines/bankRunCreditEngine";

type BankRunTab = "ddlab" | "sensitivity" | "cases" | "scenarios";
type LcrMetric = "tipping" | "fragility";
type RateMetric = "car" | "credit";
type GlobalMode = "tipping_uninsured" | "fragility_credit";

function stabilityColor(status: BankStabilityStatus): string {
  if (status === "Ekuilibrium Aman") return "#146C43";
  if (status === "Rapuh Ganda") return "#006BA2";
  if (status === "Stres Likuiditas") return "#B45309";
  return "#E3120B";
}

function stabilityTone(
  status: BankStabilityStatus
): "positive" | "negative" | "neutral" {
  if (status === "Ekuilibrium Aman") return "positive";
  if (status === "Bank Run Kritis") return "negative";
  return "neutral";
}

export function BankRunCreditSimulator() {
  const [activeTab, setActiveTab] = useState<BankRunTab>("ddlab");
  const [selectedCaseId, setSelectedCaseId] = useState<string>(
    BANK_RUN_CASE_STUDIES[0].id
  );
  const [params, setParams] = useState<BankRunParams>({
    ...DEFAULT_BANK_RUN_PARAMS,
  });
  const [lcrMetric, setLcrMetric] = useState<LcrMetric>("tipping");
  const [rateMetric, setRateMetric] = useState<RateMetric>("car");
  const [globalMode, setGlobalMode] =
    useState<GlobalMode>("tipping_uninsured");
  const [savedScenarios, setSavedScenarios] = useState<SavedBankRunScenario[]>(
    () => loadSavedBankRunScenarios()
  );
  const [scenarioName, setScenarioName] = useState<string>("");
  const [statusNotice, setStatusNotice] = useState<{
    text: string;
    tone: "info" | "warn";
  } | null>(null);

  const activeCase =
    BANK_RUN_CASE_STUDIES.find((c) => c.id === selectedCaseId) ??
    BANK_RUN_CASE_STUDIES[0];

  const result = useMemo(() => runBankRunSimulation(params), [params]);

  // Lazy sweeps computed only on Sensitivity tab
  const lcrSweep = useMemo(
    () =>
      activeTab === "sensitivity" ? buildLcrUninsuredSweep(params) : [],
    [activeTab, params]
  );

  const rateSweep = useMemo(
    () =>
      activeTab === "sensitivity" ? buildRateFireSaleSweep(params) : [],
    [activeTab, params]
  );

  const safetySweep = useMemo(
    () => (activeTab === "sensitivity" ? buildSafetyNetSweep(params) : []),
    [activeTab, params]
  );

  const globalBenchmarks = useMemo(() => {
    return BANK_RUN_CASE_STUDIES.map((cs) => ({
      cs,
      sim: runBankRunSimulation(cs.defaultParams),
    }));
  }, []);

  const handleSelectCase = (id: string) => {
    const next = BANK_RUN_CASE_STUDIES.find((c) => c.id === id);
    if (!next) return;
    setSelectedCaseId(id);
    setParams({ ...next.defaultParams });
    setStatusNotice({
      text: `Episode ${next.shortLabel} aktif (${next.categoryTag}).`,
      tone: "info",
    });
  };

  const handleApplyPreset = (presetId: string) => {
    const preset = BANK_RUN_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setParams((prev) => ({ ...prev, ...preset.params }));
    setStatusNotice({
      text: `Preset "${preset.label}" diterapkan ke simulasi Diamond–Dybvig.`,
      tone: "info",
    });
  };

  const handleReset = () => {
    setSelectedCaseId(BANK_RUN_CASE_STUDIES[0].id);
    setParams({ ...DEFAULT_BANK_RUN_PARAMS });
    setStatusNotice({
      text: "Parameter dikembalikan ke kerangka Perbankan Indonesia Modern.",
      tone: "info",
    });
  };

  const handleLoadCase = (cs: BankRunCaseStudy) => {
    setSelectedCaseId(cs.id);
    setParams({ ...cs.defaultParams });
    setActiveTab("ddlab");
    setStatusNotice({
      text: `Studi kasus ${cs.episode} dimuat ke Lab.`,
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
    const next = saveBankRunScenario(trimmed, activeCase, params, result);
    setSavedScenarios(next);
    setScenarioName("");
    setStatusNotice({
      text: `Skenario "${trimmed}" tersimpan (${next.length}/6 slot terisi).`,
      tone: "info",
    });
  };

  const handleLoadScenario = (sc: SavedBankRunScenario) => {
    setSelectedCaseId(sc.caseId);
    setParams({ ...sc.params });
    setActiveTab("ddlab");
    setStatusNotice({
      text: `Skenario "${sc.name}" dimuat kembali ke Lab.`,
      tone: "info",
    });
  };

  // Tab 1 Chart A: Diamond-Dybvig Coordination Payoff Curve c1 vs c2(f)
  const payoffChartOption = useMemo<echarts.EChartsCoreOption>(() => {
    const labels = result.payoffCurve.map((p) => `${p.withdrawalPct}%`);
    return {
      ...TERMINAL_CHART_BASE,
      legend: { top: 0, textStyle: { fontSize: 10, color: "#4A4640" } },
      grid: { top: 44, left: 48, right: 48, bottom: 34, containLabel: true },
      tooltip: {
        trigger: "axis",
        backgroundColor: "#FFFFFF",
        borderColor: "#121212",
        borderWidth: 1,
        textStyle: { color: "#121212", fontSize: 11 },
      },
      xAxis: {
        type: "category",
        name: "Fraksi Penarikan Awal f (% Simpanan)",
        nameLocation: "middle",
        nameGap: 22,
        data: labels,
        axisLabel: { fontSize: 10, color: "#59554E" },
      },
      yAxis: [
        {
          type: "value",
          name: "Payoff Nasabah (Rp / Unit)",
          nameTextStyle: { fontSize: 10, color: "#59554E" },
          min: 0,
          max: 1.5,
          splitLine: { lineStyle: { color: "#EDE9E0" } },
          axisLabel: { fontSize: 10, color: "#59554E" },
        },
        {
          type: "value",
          name: "Likuidasi Fire-Sale (%)",
          nameTextStyle: { fontSize: 10, color: "#B45309" },
          min: 0,
          max: 100,
          splitLine: { show: false },
          axisLabel: { fontSize: 10, color: "#59554E" },
        },
      ],
      series: [
        {
          name: "Payoff Menunggu c₂(f) [Nasabah Sabar]",
          type: "line",
          smooth: true,
          symbolSize: 5,
          data: result.payoffCurve.map((p) => p.patientPayoffC2),
          lineStyle: { color: "#006BA2", width: 2.5 },
          itemStyle: { color: "#006BA2" },
        },
        {
          name: "Payoff Menarik Awal c₁(f) [Lari Bank]",
          type: "line",
          smooth: true,
          symbolSize: 4,
          data: result.payoffCurve.map((p) => p.earlyPayoffC1),
          lineStyle: { color: "#E3120B", width: 2.2, type: "dashed" },
          itemStyle: { color: "#E3120B" },
        },
        {
          name: "Aset Terlikuidasi Paksa (%)",
          type: "bar",
          yAxisIndex: 1,
          barMaxWidth: 10,
          data: result.payoffCurve.map((p) => p.forcedLiquidationPct),
          itemStyle: { color: "rgba(180, 83, 9, 0.25)" },
        },
      ],
    };
  }, [result]);

  // Tab 1 Chart B: 16-Quarter Liquidity Drain, LoLR & Credit Contraction
  const crisisChartOption = useMemo<echarts.EChartsCoreOption>(() => {
    const labels = result.timeline.map((d) => d.label);
    return {
      ...TERMINAL_CHART_BASE,
      legend: { top: 0, textStyle: { fontSize: 10, color: "#4A4640" } },
      grid: { top: 44, left: 48, right: 48, bottom: 28, containLabel: true },
      tooltip: {
        trigger: "axis",
        backgroundColor: "#FFFFFF",
        borderColor: "#121212",
        borderWidth: 1,
        textStyle: { color: "#121212", fontSize: 11 },
      },
      xAxis: {
        type: "category",
        data: labels,
        axisLabel: { fontSize: 10, color: "#59554E" },
      },
      yAxis: [
        {
          type: "value",
          name: "Indeks Simpanan & Likuiditas",
          nameTextStyle: { fontSize: 10, color: "#59554E" },
          min: 0,
          max: 140,
          splitLine: { lineStyle: { color: "#EDE9E0" } },
          axisLabel: { fontSize: 10, color: "#59554E" },
        },
        {
          type: "value",
          name: "Pertumbuhan Kredit & PDB (%)",
          nameTextStyle: { fontSize: 10, color: "#E3120B" },
          min: -25,
          max: 15,
          splitLine: { show: false },
          axisLabel: { fontSize: 10, color: "#59554E" },
        },
      ],
      series: [
        {
          name: "Sisa Simpanan Bank (Indeks)",
          type: "line",
          smooth: true,
          symbol: "none",
          data: result.timeline.map((d) => d.remainingDepositsIdx),
          lineStyle: { color: "#006BA2", width: 2.5 },
          areaStyle: { color: "rgba(0, 107, 162, 0.08)" },
        },
        {
          name: "Penyangga Likuiditas (Indeks)",
          type: "line",
          smooth: true,
          symbol: "none",
          data: result.timeline.map((d) => d.liquidBufferIdx),
          lineStyle: { color: "#146C43", width: 2 },
        },
        {
          name: "Injeksi Likuiditas LoLR / PLJP",
          type: "bar",
          barMaxWidth: 9,
          data: result.timeline.map((d) => d.lolrInjectionIdx),
          itemStyle: { color: "rgba(180, 83, 9, 0.55)" },
        },
        {
          name: "Pertumbuhan Kredit Riil (%)",
          type: "line",
          yAxisIndex: 1,
          smooth: true,
          symbol: "none",
          data: result.timeline.map((d) => d.creditGrowthPct),
          lineStyle: { color: "#E3120B", width: 2.2, type: "dashed" },
        },
      ],
    };
  }, [result]);

  // Tab 2 Heatmap 1: LCR × Uninsured Deposits
  const lcrHeatmapOption = useMemo<echarts.EChartsCoreOption>(() => {
    const lcrs = [20, 45, 75, 100, 125, 150];
    const uninsureds = [15, 30, 50, 70, 85, 95];
    const isTipping = lcrMetric === "tipping";

    const data = lcrSweep.map((cell) => [
      lcrs.indexOf(cell.liquidityRatioPct),
      uninsureds.indexOf(cell.uninsuredDepositPct),
      isTipping ? cell.tippingThresholdPct : cell.fragilityScore,
    ]);

    return {
      ...TERMINAL_CHART_BASE,
      tooltip: {
        position: "top",
        backgroundColor: "#FFFFFF",
        borderColor: "#121212",
        borderWidth: 1,
        textStyle: { color: "#121212", fontSize: 11 },
        formatter: (paramsObj: unknown) => {
          const p = paramsObj as { data?: [number, number, number] };
          if (!p.data) return "";
          const [xi, yi, v] = p.data;
          return `LCR <b>${lcrs[xi]}%</b> · Simpanan Tak Terjamin <b>${uninsureds[yi]}%</b><br/>${
            isTipping ? "Ambang Tipping Penarikan" : "Skor Kerapuhan"
          }: <b>${v.toFixed(0)}${isTipping ? "%" : "/100"}</b>`;
        },
      },
      grid: { top: 20, left: 60, right: 20, bottom: 52, containLabel: true },
      xAxis: {
        type: "category",
        name: "Rasio Likuiditas LCR (%)",
        nameLocation: "middle",
        nameGap: 26,
        data: lcrs.map((l) => `${l}%`),
        axisLabel: { fontSize: 10, color: "#121212" },
      },
      yAxis: {
        type: "category",
        name: "Tak Terjamin (%)",
        nameTextStyle: { fontSize: 10, color: "#59554E" },
        data: uninsureds.map((u) => `${u}%`),
        axisLabel: { fontSize: 10, color: "#121212" },
      },
      visualMap: {
        min: isTipping ? 15 : 10,
        max: isTipping ? 100 : 95,
        calculable: false,
        orient: "horizontal",
        left: "center",
        bottom: 0,
        itemHeight: 120,
        textStyle: { fontSize: 10, color: "#59554E" },
        inRange: {
          color: isTipping
            ? ["#C73E3A", "#F4D3CE", "#FAF8F5", "#B8DFC9", "#146C43"]
            : ["#146C43", "#B8DFC9", "#FAF8F5", "#F4D3CE", "#C73E3A"],
        },
      },
      series: [
        {
          name: "Matriks Likuiditas",
          type: "heatmap",
          data,
          label: {
            show: true,
            fontSize: 10,
            fontFamily: "IBM Plex Mono, monospace",
            color: "#121212",
            formatter: (paramsObj: unknown) => {
              const p = paramsObj as { data?: [number, number, number] };
              if (!p.data) return "";
              return `${p.data[2].toFixed(0)}${isTipping ? "%" : ""}`;
            },
          },
          itemStyle: { borderColor: "#FFFFFF", borderWidth: 1.5 },
        },
      ],
    };
  }, [lcrSweep, lcrMetric]);

  // Tab 2 Heatmap 2: Rate Hike × Fire-Sale Discount
  const rateHeatmapOption = useMemo<echarts.EChartsCoreOption>(() => {
    const rates = [0, 100, 200, 300, 400, 500];
    const discounts = [10, 18, 26, 34, 42, 50];
    const isCar = rateMetric === "car";

    const data = rateSweep.map((cell) => [
      rates.indexOf(cell.rateHikeShockBps),
      discounts.indexOf(cell.fireSaleDiscountPct),
      isCar ? cell.effectiveCarPct : cell.peakCreditContractionPct,
    ]);

    return {
      ...TERMINAL_CHART_BASE,
      tooltip: {
        position: "top",
        backgroundColor: "#FFFFFF",
        borderColor: "#121212",
        borderWidth: 1,
        textStyle: { color: "#121212", fontSize: 11 },
        formatter: (paramsObj: unknown) => {
          const p = paramsObj as { data?: [number, number, number] };
          if (!p.data) return "";
          const [xi, yi, v] = p.data;
          return `Kenaikan Suku Bunga <b>+${rates[xi]} bps</b> · Fire-Sale <b>${discounts[yi]}%</b><br/>${
            isCar ? "CAR Efektif" : "Kontraksi Kredit Puncak"
          }: <b>${v.toFixed(1)}%</b>`;
        },
      },
      grid: { top: 20, left: 60, right: 20, bottom: 52, containLabel: true },
      xAxis: {
        type: "category",
        name: "Guncangan Suku Bunga (bps)",
        nameLocation: "middle",
        nameGap: 26,
        data: rates.map((r) => `+${r}`),
        axisLabel: { fontSize: 10, color: "#121212" },
      },
      yAxis: {
        type: "category",
        name: "Fire-Sale (%)",
        nameTextStyle: { fontSize: 10, color: "#59554E" },
        data: discounts.map((d) => `${d}%`),
        axisLabel: { fontSize: 10, color: "#121212" },
      },
      visualMap: {
        min: isCar ? 0 : -20,
        max: isCar ? 25 : 6,
        calculable: false,
        orient: "horizontal",
        left: "center",
        bottom: 0,
        itemHeight: 120,
        textStyle: { fontSize: 10, color: "#59554E" },
        inRange: {
          color: ["#C73E3A", "#F4D3CE", "#FAF8F5", "#B8DFC9", "#146C43"],
        },
      },
      series: [
        {
          name: "Matriks Solvensi",
          type: "heatmap",
          data,
          label: {
            show: true,
            fontSize: 10,
            fontFamily: "IBM Plex Mono, monospace",
            color: "#121212",
            formatter: (paramsObj: unknown) => {
              const p = paramsObj as { data?: [number, number, number] };
              if (!p.data) return "";
              return `${p.data[2].toFixed(1)}%`;
            },
          },
          itemStyle: { borderColor: "#FFFFFF", borderWidth: 1.5 },
        },
      ],
    };
  }, [rateSweep, rateMetric]);

  // Tab 2 Chart 3: Safety Net (LPS + LoLR) Sweep
  const safetyChartOption = useMemo<echarts.EChartsCoreOption>(() => {
    return {
      ...TERMINAL_CHART_BASE,
      legend: { top: 0, textStyle: { fontSize: 10, color: "#4A4640" } },
      grid: { top: 40, left: 52, right: 48, bottom: 38, containLabel: true },
      tooltip: {
        trigger: "axis",
        backgroundColor: "#FFFFFF",
        borderColor: "#121212",
        borderWidth: 1,
        textStyle: { color: "#121212", fontSize: 11 },
      },
      xAxis: {
        type: "category",
        name: "Kredibilitas Penjaminan LPS & Akses LoLR (%)",
        nameLocation: "middle",
        nameGap: 24,
        data: safetySweep.map((p) => `${p.safetyNetCoveragePct}%`),
        axisLabel: { fontSize: 10, color: "#59554E" },
      },
      yAxis: [
        {
          type: "value",
          name: "Ambang Tipping & Kerapuhan",
          nameTextStyle: { fontSize: 10, color: "#006BA2" },
          min: 0,
          max: 105,
          splitLine: { lineStyle: { color: "#EDE9E0" } },
          axisLabel: { fontSize: 10, color: "#59554E" },
        },
        {
          type: "value",
          name: "Kontraksi Kredit Puncak (%)",
          nameTextStyle: { fontSize: 10, color: "#B45309" },
          min: -25,
          max: 10,
          splitLine: { show: false },
          axisLabel: { fontSize: 10, color: "#59554E" },
        },
      ],
      series: [
        {
          name: "Ambang Tipping Penarikan (%)",
          type: "line",
          smooth: true,
          symbolSize: 6,
          data: safetySweep.map((p) => p.tippingThresholdPct),
          lineStyle: { color: "#146C43", width: 2.5 },
          itemStyle: { color: "#146C43" },
        },
        {
          name: "Skor Kerapuhan Sistemik (0–100)",
          type: "line",
          smooth: true,
          symbolSize: 6,
          data: safetySweep.map((p) => p.fragilityScore),
          lineStyle: { color: "#E3120B", width: 2.2 },
          itemStyle: { color: "#E3120B" },
        },
        {
          name: "Kontraksi Kredit Puncak (%)",
          type: "line",
          yAxisIndex: 1,
          smooth: true,
          symbolSize: 5,
          data: safetySweep.map((p) => p.peakCreditContractionPct),
          lineStyle: { color: "#B45309", width: 2, type: "dashed" },
          itemStyle: { color: "#B45309" },
        },
      ],
    };
  }, [safetySweep]);

  // Tab 3 Chart: Cross-Episode Crisis Benchmark
  const globalChartOption = useMemo<echarts.EChartsCoreOption>(() => {
    const labels = globalBenchmarks.map((b) => b.cs.shortLabel);
    const isTip = globalMode === "tipping_uninsured";

    return {
      ...TERMINAL_CHART_BASE,
      legend: { top: 0, textStyle: { fontSize: 10, color: "#4A4640" } },
      grid: { top: 42, left: 48, right: 48, bottom: 32, containLabel: true },
      tooltip: {
        trigger: "axis",
        backgroundColor: "#FFFFFF",
        borderColor: "#121212",
        borderWidth: 1,
        textStyle: { color: "#121212", fontSize: 11 },
      },
      xAxis: {
        type: "category",
        data: labels,
        axisLabel: { fontSize: 10, color: "#59554E" },
      },
      yAxis: isTip
        ? [
            {
              type: "value",
              name: "Ambang Tipping (%)",
              nameTextStyle: { fontSize: 10, color: "#146C43" },
              min: 0,
              max: 105,
              splitLine: { lineStyle: { color: "#EDE9E0" } },
              axisLabel: { fontSize: 10, color: "#59554E" },
            },
            {
              type: "value",
              name: "Simpanan Tak Terjamin (%)",
              nameTextStyle: { fontSize: 10, color: "#B45309" },
              min: 0,
              max: 105,
              splitLine: { show: false },
              axisLabel: { fontSize: 10, color: "#59554E" },
            },
          ]
        : [
            {
              type: "value",
              name: "Skor Kerapuhan (0–100)",
              nameTextStyle: { fontSize: 10, color: "#E3120B" },
              min: 0,
              max: 100,
              splitLine: { lineStyle: { color: "#EDE9E0" } },
              axisLabel: { fontSize: 10, color: "#59554E" },
            },
            {
              type: "value",
              name: "Kontraksi Kredit (%)",
              nameTextStyle: { fontSize: 10, color: "#006BA2" },
              min: -25,
              max: 10,
              splitLine: { show: false },
              axisLabel: { fontSize: 10, color: "#59554E" },
            },
          ],
      series: isTip
        ? [
            {
              name: "Ambang Tipping Penarikan (%)",
              type: "bar",
              barMaxWidth: 28,
              data: globalBenchmarks.map((b) => b.sim.tippingThresholdPct),
              itemStyle: { color: "#146C43" },
            },
            {
              name: "Porsi Simpanan Tak Terjamin (%)",
              type: "line",
              yAxisIndex: 1,
              symbolSize: 8,
              data: globalBenchmarks.map((b) => b.cs.defaultParams.uninsuredDepositPct),
              lineStyle: { color: "#B45309", width: 2.3 },
              itemStyle: { color: "#B45309" },
            },
          ]
        : [
            {
              name: "Skor Kerapuhan Sistemik",
              type: "bar",
              barMaxWidth: 28,
              data: globalBenchmarks.map((b) => b.sim.fragilityScore),
              itemStyle: { color: "#E3120B" },
            },
            {
              name: "Puncak Kontraksi Kredit (%)",
              type: "line",
              yAxisIndex: 1,
              symbolSize: 8,
              data: globalBenchmarks.map((b) => b.sim.peakCreditContractionPct),
              lineStyle: { color: "#006BA2", width: 2.3 },
              itemStyle: { color: "#006BA2" },
            },
          ],
    };
  }, [globalBenchmarks, globalMode]);

  return (
    <section
      id="bank-run-credit-simulator"
      className="scroll-mt-28 rounded-md border border-[#D6D1C7] bg-[#FFFFFF] p-5 md:p-6 space-y-5"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#EDE9E0] pb-4">
        <div className="space-y-1 max-w-3xl">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#59554E]">
            <span>Makro &amp; Kebijakan</span>
            <span aria-hidden="true">·</span>
            <span>Model Ekuilibrium Ganda Diamond–Dybvig &amp; KSSK</span>
            <span aria-hidden="true">·</span>
            <span>{activeCase.periodLabel}</span>
          </div>
          <h2 className="font-serif text-xl md:text-2xl font-bold text-[#121212] text-balance">
            Lab Bank Run Diamond–Dybvig &amp; Transmisi Kredit
          </h2>
          <p className="text-sm text-[#59554E] leading-relaxed">
            Simulasikan kerapuhan transformasi maturitas perbankan, kurva koordinasi
            penarikan dana (<span className="font-mono">c₁</span> vs{" "}
            <span className="font-mono">c₂</span>), kerugian{" "}
            <span className="italic">fire-sale</span> obligasi akibat guncangan suku
            bunga, serta peran penjaminan LPS dan{" "}
            <span className="italic">Lender of Last Resort</span> (PLJP Bank Indonesia).
          </p>
        </div>

        <button
          type="button"
          onClick={handleReset}
          className="inline-flex items-center gap-1.5 rounded-md border border-[#D6D1C7] bg-[#FAF8F5] px-3.5 py-2 text-xs font-medium text-[#121212] transition-colors hover:border-[#121212] whitespace-nowrap shrink-0"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          Reset
        </button>
      </div>

      {/* Tabs & Case Selector */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Tampilan Lab Bank Run Diamond-Dybvig dan Kredit"
          className="flex items-center gap-1 overflow-x-auto rounded-md border border-[#EDE9E0] bg-[#FAF8F5] p-1"
        >
          {(
            [
              { id: "ddlab", label: "Ekuilibrium & Kredit", icon: Activity },
              { id: "sensitivity", label: "Sensitivitas", icon: Sliders },
              { id: "cases", label: "Kasus RI & Global", icon: Globe },
              {
                id: "scenarios",
                label: `Tersimpan (${savedScenarios.length})`,
                icon: Bookmark,
              },
            ] as const
          ).map(({ id, label, icon: Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(id)}
                className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? "bg-[#FFFFFF] text-[#121212] border border-[#D6D1C7]"
                    : "text-[#59554E] border border-transparent hover:text-[#121212]"
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                {label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1 overflow-x-auto">
          {BANK_RUN_CASE_STUDIES.map((cs) => {
            const active = cs.id === selectedCaseId;
            return (
              <button
                key={cs.id}
                type="button"
                onClick={() => handleSelectCase(cs.id)}
                className={`rounded px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 border ${
                  active
                    ? "border-[#121212] bg-[#121212] text-[#FFFFFF]"
                    : "border-[#D6D1C7] bg-[#FAF8F5] text-[#59554E] hover:border-[#121212] hover:text-[#121212]"
                }`}
              >
                {cs.shortLabel}
              </button>
            );
          })}
        </div>
      </div>

      {/* Inline Status Notice */}
      {statusNotice && (
        <div
          role="status"
          className={`flex items-center justify-between gap-3 rounded-md border px-3.5 py-2 text-xs ${
            statusNotice.tone === "warn"
              ? "border-[#B45309]/50 bg-[#FEF7EC] text-[#7A3806]"
              : "border-[#D6D1C7] bg-[#FAF8F5] text-[#121212]"
          }`}
        >
          <span>{statusNotice.text}</span>
          <button
            type="button"
            onClick={() => setStatusNotice(null)}
            className="text-[#59554E] hover:text-[#121212] whitespace-nowrap shrink-0"
          >
            Tutup
          </button>
        </div>
      )}

      {/* 4 KPI Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard
          title="Ambang Tipping Penarikan"
          value={`${result.tippingThresholdPct.toFixed(0)}%`}
          deltaText={
            result.dualEquilibriumExists
              ? "Ekuilibrium ganda ada (rawan panik)"
              : "Bebas bank run koordinasi"
          }
          deltaTone={
            result.tippingThresholdPct >= 70
              ? "positive"
              : result.tippingThresholdPct >= 40
              ? "neutral"
              : "negative"
          }
          meta={[`LPS ${params.depositInsuranceCoveragePct}% · Kecepatan ${params.digitalRunSpeed}x`]}
        />
        <KpiCard
          title="CAR Efektif (Pasca MtM)"
          value={`${result.effectiveCarPct.toFixed(1)}%`}
          deltaText={`Awal ${params.capitalAdequacyPct}% · Rugi obligasi −${result.mtmLossPctAssets.toFixed(1)}%`}
          deltaTone={
            result.effectiveCarPct >= 12
              ? "positive"
              : result.effectiveCarPct >= 6
              ? "neutral"
              : "negative"
          }
          meta={[`Guncangan bunga +${params.rateHikeShockBps} bps`]}
        />
        <KpiCard
          title="Kontraksi Kredit Puncak"
          value={`${result.peakCreditContractionPct >= 0 ? "+" : ""}${result.peakCreditContractionPct.toFixed(1)}%`}
          deltaText={`Dampak PDB riil ${result.peakGdpImpactPct.toFixed(2)}%`}
          deltaTone={
            result.peakCreditContractionPct >= -2
              ? "positive"
              : result.peakCreditContractionPct >= -10
              ? "neutral"
              : "negative"
          }
          meta={[`LCR ${params.liquidityRatioPct}% · LoLR ${params.lolrFacilityPct}%`]}
        />
        <KpiCard
          title="Stabilitas Perbankan"
          value={`${result.fragilityScore.toFixed(0)}/100`}
          deltaText={`Status: ${result.stabilityStatus}`}
          deltaTone={stabilityTone(result.stabilityStatus)}
          meta={[`Tak terjamin: ${params.uninsuredDepositPct}%`]}
        />
      </div>

      {/* TAB 1: DIAMOND-DYBVIG & CREDIT LAB */}
      {activeTab === "ddlab" && (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-12 items-start">
          <div className="xl:col-span-8 space-y-4">
            <ChartContainer
              title={`Kurva Payoff Koordinasi Diamond–Dybvig — ${activeCase.shortLabel}`}
              subtitle="Jika kurva biru (menunggu) jatuh di bawah garis merah (menarik awal), panik menarik dana menjadi rasional bagi seluruh nasabah"
              option={payoffChartOption}
              height={295}
            />
            <ChartContainer
              title="Dinamika Pengurasan Likuiditas, PLJP & Kontraksi Kredit (16 Kuartal)"
              subtitle="Menunjukkan penarikan dana pihak ketiga, injeksi fasilitas Lender of Last Resort, dan transmisi kontraksi kredit ke sektor riil"
              option={crisisChartOption}
              height={280}
            />

            {/* Diagnostic & Save Scenario */}
            <div className="rounded-md border border-[#EDE9E0] bg-[#FAF8F5] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-[#121212]">
                  Diagnosis Solvensi, Likuiditas &amp; Jaring Pengaman
                </span>
                <span
                  className="font-semibold"
                  style={{ color: stabilityColor(result.stabilityStatus) }}
                >
                  {result.stabilityStatus} · Kerapuhan {result.fragilityScore.toFixed(0)}/100
                </span>
              </div>
              <p className="text-sm text-[#121212] leading-relaxed">
                {result.narrativeId}
              </p>
              <p className="text-xs text-[#59554E] leading-relaxed">
                {activeCase.noteId}
              </p>

              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#E6E2DA]">
                <input
                  type="text"
                  value={scenarioName}
                  onChange={(e) => setScenarioName(e.target.value)}
                  placeholder="Nama skenario stres perbankan (maks. 6 tersimpan)..."
                  aria-label="Nama skenario lab bank run"
                  className="min-w-[200px] flex-1 rounded-md border border-[#D6D1C7] bg-[#FFFFFF] px-3 py-1.5 text-xs text-[#121212] placeholder:text-[#787268] focus:border-[#121212] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleSaveScenario}
                  className="inline-flex items-center gap-1.5 rounded-md bg-[#121212] px-4 py-1.5 text-xs font-medium text-[#FFFFFF] transition-colors hover:bg-[#2B2B2B] whitespace-nowrap shrink-0"
                >
                  <Save className="h-3.5 w-3.5" aria-hidden="true" />
                  Simpan Skenario
                </button>
              </div>
            </div>
          </div>

          {/* Control Deck */}
          <div className="xl:col-span-4 rounded-md border border-[#EDE9E0] bg-[#FAF8F5] p-4 space-y-4">
            <div className="space-y-2 border-b border-[#E6E2DA] pb-3">
              <div className="text-xs font-semibold text-[#121212]">
                Preset Stres Tes Cepat
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {BANK_RUN_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleApplyPreset(preset.id)}
                    title={preset.description}
                    className="rounded border border-[#D6D1C7] bg-[#FFFFFF] px-2.5 py-2 text-left text-xs font-medium text-[#121212] transition-colors hover:border-[#006BA2] hover:text-[#006BA2] whitespace-nowrap truncate"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Group 1: Bank Balance Sheet & Rate Shock */}
            <div className="space-y-2.5 border-b border-[#E6E2DA] pb-3">
              <div className="text-xs font-semibold text-[#121212]">
                1. Neraca Bank &amp; Guncangan Bunga
              </div>
              <SliderControl
                id="bnk-lcr"
                label="Rasio Likuiditas (LCR)"
                valueDisplay={`${params.liquidityRatioPct}%`}
                min={10}
                max={160}
                step={5}
                value={params.liquidityRatioPct}
                onChange={(v) => setParams((p) => ({ ...p, liquidityRatioPct: v }))}
                hint="Standar Basel III minimal 100%"
              />
              <SliderControl
                id="bnk-car"
                label="Rasio Modal Inti (CAR Awal)"
                valueDisplay={`${params.capitalAdequacyPct}%`}
                min={6}
                max={30}
                step={1}
                value={params.capitalAdequacyPct}
                onChange={(v) => setParams((p) => ({ ...p, capitalAdequacyPct: v }))}
              />
              <SliderControl
                id="bnk-rate"
                label="Guncangan Suku Bunga (Δr)"
                valueDisplay={`+${params.rateHikeShockBps} bps`}
                min={0}
                max={500}
                step={25}
                value={params.rateHikeShockBps}
                onChange={(v) => setParams((p) => ({ ...p, rateHikeShockBps: v }))}
                hint="Menimbulkan rugi mark-to-market obligasi"
              />
            </div>

            {/* Group 2: Depositors & Panic Speed */}
            <div className="space-y-2.5 border-b border-[#E6E2DA] pb-3">
              <div className="text-xs font-semibold text-[#121212]">
                2. Struktur Nasabah &amp; Fire-Sale
              </div>
              <SliderControl
                id="bnk-uninsured"
                label="Simpanan Tak Terjamin (Uninsured)"
                valueDisplay={`${params.uninsuredDepositPct}%`}
                min={5}
                max={95}
                step={5}
                value={params.uninsuredDepositPct}
                onChange={(v) =>
                  setParams((p) => ({ ...p, uninsuredDepositPct: v }))
                }
              />
              <SliderControl
                id="bnk-speed"
                label="Kecepatan Penarikan Digital"
                valueDisplay={`${params.digitalRunSpeed.toFixed(1)}x`}
                min={10}
                max={50}
                step={2}
                value={Math.round(params.digitalRunSpeed * 10)}
                onChange={(v) =>
                  setParams((p) => ({ ...p, digitalRunSpeed: v / 10 }))
                }
              />
              <SliderControl
                id="bnk-firesale"
                label="Diskon Fire-Sale Aset"
                valueDisplay={`${params.fireSaleDiscountPct}%`}
                min={5}
                max={55}
                step={2}
                value={params.fireSaleDiscountPct}
                onChange={(v) =>
                  setParams((p) => ({ ...p, fireSaleDiscountPct: v }))
                }
              />
              <SliderControl
                id="bnk-lambda"
                label="Nasabah Tak Sabar Alami (λ)"
                valueDisplay={`${params.impatientSharePct}%`}
                min={5}
                max={40}
                step={1}
                value={params.impatientSharePct}
                onChange={(v) => setParams((p) => ({ ...p, impatientSharePct: v }))}
              />
            </div>

            {/* Group 3: LPS & LoLR Safety Net */}
            <div className="space-y-2.5">
              <div className="text-xs font-semibold text-[#121212]">
                3. Jaring Pengaman LPS &amp; Bank Sentral
              </div>
              <SliderControl
                id="bnk-lps"
                label="Cakupan Penjaminan LPS"
                valueDisplay={`${params.depositInsuranceCoveragePct}%`}
                min={0}
                max={100}
                step={5}
                value={params.depositInsuranceCoveragePct}
                onChange={(v) =>
                  setParams((p) => ({ ...p, depositInsuranceCoveragePct: v }))
                }
              />
              <SliderControl
                id="bnk-lolr"
                label="Plafon Lender of Last Resort (PLJP)"
                valueDisplay={`${params.lolrFacilityPct}%`}
                min={0}
                max={60}
                step={5}
                value={params.lolrFacilityPct}
                onChange={(v) => setParams((p) => ({ ...p, lolrFacilityPct: v }))}
              />
              <SliderControl
                id="bnk-mult"
                label="Pengganda Kredit ke Sektor Riil"
                valueDisplay={`${params.creditRealMultiplier.toFixed(2)}x`}
                min={30}
                max={180}
                step={10}
                value={Math.round(params.creditRealMultiplier * 100)}
                onChange={(v) =>
                  setParams((p) => ({ ...p, creditRealMultiplier: v / 100 }))
                }
              />
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: SENSITIVITY */}
      {activeTab === "sensitivity" && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#121212]">
                  Matriks 1: Rasio LCR × Simpanan Tak Terjamin
                </span>
                <div className="inline-flex rounded border border-[#D6D1C7] bg-[#FAF8F5] p-0.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setLcrMetric("tipping")}
                    className={`rounded px-2 py-0.5 whitespace-nowrap ${
                      lcrMetric === "tipping"
                        ? "bg-[#121212] text-white"
                        : "text-[#59554E]"
                    }`}
                  >
                    Ambang Tipping
                  </button>
                  <button
                    type="button"
                    onClick={() => setLcrMetric("fragility")}
                    className={`rounded px-2 py-0.5 whitespace-nowrap ${
                      lcrMetric === "fragility"
                        ? "bg-[#121212] text-white"
                        : "text-[#59554E]"
                    }`}
                  >
                    Kerapuhan
                  </button>
                </div>
              </div>
              <ChartContainer
                title="Peta Ketahanan Likuiditas terhadap Penarikan Korporasi"
                subtitle="Konsentrasi simpanan tak terjamin di kanan atas memicu zona bank run cepat bila LCR rendah"
                option={lcrHeatmapOption}
                height={300}
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#121212]">
                  Matriks 2: Guncangan Bunga × Diskon Fire-Sale
                </span>
                <div className="inline-flex rounded border border-[#D6D1C7] bg-[#FAF8F5] p-0.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setRateMetric("car")}
                    className={`rounded px-2 py-0.5 whitespace-nowrap ${
                      rateMetric === "car"
                        ? "bg-[#121212] text-white"
                        : "text-[#59554E]"
                    }`}
                  >
                    CAR Efektif
                  </button>
                  <button
                    type="button"
                    onClick={() => setRateMetric("credit")}
                    className={`rounded px-2 py-0.5 whitespace-nowrap ${
                      rateMetric === "credit"
                        ? "bg-[#121212] text-white"
                        : "text-[#59554E]"
                    }`}
                  >
                    Kredit Riil
                  </button>
                </div>
              </div>
              <ChartContainer
                title="Erosi Modal Obligasi & Spiral Likuidasi Paksa"
                subtitle="Kenaikan suku bunga menggerus CAR sementara diskon fire-sale memperdalam kontraksi kredit"
                option={rateHeatmapOption}
                height={300}
              />
            </div>
          </div>

          <ChartContainer
            title="Efektivitas Jaring Pengaman Keuangan: Cakupan LPS & PLJP (0%–100%)"
            subtitle="Kredibilitas penjaminan & likuiditas darurat menggeser ambang tipping hingga meniadakan ekuilibrium panik"
            option={safetyChartOption}
            height={260}
          />

          <div className="overflow-x-auto rounded-md border border-[#EDE9E0]">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#FAF8F5] text-[#59554E] border-b border-[#EDE9E0]">
                <tr>
                  <th className="px-3.5 py-2.5 font-medium">Kredibilitas LPS &amp; LoLR</th>
                  <th className="px-3.5 py-2.5 font-medium text-right">Ambang Tipping</th>
                  <th className="px-3.5 py-2.5 font-medium text-right">Skor Kerapuhan</th>
                  <th className="px-3.5 py-2.5 font-medium text-right">CAR Efektif</th>
                  <th className="px-3.5 py-2.5 font-medium text-right">Kontraksi Kredit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDE9E0] font-mono tabular-nums">
                {safetySweep.map((row) => (
                  <tr key={row.safetyNetCoveragePct} className="hover:bg-[#FAF8F5]/70">
                    <td className="px-3.5 py-2 text-[#121212] font-medium">
                      {row.safetyNetCoveragePct}%
                    </td>
                    <td className="px-3.5 py-2 text-right text-[#146C43]">
                      {row.tippingThresholdPct.toFixed(0)}%
                    </td>
                    <td className="px-3.5 py-2 text-right text-[#E3120B]">
                      {row.fragilityScore.toFixed(0)}/100
                    </td>
                    <td className="px-3.5 py-2 text-right text-[#006BA2]">
                      {row.effectiveCarPct.toFixed(1)}%
                    </td>
                    <td className="px-3.5 py-2 text-right text-[#B45309]">
                      {row.peakCreditContractionPct >= 0 ? "+" : ""}
                      {row.peakCreditContractionPct.toFixed(1)}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: INDONESIA & GLOBAL CASE STUDIES */}
      {activeTab === "cases" && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#121212]">
              Perbandingan Krisis Perbankan Indonesia &amp; Episode Global
            </span>
            <div className="inline-flex rounded border border-[#D6D1C7] bg-[#FAF8F5] p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setGlobalMode("tipping_uninsured")}
                className={`rounded px-3 py-1 whitespace-nowrap ${
                  globalMode === "tipping_uninsured"
                    ? "bg-[#121212] text-white"
                    : "text-[#59554E]"
                }`}
              >
                Tipping &amp; Tak Terjamin
              </button>
              <button
                type="button"
                onClick={() => setGlobalMode("fragility_credit")}
                className={`rounded px-3 py-1 whitespace-nowrap ${
                  globalMode === "fragility_credit"
                    ? "bg-[#121212] text-white"
                    : "text-[#59554E]"
                }`}
              >
                Kerapuhan &amp; Kredit
              </button>
            </div>
          </div>

          <ChartContainer
            title={
              globalMode === "tipping_uninsured"
                ? "Ambang Tipping Bank Run vs Simpanan Tak Terjamin Lintas Episode"
                : "Skor Kerapuhan Sistemik & Puncak Kontraksi Kredit Sektor Riil"
            }
            subtitle="Membandingkan arsitektur stabilitas RI modern terhadap krisis 1998, Century 2008, SVB 2023, Credit Suisse, dan Northern Rock"
            option={globalChartOption}
            height={290}
          />

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {globalBenchmarks.map(({ cs, sim }) => (
              <article
                key={cs.id}
                className="flex flex-col justify-between rounded-md border border-[#D6D1C7] bg-[#FAF8F5] p-4 space-y-3"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs text-[#59554E]">
                    <span>{cs.categoryTag}</span>
                    <span
                      className="font-semibold shrink-0"
                      style={{ color: stabilityColor(sim.stabilityStatus) }}
                    >
                      {sim.stabilityStatus}
                    </span>
                  </div>
                  <div>
                    <h3 className="font-serif text-base font-bold text-[#121212]">
                      {cs.episode}
                    </h3>
                    <div className="text-xs text-[#59554E]">{cs.subtitleId}</div>
                  </div>
                  <p className="text-xs text-[#4A4640] leading-relaxed">
                    {cs.keyLessonId}
                  </p>
                </div>

                <div className="space-y-3 pt-2 border-t border-[#E6E2DA]">
                  <div className="grid grid-cols-3 gap-2 font-mono text-[11px] tabular-nums">
                    <div>
                      <div className="text-[#59554E] font-sans">Tipping</div>
                      <div className="font-semibold text-[#146C43]">
                        {sim.tippingThresholdPct.toFixed(0)}%
                      </div>
                    </div>
                    <div>
                      <div className="text-[#59554E] font-sans">CAR Efektif</div>
                      <div className="font-semibold text-[#006BA2]">
                        {sim.effectiveCarPct.toFixed(1)}%
                      </div>
                    </div>
                    <div>
                      <div className="text-[#59554E] font-sans">Kredit</div>
                      <div className="font-semibold text-[#E3120B]">
                        {sim.peakCreditContractionPct >= 0 ? "+" : ""}
                        {sim.peakCreditContractionPct.toFixed(1)}%
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleLoadCase(cs)}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-[#121212] bg-[#FFFFFF] px-3 py-2 text-xs font-medium text-[#121212] transition-colors hover:bg-[#121212] hover:text-[#FFFFFF]"
                  >
                    <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />
                    Muat ke Lab
                  </button>
                </div>
              </article>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: SAVED SCENARIOS */}
      {activeTab === "scenarios" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-[#59554E]">
              Simpan hingga 6 skenario stres likuiditas bank untuk membandingkan ambang
              tipping, CAR pasca-guncangan bunga, dan kontraksi kredit sektor riil.
            </p>
            {savedScenarios.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setSavedScenarios(clearBankRunScenarios());
                  setStatusNotice({
                    text: "Seluruh skenario tersimpan telah dihapus.",
                    tone: "info",
                  });
                }}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#D6D1C7] px-3 py-1.5 text-xs text-[#E3120B] hover:border-[#E3120B] whitespace-nowrap shrink-0"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                Hapus Semua
              </button>
            )}
          </div>

          {savedScenarios.length === 0 ? (
            <div className="rounded-md border border-[#EDE9E0] bg-[#FAF8F5] px-6 py-10 text-center space-y-2">
              <p className="text-sm font-medium text-[#121212]">
                Belum ada skenario tersimpan
              </p>
              <p className="text-xs text-[#59554E]">
                Atur parameter neraca dan LPS pada tab Ekuilibrium &amp; Kredit lalu beri
                nama dan klik Simpan Skenario.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-md border border-[#EDE9E0]">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#FAF8F5] text-[#59554E] border-b border-[#EDE9E0]">
                  <tr>
                    <th className="px-3.5 py-2.5 font-medium">Nama Skenario</th>
                    <th className="px-3.5 py-2.5 font-medium">Episode &amp; Parameter</th>
                    <th className="px-3.5 py-2.5 font-medium text-right">Tipping</th>
                    <th className="px-3.5 py-2.5 font-medium text-right">CAR Efektif</th>
                    <th className="px-3.5 py-2.5 font-medium text-right">Kredit Riil</th>
                    <th className="px-3.5 py-2.5 font-medium text-right">Status</th>
                    <th className="px-3.5 py-2.5 font-medium text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDE9E0]">
                  {savedScenarios.map((sc) => (
                    <tr key={sc.id} className="hover:bg-[#FAF8F5]/70">
                      <td className="px-3.5 py-2.5">
                        <div className="font-medium text-[#121212]">{sc.name}</div>
                        <div className="text-[11px] text-[#59554E]">{sc.createdAt}</div>
                      </td>
                      <td className="px-3.5 py-2.5 text-[#59554E]">
                        {sc.episodeLabel} · LCR {sc.params.liquidityRatioPct}% · LPS{" "}
                        {sc.params.depositInsuranceCoveragePct}%
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-[#146C43]">
                        {sc.tippingThresholdPct.toFixed(0)}%
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-[#006BA2]">
                        {sc.effectiveCarPct.toFixed(1)}%
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-[#E3120B]">
                        {sc.peakCreditContractionPct >= 0 ? "+" : ""}
                        {sc.peakCreditContractionPct.toFixed(1)}%
                      </td>
                      <td
                        className="px-3.5 py-2.5 text-right font-semibold"
                        style={{ color: stabilityColor(sc.stabilityStatus) }}
                      >
                        {sc.stabilityStatus}
                      </td>
                      <td className="px-3.5 py-2.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleLoadScenario(sc)}
                            className="text-[#006BA2] hover:underline font-medium"
                          >
                            Muat
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setSavedScenarios(deleteBankRunScenario(sc.id))
                            }
                            aria-label={`Hapus skenario ${sc.name}`}
                            className="text-[#59554E] hover:text-[#E3120B]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

interface SliderControlProps {
  id: string;
  label: string;
  valueDisplay: string;
  min: number;
  max: number;
  step: number;
  value: number;
  hint?: string;
  onChange: (value: number) => void;
}

function SliderControl({
  id,
  label,
  valueDisplay,
  min,
  max,
  step,
  value,
  hint,
  onChange,
}: SliderControlProps) {
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-2 text-xs">
        <label htmlFor={id} className="font-medium text-[#121212]">
          {label}
        </label>
        <span className="font-mono tabular-nums font-semibold text-[#121212]">
          {valueDisplay}
        </span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-[#006BA2] cursor-pointer"
      />
      {hint && <div className="text-[11px] text-[#59554E]">{hint}</div>}
    </div>
  );
}
