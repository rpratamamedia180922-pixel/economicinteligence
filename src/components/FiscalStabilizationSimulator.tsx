import { useMemo, useState } from "react";
import * as echarts from "echarts";
import {
  BarChart3,
  GitCompareArrows,
  Globe,
  Landmark,
  Plus,
  RotateCcw,
  Save,
  Sliders,
  Trash2,
  TrendingUp,
} from "lucide-react";
import { ChartContainer, TERMINAL_CHART_BASE } from "./ChartContainer";
import { KpiCard } from "./UiPrimitives";
import {
  COMPARISON_SERIES_COLORS,
  CyclicalStanceRating,
  DEFAULT_FISCAL_STABILIZATION_PARAMS,
  EXTERNAL_SHOCK_TEMPLATES,
  ExternalShockId,
  FISCAL_STABILIZATION_CASE_STUDIES,
  FISCAL_STABILIZATION_PRESETS,
  FiscalStabilizationCaseStudy,
  FiscalStabilizationParams,
  SavedFiscalStabilizationScenario,
  ScenarioComparisonSlotInput,
  buildCounterCyclicalSweep,
  buildShockScenarioParams,
  buildWindfallSavingSweep,
  clearFiscalStabilizationScenarios,
  compareMultiScenarios,
  deleteFiscalStabilizationScenario,
  loadSavedFiscalStabilizationScenarios,
  runFiscalStabilizationSimulation,
  saveFiscalStabilizationScenario,
} from "../engines/fiscalStabilizationEngine";

type FiscalSalTab =
  | "cycle"
  | "compare"
  | "benchmarks"
  | "sensitivity"
  | "cases";

type ComparisonSourceKind =
  | { type: "active" }
  | { type: "shock"; shockId: ExternalShockId }
  | { type: "preset"; presetId: string }
  | { type: "saved"; savedId: string };

interface ComparisonSlotConfig {
  id: string;
  slotLabel: string;
  source: ComparisonSourceKind;
  shockAmplitudeOverride?: number;
}

const DEFAULT_SLOT_CONFIGS: ComparisonSlotConfig[] = [
  {
    id: "cmp_a",
    slotLabel: "Skenario A",
    source: { type: "active" },
  },
  {
    id: "cmp_b",
    slotLabel: "Skenario B",
    source: { type: "shock", shockId: "commodity_supercycle" },
  },
  {
    id: "cmp_c",
    slotLabel: "Skenario C",
    source: { type: "shock", shockId: "global_recession" },
  },
];

function encodeSourceValue(source: ComparisonSourceKind): string {
  if (source.type === "active") return "active";
  if (source.type === "shock") return `shock:${source.shockId}`;
  if (source.type === "preset") return `preset:${source.presetId}`;
  return `saved:${source.savedId}`;
}

function decodeSourceValue(raw: string): ComparisonSourceKind {
  if (raw === "active") return { type: "active" };
  if (raw.startsWith("shock:")) {
    return { type: "shock", shockId: raw.slice(6) as ExternalShockId };
  }
  if (raw.startsWith("preset:")) {
    return { type: "preset", presetId: raw.slice(7) };
  }
  if (raw.startsWith("saved:")) {
    return { type: "saved", savedId: raw.slice(6) };
  }
  return { type: "active" };
}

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

function ratingColor(rating: CyclicalStanceRating): string {
  if (rating === "Prosiklikal Rentan") return "#E3120B";
  if (rating === "Netral / Terbatas") return "#B45309";
  return "#146C43";
}

interface SalSliderSpec {
  key: keyof FiscalStabilizationParams;
  label: string;
  min: number;
  max: number;
  step: number;
  unit: string;
  digits: number;
  hint: string;
}

const SAL_SLIDER_GROUPS: Array<{
  title: string;
  items: SalSliderSpec[];
}> = [
  {
    title: "Kaidah Dana Stabilisasi SAL & Siklus Komoditas",
    items: [
      {
        key: "initialSalPctGdp",
        label: "Saldo Awal Dana Stabilisasi SAL",
        min: 0.0,
        max: 8.0,
        step: 0.2,
        unit: "% PDB",
        digits: 1,
        hint: "Posisi kas cadangan awal APBN (RI pasca-windfall komoditas sekitar 2,0–2,5% PDB).",
      },
      {
        key: "cycleShockAmplitudePct",
        label: "Amplitudo Siklus Boom–Bust & Komoditas",
        min: 1.0,
        max: 6.0,
        step: 0.2,
        unit: "% PDB",
        digits: 1,
        hint: "Besarnya ayunan output gap dari puncak boom menuju palung kontraksi ekonomi.",
      },
      {
        key: "windfallSavingRulePct",
        label: "Aturan Penyisihan Windfall ke SAL",
        min: 0,
        max: 100,
        step: 5,
        unit: "%",
        digits: 0,
        hint: "Persentase surplus penerimaan siklikal saat boom yang wajib ditabung ke SAL.",
      },
      {
        key: "counterCyclicalResponse",
        label: "Koefisien Respon Kontra-Siklis Belanja",
        min: -0.6,
        max: 1.2,
        step: 0.05,
        unit: "x",
        digits: 2,
        hint: "Negatif = prosiklikal (boros saat boom, potong saat krisis); Positif = menstabilkan siklus.",
      },
    ],
  },
  {
    title: "Batas Hukum APBN, Elastisitas & Penyangga Kas",
    items: [
      {
        key: "statutoryDeficitLimitPct",
        label: "Batas Defisit Statuter (UU Keuangan Negara)",
        min: 2.0,
        max: 6.0,
        step: 0.25,
        unit: "% PDB",
        digits: 2,
        hint: "Plafon defisit APBN reguler 3,0% PDB atau kelonggaran klausul escape krisis hingga 6,0%.",
      },
      {
        key: "revenueCycleElasticity",
        label: "Elastisitas Pajak & PNBP thd Siklus",
        min: 0.6,
        max: 1.8,
        step: 0.05,
        unit: "x",
        digits: 2,
        hint: "Kepekaan penerimaan negara terhadap naik-turunnya output gap dan harga komoditas.",
      },
      {
        key: "fiscalMultiplier",
        label: "Pengganda Fiskal Stabilisasi",
        min: 0.4,
        max: 1.8,
        step: 0.05,
        unit: "x",
        digits: 2,
        hint: "Dampak stimulus belanja kontra-siklis terhadap peredaman ayunan output gap.",
      },
      {
        key: "minSalReserveFloorPct",
        label: "Batas Cadangan Kas Minimal SAL",
        min: 0.0,
        max: 2.5,
        step: 0.1,
        unit: "% PDB",
        digits: 1,
        hint: "Saldo pengaman kas negara yang tidak boleh dicairkan untuk menjaga likuiditas APBN.",
      },
    ],
  },
];

export function FiscalStabilizationSimulator() {
  const [selectedCaseId, setSelectedCaseId] = useState<string>(
    FISCAL_STABILIZATION_CASE_STUDIES[0].id
  );
  const [params, setParams] = useState<FiscalStabilizationParams>({
    ...DEFAULT_FISCAL_STABILIZATION_PARAMS,
  });
  const [activeTab, setActiveTab] = useState<FiscalSalTab>("cycle");
  const [scenarioName, setScenarioName] = useState("");
  const [savedScenarios, setSavedScenarios] = useState<
    SavedFiscalStabilizationScenario[]
  >(() => loadSavedFiscalStabilizationScenarios());
  const [slotConfigs, setSlotConfigs] = useState<ComparisonSlotConfig[]>(
    DEFAULT_SLOT_CONFIGS
  );
  const [secondaryCompareMetric, setSecondaryCompareMetric] = useState<
    "sal" | "overall" | "gap"
  >("sal");

  const activeCase: FiscalStabilizationCaseStudy = useMemo(
    () =>
      FISCAL_STABILIZATION_CASE_STUDIES.find((c) => c.id === selectedCaseId) ??
      FISCAL_STABILIZATION_CASE_STUDIES[0],
    [selectedCaseId]
  );

  const result = useMemo(
    () => runFiscalStabilizationSimulation(params),
    [params]
  );
  const windfallSweep = useMemo(
    () => buildWindfallSavingSweep(params),
    [params]
  );
  const responseSweep = useMemo(
    () => buildCounterCyclicalSweep(params),
    [params]
  );

  const resolvedSlots = useMemo<ScenarioComparisonSlotInput[]>(() => {
    return slotConfigs.map((cfg, idx) => {
      let resolvedParams: FiscalStabilizationParams = { ...params };
      let title = `${cfg.slotLabel}: Konfigurasi Aktif`;
      let shockLabel = `Siklus ±${fmtNum(params.cycleShockAmplitudePct, 1)}% PDB`;

      if (cfg.source.type === "shock") {
        const shockId = cfg.source.shockId;
        const tpl =
          EXTERNAL_SHOCK_TEMPLATES.find((t) => t.id === shockId) ??
          EXTERNAL_SHOCK_TEMPLATES[0];
        resolvedParams = buildShockScenarioParams(params, tpl.id);
        title = `${cfg.slotLabel}: ${tpl.shortLabel}`;
        shockLabel = tpl.label;
      } else if (cfg.source.type === "preset") {
        const presetId = cfg.source.presetId;
        const preset =
          FISCAL_STABILIZATION_PRESETS.find((p) => p.id === presetId) ??
          FISCAL_STABILIZATION_PRESETS[0];
        resolvedParams = { ...preset.params };
        title = `${cfg.slotLabel}: ${preset.label}`;
        shockLabel = `Siklus ±${fmtNum(preset.params.cycleShockAmplitudePct, 1)}% PDB`;
      } else if (cfg.source.type === "saved") {
        const savedId = cfg.source.savedId;
        const saved = savedScenarios.find((s) => s.id === savedId);
        if (saved) {
          resolvedParams = { ...saved.params };
          title = `${cfg.slotLabel}: ${saved.name}`;
          shockLabel = `Siklus ±${fmtNum(saved.params.cycleShockAmplitudePct, 1)}% PDB`;
        }
      }

      if (typeof cfg.shockAmplitudeOverride === "number") {
        resolvedParams = {
          ...resolvedParams,
          cycleShockAmplitudePct: cfg.shockAmplitudeOverride,
        };
        shockLabel = `Guncangan ±${fmtNum(cfg.shockAmplitudeOverride, 1)}% PDB`;
      }

      return {
        id: cfg.id,
        title,
        shockLabel,
        color: COMPARISON_SERIES_COLORS[idx % COMPARISON_SERIES_COLORS.length],
        params: resolvedParams,
      };
    });
  }, [slotConfigs, params, savedScenarios]);

  const multiComparison = useMemo(
    () => compareMultiScenarios(resolvedSlots),
    [resolvedSlots]
  );

  const handleUpdateSlotSource = (slotId: string, rawSource: string) => {
    const nextSource = decodeSourceValue(rawSource);
    setSlotConfigs((prev) =>
      prev.map((s) =>
        s.id === slotId
          ? { ...s, source: nextSource, shockAmplitudeOverride: undefined }
          : s
      )
    );
  };

  const handleUpdateSlotShockAmplitude = (slotId: string, amp: number) => {
    setSlotConfigs((prev) =>
      prev.map((s) =>
        s.id === slotId ? { ...s, shockAmplitudeOverride: amp } : s
      )
    );
  };

  const handleAddComparisonSlot = () => {
    setSlotConfigs((prev) => {
      if (prev.length >= 4) return prev;
      const letters = ["A", "B", "C", "D"];
      const nextLetter = letters[prev.length] ?? String(prev.length + 1);
      return [
        ...prev,
        {
          id: `cmp_${Date.now()}_${prev.length}`,
          slotLabel: `Skenario ${nextLetter}`,
          source: { type: "shock", shockId: "stagflation_pressure" },
        },
      ];
    });
  };

  const handleRemoveComparisonSlot = (slotId: string) => {
    setSlotConfigs((prev) => {
      if (prev.length <= 2) return prev;
      const letters = ["A", "B", "C", "D"];
      return prev
        .filter((s) => s.id !== slotId)
        .map((s, idx) => ({
          ...s,
          slotLabel: `Skenario ${letters[idx] ?? String(idx + 1)}`,
        }));
    });
  };

  const handleResetComparisonSlots = () => {
    setSlotConfigs(DEFAULT_SLOT_CONFIGS);
  };

  const updateParam = (key: keyof FiscalStabilizationParams, value: number) => {
    setParams((prev) => ({ ...prev, [key]: value }));
  };

  const handleSelectCase = (caseId: string) => {
    const found = FISCAL_STABILIZATION_CASE_STUDIES.find(
      (c) => c.id === caseId
    );
    if (!found) return;
    setSelectedCaseId(caseId);
    setParams({ ...found.params });
  };

  const handleApplyPreset = (presetParams: FiscalStabilizationParams) => {
    setParams({ ...presetParams });
  };

  const handleReset = () => {
    setParams({ ...activeCase.params });
  };

  const handleSaveScenario = () => {
    const label =
      scenarioName.trim() ||
      `Windfall ${params.windfallSavingRulePct}% · Respon ${fmtNum(params.counterCyclicalResponse, 2)}x`;
    const next = saveFiscalStabilizationScenario(
      label,
      activeCase,
      params,
      result
    );
    setSavedScenarios(next);
    setScenarioName("");
  };

  const handleLoadSaved = (item: SavedFiscalStabilizationScenario) => {
    setSelectedCaseId(item.caseId);
    setParams({ ...item.params });
    setActiveTab("cycle");
  };

  const handleDeleteSaved = (id: string) => {
    setSavedScenarios(deleteFiscalStabilizationScenario(id));
  };

  const handleClearSaved = () => {
    setSavedScenarios(clearFiscalStabilizationScenarios());
  };

  // Chart 1: 10-Year Cycle, Output Gap Smoothing, Market Deficit & SAL Stock
  const cycleOption = useMemo<echarts.EChartsOption>(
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
      grid: { left: 52, right: 54, top: 40, bottom: 28 },
      xAxis: {
        type: "category",
        data: result.trajectory.map(
          (pt) => `${pt.label}\n(${pt.phaseLabel})`
        ),
        axisLabel: { color: "#59554E", fontSize: 9.5, interval: 0 },
      },
      yAxis: [
        {
          type: "value",
          name: "Output Gap & Arus (% PDB)",
          nameTextStyle: { color: "#59554E", fontSize: 10 },
          axisLabel: { color: "#59554E", fontSize: 10, formatter: "{value}%" },
          splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
        },
        {
          type: "value",
          name: "Stok SAL & Defisit (% PDB)",
          nameTextStyle: { color: "#146C43", fontSize: 10 },
          axisLabel: { color: "#146C43", fontSize: 10, formatter: "{value}%" },
          splitLine: { show: false },
        },
      ],
      series: [
        {
          name: "Output Gap Pra-Kebijakan (%)",
          type: "line",
          smooth: true,
          data: result.trajectory.map((pt) => pt.rawOutputGapPct),
          lineStyle: { color: "#8C857B", width: 2, type: "dashed" },
          itemStyle: { color: "#8C857B" },
        },
        {
          name: "Output Gap Terstabilisasi (%)",
          type: "line",
          smooth: true,
          data: result.trajectory.map((pt) => pt.stabilizedOutputGapPct),
          lineStyle: { color: "#006BA2", width: 2.5 },
          itemStyle: { color: "#006BA2" },
        },
        {
          name: "Arus Tabung/Cair SAL (% PDB)",
          type: "bar",
          barMaxWidth: 20,
          data: result.trajectory.map((pt) => ({
            value: pt.salFlowPctGdp,
            itemStyle: {
              color: pt.salFlowPctGdp >= 0 ? "#146C43" : "#B45309",
            },
          })),
        },
        {
          name: "Stok Dana Stabilisasi SAL (% PDB)",
          type: "line",
          yAxisIndex: 1,
          smooth: true,
          data: result.trajectory.map((pt) => pt.salStockPctGdp),
          lineStyle: { color: "#146C43", width: 2.5 },
          itemStyle: { color: "#146C43" },
        },
        {
          name: "Defisit Pembiayaan Utang (% PDB)",
          type: "line",
          yAxisIndex: 1,
          data: result.trajectory.map((pt) => pt.marketFinancedDeficitPct),
          lineStyle: { color: "#E3120B", width: 2, type: "dotted" },
          itemStyle: { color: "#E3120B" },
          markLine: {
            silent: true,
            symbol: "none",
            lineStyle: { color: "#E3120B", type: "dashed", width: 1 },
            data: [{ yAxis: params.statutoryDeficitLimitPct }],
          },
        },
      ],
    }),
    [result.trajectory, params.statutoryDeficitLimitPct]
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
          name: "Reduksi Volatilitas (%)",
          nameTextStyle: { color: "#146C43", fontSize: 10 },
          axisLabel: { color: "#146C43", fontSize: 10, formatter: "{value}%" },
          splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
        },
        {
          type: "value",
          name: "SAL Akhir (% PDB)",
          nameTextStyle: { color: "#006BA2", fontSize: 10 },
          axisLabel: { color: "#006BA2", fontSize: 10, formatter: "{value}%" },
          splitLine: { show: false },
        },
      ],
      series: [
        {
          name: "Reduksi Volatilitas Output Gap (%)",
          type: "bar",
          barMaxWidth: 30,
          data: result.policyBenchmarks.map((b) => ({
            value: b.volatilityReductionPct,
            itemStyle: {
              color: b.volatilityReductionPct >= 0 ? "#146C43" : "#E3120B",
            },
          })),
        },
        {
          name: "Saldo SAL Akhir (% PDB)",
          type: "line",
          yAxisIndex: 1,
          data: result.policyBenchmarks.map((b) => b.terminalSalPctGdp),
          lineStyle: { color: "#006BA2", width: 2.5 },
          itemStyle: { color: "#006BA2" },
        },
      ],
    }),
    [result.policyBenchmarks]
  );

  // Chart 3A: Windfall Saving Rule Sweep
  const windfallSweepOption = useMemo<echarts.EChartsOption>(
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
        name: "Aturan Penyisihan Windfall ke SAL (%)",
        nameLocation: "middle",
        nameGap: 22,
        data: windfallSweep.map((s) => `${s.paramValue}%`),
        nameTextStyle: { color: "#59554E", fontSize: 10 },
        axisLabel: { color: "#59554E", fontSize: 10 },
      },
      yAxis: [
        {
          type: "value",
          name: "Stok SAL & Defisit (% PDB)",
          nameTextStyle: { color: "#146C43", fontSize: 10 },
          axisLabel: { color: "#146C43", fontSize: 10, formatter: "{value}%" },
          splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
        },
        {
          type: "value",
          name: "Reduksi Volatilitas (%)",
          nameTextStyle: { color: "#006BA2", fontSize: 10 },
          axisLabel: { color: "#006BA2", fontSize: 10, formatter: "{value}%" },
          splitLine: { show: false },
        },
      ],
      series: [
        {
          name: "Saldo SAL Akhir (% PDB)",
          type: "bar",
          barMaxWidth: 24,
          data: windfallSweep.map((s) => s.terminalSalPctGdp),
          itemStyle: { color: "#146C43" },
        },
        {
          name: "Puncak Defisit Pembiayaan Utang (% PDB)",
          type: "line",
          data: windfallSweep.map((s) => s.peakMarketDeficitPct),
          lineStyle: { color: "#E3120B", width: 2 },
          itemStyle: { color: "#E3120B" },
        },
        {
          name: "Reduksi Volatilitas Output (%)",
          type: "line",
          yAxisIndex: 1,
          data: windfallSweep.map((s) => s.volatilityReductionPct),
          lineStyle: { color: "#006BA2", width: 2.5 },
          itemStyle: { color: "#006BA2" },
        },
      ],
    }),
    [windfallSweep]
  );

  // Chart 3B: Counter-Cyclical Response Sweep
  const responseSweepOption = useMemo<echarts.EChartsOption>(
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
        name: "Koefisien Respon Belanja (− Prosiklikal / + Kontra-Siklis)",
        nameLocation: "middle",
        nameGap: 22,
        data: responseSweep.map(
          (s) => `${s.paramValue >= 0 ? "+" : ""}${s.paramValue.toFixed(1)}x`
        ),
        nameTextStyle: { color: "#59554E", fontSize: 10 },
        axisLabel: { color: "#59554E", fontSize: 10 },
      },
      yAxis: [
        {
          type: "value",
          name: "Reduksi Volatilitas (%)",
          nameTextStyle: { color: "#146C43", fontSize: 10 },
          axisLabel: { color: "#146C43", fontSize: 10, formatter: "{value}%" },
          splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
        },
        {
          type: "value",
          name: "Skor Kontra-Siklis",
          min: -100,
          max: 100,
          nameTextStyle: { color: "#006BA2", fontSize: 10 },
          axisLabel: { color: "#006BA2", fontSize: 10 },
          splitLine: { show: false },
        },
      ],
      series: [
        {
          name: "Reduksi Volatilitas Output Gap (%)",
          type: "bar",
          barMaxWidth: 24,
          data: responseSweep.map((s) => ({
            value: s.volatilityReductionPct,
            itemStyle: {
              color: s.volatilityReductionPct >= 0 ? "#146C43" : "#E3120B",
            },
          })),
        },
        {
          name: "Skor Kontra-Siklisitas (−100 s.d. +100)",
          type: "line",
          yAxisIndex: 1,
          data: responseSweep.map((s) => s.counterCyclicalScore),
          lineStyle: { color: "#006BA2", width: 2.5 },
          itemStyle: { color: "#006BA2" },
        },
      ],
    }),
    [responseSweep]
  );

  // Chart 4A: Multi-Scenario Side-by-Side Deficit Projection Overlay
  const multiDeficitCompareOption = useMemo<echarts.EChartsOption>(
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
      grid: { left: 52, right: 24, top: 42, bottom: 28 },
      xAxis: {
        type: "category",
        data: multiComparison.years,
        axisLabel: { color: "#59554E", fontSize: 10 },
      },
      yAxis: {
        type: "value",
        name: "Defisit Pembiayaan Utang (% PDB)",
        min: 0,
        nameTextStyle: { color: "#59554E", fontSize: 10 },
        axisLabel: { color: "#59554E", fontSize: 10, formatter: "{value}%" },
        splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
      },
      series: multiComparison.entries.map((entry, idx) => ({
        name: entry.title,
        type: "line",
        smooth: true,
        data: entry.result.trajectory.map((pt) => pt.marketFinancedDeficitPct),
        lineStyle: { color: entry.color, width: 2.5 },
        itemStyle: { color: entry.color },
        ...(idx === 0
          ? {
              markLine: {
                silent: true,
                symbol: "none",
                lineStyle: { color: "#E3120B", type: "dashed", width: 1.5 },
                label: {
                  formatter: `Batas ${fmtNum(params.statutoryDeficitLimitPct, 1)}%`,
                  color: "#E3120B",
                  fontSize: 10,
                  position: "insideEndTop",
                },
                data: [{ yAxis: params.statutoryDeficitLimitPct }],
              },
            }
          : {}),
      })),
    }),
    [multiComparison, params.statutoryDeficitLimitPct]
  );

  // Chart 4B: Multi-Scenario Secondary Metric Overlay (SAL Stock / Overall Balance / Stabilized Output Gap)
  const multiSecondaryCompareOption = useMemo<echarts.EChartsOption>(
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
      grid: { left: 52, right: 24, top: 42, bottom: 28 },
      xAxis: {
        type: "category",
        data: multiComparison.years,
        axisLabel: { color: "#59554E", fontSize: 10 },
      },
      yAxis: {
        type: "value",
        name:
          secondaryCompareMetric === "sal"
            ? "Stok Dana SAL (% PDB)"
            : secondaryCompareMetric === "overall"
              ? "Keseimbangan Anggaran (% PDB)"
              : "Output Gap Terstabilisasi (% PDB)",
        nameTextStyle: { color: "#59554E", fontSize: 10 },
        axisLabel: { color: "#59554E", fontSize: 10, formatter: "{value}%" },
        splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
      },
      series: multiComparison.entries.map((entry) => ({
        name: entry.title,
        type: "line",
        smooth: true,
        data: entry.result.trajectory.map((pt) =>
          secondaryCompareMetric === "sal"
            ? pt.salStockPctGdp
            : secondaryCompareMetric === "overall"
              ? pt.overallBalancePct
              : pt.stabilizedOutputGapPct
        ),
        lineStyle: { color: entry.color, width: 2.5 },
        itemStyle: { color: entry.color },
      })),
    }),
    [multiComparison, secondaryCompareMetric]
  );

  return (
    <section
      id="fiscal-stabilization-simulator"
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
            Simulator Kaidah Fiskal Kontra-Siklis &amp; Dana Stabilisasi (SAL)
          </h2>
          <p className="text-xs sm:text-sm leading-relaxed text-[#59554E]">
            Simulasikan siklus boom–bust 10 tahun untuk menguji aturan penyisihan windfall ke Saldo Anggaran Lebih (SAL), pencairan penyangga saat resesi tanpa menembus batas defisit UU Keuangan Negara 3% PDB, serta risiko bias prosiklikal.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            className="inline-flex items-center rounded border px-2.5 py-1 text-[11px] font-semibold"
            style={{
              borderColor: ratingColor(result.stanceRating),
              color: ratingColor(result.stanceRating),
              backgroundColor: "#FAF8F5",
            }}
          >
            Postur Siklus: {result.stanceRating}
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
              htmlFor="sal-case-select"
              className="text-[11px] font-semibold uppercase tracking-wider text-[#59554E]"
            >
              Studi Kasus APBN &amp; Teori Klasik
            </label>
            <span className="font-mono-tabular text-[11px] text-[#787268]">
              {activeCase.period}
            </span>
          </div>
          <select
            id="sal-case-select"
            value={selectedCaseId}
            onChange={(e) => handleSelectCase(e.target.value)}
            className="w-full rounded border border-[#D6D1C7] bg-white px-2.5 py-1.5 text-xs font-medium text-[#121212] focus:border-[#006BA2] focus:outline-none"
          >
            {FISCAL_STABILIZATION_CASE_STUDIES.map((cs) => (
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
            Skenario Cepat Desain Kaidah Fiskal
          </div>
          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 xl:grid-cols-3">
            {FISCAL_STABILIZATION_PRESETS.map((preset) => (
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
          title="Saldo SAL Akhir (Thn ke-10)"
          value={`${fmtNum(result.terminalSalPctGdp, 2)}% PDB`}
          deltaText={`Puncak ${fmtNum(result.salPeakPctGdp, 2)}% · Total pencairan krisis ${fmtNum(result.totalSalDrawdownPctGdp, 2)}% PDB`}
          deltaTone={
            result.terminalSalPctGdp >= params.minSalReserveFloorPct + 0.4
              ? "positive"
              : "warning"
          }
        />
        <KpiCard
          title="Skor Kontra-Siklisitas"
          value={`${result.counterCyclicalScore > 0 ? "+" : ""}${fmtNum(result.counterCyclicalScore, 1)}`}
          deltaText={`Postur: ${result.stanceRating} (−100 prosiklikal s.d. +100 kontra-siklis)`}
          deltaTone={
            result.stanceRating === "Kontra-Siklis Sehat"
              ? "positive"
              : result.stanceRating === "Netral / Terbatas"
                ? "warning"
                : "negative"
          }
        />
        <KpiCard
          title="Puncak Defisit Pembiayaan Utang"
          value={`${fmtNum(result.peakMarketDeficitPct, 2)}% PDB`}
          deltaText={`Margin batas ${fmtNum(params.statutoryDeficitLimitPct, 1)}%: ${fmtSignedPct(result.deficitLimitMarginPct, 2)} · Pelanggaran ${result.breachYearsCount} thn`}
          deltaTone={
            result.breachYearsCount === 0
              ? "positive"
              : result.breachYearsCount <= 1
                ? "warning"
                : "negative"
          }
        />
        <KpiCard
          title="Stabilisator Volatilitas PDB"
          value={fmtSignedPct(result.volatilityReductionPct, 1)}
          deltaText={`Simpangan baku ${fmtNum(result.rawOutputVolatilityPct, 2)}% → ${fmtNum(result.stabilizedOutputVolatilityPct, 2)}% PDB`}
          deltaTone={
            result.volatilityReductionPct >= 15
              ? "positive"
              : result.volatilityReductionPct >= 0
                ? "warning"
                : "negative"
          }
        />
      </div>

      {/* Main Split Layout */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Controls Column */}
        <div className="lg:col-span-4 space-y-4">
          {SAL_SLIDER_GROUPS.map((group) => (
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
                          htmlFor={`sal-slider-${spec.key}`}
                          className="font-medium text-[#121212]"
                        >
                          {spec.label}
                        </label>
                        <span className="font-mono-tabular font-semibold text-[#006BA2]">
                          {val > 0 && spec.key === "counterCyclicalResponse"
                            ? "+"
                            : ""}
                          {fmtNum(val, spec.digits)} {spec.unit}
                        </span>
                      </div>
                      <input
                        id={`sal-slider-${spec.key}`}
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
            aria-label="Tampilan analisis kaidah fiskal kontra-siklis dan SAL"
            className="flex flex-wrap gap-1.5 border-b border-[#EDE9E0] pb-2"
          >
            {[
              {
                id: "cycle" as FiscalSalTab,
                label: "Dinamika Siklus & SAL 10 Thn",
                icon: TrendingUp,
              },
              {
                id: "compare" as FiscalSalTab,
                label: "Perbandingan Multi-Skenario",
                icon: GitCompareArrows,
              },
              {
                id: "benchmarks" as FiscalSalTab,
                label: "Komparasi 4 Kaidah Fiskal",
                icon: BarChart3,
              },
              {
                id: "sensitivity" as FiscalSalTab,
                label: "Sensitivitas Windfall & Respon",
                icon: Sliders,
              },
              {
                id: "cases" as FiscalSalTab,
                label: "Kasus APBN, Klasik & Tersimpan",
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
                  className={`inline-flex min-h-[34px] items-center gap-1.5 whitespace-nowrap shrink-0 rounded px-3 py-1.5 text-xs font-medium transition-colors ${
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

          {activeTab === "cycle" && (
            <div className="space-y-4">
              <div className="rounded border border-[#E6E2DA] bg-[#FAF8F5] p-3">
                <ChartContainer
                  title="Lintasan Siklus Boom–Bust, Akumulasi & Pencairan SAL, serta Stabilisasi Output Gap (2025–2034)"
                  subtitle="Memperlihatkan bagaimana tabungan windfall saat boom menyediakan bantalan SAL untuk menahan kontraksi resesi tanpa melampaui batas defisit utang."
                  option={cycleOption}
                  height={335}
                  embedded
                />
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <div className="rounded border border-[#E6E2DA] bg-[#FAF8F5] p-3 space-y-1">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[#006BA2]">
                    Diagnosis Keseimbangan Siklikal &amp; SAL
                  </div>
                  <p className="text-xs leading-relaxed text-[#121212]">
                    {result.diagnosisText}
                  </p>
                </div>
                <div className="rounded border border-[#E6E2DA] bg-[#FAF8F5] p-3 space-y-1">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[#146C43]">
                    Evaluasi Kaidah Fiskal &amp; Pengaman UU
                  </div>
                  <p className="text-xs leading-relaxed text-[#121212]">
                    {result.ruleAdviceText}
                  </p>
                </div>
              </div>
            </div>
          )}

          {activeTab === "compare" && (
            <div className="space-y-4">
              {/* Top Slot Configuration Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-[#E6E2DA] bg-[#FAF8F5] p-3">
                <div className="space-y-0.5">
                  <div className="text-xs font-semibold text-[#121212]">
                    Konfigurasi Uji Guncangan Eksternal Berdampingan (2–4 Skenario)
                  </div>
                  <div className="text-[11px] text-[#59554E]">
                    Bandingkan proyeksi defisit pembiayaan utang dan ketahanan SAL antara aturan aktif, guncangan komoditas, resesi global, preset, atau skenario tersimpan.
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {slotConfigs.length < 4 && (
                    <button
                      type="button"
                      onClick={handleAddComparisonSlot}
                      className="inline-flex min-h-[34px] items-center gap-1.5 whitespace-nowrap shrink-0 rounded border border-[#006BA2] bg-white px-3 py-1.5 text-xs font-medium text-[#006BA2] hover:bg-[#FAF8F5]"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      Tambah Skenario
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleResetComparisonSlots}
                    className="inline-flex min-h-[34px] items-center gap-1.5 whitespace-nowrap shrink-0 rounded border border-[#D6D1C7] bg-white px-3 py-1.5 text-xs font-medium text-[#121212] hover:border-[#121212]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    Reset 3 Guncangan
                  </button>
                </div>
              </div>

              {/* Side-by-Side Scenario Slot Selectors */}
              <div
                className={`grid grid-cols-1 gap-3 ${
                  slotConfigs.length === 2
                    ? "md:grid-cols-2"
                    : slotConfigs.length === 4
                      ? "md:grid-cols-2 xl:grid-cols-4"
                      : "md:grid-cols-3"
                }`}
              >
                {slotConfigs.map((cfg, idx) => {
                  const entry = multiComparison.entries[idx];
                  const slotColor =
                    COMPARISON_SERIES_COLORS[
                      idx % COMPARISON_SERIES_COLORS.length
                    ];
                  const activeAmp = entry
                    ? entry.result.params.cycleShockAmplitudePct
                    : params.cycleShockAmplitudePct;
                  return (
                    <div
                      key={cfg.id}
                      className="rounded border border-[#D6D1C7] bg-[#FAF8F5] p-3 space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="inline-block h-2.5 w-2.5 shrink-0 rounded-xs"
                            style={{ backgroundColor: slotColor }}
                            aria-hidden="true"
                          />
                          <span className="truncate text-xs font-semibold text-[#121212]">
                            {cfg.slotLabel}
                          </span>
                        </div>
                        {slotConfigs.length > 2 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveComparisonSlot(cfg.id)}
                            aria-label={`Hapus ${cfg.slotLabel}`}
                            className="rounded p-1 text-[#787268] hover:bg-white hover:text-[#E3120B]"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        )}
                      </div>

                      <div className="space-y-1">
                        <label
                          htmlFor={`cmp-source-${cfg.id}`}
                          className="block text-[10px] font-medium text-[#59554E]"
                        >
                          Sumber Aturan &amp; Guncangan
                        </label>
                        <select
                          id={`cmp-source-${cfg.id}`}
                          value={encodeSourceValue(cfg.source)}
                          onChange={(e) =>
                            handleUpdateSlotSource(cfg.id, e.target.value)
                          }
                          className="w-full rounded border border-[#D6D1C7] bg-white px-2 py-1.5 text-[11px] font-medium text-[#121212] focus:border-[#006BA2] focus:outline-none"
                        >
                          <optgroup label="Konfigurasi Aktif & Uji Guncangan">
                            <option value="active">
                              Konfigurasi Aktif Saat Ini
                            </option>
                            {EXTERNAL_SHOCK_TEMPLATES.map((tpl) => (
                              <option
                                key={tpl.id}
                                value={`shock:${tpl.id}`}
                              >
                                Uji Guncangan: {tpl.shortLabel}
                              </option>
                            ))}
                          </optgroup>
                          <optgroup label="Preset Kaidah Fiskal">
                            {FISCAL_STABILIZATION_PRESETS.map((pr) => (
                              <option key={pr.id} value={`preset:${pr.id}`}>
                                Preset: {pr.label}
                              </option>
                            ))}
                          </optgroup>
                          {savedScenarios.length > 0 && (
                            <optgroup label="Skenario Tersimpan Lokal">
                              {savedScenarios.map((sv) => (
                                <option key={sv.id} value={`saved:${sv.id}`}>
                                  Tersimpan: {sv.name}
                                </option>
                              ))}
                            </optgroup>
                          )}
                        </select>
                      </div>

                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-[10px]">
                          <label
                            htmlFor={`cmp-amp-${cfg.id}`}
                            className="text-[#59554E]"
                          >
                            Amplitudo Guncangan
                          </label>
                          <span className="font-mono-tabular font-semibold text-[#006BA2]">
                            ±{fmtNum(activeAmp, 1)}% PDB
                          </span>
                        </div>
                        <input
                          id={`cmp-amp-${cfg.id}`}
                          type="range"
                          min={1.0}
                          max={6.0}
                          step={0.2}
                          value={activeAmp}
                          onChange={(e) =>
                            handleUpdateSlotShockAmplitude(
                              cfg.id,
                              Number(e.target.value)
                            )
                          }
                          className="w-full accent-[#006BA2] cursor-pointer"
                        />
                      </div>

                      {entry && (
                        <div className="border-t border-[#E6E2DA] pt-2 grid grid-cols-2 gap-2 text-[11px]">
                          <div>
                            <div className="text-[10px] text-[#59554E]">
                              Puncak Defisit
                            </div>
                            <div className="font-mono-tabular font-bold text-[#121212]">
                              {fmtNum(entry.result.peakMarketDeficitPct, 2)}% PDB
                            </div>
                          </div>
                          <div>
                            <div className="text-[10px] text-[#59554E]">
                              SAL Akhir
                            </div>
                            <div className="font-mono-tabular font-bold text-[#146C43]">
                              {fmtNum(entry.result.terminalSalPctGdp, 2)}% PDB
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Dual Side-by-Side Trajectory Charts */}
              <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
                <div className="rounded border border-[#E6E2DA] bg-[#FAF8F5] p-3">
                  <ChartContainer
                    title="Proyeksi Defisit Pembiayaan Utang Lintas Skenario (2025–2034)"
                    subtitle="Garis putus-putus menandai batas defisit statuter; skenario dengan cadangan SAL cukup menahan lonjakan penerbitan SBN."
                    option={multiDeficitCompareOption}
                    height={300}
                    embedded
                  />
                </div>

                <div className="rounded border border-[#E6E2DA] bg-[#FAF8F5] p-3 space-y-2">
                  <div className="flex flex-wrap items-center justify-end gap-1">
                    {[
                      { id: "sal" as const, label: "Stok SAL" },
                      { id: "overall" as const, label: "Keseimbangan Total" },
                      { id: "gap" as const, label: "Output Gap" },
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setSecondaryCompareMetric(opt.id)}
                        className={`rounded px-2 py-1 text-[10px] font-medium whitespace-nowrap shrink-0 transition-colors ${
                          secondaryCompareMetric === opt.id
                            ? "bg-[#121212] text-white"
                            : "bg-white text-[#59554E] border border-[#D6D1C7] hover:text-[#121212]"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                  <ChartContainer
                    title={
                      secondaryCompareMetric === "sal"
                        ? "Lintasan Saldo Dana Stabilisasi SAL Lintas Skenario"
                        : secondaryCompareMetric === "overall"
                          ? "Keseimbangan Anggaran Menyeluruh Lintas Skenario"
                          : "Output Gap Terstabilisasi Lintas Skenario"
                    }
                    subtitle="Memperlihatkan dinamika penyerapan atau pencairan penyangga fiskal di setiap lintasan guncangan eksternal."
                    option={multiSecondaryCompareOption}
                    height={265}
                    embedded
                  />
                </div>
              </div>

              {/* Side-by-Side Comparison Matrix Table */}
              <div className="overflow-x-auto rounded border border-[#E6E2DA]">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#E6E2DA] bg-[#FAF8F5] text-[11px] font-semibold text-[#59554E]">
                    <tr>
                      <th className="px-3 py-2 min-w-[175px]">
                        Indikator Fiskal &amp; Stabilisasi
                      </th>
                      {multiComparison.entries.map((entry) => (
                        <th key={entry.id} className="px-3 py-2 text-right">
                          <span
                            className="inline-block h-2 w-2 mr-1.5 rounded-xs align-middle"
                            style={{ backgroundColor: entry.color }}
                            aria-hidden="true"
                          />
                          {entry.title}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EDE9E0]">
                    <tr className="hover:bg-[#FAF8F5]">
                      <td className="px-3 py-2 font-medium text-[#121212]">
                        Guncangan Eksternal (Amplitudo)
                      </td>
                      {multiComparison.entries.map((entry) => (
                        <td
                          key={entry.id}
                          className="px-3 py-2 text-right font-mono-tabular text-[#59554E]"
                        >
                          ±{fmtNum(entry.result.params.cycleShockAmplitudePct, 1)}% PDB
                        </td>
                      ))}
                    </tr>
                    <tr className="hover:bg-[#FAF8F5]">
                      <td className="px-3 py-2 font-medium text-[#121212]">
                        Penyisihan Windfall &amp; Respon Siklis
                      </td>
                      {multiComparison.entries.map((entry) => (
                        <td
                          key={entry.id}
                          className="px-3 py-2 text-right font-mono-tabular text-[#59554E]"
                        >
                          {entry.result.params.windfallSavingRulePct}% ·{" "}
                          {entry.result.params.counterCyclicalResponse >= 0
                            ? "+"
                            : ""}
                          {fmtNum(entry.result.params.counterCyclicalResponse, 2)}x
                        </td>
                      ))}
                    </tr>
                    <tr className="hover:bg-[#FAF8F5]">
                      <td className="px-3 py-2 font-medium text-[#121212]">
                        Puncak Defisit Pembiayaan Utang
                      </td>
                      {multiComparison.entries.map((entry) => {
                        const isBest =
                          entry.id === multiComparison.lowestPeakDeficitId;
                        return (
                          <td
                            key={entry.id}
                            className="px-3 py-2 text-right font-mono-tabular font-semibold"
                            style={{
                              color:
                                entry.result.breachYearsCount > 0
                                  ? "#E3120B"
                                  : isBest
                                    ? "#146C43"
                                    : "#121212",
                            }}
                          >
                            {fmtNum(entry.result.peakMarketDeficitPct, 2)}% PDB
                            {isBest ? " (Terendah)" : ""}
                          </td>
                        );
                      })}
                    </tr>
                    <tr className="hover:bg-[#FAF8F5]">
                      <td className="px-3 py-2 font-medium text-[#121212]">
                        Margin Batas Defisit &amp; Pelanggaran
                      </td>
                      {multiComparison.entries.map((entry) => (
                        <td
                          key={entry.id}
                          className="px-3 py-2 text-right font-mono-tabular text-[#121212]"
                        >
                          {fmtSignedPct(entry.result.deficitLimitMarginPct, 2)} ·{" "}
                          {entry.result.breachYearsCount} thn
                        </td>
                      ))}
                    </tr>
                    <tr className="hover:bg-[#FAF8F5]">
                      <td className="px-3 py-2 font-medium text-[#121212]">
                        Saldo SAL Akhir &amp; Pencairan Krisis
                      </td>
                      {multiComparison.entries.map((entry) => {
                        const isTopSal =
                          entry.id === multiComparison.highestTerminalSalId;
                        return (
                          <td
                            key={entry.id}
                            className="px-3 py-2 text-right font-mono-tabular text-[#006BA2]"
                          >
                            {fmtNum(entry.result.terminalSalPctGdp, 2)}% (Cair{" "}
                            {fmtNum(entry.result.totalSalDrawdownPctGdp, 2)}%)
                            {isTopSal ? " ★" : ""}
                          </td>
                        );
                      })}
                    </tr>
                    <tr className="hover:bg-[#FAF8F5]">
                      <td className="px-3 py-2 font-medium text-[#121212]">
                        Reduksi Volatilitas Output Gap
                      </td>
                      {multiComparison.entries.map((entry) => {
                        const isStrongest =
                          entry.id === multiComparison.strongestStabilizerId;
                        return (
                          <td
                            key={entry.id}
                            className="px-3 py-2 text-right font-mono-tabular font-semibold"
                            style={{
                              color:
                                entry.result.volatilityReductionPct >= 0
                                  ? "#146C43"
                                  : "#E3120B",
                            }}
                          >
                            {fmtSignedPct(entry.result.volatilityReductionPct, 1)}
                            {isStrongest ? " (Terkuat)" : ""}
                          </td>
                        );
                      })}
                    </tr>
                    <tr className="hover:bg-[#FAF8F5]">
                      <td className="px-3 py-2 font-medium text-[#121212]">
                        Skor &amp; Postur Kaidah Fiskal
                      </td>
                      {multiComparison.entries.map((entry) => (
                        <td
                          key={entry.id}
                          className="px-3 py-2 text-right text-[11px] font-semibold"
                          style={{ color: ratingColor(entry.result.stanceRating) }}
                        >
                          {entry.result.counterCyclicalScore > 0 ? "+" : ""}
                          {fmtNum(entry.result.counterCyclicalScore, 0)} ·{" "}
                          {entry.result.stanceRating}
                        </td>
                      ))}
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Comparative Summary Note */}
              <div className="rounded border border-[#E6E2DA] bg-[#FAF8F5] p-3 space-y-1">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[#006BA2]">
                  Ringkasan Perbandingan Proyeksi Defisit Lintas Guncangan
                </div>
                <p className="text-xs leading-relaxed text-[#121212]">
                  {multiComparison.summaryInsightText}
                </p>
              </div>
            </div>
          )}

          {activeTab === "benchmarks" && (
            <div className="space-y-4">
              <div className="rounded border border-[#E6E2DA] bg-[#FAF8F5] p-3">
                <ChartContainer
                  title="Perbandingan 4 Arsitektur Kaidah Fiskal Selama Siklus Boom–Bust"
                  subtitle="Mengadu aturan defisit kaku tanpa SAL, belanja prosiklikal, kaidah kontra-siklis seimbang, dan model struktural ketat Chili/Norwegia."
                  option={benchmarkOption}
                  height={305}
                  embedded
                />
              </div>

              <div className="overflow-x-auto rounded border border-[#E6E2DA]">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#E6E2DA] bg-[#FAF8F5] text-[11px] font-semibold text-[#59554E]">
                    <tr>
                      <th className="px-3 py-2">Desain Kaidah Fiskal</th>
                      <th className="px-3 py-2 text-right">SAL Akhir</th>
                      <th className="px-3 py-2 text-right">Skor Siklis</th>
                      <th className="px-3 py-2 text-right">Reduksi Volatilitas</th>
                      <th className="px-3 py-2 text-right">Puncak Defisit</th>
                      <th className="px-3 py-2">Status Postur</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EDE9E0]">
                    {result.policyBenchmarks.map((row) => (
                      <tr key={row.id} className="hover:bg-[#FAF8F5]">
                        <td className="px-3 py-2 font-medium text-[#121212]">
                          {row.label}
                        </td>
                        <td className="px-3 py-2 text-right font-mono-tabular text-[#006BA2]">
                          {fmtNum(row.terminalSalPctGdp, 2)}%
                        </td>
                        <td className="px-3 py-2 text-right font-mono-tabular text-[#121212]">
                          {row.counterCyclicalScore > 0 ? "+" : ""}
                          {fmtNum(row.counterCyclicalScore, 1)}
                        </td>
                        <td
                          className="px-3 py-2 text-right font-mono-tabular font-semibold"
                          style={{
                            color:
                              row.volatilityReductionPct >= 0
                                ? "#146C43"
                                : "#E3120B",
                          }}
                        >
                          {fmtSignedPct(row.volatilityReductionPct, 1)}
                        </td>
                        <td className="px-3 py-2 text-right font-mono-tabular text-[#59554E]">
                          {fmtNum(row.peakMarketDeficitPct, 2)}%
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
                  title="Sensitivitas Aturan Penyisihan Windfall ke SAL (0%–100%)"
                  subtitle="Menabung porsi lebih besar saat boom mempertebal saldo SAL akhir dan menahan puncak defisit pembiayaan pasar saat resesi."
                  option={windfallSweepOption}
                  height={290}
                  embedded
                />
              </div>
              <div className="rounded border border-[#E6E2DA] bg-[#FAF8F5] p-3">
                <ChartContainer
                  title="Sensitivitas Respon Belanja (−0,5x Prosiklikal s.d. +1,1x Kontra-Siklis)"
                  subtitle="Pergeseran dari belanja prosiklikal menuju kontra-siklis membalikkan amplifikasi guncangan menjadi peredam volatilitas PDB."
                  option={responseSweepOption}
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
                    placeholder="Contoh: Tabung Windfall 80% + Batas Defisit 3% PDB"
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
                            SAL {fmtNum(item.terminalSalPctGdp, 2)}% PDB · Skor{" "}
                            {item.counterCyclicalScore > 0 ? "+" : ""}
                            {fmtNum(item.counterCyclicalScore, 0)} · Vol{" "}
                            {fmtSignedPct(item.volatilityReductionPct, 1)}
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
                    Belum ada skenario tersimpan. Simpan variasi aturan penyisihan windfall, saldo awal SAL, atau respon kontra-siklis untuk dibandingkan.
                  </p>
                )}
              </div>

              {/* Case Studies Reference Cards */}
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {FISCAL_STABILIZATION_CASE_STUDIES.map((cs) => {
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
