import { useMemo, useState } from "react";
import * as echarts from "echarts";
import {
  ArrowRight,
  BarChart3,
  ChevronDown,
  ChevronUp,
  Compass,
  RotateCcw,
  Save,
  Trash2,
  TrendingUp,
} from "lucide-react";
import { ChartContainer, TERMINAL_CHART_BASE } from "./ChartContainer";
import { KpiCard } from "./UiPrimitives";
import {
  COUNTRY_INCOME_TRAJECTORIES,
  INCOME_THRESHOLDS_PPP,
  SOLOW_PRESETS,
  SavedSolowScenario,
  SolowParams,
  buildSolowCurves,
  clearSolowScenarios,
  computeSolowSteadyState,
  deleteSolowScenario,
  loadSavedSolowScenarios,
  saveSolowScenario,
  simulateSolowTransition,
} from "../engines/solowGrowthEngine";

type SolowTab = "diagram" | "trap" | "accounting";

function fmtUsdPpp(n: number): string {
  return `$${Math.round(n).toLocaleString("id-ID")}`;
}

function fmtSignedPct(n: number): string {
  const sign = n > 0 ? "+" : "";
  return `${sign}${n.toFixed(2)}%`;
}

export function SolowGrowthSimulator() {
  const defaultPreset = SOLOW_PRESETS[0];
  const [activeTab, setActiveTab] = useState<SolowTab>("diagram");
  const [selectedPresetId, setSelectedPresetId] = useState<string>(defaultPreset.id);
  const [params, setParams] = useState<SolowParams>({ ...defaultPreset.params });
  const [showFormulas, setShowFormulas] = useState<boolean>(false);

  // Country trajectory toggles for Tab 2
  const [activePeers, setActivePeers] = useState<string[]>(["kor", "mys", "tha", "vnm"]);

  // Saved scenarios in localStorage
  const [savedScenarios, setSavedScenarios] = useState<SavedSolowScenario[]>(() =>
    loadSavedSolowScenarios()
  );
  const [scenarioName, setScenarioName] = useState<string>("");
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const activePreset = SOLOW_PRESETS.find((p) => p.id === selectedPresetId) ?? defaultPreset;

  const ss = useMemo(() => computeSolowSteadyState(params), [params]);
  const curves = useMemo(() => buildSolowCurves(params), [params]);
  const transition = useMemo(() => simulateSolowTransition(params, 2025, 2045), [params]);

  const gdp2045 = transition.series[transition.series.length - 1]?.gdpPerCapitaPpp ?? params.initialGdpPerCapitaPpp;

  const applyPreset = (presetId: string, jumpToDiagram = false) => {
    const preset = SOLOW_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setSelectedPresetId(preset.id);
    setParams({ ...preset.params });
    if (jumpToDiagram) setActiveTab("diagram");
    setStatusNotice(`Strategi "${preset.shortLabel}" dimuat.`);
  };

  const togglePeer = (code: string) => {
    setActivePeers((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]
    );
  };

  const handleSaveScenario = () => {
    const label = scenarioName.trim() || `${activePreset.shortLabel} (TFP ${(params.tfpGrowth * 100).toFixed(1)}%)`;
    const next = saveSolowScenario(label, params, ss, gdp2045, transition.exitYear);
    setSavedScenarios(next);
    setScenarioName("");
    setStatusNotice(`Skenario "${label}" tersimpan di browser.`);
  };

  const handleLoadScenario = (sc: SavedSolowScenario) => {
    setParams({ ...sc.params });
    setActiveTab("trap");
    setStatusNotice(`Skenario "${sc.name}" dimuat ke proyeksi 2045.`);
  };

  const handleReset = () => {
    setParams({ ...activePreset.params });
    setStatusNotice("Parameter dikembalikan ke nilai awal preset.");
  };

  // Tab 1 ECharts option: Solow-Swan Steady-State & Golden Rule
  const solowChartOption = useMemo<echarts.EChartsCoreOption>(() => {
    return {
      ...TERMINAL_CHART_BASE,
      legend: {
        top: 0,
        textStyle: { fontSize: 10, color: "#4A4640" },
      },
      grid: { top: 40, left: 52, right: 24, bottom: 44, containLabel: true },
      tooltip: {
        trigger: "axis",
        backgroundColor: "#FFFFFF",
        borderColor: "#121212",
        borderWidth: 1,
        textStyle: { color: "#121212", fontSize: 11 },
      },
      xAxis: {
        type: "value",
        name: "Modal per Pekerja Efektif (k)",
        nameLocation: "middle",
        nameGap: 26,
        min: 0,
        max: curves.maxK,
        axisLabel: { fontSize: 10, color: "#59554E" },
        splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
      },
      yAxis: {
        type: "value",
        name: "Output / Investasi (y)",
        min: 0,
        max: curves.maxY,
        axisLabel: { fontSize: 10, color: "#59554E" },
        splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
      },
      series: [
        {
          name: "Output (y = k^α)",
          type: "line",
          showSymbol: false,
          data: curves.outputCurve,
          lineStyle: { color: "#146C43", width: 2.5 },
        },
        {
          name: `Investasi (s·y, s=${Math.round(params.savingsRate * 100)}%)`,
          type: "line",
          showSymbol: false,
          data: curves.investmentCurve,
          lineStyle: { color: "#006BA2", width: 2.5 },
          areaStyle: { color: "rgba(0, 107, 162, 0.08)" },
        },
        {
          name: "Penyusutan (n+g+δ)·k",
          type: "line",
          showSymbol: false,
          data: curves.depreciationCurve,
          lineStyle: { color: "#E3120B", width: 2, type: "dashed" },
        },
        {
          name: "Steady-State (k*)",
          type: "scatter",
          symbolSize: 12,
          z: 8,
          itemStyle: { color: "#121212", borderColor: "#FFFFFF", borderWidth: 2 },
          data: [[ss.kStar, ss.iStar]],
          markLine: {
            silent: true,
            symbol: "none",
            lineStyle: { color: "#121212", type: "dotted", width: 1.5 },
            label: {
              formatter: `k*=${ss.kStar.toFixed(1)}`,
              position: "insideEndTop",
              fontSize: 10,
              fontFamily: "IBM Plex Mono, monospace",
              color: "#121212",
            },
            data: [{ xAxis: ss.kStar }],
          },
        },
        {
          name: "Golden Rule (k_gold)",
          type: "scatter",
          symbol: "diamond",
          symbolSize: 12,
          z: 8,
          itemStyle: { color: "#B45309", borderColor: "#FFFFFF", borderWidth: 2 },
          data: [[ss.kGold, ss.yGold]],
          markLine: {
            silent: true,
            symbol: "none",
            lineStyle: { color: "#B45309", type: "dotted", width: 1.2 },
            label: {
              formatter: `k_gold=${ss.kGold.toFixed(1)}`,
              position: "insideStartTop",
              fontSize: 10,
              fontFamily: "IBM Plex Mono, monospace",
              color: "#B45309",
            },
            data: [{ xAxis: ss.kGold }],
          },
        },
      ],
    };
  }, [curves, params.savingsRate, ss]);

  // Tab 2 ECharts option: Middle-Income Trap Trajectories (1960-2045)
  const trapChartOption = useMemo<echarts.EChartsCoreOption>(() => {
    const idnHist = COUNTRY_INCOME_TRAJECTORIES.find((c) => c.code === "idn_hist")!;
    const peerSeries = COUNTRY_INCOME_TRAJECTORIES.filter(
      (c) => c.code !== "idn_hist" && activePeers.includes(c.code)
    ).map((c) => ({
      name: c.name,
      type: "line",
      smooth: true,
      showSymbol: false,
      data: c.points,
      lineStyle: { color: c.color, width: 1.8, opacity: 0.85 },
      itemStyle: { color: c.color },
    }));

    const projPoints: Array<[number, number]> = transition.series.map((pt) => [
      pt.year,
      pt.gdpPerCapitaPpp,
    ]);

    return {
      ...TERMINAL_CHART_BASE,
      legend: {
        top: 0,
        textStyle: { fontSize: 10, color: "#4A4640" },
      },
      grid: { top: 44, left: 60, right: 24, bottom: 42, containLabel: true },
      tooltip: {
        trigger: "item",
        backgroundColor: "#FFFFFF",
        borderColor: "#121212",
        borderWidth: 1,
        textStyle: { color: "#121212", fontSize: 11 },
        formatter: (info: any) => {
          if (Array.isArray(info.value)) {
            return `<strong>${info.seriesName}</strong><br/>Tahun: ${info.value[0]}<br/>PDB/Kapita PPP: ${fmtUsdPpp(info.value[1])}`;
          }
          return info.seriesName;
        },
      },
      xAxis: {
        type: "value",
        name: "Tahun",
        nameLocation: "middle",
        nameGap: 24,
        min: 1960,
        max: 2045,
        interval: 15,
        axisLabel: {
          fontSize: 10,
          color: "#59554E",
          formatter: (val: number) => String(Math.round(val)),
        },
        splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
      },
      yAxis: {
        type: "value",
        name: "PDB per Kapita (PPP USD)",
        min: 0,
        max: Math.max(54000, Math.ceil(gdp2045 / 10000) * 10000 + 4000),
        axisLabel: {
          fontSize: 10,
          color: "#59554E",
          formatter: (val: number) => `$${Math.round(val / 1000)}k`,
        },
        splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
      },
      series: [
        ...peerSeries,
        {
          name: "Indonesia (Historis)",
          type: "line",
          smooth: true,
          showSymbol: false,
          data: idnHist.points,
          lineStyle: { color: "#146C43", width: 2.8 },
          itemStyle: { color: "#146C43" },
          markLine: {
            silent: true,
            symbol: "none",
            data: [
              {
                yAxis: INCOME_THRESHOLDS_PPP.upperMiddle,
                lineStyle: { color: "#B45309", width: 1.2, type: "dotted" },
                label: {
                  formatter: "Ambang Menengah Atas ($14,5k)",
                  position: "insideStartTop",
                  fontSize: 9,
                  color: "#B45309",
                },
              },
              {
                yAxis: INCOME_THRESHOLDS_PPP.highIncome,
                lineStyle: { color: "#E3120B", width: 1.5, type: "dashed" },
                label: {
                  formatter: "Ambang Pendapatan Tinggi ($34k)",
                  position: "insideStartTop",
                  fontSize: 9,
                  color: "#E3120B",
                },
              },
            ],
          },
        },
        {
          name: "Proyeksi Indonesia (Simulasi)",
          type: "line",
          smooth: true,
          showSymbol: true,
          symbolSize: 4,
          data: projPoints,
          lineStyle: { color: "#E3120B", width: 3, type: "dashed" },
          itemStyle: { color: "#E3120B" },
          z: 9,
        },
      ],
    };
  }, [activePeers, transition.series, gdp2045]);

  // Tab 3 ECharts option: Growth Accounting Stacked Bar Comparison
  const accountingChartOption = useMemo<echarts.EChartsCoreOption>(() => {
    const items = [
      { label: "Simulasi Aktif", ss },
      ...SOLOW_PRESETS.slice(0, 4).map((p) => ({
        label: p.shortLabel,
        ss: computeSolowSteadyState(p.params),
      })),
    ];

    return {
      ...TERMINAL_CHART_BASE,
      legend: {
        top: 0,
        textStyle: { fontSize: 10, color: "#4A4640" },
      },
      grid: { top: 38, left: 48, right: 20, bottom: 32, containLabel: true },
      tooltip: {
        trigger: "axis",
        axisPointer: { type: "shadow" },
        backgroundColor: "#FFFFFF",
        borderColor: "#121212",
        borderWidth: 1,
        textStyle: { color: "#121212", fontSize: 11 },
      },
      xAxis: {
        type: "category",
        data: items.map((i) => i.label),
        axisLabel: { fontSize: 10, color: "#121212" },
      },
      yAxis: {
        type: "value",
        name: "Poin Persen (%)",
        splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
      },
      series: [
        {
          name: "Kontribusi Modal (α·gK)",
          type: "bar",
          stack: "total",
          barWidth: "52%",
          itemStyle: { color: "#006BA2" },
          data: items.map((i) => i.ss.growthAccountingInitial.capitalContribPct),
        },
        {
          name: "Tenaga Kerja ((1−α)·gL)",
          type: "bar",
          stack: "total",
          itemStyle: { color: "#146C43" },
          data: items.map((i) => i.ss.growthAccountingInitial.laborContribPct),
        },
        {
          name: "Produktivitas TFP ((1−α)·gA)",
          type: "bar",
          stack: "total",
          itemStyle: { color: "#B45309" },
          data: items.map((i) => i.ss.growthAccountingInitial.tfpContribPct),
        },
      ],
    };
  }, [ss]);

  return (
    <section
      id="solow-growth-simulator"
      className="glass-bento p-5 space-y-5"
      aria-label="Simulator Pertumbuhan Solow dan Middle-Income Trap"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E6E2DA] pb-4">
        <div className="max-w-2xl">
          <p className="text-[11px] font-medium text-[#59554E]">
            Makroekonomi Jangka Panjang · Proyeksi Indonesia 2045 & Benchmark Asia
          </p>
          <h2 className="mt-1 font-serif text-xl font-bold leading-tight text-[#121212] text-balance">
            Simulator Pertumbuhan Solow & Middle-Income Trap
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-[#59554E]">
            Pahami batas akumulasi modal, titik konsumsi optimal Golden Rule, dan peran produktivitas
            TFP untuk membawa Indonesia keluar dari jebakan kelas menengah menuju 2045.
          </p>
        </div>

        {/* Mode Tabs */}
        <div
          role="tablist"
          aria-label="Mode simulasi pertumbuhan Solow"
          className="flex flex-wrap items-center gap-1 rounded-md border border-[#D6D1C7] bg-[#FAF8F5] p-1"
        >
          {[
            { id: "diagram" as SolowTab, label: "Diagram Solow", icon: TrendingUp },
            { id: "trap" as SolowTab, label: "Jebakan 2045", icon: Compass },
            { id: "accounting" as SolowTab, label: "Akuntansi & Skenario", icon: BarChart3 },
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
                className={`flex min-h-[36px] items-center gap-1.5 whitespace-nowrap shrink-0 rounded px-3 py-1.5 text-xs font-medium transition-colors duration-150 ${
                  active
                    ? "bg-[#121212] text-white"
                    : "text-[#59554E] hover:bg-white hover:text-[#121212]"
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {statusNotice && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center justify-between gap-3 rounded-md border border-[#D6D1C7] bg-[#FAF8F5] px-3 py-2 text-xs text-[#121212]"
        >
          <span>{statusNotice}</span>
          <button
            type="button"
            onClick={() => setStatusNotice(null)}
            className="whitespace-nowrap shrink-0 text-[11px] font-medium text-[#59554E] hover:text-[#121212]"
          >
            Tutup
          </button>
        </div>
      )}

      {/* Preset Strategy Bar */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[11px] font-medium text-[#59554E]">Skenario cepat:</span>
        {SOLOW_PRESETS.map((preset) => {
          const active = preset.id === selectedPresetId;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => applyPreset(preset.id)}
              className={`whitespace-nowrap shrink-0 rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors duration-150 ${
                active
                  ? "border-[#146C43] bg-[#146C43] text-white"
                  : "border-[#D6D1C7] bg-white text-[#3F3D39] hover:border-[#121212]"
              }`}
            >
              {preset.shortLabel}
            </button>
          );
        })}
      </div>

      {/* TAB 1: SOLOW DIAGRAM & STEADY STATE */}
      {activeTab === "diagram" && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-stretch">
            <div className="lg:col-span-8 flex flex-col gap-2">
              <ChartContainer
                title={`Kurva Solow–Swan: ${activePreset.label}`}
                subtitle={`${activePreset.contextBadge} · Titik potong investasi & penyusutan menentukan k*`}
                option={solowChartOption}
                height={365}
              />
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 px-1 text-[11px] text-[#59554E]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-[#146C43]" aria-hidden="true" />
                  Output per Pekerja (y)
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-[#006BA2]" aria-hidden="true" />
                  Investasi / Tabungan (s·y)
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-[#E3120B]" aria-hidden="true" />
                  Penyusutan Efektif
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-[#B45309]" aria-hidden="true" />
                  Golden Rule (k_gold)
                </span>
              </div>
            </div>

            {/* Control Deck */}
            <div className="lg:col-span-4 flex flex-col justify-between gap-4 rounded-md border border-[#E6E2DA] bg-[#FAF8F5] p-4">
              <div className="space-y-3.5">
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <label htmlFor="solow-s-slider" className="font-medium text-[#121212]">
                      Tingkat Tabungan / Investasi (s)
                    </label>
                    <span className="font-mono-tabular font-semibold text-[#006BA2]">
                      {Math.round(params.savingsRate * 100)}%
                    </span>
                  </div>
                  <input
                    id="solow-s-slider"
                    type="range"
                    min={10}
                    max={55}
                    step={1}
                    value={Math.round(params.savingsRate * 100)}
                    onChange={(e) => setParams((p) => ({ ...p, savingsRate: Number(e.target.value) / 100 }))}
                    className="w-full accent-[#006BA2]"
                  />
                  <div className="flex justify-between font-mono-tabular text-[10px] text-[#59554E]">
                    <span>10%</span>
                    <span>Golden Rule: {Math.round(params.capitalShare * 100)}%</span>
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <label htmlFor="solow-g-slider" className="font-medium text-[#121212]">
                      Pertumbuhan TFP / Inovasi (g)
                    </label>
                    <span className="font-mono-tabular font-semibold text-[#B45309]">
                      {(params.tfpGrowth * 100).toFixed(1)}% / thn
                    </span>
                  </div>
                  <input
                    id="solow-g-slider"
                    type="range"
                    min={0.5}
                    max={5.0}
                    step={0.1}
                    value={Number((params.tfpGrowth * 100).toFixed(1))}
                    onChange={(e) => setParams((p) => ({ ...p, tfpGrowth: Number(e.target.value) / 100 }))}
                    className="w-full accent-[#B45309]"
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <label htmlFor="solow-n-slider" className="font-medium text-[#121212]">
                      Pertumbuhan Angkatan Kerja (n)
                    </label>
                    <span className="font-mono-tabular font-semibold text-[#146C43]">
                      {(params.laborGrowth * 100).toFixed(1)}% / thn
                    </span>
                  </div>
                  <input
                    id="solow-n-slider"
                    type="range"
                    min={-0.5}
                    max={3.0}
                    step={0.1}
                    value={Number((params.laborGrowth * 100).toFixed(1))}
                    onChange={(e) => setParams((p) => ({ ...p, laborGrowth: Number(e.target.value) / 100 }))}
                    className="w-full accent-[#146C43]"
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <label htmlFor="solow-delta-slider" className="font-medium text-[#121212]">
                      Depresiasi Modal (δ)
                    </label>
                    <span className="font-mono-tabular font-semibold text-[#E3120B]">
                      {(params.depreciation * 100).toFixed(1)}% / thn
                    </span>
                  </div>
                  <input
                    id="solow-delta-slider"
                    type="range"
                    min={2.0}
                    max={10.0}
                    step={0.5}
                    value={Number((params.depreciation * 100).toFixed(1))}
                    onChange={(e) => setParams((p) => ({ ...p, depreciation: Number(e.target.value) / 100 }))}
                    className="w-full accent-[#E3120B]"
                  />
                </div>

                <div className="rounded border border-[#E6E2DA] bg-white p-3 space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] font-semibold text-[#121212]">
                    <span>Intuisi Model</span>
                    <span
                      className={`font-mono-tabular ${
                        ss.isOverSaving ? "text-[#E3120B]" : "text-[#146C43]"
                      }`}
                    >
                      {ss.isOverSaving ? "Over-Saving" : "Efisien Dinamis"}
                    </span>
                  </div>
                  <p className="text-[11px] leading-relaxed text-[#3F3D39]">{ss.narrativeId}</p>
                </div>
              </div>

              <div className="space-y-2 border-t border-[#E6E2DA] pt-3">
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={scenarioName}
                    onChange={(e) => setScenarioName(e.target.value)}
                    placeholder="Nama strategi (opsional)"
                    aria-label="Nama skenario Solow yang akan disimpan"
                    className="min-w-0 flex-1 rounded border border-[#D6D1C7] bg-white px-2.5 py-1.5 text-xs text-[#121212] placeholder:text-[#787268] focus:border-[#121212] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleSaveScenario}
                    className="inline-flex min-h-[34px] shrink-0 items-center gap-1 whitespace-nowrap rounded bg-[#121212] px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#333333]"
                  >
                    <Save className="h-3.5 w-3.5" aria-hidden="true" />
                    Simpan
                  </button>
                </div>
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={handleReset}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[#59554E] hover:text-[#121212]"
                  >
                    <RotateCcw className="h-3 w-3" aria-hidden="true" />
                    Reset Preset
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowFormulas((v) => !v)}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[#006BA2] hover:underline"
                  >
                    {showFormulas ? "Sembunyikan Rumus" : "Lihat Rincian Rumus"}
                    {showFormulas ? (
                      <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <KpiCard
              title="Steady-State (k*)"
              value={ss.kStar.toFixed(1)}
              deltaText={`y* ${ss.yStar.toFixed(2)}`}
              deltaTone="neutral"
              meta={[`Paruh waktu konvergensi: ~${ss.convergenceHalfLifeYears.toFixed(0)} thn`]}
            />
            <KpiCard
              title="Konsumsi Optimal (c*)"
              value={ss.cStar.toFixed(2)}
              deltaText={ss.isOverSaving ? "Di atas Golden Rule" : "Seimbang"}
              deltaTone={ss.isOverSaving ? "negative" : "positive"}
              meta={[`Maks Golden Rule: ${ss.cGold.toFixed(2)} (s=${Math.round(ss.sGold * 100)}%)`]}
            />
            <KpiCard
              title="Proyeksi RI 2045 (PPP)"
              value={fmtUsdPpp(gdp2045)}
              deltaText={
                transition.exitYear ? `Lolos ${transition.exitYear}` : "Belum lolos"
              }
              deltaTone={transition.exitYear ? "positive" : "warning"}
              meta={[`Ambang ilustratif: ${fmtUsdPpp(INCOME_THRESHOLDS_PPP.highIncome)}`]}
            />
            <KpiCard
              title="Pertumbuhan Per Kapita"
              value={fmtSignedPct(ss.growthAccountingInitial.perCapitaGrowthPct)}
              deltaText={`Jangka panjang ${ss.steadyStatePerCapitaGrowthPct.toFixed(1)}%`}
              deltaTone="positive"
              meta={[`PDB total awal: ${fmtSignedPct(ss.growthAccountingInitial.totalGdpGrowthPct)}`]}
            />
          </div>

          {showFormulas && (
            <div className="rounded-md border border-[#D6D1C7] bg-[#FAF8F5] p-4 space-y-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#E6E2DA] pb-2">
                <h3 className="font-serif text-sm font-bold text-[#121212]">
                  Persamaan Inti Solow–Swan & Aturan Emas
                </h3>
                <span className="font-mono-tabular text-[11px] text-[#59554E]">
                  Y = K^α · (A·L)^(1−α) · Pangsa modal α = {params.capitalShare.toFixed(2)}
                </span>
              </div>
              <div className="grid grid-cols-1 gap-3 font-mono-tabular text-xs md:grid-cols-3">
                <div className="rounded border border-[#E6E2DA] bg-white p-2.5">
                  <div className="text-[10px] text-[#59554E]">Steady-State Modal Efektif</div>
                  <div className="mt-1 font-semibold text-[#121212]">
                    k* = [s / (n+g+δ)]^(1/(1−α))
                  </div>
                  <div className="mt-0.5 text-[10px] text-[#59554E]">
                    = [{params.savingsRate.toFixed(2)} / {ss.breakEvenSlope.toFixed(3)}] → {ss.kStar.toFixed(2)}
                  </div>
                </div>
                <div className="rounded border border-[#E6E2DA] bg-white p-2.5">
                  <div className="text-[10px] text-[#59554E]">Aturan Emas (Golden Rule)</div>
                  <div className="mt-1 font-semibold text-[#B45309]">
                    MPK = n + g + δ ⇒ s_gold = α
                  </div>
                  <div className="mt-0.5 text-[10px] text-[#59554E]">
                    k_gold = {ss.kGold.toFixed(2)} · c_maks = {ss.cGold.toFixed(2)}
                  </div>
                </div>
                <div className="rounded border border-[#E6E2DA] bg-white p-2.5">
                  <div className="text-[10px] text-[#59554E]">Akuntansi Pertumbuhan</div>
                  <div className="mt-1 font-semibold text-[#146C43]">
                    gY = α·gK + (1−α)·gL + (1−α)·gA
                  </div>
                  <div className="mt-0.5 text-[10px] text-[#59554E]">
                    {ss.growthAccountingInitial.capitalContribPct}% + {ss.growthAccountingInitial.laborContribPct}% + {ss.growthAccountingInitial.tfpContribPct}%
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: MIDDLE-INCOME TRAP & INDONESIA 2045 TRAJECTORY */}
      {activeTab === "trap" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-medium text-[#59554E]">Negara pembanding:</span>
            {COUNTRY_INCOME_TRAJECTORIES.filter((c) => c.code !== "idn_hist").map((c) => {
              const active = activePeers.includes(c.code);
              return (
                <button
                  key={c.code}
                  type="button"
                  onClick={() => togglePeer(c.code)}
                  className={`whitespace-nowrap shrink-0 rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                    active
                      ? "border-[#121212] bg-[#121212] text-white"
                      : "border-[#D6D1C7] bg-white text-[#59554E] hover:border-[#121212]"
                  }`}
                >
                  {c.shortName}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-stretch">
            <div className="lg:col-span-8">
              <ChartContainer
                title="Lintasan PDB per Kapita (PPP): 1960–2045"
                subtitle="Perbandingan ilustratif terkalibrasi terhadap ambang kelas pendapatan menengah atas & tinggi"
                option={trapChartOption}
                height={375}
              />
            </div>

            <div className="lg:col-span-4 flex flex-col justify-between gap-4 rounded-md border border-[#E6E2DA] bg-[#FAF8F5] p-4">
              <div className="space-y-4">
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <label htmlFor="trap-tfp-slider" className="font-medium text-[#121212]">
                      Target Pertumbuhan TFP (g)
                    </label>
                    <span className="font-mono-tabular font-semibold text-[#B45309]">
                      {(params.tfpGrowth * 100).toFixed(1)}% / thn
                    </span>
                  </div>
                  <input
                    id="trap-tfp-slider"
                    type="range"
                    min={0.5}
                    max={5.0}
                    step={0.1}
                    value={Number((params.tfpGrowth * 100).toFixed(1))}
                    onChange={(e) => setParams((p) => ({ ...p, tfpGrowth: Number(e.target.value) / 100 }))}
                    className="w-full accent-[#B45309]"
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <label htmlFor="trap-s-slider" className="font-medium text-[#121212]">
                      Tingkat Investasi / Tabungan (s)
                    </label>
                    <span className="font-mono-tabular font-semibold text-[#006BA2]">
                      {Math.round(params.savingsRate * 100)}%
                    </span>
                  </div>
                  <input
                    id="trap-s-slider"
                    type="range"
                    min={15}
                    max={50}
                    step={1}
                    value={Math.round(params.savingsRate * 100)}
                    onChange={(e) => setParams((p) => ({ ...p, savingsRate: Number(e.target.value) / 100 }))}
                    className="w-full accent-[#006BA2]"
                  />
                </div>

                <div className="rounded border border-[#E6E2DA] bg-white p-3 space-y-1.5">
                  <div className="text-[11px] font-semibold text-[#121212]">
                    Status Proyeksi Indonesia 2045
                  </div>
                  <p className="text-[11px] leading-relaxed text-[#3F3D39]">
                    {transition.exitYear
                      ? `Dengan TFP ${(params.tfpGrowth * 100).toFixed(1)}% dan tabungan ${Math.round(params.savingsRate * 100)}%, Indonesia diperkirakan menembus ambang pendapatan tinggi (${fmtUsdPpp(INCOME_THRESHOLDS_PPP.highIncome)} PPP) pada tahun ${transition.exitYear} dan mencapai ${fmtUsdPpp(gdp2045)} pada 2045.`
                      : `Pada pengaturan saat ini, Indonesia diproyeksikan mencapai ${fmtUsdPpp(gdp2045)} pada 2045—masih di bawah ambang pendapatan tinggi (${fmtUsdPpp(INCOME_THRESHOLDS_PPP.highIncome)} PPP). Coba naikkan TFP melalui reformasi SDM, riset, dan efisiensi kelembagaan.`}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleSaveScenario}
                className="inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded bg-[#121212] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#333333]"
              >
                <Save className="h-3.5 w-3.5" aria-hidden="true" />
                Simpan Proyeksi Ini
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <KpiCard
              title="PDB/Kapita RI (2025)"
              value={fmtUsdPpp(params.initialGdpPerCapitaPpp)}
              deltaTone="neutral"
              meta={["Titik awal ilustratif PPP"]}
            />
            <KpiCard
              title="Proyeksi RI (2045)"
              value={fmtUsdPpp(gdp2045)}
              deltaText={
                gdp2045 >= INCOME_THRESHOLDS_PPP.highIncome ? "Pendapatan Tinggi" : "Menengah Atas"
              }
              deltaTone={gdp2045 >= INCOME_THRESHOLDS_PPP.highIncome ? "positive" : "warning"}
              meta={[`Kenaikan ${(gdp2045 / params.initialGdpPerCapitaPpp).toFixed(2)}× dari 2025`]}
            />
            <KpiCard
              title="Tahun Kelulusan"
              value={transition.exitYear ? String(transition.exitYear) : "Setelah 2045"}
              deltaTone={transition.exitYear ? "positive" : "negative"}
              meta={[`Ambang ${fmtUsdPpp(INCOME_THRESHOLDS_PPP.highIncome)} PPP`]}
            />
            <KpiCard
              title="Kecepatan vs Korea Sel."
              value={`${Math.round((gdp2045 / 49600) * 100)}%`}
              deltaTone="neutral"
              meta={["Dari posisi Korea Selatan 2025 ($49,6k)"]}
            />
          </div>
        </div>
      )}

      {/* TAB 3: GROWTH ACCOUNTING & SAVED SCENARIOS */}
      {activeTab === "accounting" && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <ChartContainer
                title="Dekomposisi Akuntansi Pertumbuhan (K, L, dan TFP)"
                subtitle="Kontribusi poin persen per tahun terhadap pertumbuhan PDB agregat (gY = α·gK + (1−α)·gL + (1−α)·gA)"
                option={accountingChartOption}
                height={330}
              />
            </div>

            <div className="lg:col-span-5 flex flex-col gap-2.5">
              <h3 className="font-serif text-sm font-bold text-[#121212]">
                Preset Strategi Pembangunan
              </h3>
              <div className="divide-y divide-[#E6E2DA] rounded-md border border-[#E6E2DA] bg-[#FAF8F5]">
                {SOLOW_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => applyPreset(preset.id, true)}
                    className="group flex w-full items-start justify-between gap-3 px-3.5 py-2.5 text-left transition-colors hover:bg-white"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[#121212] group-hover:text-[#146C43]">
                        {preset.label}
                      </div>
                      <p className="mt-0.5 text-[11px] leading-snug text-[#59554E]">
                        {preset.descriptionId}
                      </p>
                    </div>
                    <ArrowRight
                      className="mt-1 h-4 w-4 shrink-0 text-[#59554E] transition-transform group-hover:translate-x-0.5 group-hover:text-[#146C43]"
                      aria-hidden="true"
                    />
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Saved Scenarios Table */}
          <div className="rounded-md border border-[#E6E2DA] bg-white p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EDE9E0] pb-2.5">
              <div>
                <h3 className="font-serif text-sm font-bold text-[#121212]">
                  Perbandingan Strategi Indonesia 2045 Tersimpan
                </h3>
                <p className="text-[11px] text-[#59554E]">
                  Disimpan lokal di browser Anda ({savedScenarios.length}/6 slot).
                </p>
              </div>
              {savedScenarios.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setSavedScenarios(clearSolowScenarios());
                    setStatusNotice("Semua skenario Solow tersimpan telah dihapus.");
                  }}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-[#E3120B] hover:underline"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Hapus Semua
                </button>
              )}
            </div>

            {savedScenarios.length === 0 ? (
              <p className="py-4 text-center text-xs text-[#59554E]">
                Belum ada strategi tersimpan. Sesuaikan slider di tab Diagram Solow atau Jebakan 2045 lalu tekan Simpan.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[600px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#E6E2DA] text-[11px] font-medium text-[#59554E]">
                      <th className="py-2 pr-3">Nama Strategi</th>
                      <th className="py-2 pr-3 text-right">Tabungan (s)</th>
                      <th className="py-2 pr-3 text-right">TFP (g)</th>
                      <th className="py-2 pr-3 text-right">Konsumsi c*</th>
                      <th className="py-2 pr-3 text-right">PDB 2045 (PPP)</th>
                      <th className="py-2 pr-3 text-right">Status Lolos</th>
                      <th className="py-2 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EDE9E0] font-mono-tabular">
                    {savedScenarios.map((sc) => (
                      <tr key={sc.id} className="hover:bg-[#FAF8F5]">
                        <td className="py-2 pr-3 font-sans font-medium text-[#121212]">
                          {sc.name}
                          <div className="text-[10px] font-normal text-[#59554E]">{sc.createdAt}</div>
                        </td>
                        <td className="py-2 pr-3 text-right text-[#006BA2]">
                          {sc.savingsRatePct.toFixed(0)}%
                        </td>
                        <td className="py-2 pr-3 text-right text-[#B45309]">
                          {sc.tfpGrowthPct.toFixed(1)}%
                        </td>
                        <td className="py-2 pr-3 text-right text-[#121212]">
                          {sc.steadyStateC.toFixed(2)}
                        </td>
                        <td className="py-2 pr-3 text-right font-semibold text-[#121212]">
                          {fmtUsdPpp(sc.gdp2045Ppp)}
                        </td>
                        <td
                          className={`py-2 pr-3 text-right font-sans text-[11px] font-medium ${
                            sc.exitYear ? "text-[#146C43]" : "text-[#E3120B]"
                          }`}
                        >
                          {sc.exitYear ? `Lolos ${sc.exitYear}` : "Tertahan"}
                        </td>
                        <td className="py-2 text-right font-sans">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleLoadScenario(sc)}
                              className="text-[11px] font-medium text-[#006BA2] hover:underline"
                            >
                              Muat
                            </button>
                            <button
                              type="button"
                              onClick={() => setSavedScenarios(deleteSolowScenario(sc.id))}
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
        </div>
      )}
    </section>
  );
}
