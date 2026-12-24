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
  DEFAULT_EDUCATION_PARAMS,
  EDUCATION_CASE_STUDIES,
  EDUCATION_PRESETS,
  EducationAiParams,
  EducationCaseStudy,
  HumanCapitalStatus,
  SavedEducationScenario,
  buildAiQualitySweep,
  buildQualitySpendingSweep,
  buildStemReskillSweep,
  clearEducationScenarios,
  deleteEducationScenario,
  loadSavedEducationScenarios,
  runEducationAiSimulation,
  saveEducationScenario,
} from "../engines/educationAiEngine";

type EducationTab = "education" | "sensitivity" | "cases" | "scenarios";
type AiQualityMetric = "hc" | "tfp";
type StemReskillMetric = "unemp" | "premium";
type GlobalMode = "hc_tfp" | "premium_unemp";

function statusColor(status: HumanCapitalStatus): string {
  if (status === "Ekspansi Inklusif Berbasis AI") return "#146C43";
  if (status === "Transformasi Berimbang") return "#006BA2";
  if (status === "Polarisasi Keterampilan") return "#B45309";
  return "#E3120B";
}

function statusTone(
  status: HumanCapitalStatus
): "positive" | "negative" | "neutral" {
  if (status === "Ekspansi Inklusif Berbasis AI") return "positive";
  if (status === "Jebakan Otomasi & Mutu Rendah") return "negative";
  return "neutral";
}

export function EducationAiSimulator() {
  const [activeTab, setActiveTab] = useState<EducationTab>("education");
  const [selectedCaseId, setSelectedCaseId] = useState<string>(
    EDUCATION_CASE_STUDIES[0].id
  );
  const [params, setParams] = useState<EducationAiParams>({
    ...DEFAULT_EDUCATION_PARAMS,
  });
  const [aiMetric, setAiMetric] = useState<AiQualityMetric>("hc");
  const [stemMetric, setStemMetric] = useState<StemReskillMetric>("unemp");
  const [globalMode, setGlobalMode] = useState<GlobalMode>("hc_tfp");
  const [savedScenarios, setSavedScenarios] = useState<
    SavedEducationScenario[]
  >(() => loadSavedEducationScenarios());
  const [scenarioName, setScenarioName] = useState<string>("");
  const [statusNotice, setStatusNotice] = useState<{
    text: string;
    tone: "info" | "warn";
  } | null>(null);

  const activeCase =
    EDUCATION_CASE_STUDIES.find((c) => c.id === selectedCaseId) ??
    EDUCATION_CASE_STUDIES[0];

  const result = useMemo(() => runEducationAiSimulation(params), [params]);

  const aiQualitySweep = useMemo(
    () => (activeTab === "sensitivity" ? buildAiQualitySweep(params) : []),
    [activeTab, params]
  );

  const stemReskillSweep = useMemo(
    () => (activeTab === "sensitivity" ? buildStemReskillSweep(params) : []),
    [activeTab, params]
  );

  const qualitySweep = useMemo(
    () =>
      activeTab === "sensitivity" ? buildQualitySpendingSweep(params) : [],
    [activeTab, params]
  );

  const globalBenchmarks = useMemo(() => {
    return EDUCATION_CASE_STUDIES.map((cs) => ({
      cs,
      sim: runEducationAiSimulation(cs.defaultParams),
    }));
  }, []);

  const handleSelectCase = (id: string) => {
    const next = EDUCATION_CASE_STUDIES.find((c) => c.id === id);
    if (!next) return;
    setSelectedCaseId(id);
    setParams({ ...next.defaultParams });
    setStatusNotice({
      text: `Studi kasus ${next.shortLabel} aktif (${next.categoryTag}).`,
      tone: "info",
    });
  };

  const handleApplyPreset = (presetId: string) => {
    const preset = EDUCATION_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setParams((prev) => ({ ...prev, ...preset.params }));
    setStatusNotice({
      text: `Prasetel "${preset.label}" diterapkan ke simulasi pendidikan & AI.`,
      tone: "info",
    });
  };

  const handleReset = () => {
    setSelectedCaseId(EDUCATION_CASE_STUDIES[0].id);
    setParams({ ...DEFAULT_EDUCATION_PARAMS });
    setStatusNotice({
      text: "Parameter dikembalikan ke basis Belanja 20% & Mutu Belajar Indonesia.",
      tone: "info",
    });
  };

  const handleLoadCase = (cs: EducationCaseStudy) => {
    setSelectedCaseId(cs.id);
    setParams({ ...cs.defaultParams });
    setActiveTab("education");
    setStatusNotice({
      text: `Studi kasus ${cs.episode} dimuat ke Sandbox.`,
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
    const next = saveEducationScenario(trimmed, activeCase, params, result);
    setSavedScenarios(next);
    setScenarioName("");
    setStatusNotice({
      text: `Skenario "${trimmed}" tersimpan (${next.length}/6 slot terisi).`,
      tone: "info",
    });
  };

  const handleLoadScenario = (sc: SavedEducationScenario) => {
    setSelectedCaseId(sc.caseId);
    setParams({ ...sc.params });
    setActiveTab("education");
    setStatusNotice({
      text: `Skenario "${sc.name}" dimuat kembali ke Sandbox.`,
      tone: "info",
    });
  };

  // Tab 1 Chart A: 2025-2045 Human Capital, Real Wage & TFP Growth
  const trajectoryChartOption = useMemo<echarts.EChartsCoreOption>(() => {
    const years = result.timeline.map((d) => String(d.year));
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
        data: years,
        axisLabel: { fontSize: 10, color: "#59554E" },
      },
      yAxis: [
        {
          type: "value",
          name: "Indeks (2025=100)",
          min: 95,
          nameTextStyle: { fontSize: 10, color: "#59554E" },
          splitLine: { lineStyle: { color: "#EDE9E0" } },
          axisLabel: { fontSize: 10, color: "#59554E" },
        },
        {
          type: "value",
          name: "TFP & Pengangguran (%)",
          min: 0,
          max: 14,
          nameTextStyle: { fontSize: 10, color: "#146C43" },
          splitLine: { show: false },
          axisLabel: { fontSize: 10, color: "#59554E" },
        },
      ],
      series: [
        {
          name: "Indeks Modal Manusia",
          type: "line",
          yAxisIndex: 0,
          symbolSize: 5,
          data: result.timeline.map((d) => d.humanCapitalIdx),
          lineStyle: { color: "#006BA2", width: 2.6 },
          itemStyle: { color: "#006BA2" },
        },
        {
          name: "Indeks Upah Riil Rata-Rata",
          type: "line",
          yAxisIndex: 0,
          symbolSize: 5,
          data: result.timeline.map((d) => d.avgRealWageIdx),
          lineStyle: { color: "#146C43", width: 2.3 },
          itemStyle: { color: "#146C43" },
        },
        {
          name: "Pertumbuhan TFP (%/thn)",
          type: "bar",
          yAxisIndex: 1,
          barMaxWidth: 12,
          data: result.timeline.map((d) => d.tfpGrowthPct),
          itemStyle: { color: "rgba(20, 108, 67, 0.28)" },
        },
        {
          name: "Pengangguran Struktural (%)",
          type: "line",
          yAxisIndex: 1,
          symbol: "none",
          data: result.timeline.map((d) => d.structuralUnempPct),
          lineStyle: { color: "#E3120B", width: 1.8, type: "dashed" },
        },
      ],
    };
  }, [result]);

  // Tab 1 Chart B: Task Automation (Displacement) vs Reinstatement (New Tasks)
  const tasksChartOption = useMemo<echarts.EChartsCoreOption>(() => {
    const years = result.timeline.map((d) => String(d.year));
    return {
      ...TERMINAL_CHART_BASE,
      legend: { top: 0, textStyle: { fontSize: 10, color: "#4A4640" } },
      grid: { top: 44, left: 48, right: 24, bottom: 28, containLabel: true },
      tooltip: {
        trigger: "axis",
        backgroundColor: "#FFFFFF",
        borderColor: "#121212",
        borderWidth: 1,
        textStyle: { color: "#121212", fontSize: 11 },
      },
      xAxis: {
        type: "category",
        data: years,
        axisLabel: { fontSize: 10, color: "#59554E" },
      },
      yAxis: {
        type: "value",
        name: "Pangsa Tugas (%)",
        nameTextStyle: { fontSize: 10, color: "#59554E" },
        splitLine: { lineStyle: { color: "#EDE9E0" } },
        axisLabel: { fontSize: 10, color: "#59554E" },
      },
      series: [
        {
          name: "Tugas Terotomasi / Tergeser AI (%)",
          type: "line",
          symbolSize: 5,
          data: result.timeline.map((d) => d.automatedTaskSharePct),
          lineStyle: { color: "#E3120B", width: 2.3 },
          itemStyle: { color: "#E3120B" },
          areaStyle: { color: "rgba(227, 18, 11, 0.08)" },
        },
        {
          name: "Penciptaan Tugas Baru / Reinstatement (%)",
          type: "line",
          symbolSize: 5,
          data: result.timeline.map((d) => d.newTaskSharePct),
          lineStyle: { color: "#006BA2", width: 2.4 },
          itemStyle: { color: "#006BA2" },
          areaStyle: { color: "rgba(0, 107, 162, 0.1)" },
        },
      ],
    };
  }, [result]);

  // Tab 1 Chart C: 4 Skill Group Outcomes (Real Wage Gain 2045 vs Automation Risk)
  const skillGroupsChartOption = useMemo<echarts.EChartsCoreOption>(() => {
    const labels = result.skillGroups.map((g) => g.shortGroup);
    return {
      ...TERMINAL_CHART_BASE,
      legend: { top: 0, textStyle: { fontSize: 10, color: "#4A4640" } },
      grid: { top: 44, left: 48, right: 24, bottom: 28, containLabel: true },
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
        axisLabel: { fontSize: 10, color: "#121212" },
      },
      yAxis: {
        type: "value",
        name: "Persen (%)",
        nameTextStyle: { fontSize: 10, color: "#59554E" },
        splitLine: { lineStyle: { color: "#EDE9E0" } },
        axisLabel: { fontSize: 10, color: "#59554E" },
      },
      series: [
        {
          name: "Kenaikan Upah Riil 2045 (%)",
          type: "bar",
          barMaxWidth: 20,
          data: result.skillGroups.map((g) => g.realWageGrowth2045Pct),
          itemStyle: { color: "#146C43" },
        },
        {
          name: "Paparan Risiko Otomasi (%)",
          type: "bar",
          barMaxWidth: 20,
          data: result.skillGroups.map((g) => g.automationRiskPct),
          itemStyle: { color: "#E3120B" },
        },
        {
          name: "Pergeseran Serapan Kerja (%)",
          type: "line",
          symbolSize: 8,
          data: result.skillGroups.map((g) => g.employmentShiftPct),
          lineStyle: { color: "#006BA2", width: 2.3 },
          itemStyle: { color: "#006BA2" },
        },
      ],
    };
  }, [result]);

  // Tab 2 Heatmap 1: AI Adoption Speed × Learning Quality (PISA)
  const aiQualityHeatmapOption = useMemo<echarts.EChartsCoreOption | null>(() => {
    if (aiQualitySweep.length === 0) return null;
    const xCats = Array.from(
      new Set(aiQualitySweep.map((c) => `${c.aiAdoptionSpeedPctYr}%`))
    );
    const yCats = Array.from(
      new Set(aiQualitySweep.map((c) => `${c.learningQualityPisa}`))
    );
    const spds = Array.from(
      new Set(aiQualitySweep.map((c) => c.aiAdoptionSpeedPctYr))
    );
    const pisas = Array.from(
      new Set(aiQualitySweep.map((c) => c.learningQualityPisa))
    );

    const data = aiQualitySweep.map((c) => [
      spds.indexOf(c.aiAdoptionSpeedPctYr),
      pisas.indexOf(c.learningQualityPisa),
      aiMetric === "hc" ? c.humanCapital2045Idx : c.avgTfpGrowthPct,
    ]);

    return {
      ...TERMINAL_CHART_BASE,
      grid: { top: 20, left: 68, right: 20, bottom: 52, containLabel: true },
      tooltip: {
        trigger: "item",
        backgroundColor: "#FFFFFF",
        borderColor: "#121212",
        borderWidth: 1,
        textStyle: { color: "#121212", fontSize: 11 },
        formatter: (p: unknown) => {
          const item = p as { value: [number, number, number] };
          const [xi, yi, val] = item.value;
          const label =
            aiMetric === "hc"
              ? `Indeks Modal Manusia 2045: ${val.toFixed(1)}`
              : `Rata-rata TFP: ${val.toFixed(2)}%/thn`;
          return `Kecepatan AI: ${xCats[xi]}<br/>Skor PISA: ${yCats[yi]}<br/><b>${label}</b>`;
        },
      },
      xAxis: {
        type: "category",
        data: xCats,
        name: "Kecepatan Adopsi AI (%/thn)",
        nameLocation: "middle",
        nameGap: 26,
        nameTextStyle: { fontSize: 10, color: "#59554E" },
        axisLabel: { fontSize: 10, color: "#121212" },
      },
      yAxis: {
        type: "category",
        data: yCats,
        name: "Mutu PISA",
        nameTextStyle: { fontSize: 10, color: "#59554E" },
        axisLabel: { fontSize: 10, color: "#121212" },
      },
      visualMap: {
        min: aiMetric === "hc" ? 120 : 1.4,
        max: aiMetric === "hc" ? 215 : 4.5,
        calculable: false,
        orient: "horizontal",
        left: "center",
        bottom: 2,
        itemHeight: 90,
        itemWidth: 10,
        textStyle: { fontSize: 10, color: "#59554E" },
        inRange: {
          color: ["#E3120B", "#F3EFE7", "#146C43"],
        },
      },
      series: [
        {
          type: "heatmap",
          data,
          label: {
            show: true,
            fontSize: 10,
            color: "#121212",
            formatter: (p: unknown) => {
              const item = p as { value: [number, number, number] };
              return aiMetric === "hc"
                ? `${item.value[2].toFixed(0)}`
                : `${item.value[2].toFixed(2)}`;
            },
          },
          itemStyle: { borderColor: "#FFFFFF", borderWidth: 1.5 },
        },
      ],
    };
  }, [aiQualitySweep, aiMetric]);

  // Tab 2 Heatmap 2: STEM/Vocational Share × Reskilling Coverage
  const stemReskillHeatmapOption = useMemo<echarts.EChartsCoreOption | null>(() => {
    if (stemReskillSweep.length === 0) return null;
    const xCats = Array.from(
      new Set(stemReskillSweep.map((c) => `${c.stemVocationalSharePct}%`))
    );
    const yCats = Array.from(
      new Set(stemReskillSweep.map((c) => `${c.reskillingCoveragePct}%`))
    );
    const stems = Array.from(
      new Set(stemReskillSweep.map((c) => c.stemVocationalSharePct))
    );
    const reskills = Array.from(
      new Set(stemReskillSweep.map((c) => c.reskillingCoveragePct))
    );

    const data = stemReskillSweep.map((c) => [
      stems.indexOf(c.stemVocationalSharePct),
      reskills.indexOf(c.reskillingCoveragePct),
      stemMetric === "unemp" ? c.endingStructuralUnempPct : c.skillPremiumRatio,
    ]);

    return {
      ...TERMINAL_CHART_BASE,
      grid: { top: 20, left: 68, right: 20, bottom: 52, containLabel: true },
      tooltip: {
        trigger: "item",
        backgroundColor: "#FFFFFF",
        borderColor: "#121212",
        borderWidth: 1,
        textStyle: { color: "#121212", fontSize: 11 },
        formatter: (p: unknown) => {
          const item = p as { value: [number, number, number] };
          const [xi, yi, val] = item.value;
          const label =
            stemMetric === "unemp"
              ? `Pengangguran Struktural 2045: ${val.toFixed(2)}%`
              : `Premi Keterampilan: ${val.toFixed(2)}x`;
          return `Porsi STEM/Vokasi: ${xCats[xi]}<br/>Cakupan Reskilling: ${yCats[yi]}<br/><b>${label}</b>`;
        },
      },
      xAxis: {
        type: "category",
        data: xCats,
        name: "Porsi STEM & Vokasi",
        nameLocation: "middle",
        nameGap: 26,
        nameTextStyle: { fontSize: 10, color: "#59554E" },
        axisLabel: { fontSize: 10, color: "#121212" },
      },
      yAxis: {
        type: "category",
        data: yCats,
        name: "Reskilling",
        nameTextStyle: { fontSize: 10, color: "#59554E" },
        axisLabel: { fontSize: 10, color: "#121212" },
      },
      visualMap: {
        min: stemMetric === "unemp" ? 2.5 : 1.2,
        max: stemMetric === "unemp" ? 8.5 : 2.3,
        calculable: false,
        orient: "horizontal",
        left: "center",
        bottom: 2,
        itemHeight: 90,
        itemWidth: 10,
        textStyle: { fontSize: 10, color: "#59554E" },
        inRange: {
          color: ["#146C43", "#F3EFE7", "#E3120B"],
        },
      },
      series: [
        {
          type: "heatmap",
          data,
          label: {
            show: true,
            fontSize: 10,
            color: "#121212",
            formatter: (p: unknown) => {
              const item = p as { value: [number, number, number] };
              return stemMetric === "unemp"
                ? `${item.value[2].toFixed(1)}%`
                : `${item.value[2].toFixed(2)}x`;
            },
          },
          itemStyle: { borderColor: "#FFFFFF", borderWidth: 1.5 },
        },
      ],
    };
  }, [stemReskillSweep, stemMetric]);

  // Tab 2 Curve 3: Learning Quality (PISA) vs Efficiency & TFP
  const qualityCurveOption = useMemo<echarts.EChartsCoreOption | null>(() => {
    if (qualitySweep.length === 0) return null;
    return {
      ...TERMINAL_CHART_BASE,
      legend: { top: 0, textStyle: { fontSize: 10, color: "#4A4640" } },
      grid: { top: 40, left: 48, right: 48, bottom: 28, containLabel: true },
      tooltip: {
        trigger: "axis",
        backgroundColor: "#FFFFFF",
        borderColor: "#121212",
        borderWidth: 1,
        textStyle: { color: "#121212", fontSize: 11 },
      },
      xAxis: {
        type: "category",
        data: qualitySweep.map((p) => `PISA ${p.learningQualityPisa}`),
        axisLabel: { fontSize: 10, color: "#121212" },
      },
      yAxis: [
        {
          type: "value",
          name: "Modal Manusia & Efisiensi",
          nameTextStyle: { fontSize: 10, color: "#006BA2" },
          splitLine: { lineStyle: { color: "#EDE9E0" } },
          axisLabel: { fontSize: 10, color: "#59554E" },
        },
        {
          type: "value",
          name: "TFP Rata-Rata (%/thn)",
          nameTextStyle: { fontSize: 10, color: "#146C43" },
          splitLine: { show: false },
          axisLabel: { fontSize: 10, color: "#59554E" },
        },
      ],
      series: [
        {
          name: "Indeks Modal Manusia 2045",
          type: "line",
          yAxisIndex: 0,
          symbolSize: 7,
          data: qualitySweep.map((p) => p.humanCapital2045Idx),
          lineStyle: { color: "#006BA2", width: 2.4 },
          itemStyle: { color: "#006BA2" },
        },
        {
          name: "Skor Efisiensi Belanja (0-100)",
          type: "bar",
          yAxisIndex: 0,
          barMaxWidth: 18,
          data: qualitySweep.map((p) => p.spendingEfficiencyScore),
          itemStyle: { color: "rgba(180, 83, 9, 0.25)" },
        },
        {
          name: "Pertumbuhan TFP (%/thn)",
          type: "line",
          yAxisIndex: 1,
          symbolSize: 6,
          data: qualitySweep.map((p) => p.avgTfpGrowthPct),
          lineStyle: { color: "#146C43", width: 2.2 },
          itemStyle: { color: "#146C43" },
        },
      ],
    };
  }, [qualitySweep]);

  // Tab 3 Chart: Cross-Country Education & AI Comparison
  const globalComparisonOption = useMemo<echarts.EChartsCoreOption>(() => {
    const labels = globalBenchmarks.map((b) => b.cs.shortLabel);
    if (globalMode === "hc_tfp") {
      return {
        ...TERMINAL_CHART_BASE,
        legend: { top: 0, textStyle: { fontSize: 10, color: "#4A4640" } },
        grid: { top: 44, left: 48, right: 48, bottom: 32, containLabel: true },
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
          axisLabel: { fontSize: 10, color: "#121212", interval: 0 },
        },
        yAxis: [
          {
            type: "value",
            name: "Modal Manusia 2045",
            nameTextStyle: { fontSize: 10, color: "#006BA2" },
            splitLine: { lineStyle: { color: "#EDE9E0" } },
            axisLabel: { fontSize: 10, color: "#59554E" },
          },
          {
            type: "value",
            name: "TFP (%/thn)",
            nameTextStyle: { fontSize: 10, color: "#146C43" },
            splitLine: { show: false },
            axisLabel: { fontSize: 10, color: "#59554E" },
          },
        ],
        series: [
          {
            name: "Indeks Modal Manusia 2045",
            type: "bar",
            yAxisIndex: 0,
            barMaxWidth: 20,
            data: globalBenchmarks.map((b) => b.sim.humanCapital2045Idx),
            itemStyle: { color: "#006BA2" },
          },
          {
            name: "TFP Rata-Rata (%/thn)",
            type: "line",
            yAxisIndex: 1,
            symbolSize: 8,
            data: globalBenchmarks.map((b) => b.sim.avgTfpGrowthPct),
            lineStyle: { color: "#146C43", width: 2.3 },
            itemStyle: { color: "#146C43" },
          },
        ],
      };
    }

    return {
      ...TERMINAL_CHART_BASE,
      legend: { top: 0, textStyle: { fontSize: 10, color: "#4A4640" } },
      grid: { top: 44, left: 48, right: 48, bottom: 32, containLabel: true },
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
        axisLabel: { fontSize: 10, color: "#121212", interval: 0 },
      },
      yAxis: [
        {
          type: "value",
          name: "Premi Keterampilan (x)",
          nameTextStyle: { fontSize: 10, color: "#B45309" },
          splitLine: { lineStyle: { color: "#EDE9E0" } },
          axisLabel: { fontSize: 10, color: "#59554E" },
        },
        {
          type: "value",
          name: "Pengangguran Struktural (%)",
          nameTextStyle: { fontSize: 10, color: "#E3120B" },
          splitLine: { show: false },
          axisLabel: { fontSize: 10, color: "#59554E" },
        },
      ],
      series: [
        {
          name: "Rasio Premi Keterampilan (x)",
          type: "bar",
          yAxisIndex: 0,
          barMaxWidth: 20,
          data: globalBenchmarks.map((b) => b.sim.skillPremiumRatio),
          itemStyle: { color: "#B45309" },
        },
        {
          name: "Pengangguran Struktural 2045 (%)",
          type: "line",
          yAxisIndex: 1,
          symbolSize: 8,
          data: globalBenchmarks.map((b) => b.sim.endingStructuralUnempPct),
          lineStyle: { color: "#E3120B", width: 2.3 },
          itemStyle: { color: "#E3120B" },
        },
      ],
    };
  }, [globalBenchmarks, globalMode]);

  return (
    <section
      id="education-ai-simulator"
      className="rounded-md border border-[#D6D1C7] bg-[#FAF8F5] p-5 space-y-5"
    >
      {/* Header Row */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E6E2DA] pb-4">
        <div className="max-w-3xl space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium text-[#59554E]">
            <span>Pertumbuhan &amp; Data</span>
            <span aria-hidden="true">·</span>
            <span>Modal Manusia Mincer–Hanushek &amp; Tugas AI Acemoglu–Restrepo</span>
            <span aria-hidden="true">·</span>
            <span
              className="font-semibold"
              style={{ color: statusColor(result.status) }}
            >
              {result.status}
            </span>
          </div>
          <h2 className="font-serif text-xl font-bold text-[#121212]">
            Simulator Ekonomi Pendidikan, Modal Manusia &amp; Otomasi AI
          </h2>
          <p className="text-xs leading-relaxed text-[#59554E]">
            Simulasikan interaksi anggaran pendidikan, mutu pembelajaran PISA,
            vokasi/STEM, kecepatan otomasi AI, dan cakupan{" "}
            <em>reskilling</em> terhadap produktivitas TFP, premi upah
            keterampilan, serta daya serap pasar kerja menuju 2045.
          </p>
        </div>

        <button
          type="button"
          onClick={handleReset}
          className="inline-flex min-h-[36px] items-center gap-1.5 whitespace-nowrap rounded border border-[#D6D1C7] bg-white px-3 py-1.5 text-xs font-medium text-[#121212] transition-colors hover:border-[#E3120B] hover:text-[#E3120B]"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          Reset Basis RI
        </button>
      </div>

      {/* Top 4 KPI Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          title="Modal Manusia & Upah 2045"
          value={`${result.humanCapital2045Idx.toFixed(1)} idx`}
          deltaText={`Upah riil 2045: ${result.realWage2045Idx.toFixed(1)}`}
          deltaTone={result.humanCapital2045Idx >= 155 ? "positive" : "neutral"}
          meta={[
            `Mutu PISA: ${params.learningQualityPisa}`,
            `Mincer return: ${params.mincerReturnPct.toFixed(1)}%/thn`,
          ]}
        />
        <KpiCard
          title="TFP & Penciptaan Tugas Baru"
          value={`+${result.avgTfpGrowthPct.toFixed(2)}%/thn`}
          deltaText={`Tugas baru 2045: ${result.newTask2045Pct.toFixed(1)}%`}
          deltaTone={result.avgTfpGrowthPct >= 2.5 ? "positive" : "neutral"}
          meta={[
            `Tugas terotomasi: ${result.automatedTask2045Pct.toFixed(1)}%`,
            `Augmentation: ${params.aiAugmentationRatioPct}%`,
          ]}
        />
        <KpiCard
          title="Premi Keterampilan & Risiko"
          value={`${result.skillPremiumRatio.toFixed(2)}x`}
          deltaText={`Pengangguran 2045: ${result.endingStructuralUnempPct.toFixed(1)}%`}
          deltaTone={
            result.endingStructuralUnempPct <= 5.2 && result.skillPremiumRatio <= 1.85
              ? "positive"
              : result.endingStructuralUnempPct >= 6.8
              ? "negative"
              : "neutral"
          }
          meta={[
            `Puncak pengangguran: ${result.peakStructuralUnempPct.toFixed(1)}%`,
            `Reskilling: ${params.reskillingCoveragePct}%`,
          ]}
        />
        <KpiCard
          title="Efisiensi Belanja & Status"
          value={`${result.spendingEfficiencyScore.toFixed(1)}/100`}
          deltaText={result.status}
          deltaTone={statusTone(result.status)}
          meta={[
            `Skor Inklusif: ${result.inclusiveGrowthScore.toFixed(1)}/100`,
            `Belanja: ${params.educationSpendingPctGdp.toFixed(1)}% PDB`,
          ]}
        />
      </div>

      {/* Inline Status Notice */}
      {statusNotice && (
        <div
          role="status"
          className={`flex items-center justify-between gap-2 rounded border px-3 py-2 text-xs ${
            statusNotice.tone === "warn"
              ? "border-[#B45309]/40 bg-[#FFFBEB] text-[#92400E]"
              : "border-[#006BA2]/30 bg-white text-[#121212]"
          }`}
        >
          <span>{statusNotice.text}</span>
          <button
            type="button"
            onClick={() => setStatusNotice(null)}
            className="text-[11px] font-medium text-[#59554E] hover:text-[#121212]"
          >
            Tutup
          </button>
        </div>
      )}

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left Control Deck */}
        <aside className="space-y-4 rounded border border-[#D6D1C7] bg-white p-4 lg:col-span-4">
          <div className="space-y-1.5">
            <label
              htmlFor="edu-case-select"
              className="flex items-center gap-1.5 text-xs font-semibold text-[#121212]"
            >
              <Globe className="h-3.5 w-3.5 text-[#006BA2]" aria-hidden="true" />
              Skenario Empiris (RI &amp; Global)
            </label>
            <select
              id="edu-case-select"
              value={selectedCaseId}
              onChange={(e) => handleSelectCase(e.target.value)}
              className="w-full rounded border border-[#D6D1C7] bg-[#FAF8F5] px-2.5 py-2 text-xs font-medium text-[#121212] focus:border-[#006BA2] focus:outline-none"
            >
              {EDUCATION_CASE_STUDIES.map((cs) => (
                <option key={cs.id} value={cs.id}>
                  {cs.episode} ({cs.periodLabel})
                </option>
              ))}
            </select>
            <p className="text-[11px] leading-relaxed text-[#59554E]">
              {activeCase.subtitleId}
            </p>
          </div>

          <div className="space-y-1.5 border-t border-[#EDE9E0] pt-3">
            <span className="text-[11px] font-semibold text-[#3F3D39]">
              Prasetel Cepat Kebijakan
            </span>
            <div className="grid grid-cols-2 gap-1.5">
              {EDUCATION_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleApplyPreset(preset.id)}
                  title={preset.description}
                  className="rounded border border-[#D6D1C7] bg-[#FAF8F5] px-2 py-1.5 text-left text-[11px] font-medium text-[#121212] transition-colors hover:border-[#006BA2] hover:bg-white"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          {/* 10 Parameter Sliders */}
          <div className="space-y-3 border-t border-[#EDE9E0] pt-3">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#121212]">
              <Sliders className="h-3.5 w-3.5 text-[#E3120B]" aria-hidden="true" />
              Parameter Pendidikan &amp; AI (10 Kendali)
            </div>

            <SliderControl
              id="edu-spending"
              label="Belanja Pendidikan (% PDB)"
              valueDisplay={`${params.educationSpendingPctGdp.toFixed(1)}%`}
              value={params.educationSpendingPctGdp}
              min={2.0}
              max={7.0}
              step={0.1}
              onChange={(v) =>
                setParams((p) => ({ ...p, educationSpendingPctGdp: v }))
              }
            />
            <SliderControl
              id="edu-pisa"
              label="Mutu Pembelajaran & Guru (PISA)"
              valueDisplay={`${params.learningQualityPisa}`}
              value={params.learningQualityPisa}
              min={340}
              max={560}
              step={4}
              onChange={(v) =>
                setParams((p) => ({ ...p, learningQualityPisa: v }))
              }
            />
            <SliderControl
              id="edu-stem"
              label="Porsi Lulusan STEM & Vokasi"
              valueDisplay={`${params.stemVocationalSharePct}%`}
              value={params.stemVocationalSharePct}
              min={10}
              max={65}
              step={1}
              onChange={(v) =>
                setParams((p) => ({ ...p, stemVocationalSharePct: v }))
              }
            />
            <SliderControl
              id="edu-ai-speed"
              label="Kecepatan Adopsi AI (%/thn)"
              valueDisplay={`${params.aiAdoptionSpeedPctYr.toFixed(1)}%`}
              value={params.aiAdoptionSpeedPctYr}
              min={0.5}
              max={8.5}
              step={0.2}
              onChange={(v) =>
                setParams((p) => ({ ...p, aiAdoptionSpeedPctYr: v }))
              }
            />
            <SliderControl
              id="edu-ai-aug"
              label="Komplementaritas AI (Augmentation)"
              valueDisplay={`${params.aiAugmentationRatioPct}%`}
              value={params.aiAugmentationRatioPct}
              min={15}
              max={85}
              step={2}
              onChange={(v) =>
                setParams((p) => ({ ...p, aiAugmentationRatioPct: v }))
              }
            />
            <SliderControl
              id="edu-reskill"
              label="Cakupan Reskilling Pekerja Rentan"
              valueDisplay={`${params.reskillingCoveragePct}%`}
              value={params.reskillingCoveragePct}
              min={5}
              max={80}
              step={2}
              onChange={(v) =>
                setParams((p) => ({ ...p, reskillingCoveragePct: v }))
              }
            />
            <SliderControl
              id="edu-mincer"
              label="Imbal Hasil Pendidikan (Mincer)"
              valueDisplay={`${params.mincerReturnPct.toFixed(1)}%`}
              value={params.mincerReturnPct}
              min={4.0}
              max={14.0}
              step={0.2}
              onChange={(v) =>
                setParams((p) => ({ ...p, mincerReturnPct: v }))
              }
            />
            <SliderControl
              id="edu-link"
              label="Link-and-Match Kurikulum Industri"
              valueDisplay={`${params.industryLinkMatchPct}%`}
              value={params.industryLinkMatchPct}
              min={20}
              max={95}
              step={2}
              onChange={(v) =>
                setParams((p) => ({ ...p, industryLinkMatchPct: v }))
              }
            />
            <SliderControl
              id="edu-gap"
              label="Kesenjangan Akses Digital Daerah"
              valueDisplay={`${params.regionalDigitalGapPct}%`}
              value={params.regionalDigitalGapPct}
              min={5}
              max={60}
              step={2}
              onChange={(v) =>
                setParams((p) => ({ ...p, regionalDigitalGapPct: v }))
              }
            />
            <SliderControl
              id="edu-newtask"
              label="Laju Penciptaan Tugas Baru"
              valueDisplay={`${params.newTaskReinstatementPct.toFixed(1)}%/thn`}
              value={params.newTaskReinstatementPct}
              min={0.5}
              max={6.0}
              step={0.2}
              onChange={(v) =>
                setParams((p) => ({ ...p, newTaskReinstatementPct: v }))
              }
            />
          </div>

          <div className="space-y-2 border-t border-[#EDE9E0] pt-3">
            <label
              htmlFor="edu-save-name"
              className="flex items-center gap-1.5 text-xs font-semibold text-[#121212]"
            >
              <Bookmark className="h-3.5 w-3.5 text-[#006BA2]" aria-hidden="true" />
              Simpan Skenario (Maks 6)
            </label>
            <div className="flex gap-2">
              <input
                id="edu-save-name"
                type="text"
                value={scenarioName}
                onChange={(e) => setScenarioName(e.target.value)}
                placeholder="Mis. PISA 480 + Reskilling 60%"
                className="min-w-0 flex-1 rounded border border-[#D6D1C7] bg-[#FAF8F5] px-2.5 py-1.5 text-xs text-[#121212] placeholder:text-[#787268] focus:border-[#006BA2] focus:outline-none"
              />
              <button
                type="button"
                onClick={handleSaveScenario}
                className="inline-flex shrink-0 items-center gap-1 rounded bg-[#121212] px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#006BA2]"
              >
                <Save className="h-3.5 w-3.5" aria-hidden="true" />
                Simpan
              </button>
            </div>
          </div>
        </aside>

        {/* Right Analysis Stage */}
        <div className="space-y-4 lg:col-span-8">
          <div
            role="tablist"
            aria-label="Tab analisis simulator pendidikan dan AI"
            className="flex flex-wrap items-center gap-1.5 rounded border border-[#D6D1C7] bg-white p-1.5"
          >
            {(
              [
                {
                  id: "education",
                  label: "Modal Manusia & Tugas AI",
                  icon: Activity,
                },
                { id: "sensitivity", label: "Sensitivitas", icon: TrendingUp },
                { id: "cases", label: "Kasus RI & Global", icon: Globe },
                {
                  id: "scenarios",
                  label: `Tersimpan (${savedScenarios.length})`,
                  icon: Bookmark,
                },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex min-h-[34px] items-center gap-1.5 whitespace-nowrap rounded px-3 py-1.5 text-xs font-medium transition-colors ${
                    active
                      ? "bg-[#121212] text-white"
                      : "text-[#3F3D39] hover:bg-[#F4F1EA] hover:text-[#121212]"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* TAB 1: Trajectory, Tasks & Skill Groups */}
          {activeTab === "education" && (
            <div className="space-y-4">
              <div className="rounded border border-[#D6D1C7] bg-white">
                <ChartContainer
                  title="Lintasan Modal Manusia, Upah Riil & Produktivitas TFP (2025–2045)"
                  subtitle="Akumulasi modal manusia berbasis kualitas belajar menggerakkan TFP serta meredam pengangguran penyesuaian keterampilan."
                  option={trajectoryChartOption}
                  height={280}
                  embedded
                  enableZoom
                />
              </div>

              <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
                <div className="rounded border border-[#D6D1C7] bg-white">
                  <ChartContainer
                    title="Otomasi Tugas vs Penciptaan Tugas Baru (AI)"
                    subtitle="Pergeseran komposisi tugas rutin ke tugas komplementer berteknologi tinggi."
                    option={tasksChartOption}
                    height={250}
                    embedded
                  />
                </div>
                <div className="rounded border border-[#D6D1C7] bg-white">
                  <ChartContainer
                    title="Dampak Upah & Risiko Menurut Kelompok Keterampilan"
                    subtitle="Membandingkan pekerja rutin dasar, klerikal, vokasi terapan, dan STEM kognitif tinggi."
                    option={skillGroupsChartOption}
                    height={250}
                    embedded
                  />
                </div>
              </div>

              <div className="rounded border border-[#D6D1C7] bg-white p-4 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-[#121212]">
                    Diagnosis Modal Manusia &amp; Pasar Kerja 2045
                  </span>
                  <span
                    className="font-mono-tabular font-semibold"
                    style={{ color: statusColor(result.status) }}
                  >
                    {result.status}
                  </span>
                </div>
                <p className="text-xs leading-relaxed text-[#3F3D39]">
                  {result.narrativeId}
                </p>
              </div>
            </div>
          )}

          {/* TAB 2: Sensitivity 2D Heatmaps & Quality Curve */}
          {activeTab === "sensitivity" && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
                <div className="rounded border border-[#D6D1C7] bg-white">
                  <ChartContainer
                    title="Peta Sensitivitas: Kecepatan AI × Mutu PISA"
                    subtitle="Menunjukkan bagaimana kualitas pembelajaran menentukan lonjakan TFP dan modal manusia di era AI."
                    option={aiQualityHeatmapOption}
                    height={290}
                    embedded
                    rightSlot={
                      <div className="flex rounded border border-[#D6D1C7] bg-[#FAF8F5] p-0.5 text-[10px]">
                        <button
                          type="button"
                          onClick={() => setAiMetric("hc")}
                          className={`rounded px-2 py-0.5 font-medium ${
                            aiMetric === "hc"
                              ? "bg-[#121212] text-white"
                              : "text-[#59554E]"
                          }`}
                        >
                          Modal Manusia
                        </button>
                        <button
                          type="button"
                          onClick={() => setAiMetric("tfp")}
                          className={`rounded px-2 py-0.5 font-medium ${
                            aiMetric === "tfp"
                              ? "bg-[#121212] text-white"
                              : "text-[#59554E]"
                          }`}
                        >
                          TFP 2045
                        </button>
                      </div>
                    }
                  />
                </div>

                <div className="rounded border border-[#D6D1C7] bg-white">
                  <ChartContainer
                    title="Peta Sensitivitas: STEM/Vokasi × Reskilling"
                    subtitle="Kombinasi jalur terapan dan pelatihan ulang dalam menekan pengangguran struktural & polarisasi upah."
                    option={stemReskillHeatmapOption}
                    height={290}
                    embedded
                    rightSlot={
                      <div className="flex rounded border border-[#D6D1C7] bg-[#FAF8F5] p-0.5 text-[10px]">
                        <button
                          type="button"
                          onClick={() => setStemMetric("unemp")}
                          className={`rounded px-2 py-0.5 font-medium ${
                            stemMetric === "unemp"
                              ? "bg-[#121212] text-white"
                              : "text-[#59554E]"
                          }`}
                        >
                          Pengangguran
                        </button>
                        <button
                          type="button"
                          onClick={() => setStemMetric("premium")}
                          className={`rounded px-2 py-0.5 font-medium ${
                            stemMetric === "premium"
                              ? "bg-[#121212] text-white"
                              : "text-[#59554E]"
                          }`}
                        >
                          Premi Upah
                        </button>
                      </div>
                    }
                  />
                </div>
              </div>

              <div className="rounded border border-[#D6D1C7] bg-white">
                <ChartContainer
                  title="Kurva Mutu Pembelajaran PISA vs Efisiensi Belanja & TFP"
                  subtitle="Kenaikan kualitas guru dan pembelajaran menggandakan nilai tambah dari porsi belanja PDB yang sama."
                  option={qualityCurveOption}
                  height={265}
                  embedded
                />
              </div>
            </div>
          )}

          {/* TAB 3: Indonesia & Global Case Studies */}
          {activeTab === "cases" && (
            <div className="space-y-4">
              <div className="rounded border border-[#D6D1C7] bg-white">
                <ChartContainer
                  title="Perbandingan Modal Manusia & AI: Indonesia vs Benchmark Global"
                  subtitle="Evaluasi lintas sistem pendidikan berdasarkan modal manusia 2045, TFP, premi keterampilan, dan pengangguran struktural."
                  option={globalComparisonOption}
                  height={270}
                  embedded
                  rightSlot={
                    <div className="flex rounded border border-[#D6D1C7] bg-[#FAF8F5] p-0.5 text-[10px]">
                      <button
                        type="button"
                        onClick={() => setGlobalMode("hc_tfp")}
                        className={`rounded px-2 py-0.5 font-medium ${
                          globalMode === "hc_tfp"
                            ? "bg-[#121212] text-white"
                            : "text-[#59554E]"
                        }`}
                      >
                        Modal &amp; TFP
                      </button>
                      <button
                        type="button"
                        onClick={() => setGlobalMode("premium_unemp")}
                        className={`rounded px-2 py-0.5 font-medium ${
                          globalMode === "premium_unemp"
                            ? "bg-[#121212] text-white"
                            : "text-[#59554E]"
                        }`}
                      >
                        Premi &amp; Pengangguran
                      </button>
                    </div>
                  }
                />
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {globalBenchmarks.map(({ cs, sim }) => {
                  const isActive = cs.id === selectedCaseId;
                  return (
                    <div
                      key={cs.id}
                      className={`flex flex-col justify-between rounded border bg-white p-4 space-y-3 ${
                        isActive ? "border-[#006BA2]" : "border-[#D6D1C7]"
                      }`}
                    >
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#59554E]">
                          <span>{cs.categoryTag}</span>
                          <span aria-hidden="true">·</span>
                          <span>{cs.periodLabel}</span>
                        </div>
                        <h4 className="font-serif text-sm font-bold text-[#121212]">
                          {cs.episode}
                        </h4>
                        <p className="text-[11px] leading-relaxed text-[#3F3D39]">
                          {cs.noteId}
                        </p>
                        <p className="text-[11px] font-medium text-[#006BA2]">
                          Pelajaran: {cs.keyLessonId}
                        </p>
                      </div>

                      <div className="space-y-2 border-t border-[#EDE9E0] pt-2.5">
                        <div className="grid grid-cols-3 gap-2 text-[11px] font-mono-tabular">
                          <div>
                            <div className="text-[10px] text-[#787268]">
                              Modal 2045
                            </div>
                            <div className="font-semibold text-[#006BA2]">
                              {sim.humanCapital2045Idx.toFixed(1)}
                            </div>
                          </div>
                          <div>
                            <div className="text-[10px] text-[#787268]">
                              TFP Rata2
                            </div>
                            <div className="font-semibold text-[#146C43]">
                              +{sim.avgTfpGrowthPct.toFixed(2)}%
                            </div>
                          </div>
                          <div>
                            <div className="text-[10px] text-[#787268]">
                              Premi Upah
                            </div>
                            <div className="font-semibold text-[#B45309]">
                              {sim.skillPremiumRatio.toFixed(2)}x
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleLoadCase(cs)}
                          className="w-full rounded border border-[#D6D1C7] bg-[#FAF8F5] px-3 py-1.5 text-xs font-medium text-[#121212] transition-colors hover:border-[#006BA2] hover:bg-white hover:text-[#006BA2]"
                        >
                          Muat ke Sandbox
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 4: Saved Scenarios */}
          {activeTab === "scenarios" && (
            <div className="rounded border border-[#D6D1C7] bg-white p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EDE9E0] pb-2.5">
                <div>
                  <h3 className="font-serif text-sm font-bold text-[#121212]">
                    Perbandingan Skenario Pendidikan &amp; AI Tersimpan
                  </h3>
                  <p className="text-[11px] text-[#59554E]">
                    Tersimpan lokal di peramban (maksimal 6 skenario terbaru).
                  </p>
                </div>
                {savedScenarios.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setSavedScenarios(clearEducationScenarios());
                      setStatusNotice({
                        text: "Seluruh skenario tersimpan dibersihkan.",
                        tone: "info",
                      });
                    }}
                    className="inline-flex items-center gap-1 rounded border border-[#D6D1C7] px-2.5 py-1 text-[11px] font-medium text-[#B91C1C] hover:border-[#B91C1C]"
                  >
                    <Trash2 className="h-3 w-3" aria-hidden="true" />
                    Bersihkan Semua
                  </button>
                )}
              </div>

              {savedScenarios.length === 0 ? (
                <div className="rounded border border-dashed border-[#D6D1C7] bg-[#FAF8F5] p-6 text-center text-xs text-[#59554E]">
                  Belum ada skenario tersimpan. Atur parameter di panel kiri lalu
                  masukkan nama dan klik Simpan.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#E6E2DA] text-[11px] text-[#59554E]">
                        <th className="py-2 pr-3">Skenario</th>
                        <th className="py-2 pr-3">Basis Kasus</th>
                        <th className="py-2 pr-3">Modal 2045</th>
                        <th className="py-2 pr-3">TFP</th>
                        <th className="py-2 pr-3">Premi Upah</th>
                        <th className="py-2 pr-3">Pengangguran</th>
                        <th className="py-2 pr-3">Status</th>
                        <th className="py-2 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EDE9E0] font-mono-tabular">
                      {savedScenarios.map((sc) => (
                        <tr key={sc.id} className="hover:bg-[#FAF8F5]">
                          <td className="py-2 pr-3 font-sans font-medium text-[#121212]">
                            {sc.name}
                            <div className="text-[10px] font-normal text-[#787268]">
                              {sc.createdAt}
                            </div>
                          </td>
                          <td className="py-2 pr-3 font-sans text-[#59554E]">
                            {sc.episodeLabel}
                          </td>
                          <td className="py-2 pr-3 font-semibold text-[#006BA2]">
                            {sc.humanCapital2045Idx.toFixed(1)}
                          </td>
                          <td className="py-2 pr-3 text-[#146C43]">
                            +{sc.avgTfpGrowthPct.toFixed(2)}%
                          </td>
                          <td className="py-2 pr-3 text-[#B45309]">
                            {sc.skillPremiumRatio.toFixed(2)}x
                          </td>
                          <td className="py-2 pr-3 text-[#121212]">
                            {sc.endingStructuralUnempPct.toFixed(1)}%
                          </td>
                          <td
                            className="py-2 pr-3 font-sans text-[11px] font-semibold"
                            style={{ color: statusColor(sc.status) }}
                          >
                            {sc.status}
                          </td>
                          <td className="py-2 text-right font-sans">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleLoadScenario(sc)}
                                className="rounded border border-[#D6D1C7] px-2 py-0.5 text-[11px] font-medium text-[#006BA2] hover:border-[#006BA2]"
                              >
                                Muat
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setSavedScenarios(deleteEducationScenario(sc.id))
                                }
                                aria-label={`Hapus skenario ${sc.name}`}
                                className="rounded border border-[#D6D1C7] p-1 text-[#59554E] hover:border-[#B91C1C] hover:text-[#B91C1C]"
                              >
                                <Trash2 className="h-3 w-3" aria-hidden="true" />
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
        </div>
      </div>
    </section>
  );
}

interface SliderControlProps {
  id: string;
  label: string;
  valueDisplay: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
}

function SliderControl({
  id,
  label,
  valueDisplay,
  value,
  min,
  max,
  step,
  onChange,
}: SliderControlProps) {
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-2 text-[11px]">
        <label htmlFor={id} className="font-medium text-[#3F3D39]">
          {label}
        </label>
        <span className="font-mono-tabular font-semibold text-[#121212]">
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
        className="h-1.5 w-full cursor-pointer accent-[#E3120B]"
      />
    </div>
  );
}
