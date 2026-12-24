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
  DEMOGRAPHIC_COUNTRY_PROFILES,
  DEMOGRAPHIC_PRESETS,
  DemographicCountryProfile,
  DemographicPensionParams,
  DEFAULT_DEMOGRAPHIC_PARAMS,
  PensionSustainabilityStatus,
  SamuelsonAaronRegime,
  SavedDemographicScenario,
  buildFormalityTfrSweep,
  buildRetirementContributionSweep,
  buildSamuelsonReturnSweep,
  clearDemographicScenarios,
  deleteDemographicScenario,
  loadSavedDemographicScenarios,
  runDemographicPensionSimulation,
  saveDemographicScenario,
} from "../engines/demographicPensionEngine";

type DemographicTab = "sandbox" | "sensitivity" | "cases" | "scenarios";
type HeatmapMetric = "fiscal2050" | "reserve2050";
type FormalityMetric = "fiscal2050" | "oldDep2075";
type GlobalCompareMode = "dependency" | "reserve";

function statusColor(status: PensionSustainabilityStatus): string {
  if (status === "Berkelanjutan") return "#146C43";
  if (status === "Waspada") return "#B45309";
  if (status === "Tekanan Fiskal") return "#006BA2";
  return "#E3120B";
}

function statusTone(
  status: PensionSustainabilityStatus
): "positive" | "negative" | "neutral" {
  if (status === "Berkelanjutan") return "positive";
  if (status === "Defisit Kritis") return "negative";
  return "neutral";
}

function regimeColor(regime: SamuelsonAaronRegime): string {
  if (regime === "Fully-Funded Unggul") return "#146C43";
  if (regime === "PAYG Unggul") return "#006BA2";
  return "#B45309";
}

const COUNTRY_SERIES_COLORS = [
  "#006BA2",
  "#146C43",
  "#E3120B",
  "#B45309",
  "#5B4B8A",
  "#3F3D39",
];

export function DemographicPensionSimulator() {
  const [activeTab, setActiveTab] = useState<DemographicTab>("sandbox");
  const [selectedProfileId, setSelectedProfileId] = useState<string>(
    DEMOGRAPHIC_COUNTRY_PROFILES[0].id
  );
  const [params, setParams] = useState<DemographicPensionParams>({
    ...DEFAULT_DEMOGRAPHIC_PARAMS,
  });
  const [heatmapMetric, setHeatmapMetric] = useState<HeatmapMetric>("fiscal2050");
  const [formalityMetric, setFormalityMetric] = useState<FormalityMetric>("fiscal2050");
  const [globalCompareMode, setGlobalCompareMode] =
    useState<GlobalCompareMode>("dependency");
  const [savedScenarios, setSavedScenarios] = useState<SavedDemographicScenario[]>(
    () => loadSavedDemographicScenarios()
  );
  const [scenarioName, setScenarioName] = useState<string>("");
  const [statusNotice, setStatusNotice] = useState<{
    text: string;
    tone: "info" | "warn";
  } | null>(null);

  const profile =
    DEMOGRAPHIC_COUNTRY_PROFILES.find((p) => p.id === selectedProfileId) ??
    DEMOGRAPHIC_COUNTRY_PROFILES[0];

  const result = useMemo(
    () => runDemographicPensionSimulation(profile, params),
    [profile, params]
  );

  // Baseline comparison for the selected country (unmodified default params)
  const baselineResult = useMemo(
    () => runDemographicPensionSimulation(profile, profile.defaultParams),
    [profile]
  );

  // Sensitivity datasets (computed only when Sensitivity tab is active)
  const rcSweep = useMemo(
    () =>
      activeTab === "sensitivity"
        ? buildRetirementContributionSweep(profile, params)
        : [],
    [activeTab, profile, params]
  );

  const ftSweep = useMemo(
    () =>
      activeTab === "sensitivity"
        ? buildFormalityTfrSweep(profile, params)
        : [],
    [activeTab, profile, params]
  );

  const saSweep = useMemo(
    () =>
      activeTab === "sensitivity"
        ? buildSamuelsonReturnSweep(profile, params)
        : [],
    [activeTab, profile, params]
  );

  // Global multi-country simulations for Tab 3
  const globalBenchmarks = useMemo(() => {
    return DEMOGRAPHIC_COUNTRY_PROFILES.map((p) => ({
      profile: p,
      sim: runDemographicPensionSimulation(p, p.defaultParams),
    }));
  }, []);

  const handleSelectProfile = (id: string) => {
    const next = DEMOGRAPHIC_COUNTRY_PROFILES.find((p) => p.id === id);
    if (!next) return;
    setSelectedProfileId(id);
    setParams({ ...next.defaultParams });
    setStatusNotice({
      text: `Profil ${next.shortLabel} dimuat (${next.benchmarkTag}).`,
      tone: "info",
    });
  };

  const handleApplyPreset = (presetId: string) => {
    const preset = DEMOGRAPHIC_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setParams((prev) => ({ ...prev, ...preset.params }));
    setStatusNotice({
      text: `Preset "${preset.label}" diterapkan ke simulasi.`,
      tone: "info",
    });
  };

  const handleReset = () => {
    setSelectedProfileId(DEMOGRAPHIC_COUNTRY_PROFILES[0].id);
    setParams({ ...DEFAULT_DEMOGRAPHIC_PARAMS });
    setStatusNotice({
      text: "Parameter dikembalikan ke basis Indonesia (2025–2075).",
      tone: "info",
    });
  };

  const handleLoadCase = (p: DemographicCountryProfile) => {
    setSelectedProfileId(p.id);
    setParams({ ...p.defaultParams });
    setActiveTab("sandbox");
    setStatusNotice({
      text: `Studi kasus ${p.country} dimuat ke Sandbox.`,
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
    const next = saveDemographicScenario(trimmed, profile, params, result);
    setSavedScenarios(next);
    setScenarioName("");
    setStatusNotice({
      text: `Skenario "${trimmed}" tersimpan (${next.length}/6 slot terisi).`,
      tone: "info",
    });
  };

  const handleLoadScenario = (sc: SavedDemographicScenario) => {
    setSelectedProfileId(sc.profileId);
    setParams({ ...sc.params });
    setActiveTab("sandbox");
    setStatusNotice({
      text: `Skenario "${sc.name}" dimuat kembali ke Sandbox.`,
      tone: "info",
    });
  };

  // Tab 1 Chart 1: Demographic Dependency & Dividend Window (2025–2075)
  const dependencyChartOption = useMemo<echarts.EChartsCoreOption>(() => {
    const years = result.timeline.map((d) => String(d.year));
    return {
      ...TERMINAL_CHART_BASE,
      legend: { top: 0, textStyle: { fontSize: 10, color: "#4A4640" } },
      grid: { top: 44, left: 48, right: 44, bottom: 28, containLabel: true },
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
          name: "Rasio Ketergantungan (%)",
          nameTextStyle: { fontSize: 10, color: "#59554E" },
          min: 20,
          splitLine: { lineStyle: { color: "#EDE9E0" } },
          axisLabel: { fontSize: 10, color: "#59554E" },
        },
        {
          type: "value",
          name: "Porsi Lansia 65+ (%)",
          nameTextStyle: { fontSize: 10, color: "#B45309" },
          min: 0,
          max: 45,
          splitLine: { show: false },
          axisLabel: { fontSize: 10, color: "#59554E" },
        },
      ],
      series: [
        {
          name: "Ketergantungan Total (Standar)",
          type: "line",
          smooth: true,
          symbol: "none",
          data: result.timeline.map((d) => d.totalDependencyPct),
          lineStyle: { color: "#006BA2", width: 2.3 },
          areaStyle: { color: "rgba(0, 107, 162, 0.07)" },
          markLine: {
            silent: true,
            symbol: "none",
            lineStyle: { color: "#146C43", type: "dashed", width: 1.4 },
            label: {
              formatter: "Batas Bonus 50%",
              color: "#146C43",
              fontSize: 10,
              position: "insideEndTop",
            },
            data: [{ yAxis: 50 }],
          },
        },
        {
          name: "Ketergantungan Efektif (Usia Pensiun)",
          type: "line",
          smooth: true,
          symbol: "none",
          data: result.timeline.map((d) => d.effectiveDependencyPct),
          lineStyle: { color: "#121212", width: 1.8, type: "dotted" },
        },
        {
          name: "Ketergantungan Lansia",
          type: "line",
          smooth: true,
          symbol: "none",
          data: result.timeline.map((d) => d.oldAgeDependencyPct),
          lineStyle: { color: "#E3120B", width: 1.8 },
        },
        {
          name: "Porsi Lansia 65+ (% Populasi)",
          type: "line",
          yAxisIndex: 1,
          smooth: true,
          symbol: "none",
          data: result.timeline.map((d) => d.oldAgeSharePct),
          lineStyle: { color: "#B45309", width: 2, type: "dashed" },
          markLine: {
            silent: true,
            symbol: "none",
            lineStyle: { color: "#B45309", type: "dotted", width: 1 },
            label: {
              formatter: "Menua 14%",
              color: "#B45309",
              fontSize: 9,
              position: "insideStartTop",
            },
            data: [{ yAxis: 14 }],
          },
        },
      ],
    };
  }, [result]);

  // Tab 1 Chart 2: Pension Fiscal Cashflow & Reserve Fund (% GDP)
  const pensionChartOption = useMemo<echarts.EChartsCoreOption>(() => {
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
          name: "Arus Kas (% PDB/thn)",
          nameTextStyle: { fontSize: 10, color: "#59554E" },
          splitLine: { lineStyle: { color: "#EDE9E0" } },
          axisLabel: { fontSize: 10, color: "#59554E" },
        },
        {
          type: "value",
          name: "Cadangan Aset (% PDB)",
          nameTextStyle: { fontSize: 10, color: "#146C43" },
          splitLine: { show: false },
          axisLabel: { fontSize: 10, color: "#59554E" },
        },
      ],
      series: [
        {
          name: "Iuran Masuk (% PDB)",
          type: "line",
          smooth: true,
          symbol: "none",
          data: result.timeline.map((d) => d.contributionPctGdp),
          lineStyle: { color: "#006BA2", width: 2 },
        },
        {
          name: "Belanja Manfaat (% PDB)",
          type: "line",
          smooth: true,
          symbol: "none",
          data: result.timeline.map((d) => d.benefitPctGdp),
          lineStyle: { color: "#E3120B", width: 2 },
        },
        {
          name: "Saldo Fiskal Tahunan (% PDB)",
          type: "bar",
          barMaxWidth: 6,
          data: result.timeline.map((d) => ({
            value: d.fiscalBalancePctGdp,
            itemStyle: {
              color:
                d.fiscalBalancePctGdp >= 0
                  ? "rgba(20, 108, 67, 0.45)"
                  : "rgba(227, 18, 11, 0.45)",
            },
          })),
        },
        {
          name: "Cadangan Aktif (% PDB)",
          type: "line",
          yAxisIndex: 1,
          smooth: true,
          symbol: "none",
          data: result.timeline.map((d) => d.reservePctGdp),
          lineStyle: { color: "#146C43", width: 2.5 },
          markLine: {
            silent: true,
            symbol: "none",
            lineStyle: { color: "#121212", type: "dashed", width: 1 },
            label: { show: false },
            data: [{ yAxis: 0 }],
          },
        },
        {
          name: "Cadangan Basis Default (% PDB)",
          type: "line",
          yAxisIndex: 1,
          smooth: true,
          symbol: "none",
          data: baselineResult.timeline.map((d) => d.reservePctGdp),
          lineStyle: { color: "#9C968B", width: 1.6, type: "dashed" },
        },
      ],
    };
  }, [result, baselineResult]);

  // Tab 2 Heatmap 1: Retirement Age × Contribution Rate
  const rcHeatmapOption = useMemo<echarts.EChartsCoreOption>(() => {
    const ages = [56, 58, 60, 62, 65, 67, 70];
    const rates = [6, 9, 12, 15, 18, 22];
    const data = rcSweep.map((cell) => {
      const xi = ages.indexOf(cell.retirementAge);
      const yi = rates.indexOf(cell.contributionRatePct);
      const val =
        heatmapMetric === "fiscal2050"
          ? cell.fiscalBalance2050PctGdp
          : cell.reserve2050PctGdp;
      return [xi, yi, val];
    });
    const minV = heatmapMetric === "fiscal2050" ? -6 : -60;
    const maxV = heatmapMetric === "fiscal2050" ? 6 : 80;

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
          const label =
            heatmapMetric === "fiscal2050"
              ? "Saldo Fiskal 2050"
              : "Cadangan Aset 2050";
          return `Usia Pensiun <b>${ages[xi]} thn</b> · Iuran <b>${rates[yi]}%</b><br/>${label}: <b>${v >= 0 ? "+" : ""}${v.toFixed(1)}% PDB</b>`;
        },
      },
      grid: { top: 20, left: 60, right: 20, bottom: 52, containLabel: true },
      xAxis: {
        type: "category",
        name: "Usia Pensiun (tahun)",
        nameLocation: "middle",
        nameGap: 26,
        data: ages.map((a) => `${a}`),
        axisLabel: { fontSize: 10, color: "#121212" },
      },
      yAxis: {
        type: "category",
        name: "Tarif Iuran (%)",
        nameTextStyle: { fontSize: 10, color: "#59554E" },
        data: rates.map((r) => `${r}%`),
        axisLabel: { fontSize: 10, color: "#121212" },
      },
      visualMap: {
        min: minV,
        max: maxV,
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
          name: "Matriks Reformasi",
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
              const v = p.data[2];
              return `${v >= 0 ? "+" : ""}${v.toFixed(1)}`;
            },
          },
          itemStyle: { borderColor: "#FFFFFF", borderWidth: 1.5 },
        },
      ],
    };
  }, [rcSweep, heatmapMetric]);

  // Tab 2 Heatmap 2: Formality × TFR
  const ftHeatmapOption = useMemo<echarts.EChartsCoreOption>(() => {
    const formalities = [30, 42, 55, 68, 80, 92];
    const tfrs = [0.9, 1.3, 1.7, 2.1, 2.5, 2.9];
    const data = ftSweep.map((cell) => {
      const xi = formalities.indexOf(cell.formalityRatePct);
      const yi = tfrs.indexOf(cell.tfr);
      const val =
        formalityMetric === "fiscal2050"
          ? cell.fiscalBalance2050PctGdp
          : cell.oldAgeDependency2075Pct;
      return [xi, yi, val];
    });
    const isFiscal = formalityMetric === "fiscal2050";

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
          const label = isFiscal
            ? "Saldo Fiskal 2050 (% PDB)"
            : "Ketergantungan Lansia 2075 (%)";
          return `Formalitas <b>${formalities[xi]}%</b> · TFR <b>${tfrs[yi]}</b><br/>${label}: <b>${isFiscal && v >= 0 ? "+" : ""}${v.toFixed(1)}</b>`;
        },
      },
      grid: { top: 20, left: 56, right: 20, bottom: 52, containLabel: true },
      xAxis: {
        type: "category",
        name: "Cakupan Formalitas (%)",
        nameLocation: "middle",
        nameGap: 26,
        data: formalities.map((f) => `${f}%`),
        axisLabel: { fontSize: 10, color: "#121212" },
      },
      yAxis: {
        type: "category",
        name: "TFR",
        nameTextStyle: { fontSize: 10, color: "#59554E" },
        data: tfrs.map((t) => `${t.toFixed(1)}`),
        axisLabel: { fontSize: 10, color: "#121212" },
      },
      visualMap: {
        min: isFiscal ? -5 : 15,
        max: isFiscal ? 4 : 90,
        calculable: false,
        orient: "horizontal",
        left: "center",
        bottom: 0,
        itemHeight: 120,
        textStyle: { fontSize: 10, color: "#59554E" },
        inRange: {
          color: isFiscal
            ? ["#C73E3A", "#F4D3CE", "#FAF8F5", "#B8DFC9", "#146C43"]
            : ["#146C43", "#B8DFC9", "#FAF8F5", "#F4D3CE", "#C73E3A"],
        },
      },
      series: [
        {
          name: "Matriks Demografi",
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
              const v = p.data[2];
              return isFiscal ? `${v >= 0 ? "+" : ""}${v.toFixed(1)}` : `${v.toFixed(0)}%`;
            },
          },
          itemStyle: { borderColor: "#FFFFFF", borderWidth: 1.5 },
        },
      ],
    };
  }, [ftSweep, formalityMetric]);

  // Tab 2 Chart 3: Samuelson–Aaron Crossover Sweep
  const saSweepOption = useMemo<echarts.EChartsCoreOption>(() => {
    return {
      ...TERMINAL_CHART_BASE,
      legend: { top: 0, textStyle: { fontSize: 10, color: "#4A4640" } },
      grid: { top: 40, left: 52, right: 24, bottom: 38, containLabel: true },
      tooltip: {
        trigger: "axis",
        backgroundColor: "#FFFFFF",
        borderColor: "#121212",
        borderWidth: 1,
        textStyle: { color: "#121212", fontSize: 11 },
      },
      xAxis: {
        type: "category",
        name: "Imbal Hasil Riil Aset r (%)",
        nameLocation: "middle",
        nameGap: 24,
        data: saSweep.map((p) => `${p.realAssetReturnPct.toFixed(1)}%`),
        axisLabel: { fontSize: 10, color: "#59554E" },
      },
      yAxis: {
        type: "value",
        name: "Iuran Ekuilibrium (%)",
        nameTextStyle: { fontSize: 10, color: "#59554E" },
        splitLine: { lineStyle: { color: "#EDE9E0" } },
        axisLabel: { fontSize: 10, color: "#59554E" },
      },
      series: [
        {
          name: "Iuran PAYG Murni (%)",
          type: "line",
          smooth: true,
          symbolSize: 5,
          data: saSweep.map((p) => p.requiredPaygPct),
          lineStyle: { color: "#006BA2", width: 2.2, type: "dashed" },
          itemStyle: { color: "#006BA2" },
        },
        {
          name: "Iuran Hibrida Aktif (%)",
          type: "line",
          smooth: true,
          symbolSize: 6,
          data: saSweep.map((p) => p.requiredHybridPct),
          lineStyle: { color: "#B45309", width: 2.2 },
          itemStyle: { color: "#B45309" },
        },
        {
          name: "Iuran Fully-Funded Murni (%)",
          type: "line",
          smooth: true,
          symbolSize: 6,
          data: saSweep.map((p) => p.requiredFfPct),
          lineStyle: { color: "#146C43", width: 2.4 },
          itemStyle: { color: "#146C43" },
        },
      ],
    };
  }, [saSweep]);

  // Tab 3 Chart: Cross-Country Multi-Decade Comparison
  const globalChartOption = useMemo<echarts.EChartsCoreOption>(() => {
    const years = globalBenchmarks[0].sim.timeline.map((d) => String(d.year));
    const isDep = globalCompareMode === "dependency";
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
        name: isDep ? "Rasio Ketergantungan (%)" : "Cadangan Dana Pensiun (% PDB)",
        nameTextStyle: { fontSize: 10, color: "#59554E" },
        splitLine: { lineStyle: { color: "#EDE9E0" } },
        axisLabel: { fontSize: 10, color: "#59554E" },
      },
      series: globalBenchmarks.map((entry, idx) => ({
        name: entry.profile.shortLabel,
        type: "line",
        smooth: true,
        symbol: "none",
        data: entry.sim.timeline.map((d) =>
          isDep ? d.totalDependencyPct : d.reservePctGdp
        ),
        lineStyle: {
          color: COUNTRY_SERIES_COLORS[idx % COUNTRY_SERIES_COLORS.length],
          width: entry.profile.id === "id_base" ? 2.8 : 2,
          type: entry.profile.id === "id_reform" ? "dashed" : "solid",
        },
      })),
    };
  }, [globalBenchmarks, globalCompareMode]);

  return (
    <section
      id="demographic-pension-simulator"
      className="scroll-mt-28 rounded-md border border-[#D6D1C7] bg-[#FFFFFF] p-5 md:p-6 space-y-5"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#EDE9E0] pb-4">
        <div className="space-y-1 max-w-3xl">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#59554E]">
            <span>Pertumbuhan &amp; Data</span>
            <span aria-hidden="true">·</span>
            <span>Bonus Demografi &amp; Teorema Samuelson–Aaron</span>
            <span aria-hidden="true">·</span>
            <span>{profile.periodLabel}</span>
          </div>
          <h2 className="font-serif text-xl md:text-2xl font-bold text-[#121212] text-balance">
            Simulator Bonus Demografi &amp; Dana Pensiun
          </h2>
          <p className="text-sm text-[#59554E] leading-relaxed">
            Simulasikan proyeksi kohort 17 kelompok umur (2025–2075), jendela bonus demografi,
            serta keberlanjutan sistem pensiun PAYG, Hibrida, dan Fully-Funded berdasarkan
            kondisi Samuelson–Aaron (<span className="font-mono">r</span> dibanding{" "}
            <span className="font-mono">n + g</span>).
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

      {/* Tabs & Profile Selector */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Tampilan Simulator Bonus Demografi dan Dana Pensiun"
          className="flex items-center gap-1 overflow-x-auto rounded-md border border-[#EDE9E0] bg-[#FAF8F5] p-1"
        >
          {(
            [
              { id: "sandbox", label: "Proyeksi & Dana Pensiun", icon: Activity },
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
          {DEMOGRAPHIC_COUNTRY_PROFILES.map((p) => {
            const active = p.id === selectedProfileId;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => handleSelectProfile(p.id)}
                className={`rounded px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 border ${
                  active
                    ? "border-[#121212] bg-[#121212] text-[#FFFFFF]"
                    : "border-[#D6D1C7] bg-[#FAF8F5] text-[#59554E] hover:border-[#121212] hover:text-[#121212]"
                }`}
              >
                {p.shortLabel}
              </button>
            );
          })}
        </div>
      </div>

      {/* Inline status notice */}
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
          title="Rasio Ketergantungan 2050"
          value={`${result.snapshot2050.totalDependencyPct.toFixed(1)}%`}
          deltaText={`Puncak bonus ${result.peakDividendYear} (${result.minTotalDependencyPct.toFixed(1)}%)`}
          deltaTone={result.snapshot2050.totalDependencyPct < 52 ? "positive" : "neutral"}
          meta={[
            result.agedSocietyYear
              ? `Menua: ${result.agedSocietyYear}`
              : "Menua: >2075",
            `Jendela <50%: ${result.bonusWindowYears} thn`,
          ]}
        />
        <KpiCard
          title="Pekerja / Pensiunan 2050"
          value={`${result.snapshot2050.supportRatio.toFixed(2)}x`}
          deltaText={`2025: ${result.snapshot2025.supportRatio.toFixed(2)}x`}
          deltaTone={
            result.snapshot2050.supportRatio >= 2.5
              ? "positive"
              : result.snapshot2050.supportRatio >= 1.5
              ? "neutral"
              : "negative"
          }
          meta={[`Fase: ${result.snapshot2050.phase}`]}
        />
        <KpiCard
          title="Cadangan Dana 2075"
          value={`${result.snapshot2075.reservePctGdp >= 0 ? "+" : ""}${result.snapshot2075.reservePctGdp.toFixed(1)}% PDB`}
          deltaText={
            result.depletionYear
              ? `Habis: ${result.depletionYear}`
              : `2050: ${result.snapshot2050.fiscalBalancePctGdp >= 0 ? "+" : ""}${result.snapshot2050.fiscalBalancePctGdp.toFixed(2)}% PDB/thn`
          }
          deltaTone={statusTone(result.sustainabilityStatus)}
          meta={[`Status: ${result.sustainabilityStatus}`]}
        />
        <KpiCard
          title="Iuran Ekuilibrium Hibrida"
          value={`${result.requiredContributionHybridPct.toFixed(1)}%`}
          deltaText={`Saat ini ${params.contributionRatePct.toFixed(1)}% · RR target ${params.targetReplacementRatePct}%`}
          deltaTone={
            params.contributionRatePct >= result.requiredContributionHybridPct
              ? "positive"
              : "negative"
          }
          meta={[`r−(n+g): ${result.samuelsonAaronGapPct >= 0 ? "+" : ""}${result.samuelsonAaronGapPct.toFixed(2)}%`]}
        />
      </div>

      {/* TAB 1: SANDBOX */}
      {activeTab === "sandbox" && (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-12 items-start">
          <div className="xl:col-span-8 space-y-4">
            <ChartContainer
              title={`Rasio Ketergantungan & Jendela Bonus Demografi — ${profile.country}`}
              subtitle="Perbandingan ketergantungan total standar (15–64), ketergantungan efektif berbasis usia pensiun, dan porsi lansia 65+"
              option={dependencyChartOption}
              height={300}
            />
            <ChartContainer
              title="Arus Kas Fiskal Pensiun & Akumulasi Dana Cadangan (% PDB)"
              subtitle="Iuran masuk, belanja manfaat, saldo fiskal tahunan, serta perbandingan lintasan aset aktif melawan profil basis"
              option={pensionChartOption}
              height={280}
            />

            {/* Samuelson–Aaron & Narrative Summary */}
            <div className="rounded-md border border-[#EDE9E0] bg-[#FAF8F5] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-[#121212]">
                  Evaluasi Aktuaria &amp; Dividen Demografi
                </span>
                <span
                  className="font-semibold"
                  style={{ color: regimeColor(result.samuelsonRegime) }}
                >
                  {result.samuelsonRegime} (r = {params.realAssetReturnPct.toFixed(1)}% · n+g ={" "}
                  {result.naturalGrowthPct.toFixed(1)}%)
                </span>
              </div>
              <p className="text-sm text-[#121212] leading-relaxed">
                {result.narrativeId}
              </p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 border-t border-[#E6E2DA] pt-3 font-mono text-[11px] tabular-nums">
                <div>
                  <div className="text-[#59554E] font-sans">Iuran Ekuilibrium PAYG</div>
                  <div className="font-semibold text-[#006BA2]">
                    {result.requiredContributionPaygPct.toFixed(1)}% · RR berkelanjutan{" "}
                    {result.sustainableReplacementPaygPct.toFixed(0)}%
                  </div>
                </div>
                <div>
                  <div className="text-[#59554E] font-sans">Iuran Ekuilibrium Fully-Funded</div>
                  <div className="font-semibold text-[#146C43]">
                    {result.requiredContributionFfPct.toFixed(1)}% · RR berkelanjutan{" "}
                    {result.sustainableReplacementFfPct.toFixed(0)}%
                  </div>
                </div>
                <div>
                  <div className="text-[#59554E] font-sans">Iuran Ekuilibrium Hibrida</div>
                  <div className="font-semibold text-[#B45309]">
                    {result.requiredContributionHybridPct.toFixed(1)}% · RR berkelanjutan{" "}
                    {result.sustainableReplacementHybridPct.toFixed(0)}%
                  </div>
                </div>
              </div>
              <p className="text-xs text-[#59554E] leading-relaxed">{profile.noteId}</p>

              {/* Save Scenario Controls */}
              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#E6E2DA]">
                <input
                  type="text"
                  value={scenarioName}
                  onChange={(e) => setScenarioName(e.target.value)}
                  placeholder="Nama skenario untuk disimpan (maks. 6)..."
                  aria-label="Nama skenario demografi dan pensiun"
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
                Preset Reformasi Cepat
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {DEMOGRAPHIC_PRESETS.map((preset) => (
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

            {/* Group 1: Demografi */}
            <div className="space-y-2.5 border-b border-[#E6E2DA] pb-3">
              <div className="text-xs font-semibold text-[#121212]">
                1. Parameter Demografi
              </div>
              <SliderControl
                id="dem-tfr"
                label="Tingkat Kesuburan (TFR)"
                valueDisplay={`${params.tfr.toFixed(2)} anak`}
                min={8}
                max={35}
                step={1}
                value={Math.round(params.tfr * 10)}
                onChange={(v) => setParams((p) => ({ ...p, tfr: v / 10 }))}
                hint="Replacement level ≈ 2,1 anak per perempuan"
              />
              <SliderControl
                id="dem-e0"
                label="Harapan Hidup (e₀)"
                valueDisplay={`${params.lifeExpectancy.toFixed(1)} thn`}
                min={66}
                max={88}
                step={0.5}
                value={params.lifeExpectancy}
                onChange={(v) => setParams((p) => ({ ...p, lifeExpectancy: v }))}
              />
              <SliderControl
                id="dem-mig"
                label="Migrasi Bersih Usia Produktif"
                valueDisplay={`${params.netMigrationPerThousand >= 0 ? "+" : ""}${params.netMigrationPerThousand.toFixed(1)}‰`}
                min={-30}
                max={80}
                step={2}
                value={Math.round(params.netMigrationPerThousand * 10)}
                onChange={(v) =>
                  setParams((p) => ({ ...p, netMigrationPerThousand: v / 10 }))
                }
              />
            </div>

            {/* Group 2: Tenaga Kerja */}
            <div className="space-y-2.5 border-b border-[#E6E2DA] pb-3">
              <div className="text-xs font-semibold text-[#121212]">
                2. Pasar Tenaga Kerja
              </div>
              <SliderControl
                id="dem-lfpr"
                label="Partisipasi Angkatan Kerja"
                valueDisplay={`${params.laborForceParticipationPct}%`}
                min={55}
                max={88}
                step={1}
                value={params.laborForceParticipationPct}
                onChange={(v) =>
                  setParams((p) => ({ ...p, laborForceParticipationPct: v }))
                }
              />
              <SliderControl
                id="dem-formality"
                label="Cakupan Formalitas Iuran"
                valueDisplay={`${params.formalityRatePct}%`}
                min={20}
                max={95}
                step={1}
                value={params.formalityRatePct}
                onChange={(v) => setParams((p) => ({ ...p, formalityRatePct: v }))}
                hint="Indonesia ~42% vs OECD ~85–93%"
              />
              <SliderControl
                id="dem-g"
                label="Pertumbuhan Upah Riil (g)"
                valueDisplay={`${params.realWageGrowthPct.toFixed(1)}%/thn`}
                min={0}
                max={60}
                step={1}
                value={Math.round(params.realWageGrowthPct * 10)}
                onChange={(v) => setParams((p) => ({ ...p, realWageGrowthPct: v / 10 }))}
              />
            </div>

            {/* Group 3: Desain Pensiun */}
            <div className="space-y-2.5">
              <div className="text-xs font-semibold text-[#121212]">
                3. Desain Sistem Pensiun
              </div>
              <SliderControl
                id="dem-ret-age"
                label="Usia Pensiun Normal"
                valueDisplay={`${params.retirementAge} thn`}
                min={55}
                max={70}
                step={1}
                value={params.retirementAge}
                onChange={(v) => setParams((p) => ({ ...p, retirementAge: v }))}
              />
              <SliderControl
                id="dem-contrib"
                label="Tarif Iuran Total"
                valueDisplay={`${params.contributionRatePct.toFixed(1)}%`}
                min={4}
                max={32}
                step={0.5}
                value={params.contributionRatePct}
                onChange={(v) => setParams((p) => ({ ...p, contributionRatePct: v }))}
              />
              <SliderControl
                id="dem-rr"
                label="Target Replacement Rate"
                valueDisplay={`${params.targetReplacementRatePct}%`}
                min={25}
                max={75}
                step={1}
                value={params.targetReplacementRatePct}
                onChange={(v) =>
                  setParams((p) => ({ ...p, targetReplacementRatePct: v }))
                }
              />
              <SliderControl
                id="dem-funded"
                label="Porsi Pilar Fully-Funded"
                valueDisplay={`${params.fundedSharePct}%`}
                min={0}
                max={100}
                step={5}
                value={params.fundedSharePct}
                onChange={(v) => setParams((p) => ({ ...p, fundedSharePct: v }))}
                hint="0% = PAYG murni · 100% = Fully-Funded"
              />
              <SliderControl
                id="dem-r"
                label="Imbal Hasil Riil Aset (r)"
                valueDisplay={`${params.realAssetReturnPct.toFixed(1)}%/thn`}
                min={0}
                max={80}
                step={1}
                value={Math.round(params.realAssetReturnPct * 10)}
                onChange={(v) =>
                  setParams((p) => ({ ...p, realAssetReturnPct: v / 10 }))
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
                  Matriks 1: Usia Pensiun × Tarif Iuran
                </span>
                <div className="inline-flex rounded border border-[#D6D1C7] bg-[#FAF8F5] p-0.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setHeatmapMetric("fiscal2050")}
                    className={`rounded px-2 py-0.5 whitespace-nowrap ${
                      heatmapMetric === "fiscal2050"
                        ? "bg-[#121212] text-white"
                        : "text-[#59554E]"
                    }`}
                  >
                    Fiskal 2050
                  </button>
                  <button
                    type="button"
                    onClick={() => setHeatmapMetric("reserve2050")}
                    className={`rounded px-2 py-0.5 whitespace-nowrap ${
                      heatmapMetric === "reserve2050"
                        ? "bg-[#121212] text-white"
                        : "text-[#59554E]"
                    }`}
                  >
                    Cadangan 2050
                  </button>
                </div>
              </div>
              <ChartContainer
                title="Sensitivitas Reformasi Pensiun (% PDB)"
                subtitle="Area hijau menandakan surplus fiskal atau cadangan sehat di tahun 2050"
                option={rcHeatmapOption}
                height={300}
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#121212]">
                  Matriks 2: Formalitas × Tingkat Kesuburan (TFR)
                </span>
                <div className="inline-flex rounded border border-[#D6D1C7] bg-[#FAF8F5] p-0.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setFormalityMetric("fiscal2050")}
                    className={`rounded px-2 py-0.5 whitespace-nowrap ${
                      formalityMetric === "fiscal2050"
                        ? "bg-[#121212] text-white"
                        : "text-[#59554E]"
                    }`}
                  >
                    Fiskal 2050
                  </button>
                  <button
                    type="button"
                    onClick={() => setFormalityMetric("oldDep2075")}
                    className={`rounded px-2 py-0.5 whitespace-nowrap ${
                      formalityMetric === "oldDep2075"
                        ? "bg-[#121212] text-white"
                        : "text-[#59554E]"
                    }`}
                  >
                    Lansia 2075
                  </button>
                </div>
              </div>
              <ChartContainer
                title="Risiko Informalitas & Penurunan Kelahiran"
                subtitle="Menguji skenario 'aging before getting rich' saat formalitas pekerja rendah"
                option={ftHeatmapOption}
                height={300}
              />
            </div>
          </div>

          <ChartContainer
            title="Persilangan Teorema Samuelson–Aaron (Imbal Hasil Riil r vs Beban Iuran Ekuilibrium)"
            subtitle={`Pada tingkat pertumbuhan alami n+g saat ini (${result.naturalGrowthPct.toFixed(1)}%), skema Fully-Funded menjadi lebih hemat iuran begitu r melampaui titik potong`}
            option={saSweepOption}
            height={260}
          />

          <div className="overflow-x-auto rounded-md border border-[#EDE9E0]">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#FAF8F5] text-[#59554E] border-b border-[#EDE9E0]">
                <tr>
                  <th className="px-3.5 py-2.5 font-medium">Imbal Hasil Riil (r)</th>
                  <th className="px-3.5 py-2.5 font-medium text-right">r − (n+g)</th>
                  <th className="px-3.5 py-2.5 font-medium text-right">Iuran PAYG</th>
                  <th className="px-3.5 py-2.5 font-medium text-right">Iuran Hibrida</th>
                  <th className="px-3.5 py-2.5 font-medium text-right">Iuran Fully-Funded</th>
                  <th className="px-3.5 py-2.5 font-medium text-right">Skema Unggul</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDE9E0] font-mono tabular-nums">
                {saSweep.map((row) => {
                  const winner =
                    row.requiredFfPct < row.requiredPaygPct - 0.3
                      ? "Fully-Funded"
                      : row.requiredPaygPct < row.requiredFfPct - 0.3
                      ? "PAYG"
                      : "Setara";
                  return (
                    <tr key={row.realAssetReturnPct} className="hover:bg-[#FAF8F5]/70">
                      <td className="px-3.5 py-2 text-[#121212] font-medium">
                        {row.realAssetReturnPct.toFixed(1)}%
                      </td>
                      <td className="px-3.5 py-2 text-right text-[#59554E]">
                        {row.returnGapPct >= 0 ? "+" : ""}
                        {row.returnGapPct.toFixed(2)}%
                      </td>
                      <td className="px-3.5 py-2 text-right text-[#006BA2]">
                        {row.requiredPaygPct.toFixed(1)}%
                      </td>
                      <td className="px-3.5 py-2 text-right text-[#B45309]">
                        {row.requiredHybridPct.toFixed(1)}%
                      </td>
                      <td className="px-3.5 py-2 text-right text-[#146C43]">
                        {row.requiredFfPct.toFixed(1)}%
                      </td>
                      <td
                        className="px-3.5 py-2 text-right font-sans font-semibold"
                        style={{
                          color:
                            winner === "Fully-Funded"
                              ? "#146C43"
                              : winner === "PAYG"
                              ? "#006BA2"
                              : "#B45309",
                        }}
                      >
                        {winner}
                      </td>
                    </tr>
                  );
                })}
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
              Lintasan Perbandingan Lintas Negara (2025–2075)
            </span>
            <div className="inline-flex rounded border border-[#D6D1C7] bg-[#FAF8F5] p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setGlobalCompareMode("dependency")}
                className={`rounded px-3 py-1 whitespace-nowrap ${
                  globalCompareMode === "dependency"
                    ? "bg-[#121212] text-white"
                    : "text-[#59554E]"
                }`}
              >
                Rasio Ketergantungan
              </button>
              <button
                type="button"
                onClick={() => setGlobalCompareMode("reserve")}
                className={`rounded px-3 py-1 whitespace-nowrap ${
                  globalCompareMode === "reserve"
                    ? "bg-[#121212] text-white"
                    : "text-[#59554E]"
                }`}
              >
                Cadangan Dana (% PDB)
              </button>
            </div>
          </div>

          <ChartContainer
            title={
              globalCompareMode === "dependency"
                ? "Perbandingan Rasio Ketergantungan Total: Indonesia vs Negara Benchmark"
                : "Perbandingan Keberlanjutan Cadangan Dana Pensiun (% PDB)"
            }
            subtitle="Menempatkan jendela bonus demografi dan reformasi Indonesia relatif terhadap Jepang, Korea Selatan, Singapura, dan Swedia"
            option={globalChartOption}
            height={300}
          />

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {globalBenchmarks.map(({ profile: p, sim }) => (
              <article
                key={p.id}
                className="flex flex-col justify-between rounded-md border border-[#D6D1C7] bg-[#FAF8F5] p-4 space-y-3"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs text-[#59554E]">
                    <span>{p.benchmarkTag}</span>
                    <span
                      className="font-semibold shrink-0"
                      style={{ color: statusColor(sim.sustainabilityStatus) }}
                    >
                      {sim.sustainabilityStatus}
                    </span>
                  </div>
                  <div>
                    <h3 className="font-serif text-base font-bold text-[#121212]">
                      {p.country}
                    </h3>
                    <div className="text-xs text-[#59554E]">{p.subtitleId}</div>
                  </div>
                  <p className="text-xs text-[#4A4640] leading-relaxed">
                    {p.keyLessonId}
                  </p>
                </div>

                <div className="space-y-3 pt-2 border-t border-[#E6E2DA]">
                  <div className="grid grid-cols-3 gap-2 font-mono text-[11px] tabular-nums">
                    <div>
                      <div className="text-[#59554E] font-sans">TFR / R</div>
                      <div className="font-semibold text-[#121212]">
                        {p.defaultParams.tfr.toFixed(1)} · {p.defaultParams.retirementAge}th
                      </div>
                    </div>
                    <div>
                      <div className="text-[#59554E] font-sans">Pekerja/Pns</div>
                      <div className="font-semibold text-[#006BA2]">
                        {sim.snapshot2050.supportRatio.toFixed(2)}x
                      </div>
                    </div>
                    <div>
                      <div className="text-[#59554E] font-sans">Aset 2075</div>
                      <div
                        className="font-semibold"
                        style={{
                          color:
                            sim.snapshot2075.reservePctGdp >= 0 ? "#146C43" : "#E3120B",
                        }}
                      >
                        {sim.snapshot2075.reservePctGdp >= 0 ? "+" : ""}
                        {sim.snapshot2075.reservePctGdp.toFixed(0)}%
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleLoadCase(p)}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-[#121212] bg-[#FFFFFF] px-3 py-2 text-xs font-medium text-[#121212] transition-colors hover:bg-[#121212] hover:text-[#FFFFFF]"
                  >
                    <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />
                    Muat ke Sandbox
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
              Simpan hingga 6 konfigurasi kebijakan demografi dan pensiun di peramban untuk
              perbandingan langsung lintas reformasi.
            </p>
            {savedScenarios.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setSavedScenarios(clearDemographicScenarios());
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
                Atur parameter pada tab Proyeksi &amp; Dana Pensiun lalu beri nama dan klik
                Simpan Skenario.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-md border border-[#EDE9E0]">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#FAF8F5] text-[#59554E] border-b border-[#EDE9E0]">
                  <tr>
                    <th className="px-3.5 py-2.5 font-medium">Nama Skenario</th>
                    <th className="px-3.5 py-2.5 font-medium">Profil &amp; Pengaturan</th>
                    <th className="px-3.5 py-2.5 font-medium text-right">
                      Ketergantungan 2050
                    </th>
                    <th className="px-3.5 py-2.5 font-medium text-right">
                      Fiskal 2050
                    </th>
                    <th className="px-3.5 py-2.5 font-medium text-right">
                      Cadangan 2075
                    </th>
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
                        {sc.countryLabel} · R {sc.params.retirementAge}th · Iuran{" "}
                        {sc.params.contributionRatePct}% · FF {sc.params.fundedSharePct}%
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-[#006BA2]">
                        {sc.dependency2050Pct.toFixed(1)}%
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-[#121212]">
                        {sc.fiscalBalance2050PctGdp >= 0 ? "+" : ""}
                        {sc.fiscalBalance2050PctGdp.toFixed(2)}%
                      </td>
                      <td
                        className="px-3.5 py-2.5 text-right font-mono tabular-nums"
                        style={{
                          color: sc.reserve2075PctGdp >= 0 ? "#146C43" : "#E3120B",
                        }}
                      >
                        {sc.reserve2075PctGdp >= 0 ? "+" : ""}
                        {sc.reserve2075PctGdp.toFixed(1)}%
                      </td>
                      <td
                        className="px-3.5 py-2.5 text-right font-semibold"
                        style={{ color: statusColor(sc.sustainabilityStatus) }}
                      >
                        {sc.sustainabilityStatus}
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
                              setSavedScenarios(deleteDemographicScenario(sc.id))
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
