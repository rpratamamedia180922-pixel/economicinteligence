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
  DEFAULT_ENERGY_PARAMS,
  ENERGY_CASE_STUDIES,
  ENERGY_PRESETS,
  EnergyCaseStudy,
  EnergyPolicyStatus,
  EnergySubsidyParams,
  SavedEnergyScenario,
  buildBltTargetingSweep,
  buildCleanReallocSweep,
  buildIcpCutSweep,
  clearEnergyScenarios,
  deleteEnergyScenario,
  loadSavedEnergyScenarios,
  runEnergySubsidySimulation,
  saveEnergyScenario,
} from "../engines/energySubsidyEngine";

type EnergyTab = "energy" | "sensitivity" | "cases" | "scenarios";
type IcpMetric = "subsidy" | "cpi";
type BltMetric = "bottom40" | "fiscal";
type GlobalMode = "subsidy_q40" | "ebt_cpi";

function policyColor(status: EnergyPolicyStatus): string {
  if (status === "Seimbang & Pro-Miskin") return "#146C43";
  if (status === "Transisi Berbiaya") return "#006BA2";
  if (status === "Beban Fiskal Tinggi") return "#B45309";
  return "#E3120B";
}

function policyTone(
  status: EnergyPolicyStatus
): "positive" | "negative" | "neutral" {
  if (status === "Seimbang & Pro-Miskin") return "positive";
  if (status === "Stres Harga & Inflasi") return "negative";
  return "neutral";
}

export function EnergySubsidySimulator() {
  const [activeTab, setActiveTab] = useState<EnergyTab>("energy");
  const [selectedCaseId, setSelectedCaseId] = useState<string>(
    ENERGY_CASE_STUDIES[0].id
  );
  const [params, setParams] = useState<EnergySubsidyParams>({
    ...DEFAULT_ENERGY_PARAMS,
  });
  const [icpMetric, setIcpMetric] = useState<IcpMetric>("subsidy");
  const [bltMetric, setBltMetric] = useState<BltMetric>("bottom40");
  const [globalMode, setGlobalMode] = useState<GlobalMode>("subsidy_q40");
  const [savedScenarios, setSavedScenarios] = useState<SavedEnergyScenario[]>(
    () => loadSavedEnergyScenarios()
  );
  const [scenarioName, setScenarioName] = useState<string>("");
  const [statusNotice, setStatusNotice] = useState<{
    text: string;
    tone: "info" | "warn";
  } | null>(null);

  const activeCase =
    ENERGY_CASE_STUDIES.find((c) => c.id === selectedCaseId) ??
    ENERGY_CASE_STUDIES[0];

  const result = useMemo(() => runEnergySubsidySimulation(params), [params]);

  // Lazy sweeps computed only on Sensitivity tab
  const icpSweep = useMemo(
    () => (activeTab === "sensitivity" ? buildIcpCutSweep(params) : []),
    [activeTab, params]
  );

  const bltSweep = useMemo(
    () => (activeTab === "sensitivity" ? buildBltTargetingSweep(params) : []),
    [activeTab, params]
  );

  const cleanSweep = useMemo(
    () => (activeTab === "sensitivity" ? buildCleanReallocSweep(params) : []),
    [activeTab, params]
  );

  const globalBenchmarks = useMemo(() => {
    return ENERGY_CASE_STUDIES.map((cs) => ({
      cs,
      sim: runEnergySubsidySimulation(cs.defaultParams),
    }));
  }, []);

  const handleSelectCase = (id: string) => {
    const next = ENERGY_CASE_STUDIES.find((c) => c.id === id);
    if (!next) return;
    setSelectedCaseId(id);
    setParams({ ...next.defaultParams });
    setStatusNotice({
      text: `Studi kasus ${next.shortLabel} aktif (${next.categoryTag}).`,
      tone: "info",
    });
  };

  const handleApplyPreset = (presetId: string) => {
    const preset = ENERGY_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setParams((prev) => ({ ...prev, ...preset.params }));
    setStatusNotice({
      text: `Preset "${preset.label}" diterapkan ke simulasi energi.`,
      tone: "info",
    });
  };

  const handleReset = () => {
    setSelectedCaseId(ENERGY_CASE_STUDIES[0].id);
    setParams({ ...DEFAULT_ENERGY_PARAMS });
    setStatusNotice({
      text: "Parameter dikembalikan ke basis Reformasi BBM & BLT Indonesia.",
      tone: "info",
    });
  };

  const handleLoadCase = (cs: EnergyCaseStudy) => {
    setSelectedCaseId(cs.id);
    setParams({ ...cs.defaultParams });
    setActiveTab("energy");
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
    const next = saveEnergyScenario(trimmed, activeCase, params, result);
    setSavedScenarios(next);
    setScenarioName("");
    setStatusNotice({
      text: `Skenario "${trimmed}" tersimpan (${next.length}/6 slot terisi).`,
      tone: "info",
    });
  };

  const handleLoadScenario = (sc: SavedEnergyScenario) => {
    setSelectedCaseId(sc.caseId);
    setParams({ ...sc.params });
    setActiveTab("energy");
    setStatusNotice({
      text: `Skenario "${sc.name}" dimuat kembali ke Sandbox.`,
      tone: "info",
    });
  };

  // Tab 1 Chart A: 5-Quintile Incidence (Price Subsidy Status Quo vs BLT Reform Net Welfare)
  const quintileChartOption = useMemo<echarts.EChartsCoreOption>(() => {
    const labels = result.quintiles.map((q) => q.quintile);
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
        name: "Dampak (% Pendapatan RT)",
        nameTextStyle: { fontSize: 10, color: "#59554E" },
        splitLine: { lineStyle: { color: "#EDE9E0" } },
        axisLabel: { fontSize: 10, color: "#59554E" },
      },
      series: [
        {
          name: "Manfaat Subsidi Harga BBM (Status Quo)",
          type: "bar",
          barMaxWidth: 20,
          data: result.quintiles.map((q) => q.statusQuoBenefitPctIncome),
          itemStyle: { color: "#B45309" },
        },
        {
          name: "Kompensasi BLT Diterima (+%)",
          type: "bar",
          barMaxWidth: 20,
          data: result.quintiles.map((q) => q.bltTransferGainPctIncome),
          itemStyle: { color: "#006BA2" },
        },
        {
          name: "Kesejahteraan Bersih Pasca Reformasi",
          type: "line",
          smooth: false,
          symbolSize: 8,
          data: result.quintiles.map((q) => q.netReformWelfarePctIncome),
          lineStyle: { color: "#146C43", width: 2.5 },
          itemStyle: { color: "#146C43" },
        },
      ],
    };
  }, [result]);

  // Tab 1 Chart B: 2025-2040 APBN Fiscal Path, CPI Decay & Clean Grid Transition
  const transitionChartOption = useMemo<echarts.EChartsCoreOption>(() => {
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
          name: "APBN & Inflasi (% PDB / %)",
          nameTextStyle: { fontSize: 10, color: "#59554E" },
          splitLine: { lineStyle: { color: "#EDE9E0" } },
          axisLabel: { fontSize: 10, color: "#59554E" },
        },
        {
          type: "value",
          name: "Porsi Listrik EBT (%)",
          nameTextStyle: { fontSize: 10, color: "#146C43" },
          min: 0,
          max: 100,
          splitLine: { show: false },
          axisLabel: { fontSize: 10, color: "#59554E" },
        },
      ],
      series: [
        {
          name: "Beban Subsidi APBN (% PDB)",
          type: "line",
          smooth: true,
          symbol: "none",
          data: result.timeline.map((d) => d.subsidyBurdenPctGdp),
          lineStyle: { color: "#E3120B", width: 2.3 },
        },
        {
          name: "Penghematan Fiskal Bersih (% PDB)",
          type: "bar",
          barMaxWidth: 10,
          data: result.timeline.map((d) => ({
            value: d.netFiscalSavingPctGdp,
            itemStyle: {
              color:
                d.netFiscalSavingPctGdp >= 0
                  ? "rgba(0, 107, 162, 0.45)"
                  : "rgba(227, 18, 11, 0.45)",
            },
          })),
        },
        {
          name: "Tambahan Inflasi IHK (%)",
          type: "line",
          smooth: true,
          symbol: "none",
          data: result.timeline.map((d) => d.cpiInflationAddPct),
          lineStyle: { color: "#B45309", width: 2, type: "dashed" },
        },
        {
          name: "Porsi Pembangkit EBT (%)",
          type: "line",
          yAxisIndex: 1,
          smooth: true,
          symbol: "none",
          data: result.timeline.map((d) => d.cleanGridSharePct),
          lineStyle: { color: "#146C43", width: 2.5 },
        },
      ],
    };
  }, [result]);

  // Tab 2 Heatmap 1: ICP Oil Price × Subsidy Cut (%)
  const icpHeatmapOption = useMemo<echarts.EChartsCoreOption>(() => {
    const icps = [55, 70, 85, 100, 115, 130];
    const cuts = [0, 20, 40, 60, 80, 100];
    const isSub = icpMetric === "subsidy";

    const data = icpSweep.map((cell) => [
      icps.indexOf(cell.icpOilPriceUsd),
      cuts.indexOf(cell.subsidyCutPct),
      isSub ? cell.reformedSubsidyPctGdp : cell.peakCpiInflationAddPct,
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
          return `Harga Minyak ICP <b>$${icps[xi]}/bbl</b> · Pangkas Subsidi <b>${cuts[yi]}%</b><br/>${
            isSub ? "Beban Subsidi APBN" : "Lonjakan Inflasi IHK"
          }: <b>${v.toFixed(2)}${isSub ? "% PDB" : "%"}</b>`;
        },
      },
      grid: { top: 20, left: 60, right: 20, bottom: 52, containLabel: true },
      xAxis: {
        type: "category",
        name: "Harga Minyak ICP (USD/barel)",
        nameLocation: "middle",
        nameGap: 26,
        data: icps.map((o) => `$${o}`),
        axisLabel: { fontSize: 10, color: "#121212" },
      },
      yAxis: {
        type: "category",
        name: "Pangkas Subsidi",
        nameTextStyle: { fontSize: 10, color: "#59554E" },
        data: cuts.map((c) => `${c}%`),
        axisLabel: { fontSize: 10, color: "#121212" },
      },
      visualMap: {
        min: 0,
        max: isSub ? 4.5 : 8,
        calculable: false,
        orient: "horizontal",
        left: "center",
        bottom: 0,
        itemHeight: 120,
        textStyle: { fontSize: 10, color: "#59554E" },
        inRange: {
          color: ["#146C43", "#B8DFC9", "#FAF8F5", "#F4D3CE", "#C73E3A"],
        },
      },
      series: [
        {
          name: "Matriks APBN & Inflasi",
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
  }, [icpSweep, icpMetric]);

  // Tab 2 Heatmap 2: BLT Recycling Share × Targeting Accuracy
  const bltHeatmapOption = useMemo<echarts.EChartsCoreOption>(() => {
    const shares = [0, 15, 30, 45, 60, 75];
    const accuracies = [35, 50, 65, 78, 88, 95];
    const isB40 = bltMetric === "bottom40";

    const data = bltSweep.map((cell) => [
      shares.indexOf(cell.bltRecyclingSharePct),
      accuracies.indexOf(cell.bltTargetingAccuracyPct),
      isB40 ? cell.bottom40NetWelfarePct : cell.netFiscalSavingPctGdp,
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
          return `Alokasi BLT <b>${shares[xi]}%</b> · Akurasi DTKS <b>${accuracies[yi]}%</b><br/>${
            isB40 ? "Kesejahteraan Bersih Q1–Q2" : "Penghematan Fiskal Bersih"
          }: <b>${v >= 0 ? "+" : ""}${v.toFixed(2)}${isB40 ? "% pndpt" : "% PDB"}</b>`;
        },
      },
      grid: { top: 20, left: 60, right: 20, bottom: 52, containLabel: true },
      xAxis: {
        type: "category",
        name: "Porsi Penghematan untuk BLT (%)",
        nameLocation: "middle",
        nameGap: 26,
        data: shares.map((s) => `${s}%`),
        axisLabel: { fontSize: 10, color: "#121212" },
      },
      yAxis: {
        type: "category",
        name: "Akurasi DTKS",
        nameTextStyle: { fontSize: 10, color: "#59554E" },
        data: accuracies.map((a) => `${a}%`),
        axisLabel: { fontSize: 10, color: "#121212" },
      },
      visualMap: {
        min: isB40 ? -3.5 : -0.5,
        max: isB40 ? 6.5 : 2.5,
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
          name: "Matriks Kompensasi BLT",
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
  }, [bltSweep, bltMetric]);

  // Tab 2 Chart 3: Clean Grid Reallocation Sweep
  const cleanSweepOption = useMemo<echarts.EChartsCoreOption>(() => {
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
        name: "Realokasi Penghematan Subsidi ke EBT & Jaringan (%)",
        nameLocation: "middle",
        nameGap: 24,
        data: cleanSweep.map((p) => `${p.cleanGridReallocationPct}%`),
        axisLabel: { fontSize: 10, color: "#59554E" },
      },
      yAxis: [
        {
          type: "value",
          name: "Porsi EBT 2040 & Skor Trilema",
          nameTextStyle: { fontSize: 10, color: "#146C43" },
          min: 20,
          max: 100,
          splitLine: { lineStyle: { color: "#EDE9E0" } },
          axisLabel: { fontSize: 10, color: "#59554E" },
        },
        {
          type: "value",
          name: "Intensitas Karbon 2040",
          nameTextStyle: { fontSize: 10, color: "#E3120B" },
          min: 20,
          max: 100,
          splitLine: { show: false },
          axisLabel: { fontSize: 10, color: "#59554E" },
        },
      ],
      series: [
        {
          name: "Porsi Listrik EBT 2040 (%)",
          type: "line",
          smooth: true,
          symbolSize: 6,
          data: cleanSweep.map((p) => p.cleanGrid2040Pct),
          lineStyle: { color: "#146C43", width: 2.5 },
          itemStyle: { color: "#146C43" },
        },
        {
          name: "Skor Trilema Energi (0–100)",
          type: "line",
          smooth: true,
          symbolSize: 6,
          data: cleanSweep.map((p) => p.trilemmaScore),
          lineStyle: { color: "#006BA2", width: 2.2 },
          itemStyle: { color: "#006BA2" },
        },
        {
          name: "Intensitas Karbon 2040 (Indeks)",
          type: "line",
          yAxisIndex: 1,
          smooth: true,
          symbolSize: 5,
          data: cleanSweep.map((p) => p.carbonIntensity2040Idx),
          lineStyle: { color: "#E3120B", width: 2, type: "dashed" },
          itemStyle: { color: "#E3120B" },
        },
      ],
    };
  }, [cleanSweep]);

  // Tab 3 Chart: Cross-Country Reform Comparison
  const globalChartOption = useMemo<echarts.EChartsCoreOption>(() => {
    const labels = globalBenchmarks.map((b) => b.cs.shortLabel);
    const isSubQ40 = globalMode === "subsidy_q40";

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
      yAxis: isSubQ40
        ? [
            {
              type: "value",
              name: "Subsidi APBN (% PDB)",
              nameTextStyle: { fontSize: 10, color: "#E3120B" },
              splitLine: { lineStyle: { color: "#EDE9E0" } },
              axisLabel: { fontSize: 10, color: "#59554E" },
            },
            {
              type: "value",
              name: "Kesejahteraan Q1–Q2 (%)",
              nameTextStyle: { fontSize: 10, color: "#146C43" },
              splitLine: { show: false },
              axisLabel: { fontSize: 10, color: "#59554E" },
            },
          ]
        : [
            {
              type: "value",
              name: "Porsi EBT 2040 (%)",
              nameTextStyle: { fontSize: 10, color: "#146C43" },
              min: 0,
              max: 90,
              splitLine: { lineStyle: { color: "#EDE9E0" } },
              axisLabel: { fontSize: 10, color: "#59554E" },
            },
            {
              type: "value",
              name: "Tambahan Inflasi IHK (%)",
              nameTextStyle: { fontSize: 10, color: "#B45309" },
              splitLine: { show: false },
              axisLabel: { fontSize: 10, color: "#59554E" },
            },
          ],
      series: isSubQ40
        ? [
            {
              name: "Beban Subsidi Pasca Reformasi (% PDB)",
              type: "bar",
              barMaxWidth: 28,
              data: globalBenchmarks.map((b) => b.sim.reformedSubsidyPctGdp),
              itemStyle: { color: "#E3120B" },
            },
            {
              name: "Kesejahteraan Bersih 40% Terbawah (%)",
              type: "line",
              yAxisIndex: 1,
              symbolSize: 8,
              data: globalBenchmarks.map((b) => b.sim.bottom40NetWelfarePct),
              lineStyle: { color: "#146C43", width: 2.3 },
              itemStyle: { color: "#146C43" },
            },
          ]
        : [
            {
              name: "Porsi Pembangkit EBT 2040 (%)",
              type: "bar",
              barMaxWidth: 28,
              data: globalBenchmarks.map((b) => b.sim.cleanGrid2040Pct),
              itemStyle: { color: "#146C43" },
            },
            {
              name: "Lonjakan Inflasi Penyesuaian (%)",
              type: "line",
              yAxisIndex: 1,
              symbolSize: 8,
              data: globalBenchmarks.map((b) => b.sim.peakCpiInflationAddPct),
              lineStyle: { color: "#B45309", width: 2.3 },
              itemStyle: { color: "#B45309" },
            },
          ],
    };
  }, [globalBenchmarks, globalMode]);

  return (
    <section
      id="energy-subsidy-simulator"
      className="scroll-mt-28 rounded-md border border-[#D6D1C7] bg-[#FFFFFF] p-5 md:p-6 space-y-5"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#EDE9E0] pb-4">
        <div className="space-y-1 max-w-3xl">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#59554E]">
            <span>Pertumbuhan &amp; Data</span>
            <span aria-hidden="true">·</span>
            <span>APBN, Insiden Kuintil &amp; Trilema Energi</span>
            <span aria-hidden="true">·</span>
            <span>{activeCase.periodLabel}</span>
          </div>
          <h2 className="font-serif text-xl md:text-2xl font-bold text-[#121212] text-balance">
            Simulator Ekonomi Energi &amp; Reformasi Subsidi BBM
          </h2>
          <p className="text-sm text-[#59554E] leading-relaxed">
            Bandingkan beban fiskal subsidi energi terhadap guncangan ICP dan kurs,
            ketimpangan manfaat antar-kuintil (Q1–Q5) antara subsidi harga vs BLT tepat
            sasaran, serta realokasi anggaran menuju transisi listrik EBT 2040.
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
          aria-label="Tampilan Simulator Ekonomi Energi dan Subsidi BBM"
          className="flex items-center gap-1 overflow-x-auto rounded-md border border-[#EDE9E0] bg-[#FAF8F5] p-1"
        >
          {(
            [
              { id: "energy", label: "Subsidi & Insiden Kuintil", icon: Activity },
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
          {ENERGY_CASE_STUDIES.map((cs) => {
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
          title="Beban Subsidi APBN"
          value={`${result.reformedSubsidyPctGdp.toFixed(2)}% PDB`}
          deltaText={`Awal ${result.baselineSubsidyPctGdp.toFixed(2)}% · Sens. ICP +$10: +${result.icpSensitivityPer10UsdPctGdp.toFixed(2)}%`}
          deltaTone={
            result.reformedSubsidyPctGdp <= 1.2
              ? "positive"
              : result.reformedSubsidyPctGdp <= 2.4
              ? "neutral"
              : "negative"
          }
          meta={[`ICP $${params.icpOilPriceUsd}/bbl · Kurs +${params.fxDepreciationPct}%`]}
        />
        <KpiCard
          title="Penghematan Fiskal Bersih"
          value={`${result.netFiscalSavingPctGdp >= 0 ? "+" : ""}${result.netFiscalSavingPctGdp.toFixed(2)}% PDB`}
          deltaText={`BLT ${result.bltOutlayPctGdp.toFixed(2)}% · EBT ${result.cleanInvestPctGdp.toFixed(2)}%`}
          deltaTone={result.netFiscalSavingPctGdp >= 0.4 ? "positive" : "neutral"}
          meta={[`Penghematan bruto: ${result.grossFiscalSavingPctGdp.toFixed(2)}% PDB`]}
        />
        <KpiCard
          title="Kesejahteraan 40% Terbawah"
          value={`${result.bottom40NetWelfarePct >= 0 ? "+" : ""}${result.bottom40NetWelfarePct.toFixed(2)}%`}
          deltaText={`Q5 (20% Terkaya): ${result.top20NetWelfarePct >= 0 ? "+" : ""}${result.top20NetWelfarePct.toFixed(2)}%`}
          deltaTone={
            result.bottom40NetWelfarePct >= 0
              ? "positive"
              : result.bottom40NetWelfarePct >= -1.2
              ? "neutral"
              : "negative"
          }
          meta={[`Akurasi DTKS: ${params.bltTargetingAccuracyPct}%`]}
        />
        <KpiCard
          title="Inflasi IHK & Trilema 2040"
          value={`${result.trilemmaScore.toFixed(0)}/100`}
          deltaText={`Status: ${result.policyStatus}`}
          deltaTone={policyTone(result.policyStatus)}
          meta={[`Inflasi +${result.peakCpiInflationAddPct.toFixed(1)}% · EBT ${result.cleanGrid2040Pct.toFixed(0)}%`]}
        />
      </div>

      {/* TAB 1: ENERGY & QUINTILE INCIDENCE */}
      {activeTab === "energy" && (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-12 items-start">
          <div className="xl:col-span-8 space-y-4">
            <ChartContainer
              title={`Insiden Subsidi BBM vs Kompensasi BLT per Kuintil (Q1–Q5) — ${activeCase.shortLabel}`}
              subtitle="Membuktikan bahwa subsidi harga BBM jauh lebih banyak dinikmati Q4–Q5, sedangkan BLT melindungi Q1–Q2"
              option={quintileChartOption}
              height={295}
            />
            <ChartContainer
              title="Lintasan Fiskal APBN, Redaman Inflasi IHK & Transisi Listrik EBT (2025–2040)"
              subtitle="Realokasi penghematan subsidi mempercepat dekarbonisasi jaringan listrik seiring meredanya inflasi penyesuaian harga"
              option={transitionChartOption}
              height={280}
            />

            {/* Diagnostic & Save Scenario */}
            <div className="rounded-md border border-[#EDE9E0] bg-[#FAF8F5] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-[#121212]">
                  Diagnosis Fiskal, Keadilan Distribusi &amp; Transisi Energi
                </span>
                <span
                  className="font-semibold"
                  style={{ color: policyColor(result.policyStatus) }}
                >
                  {result.policyStatus} · Trilema {result.trilemmaScore.toFixed(0)}/100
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
                  placeholder="Nama skenario subsidi energi (maks. 6 tersimpan)..."
                  aria-label="Nama skenario energi dan subsidi BBM"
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
                {ENERGY_PRESETS.map((preset) => (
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

            {/* Group 1: Global Oil & Macro Pressure */}
            <div className="space-y-2.5 border-b border-[#E6E2DA] pb-3">
              <div className="text-xs font-semibold text-[#121212]">
                1. Harga Minyak Dunia &amp; Kurs
              </div>
              <SliderControl
                id="en-icp"
                label="Harga Minyak Mentah (ICP)"
                valueDisplay={`$${params.icpOilPriceUsd}/bbl`}
                min={45}
                max={140}
                step={5}
                value={params.icpOilPriceUsd}
                onChange={(v) => setParams((p) => ({ ...p, icpOilPriceUsd: v }))}
              />
              <SliderControl
                id="en-fx"
                label="Tekanan Depresiasi Kurs"
                valueDisplay={`${params.fxDepreciationPct >= 0 ? "+" : ""}${params.fxDepreciationPct}%`}
                min={-10}
                max={30}
                step={1}
                value={params.fxDepreciationPct}
                onChange={(v) =>
                  setParams((p) => ({ ...p, fxDepreciationPct: v }))
                }
              />
              <SliderControl
                id="en-pass"
                label="Pass-Through ke Inflasi IHK"
                valueDisplay={`${params.cpiPassThrough.toFixed(2)}`}
                min={15}
                max={85}
                step={5}
                value={Math.round(params.cpiPassThrough * 100)}
                onChange={(v) => setParams((p) => ({ ...p, cpiPassThrough: v / 100 }))}
              />
            </div>

            {/* Group 2: Fuel Subsidy Reform & BLT */}
            <div className="space-y-2.5 border-b border-[#E6E2DA] pb-3">
              <div className="text-xs font-semibold text-[#121212]">
                2. Reformasi BBM &amp; Kompensasi BLT
              </div>
              <SliderControl
                id="en-cut"
                label="Pemangkasan Subsidi Harga BBM"
                valueDisplay={`${params.subsidyCutPct}%`}
                min={0}
                max={100}
                step={5}
                value={params.subsidyCutPct}
                onChange={(v) => setParams((p) => ({ ...p, subsidyCutPct: v }))}
              />
              <SliderControl
                id="en-blt"
                label="Porsi Penghematan untuk BLT"
                valueDisplay={`${params.bltRecyclingSharePct}%`}
                min={0}
                max={80}
                step={5}
                value={params.bltRecyclingSharePct}
                onChange={(v) =>
                  setParams((p) => ({ ...p, bltRecyclingSharePct: v }))
                }
              />
              <SliderControl
                id="en-acc"
                label="Akurasi Data Penerima (DTKS)"
                valueDisplay={`${params.bltTargetingAccuracyPct}%`}
                min={30}
                max={95}
                step={5}
                value={params.bltTargetingAccuracyPct}
                onChange={(v) =>
                  setParams((p) => ({ ...p, bltTargetingAccuracyPct: v }))
                }
              />
            </div>

            {/* Group 3: Electricity & Clean Transition */}
            <div className="space-y-2.5">
              <div className="text-xs font-semibold text-[#121212]">
                3. Transisi Listrik &amp; Substitusi
              </div>
              <SliderControl
                id="en-grid"
                label="Realokasi ke EBT & Jaringan"
                valueDisplay={`${params.cleanGridReallocationPct}%`}
                min={0}
                max={60}
                step={5}
                value={params.cleanGridReallocationPct}
                onChange={(v) =>
                  setParams((p) => ({ ...p, cleanGridReallocationPct: v }))
                }
              />
              <SliderControl
                id="en-elec"
                label="Subsidi Tarif Listrik"
                valueDisplay={`${params.electricitySubsidyPct}%`}
                min={0}
                max={50}
                step={2}
                value={params.electricitySubsidyPct}
                onChange={(v) =>
                  setParams((p) => ({ ...p, electricitySubsidyPct: v }))
                }
              />
              <SliderControl
                id="en-elast"
                label="Elastisitas Permintaan BBM"
                valueDisplay={`${params.fuelDemandElasticity.toFixed(2)}`}
                min={10}
                max={65}
                step={5}
                value={Math.round(params.fuelDemandElasticity * 100)}
                onChange={(v) =>
                  setParams((p) => ({ ...p, fuelDemandElasticity: v / 100 }))
                }
              />
              <SliderControl
                id="en-learn"
                label="Penurunan Biaya EBT/Baterai"
                valueDisplay={`${params.cleanTechLearningPct.toFixed(1)}%/thn`}
                min={10}
                max={80}
                step={5}
                value={Math.round(params.cleanTechLearningPct * 10)}
                onChange={(v) =>
                  setParams((p) => ({ ...p, cleanTechLearningPct: v / 10 }))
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
                  Matriks 1: Harga Minyak ICP × Pemangkasan Subsidi
                </span>
                <div className="inline-flex rounded border border-[#D6D1C7] bg-[#FAF8F5] p-0.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setIcpMetric("subsidy")}
                    className={`rounded px-2 py-0.5 whitespace-nowrap ${
                      icpMetric === "subsidy"
                        ? "bg-[#121212] text-white"
                        : "text-[#59554E]"
                    }`}
                  >
                    Subsidi APBN
                  </button>
                  <button
                    type="button"
                    onClick={() => setIcpMetric("cpi")}
                    className={`rounded px-2 py-0.5 whitespace-nowrap ${
                      icpMetric === "cpi"
                        ? "bg-[#121212] text-white"
                        : "text-[#59554E]"
                    }`}
                  >
                    Inflasi IHK
                  </button>
                </div>
              </div>
              <ChartContainer
                title="Trade-Off Risiko Fiskal vs Lonjakan Inflasi"
                subtitle="Menahan harga BBM saat ICP di atas $100 menekan APBN, sementara pemangkasan penuh menaikkan IHK"
                option={icpHeatmapOption}
                height={300}
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#121212]">
                  Matriks 2: Porsi BLT × Akurasi DTKS
                </span>
                <div className="inline-flex rounded border border-[#D6D1C7] bg-[#FAF8F5] p-0.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setBltMetric("bottom40")}
                    className={`rounded px-2 py-0.5 whitespace-nowrap ${
                      bltMetric === "bottom40"
                        ? "bg-[#121212] text-white"
                        : "text-[#59554E]"
                    }`}
                  >
                    Kesejahteraan Q1–2
                  </button>
                  <button
                    type="button"
                    onClick={() => setBltMetric("fiscal")}
                    className={`rounded px-2 py-0.5 whitespace-nowrap ${
                      bltMetric === "fiscal"
                        ? "bg-[#121212] text-white"
                        : "text-[#59554E]"
                    }`}
                  >
                    Fiskal Bersih
                  </button>
                </div>
              </div>
              <ChartContainer
                title="Ambang Proteksi Kelompok 40% Terbawah"
                subtitle="Akurasi basis data penerima memperbesar dampak positif BLT bagi keluarga miskin dengan biaya fiskal lebih hemat"
                option={bltHeatmapOption}
                height={300}
              />
            </div>
          </div>

          <ChartContainer
            title="Dampak Realokasi Penghematan Subsidi ke Infrastruktur EBT & Jaringan Pintar (0%–60%)"
            subtitle="Mendorong porsi pembangkit bersih 2040 dan menurunkan intensitas karbon tanpa mengorbankan keadilan sosial"
            option={cleanSweepOption}
            height={260}
          />

          <div className="overflow-x-auto rounded-md border border-[#EDE9E0]">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#FAF8F5] text-[#59554E] border-b border-[#EDE9E0]">
                <tr>
                  <th className="px-3.5 py-2.5 font-medium">Realokasi ke EBT</th>
                  <th className="px-3.5 py-2.5 font-medium text-right">Porsi EBT 2040</th>
                  <th className="px-3.5 py-2.5 font-medium text-right">Intensitas Karbon</th>
                  <th className="px-3.5 py-2.5 font-medium text-right">Fiskal Bersih</th>
                  <th className="px-3.5 py-2.5 font-medium text-right">Skor Trilema</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDE9E0] font-mono tabular-nums">
                {cleanSweep.map((row) => (
                  <tr key={row.cleanGridReallocationPct} className="hover:bg-[#FAF8F5]/70">
                    <td className="px-3.5 py-2 text-[#121212] font-medium">
                      {row.cleanGridReallocationPct}%
                    </td>
                    <td className="px-3.5 py-2 text-right text-[#146C43]">
                      {row.cleanGrid2040Pct.toFixed(1)}%
                    </td>
                    <td className="px-3.5 py-2 text-right text-[#E3120B]">
                      {row.carbonIntensity2040Idx.toFixed(1)} idx
                    </td>
                    <td className="px-3.5 py-2 text-right text-[#006BA2]">
                      {row.netFiscalSavingPctGdp >= 0 ? "+" : ""}
                      {row.netFiscalSavingPctGdp.toFixed(2)}% PDB
                    </td>
                    <td className="px-3.5 py-2 text-right text-[#121212] font-semibold">
                      {row.trilemmaScore.toFixed(0)}/100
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
              Perbandingan Reformasi Subsidi &amp; Transisi Energi Indonesia vs Global
            </span>
            <div className="inline-flex rounded border border-[#D6D1C7] bg-[#FAF8F5] p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setGlobalMode("subsidy_q40")}
                className={`rounded px-3 py-1 whitespace-nowrap ${
                  globalMode === "subsidy_q40"
                    ? "bg-[#121212] text-white"
                    : "text-[#59554E]"
                }`}
              >
                APBN &amp; Q1–Q2
              </button>
              <button
                type="button"
                onClick={() => setGlobalMode("ebt_cpi")}
                className={`rounded px-3 py-1 whitespace-nowrap ${
                  globalMode === "ebt_cpi"
                    ? "bg-[#121212] text-white"
                    : "text-[#59554E]"
                }`}
              >
                EBT 2040 &amp; Inflasi
              </button>
            </div>
          </div>

          <ChartContainer
            title={
              globalMode === "subsidy_q40"
                ? "Beban Subsidi APBN vs Dampak Kesejahteraan 40% Terbawah"
                : "Transisi Pembangkit EBT 2040 vs Tekanan Inflasi Penyesuaian"
            }
            subtitle="Membandingkan strategi reformasi Indonesia (BBM+BLT & JETP) terhadap India DBTL, Mesir, Tiongkok/Vietnam, dan Krisis Gas Eropa"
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
                      style={{ color: policyColor(sim.policyStatus) }}
                    >
                      {sim.policyStatus}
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
                      <div className="text-[#59554E] font-sans">Subsidi</div>
                      <div className="font-semibold text-[#E3120B]">
                        {sim.reformedSubsidyPctGdp.toFixed(1)}%
                      </div>
                    </div>
                    <div>
                      <div className="text-[#59554E] font-sans">Q1–Q2</div>
                      <div
                        className="font-semibold"
                        style={{
                          color: sim.bottom40NetWelfarePct >= 0 ? "#146C43" : "#B45309",
                        }}
                      >
                        {sim.bottom40NetWelfarePct >= 0 ? "+" : ""}
                        {sim.bottom40NetWelfarePct.toFixed(1)}%
                      </div>
                    </div>
                    <div>
                      <div className="text-[#59554E] font-sans">EBT 2040</div>
                      <div className="font-semibold text-[#006BA2]">
                        {sim.cleanGrid2040Pct.toFixed(0)}%
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleLoadCase(cs)}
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
              Simpan hingga 6 konfigurasi kebijakan subsidi energi dan BLT untuk
              membandingkan ruang fiskal APBN, dampak ke 40% terbawah, dan transisi EBT.
            </p>
            {savedScenarios.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setSavedScenarios(clearEnergyScenarios());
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
                Atur harga ICP, pemangkasan subsidi, dan kompensasi BLT pada tab Subsidi
                &amp; Insiden Kuintil lalu beri nama dan klik Simpan Skenario.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-md border border-[#EDE9E0]">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#FAF8F5] text-[#59554E] border-b border-[#EDE9E0]">
                  <tr>
                    <th className="px-3.5 py-2.5 font-medium">Nama Skenario</th>
                    <th className="px-3.5 py-2.5 font-medium">Kasus &amp; Pengaturan</th>
                    <th className="px-3.5 py-2.5 font-medium text-right">Subsidi APBN</th>
                    <th className="px-3.5 py-2.5 font-medium text-right">Hemat Bersih</th>
                    <th className="px-3.5 py-2.5 font-medium text-right">Q1–Q2</th>
                    <th className="px-3.5 py-2.5 font-medium text-right">EBT 2040</th>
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
                        {sc.episodeLabel} · ICP ${sc.params.icpOilPriceUsd} · Pangkas{" "}
                        {sc.params.subsidyCutPct}% · BLT {sc.params.bltRecyclingSharePct}%
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-[#E3120B]">
                        {sc.reformedSubsidyPctGdp.toFixed(2)}%
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-[#006BA2]">
                        {sc.netFiscalSavingPctGdp >= 0 ? "+" : ""}
                        {sc.netFiscalSavingPctGdp.toFixed(2)}%
                      </td>
                      <td
                        className="px-3.5 py-2.5 text-right font-mono tabular-nums"
                        style={{
                          color: sc.bottom40NetWelfarePct >= 0 ? "#146C43" : "#B45309",
                        }}
                      >
                        {sc.bottom40NetWelfarePct >= 0 ? "+" : ""}
                        {sc.bottom40NetWelfarePct.toFixed(2)}%
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-[#146C43]">
                        {sc.cleanGrid2040Pct.toFixed(0)}%
                      </td>
                      <td
                        className="px-3.5 py-2.5 text-right font-semibold"
                        style={{ color: policyColor(sc.policyStatus) }}
                      >
                        {sc.policyStatus}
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
                              setSavedScenarios(deleteEnergyScenario(sc.id))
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
