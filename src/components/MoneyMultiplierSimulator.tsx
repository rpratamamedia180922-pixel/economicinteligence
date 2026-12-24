import { useMemo, useState } from "react";
import * as echarts from "echarts";
import {
  Activity,
  Bookmark,
  Globe,
  Landmark,
  RotateCcw,
  Save,
  Scale,
  Shuffle,
  Sliders,
  Trash2,
  TrendingUp,
} from "lucide-react";
import { ChartContainer, TERMINAL_CHART_BASE } from "./ChartContainer";
import { KpiCard } from "./UiPrimitives";
import {
  DEFAULT_LIQUIDITY_TRAP_PARAMS,
  DEFAULT_MONEY_PARAMS,
  DEFAULT_RATIONAL_PHILLIPS_PARAMS,
  LIQUIDITY_TRAP_PRESETS,
  LiquidityTrapParams,
  MONETARY_CASE_STUDIES,
  MONETARY_PRESETS,
  MonetaryCaseStudy,
  MoneyMultiplierParams,
  PhillipsExpectationMode,
  RATIONAL_PHILLIPS_PRESETS,
  RationalPhillipsParams,
  SavedMonetaryScenario,
  buildDrainSweep,
  buildOmoSweep,
  buildReserveSweep,
  clearMonetaryScenarios,
  deleteMonetaryScenario,
  loadSavedMonetaryScenarios,
  runLiquidityTrapSimulation,
  runMoneyMultiplierSimulation,
  runRationalPhillipsSimulation,
  saveMonetaryScenario,
} from "../engines/moneyMultiplierEngine";

type MonetaryTab =
  | "model"
  | "market"
  | "phillips"
  | "liquidity_trap"
  | "sensitivity"
  | "cases"
  | "scenarios";
type CaseCompareMode = "multiplier_supply" | "reserves_drain";

function fmtNum(v: number, digits = 1): string {
  return v.toLocaleString("id-ID", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

function fmtSignedT(v: number): string {
  const sign = v > 0 ? "+" : v < 0 ? "−" : "";
  return `${sign}Rp ${fmtNum(Math.abs(v))} T`;
}

interface SliderSpec {
  key: keyof MoneyMultiplierParams;
  label: string;
  min: number;
  max: number;
  step: number;
  unit: string;
  hint: string;
}

const SLIDER_GROUPS: Array<{ title: string; items: SliderSpec[] }> = [
  {
    title: "Operasi Pasar Terbuka & Uang Primer",
    items: [
      {
        key: "baseMoneyTrilIdr",
        label: "Uang Primer Awal (M0)",
        min: 800,
        max: 2400,
        step: 20,
        unit: "T Rp",
        hint: "Uang kartal plus total cadangan perbankan awal.",
      },
      {
        key: "omoInjectionTrilIdr",
        label: "Operasi Pasar Terbuka (OMO)",
        min: -400,
        max: 400,
        step: 20,
        unit: "T Rp",
        hint: "Positif: beli SBN (ekspansi). Negatif: terbitkan SRBI (serapan).",
      },
      {
        key: "policyRatePct",
        label: "Suku Bunga Kebijakan (BI-Rate)",
        min: 1.0,
        max: 12.0,
        step: 0.25,
        unit: "%",
        hint: "Jangkar koridor suku bunga pasar uang (±75 bps).",
      },
    ],
  },
  {
    title: "Giro Wajib Minimum & Kebocoran",
    items: [
      {
        key: "requiredReservePct",
        label: "GWM Giro Rupiah (r)",
        min: 1,
        max: 20,
        step: 0.5,
        unit: "%",
        hint: "Cadangan wajib bank terhadap giro masyarakat.",
      },
      {
        key: "currencyDrainPct",
        label: "Rasio Uang Kartal (c = C/D)",
        min: 5,
        max: 60,
        step: 1,
        unit: "%",
        hint: "Kebocoran tunai masyarakat keluar dari sistem bank.",
      },
      {
        key: "excessReservePct",
        label: "Cadangan Berlebih Bank (e = ER/D)",
        min: 0,
        max: 35,
        step: 1,
        unit: "%",
        hint: "Likuiditas yang sengaja ditahan bank di bank sentral.",
      },
    ],
  },
  {
    title: "Uang Luas (M2) & Permintaan Uang",
    items: [
      {
        key: "timeDepositRatioPct",
        label: "Rasio Simpanan & Deposito (t = T/D)",
        min: 20,
        max: 250,
        step: 5,
        unit: "%",
        hint: "Proporsi tabungan & deposito berjangka terhadap giro.",
      },
      {
        key: "timeDepositReservePct",
        label: "GWM Simpanan Berjangka (r_t)",
        min: 0,
        max: 15,
        step: 0.5,
        unit: "%",
        hint: "Cadangan wajib atas dana tabungan dan deposito.",
      },
      {
        key: "moneyDemandShiftPct",
        label: "Pergeseran Permintaan Uang (Md)",
        min: -30,
        max: 30,
        step: 2,
        unit: "%",
        hint: "Positif: aktivitas PDB/inflasi mendorong kebutuhan uang.",
      },
    ],
  },
];

function stanceColor(stance: "Ekspansif" | "Netral" | "Kontraktif"): string {
  if (stance === "Ekspansif") return "#146C43";
  if (stance === "Kontraktif") return "#E3120B";
  return "#006BA2";
}

export function MoneyMultiplierSimulator() {
  const [activeTab, setActiveTab] = useState<MonetaryTab>("model");
  const [selectedCaseId, setSelectedCaseId] = useState<string>(
    MONETARY_CASE_STUDIES[0].id
  );
  const [params, setParams] = useState<MoneyMultiplierParams>({
    ...DEFAULT_MONEY_PARAMS,
  });
  const [phillipsParams, setPhillipsParams] = useState<RationalPhillipsParams>({
    ...DEFAULT_RATIONAL_PHILLIPS_PARAMS,
  });
  const [trapParams, setTrapParams] = useState<LiquidityTrapParams>({
    ...DEFAULT_LIQUIDITY_TRAP_PARAMS,
  });
  const [caseCompareMode, setCaseCompareMode] =
    useState<CaseCompareMode>("multiplier_supply");
  const [savedScenarios, setSavedScenarios] = useState<SavedMonetaryScenario[]>(
    () => loadSavedMonetaryScenarios()
  );
  const [scenarioName, setScenarioName] = useState<string>("");
  const [statusNotice, setStatusNotice] = useState<{
    text: string;
    tone: "info" | "warn";
  } | null>(null);

  const activeCase =
    MONETARY_CASE_STUDIES.find((c) => c.id === selectedCaseId) ??
    MONETARY_CASE_STUDIES[0];

  const result = useMemo(
    () => runMoneyMultiplierSimulation(params),
    [params]
  );

  const phillipsResult = useMemo(
    () => runRationalPhillipsSimulation(params, phillipsParams),
    [params, phillipsParams]
  );

  const trapResult = useMemo(
    () => runLiquidityTrapSimulation(params, trapParams),
    [params, trapParams]
  );

  const reserveSweep = useMemo(
    () => (activeTab === "sensitivity" ? buildReserveSweep(params) : []),
    [activeTab, params]
  );
  const drainSweep = useMemo(
    () => (activeTab === "sensitivity" ? buildDrainSweep(params) : []),
    [activeTab, params]
  );
  const omoSweep = useMemo(
    () => (activeTab === "sensitivity" ? buildOmoSweep(params) : []),
    [activeTab, params]
  );

  const benchmarkResults = useMemo(
    () =>
      MONETARY_CASE_STUDIES.map((cs) => ({
        cs,
        sim: runMoneyMultiplierSimulation(cs.defaultParams),
      })),
    []
  );

  const handleSelectCase = (id: string) => {
    const next = MONETARY_CASE_STUDIES.find((c) => c.id === id);
    if (!next) return;
    setSelectedCaseId(id);
    setParams({ ...next.defaultParams });
    setStatusNotice({
      text: `Studi kasus "${next.shortLabel}" dimuat (${next.categoryTag}).`,
      tone: "info",
    });
  };

  const handleApplyPreset = (presetId: string) => {
    const preset = MONETARY_PRESETS.find((pr) => pr.id === presetId);
    if (!preset) return;
    setParams({ ...preset.params });
    setStatusNotice({
      text: `Prasetel "${preset.label}" diterapkan.`,
      tone: "info",
    });
  };

  const handleReset = () => {
    setSelectedCaseId(MONETARY_CASE_STUDIES[0].id);
    setParams({ ...DEFAULT_MONEY_PARAMS });
    setStatusNotice({
      text: "Parameter dikembalikan ke kondisi normal Bank Indonesia.",
      tone: "info",
    });
  };

  const handleLoadCase = (cs: MonetaryCaseStudy) => {
    setSelectedCaseId(cs.id);
    setParams({ ...cs.defaultParams });
    setActiveTab("model");
    setStatusNotice({
      text: `Studi kasus "${cs.episode}" dimuat ke panggung simulasi.`,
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
    const next = saveMonetaryScenario(trimmed, activeCase, params, result);
    setSavedScenarios(next);
    setScenarioName("");
    setStatusNotice({
      text: `Skenario "${trimmed}" tersimpan (${next.length}/6 slot).`,
      tone: "info",
    });
  };

  const handleDeleteScenario = (id: string) => {
    setSavedScenarios(deleteMonetaryScenario(id));
    setStatusNotice({
      text: "Skenario dihapus dari penyimpanan lokal.",
      tone: "info",
    });
  };

  const handleClearScenarios = () => {
    setSavedScenarios(clearMonetaryScenarios());
    setStatusNotice({
      text: "Seluruh skenario tersimpan telah dibersihkan.",
      tone: "info",
    });
  };

  // Chart 1: 10-Round Deposit & Credit Expansion Ladder
  const roundsOption = useMemo<echarts.EChartsOption>(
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
      grid: { left: 52, right: 52, top: 38, bottom: 28 },
      xAxis: {
        type: "category",
        data: result.rounds.map((r) => `P${r.round}`),
        axisLabel: { color: "#121212", fontSize: 10, fontWeight: 600 },
      },
      yAxis: [
        {
          type: "value",
          name: "Per Putaran (T)",
          axisLabel: { color: "#59554E", fontSize: 10 },
          splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
        },
        {
          type: "value",
          name: "Akumulasi M1 (T)",
          axisLabel: { color: "#59554E", fontSize: 10 },
          splitLine: { show: false },
        },
      ],
      series: [
        {
          name: "Deposito Baru",
          type: "bar",
          barMaxWidth: 22,
          data: result.rounds.map((r) => r.newDepositTrilIdr),
          itemStyle: { color: "#006BA2" },
        },
        {
          name: "Kredit Baru",
          type: "bar",
          barMaxWidth: 22,
          data: result.rounds.map((r) => r.newLoanTrilIdr),
          itemStyle: { color: "#146C43" },
        },
        {
          name: "Akumulasi Uang Beredar (M1)",
          type: "line",
          yAxisIndex: 1,
          smooth: true,
          data: result.rounds.map((r) => r.cumulativeM1TrilIdr),
          lineStyle: { color: "#B45309", width: 2.3 },
          itemStyle: { color: "#B45309" },
          markLine: {
            symbol: "none",
            silent: true,
            data: [
              {
                yAxis: result.roundLimitM1TrilIdr,
                lineStyle: { color: "#E3120B", type: "dashed", width: 1.5 },
                label: {
                  show: true,
                  position: "insideEndTop",
                  formatter: `Limit M1: Rp ${fmtNum(result.roundLimitM1TrilIdr)} T`,
                  color: "#E3120B",
                  fontSize: 10,
                },
              },
            ],
          },
        },
      ],
    }),
    [result.rounds, result.roundLimitM1TrilIdr]
  );

  // Chart 2: Money Supply Composition (M0 -> M1 -> M2)
  const moneyCompositionOption = useMemo<echarts.EChartsOption>(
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
      grid: { left: 56, right: 20, top: 36, bottom: 28 },
      xAxis: {
        type: "category",
        data: ["Uang Primer (M0)", "Uang Sempit (M1)", "Uang Luas (M2)"],
        axisLabel: { color: "#121212", fontSize: 11, fontWeight: 600 },
      },
      yAxis: {
        type: "value",
        name: "T Rp",
        axisLabel: { color: "#59554E", fontSize: 10 },
        splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
      },
      series: [
        {
          name: "Uang Kartal (C)",
          type: "bar",
          stack: "m",
          barMaxWidth: 48,
          data: [result.currencyTrilIdr, result.currencyTrilIdr, result.currencyTrilIdr],
          itemStyle: { color: "#B45309" },
        },
        {
          name: "GWM + Cadangan Berlebih",
          type: "bar",
          stack: "m",
          barMaxWidth: 48,
          data: [result.requiredReservesTrilIdr + result.excessReservesTrilIdr, 0, 0],
          itemStyle: { color: "#146C43" },
        },
        {
          name: "Giro / Demand Deposits (D)",
          type: "bar",
          stack: "m",
          barMaxWidth: 48,
          data: [0, result.demandDepositsTrilIdr, result.demandDepositsTrilIdr],
          itemStyle: { color: "#006BA2" },
        },
        {
          name: "Tabungan & Deposito (T)",
          type: "bar",
          stack: "m",
          barMaxWidth: 48,
          data: [0, 0, result.timeDepositsTrilIdr],
          itemStyle: { color: "#38BDF8" },
        },
      ],
    }),
    [result]
  );

  // Chart 3: Money Market Equilibrium (Ms vertical vs Md downward + BI corridor)
  const moneyMarketOption = useMemo<echarts.EChartsOption>(() => {
    const baselineM1 =
      result.m1TrilIdr - result.deltaM1FromOmoTrilIdr;
    const maxRate = Math.max(
      10,
      Math.ceil(Math.max(result.corridorCeilingPct + 2, params.policyRatePct + 2.5))
    );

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
      grid: { left: 52, right: 24, top: 40, bottom: 40 },
      xAxis: {
        type: "value",
        name: "Jumlah Uang M1 (T Rp)",
        nameLocation: "middle",
        nameGap: 25,
        min: result.moneyMarketCurves[0]?.mTrilIdr ?? 0,
        max: result.moneyMarketMaxX,
        nameTextStyle: { color: "#59554E", fontSize: 11 },
        axisLabel: { color: "#59554E", fontSize: 10 },
        splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
      },
      yAxis: {
        type: "value",
        name: "Suku Bunga (%)",
        min: 0,
        max: maxRate,
        nameTextStyle: { color: "#59554E", fontSize: 10 },
        axisLabel: { color: "#59554E", fontSize: 10, formatter: "{value}%" },
        splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
      },
      series: [
        {
          name: "Permintaan Uang Aktif (Md)",
          type: "line",
          showSymbol: false,
          z: 3,
          data: result.moneyMarketCurves.map((pt) => [pt.mTrilIdr, pt.demandRatePct]),
          lineStyle: { color: "#006BA2", width: 2.4 },
          itemStyle: { color: "#006BA2" },
        },
        {
          name: "Permintaan Uang Awal (Md₀)",
          type: "line",
          showSymbol: false,
          z: 2,
          data: result.moneyMarketCurves.map((pt) => [pt.mTrilIdr, pt.baseDemandRatePct]),
          lineStyle: { color: "#9CA3AF", width: 1.6, type: "dashed" },
          itemStyle: { color: "#9CA3AF" },
        },
        {
          name: "Penawaran Uang (Ms Aktif)",
          type: "line",
          showSymbol: false,
          z: 4,
          data: [
            [result.m1TrilIdr, 0],
            [result.m1TrilIdr, maxRate],
          ],
          lineStyle: { color: "#146C43", width: 2.4 },
          itemStyle: { color: "#146C43" },
          markLine: {
            symbol: "none",
            silent: true,
            data: [
              {
                yAxis: result.corridorCeilingPct,
                lineStyle: { color: "#E3120B", type: "dotted", width: 1.4 },
                label: {
                  show: true,
                  position: "insideEndTop",
                  formatter: `LF ${fmtNum(result.corridorCeilingPct, 2)}%`,
                  color: "#E3120B",
                  fontSize: 10,
                },
              },
              {
                yAxis: result.corridorFloorPct,
                lineStyle: { color: "#B45309", type: "dotted", width: 1.4 },
                label: {
                  show: true,
                  position: "insideEndBottom",
                  formatter: `DF ${fmtNum(result.corridorFloorPct, 2)}%`,
                  color: "#B45309",
                  fontSize: 10,
                },
              },
            ],
          },
        },
        {
          name: "Penawaran Awal (Ms₀)",
          type: "line",
          showSymbol: false,
          z: 2,
          data: [
            [baselineM1, 0],
            [baselineM1, maxRate],
          ],
          lineStyle: { color: "#6E685E", width: 1.4, type: "dashed" },
          itemStyle: { color: "#6E685E" },
        },
        {
          name: "Ekuilibrium Pasar Uang",
          type: "scatter",
          z: 6,
          symbolSize: 11,
          data: [[result.m1TrilIdr, result.interbankRatePct]],
          itemStyle: { color: "#E3120B" },
        },
      ],
    };
  }, [result, params.policyRatePct]);

  // Chart 4: Reserve Requirement (GWM) Sweep
  const reserveSweepOption = useMemo<echarts.EChartsOption>(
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
      grid: { left: 48, right: 48, top: 36, bottom: 28 },
      xAxis: {
        type: "category",
        data: reserveSweep.map((d) => `${d.requiredReservePct}%`),
        axisLabel: { color: "#59554E", fontSize: 10 },
      },
      yAxis: [
        {
          type: "value",
          name: "Multiplier (×)",
          axisLabel: { color: "#59554E", fontSize: 10 },
          splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
        },
        {
          type: "value",
          name: "M2 (T Rp)",
          axisLabel: { color: "#59554E", fontSize: 10 },
          splitLine: { show: false },
        },
      ],
      series: [
        {
          name: "Multiplier M1 (m₁)",
          type: "line",
          smooth: true,
          data: reserveSweep.map((d) => d.m1Multiplier),
          lineStyle: { color: "#006BA2", width: 2.2 },
          itemStyle: { color: "#006BA2" },
        },
        {
          name: "Multiplier M2 (m₂)",
          type: "line",
          smooth: true,
          data: reserveSweep.map((d) => d.m2Multiplier),
          lineStyle: { color: "#146C43", width: 2.2 },
          itemStyle: { color: "#146C43" },
        },
        {
          name: "Uang Luas M2 (T Rp)",
          type: "bar",
          yAxisIndex: 1,
          barMaxWidth: 20,
          data: reserveSweep.map((d) => d.m2TrilIdr),
          itemStyle: { color: "rgba(180, 83, 9, 0.25)" },
        },
      ],
    }),
    [reserveSweep]
  );

  // Chart 5: Currency Drain & Excess Reserve Sweep
  const drainSweepOption = useMemo<echarts.EChartsOption>(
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
      grid: { left: 48, right: 20, top: 36, bottom: 28 },
      xAxis: {
        type: "category",
        data: drainSweep.map((d) => `${d.ratioPct}%`),
        axisLabel: { color: "#59554E", fontSize: 10 },
      },
      yAxis: {
        type: "value",
        name: "Multiplier m₁",
        axisLabel: { color: "#59554E", fontSize: 10 },
        splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
      },
      series: [
        {
          name: "Pengaruh Kebocoran Kartal (c)",
          type: "line",
          smooth: true,
          data: drainSweep.map((d) => d.m1ByCurrencyDrain),
          lineStyle: { color: "#B45309", width: 2.3 },
          itemStyle: { color: "#B45309" },
        },
        {
          name: "Pengaruh Cadangan Berlebih (e)",
          type: "line",
          smooth: true,
          data: drainSweep.map((d) => d.m1ByExcessReserve),
          lineStyle: { color: "#E3120B", width: 2.2, type: "dashed" },
          itemStyle: { color: "#E3120B" },
        },
      ],
    }),
    [drainSweep]
  );

  // Chart 6: OMO Sweep
  const omoSweepOption = useMemo<echarts.EChartsOption>(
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
      grid: { left: 52, right: 48, top: 36, bottom: 28 },
      xAxis: {
        type: "category",
        data: omoSweep.map((d) => `${d.omoInjectionTrilIdr > 0 ? "+" : ""}${d.omoInjectionTrilIdr}`),
        axisLabel: { color: "#59554E", fontSize: 10 },
      },
      yAxis: [
        {
          type: "value",
          name: "M1 / M2 (T)",
          axisLabel: { color: "#59554E", fontSize: 10 },
          splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
        },
        {
          type: "value",
          name: "PUAB (%)",
          axisLabel: { color: "#59554E", fontSize: 10, formatter: "{value}%" },
          splitLine: { show: false },
        },
      ],
      series: [
        {
          name: "Uang Beredar M1",
          type: "line",
          data: omoSweep.map((d) => d.m1TrilIdr),
          lineStyle: { color: "#006BA2", width: 2.2 },
          itemStyle: { color: "#006BA2" },
        },
        {
          name: "Uang Luas M2",
          type: "bar",
          barMaxWidth: 20,
          data: omoSweep.map((d) => d.m2TrilIdr),
          itemStyle: { color: "rgba(20, 108, 67, 0.28)" },
        },
        {
          name: "Suku Bunga Pasar Uang",
          type: "line",
          yAxisIndex: 1,
          data: omoSweep.map((d) => d.interbankRatePct),
          lineStyle: { color: "#E3120B", width: 2, type: "dashed" },
          itemStyle: { color: "#E3120B" },
        },
      ],
    }),
    [omoSweep]
  );

  // Chart 7: Case Studies Benchmark
  const benchmarkOption = useMemo<echarts.EChartsOption>(() => {
    const labels = benchmarkResults.map((b) => b.cs.shortLabel);
    if (caseCompareMode === "multiplier_supply") {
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
        grid: { left: 52, right: 50, top: 36, bottom: 44 },
        xAxis: {
          type: "category",
          data: labels,
          axisLabel: { color: "#59554E", fontSize: 10, interval: 0, rotate: 12 },
        },
        yAxis: [
          {
            type: "value",
            name: "M2 (T Rp)",
            axisLabel: { color: "#59554E", fontSize: 10 },
            splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
          },
          {
            type: "value",
            name: "Multiplier m₁",
            axisLabel: { color: "#59554E", fontSize: 10 },
            splitLine: { show: false },
          },
        ],
        series: [
          {
            name: "Uang Luas M2 (T Rp)",
            type: "bar",
            barMaxWidth: 28,
            data: benchmarkResults.map((b) => b.sim.m2TrilIdr),
            itemStyle: { color: "#146C43" },
          },
          {
            name: "Multiplier M1 (×)",
            type: "line",
            yAxisIndex: 1,
            data: benchmarkResults.map((b) => b.sim.m1Multiplier),
            lineStyle: { color: "#006BA2", width: 2.2 },
            itemStyle: { color: "#006BA2" },
          },
        ],
      };
    }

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
      grid: { left: 52, right: 20, top: 36, bottom: 44 },
      xAxis: {
        type: "category",
        data: labels,
        axisLabel: { color: "#59554E", fontSize: 10, interval: 0, rotate: 12 },
      },
      yAxis: {
        type: "value",
        name: "Rasio (%)",
        axisLabel: { color: "#59554E", fontSize: 10, formatter: "{value}%" },
        splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
      },
      series: [
        {
          name: "GWM (r)",
          type: "bar",
          barMaxWidth: 18,
          data: benchmarkResults.map((b) => b.cs.defaultParams.requiredReservePct),
          itemStyle: { color: "#146C43" },
        },
        {
          name: "Kebocoran Kartal (c)",
          type: "bar",
          barMaxWidth: 18,
          data: benchmarkResults.map((b) => b.cs.defaultParams.currencyDrainPct),
          itemStyle: { color: "#B45309" },
        },
        {
          name: "Cadangan Berlebih (e)",
          type: "bar",
          barMaxWidth: 18,
          data: benchmarkResults.map((b) => b.cs.defaultParams.excessReservePct),
          itemStyle: { color: "#E3120B" },
        },
      ],
    };
  }, [benchmarkResults, caseCompareMode]);

  // Chart 6A: Rational Expectations Phillips Curve (SRPC vs Vertical LRPC + Transition Path)
  const phillipsCurveOption = useMemo<echarts.EChartsOption>(() => {
    const allInflationVals = [
      ...phillipsResult.curves.flatMap((c) => [
        c.srpcInitialPct,
        c.srpcShortRunPct,
        c.srpcLongRunPct,
      ]),
      ...phillipsResult.trajectory.map((pt) => pt.actualInflationPct),
    ];
    const minY = Math.floor(Math.min(-1, ...allInflationVals) - 0.5);
    const maxY = Math.ceil(Math.max(8, ...allInflationVals) + 0.8);
    const minX = phillipsResult.curves[0]?.unemploymentPct ?? 2;
    const maxX =
      phillipsResult.curves[phillipsResult.curves.length - 1]
        ?.unemploymentPct ?? 9;

    const t0 = phillipsResult.trajectory[0];
    const t1 = phillipsResult.trajectory[1];
    const tEnd =
      phillipsResult.trajectory[phillipsResult.trajectory.length - 1];

    return {
      ...TERMINAL_CHART_BASE,
      tooltip: {
        trigger: "item",
        backgroundColor: "#FFFFFF",
        borderColor: "#D6D1C7",
        borderWidth: 1,
        textStyle: { color: "#121212", fontSize: 11 },
      },
      legend: { top: 0, textStyle: { fontSize: 10, color: "#3F3D39" } },
      grid: { left: 52, right: 24, top: 44, bottom: 42 },
      xAxis: {
        type: "value",
        name: "Tingkat Pengangguran u (%)",
        nameLocation: "middle",
        nameGap: 25,
        min: minX,
        max: maxX,
        nameTextStyle: { color: "#59554E", fontSize: 11 },
        axisLabel: { color: "#59554E", fontSize: 10, formatter: "{value}%" },
        splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
      },
      yAxis: {
        type: "value",
        name: "Inflasi π (%)",
        min: minY,
        max: maxY,
        nameTextStyle: { color: "#59554E", fontSize: 10 },
        axisLabel: { color: "#59554E", fontSize: 10, formatter: "{value}%" },
        splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
      },
      series: [
        {
          name: "LRPC (Jangka Panjang u*)",
          type: "line",
          showSymbol: false,
          data: [
            [phillipsResult.nairuPct, minY],
            [phillipsResult.nairuPct, maxY],
          ],
          lineStyle: { color: "#121212", width: 2.6, type: "solid" },
          itemStyle: { color: "#121212" },
        },
        {
          name: "SRPC₀ (Awal)",
          type: "line",
          showSymbol: false,
          data: phillipsResult.curves.map((c) => [
            c.unemploymentPct,
            c.srpcInitialPct,
          ]),
          lineStyle: { color: "#8C857B", width: 1.8, type: "dashed" },
          itemStyle: { color: "#8C857B" },
        },
        {
          name: "SRPC₁ (Jangka Pendek t=1)",
          type: "line",
          showSymbol: false,
          data: phillipsResult.curves.map((c) => [
            c.unemploymentPct,
            c.srpcShortRunPct,
          ]),
          lineStyle: { color: "#006BA2", width: 2.2 },
          itemStyle: { color: "#006BA2" },
        },
        {
          name: "SRPC_LR (Konvergen)",
          type: "line",
          showSymbol: false,
          data: phillipsResult.curves.map((c) => [
            c.unemploymentPct,
            c.srpcLongRunPct,
          ]),
          lineStyle: { color: "#146C43", width: 2.0, type: "dotted" },
          itemStyle: { color: "#146C43" },
        },
        {
          name: "Lintasan Transisi (t=0→8)",
          type: "line",
          symbol: "circle",
          symbolSize: 7,
          z: 6,
          data: phillipsResult.trajectory.map((pt) => [
            pt.unemploymentPct,
            pt.actualInflationPct,
          ]),
          lineStyle: { color: "#E3120B", width: 2.2 },
          itemStyle: { color: "#E3120B" },
          markPoint: {
            symbolSize: 38,
            label: { fontSize: 9, color: "#FFFFFF", fontWeight: 700 },
            data: [
              {
                name: "t=0",
                coord: [t0.unemploymentPct, t0.actualInflationPct],
                value: "t=0",
                itemStyle: { color: "#59554E" },
              },
              {
                name: "SR (t=1)",
                coord: [t1.unemploymentPct, t1.actualInflationPct],
                value: "SR",
                itemStyle: { color: "#006BA2" },
              },
              {
                name: "LR (t=8)",
                coord: [tEnd.unemploymentPct, tEnd.actualInflationPct],
                value: "LR",
                itemStyle: { color: "#146C43" },
              },
            ],
          },
        },
      ],
    };
  }, [phillipsResult]);

  // Chart 6B: Time Dynamics of Inflation, Expected Inflation, and Unemployment
  const phillipsTimePathOption = useMemo<echarts.EChartsOption>(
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
        data: phillipsResult.trajectory.map((pt) => pt.label),
        axisLabel: { color: "#59554E", fontSize: 10 },
      },
      yAxis: [
        {
          type: "value",
          name: "Inflasi (%)",
          nameTextStyle: { color: "#59554E", fontSize: 10 },
          axisLabel: { color: "#59554E", fontSize: 10, formatter: "{value}%" },
          splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
        },
        {
          type: "value",
          name: "Pengangguran (%)",
          nameTextStyle: { color: "#59554E", fontSize: 10 },
          axisLabel: { color: "#59554E", fontSize: 10, formatter: "{value}%" },
          splitLine: { show: false },
        },
      ],
      series: [
        {
          name: "Inflasi Aktual (π)",
          type: "line",
          smooth: false,
          data: phillipsResult.trajectory.map((pt) => pt.actualInflationPct),
          lineStyle: { color: "#E3120B", width: 2.3 },
          itemStyle: { color: "#E3120B" },
        },
        {
          name: "Ekspektasi Inflasi (πᵉ)",
          type: "line",
          smooth: false,
          data: phillipsResult.trajectory.map((pt) => pt.expectedInflationPct),
          lineStyle: { color: "#B45309", width: 2.0, type: "dashed" },
          itemStyle: { color: "#B45309" },
        },
        {
          name: "Pengangguran (u)",
          type: "line",
          yAxisIndex: 1,
          smooth: false,
          data: phillipsResult.trajectory.map((pt) => pt.unemploymentPct),
          lineStyle: { color: "#006BA2", width: 2.3 },
          itemStyle: { color: "#006BA2" },
          markLine: {
            symbol: "none",
            silent: true,
            lineStyle: { color: "#121212", type: "dotted", width: 1.4 },
            data: [
              {
                yAxis: phillipsResult.nairuPct,
                label: {
                  show: true,
                  formatter: `u*=${fmtNum(phillipsResult.nairuPct, 1)}%`,
                  color: "#121212",
                  fontSize: 9,
                },
              },
            ],
          },
        },
      ],
    }),
    [phillipsResult]
  );

  // Chart 7A: Non-Linear Money Demand L(i) & Zero Lower Bound Liquidity Trap
  const liquidityTrapCurveOption = useMemo<echarts.EChartsOption>(() => {
    const minX = trapResult.moneyDemandCurve[0]?.moneySupplyTrilIdr ?? 400;
    const maxX =
      trapResult.moneyDemandCurve[trapResult.moneyDemandCurve.length - 1]
        ?.moneySupplyTrilIdr ?? 3000;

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
      grid: { left: 52, right: 24, top: 42, bottom: 42 },
      xAxis: {
        type: "value",
        name: "Uang Primer + Suntikan QE (T Rp)",
        nameLocation: "middle",
        nameGap: 25,
        min: minX,
        max: maxX,
        nameTextStyle: { color: "#59554E", fontSize: 11 },
        axisLabel: { color: "#59554E", fontSize: 10 },
        splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
      },
      yAxis: {
        type: "value",
        name: "Suku Bunga Nominal i (%)",
        min: 0,
        max: 7,
        nameTextStyle: { color: "#59554E", fontSize: 10 },
        axisLabel: { color: "#59554E", fontSize: 10, formatter: "{value}%" },
        splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
      },
      series: [
        {
          name: "Permintaan Uang Non-Linear L(i)",
          type: "line",
          smooth: true,
          showSymbol: false,
          data: trapResult.moneyDemandCurve.map((pt) => [
            pt.moneySupplyTrilIdr,
            pt.moneyDemandRatePct,
          ]),
          lineStyle: { color: "#121212", width: 2.6 },
          itemStyle: { color: "#121212" },
          markLine: {
            symbol: "none",
            silent: true,
            lineStyle: { color: "#E3120B", type: "dashed", width: 1.4 },
            data: [
              {
                yAxis: trapResult.zlbFloorPct,
                label: {
                  show: true,
                  position: "insideEndTop",
                  formatter: `Batas Nol / ZLB (${fmtNum(trapResult.zlbFloorPct, 2)}%)`,
                  color: "#E3120B",
                  fontSize: 9,
                },
              },
            ],
          },
        },
        {
          name: "M₀ Awal",
          type: "line",
          showSymbol: false,
          data: [
            [trapResult.baselineMoneyTrilIdr, 0],
            [trapResult.baselineMoneyTrilIdr, 6.2],
          ],
          lineStyle: { color: "#8C857B", width: 1.8, type: "dashed" },
          itemStyle: { color: "#8C857B" },
        },
        {
          name: "M₀ + Suntikan QE",
          type: "line",
          showSymbol: false,
          data: [
            [trapResult.postQeMoneySupplyTrilIdr, 0],
            [trapResult.postQeMoneySupplyTrilIdr, 6.2],
          ],
          lineStyle: { color: "#006BA2", width: 2.4 },
          itemStyle: { color: "#006BA2" },
        },
      ],
    };
  }, [trapResult]);

  // Chart 7B: QE Effectiveness Across Policy Channels (0..1500 T)
  const qeEffectivenessOption = useMemo<echarts.EChartsOption>(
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
      grid: { left: 48, right: 20, top: 42, bottom: 40 },
      xAxis: {
        type: "category",
        name: "Skala Pelonggaran Kuantitatif / QE (T Rp)",
        nameLocation: "middle",
        nameGap: 24,
        data: trapResult.qeSweep.map((pt) => `${pt.qeTrilIdr}`),
        nameTextStyle: { color: "#59554E", fontSize: 10 },
        axisLabel: { color: "#59554E", fontSize: 10 },
      },
      yAxis: {
        type: "value",
        name: "Dorongan PDB Riil (%)",
        nameTextStyle: { color: "#59554E", fontSize: 10 },
        axisLabel: { color: "#59554E", fontSize: 10, formatter: "+{value}%" },
        splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
      },
      series: [
        {
          name: "OMO Tenor Pendek di ZLB",
          type: "line",
          data: trapResult.qeSweep.map((pt) => pt.shortTermOmoGdpPct),
          lineStyle: { color: "#8C857B", width: 2.0, type: "dashed" },
          itemStyle: { color: "#8C857B" },
        },
        {
          name: "QE Panjang + Forward Guidance",
          type: "line",
          data: trapResult.qeSweep.map((pt) => pt.longTermQeFgGdpPct),
          lineStyle: { color: "#006BA2", width: 2.4 },
          itemStyle: { color: "#006BA2" },
        },
        {
          name: "QE + Forward Guidance + Fiskal",
          type: "line",
          data: trapResult.qeSweep.map((pt) => pt.qePlusFiscalGdpPct),
          lineStyle: { color: "#146C43", width: 2.5 },
          itemStyle: { color: "#146C43" },
        },
      ],
    }),
    [trapResult]
  );

  return (
    <section
      id="money-multiplier-simulator"
      className="rounded-md border border-[#D6D1C7] bg-[#FFFFFF] p-4 sm:p-6 space-y-5"
    >
      {/* Header */}
      <div className="flex flex-col gap-3 border-b border-[#EDE9E0] pb-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="space-y-1.5 max-w-3xl">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium uppercase tracking-wider text-[#59554E]">
            <Landmark className="h-3.5 w-3.5 text-[#006BA2]" aria-hidden="true" />
            <span>Ekonomi Moneter</span>
            <span className="text-[#C8C2B7]">·</span>
            <span>{activeCase.categoryTag}</span>
          </div>
          <h2 className="font-serif text-xl sm:text-2xl font-bold tracking-tight text-[#121212]">
            Simulator Penciptaan Uang, Multiplier &amp; Operasi Pasar Terbuka
          </h2>
          <p className="text-xs sm:text-sm leading-relaxed text-[#59554E]">
            Pelajari bagaimana perubahan uang primer (<em>M0</em>), operasi pasar terbuka (SBN/SRBI), giro wajib minimum (GWM), kebocoran uang kartal, dan cadangan berlebih menentukan pengganda uang (<em>m₁</em>, <em>m₂</em>), ekspansi kredit perbankan, serta suku bunga pasar uang.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            className="inline-flex items-center rounded border px-2.5 py-1 text-[11px] font-semibold"
            style={{
              borderColor: stanceColor(result.policyStance),
              color: stanceColor(result.policyStance),
              backgroundColor: "#FAF8F5",
            }}
          >
            Sikap: {result.policyStance}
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
            htmlFor="monetary-case-select"
            className="text-[11px] font-semibold uppercase tracking-wide text-[#59554E]"
          >
            Kasus:
          </label>
          <select
            id="monetary-case-select"
            value={selectedCaseId}
            onChange={(e) => handleSelectCase(e.target.value)}
            className="min-h-[34px] rounded border border-[#D6D1C7] bg-white px-2.5 py-1 text-xs font-medium text-[#121212] focus:border-[#121212] focus:outline-none"
          >
            {MONETARY_CASE_STUDIES.map((cs) => (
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
          {MONETARY_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => handleApplyPreset(preset.id)}
              className="inline-flex min-h-[30px] items-center whitespace-nowrap rounded border border-[#D6D1C7] bg-white px-2 py-1 text-[11px] font-medium text-[#3F3D39] transition-colors hover:border-[#121212] hover:text-[#121212]"
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      {statusNotice && (
        <div
          className={`rounded border px-3 py-2 text-xs ${
            statusNotice.tone === "warn"
              ? "border-[#B45309]/40 bg-[#FFFBEB] text-[#92400E]"
              : "border-[#D6D1C7] bg-[#FAF8F5] text-[#3F3D39]"
          }`}
        >
          {statusNotice.text}
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <KpiCard
          title="Uang Primer (M0)"
          value={`Rp ${fmtNum(result.effectiveM0TrilIdr)} T`}
          deltaText={`OMO ${fmtSignedT(params.omoInjectionTrilIdr)}`}
          deltaTone={params.omoInjectionTrilIdr >= 0 ? "positive" : "negative"}
        />
        <KpiCard
          title="Multiplier M1 / M2"
          value={`${fmtNum(result.m1Multiplier, 2)}×`}
          deltaText={`M2 ${fmtNum(result.m2Multiplier, 2)}×`}
          deltaTone={result.isLiquidityTrap ? "warning" : "neutral"}
        />
        <KpiCard
          title="Uang Sempit (M1)"
          value={`Rp ${fmtNum(result.m1TrilIdr)} T`}
          deltaText={`ΔOMO ${fmtSignedT(result.deltaM1FromOmoTrilIdr)}`}
          deltaTone={result.deltaM1FromOmoTrilIdr >= 0 ? "positive" : "negative"}
        />
        <KpiCard
          title="Uang Luas (M2)"
          value={`Rp ${fmtNum(result.m2TrilIdr)} T`}
          deltaText={`Kredit Rp ${fmtNum(result.totalLoansTrilIdr)} T`}
          deltaTone="neutral"
        />
        <KpiCard
          title="Suku Bunga Pasar Uang"
          value={`${fmtNum(result.interbankRatePct, 2)}%`}
          deltaText={`Koridor ${fmtNum(result.corridorFloorPct, 2)}–${fmtNum(result.corridorCeilingPct, 2)}%`}
          deltaTone="warning"
        />
      </div>

      {/* Tabs */}
      <div
        role="tablist"
        aria-label="Tab Simulator Penciptaan Uang & OMO"
        className="flex items-center gap-1 overflow-x-auto border-b border-[#EDE9E0]"
      >
        {[
          { id: "model", label: "Model & Putaran Kredit", icon: Sliders },
          { id: "market", label: "Kurva Uang & OMO", icon: Activity },
          { id: "phillips", label: "Kurva Phillips & Ekspektasi", icon: Shuffle },
          { id: "liquidity_trap", label: "Perangkap Likuiditas & QE", icon: Scale },
          { id: "sensitivity", label: "Sensitivitas & Multiplier", icon: TrendingUp },
          { id: "cases", label: "Kasus RI & Klasik", icon: Globe },
          { id: "scenarios", label: `Tersimpan (${savedScenarios.length})`, icon: Bookmark },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id as MonetaryTab)}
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

      {/* TAB 1: MODEL & CREDIT CREATION ROUNDS */}
      {activeTab === "model" && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
            {/* Left Controls */}
            <div className="xl:col-span-4 space-y-4 rounded border border-[#EDE9E0] bg-[#FAF8F5] p-3.5">
              {SLIDER_GROUPS.map((group) => (
                <div key={group.title} className="space-y-2.5">
                  <h3 className="border-b border-[#E6E2DA] pb-1 text-[11px] font-bold uppercase tracking-wider text-[#121212]">
                    {group.title}
                  </h3>
                  {group.items.map((spec) => (
                    <div key={spec.key} className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <label
                          htmlFor={`mon-${spec.key}`}
                          className="font-medium text-[#121212]"
                        >
                          {spec.label}
                        </label>
                        <span className="font-mono-tabular font-semibold text-[#121212]">
                          {params[spec.key]} {spec.unit}
                        </span>
                      </div>
                      <input
                        id={`mon-${spec.key}`}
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
                        className="h-1.5 w-full cursor-pointer accent-[#121212]"
                      />
                      <p className="text-[10px] text-[#6E685E]">{spec.hint}</p>
                    </div>
                  ))}
                </div>
              ))}
            </div>

            {/* Right Charts & Summary */}
            <div className="xl:col-span-8 space-y-4">
              <div className="rounded border border-[#EDE9E0] bg-white p-3.5 space-y-2">
                <h3 className="text-sm font-bold text-[#121212]">
                  Tangga Penciptaan Deposito &amp; Kredit — {result.roundSeedLabel}
                </h3>
                <ChartContainer
                  title="Ekspansi Deposito & Kredit Putaran 1–10"
                  option={roundsOption}
                  height={295}
                  embedded
                />
              </div>

              <div
                className={`rounded border px-4 py-3 text-xs leading-relaxed ${
                  result.isLiquidityTrap
                    ? "border-[#B45309]/40 bg-[#FFFBEB] text-[#78350F]"
                    : "border-[#D6D1C7] bg-[#FAF8F5] text-[#3F3D39]"
                }`}
              >
                <span className="font-bold text-[#121212]">
                  Ringkasan Mekanisme ({activeCase.shortLabel}):{" "}
                </span>
                {result.summaryText}
              </div>

              <div className="rounded border border-[#EDE9E0] bg-white p-3.5 space-y-2">
                <h3 className="text-sm font-bold text-[#121212]">
                  Komposisi Agregat Moneter: M0 → M1 → M2 (T Rp)
                </h3>
                <ChartContainer
                  title="Komposisi Uang Primer, M1 & M2"
                  option={moneyCompositionOption}
                  height={235}
                  embedded
                />
              </div>

              {/* Balanced T-Accounts */}
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="rounded border border-[#EDE9E0] bg-white p-3.5 space-y-2">
                  <div className="flex items-center justify-between border-b border-[#D6D1C7] pb-1.5">
                    <h4 className="text-xs font-bold uppercase tracking-wide text-[#121212]">
                      Neraca Bank Sentral (T-Account)
                    </h4>
                    <span className="font-mono-tabular text-[11px] font-semibold text-[#146C43]">
                      Total Rp {fmtNum(result.balanceSheet.centralBankTotalTrilIdr)} T
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-3 text-[11px]">
                    <div className="space-y-1.5">
                      <div className="font-semibold text-[#59554E]">Aset</div>
                      {result.balanceSheet.centralBankAssets.map((ln) => (
                        <div key={ln.item} className="flex justify-between gap-1">
                          <span className="text-[#3F3D39] leading-tight">{ln.item}</span>
                          <span className="font-mono-tabular font-medium text-[#121212] shrink-0">
                            {fmtNum(ln.amountTrilIdr)}
                          </span>
                        </div>
                      ))}
                    </div>
                    <div className="space-y-1.5 border-l border-[#EDE9E0] pl-2.5">
                      <div className="font-semibold text-[#59554E]">Liabilitas (M0)</div>
                      {result.balanceSheet.centralBankLiabilities.map((ln) => (
                        <div key={ln.item} className="flex justify-between gap-1">
                          <span className="text-[#3F3D39] leading-tight">{ln.item}</span>
                          <span className="font-mono-tabular font-medium text-[#121212] shrink-0">
                            {fmtNum(ln.amountTrilIdr)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="rounded border border-[#EDE9E0] bg-white p-3.5 space-y-2">
                  <div className="flex items-center justify-between border-b border-[#D6D1C7] pb-1.5">
                    <h4 className="text-xs font-bold uppercase tracking-wide text-[#121212]">
                      Neraca Sistem Perbankan (T-Account)
                    </h4>
                    <span className="font-mono-tabular text-[11px] font-semibold text-[#006BA2]">
                      Total Rp {fmtNum(result.balanceSheet.commercialTotalTrilIdr)} T
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-3 text-[11px]">
                    <div className="space-y-1.5">
                      <div className="font-semibold text-[#59554E]">Aset</div>
                      {result.balanceSheet.commercialAssets.map((ln) => (
                        <div key={ln.item} className="flex justify-between gap-1">
                          <span className="text-[#3F3D39] leading-tight">{ln.item}</span>
                          <span className="font-mono-tabular font-medium text-[#121212] shrink-0">
                            {fmtNum(ln.amountTrilIdr)}
                          </span>
                        </div>
                      ))}
                    </div>
                    <div className="space-y-1.5 border-l border-[#EDE9E0] pl-2.5">
                      <div className="font-semibold text-[#59554E]">Liabilitas (DPK)</div>
                      {result.balanceSheet.commercialLiabilities.map((ln) => (
                        <div key={ln.item} className="flex justify-between gap-1">
                          <span className="text-[#3F3D39] leading-tight">{ln.item}</span>
                          <span className="font-mono-tabular font-medium text-[#121212] shrink-0">
                            {fmtNum(ln.amountTrilIdr)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* 10-Round Expansion Ledger */}
          <div className="rounded border border-[#EDE9E0] bg-white p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[#121212]">
                Tabel Siklus Penciptaan Uang Putaran 1–10 (Benih Rp {fmtNum(result.roundSeedTrilIdr)} T)
              </h3>
              <span className="font-mono-tabular text-[11px] text-[#59554E]">
                Limit Konvergensi: Deposito Rp {fmtNum(result.roundLimitDepositTrilIdr)} T · M1 Rp {fmtNum(result.roundLimitM1TrilIdr)} T
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#D6D1C7] text-[10px] font-semibold uppercase tracking-wider text-[#59554E]">
                    <th className="py-2 pr-3">Putaran</th>
                    <th className="py-2 px-2 text-right">Deposito Baru</th>
                    <th className="py-2 px-2 text-right">Kebocoran Kartal</th>
                    <th className="py-2 px-2 text-right">GWM Wajib</th>
                    <th className="py-2 px-2 text-right">Cadangan Lebih</th>
                    <th className="py-2 px-2 text-right">Kredit Baru</th>
                    <th className="py-2 pl-2 text-right">Akumulasi M1</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDE9E0]">
                  {result.rounds.map((row) => (
                    <tr key={row.round} className="hover:bg-[#FAF8F5]">
                      <td className="py-1.5 pr-3 font-medium text-[#121212]">{row.label}</td>
                      <td className="py-1.5 px-2 text-right font-mono-tabular text-[#006BA2]">
                        {fmtNum(row.newDepositTrilIdr, 2)}
                      </td>
                      <td className="py-1.5 px-2 text-right font-mono-tabular text-[#B45309]">
                        {fmtNum(row.currencyLeakTrilIdr, 2)}
                      </td>
                      <td className="py-1.5 px-2 text-right font-mono-tabular text-[#59554E]">
                        {fmtNum(row.requiredReserveTrilIdr, 2)}
                      </td>
                      <td className="py-1.5 px-2 text-right font-mono-tabular text-[#E3120B]">
                        {fmtNum(row.excessReserveTrilIdr, 2)}
                      </td>
                      <td className="py-1.5 px-2 text-right font-mono-tabular font-semibold text-[#146C43]">
                        {fmtNum(row.newLoanTrilIdr, 2)}
                      </td>
                      <td className="py-1.5 pl-2 text-right font-mono-tabular font-semibold text-[#121212]">
                        Rp {fmtNum(row.cumulativeM1TrilIdr)} T
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: MONEY MARKET & OMO CURVE */}
      {activeTab === "market" && (
        <div className="space-y-4">
          <div className="rounded border border-[#EDE9E0] bg-white p-3.5 space-y-2">
            <h3 className="text-sm font-bold text-[#121212]">
              Keseimbangan Pasar Uang (Ms = Md) &amp; Koridor Suku Bunga Bank Sentral
            </h3>
            <p className="text-[11px] text-[#59554E]">
              Pembelian SBN/ekspansi OMO menggeser kurva penawaran uang (<em>Ms</em>) ke kanan sehingga menekan suku bunga pasar uang antarbank mendekati batas bawah <em>Deposit Facility</em> (DF); penerbitan SRBI/penyerapan menggeser <em>Ms</em> ke kiri mendekati <em>Lending Facility</em> (LF).
            </p>
            <ChartContainer
              title="Kurva Keseimbangan Pasar Uang & Koridor BI-Rate"
              option={moneyMarketOption}
              height={340}
              embedded
            />
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="rounded border border-[#D6D1C7] bg-[#FAF8F5] p-4 space-y-2 text-xs leading-relaxed text-[#3F3D39]">
              <h4 className="font-bold text-[#121212]">Persamaan Multiplier yang Aktif</h4>
              <p className="font-mono-tabular text-[11px] text-[#121212]">
                m₁ = (1 + c) / (c + r + e) = (1 + {fmtNum(params.currencyDrainPct / 100, 2)}) / ({fmtNum(params.currencyDrainPct / 100, 2)} + {fmtNum(params.requiredReservePct / 100, 2)} + {fmtNum(params.excessReservePct / 100, 2)}) = <strong>{fmtNum(result.m1Multiplier, 2)}×</strong>
              </p>
              <p className="font-mono-tabular text-[11px] text-[#121212]">
                m₂ = (1 + c + t) / (c + r + e + r_t·t) = <strong>{fmtNum(result.m2Multiplier, 2)}×</strong>
              </p>
              <p className="text-[11px] text-[#59554E]">
                Dengan basis uang M0 sebesar Rp {fmtNum(result.effectiveM0TrilIdr)} T, nilai buku teks M1 = m₁ × M0 adalah Rp {fmtNum(result.textbookM1TrilIdr)} T, sedangkan M1 yang konsisten dengan GWM simpanan berjangka pada neraca M2 adalah Rp {fmtNum(result.m1TrilIdr)} T.
              </p>
            </div>

            <div className="rounded border border-[#D6D1C7] bg-[#FAF8F5] p-4 space-y-2 text-xs leading-relaxed text-[#3F3D39]">
              <h4 className="font-bold text-[#121212]">Status Koridor Suku Bunga Pasar Uang</h4>
              <div className="grid grid-cols-3 gap-2 font-mono-tabular text-[11px]">
                <div className="rounded border border-[#EDE9E0] bg-white px-2.5 py-2">
                  <div className="text-[9px] uppercase text-[#59554E]">DF (Bawah)</div>
                  <div className="font-bold text-[#B45309]">{fmtNum(result.corridorFloorPct, 2)}%</div>
                </div>
                <div className="rounded border border-[#EDE9E0] bg-white px-2.5 py-2">
                  <div className="text-[9px] uppercase text-[#59554E]">PUAB Aktif</div>
                  <div className="font-bold text-[#121212]">{fmtNum(result.interbankRatePct, 2)}%</div>
                </div>
                <div className="rounded border border-[#EDE9E0] bg-white px-2.5 py-2">
                  <div className="text-[9px] uppercase text-[#59554E]">LF (Atas)</div>
                  <div className="font-bold text-[#E3120B]">{fmtNum(result.corridorCeilingPct, 2)}%</div>
                </div>
              </div>
              <p className="text-[11px] text-[#59554E]">
                Suku bunga tanpa batas koridor: <strong className="font-mono-tabular text-[#121212]">{fmtNum(result.unconstrainedRatePct, 2)}%</strong>. Koridor standing facilities mencegah gejolak likuiditas ekstrem di pasar antarbank.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2B: RATIONAL EXPECTATIONS PHILLIPS CURVE */}
      {activeTab === "phillips" && (
        <div className="space-y-5">
          {/* Quick Presets */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-[#EDE9E0] bg-[#FAF8F5] p-3">
            <div className="text-xs text-[#3F3D39]">
              <span className="font-bold text-[#121212]">
                Uji Trade-Off Jangka Pendek vs Jangka Panjang:
              </span>{" "}
              Bandingkan kebijakan terantisipasi, kejutan OMO, dan ekspektasi adaptif.
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {RATIONAL_PHILLIPS_PRESETS.map((pr) => (
                <button
                  key={pr.id}
                  type="button"
                  onClick={() => {
                    setPhillipsParams({ ...pr.params });
                    setStatusNotice({
                      text: `Prasetel Kurva Phillips "${pr.label}" diterapkan.`,
                      tone: "info",
                    });
                  }}
                  className="inline-flex min-h-[30px] items-center whitespace-nowrap rounded border border-[#D6D1C7] bg-white px-2.5 py-1 text-[11px] font-medium text-[#121212] transition-colors hover:border-[#121212]"
                >
                  {pr.label}
                </button>
              ))}
            </div>
          </div>

          {/* 4 Summary KPIs */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <KpiCard
              title="Trade-off Jangka Pendek (Δu₁)"
              value={`${phillipsResult.shortRunDeltaUnemploymentPct >= 0 ? "+" : ""}${fmtNum(phillipsResult.shortRunDeltaUnemploymentPct, 2)}%`}
              deltaText={`u₁ = ${fmtNum(phillipsResult.shortRunUnemploymentPct, 2)}%`}
              deltaTone={
                Math.abs(phillipsResult.shortRunDeltaUnemploymentPct) <= 0.08
                  ? "neutral"
                  : phillipsResult.shortRunDeltaUnemploymentPct < 0
                    ? "positive"
                    : "negative"
              }
            />
            <KpiCard
              title="Ekuilibrium Jangka Panjang (u_LR)"
              value={`${fmtNum(phillipsResult.longRunUnemploymentPct, 2)}%`}
              deltaText={`NAIRU u* = ${fmtNum(phillipsResult.nairuPct, 2)}%`}
              deltaTone="neutral"
            />
            <KpiCard
              title="Inflasi Pendek → Panjang"
              value={`${fmtNum(phillipsResult.shortRunInflationPct, 2)}% → ${fmtNum(phillipsResult.longRunInflationPct, 2)}%`}
              deltaText={`Impuls ${phillipsResult.effectiveImpulsePct >= 0 ? "+" : ""}${fmtNum(phillipsResult.effectiveImpulsePct, 2)}%`}
              deltaTone={
                phillipsResult.effectiveImpulsePct > 0 ? "warning" : "positive"
              }
            />
            <KpiCard
              title={
                phillipsResult.isDisinflation
                  ? "Rasio Pengorbanan"
                  : "Rasio Deviasi / Inflasi"
              }
              value={`${fmtNum(phillipsResult.sacrificeOrGainRatio, 2)}×`}
              deltaText={`Kumulatif ${fmtNum(phillipsResult.cumulativeUnemploymentGapAbsPct, 2)}%-thn`}
              deltaTone={
                phillipsResult.isPolicyIneffective ? "neutral" : "warning"
              }
            />
          </div>

          <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
            {/* Controls */}
            <div className="xl:col-span-4 space-y-3.5 rounded border border-[#EDE9E0] bg-[#FAF8F5] p-3.5">
              <div className="space-y-1.5">
                <span className="block text-[11px] font-bold uppercase tracking-wider text-[#121212]">
                  Rezim Pembentukan Ekspektasi
                </span>
                <div className="grid grid-cols-1 gap-1.5">
                  {(
                    [
                      {
                        mode: "rational_anticipated",
                        title: "Rasional — Kebijakan Diumumkan",
                        desc: "Publik melihat aturan kebijakan secara forward-looking (Lucas).",
                      },
                      {
                        mode: "rational_surprise",
                        title: "Rasional — Kejutan OMO (t=1)",
                        desc: "Guncangan tak terduga di t=1, lalu terkoreksi penuh di t≥2.",
                      },
                      {
                        mode: "adaptive",
                        title: "Adaptif Klasik (Backward-Looking)",
                        desc: "Ekspektasi memperbarui perlahan dari inflasi masa lalu.",
                      },
                    ] as Array<{
                      mode: PhillipsExpectationMode;
                      title: string;
                      desc: string;
                    }>
                  ).map((item) => {
                    const active = phillipsParams.expectationMode === item.mode;
                    return (
                      <button
                        key={item.mode}
                        type="button"
                        onClick={() =>
                          setPhillipsParams((prev) => ({
                            ...prev,
                            expectationMode: item.mode,
                          }))
                        }
                        className={`rounded border px-2.5 py-2 text-left transition-colors ${
                          active
                            ? "border-[#121212] bg-white"
                            : "border-[#D6D1C7] bg-white/70 hover:border-[#8C857B]"
                        }`}
                      >
                        <div className="text-xs font-semibold text-[#121212]">
                          {item.title}
                        </div>
                        <div className="text-[10px] text-[#59554E]">
                          {item.desc}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Sync OMO toggle */}
              <div className="rounded border border-[#D6D1C7] bg-white p-2.5 space-y-1.5">
                <label className="flex cursor-pointer items-center justify-between gap-2 text-xs font-semibold text-[#121212]">
                  <span>Sinkronkan Impuls OMO &amp; BI-Rate Aktif</span>
                  <input
                    type="checkbox"
                    checked={phillipsParams.syncWithOmo}
                    onChange={(e) =>
                      setPhillipsParams((prev) => ({
                        ...prev,
                        syncWithOmo: e.target.checked,
                      }))
                    }
                    className="h-4 w-4 accent-[#121212]"
                  />
                </label>
                <p className="text-[10px] text-[#59554E]">
                  Impuls moneter terderivasi dari OMO ({fmtSignedT(params.omoInjectionTrilIdr)}) &amp; BI-Rate ({fmtNum(params.policyRatePct, 2)}%):{" "}
                  <strong className="font-mono-tabular text-[#121212]">
                    {phillipsResult.omoImpliedImpulsePct >= 0 ? "+" : ""}
                    {fmtNum(phillipsResult.omoImpliedImpulsePct, 2)}%
                  </strong>
                </p>
              </div>

              {/* Sliders */}
              <div className="space-y-2.5">
                {!phillipsParams.syncWithOmo && (
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <label
                        htmlFor="ph-impulse"
                        className="font-medium text-[#121212]"
                      >
                        Impuls Moneter Manual (Δπ*)
                      </label>
                      <span className="font-mono-tabular font-semibold">
                        {phillipsParams.monetaryImpulsePct >= 0 ? "+" : ""}
                        {fmtNum(phillipsParams.monetaryImpulsePct, 2)}%
                      </span>
                    </div>
                    <input
                      id="ph-impulse"
                      type="range"
                      min={-4.5}
                      max={5.0}
                      step={0.25}
                      value={phillipsParams.monetaryImpulsePct}
                      onChange={(e) =>
                        setPhillipsParams((prev) => ({
                          ...prev,
                          monetaryImpulsePct: Number(e.target.value),
                        }))
                      }
                      className="w-full accent-[#121212]"
                    />
                  </div>
                )}

                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <label
                      htmlFor="ph-nairu"
                      className="font-medium text-[#121212]"
                    >
                      Pengangguran Alami (u* / NAIRU)
                    </label>
                    <span className="font-mono-tabular font-semibold">
                      {fmtNum(phillipsParams.naturalUnemploymentPct, 1)}%
                    </span>
                  </div>
                  <input
                    id="ph-nairu"
                    type="range"
                    min={4.0}
                    max={7.5}
                    step={0.1}
                    value={phillipsParams.naturalUnemploymentPct}
                    onChange={(e) =>
                      setPhillipsParams((prev) => ({
                        ...prev,
                        naturalUnemploymentPct: Number(e.target.value),
                      }))
                    }
                    className="w-full accent-[#121212]"
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <label
                      htmlFor="ph-pi0"
                      className="font-medium text-[#121212]"
                    >
                      Inflasi Awal (π₀)
                    </label>
                    <span className="font-mono-tabular font-semibold">
                      {fmtNum(phillipsParams.initialInflationPct, 1)}%
                    </span>
                  </div>
                  <input
                    id="ph-pi0"
                    type="range"
                    min={1.0}
                    max={8.0}
                    step={0.25}
                    value={phillipsParams.initialInflationPct}
                    onChange={(e) =>
                      setPhillipsParams((prev) => ({
                        ...prev,
                        initialInflationPct: Number(e.target.value),
                      }))
                    }
                    className="w-full accent-[#121212]"
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <label
                      htmlFor="ph-cred"
                      className="font-medium text-[#121212]"
                    >
                      Kredibilitas Bank Sentral (θ)
                    </label>
                    <span className="font-mono-tabular font-semibold">
                      {fmtNum(phillipsParams.credibilityPct, 0)}%
                    </span>
                  </div>
                  <input
                    id="ph-cred"
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={phillipsParams.credibilityPct}
                    onChange={(e) =>
                      setPhillipsParams((prev) => ({
                        ...prev,
                        credibilityPct: Number(e.target.value),
                      }))
                    }
                    className="w-full accent-[#121212]"
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <label
                      htmlFor="ph-alpha"
                      className="font-medium text-[#121212]"
                    >
                      Kemiringan SRPC (α)
                    </label>
                    <span className="font-mono-tabular font-semibold">
                      {fmtNum(phillipsParams.phillipsSlope, 2)}
                    </span>
                  </div>
                  <input
                    id="ph-alpha"
                    type="range"
                    min={0.4}
                    max={2.0}
                    step={0.1}
                    value={phillipsParams.phillipsSlope}
                    onChange={(e) =>
                      setPhillipsParams((prev) => ({
                        ...prev,
                        phillipsSlope: Number(e.target.value),
                      }))
                    }
                    className="w-full accent-[#121212]"
                  />
                </div>

                {phillipsParams.expectationMode === "adaptive" && (
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <label
                        htmlFor="ph-lambda"
                        className="font-medium text-[#121212]"
                      >
                        Kecepatan Adaptasi Ekspektasi (λ)
                      </label>
                      <span className="font-mono-tabular font-semibold">
                        {fmtNum(phillipsParams.adaptiveSpeedPct, 0)}%
                      </span>
                    </div>
                    <input
                      id="ph-lambda"
                      type="range"
                      min={20}
                      max={85}
                      step={5}
                      value={phillipsParams.adaptiveSpeedPct}
                      onChange={(e) =>
                        setPhillipsParams((prev) => ({
                          ...prev,
                          adaptiveSpeedPct: Number(e.target.value),
                        }))
                      }
                      className="w-full accent-[#121212]"
                    />
                  </div>
                )}

                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <label
                      htmlFor="ph-supply"
                      className="font-medium text-[#121212]"
                    >
                      Guncangan Penawaran (ε₁)
                    </label>
                    <span className="font-mono-tabular font-semibold">
                      {phillipsParams.supplyShockPct >= 0 ? "+" : ""}
                      {fmtNum(phillipsParams.supplyShockPct, 2)}%
                    </span>
                  </div>
                  <input
                    id="ph-supply"
                    type="range"
                    min={-3.0}
                    max={3.0}
                    step={0.25}
                    value={phillipsParams.supplyShockPct}
                    onChange={(e) =>
                      setPhillipsParams((prev) => ({
                        ...prev,
                        supplyShockPct: Number(e.target.value),
                      }))
                    }
                    className="w-full accent-[#121212]"
                  />
                </div>
              </div>
            </div>

            {/* Right Charts */}
            <div className="xl:col-span-8 space-y-4">
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <div className="rounded border border-[#EDE9E0] bg-white p-3.5 space-y-2">
                  <h3 className="text-sm font-bold text-[#121212]">
                    Kurva Phillips Jangka Pendek (SRPC) vs Vertikal (LRPC)
                  </h3>
                  <p className="text-[11px] text-[#59554E]">
                    Lintasan merah menunjukkan pergeseran dari titik awal (<em>t=0</em>) ke jangka pendek (<em>SR</em>) hingga konvergen kembali ke <em>LRPC = u*</em>.
                  </p>
                  <ChartContainer
                    title="Kurva Phillips SRPC vs LRPC Vertikal"
                    option={phillipsCurveOption}
                    height={300}
                    embedded
                  />
                </div>

                <div className="rounded border border-[#EDE9E0] bg-white p-3.5 space-y-2">
                  <h3 className="text-sm font-bold text-[#121212]">
                    Dinamika Inflasi (π), Ekspektasi (πᵉ) &amp; Pengangguran (u)
                  </h3>
                  <p className="text-[11px] text-[#59554E]">
                    Jalur penyesuaian periode <em>t=0..8</em> memperlihatkan seberapa cepat ekspektasi menutup kesenjangan pengangguran.
                  </p>
                  <ChartContainer
                    title="Jalur Konvergensi Inflasi dan Pengangguran"
                    option={phillipsTimePathOption}
                    height={300}
                    embedded
                  />
                </div>
              </div>

              {/* Theoretical Synthesis */}
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <div className="rounded border border-[#D6D1C7] bg-[#FAF8F5] p-3.5 space-y-1">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#121212]">
                    Temuan Mekanisme Ekspektasi
                  </div>
                  <p className="text-xs leading-relaxed text-[#3F3D39]">
                    {phillipsResult.theoreticalVerdict}
                  </p>
                </div>
                <div className="rounded border border-[#D6D1C7] bg-[#FAF8F5] p-3.5 space-y-1">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#121212]">
                    Implikasi Kebijakan Bank Sentral
                  </div>
                  <p className="text-xs leading-relaxed text-[#3F3D39]">
                    {phillipsResult.policyImplication}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Comparison across the 3 expectation regimes under identical monetary shock */}
          <div className="rounded border border-[#EDE9E0] bg-white p-3.5 space-y-2.5">
            <h3 className="text-sm font-bold text-[#121212]">
              Komparasi 3 Rezim Ekspektasi pada Impuls Moneter Identik (
              {phillipsResult.effectiveImpulsePct >= 0 ? "+" : ""}
              {fmtNum(phillipsResult.effectiveImpulsePct, 2)}%)
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[660px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#D6D1C7] text-[10px] font-semibold uppercase tracking-wider text-[#59554E]">
                    <th className="py-2 pr-3">Rezim Ekspektasi</th>
                    <th className="py-2 px-2 text-right">π Pendek (t=1)</th>
                    <th className="py-2 px-2 text-right">u Pendek (t=1)</th>
                    <th className="py-2 px-2 text-right">Δu Pendek</th>
                    <th className="py-2 px-2 text-right">π Panjang (t=8)</th>
                    <th className="py-2 px-2 text-right">u Panjang (t=8)</th>
                    <th className="py-2 px-2 text-right">Gap Kumulatif</th>
                    <th className="py-2 pl-2 text-right">Rasio</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDE9E0]">
                  {phillipsResult.regimeComparison.map((row) => {
                    const isCurrent =
                      row.mode === phillipsParams.expectationMode;
                    return (
                      <tr
                        key={row.mode}
                        className={isCurrent ? "bg-[#FAF8F5] font-semibold" : ""}
                      >
                        <td className="py-2 pr-3 text-[#121212]">{row.label}</td>
                        <td className="py-2 px-2 text-right font-mono-tabular">
                          {fmtNum(row.shortRunInflationPct, 2)}%
                        </td>
                        <td className="py-2 px-2 text-right font-mono-tabular">
                          {fmtNum(row.shortRunUnemploymentPct, 2)}%
                        </td>
                        <td
                          className={`py-2 px-2 text-right font-mono-tabular ${
                            Math.abs(row.shortRunDeltaUPct) <= 0.05
                              ? "text-[#59554E]"
                              : row.shortRunDeltaUPct < 0
                                ? "text-[#146C43]"
                                : "text-[#E3120B]"
                          }`}
                        >
                          {row.shortRunDeltaUPct >= 0 ? "+" : ""}
                          {fmtNum(row.shortRunDeltaUPct, 2)}%
                        </td>
                        <td className="py-2 px-2 text-right font-mono-tabular">
                          {fmtNum(row.longRunInflationPct, 2)}%
                        </td>
                        <td className="py-2 px-2 text-right font-mono-tabular">
                          {fmtNum(row.longRunUnemploymentPct, 2)}%
                        </td>
                        <td className="py-2 px-2 text-right font-mono-tabular text-[#B45309]">
                          {fmtNum(row.cumulativeUnemploymentGapAbsPct, 2)}%-thn
                        </td>
                        <td className="py-2 pl-2 text-right font-mono-tabular">
                          {fmtNum(row.sacrificeOrGainRatio, 2)}×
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

      {/* TAB 2C: LIQUIDITY TRAP (ZLB) & QUANTITATIVE EASING EFFECTIVENESS */}
      {activeTab === "liquidity_trap" && (
        <div className="space-y-5">
          {/* Quick Presets */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-[#EDE9E0] bg-[#FAF8F5] p-3">
            <div className="text-xs text-[#3F3D39]">
              <span className="font-bold text-[#121212]">
                Status Zona ZLB: {trapResult.trapSeverity}
              </span>{" "}
              <span className="text-[#59554E]">
                (Multiplier QE {fmtNum(trapResult.effectiveQeMultiplier, 2)}× vs normal{" "}
                {fmtNum(trapResult.normalTimesMultiplier, 2)}×)
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {LIQUIDITY_TRAP_PRESETS.map((pr) => (
                <button
                  key={pr.id}
                  type="button"
                  onClick={() => {
                    setTrapParams({ ...pr.params });
                    setStatusNotice({
                      text: `Skenario Perangkap Likuiditas "${pr.label}" diterapkan.`,
                      tone: "info",
                    });
                  }}
                  className="inline-flex min-h-[30px] items-center whitespace-nowrap rounded border border-[#D6D1C7] bg-white px-2.5 py-1 text-[11px] font-medium text-[#121212] transition-colors hover:border-[#121212]"
                >
                  {pr.label}
                </button>
              ))}
            </div>
          </div>

          {/* 4 Summary KPIs */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <KpiCard
              title="Cadangan Mengendap (Hoarding)"
              value={`${fmtNum(trapResult.hoardingRatePct, 1)}%`}
              deltaText={`Rp ${fmtNum(trapResult.idleReservesTrilIdr)} T menganggur`}
              deltaTone={trapResult.hoardingRatePct >= 55 ? "negative" : "neutral"}
            />
            <KpiCard
              title="Multiplier QE Efektif"
              value={`${fmtNum(trapResult.effectiveQeMultiplier, 2)}×`}
              deltaText={`Kredit tersalur Rp ${fmtNum(trapResult.activeCreditTrilIdr)} T`}
              deltaTone={
                trapResult.effectiveQeMultiplier <
                trapResult.normalTimesMultiplier * 0.5
                  ? "warning"
                  : "positive"
              }
            />
            <KpiCard
              title="Suku Bunga Riil & Imbal Hasil Panjang"
              value={`${fmtNum(trapResult.realRateAfterPct, 2)}%`}
              deltaText={`Tenor panjang ${fmtNum(trapResult.longYieldAfterPct, 2)}% (−${trapResult.termPremiumCompressionBps} bps)`}
              deltaTone={trapResult.realRateAfterPct < 0 ? "positive" : "warning"}
            />
            <KpiCard
              title="Dorongan PDB Riil & Efektivitas"
              value={`+${fmtNum(trapResult.realGdpBoostPct, 2)}%`}
              deltaText={`Efektivitas transmisi ${fmtNum(trapResult.qeEffectivenessPct, 0)}%`}
              deltaTone={
                trapResult.qeEffectivenessPct >= 55 ? "positive" : "warning"
              }
            />
          </div>

          <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
            {/* Controls */}
            <div className="xl:col-span-4 space-y-3 rounded border border-[#EDE9E0] bg-[#FAF8F5] p-3.5">
              <div className="flex items-center justify-between border-b border-[#E6E2DA] pb-1.5">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#121212]">
                  Parameter Perangkap &amp; QE
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setTrapParams((prev) => ({
                      ...prev,
                      nominalRatePct: Math.min(5.0, params.policyRatePct),
                    }))
                  }
                  className="text-[10px] font-semibold text-[#006BA2] hover:underline"
                >
                  Pakai BI-Rate ({fmtNum(params.policyRatePct, 2)}%)
                </button>
              </div>

              <div className="space-y-2.5">
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <label htmlFor="lt-rate" className="font-medium text-[#121212]">
                      Suku Bunga Nominal (i)
                    </label>
                    <span className="font-mono-tabular font-semibold">
                      {fmtNum(trapParams.nominalRatePct, 2)}%
                    </span>
                  </div>
                  <input
                    id="lt-rate"
                    type="range"
                    min={0.0}
                    max={5.0}
                    step={0.05}
                    value={trapParams.nominalRatePct}
                    onChange={(e) =>
                      setTrapParams((prev) => ({
                        ...prev,
                        nominalRatePct: Number(e.target.value),
                      }))
                    }
                    className="w-full accent-[#121212]"
                  />
                  <p className="text-[10px] text-[#59554E]">
                    Mendekati 0% memicu perangkap likuiditas (Zero Lower Bound).
                  </p>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <label htmlFor="lt-qe" className="font-medium text-[#121212]">
                      Skala Pelonggaran Kuantitatif (QE)
                    </label>
                    <span className="font-mono-tabular font-semibold">
                      Rp {fmtNum(trapParams.qeScaleTrilIdr, 0)} T
                    </span>
                  </div>
                  <input
                    id="lt-qe"
                    type="range"
                    min={0}
                    max={1500}
                    step={50}
                    value={trapParams.qeScaleTrilIdr}
                    onChange={(e) =>
                      setTrapParams((prev) => ({
                        ...prev,
                        qeScaleTrilIdr: Number(e.target.value),
                      }))
                    }
                    className="w-full accent-[#121212]"
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <label htmlFor="lt-long" className="font-medium text-[#121212]">
                      Porsi Obligasi Tenor Panjang
                    </label>
                    <span className="font-mono-tabular font-semibold">
                      {fmtNum(trapParams.longTermBondSharePct, 0)}%
                    </span>
                  </div>
                  <input
                    id="lt-long"
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={trapParams.longTermBondSharePct}
                    onChange={(e) =>
                      setTrapParams((prev) => ({
                        ...prev,
                        longTermBondSharePct: Number(e.target.value),
                      }))
                    }
                    className="w-full accent-[#121212]"
                  />
                  <p className="text-[10px] text-[#59554E]">
                    0% = OMO jangka pendek murni; 80–100% = QE penekan term-spread.
                  </p>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <label htmlFor="lt-fg" className="font-medium text-[#121212]">
                      Kredibilitas Forward Guidance
                    </label>
                    <span className="font-mono-tabular font-semibold">
                      {fmtNum(trapParams.forwardGuidanceCredibilityPct, 0)}%
                    </span>
                  </div>
                  <input
                    id="lt-fg"
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={trapParams.forwardGuidanceCredibilityPct}
                    onChange={(e) =>
                      setTrapParams((prev) => ({
                        ...prev,
                        forwardGuidanceCredibilityPct: Number(e.target.value),
                      }))
                    }
                    className="w-full accent-[#121212]"
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <label htmlFor="lt-pie" className="font-medium text-[#121212]">
                      Ekspektasi Inflasi Awal (πᵉ₀)
                    </label>
                    <span className="font-mono-tabular font-semibold">
                      {fmtNum(trapParams.initialExpectedInflationPct, 1)}%
                    </span>
                  </div>
                  <input
                    id="lt-pie"
                    type="range"
                    min={-1.5}
                    max={3.5}
                    step={0.1}
                    value={trapParams.initialExpectedInflationPct}
                    onChange={(e) =>
                      setTrapParams((prev) => ({
                        ...prev,
                        initialExpectedInflationPct: Number(e.target.value),
                      }))
                    }
                    className="w-full accent-[#121212]"
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <label
                      htmlFor="lt-credit"
                      className="font-medium text-[#121212]"
                    >
                      Selera Kredit Sektor Swasta
                    </label>
                    <span className="font-mono-tabular font-semibold">
                      {fmtNum(trapParams.privateCreditAppetitePct, 0)}%
                    </span>
                  </div>
                  <input
                    id="lt-credit"
                    type="range"
                    min={10}
                    max={100}
                    step={5}
                    value={trapParams.privateCreditAppetitePct}
                    onChange={(e) =>
                      setTrapParams((prev) => ({
                        ...prev,
                        privateCreditAppetitePct: Number(e.target.value),
                      }))
                    }
                    className="w-full accent-[#121212]"
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <label
                      htmlFor="lt-fiscal"
                      className="font-medium text-[#121212]"
                    >
                      Koordinasi Stimulus Fiskal
                    </label>
                    <span className="font-mono-tabular font-semibold">
                      {fmtNum(trapParams.fiscalCoordinationPct, 0)}%
                    </span>
                  </div>
                  <input
                    id="lt-fiscal"
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={trapParams.fiscalCoordinationPct}
                    onChange={(e) =>
                      setTrapParams((prev) => ({
                        ...prev,
                        fiscalCoordinationPct: Number(e.target.value),
                      }))
                    }
                    className="w-full accent-[#121212]"
                  />
                </div>
              </div>
            </div>

            {/* Charts & Channel Breakdown */}
            <div className="xl:col-span-8 space-y-4">
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <div className="rounded border border-[#EDE9E0] bg-white p-3.5 space-y-2">
                  <h3 className="text-sm font-bold text-[#121212]">
                    Kurva Permintaan Uang L(i) &amp; Daerah Datar ZLB
                  </h3>
                  <p className="text-[11px] text-[#59554E]">
                    Pada bagian mendatar kurva, perluasan uang primer (M₀ → M₀+QE) tidak mampu menurunkan bunga nominal lebih jauh dari batas nol.
                  </p>
                  <ChartContainer
                    title="Kurva Perangkap Likuiditas L(i) dan Suntikan QE"
                    option={liquidityTrapCurveOption}
                    height={300}
                    embedded
                  />
                </div>

                <div className="rounded border border-[#EDE9E0] bg-white p-3.5 space-y-2">
                  <h3 className="text-sm font-bold text-[#121212]">
                    Efektivitas QE Berdasarkan Kanal Transmisi
                  </h3>
                  <p className="text-[11px] text-[#59554E]">
                    Perbandingan dorongan PDB riil antara OMO jangka pendek, QE tenor panjang + forward guidance, dan koordinasi fiskal.
                  </p>
                  <ChartContainer
                    title="Perbandingan Efektivitas Kanal QE (0–1.500 T)"
                    option={qeEffectivenessOption}
                    height={300}
                    embedded
                  />
                </div>
              </div>

              {/* Allocation Bar: Hoarded Idle Reserves vs Active Credit */}
              <div className="rounded border border-[#EDE9E0] bg-white p-3.5 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-[#121212]">
                    Alokasi Suntikan QE (Rp {fmtNum(trapParams.qeScaleTrilIdr, 0)} T): Tersalur ke Kredit vs Mengendap
                  </span>
                  <span className="font-mono-tabular text-[11px] text-[#59554E]">
                    Perputaran Uang (Velocity): {fmtNum(trapResult.velocityBefore, 2)}× →{" "}
                    <strong className="text-[#121212]">
                      {fmtNum(trapResult.velocityAfter, 2)}× (
                      {trapResult.velocityChangePct >= 0 ? "+" : ""}
                      {fmtNum(trapResult.velocityChangePct, 1)}%)
                    </strong>
                  </span>
                </div>
                <div className="flex h-5 w-full overflow-hidden rounded border border-[#D6D1C7]">
                  <div
                    style={{ width: `${trapResult.hoardingRatePct}%` }}
                    className="bg-[#B45309] text-[10px] font-semibold text-white flex items-center justify-center overflow-hidden whitespace-nowrap"
                  >
                    {trapResult.hoardingRatePct >= 18
                      ? `Mengendap ${fmtNum(trapResult.hoardingRatePct, 0)}%`
                      : ""}
                  </div>
                  <div
                    style={{ width: `${100 - trapResult.hoardingRatePct}%` }}
                    className="bg-[#146C43] text-[10px] font-semibold text-white flex items-center justify-center overflow-hidden whitespace-nowrap"
                  >
                    {100 - trapResult.hoardingRatePct >= 18
                      ? `Kredit ${fmtNum(100 - trapResult.hoardingRatePct, 0)}%`
                      : ""}
                  </div>
                </div>
                <div className="flex flex-wrap justify-between text-[11px] text-[#59554E] font-mono-tabular">
                  <span>
                    Cadangan Berlebih Menganggur: Rp {fmtNum(trapResult.idleReservesTrilIdr)} T
                  </span>
                  <span>
                    Ekspansi Kredit Produktif: Rp {fmtNum(trapResult.activeCreditTrilIdr)} T
                  </span>
                </div>
              </div>

              {/* Diagnosis & Policy Verdict */}
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <div className="rounded border border-[#D6D1C7] bg-[#FAF8F5] p-3.5 space-y-1">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#121212]">
                    Diagnosis Perangkap Likuiditas
                  </div>
                  <p className="text-xs leading-relaxed text-[#3F3D39]">
                    {trapResult.diagnosisText}
                  </p>
                </div>
                <div className="rounded border border-[#D6D1C7] bg-[#FAF8F5] p-3.5 space-y-1">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#121212]">
                    Efektivitas QE &amp; Jalan Keluar
                  </div>
                  <p className="text-xs leading-relaxed text-[#3F3D39]">
                    {trapResult.policyVerdict}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* 4-Strategy Comparison Table */}
          <div className="rounded border border-[#EDE9E0] bg-white p-3.5 space-y-2.5">
            <h3 className="text-sm font-bold text-[#121212]">
              Komparasi Efektivitas 4 Desain Kebijakan pada Bunga Nominal{" "}
              {fmtNum(trapParams.nominalRatePct, 2)}% &amp; QE Rp{" "}
              {fmtNum(trapParams.qeScaleTrilIdr, 0)} T
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[660px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#D6D1C7] text-[10px] font-semibold uppercase tracking-wider text-[#59554E]">
                    <th className="py-2 pr-3">Desain Kebijakan</th>
                    <th className="py-2 px-2 text-right">Hoarding</th>
                    <th className="py-2 px-2 text-right">Mult. QE</th>
                    <th className="py-2 px-2 text-right">Yield Panjang</th>
                    <th className="py-2 px-2 text-right">Bunga Riil</th>
                    <th className="py-2 px-2 text-right">Dorongan PDB</th>
                    <th className="py-2 pl-2 text-right">Efektivitas</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDE9E0]">
                  {trapResult.strategyComparison.map((row) => (
                    <tr key={row.id} className="hover:bg-[#FAF8F5]">
                      <td className="py-2 pr-3 font-medium text-[#121212]">
                        {row.label}
                      </td>
                      <td className="py-2 px-2 text-right font-mono-tabular text-[#B45309]">
                        {fmtNum(row.hoardingRatePct, 1)}%
                      </td>
                      <td className="py-2 px-2 text-right font-mono-tabular">
                        {fmtNum(row.effectiveMultiplier, 2)}×
                      </td>
                      <td className="py-2 px-2 text-right font-mono-tabular">
                        {fmtNum(row.longYieldAfterPct, 2)}%
                      </td>
                      <td
                        className={`py-2 px-2 text-right font-mono-tabular ${
                          row.realRateAfterPct < 0
                            ? "text-[#146C43] font-semibold"
                            : "text-[#121212]"
                        }`}
                      >
                        {fmtNum(row.realRateAfterPct, 2)}%
                      </td>
                      <td className="py-2 px-2 text-right font-mono-tabular font-semibold text-[#006BA2]">
                        +{fmtNum(row.gdpBoostPct, 2)}%
                      </td>
                      <td className="py-2 pl-2 text-right font-mono-tabular font-semibold">
                        {fmtNum(row.effectivenessPct, 0)}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: SENSITIVITY & MULTIPLIER SWEEPS */}
      {activeTab === "sensitivity" && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <div className="rounded border border-[#EDE9E0] bg-white p-3.5 space-y-2">
            <h3 className="text-sm font-bold text-[#121212]">
              Sensitivitas GWM (r) terhadap Multiplier
            </h3>
            <p className="text-[11px] text-[#59554E]">
              Kenaikan GWM menurunkan kapasitas penggandaan deposito secara non-linear dan menyerap uang luas M2.
            </p>
            <ChartContainer
              title="Sensitivitas GWM terhadap m1, m2 & M2"
              option={reserveSweepOption}
              height={260}
              embedded
            />
          </div>

          <div className="rounded border border-[#EDE9E0] bg-white p-3.5 space-y-2">
            <h3 className="text-sm font-bold text-[#121212]">
              Kebocoran Kartal (c) vs Cadangan Lebih (e)
            </h3>
            <p className="text-[11px] text-[#59554E]">
              Baik preferensi tunai masyarakat maupun penimbunan likuiditas bank sama-sama meredam multiplier M1.
            </p>
            <ChartContainer
              title="Sensitivitas Kebocoran Kartal & Cadangan Lebih"
              option={drainSweepOption}
              height={260}
              embedded
            />
          </div>

          <div className="rounded border border-[#EDE9E0] bg-white p-3.5 space-y-2">
            <h3 className="text-sm font-bold text-[#121212]">
              Skala Operasi Pasar Terbuka (OMO)
            </h3>
            <p className="text-[11px] text-[#59554E]">
              Suntikan OMO memperluas M1/M2 dan menekan suku bunga antarbank; penyerapan SRBI bekerja sebaliknya.
            </p>
            <ChartContainer
              title="Dampak OMO terhadap M1, M2 & Suku Bunga"
              option={omoSweepOption}
              height={260}
              embedded
            />
          </div>
        </div>
      )}

      {/* TAB 4: CASE STUDIES */}
      {activeTab === "cases" && (
        <div className="space-y-4">
          <div className="rounded border border-[#EDE9E0] bg-white p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-[#121212]">
                  Perbandingan Studi Kasus Bank Indonesia &amp; Teori Klasik
                </h3>
                <p className="text-[11px] text-[#59554E]">
                  Muat episode kebijakan moneter mana pun langsung ke kurva utama dan neraca T-account.
                </p>
              </div>
              <div className="flex items-center gap-1 rounded border border-[#D6D1C7] bg-[#FAF8F5] p-0.5">
                <button
                  type="button"
                  onClick={() => setCaseCompareMode("multiplier_supply")}
                  className={`rounded px-2.5 py-1 text-[11px] font-medium transition-colors ${
                    caseCompareMode === "multiplier_supply"
                      ? "bg-[#121212] text-white"
                      : "text-[#59554E] hover:text-[#121212]"
                  }`}
                >
                  Multiplier &amp; M2
                </button>
                <button
                  type="button"
                  onClick={() => setCaseCompareMode("reserves_drain")}
                  className={`rounded px-2.5 py-1 text-[11px] font-medium transition-colors ${
                    caseCompareMode === "reserves_drain"
                      ? "bg-[#121212] text-white"
                      : "text-[#59554E] hover:text-[#121212]"
                  }`}
                >
                  Cadangan &amp; Kartal
                </button>
              </div>
            </div>
            <ChartContainer
              title="Perbandingan Studi Kasus Ekonomi Moneter"
              option={benchmarkOption}
              height={275}
              embedded
            />
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            {benchmarkResults.map(({ cs, sim }) => {
              const isSelected = cs.id === selectedCaseId;
              return (
                <article
                  key={cs.id}
                  className={`flex flex-col justify-between rounded border p-3.5 space-y-3 transition-colors ${
                    isSelected
                      ? "border-[#121212] bg-[#FAF8F5]"
                      : "border-[#EDE9E0] bg-white hover:border-[#D6D1C7]"
                  }`}
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-[10px] font-semibold uppercase tracking-wider text-[#59554E]">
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
                      {cs.structuralLesson}
                    </p>
                  </div>
                  <div className="space-y-2 border-t border-[#EDE9E0] pt-2">
                    <div className="grid grid-cols-3 gap-1.5 text-center font-mono-tabular text-[11px]">
                      <div className="rounded border border-[#EDE9E0] bg-[#FAF8F5] px-1.5 py-1">
                        <div className="text-[9px] text-[#6E685E]">m₁</div>
                        <div className="font-semibold text-[#006BA2]">
                          {fmtNum(sim.m1Multiplier, 2)}×
                        </div>
                      </div>
                      <div className="rounded border border-[#EDE9E0] bg-[#FAF8F5] px-1.5 py-1">
                        <div className="text-[9px] text-[#6E685E]">M2</div>
                        <div className="font-semibold text-[#146C43]">
                          {fmtNum(sim.m2TrilIdr, 0)} T
                        </div>
                      </div>
                      <div className="rounded border border-[#EDE9E0] bg-[#FAF8F5] px-1.5 py-1">
                        <div className="text-[9px] text-[#6E685E]">PUAB</div>
                        <div className="font-semibold text-[#B45309]">
                          {fmtNum(sim.interbankRatePct, 2)}%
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

      {/* TAB 5: SAVED SCENARIOS */}
      {activeTab === "scenarios" && (
        <div className="space-y-4">
          <div className="flex flex-col gap-2 rounded border border-[#EDE9E0] bg-[#FAF8F5] p-3.5 sm:flex-row sm:items-center">
            <input
              type="text"
              value={scenarioName}
              onChange={(e) => setScenarioName(e.target.value)}
              placeholder="Nama skenario (mis. SRBI Ketat + GWM 12%)..."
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
                onClick={handleClearScenarios}
                className="inline-flex min-h-[36px] shrink-0 items-center justify-center gap-1.5 rounded border border-[#D6D1C7] bg-white px-3 py-1.5 text-xs font-medium text-[#E3120B] transition-colors hover:border-[#E3120B]"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                Hapus Semua
              </button>
            )}
          </div>

          {savedScenarios.length === 0 ? (
            <div className="rounded border border-dashed border-[#D6D1C7] bg-[#FAF8F5] px-4 py-8 text-center text-xs text-[#59554E]">
              Belum ada skenario tersimpan. Simpan hingga 6 konfigurasi kebijakan moneter untuk dibandingkan.
            </div>
          ) : (
            <div className="overflow-x-auto rounded border border-[#EDE9E0]">
              <table className="w-full min-w-[680px] border-collapse text-left text-xs">
                <thead className="bg-[#FAF8F5]">
                  <tr className="border-b border-[#D6D1C7] text-[10px] font-semibold uppercase tracking-wider text-[#59554E]">
                    <th className="py-2 pl-3 pr-2">Nama Skenario</th>
                    <th className="py-2 px-2">Kasus</th>
                    <th className="py-2 px-2">Sikap</th>
                    <th className="py-2 px-2 text-right">m₁ / m₂</th>
                    <th className="py-2 px-2 text-right">M1 (T)</th>
                    <th className="py-2 px-2 text-right">M2 (T)</th>
                    <th className="py-2 px-2 text-right">PUAB</th>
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
                      <td className="py-2 px-2 font-medium text-[#121212]">
                        {sc.policyStance}
                      </td>
                      <td className="py-2 px-2 text-right font-mono-tabular">
                        {fmtNum(sc.m1Multiplier, 2)}× / {fmtNum(sc.m2Multiplier, 2)}×
                      </td>
                      <td className="py-2 px-2 text-right font-mono-tabular text-[#006BA2]">
                        {fmtNum(sc.m1TrilIdr)}
                      </td>
                      <td className="py-2 px-2 text-right font-mono-tabular text-[#146C43]">
                        {fmtNum(sc.m2TrilIdr)}
                      </td>
                      <td className="py-2 px-2 text-right font-mono-tabular">
                        {fmtNum(sc.interbankRatePct, 2)}%
                      </td>
                      <td className="py-2 pl-2 pr-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedCaseId(sc.caseId);
                            setParams({ ...sc.params });
                            setActiveTab("model");
                            setStatusNotice({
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
                          onClick={() => handleDeleteScenario(sc.id)}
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
        </div>
      )}
    </section>
  );
}
