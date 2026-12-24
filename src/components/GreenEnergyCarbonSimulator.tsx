import { useMemo, useState } from "react";
import * as echarts from "echarts";
import {
  Bookmark,
  Globe,
  Leaf,
  RotateCcw,
  Save,
  Sliders,
  Trash2,
  TrendingUp,
} from "lucide-react";
import { ChartContainer, TERMINAL_CHART_BASE } from "./ChartContainer";
import { KpiCard } from "./UiPrimitives";
import {
  DEFAULT_GREEN_PARAMS,
  GREEN_CASE_STUDIES,
  GREEN_PRESETS,
  GreenCaseStudy,
  GreenEnergyCarbonParams,
  GreenTransitionStatus,
  MacCategory,
  SavedGreenScenario,
  buildCarbonPriceSweep,
  buildEbtSubsidySweep,
  buildWaccTransitionSweep,
  clearGreenScenarios,
  deleteGreenScenario,
  loadSavedGreenScenarios,
  runGreenEnergyCarbonSimulation,
  saveGreenScenario,
} from "../engines/greenEnergyCarbonEngine";

type GreenTab = "mac" | "sensitivity" | "cases" | "scenarios";
type GlobalMode = "abate_ebt" | "fiscal_clearing";

function statusColor(status: GreenTransitionStatus): string {
  if (status === "Transisi Seimbang & Berkelanjutan") return "#146C43";
  if (status === "Dekomposisi Agresif & Surplus Karbon") return "#006BA2";
  if (status === "Beban Fiskal Subsidi Tinggi") return "#B45309";
  return "#E3120B";
}

function statusTone(
  status: GreenTransitionStatus
): "positive" | "negative" | "warning" | "neutral" {
  if (status === "Transisi Seimbang & Berkelanjutan") return "positive";
  if (status === "Dekomposisi Agresif & Surplus Karbon") return "neutral";
  if (status === "Beban Fiskal Subsidi Tinggi") return "warning";
  return "negative";
}

function macCategoryColor(cat: MacCategory, isAdopted: boolean): string {
  if (!isAdopted) return "#CFCAC0";
  if (cat === "Efisiensi") return "#146C43";
  if (cat === "EBT & Grid") return "#006BA2";
  if (cat === "AFOLU") return "#0F766E";
  return "#B45309";
}

interface SliderSpec {
  key: keyof GreenEnergyCarbonParams;
  label: string;
  min: number;
  max: number;
  step: number;
  unit: string;
  hint: string;
}

const SLIDER_GROUPS: Array<{ title: string; items: SliderSpec[] }> = [
  {
    title: "Harga Karbon & Pasar ETS",
    items: [
      {
        key: "carbonPriceUsdPerT",
        label: "Harga Karbon Aktif",
        min: 0,
        max: 120,
        step: 2,
        unit: "USD/t",
        hint: "Harga lelang izin emisi atau pajak karbon domestik.",
      },
      {
        key: "etsCapStrictnessPct",
        label: "Pemangkasan Cap ETS",
        min: 0,
        max: 55,
        step: 1,
        unit: "%",
        hint: "Penurunan kuota izin gratis terhadap proyeksi BAU.",
      },
      {
        key: "cbamExposurePct",
        label: "Eksposur Ekspor CBAM",
        min: 0,
        max: 80,
        step: 2,
        unit: "%",
        hint: "Porsi ekspor industri padat karbon terkena pajak perbatasan.",
      },
      {
        key: "revenueRecyclingEbtPct",
        label: "Daur Ulang ke EBT & Grid",
        min: 0,
        max: 100,
        step: 5,
        unit: "%",
        hint: "Sisanya dikompensasikan sebagai transfer rumah tangga.",
      },
    ],
  },
  {
    title: "Subsidi EBT, Modal & Grid",
    items: [
      {
        key: "ebtSubsidyPct",
        label: "Subsidi CAPEX / Tarif EBT",
        min: 0,
        max: 45,
        step: 1,
        unit: "%",
        hint: "Menekan biaya efektif wedge EBT, menambah beban APBN.",
      },
      {
        key: "costOfCapitalPct",
        label: "Biaya Modal EBT (WACC)",
        min: 4,
        max: 14,
        step: 0.5,
        unit: "%",
        hint: "Blended finance/JETP menekan WACC proyek energi bersih.",
      },
      {
        key: "coalPhaseOutPct",
        label: "Pensiun Dini PLTU",
        min: 0,
        max: 75,
        step: 1,
        unit: "%",
        hint: "Memperluas potensi pengurangan emisi batu bara & biomassa.",
      },
      {
        key: "gridStorageIdx",
        label: "Kesiapan Grid & BESS",
        min: 15,
        max: 95,
        step: 1,
        unit: "poin",
        hint: "Transmisi antarpulau & baterai menekan biaya curtailment.",
      },
    ],
  },
  {
    title: "Integritas Offset & Horizon",
    items: [
      {
        key: "afoluEnforcementIdx",
        label: "Penegakan Gambut & AFOLU",
        min: 15,
        max: 95,
        step: 1,
        unit: "poin",
        hint: "Kredibilitas MRV menurunkan premi risiko kredit karbon alam.",
      },
      {
        key: "horizonYears",
        label: "Horizon Transisi",
        min: 5,
        max: 25,
        step: 1,
        unit: "thn",
        hint: "Rentang proyeksi lintasan emisi sejak 2025.",
      },
    ],
  },
];

function fmtNum(v: number, digits = 1): string {
  return v.toLocaleString("id-ID", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

function fmtSignedUsdB(v: number): string {
  const sign = v > 0 ? "+" : v < 0 ? "−" : "";
  return `${sign}USD ${fmtNum(Math.abs(v), 2)} M`;
}

export function GreenEnergyCarbonSimulator() {
  const [activeTab, setActiveTab] = useState<GreenTab>("mac");
  const [selectedCaseId, setSelectedCaseId] = useState<string>(
    GREEN_CASE_STUDIES[0].id
  );
  const [params, setParams] = useState<GreenEnergyCarbonParams>({
    ...DEFAULT_GREEN_PARAMS,
  });
  const [globalMode, setGlobalMode] = useState<GlobalMode>("abate_ebt");
  const [savedScenarios, setSavedScenarios] = useState<SavedGreenScenario[]>(
    () => loadSavedGreenScenarios()
  );
  const [scenarioName, setScenarioName] = useState<string>("");
  const [statusNotice, setStatusNotice] = useState<{
    text: string;
    tone: "info" | "warn";
  } | null>(null);

  const activeCase =
    GREEN_CASE_STUDIES.find((c) => c.id === selectedCaseId) ??
    GREEN_CASE_STUDIES[0];

  const result = useMemo(
    () => runGreenEnergyCarbonSimulation(params),
    [params]
  );

  const carbonPriceSweep = useMemo(
    () => (activeTab === "sensitivity" ? buildCarbonPriceSweep(params) : []),
    [activeTab, params]
  );

  const subsidySweep = useMemo(
    () => (activeTab === "sensitivity" ? buildEbtSubsidySweep(params) : []),
    [activeTab, params]
  );

  const waccSweep = useMemo(
    () => (activeTab === "sensitivity" ? buildWaccTransitionSweep(params) : []),
    [activeTab, params]
  );

  const benchmarkResults = useMemo(() => {
    return GREEN_CASE_STUDIES.map((cs) => ({
      cs,
      sim: runGreenEnergyCarbonSimulation(cs.defaultParams),
    }));
  }, []);

  const handleSelectCase = (id: string) => {
    const next = GREEN_CASE_STUDIES.find((c) => c.id === id);
    if (!next) return;
    setSelectedCaseId(id);
    setParams({ ...next.defaultParams });
    setStatusNotice({
      text: `Studi kasus ${next.shortLabel} dimuat (${next.categoryTag}).`,
      tone: "info",
    });
  };

  const handleApplyPreset = (presetId: string) => {
    const preset = GREEN_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setParams({ ...preset.params });
    setStatusNotice({
      text: `Prasetel "${preset.label}" diterapkan ke kurva MAC & pasar karbon.`,
      tone: "info",
    });
  };

  const handleReset = () => {
    setSelectedCaseId(GREEN_CASE_STUDIES[0].id);
    setParams({ ...DEFAULT_GREEN_PARAMS });
    setStatusNotice({
      text: "Parameter dikembalikan ke basis Akselerasi JETP & RUPTL Indonesia.",
      tone: "info",
    });
  };

  const handleLoadCase = (cs: GreenCaseStudy) => {
    setSelectedCaseId(cs.id);
    setParams({ ...cs.defaultParams });
    setActiveTab("mac");
    setStatusNotice({
      text: `Studi kasus ${cs.episode} dimuat ke kurva MAC.`,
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
    const next = saveGreenScenario(trimmed, activeCase, params, result);
    setSavedScenarios(next);
    setScenarioName("");
    setStatusNotice({
      text: `Skenario "${trimmed}" tersimpan (${next.length}/6 slot).`,
      tone: "info",
    });
  };

  const handleDeleteScenario = (id: string) => {
    setSavedScenarios(deleteGreenScenario(id));
    setStatusNotice({
      text: "Skenario dihapus dari penyimpanan lokal.",
      tone: "info",
    });
  };

  const handleClearScenarios = () => {
    setSavedScenarios(clearGreenScenarios());
    setStatusNotice({
      text: "Seluruh skenario tersimpan telah dibersihkan.",
      tone: "info",
    });
  };

  // ECharts 1: Variable-Width Stepped Marginal Abatement Cost (MAC) Curve
  const macOption = useMemo<echarts.EChartsOption>(() => {
    const maxCum =
      result.macCurve.length > 0
        ? result.macCurve[result.macCurve.length - 1].cumEndMt
        : 450;
    const minY = Math.min(
      -40,
      ...result.macCurve.map((w) => w.effectiveCostUsdPerT)
    );
    const maxY = Math.max(
      95,
      params.carbonPriceUsdPerT + 15,
      result.market.impliedClearingPriceUsd + 15,
      ...result.macCurve.map((w) => w.effectiveCostUsdPerT)
    );

    const seriesData = result.macCurve.map((w, idx) => [
      w.cumStartMt,
      w.cumEndMt,
      w.effectiveCostUsdPerT,
      idx,
      w.isAdopted ? 1 : 0,
    ]);

    return {
      ...TERMINAL_CHART_BASE,
      tooltip: {
        trigger: "item",
        backgroundColor: "#FFFFFF",
        borderColor: "#D6D1C7",
        borderWidth: 1,
        textStyle: { color: "#121212", fontSize: 11 },
        formatter: (raw: unknown) => {
          const item = raw as { data?: number[] };
          const idx = item?.data?.[3];
          if (typeof idx !== "number") return "";
          const w = result.macCurve[idx];
          if (!w) return "";
          const adoptText = w.isAdopted
            ? `<strong style="color:#146C43">Aktif / Ekonomis</strong> (${fmtNum(w.adoptedMt)} Mt)`
            : w.adoptedMt > 0
            ? `<strong style="color:#B45309">Adopsi Parsial</strong> (${fmtNum(w.adoptedMt)} Mt)`
            : `<span style="color:#59554E">Belum Ekonomis (Di atas harga karbon)</span>`;
          return [
            `<div style="max-width:250px;white-space:normal">`,
            `<div style="font-weight:700;margin-bottom:4px">${w.label}</div>`,
            `<div style="font-size:10px;color:#59554E;margin-bottom:6px">${w.category} · Rentang ${fmtNum(w.cumStartMt, 0)}–${fmtNum(w.cumEndMt, 0)} MtCO₂e</div>`,
            `<div>MAC Efektif: <strong>${w.effectiveCostUsdPerT < 0 ? "−" : ""}USD ${fmtNum(Math.abs(w.effectiveCostUsdPerT))}</strong> / tCO₂e</div>`,
            `<div>MAC Basis: ${w.baseCostUsdPerT < 0 ? "−" : ""}USD ${fmtNum(Math.abs(w.baseCostUsdPerT))} / tCO₂e</div>`,
            `<div>Potensi Penuh: <strong>${fmtNum(w.abatementPotentialMt)} MtCO₂e/thn</strong></div>`,
            `<div>Status: ${adoptText}</div>`,
            `<div style="margin-top:5px;font-size:10px;color:#59554E;border-top:1px solid #EDE9E0;padding-top:4px">${w.mechanismNote}</div>`,
            `</div>`,
          ].join("");
        },
      },
      grid: { left: 56, right: 24, top: 44, bottom: 48 },
      xAxis: {
        type: "value",
        name: "Kumulatif Abatement (MtCO₂e/thn)",
        nameLocation: "middle",
        nameGap: 30,
        min: 0,
        max: Math.ceil(maxCum / 25) * 25,
        nameTextStyle: { color: "#59554E", fontSize: 11 },
        axisLabel: { color: "#59554E", fontSize: 10 },
        splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
      },
      yAxis: {
        type: "value",
        name: "USD/tCO₂e",
        min: Math.floor(minY / 10) * 10,
        max: Math.ceil(maxY / 10) * 10,
        nameTextStyle: { color: "#59554E", fontSize: 10 },
        axisLabel: {
          color: "#59554E",
          fontSize: 10,
          formatter: (val: number) => `$${val}`,
        },
        splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
      },
      series: [
        {
          name: "Kurva MAC",
          type: "custom",
          renderItem: (_params, api) => {
            const xStart = api.value(0) as number;
            const xEnd = api.value(1) as number;
            const yVal = api.value(2) as number;
            const idx = api.value(3) as number;
            const w = result.macCurve[idx];
            const startPx = api.coord([xStart, Math.max(0, yVal)]);
            const endPx = api.coord([xEnd, Math.min(0, yVal)]);
            const yTop = Math.min(startPx[1], endPx[1]);
            const yHeight = Math.max(2, Math.abs(endPx[1] - startPx[1]));
            const width = Math.max(2, endPx[0] - startPx[0] - 1);
            const fill = w
              ? macCategoryColor(w.category, w.isAdopted)
              : "#CFCAC0";
            return {
              type: "rect",
              shape: {
                x: startPx[0] + 0.5,
                y: yTop,
                width,
                height: yHeight,
              },
              style: {
                fill,
                fillOpacity: w?.isAdopted ? 0.9 : 0.65,
                stroke: w?.isAdopted ? "#FFFFFF" : "#A69F92",
                lineWidth: 1,
              },
            };
          },
          encode: { x: [0, 1], y: 2 },
          data: seriesData,
          markLine: {
            symbol: "none",
            silent: true,
            data: [
              {
                yAxis: 0,
                lineStyle: { color: "#121212", width: 1.2 },
                label: { show: false },
              },
              {
                yAxis: params.carbonPriceUsdPerT,
                lineStyle: { color: "#E3120B", width: 2, type: "dashed" },
                label: {
                  show: true,
                  position: "insideEndTop",
                  formatter: `Harga Karbon: USD ${params.carbonPriceUsdPerT}/t`,
                  color: "#E3120B",
                  fontSize: 10,
                  fontWeight: 700,
                },
              },
              {
                yAxis: result.market.impliedClearingPriceUsd,
                lineStyle: { color: "#006BA2", width: 1.6, type: "dotted" },
                label: {
                  show: true,
                  position: "insideStartTop",
                  formatter: `Clearing Cap ETS: USD ${fmtNum(result.market.impliedClearingPriceUsd)}/t`,
                  color: "#006BA2",
                  fontSize: 10,
                },
              },
            ],
          },
        },
      ],
    };
  }, [result, params.carbonPriceUsdPerT]);

  // ECharts 2: Multi-Year Transition Trajectory (Emissions & EBT/Coal Mix)
  const trajectoryOption = useMemo<echarts.EChartsOption>(() => {
    const years = result.trajectory.map((t) => String(t.year));
    return {
      ...TERMINAL_CHART_BASE,
      tooltip: {
        trigger: "axis",
        backgroundColor: "#FFFFFF",
        borderColor: "#D6D1C7",
        borderWidth: 1,
        textStyle: { color: "#121212", fontSize: 11 },
      },
      legend: {
        top: 0,
        textStyle: { fontSize: 10, color: "#3F3D39" },
      },
      grid: { left: 48, right: 48, top: 36, bottom: 28 },
      xAxis: {
        type: "category",
        data: years,
        axisLabel: { color: "#59554E", fontSize: 10 },
      },
      yAxis: [
        {
          type: "value",
          name: "MtCO₂e",
          nameTextStyle: { color: "#59554E", fontSize: 10 },
          axisLabel: { color: "#59554E", fontSize: 10 },
          splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
        },
        {
          type: "value",
          name: "Bauran %",
          min: 0,
          max: 100,
          nameTextStyle: { color: "#59554E", fontSize: 10 },
          axisLabel: { color: "#59554E", fontSize: 10, formatter: "{value}%" },
          splitLine: { show: false },
        },
      ],
      series: [
        {
          name: "Emisi BAU (Mt)",
          type: "line",
          data: result.trajectory.map((t) => t.bauMt),
          lineStyle: { color: "#9C9589", type: "dashed", width: 1.6 },
          itemStyle: { color: "#9C9589" },
          showSymbol: false,
        },
        {
          name: "Emisi Bersih (Mt)",
          type: "line",
          data: result.trajectory.map((t) => t.netEmissionsMt),
          lineStyle: { color: "#121212", width: 2.2 },
          itemStyle: { color: "#121212" },
          areaStyle: { color: "rgba(18, 18, 18, 0.06)" },
          showSymbol: false,
        },
        {
          name: "Porsi EBT (%)",
          type: "line",
          yAxisIndex: 1,
          data: result.trajectory.map((t) => t.ebtSharePct),
          lineStyle: { color: "#146C43", width: 2 },
          itemStyle: { color: "#146C43" },
          showSymbol: false,
        },
        {
          name: "Porsi PLTU (%)",
          type: "line",
          yAxisIndex: 1,
          data: result.trajectory.map((t) => t.coalSharePct),
          lineStyle: { color: "#B45309", width: 1.8, type: "dotted" },
          itemStyle: { color: "#B45309" },
          showSymbol: false,
        },
      ],
    };
  }, [result.trajectory]);

  // ECharts 3: Sensitivity - Carbon Price Sweep
  const priceSweepOption = useMemo<echarts.EChartsOption>(() => {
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
      grid: { left: 48, right: 48, top: 34, bottom: 28 },
      xAxis: {
        type: "category",
        data: carbonPriceSweep.map((d) => `$${d.carbonPriceUsdPerT}`),
        axisLabel: { color: "#59554E", fontSize: 10 },
      },
      yAxis: [
        {
          type: "value",
          name: "MtCO₂e",
          axisLabel: { color: "#59554E", fontSize: 10 },
          splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
        },
        {
          type: "value",
          name: "USD M",
          axisLabel: { color: "#59554E", fontSize: 10 },
          splitLine: { show: false },
        },
      ],
      series: [
        {
          name: "Abatement (Mt)",
          type: "bar",
          data: carbonPriceSweep.map((d) => d.totalAbatedMt),
          itemStyle: { color: "#006BA2", borderRadius: [2, 2, 0, 0] },
          barMaxWidth: 22,
        },
        {
          name: "Saldo Fiskal (USD M)",
          type: "line",
          yAxisIndex: 1,
          data: carbonPriceSweep.map((d) => d.netFiscalBalanceUsdB),
          lineStyle: { color: "#146C43", width: 2 },
          itemStyle: { color: "#146C43" },
        },
      ],
    };
  }, [carbonPriceSweep]);

  // ECharts 4: Sensitivity - EBT Subsidy Sweep
  const subsidySweepOption = useMemo<echarts.EChartsOption>(() => {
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
      grid: { left: 48, right: 48, top: 34, bottom: 28 },
      xAxis: {
        type: "category",
        data: subsidySweep.map((d) => `${d.ebtSubsidyPct}%`),
        axisLabel: { color: "#59554E", fontSize: 10 },
      },
      yAxis: [
        {
          type: "value",
          name: "EBT %",
          axisLabel: { color: "#59554E", fontSize: 10, formatter: "{value}%" },
          splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
        },
        {
          type: "value",
          name: "Biaya USD M",
          axisLabel: { color: "#59554E", fontSize: 10 },
          splitLine: { show: false },
        },
      ],
      series: [
        {
          name: "Bauran EBT (%)",
          type: "line",
          data: subsidySweep.map((d) => d.ebtSharePct),
          lineStyle: { color: "#146C43", width: 2.2 },
          itemStyle: { color: "#146C43" },
        },
        {
          name: "Biaya Subsidi (USD M)",
          type: "bar",
          yAxisIndex: 1,
          data: subsidySweep.map((d) => d.subsidyCostUsdB),
          itemStyle: { color: "#E3120B", opacity: 0.72, borderRadius: [2, 2, 0, 0] },
          barMaxWidth: 22,
        },
      ],
    };
  }, [subsidySweep]);

  // ECharts 5: Sensitivity - WACC Transition Sweep
  const waccSweepOption = useMemo<echarts.EChartsOption>(() => {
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
      grid: { left: 48, right: 48, top: 34, bottom: 28 },
      xAxis: {
        type: "category",
        data: waccSweep.map((d) => `${d.costOfCapitalPct}%`),
        axisLabel: { color: "#59554E", fontSize: 10 },
      },
      yAxis: [
        {
          type: "value",
          name: "USD/t",
          axisLabel: { color: "#59554E", fontSize: 10, formatter: "${value}" },
          splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
        },
        {
          type: "value",
          name: "Manfaat USD M",
          axisLabel: { color: "#59554E", fontSize: 10 },
          splitLine: { show: false },
        },
      ],
      series: [
        {
          name: "Clearing Price ETS (USD/t)",
          type: "line",
          data: waccSweep.map((d) => d.impliedClearingPriceUsd),
          lineStyle: { color: "#B45309", width: 2.2 },
          itemStyle: { color: "#B45309" },
        },
        {
          name: "Manfaat Sosial Bersih (USD M)",
          type: "bar",
          yAxisIndex: 1,
          data: waccSweep.map((d) => d.netSocialBenefitUsdB),
          itemStyle: { color: "#006BA2", opacity: 0.78, borderRadius: [2, 2, 0, 0] },
          barMaxWidth: 22,
        },
      ],
    };
  }, [waccSweep]);

  // ECharts 6: Indonesian & Global Case Study Comparison
  const benchmarkOption = useMemo<echarts.EChartsOption>(() => {
    const labels = benchmarkResults.map((b) => b.cs.shortLabel);
    if (globalMode === "abate_ebt") {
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
        grid: { left: 48, right: 48, top: 34, bottom: 42 },
        xAxis: {
          type: "category",
          data: labels,
          axisLabel: { color: "#59554E", fontSize: 10, interval: 0, rotate: 12 },
        },
        yAxis: [
          {
            type: "value",
            name: "MtCO₂e",
            axisLabel: { color: "#59554E", fontSize: 10 },
            splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
          },
          {
            type: "value",
            name: "EBT %",
            axisLabel: { color: "#59554E", fontSize: 10, formatter: "{value}%" },
            splitLine: { show: false },
          },
        ],
        series: [
          {
            name: "Total Abatement (Mt)",
            type: "bar",
            data: benchmarkResults.map((b) => b.sim.market.totalAbatedMt),
            itemStyle: { color: "#006BA2", borderRadius: [2, 2, 0, 0] },
            barMaxWidth: 28,
          },
          {
            name: "Bauran EBT (%)",
            type: "line",
            yAxisIndex: 1,
            data: benchmarkResults.map((b) => b.sim.market.ebtSharePct),
            lineStyle: { color: "#146C43", width: 2.2 },
            itemStyle: { color: "#146C43" },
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
      grid: { left: 48, right: 48, top: 34, bottom: 42 },
      xAxis: {
        type: "category",
        data: labels,
        axisLabel: { color: "#59554E", fontSize: 10, interval: 0, rotate: 12 },
      },
      yAxis: [
        {
          type: "value",
          name: "Saldo USD M",
          axisLabel: { color: "#59554E", fontSize: 10 },
          splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
        },
        {
          type: "value",
          name: "Clearing USD/t",
          axisLabel: { color: "#59554E", fontSize: 10, formatter: "${value}" },
          splitLine: { show: false },
        },
      ],
      series: [
        {
          name: "Saldo Fiskal Bersih (USD M)",
          type: "bar",
          data: benchmarkResults.map((b) => ({
            value: b.sim.market.netFiscalBalanceUsdB,
            itemStyle: {
              color:
                b.sim.market.netFiscalBalanceUsdB >= 0 ? "#146C43" : "#E3120B",
            },
          })),
          barMaxWidth: 28,
        },
        {
          name: "Implied Clearing Price (USD/t)",
          type: "line",
          yAxisIndex: 1,
          data: benchmarkResults.map((b) => b.sim.market.impliedClearingPriceUsd),
          lineStyle: { color: "#B45309", width: 2.2 },
          itemStyle: { color: "#B45309" },
        },
      ],
    };
  }, [benchmarkResults, globalMode]);

  const badgeColor = statusColor(result.status);

  return (
    <section
      id="green-energy-carbon-simulator"
      className="rounded-md border border-[#D6D1C7] bg-[#FFFFFF] p-4 sm:p-6 space-y-5"
    >
      {/* Header */}
      <div className="flex flex-col gap-3 border-b border-[#EDE9E0] pb-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="space-y-1.5 max-w-3xl">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium uppercase tracking-wider text-[#59554E]">
            <Leaf className="h-3.5 w-3.5 text-[#146C43]" aria-hidden="true" />
            <span>Green Energy &amp; Carbon Pricing</span>
            <span className="text-[#C8C2B7]">·</span>
            <span>{activeCase.categoryTag}</span>
          </div>
          <h2 className="font-serif text-xl sm:text-2xl font-bold tracking-tight text-[#121212]">
            Simulator Transisi Energi &amp; Pasar Karbon
          </h2>
          <p className="text-xs sm:text-sm leading-relaxed text-[#59554E]">
            Analisis interaktif kurva <em>Marginal Abatement Cost</em> (MAC), efektivitas subsidi EBT dibanding biaya modal (WACC), mekanisme perdagangan karbon (ETS/IDXCarbon), serta paparan pajak perbatasan karbon (CBAM) pada transisi energi Indonesia.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            className="inline-flex items-center rounded border px-2.5 py-1 text-[11px] font-semibold"
            style={{
              borderColor: badgeColor,
              color: badgeColor,
              backgroundColor: "#FAF8F5",
            }}
          >
            {result.status}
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

      {/* Case Selector & Presets Bar */}
      <div className="flex flex-col gap-3 rounded border border-[#EDE9E0] bg-[#FAF8F5] p-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <label
            htmlFor="green-case-select"
            className="text-[11px] font-semibold uppercase tracking-wide text-[#59554E]"
          >
            Kasus:
          </label>
          <select
            id="green-case-select"
            value={selectedCaseId}
            onChange={(e) => handleSelectCase(e.target.value)}
            className="min-h-[34px] rounded border border-[#D6D1C7] bg-white px-2.5 py-1 text-xs font-medium text-[#121212] focus:border-[#121212] focus:outline-none"
          >
            {GREEN_CASE_STUDIES.map((cs) => (
              <option key={cs.id} value={cs.id}>
                {cs.shortLabel} ({cs.categoryTag})
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-medium text-[#59554E] mr-1">
            Prasetel:
          </span>
          {GREEN_PRESETS.map((preset) => (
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
          title="Total Abatement"
          value={`${fmtNum(result.market.totalAbatedMt)} Mt`}
          deltaText={`${fmtNum(result.market.abatementSharePct)}% dari BAU`}
          deltaTone={result.market.abatementSharePct >= 28 ? "positive" : "warning"}
        />
        <KpiCard
          title="Bauran EBT"
          value={`${fmtNum(result.market.ebtSharePct)}%`}
          deltaText={`PLTU ${fmtNum(result.market.coalSharePct)}%`}
          deltaTone={result.market.ebtSharePct >= 38 ? "positive" : "neutral"}
        />
        <KpiCard
          title="Clearing Cap ETS"
          value={`USD ${fmtNum(result.market.impliedClearingPriceUsd)}`}
          deltaText={`Aktif USD ${params.carbonPriceUsdPerT}/t`}
          deltaTone="neutral"
        />
        <KpiCard
          title="Saldo Fiskal Bersih"
          value={fmtSignedUsdB(result.market.netFiscalBalanceUsdB)}
          deltaText={`Lelang $${fmtNum(result.market.marketRevenueUsdB, 2)}M · Sub $${fmtNum(result.market.subsidyCostUsdB, 2)}M`}
          deltaTone={result.market.netFiscalBalanceUsdB >= 0 ? "positive" : "negative"}
        />
        <KpiCard
          title="Manfaat Sosial Bersih"
          value={fmtSignedUsdB(result.market.netSocialBenefitUsdB)}
          deltaText={`CBAM tersisa $${fmtNum(result.market.cbamPenaltyUsdB, 2)}M`}
          deltaTone={result.market.netSocialBenefitUsdB >= 0 ? "positive" : "negative"}
        />
      </div>

      {/* Navigation Tabs */}
      <div
        role="tablist"
        aria-label="Tab Simulator Transisi Energi & Pasar Karbon"
        className="flex items-center gap-1 overflow-x-auto border-b border-[#EDE9E0]"
      >
        {[
          { id: "mac", label: "Kurva MAC & Pasar Karbon", icon: Sliders },
          { id: "sensitivity", label: "Sensitivitas & Transisi", icon: TrendingUp },
          { id: "cases", label: "Kasus RI & Global", icon: Globe },
          {
            id: "scenarios",
            label: `Tersimpan (${savedScenarios.length})`,
            icon: Bookmark,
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
              onClick={() => setActiveTab(tab.id as GreenTab)}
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

      {/* TAB 1: MAC CURVE, SLIDERS, SECTORAL ETS & TRAJECTORY */}
      {activeTab === "mac" && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
            {/* Left Parameter Controls */}
            <div className="xl:col-span-4 space-y-4 rounded border border-[#EDE9E0] bg-[#FAF8F5] p-3.5">
              {SLIDER_GROUPS.map((group) => (
                <div key={group.title} className="space-y-2.5">
                  <h3 className="border-b border-[#E6E2DA] pb-1 text-[11px] font-bold uppercase tracking-wider text-[#121212]">
                    {group.title}
                  </h3>
                  <div className="space-y-2.5">
                    {group.items.map((spec) => (
                      <div key={spec.key} className="space-y-1">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <label
                            htmlFor={`green-${spec.key}`}
                            className="font-medium text-[#121212]"
                          >
                            {spec.label}
                          </label>
                          <span className="font-mono-tabular font-semibold text-[#121212]">
                            {params[spec.key]} {spec.unit}
                          </span>
                        </div>
                        <input
                          id={`green-${spec.key}`}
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
                        <p className="text-[10px] leading-snug text-[#6E685E]">
                          {spec.hint}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            {/* Right MAC Curve + Policy Insight + Trajectory */}
            <div className="xl:col-span-8 space-y-4">
              <div className="rounded border border-[#EDE9E0] bg-white p-3.5 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-[#121212]">
                      Kurva Marginal Abatement Cost (MAC) — Urutan Biaya Termurah
                    </h3>
                    <p className="text-[11px] text-[#59554E]">
                      Lebar balok = potensi pengurangan emisi (MtCO₂e/thn) · Tinggi = biaya marjinal efektif (USD/tCO₂e)
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5 text-[10px] text-[#3F3D39]">
                    <span className="inline-flex items-center gap-1">
                      <span className="inline-block h-2.5 w-2.5 bg-[#146C43]" />
                      Efisiensi
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="inline-block h-2.5 w-2.5 bg-[#006BA2]" />
                      EBT &amp; Grid
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="inline-block h-2.5 w-2.5 bg-[#0F766E]" />
                      AFOLU
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="inline-block h-2.5 w-2.5 bg-[#B45309]" />
                      Industri &amp; PLTU
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="inline-block h-2.5 w-2.5 bg-[#CFCAC0]" />
                      Belum Aktif
                    </span>
                  </div>
                </div>
                <ChartContainer
                  title="Kurva Marginal Abatement Cost (MAC)"
                  option={macOption}
                  height={320}
                  embedded
                />
              </div>

              {/* Policy Narrative Callout */}
              <div className="rounded border border-[#D6D1C7] bg-[#FAF8F5] px-4 py-3 text-xs leading-relaxed text-[#3F3D39]">
                <span className="font-bold text-[#121212]">
                  Ringkasan Ekonomi Kebijakan ({activeCase.shortLabel}):{" "}
                </span>
                {result.policySummary}
              </div>

              {/* Trajectory Chart */}
              <div className="rounded border border-[#EDE9E0] bg-white p-3.5 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-[#121212]">
                      Lintasan Dekarbonisasi &amp; Bauran Listrik (2025–{2025 + params.horizonYears})
                    </h3>
                    <p className="text-[11px] text-[#59554E]">
                      Perbandingan proyeksi BAU terhadap emisi bersih serta pergeseran bauran EBT vs PLTU batu bara
                    </p>
                  </div>
                  <span className="font-mono-tabular text-[11px] text-[#59554E]">
                    Volume ETS diperdagangkan: {fmtNum(result.market.tradedVolumeMt)} MtCO₂e
                  </span>
                </div>
                <ChartContainer
                  title={`Lintasan Dekarbonisasi & Bauran Listrik (2025–${2025 + params.horizonYears})`}
                  option={trajectoryOption}
                  height={240}
                  embedded
                />
              </div>
            </div>
          </div>

          {/* Sectoral Cap-and-Trade Ledger Table */}
          <div className="rounded border border-[#EDE9E0] bg-white p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[#121212]">
                Neraca Perdagangan Karbon Sektoral (Cap-and-Trade / IDXCarbon)
              </h3>
              <span className="font-mono-tabular text-[11px] text-[#59554E]">
                Cap Total ETS: {fmtNum(result.market.etsCapMt)} Mt · Harga Acuan: USD {params.carbonPriceUsdPerT}/tCO₂e
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#D6D1C7] text-[10px] font-semibold uppercase tracking-wider text-[#59554E]">
                    <th className="py-2 pr-3">Sektor</th>
                    <th className="py-2 px-2 text-right">BAU (Mt)</th>
                    <th className="py-2 px-2 text-right">Alokasi Izin (Mt)</th>
                    <th className="py-2 px-2 text-right">Abatement (Mt)</th>
                    <th className="py-2 px-2 text-right">Emisi Bersih (Mt)</th>
                    <th className="py-2 px-2 text-right">Surplus / Defisit</th>
                    <th className="py-2 px-2">Peran Pasar</th>
                    <th className="py-2 pl-2 text-right">Arus Kas</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDE9E0]">
                  {result.sectors.map((s) => (
                    <tr key={s.sectorId} className="hover:bg-[#FAF8F5]">
                      <td className="py-2 pr-3 font-medium text-[#121212]">
                        {s.label}
                      </td>
                      <td className="py-2 px-2 text-right font-mono-tabular text-[#59554E]">
                        {fmtNum(s.baselineMt)}
                      </td>
                      <td className="py-2 px-2 text-right font-mono-tabular text-[#121212]">
                        {fmtNum(s.allowanceMt)}
                      </td>
                      <td className="py-2 px-2 text-right font-mono-tabular text-[#146C43]">
                        {fmtNum(s.abatedMt)}
                      </td>
                      <td className="py-2 px-2 text-right font-mono-tabular text-[#121212]">
                        {fmtNum(s.netMt)}
                      </td>
                      <td
                        className={`py-2 px-2 text-right font-mono-tabular font-semibold ${
                          s.balanceMt > 1.5
                            ? "text-[#146C43]"
                            : s.balanceMt < -1.5
                            ? "text-[#E3120B]"
                            : "text-[#59554E]"
                        }`}
                      >
                        {s.balanceMt > 0 ? "+" : ""}
                        {fmtNum(s.balanceMt)} Mt
                      </td>
                      <td className="py-2 px-2">
                        <span
                          className={`text-[11px] font-semibold ${
                            s.roleLabel === "Penjual Kredit"
                              ? "text-[#146C43]"
                              : s.roleLabel === "Pembeli Izin"
                              ? "text-[#E3120B]"
                              : "text-[#59554E]"
                          }`}
                        >
                          {s.roleLabel}
                        </span>
                      </td>
                      <td
                        className={`py-2 pl-2 text-right font-mono-tabular font-semibold ${
                          s.netCashflowUsdB >= 0
                            ? "text-[#146C43]"
                            : "text-[#E3120B]"
                        }`}
                      >
                        {fmtSignedUsdB(s.netCashflowUsdB)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Detailed MAC Wedge Table */}
          <div className="rounded border border-[#EDE9E0] bg-white p-3.5 space-y-2.5">
            <h3 className="text-sm font-bold text-[#121212]">
              Daftar Wedge Teknologi pada Kurva MAC (Diurutkan dari Termurah)
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#D6D1C7] text-[10px] font-semibold uppercase tracking-wider text-[#59554E]">
                    <th className="py-2 pr-3">Teknologi / Intervensi</th>
                    <th className="py-2 px-2">Kategori</th>
                    <th className="py-2 px-2 text-right">MAC Basis</th>
                    <th className="py-2 px-2 text-right">MAC Efektif</th>
                    <th className="py-2 px-2 text-right">Potensi (Mt)</th>
                    <th className="py-2 px-2 text-right">Teradopsi (Mt)</th>
                    <th className="py-2 pl-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDE9E0]">
                  {result.macCurve.map((w) => (
                    <tr key={w.id} className="hover:bg-[#FAF8F5]">
                      <td className="py-2 pr-3">
                        <div className="font-medium text-[#121212]">{w.label}</div>
                        <div className="text-[10px] text-[#6E685E]">
                          {w.mechanismNote}
                        </div>
                      </td>
                      <td className="py-2 px-2 text-[#59554E] whitespace-nowrap">
                        {w.category}
                      </td>
                      <td className="py-2 px-2 text-right font-mono-tabular text-[#59554E] whitespace-nowrap">
                        {w.baseCostUsdPerT < 0 ? "−" : ""}${fmtNum(Math.abs(w.baseCostUsdPerT))}
                      </td>
                      <td
                        className={`py-2 px-2 text-right font-mono-tabular font-semibold whitespace-nowrap ${
                          w.effectiveCostUsdPerT <= 0
                            ? "text-[#146C43]"
                            : w.isAdopted
                            ? "text-[#006BA2]"
                            : "text-[#59554E]"
                        }`}
                      >
                        {w.effectiveCostUsdPerT < 0 ? "−" : ""}${fmtNum(Math.abs(w.effectiveCostUsdPerT))}
                      </td>
                      <td className="py-2 px-2 text-right font-mono-tabular text-[#121212]">
                        {fmtNum(w.abatementPotentialMt)}
                      </td>
                      <td className="py-2 px-2 text-right font-mono-tabular font-semibold text-[#121212]">
                        {fmtNum(w.adoptedMt)}
                      </td>
                      <td className="py-2 pl-2 whitespace-nowrap">
                        <span
                          className={`text-[11px] font-semibold ${
                            w.isAdopted
                              ? "text-[#146C43]"
                              : w.adoptedMt > 0
                              ? "text-[#B45309]"
                              : "text-[#787268]"
                          }`}
                        >
                          {w.isAdopted
                            ? "Aktif"
                            : w.adoptedMt > 0
                            ? "Parsial"
                            : "Belum Ekonomis"}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: SENSITIVITY SWEEPS & FISCAL/CBAM BREAKDOWN */}
      {activeTab === "sensitivity" && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <div className="rounded border border-[#EDE9E0] bg-white p-3.5 space-y-2">
              <h3 className="text-sm font-bold text-[#121212]">
                Sensitivitas Harga Karbon (USD 0–120)
              </h3>
              <p className="text-[11px] text-[#59554E]">
                Lonjakan abatement saat harga melampaui ambang wedge PLTS, panas bumi, dan pensiun dini PLTU.
              </p>
              <ChartContainer
                title="Sensitivitas Harga Karbon"
                option={priceSweepOption}
                height={240}
                embedded
              />
            </div>

            <div className="rounded border border-[#EDE9E0] bg-white p-3.5 space-y-2">
              <h3 className="text-sm font-bold text-[#121212]">
                Sensitivitas Subsidi EBT (0–45%)
              </h3>
              <p className="text-[11px] text-[#59554E]">
                Trade-off antara dorongan bauran listrik bersih terhadap biaya fiskal subsidi yang meningkat tajam.
              </p>
              <ChartContainer
                title="Sensitivitas Subsidi EBT"
                option={subsidySweepOption}
                height={240}
                embedded
              />
            </div>

            <div className="rounded border border-[#EDE9E0] bg-white p-3.5 space-y-2">
              <h3 className="text-sm font-bold text-[#121212]">
                Sensitivitas Biaya Modal / WACC (4–14%)
              </h3>
              <p className="text-[11px] text-[#59554E]">
                Pembiayaan murah (blended finance) menekan harga clearing ETS dan menaikkan manfaat sosial bersih.
              </p>
              <ChartContainer
                title="Sensitivitas Biaya Modal (WACC)"
                option={waccSweepOption}
                height={240}
                embedded
              />
            </div>
          </div>

          {/* Fiscal & CBAM Decomposition Card */}
          <div className="rounded border border-[#EDE9E0] bg-[#FAF8F5] p-4 space-y-3">
            <h3 className="text-sm font-bold text-[#121212]">
              Dekomposisi Fiskal Karbon, Daur Ulang Penerimaan &amp; Risiko CBAM
            </h3>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              <KpiCard
                title="Penerimaan Lelang Karbon"
                value={`USD ${fmtNum(result.market.marketRevenueUsdB, 2)} M`}
                deltaText={`Daur ulang EBT ${params.revenueRecyclingEbtPct}%`}
                deltaTone="positive"
              />
              <KpiCard
                title="Biaya Subsidi EBT"
                value={`USD ${fmtNum(result.market.subsidyCostUsdB, 2)} M`}
                deltaText={`Transfer RT $${fmtNum(result.market.householdTransferUsdB, 2)}M`}
                deltaTone="warning"
              />
              <KpiCard
                title="CBAM Terhindarkan"
                value={`USD ${fmtNum(result.market.cbamAvoidedUsdB, 2)} M`}
                deltaText={`Penalti tersisa $${fmtNum(result.market.cbamPenaltyUsdB, 2)}M`}
                deltaTone="positive"
              />
              <KpiCard
                title="Biaya Rata-rata Abatement"
                value={`$${fmtNum(result.market.avgAbatementCostUsdPerT)} / t`}
                deltaText={`Ref. SCC $${55}/tCO₂e`}
                deltaTone={
                  result.market.avgAbatementCostUsdPerT <= 55
                    ? "positive"
                    : "negative"
                }
              />
            </div>
            <p className="text-xs leading-relaxed text-[#59554E]">
              Pada skenario aktif, daur ulang penerimaan karbon menyumbang{" "}
              <strong className="text-[#121212] font-mono-tabular">
                USD {fmtNum(result.market.recycledToEbtUsdB, 2)} M
              </strong>{" "}
              untuk membiayai EBT &amp; jaringan listrik, sementara{" "}
              <strong className="text-[#121212] font-mono-tabular">
                USD {fmtNum(result.market.householdTransferUsdB, 2)} M
              </strong>{" "}
              tersedia untuk kompensasi rumah tangga rentan agar transisi energi tetap berkeadilan.
            </p>
          </div>
        </div>
      )}

      {/* TAB 3: INDONESIAN & GLOBAL CASE STUDIES */}
      {activeTab === "cases" && (
        <div className="space-y-4">
          <div className="rounded border border-[#EDE9E0] bg-white p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-[#121212]">
                  Perbandingan Studi Kasus Transisi Energi Indonesia &amp; Global
                </h3>
                <p className="text-[11px] text-[#59554E]">
                  Klik salah satu kartu kasus di bawah untuk memuat parameternya ke kurva MAC utama.
                </p>
              </div>
              <div className="flex items-center gap-1 rounded border border-[#D6D1C7] bg-[#FAF8F5] p-0.5">
                <button
                  type="button"
                  onClick={() => setGlobalMode("abate_ebt")}
                  className={`rounded px-2.5 py-1 text-[11px] font-medium transition-colors ${
                    globalMode === "abate_ebt"
                      ? "bg-[#121212] text-white"
                      : "text-[#59554E] hover:text-[#121212]"
                  }`}
                >
                  Abatement &amp; EBT
                </button>
                <button
                  type="button"
                  onClick={() => setGlobalMode("fiscal_clearing")}
                  className={`rounded px-2.5 py-1 text-[11px] font-medium transition-colors ${
                    globalMode === "fiscal_clearing"
                      ? "bg-[#121212] text-white"
                      : "text-[#59554E] hover:text-[#121212]"
                  }`}
                >
                  Fiskal &amp; Clearing
                </button>
              </div>
            </div>
            <ChartContainer
              title="Perbandingan Studi Kasus Transisi Energi Indonesia & Global"
              option={benchmarkOption}
              height={270}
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
                      <div className="rounded bg-[#FAF8F5] px-1.5 py-1 border border-[#EDE9E0]">
                        <div className="text-[9px] text-[#6E685E]">Harga</div>
                        <div className="font-semibold text-[#121212]">
                          ${cs.defaultParams.carbonPriceUsdPerT}/t
                        </div>
                      </div>
                      <div className="rounded bg-[#FAF8F5] px-1.5 py-1 border border-[#EDE9E0]">
                        <div className="text-[9px] text-[#6E685E]">Abate</div>
                        <div className="font-semibold text-[#146C43]">
                          {fmtNum(sim.market.totalAbatedMt)} Mt
                        </div>
                      </div>
                      <div className="rounded bg-[#FAF8F5] px-1.5 py-1 border border-[#EDE9E0]">
                        <div className="text-[9px] text-[#6E685E]">EBT</div>
                        <div className="font-semibold text-[#006BA2]">
                          {fmtNum(sim.market.ebtSharePct)}%
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleLoadCase(cs)}
                      className="inline-flex min-h-[32px] w-full items-center justify-center rounded border border-[#121212] bg-white px-3 py-1 text-xs font-semibold text-[#121212] transition-colors hover:bg-[#121212] hover:text-white"
                    >
                      Muat ke Kurva MAC
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 4: SAVED SCENARIOS (MAX 6 SLOTS IN localStorage) */}
      {activeTab === "scenarios" && (
        <div className="space-y-4">
          <div className="flex flex-col gap-2 rounded border border-[#EDE9E0] bg-[#FAF8F5] p-3.5 sm:flex-row sm:items-center">
            <input
              type="text"
              value={scenarioName}
              onChange={(e) => setScenarioName(e.target.value)}
              placeholder="Nama skenario (mis. JETP Optimal 2035)..."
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
              Belum ada skenario tersimpan. Atur harga karbon, subsidi EBT, atau WACC lalu simpan hingga 6 skenario untuk dibandingkan.
            </div>
          ) : (
            <div className="overflow-x-auto rounded border border-[#EDE9E0]">
              <table className="w-full min-w-[680px] border-collapse text-left text-xs">
                <thead className="bg-[#FAF8F5]">
                  <tr className="border-b border-[#D6D1C7] text-[10px] font-semibold uppercase tracking-wider text-[#59554E]">
                    <th className="py-2 pl-3 pr-2">Nama Skenario</th>
                    <th className="py-2 px-2">Kasus Basis</th>
                    <th className="py-2 px-2 text-right">Abatement</th>
                    <th className="py-2 px-2 text-right">Bauran EBT</th>
                    <th className="py-2 px-2 text-right">Clearing ETS</th>
                    <th className="py-2 px-2 text-right">Saldo Fiskal</th>
                    <th className="py-2 px-2">Status</th>
                    <th className="py-2 pl-2 pr-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDE9E0] bg-white">
                  {savedScenarios.map((sc) => (
                    <tr key={sc.id} className="hover:bg-[#FAF8F5]">
                      <td className="py-2 pl-3 pr-2 font-semibold text-[#121212]">
                        {sc.name}
                      </td>
                      <td className="py-2 px-2 text-[#59554E]">
                        {sc.caseLabel}
                      </td>
                      <td className="py-2 px-2 text-right font-mono-tabular text-[#146C43]">
                        {fmtNum(sc.totalAbatedMt)} Mt
                      </td>
                      <td className="py-2 px-2 text-right font-mono-tabular text-[#006BA2]">
                        {fmtNum(sc.ebtSharePct)}%
                      </td>
                      <td className="py-2 px-2 text-right font-mono-tabular text-[#121212]">
                        ${fmtNum(sc.impliedClearingPriceUsd)}/t
                      </td>
                      <td
                        className={`py-2 px-2 text-right font-mono-tabular font-semibold ${
                          sc.netFiscalBalanceUsdB >= 0
                            ? "text-[#146C43]"
                            : "text-[#E3120B]"
                        }`}
                      >
                        {fmtSignedUsdB(sc.netFiscalBalanceUsdB)}
                      </td>
                      <td className="py-2 px-2">
                        <span
                          className="text-[11px] font-semibold"
                          style={{
                            color:
                              statusTone(sc.status) === "positive"
                                ? "#146C43"
                                : statusTone(sc.status) === "warning"
                                ? "#B45309"
                                : statusTone(sc.status) === "negative"
                                ? "#E3120B"
                                : "#006BA2",
                          }}
                        >
                          {sc.status}
                        </span>
                      </td>
                      <td className="py-2 pl-2 pr-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedCaseId(sc.caseId);
                            setParams({ ...sc.params });
                            setActiveTab("mac");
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
