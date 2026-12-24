import { useMemo, useState } from "react";
import * as echarts from "echarts";
import {
  Activity,
  ArrowRight,
  Bookmark,
  Globe,
  GitBranch,
  RotateCcw,
  Save,
  Sliders,
  Trash2,
  TrendingUp,
  Zap,
} from "lucide-react";
import { ChartContainer, TERMINAL_CHART_BASE } from "./ChartContainer";
import { KpiCard } from "./UiPrimitives";
import {
  BiResponseSpeed,
  DEFAULT_SUPPLY_SHOCK_PARAMS,
  DEFAULT_TRANSMISSION_PARAMS,
  MonetaryTransmissionParams,
  SUPPLY_SHOCK_PRESETS,
  SavedTransmissionScenario,
  SupplyShockParams,
  TRANSMISSION_CASE_STUDIES,
  TRANSMISSION_PRESETS,
  TransmissionCaseStudy,
  buildCommoditySurgeSweep,
  buildPassThroughSensitivity,
  buildStickinessSensitivity,
  clearTransmissionScenarios,
  deleteTransmissionScenario,
  loadSavedTransmissionScenarios,
  runMonetaryTransmissionSimulation,
  runSupplyShockSimulation,
  saveTransmissionScenario,
} from "../engines/monetaryTransmissionEngine";

type TransmissionTab =
  | "impulse"
  | "flow"
  | "supply_shock"
  | "sensitivity"
  | "cases";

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

function fmtSignedBps(v: number): string {
  const sign = v > 0 ? "+" : v < 0 ? "−" : "";
  return `${sign}${Math.round(Math.abs(v))} bps`;
}

interface TransmissionSliderSpec {
  key: keyof MonetaryTransmissionParams;
  label: string;
  min: number;
  max: number;
  step: number;
  unit: string;
  digits: number;
  hint: string;
}

const TRANSMISSION_SLIDER_GROUPS: Array<{
  title: string;
  items: TransmissionSliderSpec[];
}> = [
  {
    title: "Kejutan Kebijakan & Inside Lag",
    items: [
      {
        key: "policyShockBps",
        label: "Kejutan Suku Bunga BI-Rate",
        min: -300,
        max: 300,
        step: 25,
        unit: "bps",
        digits: 0,
        hint: "Positif: pengetatan moneter; Negatif: pelonggaran moneter.",
      },
      {
        key: "insideLagQuarters",
        label: "Inside Lag (Pengenalan & RDG)",
        min: 0,
        max: 2,
        step: 1,
        unit: "Kuartal",
        digits: 0,
        hint: "Jeda antara munculnya guncangan ekonomi hingga keputusan suku bunga.",
      },
      {
        key: "bankPassThroughPct",
        label: "Pass-Through Bunga Perbankan",
        min: 20,
        max: 100,
        step: 2,
        unit: "%",
        digits: 0,
        hint: "Porsi perubahan BI-Rate yang diteruskan ke bunga deposito & kredit.",
      },
    ],
  },
  {
    title: "Bobot Empat Kanal & Kekakuan Harga",
    items: [
      {
        key: "creditChannelWeight",
        label: "Sensitivitas Kanal Kredit Bank",
        min: 0.1,
        max: 1.5,
        step: 0.05,
        unit: "×",
        digits: 2,
        hint: "Kekuatan akselerator neraca bank dan penyaluran pembiayaan.",
      },
      {
        key: "fxOpennessWeight",
        label: "Sensitivitas Nilai Tukar (UIP)",
        min: 0.0,
        max: 1.5,
        step: 0.05,
        unit: "×",
        digits: 2,
        hint: "Kepekaan kurs Rupiah dan harga barang impor terhadap selisih bunga.",
      },
      {
        key: "assetPriceWeight",
        label: "Elastisitas Harga Aset (Tobin's q)",
        min: 0.0,
        max: 1.2,
        step: 0.05,
        unit: "×",
        digits: 2,
        hint: "Dampak valuasi obligasi, saham, dan properti terhadap konsumsi.",
      },
      {
        key: "priceStickinessPct",
        label: "Kekakuan Harga (Calvo Rigidity)",
        min: 20,
        max: 90,
        step: 5,
        unit: "%",
        digits: 0,
        hint: "Semakin tinggi, semakin lambat inflasi bereaksi setelah output bergerak.",
      },
    ],
  },
];

interface SupplySliderSpec {
  key: Exclude<keyof SupplyShockParams, "biResponseSpeed">;
  label: string;
  min: number;
  max: number;
  step: number;
  unit: string;
  hint: string;
}

const SUPPLY_SLIDER_SPECS: SupplySliderSpec[] = [
  {
    key: "globalCommoditySurgePct",
    label: "Lonjakan Harga Komoditas Global",
    min: 0,
    max: 80,
    step: 5,
    unit: "%",
    hint: "Kenaikan harga minyak mentah, gandum, atau bahan baku impor internasional.",
  },
  {
    key: "supplyChainDisruptionPct",
    label: "Disrupsi Rantai Pasok Global",
    min: 0,
    max: 100,
    step: 5,
    unit: "%",
    hint: "Gangguan logistik & pasokan yang menekan kapasitas output dan menaikkan biaya.",
  },
  {
    key: "importedCostPassThroughPct",
    label: "Pass-Through Biaya Impor ke IHK",
    min: 10,
    max: 90,
    step: 5,
    unit: "%",
    hint: "Porsi kenaikan harga komoditas impor yang diteruskan ke harga konsumen domestik.",
  },
  {
    key: "secondRoundSpilloverPct",
    label: "Rambatan Ekspektasi (Second-Round)",
    min: 0,
    max: 80,
    step: 5,
    unit: "%",
    hint: "Seberapa kuat inflasi pangan/energi menular ke upah dan ekspektasi inflasi inti.",
  },
  {
    key: "fiscalSubsidyBufferPct",
    label: "Peredam Subsidi Fiskal (APBN)",
    min: 0,
    max: 60,
    step: 5,
    unit: "%",
    hint: "Bantalan subsidi energi/pangan pemerintah yang menahan lonjakan harga eceran awal.",
  },
  {
    key: "biRateBudgetBps",
    label: "Total Kenaikan BI-Rate Respons",
    min: 0,
    max: 350,
    step: 25,
    unit: "bps",
    hint: "Besaran kumulatif pengetatan suku bunga acuan yang dikerahkan Bank Indonesia.",
  },
];

const BI_SPEED_OPTIONS: Array<{
  id: BiResponseSpeed;
  title: string;
  subtitle: string;
}> = [
  {
    id: "preemptive",
    title: "Pre-Emptive (Q0)",
    subtitle: "Agresif di awal, jaga ekspektasi",
  },
  {
    id: "normal",
    title: "Standar RDG (Q1)",
    subtitle: "Tunggu konfirmasi data 1 kuartal",
  },
  {
    id: "behind_curve",
    title: "Behind the Curve (Q3)",
    subtitle: "Terlambat, risiko spillover tinggi",
  },
];

function directionBadgeColor(
  direction: "Pengetatan" | "Pelonggaran" | "Netral"
): string {
  if (direction === "Pengetatan") return "#E3120B";
  if (direction === "Pelonggaran") return "#146C43";
  return "#006BA2";
}

export function MonetaryTransmissionSimulator() {
  const [activeTab, setActiveTab] = useState<TransmissionTab>("impulse");
  const [selectedCaseId, setSelectedCaseId] = useState<string>(
    TRANSMISSION_CASE_STUDIES[0].id
  );
  const [params, setParams] = useState<MonetaryTransmissionParams>({
    ...DEFAULT_TRANSMISSION_PARAMS,
  });
  const [supplyParams, setSupplyParams] = useState<SupplyShockParams>({
    ...DEFAULT_SUPPLY_SHOCK_PARAMS,
  });
  const [savedScenarios, setSavedScenarios] = useState<
    SavedTransmissionScenario[]
  >(() => loadSavedTransmissionScenarios());
  const [scenarioName, setScenarioName] = useState<string>("");
  const [notice, setNotice] = useState<{
    text: string;
    tone: "info" | "warn";
  } | null>(null);

  const activeCase =
    TRANSMISSION_CASE_STUDIES.find((c) => c.id === selectedCaseId) ??
    TRANSMISSION_CASE_STUDIES[0];

  const result = useMemo(
    () => runMonetaryTransmissionSimulation(params),
    [params]
  );

  const ptSweep = useMemo(
    () =>
      activeTab === "sensitivity" ? buildPassThroughSensitivity(params) : [],
    [activeTab, params]
  );

  const stickySweep = useMemo(
    () =>
      activeTab === "sensitivity" ? buildStickinessSensitivity(params) : [],
    [activeTab, params]
  );

  const supplyResult = useMemo(
    () => runSupplyShockSimulation(supplyParams, params),
    [supplyParams, params]
  );

  const commoditySweep = useMemo(
    () =>
      activeTab === "supply_shock"
        ? buildCommoditySurgeSweep(supplyParams, params)
        : [],
    [activeTab, supplyParams, params]
  );

  const caseBenchmarks = useMemo(
    () =>
      TRANSMISSION_CASE_STUDIES.map((cs) => ({
        cs,
        sim: runMonetaryTransmissionSimulation(cs.params),
      })),
    []
  );

  const handleSelectCase = (id: string) => {
    const next = TRANSMISSION_CASE_STUDIES.find((c) => c.id === id);
    if (!next) return;
    setSelectedCaseId(id);
    setParams({ ...next.params });
    setNotice({
      text: `Studi kasus "${next.shortLabel}" dimuat (${next.categoryTag}).`,
      tone: "info",
    });
  };

  const handleApplyPreset = (presetId: string) => {
    const pr = TRANSMISSION_PRESETS.find((item) => item.id === presetId);
    if (!pr) return;
    setParams({ ...pr.params });
    setNotice({
      text: `Prasetel "${pr.label}" diterapkan.`,
      tone: "info",
    });
  };

  const handleReset = () => {
    setSelectedCaseId(TRANSMISSION_CASE_STUDIES[0].id);
    setParams({ ...DEFAULT_TRANSMISSION_PARAMS });
    setNotice({
      text: "Parameter transmisi dikembalikan ke acuan pengetatan normal BI.",
      tone: "info",
    });
  };

  const handleLoadCase = (cs: TransmissionCaseStudy) => {
    setSelectedCaseId(cs.id);
    setParams({ ...cs.params });
    setActiveTab("impulse");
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
    const next = saveTransmissionScenario(trimmed, activeCase, params, result);
    setSavedScenarios(next);
    setScenarioName("");
    setNotice({
      text: `Skenario "${trimmed}" disimpan (tersimpan ${next.length}/6).`,
      tone: "info",
    });
  };

  // Chart 1A: 12-Quarter Impulse Response (Output Gap, Inflation, Credit, FX)
  const impulseResponseOption = useMemo<echarts.EChartsOption>(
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
      grid: { left: 48, right: 48, top: 42, bottom: 32 },
      xAxis: {
        type: "category",
        data: result.trajectory.map((pt) => pt.label),
        axisLabel: { color: "#59554E", fontSize: 10 },
      },
      yAxis: [
        {
          type: "value",
          name: "Deviasi PDB & Inflasi (%)",
          nameTextStyle: { color: "#59554E", fontSize: 10 },
          axisLabel: { color: "#59554E", fontSize: 10, formatter: "{value}%" },
          splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
        },
        {
          type: "value",
          name: "Kredit / Kurs (%)",
          nameTextStyle: { color: "#59554E", fontSize: 10 },
          axisLabel: { color: "#59554E", fontSize: 10, formatter: "{value}%" },
          splitLine: { show: false },
        },
      ],
      series: [
        {
          name: "Output Gap PDB (%)",
          type: "line",
          smooth: true,
          data: result.trajectory.map((pt) => pt.outputGapDeltaPct),
          lineStyle: { color: "#006BA2", width: 2.6 },
          itemStyle: { color: "#006BA2" },
          markPoint: {
            symbolSize: 34,
            label: { fontSize: 9, color: "#FFFFFF", fontWeight: 700 },
            data: [
              {
                name: "Puncak Output",
                coord: [
                  `Q${result.peakOutputQuarter}`,
                  result.peakOutputDeltaPct,
                ],
                value: `Q${result.peakOutputQuarter}`,
                itemStyle: { color: "#006BA2" },
              },
            ],
          },
        },
        {
          name: "Inflasi IHK (%)",
          type: "line",
          smooth: true,
          data: result.trajectory.map((pt) => pt.inflationDeltaPct),
          lineStyle: { color: "#E3120B", width: 2.6 },
          itemStyle: { color: "#E3120B" },
          markPoint: {
            symbolSize: 34,
            label: { fontSize: 9, color: "#FFFFFF", fontWeight: 700 },
            data: [
              {
                name: "Puncak Inflasi",
                coord: [
                  `Q${result.peakInflationQuarter}`,
                  result.peakInflationDeltaPct,
                ],
                value: `Q${result.peakInflationQuarter}`,
                itemStyle: { color: "#E3120B" },
              },
            ],
          },
        },
        {
          name: "Pertumbuhan Kredit (%)",
          type: "line",
          yAxisIndex: 1,
          smooth: true,
          data: result.trajectory.map((pt) => pt.creditGrowthDeltaPct),
          lineStyle: { color: "#B45309", width: 2.0, type: "dashed" },
          itemStyle: { color: "#B45309" },
        },
        {
          name: "Apresiasi Kurs (%)",
          type: "line",
          yAxisIndex: 1,
          smooth: true,
          data: result.trajectory.map((pt) => pt.fxAppreciationPct),
          lineStyle: { color: "#146C43", width: 2.0, type: "dotted" },
          itemStyle: { color: "#146C43" },
        },
      ],
    }),
    [result]
  );

  // Chart 1B: 4-Channel Stacked Output Contribution Across Q0..Q12
  const channelStackOption = useMemo<echarts.EChartsOption>(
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
      grid: { left: 48, right: 20, top: 40, bottom: 30 },
      xAxis: {
        type: "category",
        data: result.trajectory.map((pt) => pt.label),
        axisLabel: { color: "#59554E", fontSize: 10 },
      },
      yAxis: {
        type: "value",
        name: "Kontribusi PDB (%)",
        nameTextStyle: { color: "#59554E", fontSize: 10 },
        axisLabel: { color: "#59554E", fontSize: 10, formatter: "{value}%" },
        splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
      },
      series: [
        {
          name: "Kanal Nilai Tukar",
          type: "bar",
          stack: "channels",
          data: result.trajectory.map((pt) => pt.fxOutputPct),
          itemStyle: { color: "#146C43" },
        },
        {
          name: "Kanal Suku Bunga",
          type: "bar",
          stack: "channels",
          data: result.trajectory.map((pt) => pt.rateOutputPct),
          itemStyle: { color: "#006BA2" },
        },
        {
          name: "Kanal Harga Aset",
          type: "bar",
          stack: "channels",
          data: result.trajectory.map((pt) => pt.assetOutputPct),
          itemStyle: { color: "#59554E" },
        },
        {
          name: "Kanal Kredit Bank",
          type: "bar",
          stack: "channels",
          data: result.trajectory.map((pt) => pt.creditOutputPct),
          itemStyle: { color: "#B45309" },
        },
      ],
    }),
    [result.trajectory]
  );

  // Chart 3A: Pass-Through Sensitivity
  const ptSweepOption = useMemo<echarts.EChartsOption>(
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
      grid: { left: 48, right: 20, top: 38, bottom: 36 },
      xAxis: {
        type: "category",
        name: "Pass-Through Perbankan (%)",
        nameLocation: "middle",
        nameGap: 22,
        data: ptSweep.map((s) => `${s.paramValuePct}%`),
        nameTextStyle: { color: "#59554E", fontSize: 10 },
        axisLabel: { color: "#59554E", fontSize: 10 },
      },
      yAxis: {
        type: "value",
        name: "|Puncak Dampak| (%)",
        nameTextStyle: { color: "#59554E", fontSize: 10 },
        axisLabel: { color: "#59554E", fontSize: 10, formatter: "{value}%" },
        splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
      },
      series: [
        {
          name: "|Puncak PDB|",
          type: "line",
          data: ptSweep.map((s) => s.peakOutputAbsPct),
          lineStyle: { color: "#006BA2", width: 2.4 },
          itemStyle: { color: "#006BA2" },
        },
        {
          name: "|Puncak Inflasi|",
          type: "line",
          data: ptSweep.map((s) => s.peakInflationAbsPct),
          lineStyle: { color: "#E3120B", width: 2.4 },
          itemStyle: { color: "#E3120B" },
        },
      ],
    }),
    [ptSweep]
  );

  // Chart 3B: Price Stickiness vs Lag Time & Output Sacrifice
  const stickySweepOption = useMemo<echarts.EChartsOption>(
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
        name: "Kekakuan Harga (%)",
        nameLocation: "middle",
        nameGap: 22,
        data: stickySweep.map((s) => `${s.paramValuePct}%`),
        nameTextStyle: { color: "#59554E", fontSize: 10 },
        axisLabel: { color: "#59554E", fontSize: 10 },
      },
      yAxis: [
        {
          type: "value",
          name: "|Puncak Inflasi| (%)",
          nameTextStyle: { color: "#59554E", fontSize: 10 },
          axisLabel: { color: "#59554E", fontSize: 10, formatter: "{value}%" },
          splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
        },
        {
          type: "value",
          name: "Waktu Puncak (Kuartal)",
          nameTextStyle: { color: "#59554E", fontSize: 10 },
          axisLabel: { color: "#59554E", fontSize: 10, formatter: "Q{value}" },
          splitLine: { show: false },
        },
      ],
      series: [
        {
          name: "|Puncak Inflasi|",
          type: "line",
          data: stickySweep.map((s) => s.peakInflationAbsPct),
          lineStyle: { color: "#E3120B", width: 2.4 },
          itemStyle: { color: "#E3120B" },
        },
        {
          name: "Waktu Puncak Inflasi (Q)",
          type: "bar",
          yAxisIndex: 1,
          barMaxWidth: 26,
          data: stickySweep.map((s) => s.peakInflationQuarter),
          itemStyle: { color: "#B45309" },
        },
      ],
    }),
    [stickySweep]
  );

  // Chart 4: Case Benchmark Bar Chart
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
      grid: { left: 48, right: 48, top: 38, bottom: 44 },
      xAxis: {
        type: "category",
        data: caseBenchmarks.map((b) => b.cs.shortLabel),
        axisLabel: { color: "#59554E", fontSize: 10, interval: 0, rotate: 12 },
      },
      yAxis: [
        {
          type: "value",
          name: "|Dampak Puncak| (%)",
          nameTextStyle: { color: "#59554E", fontSize: 10 },
          axisLabel: { color: "#59554E", fontSize: 10, formatter: "{value}%" },
          splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
        },
        {
          type: "value",
          name: "Lag Puncak Inflasi",
          nameTextStyle: { color: "#59554E", fontSize: 10 },
          axisLabel: { color: "#59554E", fontSize: 10, formatter: "Q{value}" },
          splitLine: { show: false },
        },
      ],
      series: [
        {
          name: "|Puncak PDB| (%)",
          type: "bar",
          barMaxWidth: 20,
          data: caseBenchmarks.map((b) => Math.abs(b.sim.peakOutputDeltaPct)),
          itemStyle: { color: "#006BA2" },
        },
        {
          name: "|Puncak Inflasi| (%)",
          type: "bar",
          barMaxWidth: 20,
          data: caseBenchmarks.map((b) => Math.abs(b.sim.peakInflationDeltaPct)),
          itemStyle: { color: "#E3120B" },
        },
        {
          name: "Puncak Lag Inflasi (Q)",
          type: "line",
          yAxisIndex: 1,
          data: caseBenchmarks.map((b) => b.sim.peakInflationQuarter),
          lineStyle: { color: "#121212", width: 2.2 },
          itemStyle: { color: "#121212" },
        },
      ],
    }),
    [caseBenchmarks]
  );

  // Chart 5A: Supply Shock Stagflation Path & BI Response Speed
  const supplyTrajectoryOption = useMemo<echarts.EChartsOption>(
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
      grid: { left: 48, right: 20, top: 42, bottom: 30 },
      xAxis: {
        type: "category",
        data: supplyResult.trajectory.map((pt) => pt.label),
        axisLabel: { color: "#59554E", fontSize: 10 },
      },
      yAxis: {
        type: "value",
        name: "Deviasi (%) ",
        nameTextStyle: { color: "#59554E", fontSize: 10 },
        axisLabel: { color: "#59554E", fontSize: 10, formatter: "{value}%" },
        splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
      },
      series: [
        {
          name: "Inflasi Tanpa Respons BI (%)",
          type: "line",
          smooth: true,
          data: supplyResult.trajectory.map((pt) => pt.noPolicyInflationPct),
          lineStyle: { color: "#8C857B", width: 2.0, type: "dashed" },
          itemStyle: { color: "#8C857B" },
        },
        {
          name: "Inflasi IHK (Respons BI Aktif)",
          type: "line",
          smooth: true,
          data: supplyResult.trajectory.map((pt) => pt.totalInflationPct),
          lineStyle: { color: "#E3120B", width: 2.6 },
          itemStyle: { color: "#E3120B" },
        },
        {
          name: "Rambatan Second-Round (%)",
          type: "line",
          smooth: true,
          data: supplyResult.trajectory.map((pt) => pt.secondRoundCorePct),
          lineStyle: { color: "#B45309", width: 1.9, type: "dotted" },
          itemStyle: { color: "#B45309" },
        },
        {
          name: "Output Gap PDB (%)",
          type: "line",
          smooth: true,
          data: supplyResult.trajectory.map((pt) => pt.outputGapPct),
          lineStyle: { color: "#006BA2", width: 2.4 },
          itemStyle: { color: "#006BA2" },
        },
      ],
    }),
    [supplyResult.trajectory]
  );

  // Chart 5B: Supply Cost-Push vs BI FX Shield & Demand Cooling Decomposition
  const supplyDecompOption = useMemo<echarts.EChartsOption>(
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
      grid: { left: 48, right: 20, top: 42, bottom: 30 },
      xAxis: {
        type: "category",
        data: supplyResult.trajectory.map((pt) => pt.label),
        axisLabel: { color: "#59554E", fontSize: 10 },
      },
      yAxis: {
        type: "value",
        name: "Kontribusi Inflasi (%)",
        nameTextStyle: { color: "#59554E", fontSize: 10 },
        axisLabel: { color: "#59554E", fontSize: 10, formatter: "{value}%" },
        splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
      },
      series: [
        {
          name: "Cost-Push Komoditas & Pasok",
          type: "bar",
          stack: "inf",
          data: supplyResult.trajectory.map((pt) => pt.commodityCostPushPct),
          itemStyle: { color: "#E3120B" },
        },
        {
          name: "Rambatan Ekspektasi Inti",
          type: "bar",
          stack: "inf",
          data: supplyResult.trajectory.map((pt) => pt.secondRoundCorePct),
          itemStyle: { color: "#B45309" },
        },
        {
          name: "Tameng Kurs Rupiah (FX Shield)",
          type: "bar",
          stack: "inf",
          data: supplyResult.trajectory.map((pt) => pt.importedInflationShieldPct),
          itemStyle: { color: "#146C43" },
        },
        {
          name: "Pendinginan Permintaan BI",
          type: "bar",
          stack: "inf",
          data: supplyResult.trajectory.map((pt) => pt.biDemandCoolingPct),
          itemStyle: { color: "#006BA2" },
        },
      ],
    }),
    [supplyResult.trajectory]
  );

  // Chart 5C: Commodity Surge Sweep comparing BI Response Speeds
  const commoditySweepOption = useMemo<echarts.EChartsOption>(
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
      grid: { left: 48, right: 20, top: 40, bottom: 36 },
      xAxis: {
        type: "category",
        name: "Lonjakan Harga Komoditas Global (%)",
        nameLocation: "middle",
        nameGap: 22,
        data: commoditySweep.map((c) => `+${c.commoditySurgePct}%`),
        nameTextStyle: { color: "#59554E", fontSize: 10 },
        axisLabel: { color: "#59554E", fontSize: 10 },
      },
      yAxis: {
        type: "value",
        name: "Puncak Inflasi (%)",
        nameTextStyle: { color: "#59554E", fontSize: 10 },
        axisLabel: { color: "#59554E", fontSize: 10, formatter: "{value}%" },
        splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
      },
      series: [
        {
          name: "Pre-Emptive (Q0)",
          type: "line",
          data: commoditySweep.map((c) => c.preemptivePeakInfPct),
          lineStyle: { color: "#146C43", width: 2.5 },
          itemStyle: { color: "#146C43" },
        },
        {
          name: "Standar RDG (Q1)",
          type: "line",
          data: commoditySweep.map((c) => c.normalPeakInfPct),
          lineStyle: { color: "#006BA2", width: 2.4 },
          itemStyle: { color: "#006BA2" },
        },
        {
          name: "Behind the Curve (Q3)",
          type: "line",
          data: commoditySweep.map((c) => c.behindCurvePeakInfPct),
          lineStyle: { color: "#E3120B", width: 2.5, type: "dashed" },
          itemStyle: { color: "#E3120B" },
        },
      ],
    }),
    [commoditySweep]
  );

  return (
    <section
      id="monetary-transmission-simulator"
      className="rounded-md border border-[#D6D1C7] bg-[#FFFFFF] p-4 sm:p-6 space-y-5"
    >
      {/* Header */}
      <div className="flex flex-col gap-3 border-b border-[#EDE9E0] pb-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="space-y-1.5 max-w-3xl">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium uppercase tracking-wider text-[#59554E]">
            <GitBranch className="h-3.5 w-3.5 text-[#006BA2]" aria-hidden="true" />
            <span>Ekonomi Moneter</span>
            <span className="text-[#C8C2B7]">·</span>
            <span>{activeCase.categoryTag}</span>
          </div>
          <h2 className="font-serif text-xl sm:text-2xl font-bold tracking-tight text-[#121212]">
            Simulator Mekanisme Transmisi Kebijakan Moneter &amp; Lag Kebijakan
          </h2>
          <p className="text-xs sm:text-sm leading-relaxed text-[#59554E]">
            Lacak bagaimana kejutan BI-Rate merambat melalui kanal suku bunga, kredit perbankan, nilai tukar Rupiah, dan harga aset menuju PDB riil dan inflasi IHK selama 12 kuartal lengkap dengan analisis <em>inside lag</em> dan <em>outside lag</em>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            className="inline-flex items-center rounded border px-2.5 py-1 text-[11px] font-semibold"
            style={{
              borderColor: directionBadgeColor(result.directionLabel),
              color: directionBadgeColor(result.directionLabel),
              backgroundColor: "#FAF8F5",
            }}
          >
            Arah: {result.directionLabel} ({fmtSignedBps(params.policyShockBps)})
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
            htmlFor="tx-case-select"
            className="text-[11px] font-semibold uppercase tracking-wide text-[#59554E]"
          >
            Kasus:
          </label>
          <select
            id="tx-case-select"
            value={selectedCaseId}
            onChange={(e) => handleSelectCase(e.target.value)}
            className="min-h-[34px] rounded border border-[#D6D1C7] bg-white px-2.5 py-1 text-xs font-medium text-[#121212] focus:border-[#121212] focus:outline-none"
          >
            {TRANSMISSION_CASE_STUDIES.map((cs) => (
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
          {TRANSMISSION_PRESETS.map((pr) => (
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
          title="Pass-Through Bunga Kredit"
          value={fmtSignedBps(result.retailRateEndBps)}
          deltaText={`Efektivitas ${fmtNum(result.effectivePassThroughPct, 1)}% dari kejutan`}
          deltaTone="neutral"
        />
        <KpiCard
          title="Puncak Dampak Output PDB"
          value={fmtSignedPct(result.peakOutputDeltaPct)}
          deltaText={`Tiba pada Q${result.peakOutputQuarter} (outside lag ${result.outsideLagOutputQuarters}Q)`}
          deltaTone={result.peakOutputDeltaPct >= 0 ? "positive" : "negative"}
        />
        <KpiCard
          title="Puncak Dampak Inflasi IHK"
          value={fmtSignedPct(result.peakInflationDeltaPct)}
          deltaText={`Tiba pada Q${result.peakInflationQuarter} (outside lag ${result.outsideLagInflationQuarters}Q)`}
          deltaTone={result.peakInflationDeltaPct <= 0 ? "positive" : "warning"}
        />
        <KpiCard
          title="Risiko Policy Overshoot"
          value={result.overshootRisk}
          deltaText={`Inside lag ${params.insideLagQuarters}Q · Kumulatif PDB ${fmtSignedPct(result.cumulativeOutputDeltaPct, 1)}`}
          deltaTone={
            result.overshootRisk === "Tinggi"
              ? "negative"
              : result.overshootRisk === "Moderat"
                ? "warning"
                : "positive"
          }
        />
      </div>

      {/* Tabs */}
      <div
        role="tablist"
        aria-label="Tab Simulator Transmisi Moneter & Lag"
        className="flex items-center gap-1 overflow-x-auto border-b border-[#EDE9E0]"
      >
        {[
          { id: "impulse", label: "Jalur 12 Kuartal & Kanal", icon: Sliders },
          { id: "flow", label: "Peta Alur & Inside–Outside Lag", icon: Activity },
          {
            id: "supply_shock",
            label: "Kejutan Pasokan & Komoditas",
            icon: Zap,
          },
          { id: "sensitivity", label: "Sensitivitas & Rigidity", icon: TrendingUp },
          {
            id: "cases",
            label: `Kasus BI, Klasik & Tersimpan (${savedScenarios.length})`,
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
              onClick={() => setActiveTab(tab.id as TransmissionTab)}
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

      {/* TAB 1: 12-QUARTER IMPULSE & 4-CHANNEL DECOMPOSITION */}
      {activeTab === "impulse" && (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
          {/* Controls */}
          <div className="xl:col-span-4 space-y-4 rounded border border-[#EDE9E0] bg-[#FAF8F5] p-3.5">
            {TRANSMISSION_SLIDER_GROUPS.map((group) => (
              <div key={group.title} className="space-y-2.5">
                <h3 className="border-b border-[#E6E2DA] pb-1 text-[11px] font-bold uppercase tracking-wider text-[#121212]">
                  {group.title}
                </h3>
                {group.items.map((spec) => (
                  <div key={spec.key} className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <label
                        htmlFor={`tx-${spec.key}`}
                        className="font-medium text-[#121212]"
                      >
                        {spec.label}
                      </label>
                      <span className="font-mono-tabular font-semibold text-[#121212]">
                        {spec.key === "policyShockBps" && params[spec.key] > 0
                          ? "+"
                          : ""}
                        {fmtNum(params[spec.key], spec.digits)} {spec.unit}
                      </span>
                    </div>
                    <input
                      id={`tx-${spec.key}`}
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

          {/* Charts & Synthesis */}
          <div className="xl:col-span-8 space-y-4">
            <div className="rounded border border-[#EDE9E0] bg-white p-3.5 space-y-2">
              <h3 className="text-sm font-bold text-[#121212]">
                Respon Impuls 12 Kuartal: Kredit, Kurs, Output PDB &amp; Inflasi
              </h3>
              <p className="text-[11px] text-[#59554E]">
                Perhatikan urutan waktu (*policy lag*): nilai tukar merespons tercepat (Q1), diikuti kredit &amp; PDB, lalu inflasi inti memuncak paling belakangan.
              </p>
              <ChartContainer
                title="Lintasan Transmisi Kebijakan Moneter (Q0–Q12)"
                option={impulseResponseOption}
                height={300}
                embedded
              />
            </div>

            <div className="rounded border border-[#EDE9E0] bg-white p-3.5 space-y-2">
              <h3 className="text-sm font-bold text-[#121212]">
                Dekomposisi Kontribusi 4 Kanal terhadap Output PDB
              </h3>
              <ChartContainer
                title="Kontribusi Masing-Masing Kanal per Kuartal"
                option={channelStackOption}
                height={250}
                embedded
              />
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <div className="rounded border border-[#D6D1C7] bg-[#FAF8F5] p-3.5 space-y-1">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#121212]">
                  Diagnosis Kanal Dominan
                </div>
                <p className="text-xs leading-relaxed text-[#3F3D39]">
                  {result.diagnosisText}
                </p>
              </div>
              <div className="rounded border border-[#D6D1C7] bg-[#FAF8F5] p-3.5 space-y-1">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#121212]">
                  Jeda Kebijakan &amp; Risiko Overshoot
                </div>
                <p className="text-xs leading-relaxed text-[#3F3D39]">
                  {result.overshootWarningText}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: VISUAL CASCADE FLOW & QUARTER LEDGER */}
      {activeTab === "flow" && (
        <div className="space-y-5">
          {/* Interactive Transmission Flow Map */}
          <div className="rounded border border-[#EDE9E0] bg-[#FAF8F5] p-4 space-y-4">
            <div>
              <h3 className="text-sm font-bold text-[#121212]">
                Peta Alur Mekanisme Transmisi (Inside Lag → 4 Kanal → Inflasi)
              </h3>
              <p className="text-[11px] text-[#59554E]">
                Ringkasan besaran rambatan dan waktu puncak setiap tahap transmisi aktif.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 lg:grid-cols-12 lg:items-center">
              {/* Stage 1: Decision & Inside Lag */}
              <div className="lg:col-span-3 rounded border border-[#121212] bg-white p-3 space-y-1">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-[#59554E]">
                  1. Kebijakan &amp; Inside Lag
                </div>
                <div className="font-mono-tabular text-base font-bold text-[#121212]">
                  {fmtSignedBps(params.policyShockBps)}
                </div>
                <div className="text-[11px] text-[#59554E]">
                  Jeda RDG: <strong>{params.insideLagQuarters} kuartal</strong> · Pass-through kredit{" "}
                  <strong className="font-mono-tabular">
                    {fmtSignedBps(result.retailRateEndBps)}
                  </strong>
                </div>
              </div>

              <div className="hidden lg:flex lg:col-span-1 justify-center text-[#8C857B]">
                <ArrowRight className="h-5 w-5" aria-hidden="true" />
              </div>

              {/* Stage 2: 4 Parallel Channels */}
              <div className="lg:col-span-5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {result.channelContributions.map((ch) => (
                  <div
                    key={ch.key}
                    className="rounded border border-[#D6D1C7] bg-white p-2.5 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-1 text-[10px] text-[#59554E]">
                      <span>{ch.speedTag}</span>
                      <span className="font-mono-tabular font-semibold text-[#121212]">
                        {fmtNum(ch.shareOfTotalOutputPct, 1)}% pangsa
                      </span>
                    </div>
                    <div className="text-xs font-bold text-[#121212]">
                      {ch.label}
                    </div>
                    <div className="font-mono-tabular text-[11px] text-[#006BA2]">
                      PDB Puncak (Q{ch.peakQuarter}):{" "}
                      <strong>{fmtSignedPct(ch.peakOutputImpactPct)}</strong>
                    </div>
                  </div>
                ))}
              </div>

              <div className="hidden lg:flex lg:col-span-1 justify-center text-[#8C857B]">
                <ArrowRight className="h-5 w-5" aria-hidden="true" />
              </div>

              {/* Stage 3: Final Macro Outcome */}
              <div className="lg:col-span-2 rounded border border-[#121212] bg-white p-3 space-y-2">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-[#59554E]">
                  3. Muara Makro
                </div>
                <div className="space-y-0.5 font-mono-tabular text-xs">
                  <div className="text-[#006BA2]">
                    PDB Q{result.peakOutputQuarter}:{" "}
                    <strong>{fmtSignedPct(result.peakOutputDeltaPct)}</strong>
                  </div>
                  <div className="text-[#E3120B]">
                    Inflasi Q{result.peakInflationQuarter}:{" "}
                    <strong>{fmtSignedPct(result.peakInflationDeltaPct)}</strong>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* 12-Quarter Ledger Table */}
          <div className="rounded border border-[#EDE9E0] bg-white p-3.5 space-y-2.5">
            <h3 className="text-sm font-bold text-[#121212]">
              Tabel Rambatan Kuartalan (Q0–Q12)
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[700px] border-collapse text-right text-xs font-mono-tabular">
                <thead>
                  <tr className="border-b border-[#D6D1C7] bg-[#FAF8F5] text-[10px] font-semibold uppercase tracking-wider text-[#59554E]">
                    <th className="py-2 pl-3 pr-2 text-left">Kuartal</th>
                    <th className="py-2 px-2">BI-Rate</th>
                    <th className="py-2 px-2">Bunga Kredit</th>
                    <th className="py-2 px-2">Kredit Bank</th>
                    <th className="py-2 px-2">Kurs (UIP)</th>
                    <th className="py-2 px-2">Harga Aset</th>
                    <th className="py-2 px-2 text-[#006BA2]">Output Gap</th>
                    <th className="py-2 pl-2 pr-3 text-[#E3120B]">Inflasi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDE9E0]">
                  {result.trajectory.map((row) => (
                    <tr key={row.quarter} className="hover:bg-[#FAF8F5]">
                      <td className="py-1.5 pl-3 pr-2 text-left font-semibold text-[#121212]">
                        {row.label}
                      </td>
                      <td className="py-1.5 px-2">
                        {fmtSignedBps(row.policyRateDeltaBps)}
                      </td>
                      <td className="py-1.5 px-2">
                        {fmtSignedBps(row.retailRateDeltaBps)}
                      </td>
                      <td className="py-1.5 px-2 text-[#B45309]">
                        {fmtSignedPct(row.creditGrowthDeltaPct)}
                      </td>
                      <td className="py-1.5 px-2 text-[#146C43]">
                        {fmtSignedPct(row.fxAppreciationPct)}
                      </td>
                      <td className="py-1.5 px-2 text-[#59554E]">
                        {fmtSignedPct(row.assetPriceDeltaPct)}
                      </td>
                      <td className="py-1.5 px-2 font-semibold text-[#006BA2]">
                        {fmtSignedPct(row.outputGapDeltaPct)}
                      </td>
                      <td className="py-1.5 pl-2 pr-3 font-semibold text-[#E3120B]">
                        {fmtSignedPct(row.inflationDeltaPct)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: GLOBAL SUPPLY SHOCK & IMPORTED COMMODITY SURGE */}
      {activeTab === "supply_shock" && (
        <div className="space-y-5">
          {/* Supply Shock Preset Strip */}
          <div className="flex flex-col gap-2.5 rounded border border-[#EDE9E0] bg-[#FAF8F5] p-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-[11px] font-semibold uppercase tracking-wider text-[#59554E]">
                Skenario Pasokan:
              </span>
              {SUPPLY_SHOCK_PRESETS.map((pr) => (
                <button
                  key={pr.id}
                  type="button"
                  onClick={() => {
                    setSupplyParams({ ...pr.params });
                    setNotice({
                      text: `Prasetel kejutan pasokan "${pr.label}" diterapkan.`,
                      tone: "info",
                    });
                  }}
                  className="inline-flex min-h-[30px] items-center whitespace-nowrap rounded border border-[#D6D1C7] bg-white px-2.5 py-1 text-[11px] font-medium text-[#3F3D39] transition-colors hover:border-[#121212] hover:text-[#121212]"
                >
                  {pr.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => {
                setSupplyParams({ ...DEFAULT_SUPPLY_SHOCK_PARAMS });
                setNotice({
                  text: "Parameter kejutan pasokan global dikembalikan ke nilai acuan.",
                  tone: "info",
                });
              }}
              className="inline-flex min-h-[30px] shrink-0 items-center gap-1.5 self-start whitespace-nowrap rounded border border-[#D6D1C7] bg-white px-2.5 py-1 text-[11px] font-medium text-[#121212] transition-colors hover:border-[#121212] lg:self-auto"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              Reset Pasokan
            </button>
          </div>

          <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
            {/* Left Zone: Supply Shock Controls & BI Speed Selector */}
            <div className="xl:col-span-4 space-y-4 rounded border border-[#EDE9E0] bg-[#FAF8F5] p-3.5">
              <div className="space-y-2">
                <h3 className="border-b border-[#E6E2DA] pb-1 text-[11px] font-bold uppercase tracking-wider text-[#121212]">
                  Kecepatan Respons Bank Indonesia
                </h3>
                <div className="grid grid-cols-1 gap-1.5">
                  {BI_SPEED_OPTIONS.map((opt) => {
                    const selected = supplyParams.biResponseSpeed === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() =>
                          setSupplyParams((prev) => ({
                            ...prev,
                            biResponseSpeed: opt.id,
                          }))
                        }
                        className={`flex flex-col items-start rounded border px-3 py-2 text-left transition-colors ${
                          selected
                            ? "border-[#121212] bg-white text-[#121212]"
                            : "border-[#D6D1C7] bg-[#FAF8F5] text-[#59554E] hover:border-[#121212] hover:text-[#121212]"
                        }`}
                      >
                        <span className="text-xs font-bold">{opt.title}</span>
                        <span className="text-[10px]">{opt.subtitle}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2.5">
                <h3 className="border-b border-[#E6E2DA] pb-1 text-[11px] font-bold uppercase tracking-wider text-[#121212]">
                  Intensitas Guncangan &amp; Penyangga
                </h3>
                {SUPPLY_SLIDER_SPECS.map((spec) => (
                  <div key={spec.key} className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <label
                        htmlFor={`tx-supply-${spec.key}`}
                        className="font-medium text-[#121212]"
                      >
                        {spec.label}
                      </label>
                      <span className="font-mono-tabular font-semibold text-[#121212]">
                        {fmtNum(supplyParams[spec.key], 0)} {spec.unit}
                      </span>
                    </div>
                    <input
                      id={`tx-supply-${spec.key}`}
                      type="range"
                      min={spec.min}
                      max={spec.max}
                      step={spec.step}
                      value={supplyParams[spec.key]}
                      onChange={(e) =>
                        setSupplyParams((prev) => ({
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

              <p className="border-t border-[#E6E2DA] pt-2 text-[10px] leading-relaxed text-[#59554E]">
                Transmisi respons BI pada panel ini otomatis menggunakan parameter kanal aktif (pass-through{" "}
                <strong className="font-mono-tabular text-[#121212]">
                  {params.bankPassThroughPct}%
                </strong>
                , sensitivitas kurs{" "}
                <strong className="font-mono-tabular text-[#121212]">
                  {fmtNum(params.fxOpennessWeight, 2)}×
                </strong>
                ).
              </p>
            </div>

            {/* Right Zone: KPIs, Charts & 3-Speed Benchmark */}
            <div className="xl:col-span-8 space-y-4">
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <KpiCard
                  title="Puncak Inflasi IHK"
                  value={fmtSignedPct(supplyResult.peakHeadlineInflationPct)}
                  deltaText={`Q${supplyResult.peakInflationQuarter} · Hemat ${fmtNum(supplyResult.inflationSavedByBiPct, 2)}% vs pasif`}
                  deltaTone={
                    supplyResult.peakHeadlineInflationPct >= 3.0
                      ? "negative"
                      : "warning"
                  }
                />
                <KpiCard
                  title="Kontraksi PDB Puncak"
                  value={fmtSignedPct(supplyResult.troughOutputPct)}
                  deltaText={`Pada Q${supplyResult.troughOutputQuarter} · Pengorbanan ${fmtNum(supplyResult.cumulativeOutputSacrificePct, 2)}%`}
                  deltaTone="negative"
                />
                <KpiCard
                  title="Tameng Inflasi Kurs BI"
                  value={`−${fmtNum(supplyResult.fxShieldCumulativePct, 2)}%`}
                  deltaText="Redaman impor via apresiasi Rupiah"
                  deltaTone="positive"
                />
                <KpiCard
                  title="Normalisasi & Rezim"
                  value={`Q${supplyResult.normalizationQuarter}`}
                  deltaText={`Status: ${supplyResult.stagflationSeverity}`}
                  deltaTone={
                    supplyResult.stagflationSeverity === "Berat (Stagflasi)"
                      ? "negative"
                      : supplyResult.stagflationSeverity === "Sedang"
                        ? "warning"
                        : "positive"
                  }
                />
              </div>

              <div className="rounded border border-[#EDE9E0] bg-white p-3.5 space-y-2">
                <h3 className="text-sm font-bold text-[#121212]">
                  Dinamika Stagflasi &amp; Kecepatan Respons BI (Q0–Q12)
                </h3>
                <p className="text-[11px] text-[#59554E]">
                  Bandingkan lonjakan inflasi tanpa tindakan BI (garis abu-abu putus-putus) terhadap jalur inflasi &amp; PDB dengan kecepatan respons aktif ({supplyParams.biResponseSpeed === "preemptive" ? "Pre-Emptive Q0" : supplyParams.biResponseSpeed === "normal" ? "Standar RDG Q1" : "Behind the Curve Q3"}).
                </p>
                <ChartContainer
                  title="Lintasan Inflasi IHK, Rambatan Ekspektasi & Output Gap"
                  option={supplyTrajectoryOption}
                  height={280}
                  embedded
                />
              </div>

              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <div className="rounded border border-[#EDE9E0] bg-white p-3.5 space-y-2">
                  <h3 className="text-sm font-bold text-[#121212]">
                    Dekomposisi Tekanan Biaya vs Peredam Moneter
                  </h3>
                  <ChartContainer
                    title="Komponen Cost-Push vs FX Shield & Demand Cooling"
                    option={supplyDecompOption}
                    height={240}
                    embedded
                  />
                </div>

                <div className="rounded border border-[#EDE9E0] bg-white p-3.5 space-y-2">
                  <h3 className="text-sm font-bold text-[#121212]">
                    Uji Ketahanan Lonjakan Komoditas (10%–80%)
                  </h3>
                  <ChartContainer
                    title="Puncak Inflasi per Kecepatan Respons BI"
                    option={commoditySweepOption}
                    height={240}
                    embedded
                  />
                </div>
              </div>

              {/* 3-Speed Benchmark Table */}
              <div className="rounded border border-[#EDE9E0] bg-white p-3.5 space-y-2.5">
                <h3 className="text-sm font-bold text-[#121212]">
                  Matriks Uji Kecepatan Respons Bank Indonesia (Skenario Sama)
                </h3>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[640px] border-collapse text-right text-xs font-mono-tabular">
                    <thead>
                      <tr className="border-b border-[#D6D1C7] bg-[#FAF8F5] text-[10px] font-semibold uppercase tracking-wider text-[#59554E]">
                        <th className="py-2 pl-3 pr-2 text-left">
                          Strategi Kecepatan BI
                        </th>
                        <th className="py-2 px-2">Jeda</th>
                        <th className="py-2 px-2 text-[#E3120B]">
                          Puncak Inflasi
                        </th>
                        <th className="py-2 px-2 text-[#B45309]">
                          Rambatan Inti
                        </th>
                        <th className="py-2 px-2 text-[#006BA2]">
                          Lembah PDB
                        </th>
                        <th className="py-2 px-2 text-[#146C43]">
                          Tameng Kurs
                        </th>
                        <th className="py-2 pl-2 pr-3">Normalisasi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EDE9E0]">
                      {supplyResult.speedComparison.map((row) => {
                        const isActive =
                          row.speed === supplyParams.biResponseSpeed;
                        const isRec = row.speed === supplyResult.recommendedSpeed;
                        return (
                          <tr
                            key={row.speed}
                            className={
                              isActive ? "bg-[#FAF8F5] font-semibold" : ""
                            }
                          >
                            <td className="py-2 pl-3 pr-2 text-left font-sans text-[#121212]">
                              <span>{row.label}</span>
                              {isRec && (
                                <span className="ml-1.5 text-[10px] font-bold text-[#146C43]">
                                  · Direkomendasikan
                                </span>
                              )}
                            </td>
                            <td className="py-2 px-2">
                              {row.reactionDelayQuarters}Q
                            </td>
                            <td className="py-2 px-2 text-[#E3120B]">
                              +{fmtNum(row.peakInflationPct, 2)}% (Q
                              {row.peakInflationQuarter})
                            </td>
                            <td className="py-2 px-2 text-[#B45309]">
                              +{fmtNum(row.peakSecondRoundPct, 2)}%
                            </td>
                            <td className="py-2 px-2 text-[#006BA2]">
                              {fmtSignedPct(row.troughOutputPct)}
                            </td>
                            <td className="py-2 px-2 text-[#146C43]">
                              −{fmtNum(row.fxShieldCumulativePct, 2)}%
                            </td>
                            <td className="py-2 pl-2 pr-3">
                              Q{row.normalizationQuarter}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <div className="rounded border border-[#D6D1C7] bg-[#FAF8F5] p-3.5 space-y-1">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#121212]">
                    Dilema Stagflasi &amp; Kecepatan Respons
                  </div>
                  <p className="text-xs leading-relaxed text-[#3F3D39]">
                    {supplyResult.policyTradeOffSummary}
                  </p>
                </div>
                <div className="rounded border border-[#D6D1C7] bg-[#FAF8F5] p-3.5 space-y-1">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#121212]">
                    Sinergi Subsidi APBN &amp; Stabilisasi Kurs
                  </div>
                  <p className="text-xs leading-relaxed text-[#3F3D39]">
                    {supplyResult.fxBufferSummary}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: SENSITIVITY SWEEPS */}
      {activeTab === "sensitivity" && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="rounded border border-[#EDE9E0] bg-white p-3.5 space-y-2">
            <h3 className="text-sm font-bold text-[#121212]">
              Sensitivitas Pass-Through Perbankan (20%–95%)
            </h3>
            <p className="text-[11px] text-[#59554E]">
              Semakin tinggi penerusan suku bunga oleh bank umum, semakin kuat dampak ke PDB dan inflasi pada besaran kejutan yang sama.
            </p>
            <ChartContainer
              title="Pengaruh Pass-Through Bank terhadap Dampak Puncak"
              option={ptSweepOption}
              height={290}
              embedded
            />
          </div>

          <div className="rounded border border-[#EDE9E0] bg-white p-3.5 space-y-2">
            <h3 className="text-sm font-bold text-[#121212]">
              Sensitivitas Kekakuan Harga (20%–90%) terhadap Lag Inflasi
            </h3>
            <p className="text-[11px] text-[#59554E]">
              Kekakuan harga lebih tinggi memperkecil respons inflasi jangka pendek dan menggeser puncak dampak inflasi semakin jauh ke kuartal belakang.
            </p>
            <ChartContainer
              title="Kekakuan Harga vs Besaran & Waktu Puncak Inflasi"
              option={stickySweepOption}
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
              placeholder="Simpan konfigurasi aktif (mis. Pengetatan Kurs Tinggi)..."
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
                onClick={() => setSavedScenarios(clearTransmissionScenarios())}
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
                    <th className="py-2 px-2 text-right">Kejutan</th>
                    <th className="py-2 px-2 text-right">Puncak PDB</th>
                    <th className="py-2 px-2 text-right">Puncak Inflasi</th>
                    <th className="py-2 px-2 text-right">Risiko</th>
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
                        {fmtSignedBps(sc.params.policyShockBps)}
                      </td>
                      <td className="py-2 px-2 text-right font-mono-tabular text-[#006BA2]">
                        {fmtSignedPct(sc.peakOutputDeltaPct)} (Q{sc.peakOutputQuarter})
                      </td>
                      <td className="py-2 px-2 text-right font-mono-tabular text-[#E3120B]">
                        {fmtSignedPct(sc.peakInflationDeltaPct)} (Q
                        {sc.peakInflationQuarter})
                      </td>
                      <td className="py-2 px-2 text-right font-medium">
                        {sc.overshootRisk}
                      </td>
                      <td className="py-2 pl-2 pr-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedCaseId(sc.caseId);
                            setParams({ ...sc.params });
                            setActiveTab("impulse");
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
                            setSavedScenarios(deleteTransmissionScenario(sc.id))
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
              Perbandingan 6 Studi Kasus Transmisi Bank Indonesia &amp; Teori Klasik
            </h3>
            <ChartContainer
              title="Dampak Puncak & Jeda Waktu Antar Episode Kebijakan"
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
                      {cs.transmissionLesson}
                    </p>
                  </div>

                  <div className="space-y-2 border-t border-[#EDE9E0] pt-2">
                    <div className="grid grid-cols-3 gap-1.5 text-center font-mono-tabular text-[11px]">
                      <div className="rounded border border-[#EDE9E0] bg-[#FAF8F5] px-1.5 py-1">
                        <div className="text-[9px] text-[#6E685E]">Kejutan</div>
                        <div className="font-semibold text-[#121212]">
                          {fmtSignedBps(cs.params.policyShockBps)}
                        </div>
                      </div>
                      <div className="rounded border border-[#EDE9E0] bg-[#FAF8F5] px-1.5 py-1">
                        <div className="text-[9px] text-[#6E685E]">
                          PDB (Q{sim.peakOutputQuarter})
                        </div>
                        <div className="font-semibold text-[#006BA2]">
                          {fmtSignedPct(sim.peakOutputDeltaPct)}
                        </div>
                      </div>
                      <div className="rounded border border-[#EDE9E0] bg-[#FAF8F5] px-1.5 py-1">
                        <div className="text-[9px] text-[#6E685E]">
                          Inf (Q{sim.peakInflationQuarter})
                        </div>
                        <div className="font-semibold text-[#E3120B]">
                          {fmtSignedPct(sim.peakInflationDeltaPct)}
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
