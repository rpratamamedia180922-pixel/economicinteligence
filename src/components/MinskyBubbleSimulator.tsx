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
  DEFAULT_MINSKY_PARAMS,
  MINSKY_HISTORICAL_CASES,
  MINSKY_PRESETS,
  MINSKY_PROFILES,
  MinskyHistoricalCase,
  MinskyParams,
  MinskyRiskLevel,
  SavedMinskyScenario,
  buildFxSensitivitySweep,
  buildLtvSensitivitySweep,
  clearMinskyScenarios,
  deleteMinskyScenario,
  loadSavedMinskyScenarios,
  runMinskySimulation,
  saveMinskyScenario,
} from "../engines/minskyBubbleEngine";

type MinskyTab = "cycle" | "sensitivity" | "cases" | "scenarios";

function fmtSigned(n: number, decimals = 1, suffix = ""): string {
  const sign = n > 0 ? "+" : "";
  return `${sign}${n.toFixed(decimals)}${suffix}`;
}

function riskColor(level: MinskyRiskLevel): string {
  if (level === "Terkendali") return "#146C43";
  if (level === "Rentan") return "#B45309";
  if (level === "Rapuh") return "#E3120B";
  return "#75050A";
}

function riskTone(level: MinskyRiskLevel): "positive" | "negative" | "neutral" {
  if (level === "Terkendali") return "positive";
  if (level === "Rentan") return "neutral";
  return "negative";
}

export function MinskyBubbleSimulator() {
  const [activeTab, setActiveTab] = useState<MinskyTab>("cycle");
  const [selectedProfileId, setSelectedProfileId] = useState<string>(
    MINSKY_PROFILES[0].id
  );
  const [params, setParams] = useState<MinskyParams>({ ...DEFAULT_MINSKY_PARAMS });
  const [savedScenarios, setSavedScenarios] = useState<SavedMinskyScenario[]>(() =>
    loadSavedMinskyScenarios()
  );
  const [scenarioName, setScenarioName] = useState<string>("");
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const profile =
    MINSKY_PROFILES.find((p) => p.id === selectedProfileId) ?? MINSKY_PROFILES[0];

  const outcome = useMemo(
    () => runMinskySimulation(profile, params),
    [profile, params]
  );

  const ltvSweep = useMemo(
    () => buildLtvSensitivitySweep(profile, params),
    [profile, params]
  );

  const fxSweep = useMemo(
    () => buildFxSensitivitySweep(profile, params),
    [profile, params]
  );

  const handleSelectProfile = (id: string) => {
    const next = MINSKY_PROFILES.find((p) => p.id === id);
    if (!next) return;
    setSelectedProfileId(id);
    setParams((prev) => ({
      ...prev,
      creditGrowthBiasPct: next.defaultCreditGrowthPct,
      speculativeLeverage: next.baseLeverage,
      fxDebtSharePct: next.defaultFxDebtSharePct,
      macroprudentialLtvCapPct: next.defaultLtvCapPct,
      interestRateShockBps: next.defaultRateShockBps,
      triggerQuarter: next.defaultTriggerQuarter,
    }));
    setStatusNotice(`Profil ${next.shortLabel} aktif (${next.periodLabel}).`);
  };

  const handleApplyPreset = (presetId: string) => {
    const preset = MINSKY_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setParams((prev) => ({ ...prev, ...preset.params }));
    setStatusNotice(`Preset "${preset.label}" diterapkan.`);
  };

  const handleReset = () => {
    setSelectedProfileId(MINSKY_PROFILES[0].id);
    setParams({ ...DEFAULT_MINSKY_PARAMS });
    setStatusNotice("Parameter dikembalikan ke konfigurasi awal Indonesia 1998.");
  };

  const handleLoadCase = (cs: MinskyHistoricalCase) => {
    setSelectedProfileId(cs.profileId);
    setParams({ ...cs.suggestedParams });
    setActiveTab("cycle");
    setStatusNotice(`Studi kasus ${cs.country} (${cs.period}) dimuat ke simulator.`);
  };

  const handleSaveScenario = () => {
    const label =
      scenarioName.trim() ||
      `${profile.shortLabel} · LTV ${Math.round(params.macroprudentialLtvCapPct)}%`;
    const next = saveMinskyScenario(label, profile, params, outcome);
    setSavedScenarios(next);
    setScenarioName("");
    setStatusNotice(`Skenario "${label}" tersimpan di browser.`);
  };

  const handleLoadScenario = (sc: SavedMinskyScenario) => {
    setSelectedProfileId(sc.profileId);
    setParams({ ...sc.params });
    setActiveTab("cycle");
    setStatusNotice(`Skenario "${sc.name}" dimuat.`);
  };

  // Tab 1 Chart A: Asset Price vs Fundamental Value + Minsky Moment marker
  const assetChartOption = useMemo<echarts.EChartsCoreOption>(() => {
    const labels = outcome.timeline.map((d) => d.label);
    const markLineData: any[] = [
      {
        xAxis: `Q${Math.round(params.triggerQuarter)}`,
        lineStyle: { color: "#B45309", type: "dotted", width: 1.5 },
        label: {
          formatter: `Pemicu Q${Math.round(params.triggerQuarter)}`,
          color: "#B45309",
          fontSize: 10,
          position: "insideEndTop",
        },
      },
    ];
    if (outcome.minskyQuarter !== null) {
      markLineData.push({
        xAxis: `Q${outcome.minskyQuarter}`,
        lineStyle: { color: "#E3120B", type: "dashed", width: 2 },
        label: {
          formatter: `Momen Minsky Q${outcome.minskyQuarter}`,
          color: "#E3120B",
          fontSize: 10,
          position: "insideStartTop",
        },
      });
    }

    return {
      ...TERMINAL_CHART_BASE,
      legend: { top: 0, textStyle: { fontSize: 10, color: "#4A4640" } },
      grid: { top: 44, left: 48, right: 48, bottom: 26, containLabel: true },
      xAxis: {
        type: "category",
        data: labels,
        axisLabel: { fontSize: 10, color: "#59554E" },
      },
      yAxis: [
        {
          type: "value",
          name: "Indeks Harga (Q0 = 100)",
          nameTextStyle: { fontSize: 10, color: "#59554E" },
          min: (v: { min: number }) => Math.max(30, Math.floor((v.min - 8) / 10) * 10),
          splitLine: { lineStyle: { color: "#EDE9E0" } },
          axisLabel: { fontSize: 10, color: "#59554E" },
        },
        {
          type: "value",
          name: "NPL (%)",
          nameTextStyle: { fontSize: 10, color: "#E3120B" },
          splitLine: { show: false },
          axisLabel: { fontSize: 10, color: "#59554E" },
        },
      ],
      series: [
        {
          name: "Harga Aset Aktual",
          type: "line",
          smooth: true,
          symbolSize: 4,
          data: outcome.timeline.map((d) => d.assetPriceIndex),
          lineStyle: { color: "#006BA2", width: 2.5 },
          itemStyle: { color: "#006BA2" },
          markLine: {
            silent: true,
            symbol: "none",
            data: markLineData,
          },
        },
        {
          name: "Nilai Fundamental",
          type: "line",
          smooth: true,
          symbol: "none",
          data: outcome.timeline.map((d) => d.fundamentalIndex),
          lineStyle: { color: "#146C43", width: 1.8, type: "dashed" },
          itemStyle: { color: "#146C43" },
        },
        {
          name: "Kredit Macet / NPL (%)",
          type: "line",
          yAxisIndex: 1,
          smooth: true,
          symbolSize: 3,
          data: outcome.timeline.map((d) => d.nplPct),
          lineStyle: { color: "#E3120B", width: 2 },
          itemStyle: { color: "#E3120B" },
          areaStyle: { color: "rgba(227, 18, 11, 0.08)" },
        },
      ],
    };
  }, [outcome, params.triggerQuarter]);

  // Tab 1 Chart B: Stacked Area Minsky Financing Regimes (Hedge / Speculative / Ponzi)
  const regimeOption = useMemo<echarts.EChartsCoreOption>(() => {
    const labels = outcome.timeline.map((d) => d.label);
    return {
      ...TERMINAL_CHART_BASE,
      legend: { top: 0, textStyle: { fontSize: 10, color: "#4A4640" } },
      grid: { top: 40, left: 48, right: 24, bottom: 26, containLabel: true },
      xAxis: {
        type: "category",
        boundaryGap: false,
        data: labels,
        axisLabel: { fontSize: 10, color: "#59554E" },
      },
      yAxis: {
        type: "value",
        name: "Komposisi (%)",
        nameTextStyle: { fontSize: 10, color: "#59554E" },
        min: 0,
        max: 100,
        splitLine: { lineStyle: { color: "#EDE9E0" } },
        axisLabel: { fontSize: 10, color: "#59554E" },
      },
      series: [
        {
          name: "Hedge Finance",
          type: "line",
          stack: "total",
          smooth: true,
          showSymbol: false,
          areaStyle: { color: "rgba(20, 108, 67, 0.72)" },
          lineStyle: { color: "#146C43", width: 1 },
          data: outcome.timeline.map((d) => d.hedgePct),
        },
        {
          name: "Speculative Finance",
          type: "line",
          stack: "total",
          smooth: true,
          showSymbol: false,
          areaStyle: { color: "rgba(180, 83, 9, 0.68)" },
          lineStyle: { color: "#B45309", width: 1 },
          data: outcome.timeline.map((d) => d.speculativePct),
        },
        {
          name: "Ponzi Finance",
          type: "line",
          stack: "total",
          smooth: true,
          showSymbol: false,
          areaStyle: { color: "rgba(227, 18, 11, 0.76)" },
          lineStyle: { color: "#E3120B", width: 1 },
          data: outcome.timeline.map((d) => d.ponziPct),
        },
      ],
    };
  }, [outcome]);

  // Tab 2 Chart A: LTV Sensitivity Sweep
  const ltvSweepOption = useMemo<echarts.EChartsCoreOption>(() => {
    return {
      ...TERMINAL_CHART_BASE,
      legend: { top: 0, textStyle: { fontSize: 10, color: "#4A4640" } },
      grid: { top: 40, left: 48, right: 48, bottom: 30, containLabel: true },
      xAxis: {
        type: "category",
        name: "Batas LTV Makroprudensial",
        nameLocation: "middle",
        nameGap: 20,
        data: ltvSweep.map((p) => `${p.ltvCapPct}%`),
        axisLabel: { fontSize: 10, color: "#59554E" },
      },
      yAxis: [
        {
          type: "value",
          name: "Puncak Gelembung (%)",
          nameTextStyle: { fontSize: 10, color: "#006BA2" },
          splitLine: { lineStyle: { color: "#EDE9E0" } },
          axisLabel: { fontSize: 10, color: "#59554E" },
        },
        {
          type: "value",
          name: "Puncak NPL (%)",
          nameTextStyle: { fontSize: 10, color: "#E3120B" },
          splitLine: { show: false },
          axisLabel: { fontSize: 10, color: "#59554E" },
        },
      ],
      series: [
        {
          name: "Puncak Gelembung di Atas Fundamental (%)",
          type: "line",
          smooth: true,
          symbolSize: 6,
          data: ltvSweep.map((p) => p.peakBubblePct),
          lineStyle: { color: "#006BA2", width: 2.3 },
          itemStyle: { color: "#006BA2" },
        },
        {
          name: "Puncak NPL (%)",
          type: "line",
          yAxisIndex: 1,
          smooth: true,
          symbolSize: 6,
          data: ltvSweep.map((p) => p.peakNplPct),
          lineStyle: { color: "#E3120B", width: 2.1, type: "dashed" },
          itemStyle: { color: "#E3120B" },
        },
      ],
    };
  }, [ltvSweep]);

  // Tab 2 Chart B: Unhedged FX Debt Sensitivity Sweep
  const fxSweepOption = useMemo<echarts.EChartsCoreOption>(() => {
    return {
      ...TERMINAL_CHART_BASE,
      legend: { top: 0, textStyle: { fontSize: 10, color: "#4A4640" } },
      grid: { top: 40, left: 48, right: 48, bottom: 30, containLabel: true },
      xAxis: {
        type: "category",
        name: "Porsi Utang Valas (Unhedged FX)",
        nameLocation: "middle",
        nameGap: 20,
        data: fxSweep.map((p) => `${p.fxDebtPct}%`),
        axisLabel: { fontSize: 10, color: "#59554E" },
      },
      yAxis: [
        {
          type: "value",
          name: "Drawdown Maks (%)",
          nameTextStyle: { fontSize: 10, color: "#75050A" },
          splitLine: { lineStyle: { color: "#EDE9E0" } },
          axisLabel: { fontSize: 10, color: "#59554E" },
        },
        {
          type: "value",
          name: "Kerugian Ekuitas (%)",
          nameTextStyle: { fontSize: 10, color: "#B45309" },
          splitLine: { show: false },
          axisLabel: { fontSize: 10, color: "#59554E" },
        },
      ],
      series: [
        {
          name: "Drawdown Harga Aset (%)",
          type: "bar",
          barMaxWidth: 26,
          data: fxSweep.map((p) => p.maxDrawdownPct),
          itemStyle: { color: "rgba(117, 5, 10, 0.72)" },
        },
        {
          name: "Kerugian Ekuitas Bank (%)",
          type: "line",
          yAxisIndex: 1,
          smooth: true,
          symbolSize: 6,
          data: fxSweep.map((p) => p.equityLossPct),
          lineStyle: { color: "#B45309", width: 2.3 },
          itemStyle: { color: "#B45309" },
        },
      ],
    };
  }, [fxSweep]);

  // Tab 3 Chart: Historical Benchmark Comparison
  const casesChartOption = useMemo<echarts.EChartsCoreOption>(() => {
    return {
      ...TERMINAL_CHART_BASE,
      legend: { top: 0, textStyle: { fontSize: 10, color: "#4A4640" } },
      grid: { top: 40, left: 48, right: 48, bottom: 32, containLabel: true },
      xAxis: {
        type: "category",
        data: MINSKY_HISTORICAL_CASES.map((c) => c.country),
        axisLabel: { fontSize: 10, color: "#59554E" },
      },
      yAxis: [
        {
          type: "value",
          name: "Drawdown Aset (%)",
          nameTextStyle: { fontSize: 10, color: "#006BA2" },
          splitLine: { lineStyle: { color: "#EDE9E0" } },
          axisLabel: { fontSize: 10, color: "#59554E" },
        },
        {
          type: "value",
          name: "Puncak NPL (%)",
          nameTextStyle: { fontSize: 10, color: "#E3120B" },
          splitLine: { show: false },
          axisLabel: { fontSize: 10, color: "#59554E" },
        },
      ],
      series: [
        {
          name: "Drawdown Harga Aset (%)",
          type: "bar",
          barMaxWidth: 28,
          data: MINSKY_HISTORICAL_CASES.map((c) => c.histDrawdownPct),
          itemStyle: { color: "#006BA2" },
        },
        {
          name: "Puncak NPL Perbankan (%)",
          type: "line",
          yAxisIndex: 1,
          symbolSize: 8,
          data: MINSKY_HISTORICAL_CASES.map((c) => c.histPeakNplPct),
          lineStyle: { color: "#E3120B", width: 2.3 },
          itemStyle: { color: "#E3120B" },
        },
      ],
    };
  }, []);

  return (
    <section
      id="minsky-bubble-simulator"
      className="scroll-mt-28 rounded-md border border-[#D6D1C7] bg-[#FFFFFF] p-5 md:p-6 space-y-5"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#EDE9E0] pb-4">
        <div className="space-y-1 max-w-3xl">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#59554E]">
            <span>DSGE &amp; Dinamis</span>
            <span aria-hidden="true">·</span>
            <span>Hipotesis Ketidakstabilan Keuangan Minsky</span>
            <span aria-hidden="true">·</span>
            <span>{profile.periodLabel}</span>
          </div>
          <h2 className="font-serif text-xl md:text-2xl font-bold text-[#121212] text-balance">
            Simulator Gelembung Aset &amp; Momen Minsky
          </h2>
          <p className="text-sm text-[#59554E] leading-relaxed">
            Amati bagaimana ekspansi kredit dan leverage menggeser ekonomi dari pembiayaan Hedge
            menuju Speculative dan Ponzi hingga memicu spiral fire-sale, serta uji daya tahan
            kebijakan batas LTV, lindung nilai valas, dan Lender of Last Resort.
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
          aria-label="Tampilan Simulator Momen Minsky"
          className="flex items-center gap-1 overflow-x-auto rounded-md border border-[#EDE9E0] bg-[#FAF8F5] p-1"
        >
          {(
            [
              { id: "cycle", label: "Siklus Minsky & Aset", icon: Activity },
              { id: "sensitivity", label: "Sensitivitas", icon: Sliders },
              { id: "cases", label: "Studi Kasus", icon: Globe },
              { id: "scenarios", label: `Skenario (${savedScenarios.length})`, icon: Bookmark },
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
          {MINSKY_PROFILES.map((p) => {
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
          className="flex items-center justify-between gap-3 rounded-md border border-[#D6D1C7] bg-[#FAF8F5] px-3.5 py-2 text-xs text-[#121212]"
        >
          <span>{statusNotice}</span>
          <button
            type="button"
            onClick={() => setStatusNotice(null)}
            className="text-[#59554E] hover:text-[#121212] whitespace-nowrap shrink-0"
          >
            Tutup
          </button>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard
          title="Puncak Gelembung Aset"
          value={fmtSigned(outcome.peakBubblePct, 1, "%")}
          deltaText={`Drawdown −${outcome.maxDrawdownPct.toFixed(1)}%`}
          deltaTone={
            outcome.peakBubblePct <= 18
              ? "positive"
              : outcome.peakBubblePct <= 35
              ? "neutral"
              : "negative"
          }
          meta={[`Profil ${profile.code}`]}
        />
        <KpiCard
          title="Puncak Kredit Macet (NPL)"
          value={`${outcome.peakNplPct.toFixed(1)}%`}
          deltaText={`Ekuitas tergerus ${outcome.equityLossPct.toFixed(1)}%`}
          deltaTone={
            outcome.peakNplPct < 4.5
              ? "positive"
              : outcome.peakNplPct < 9.5
              ? "neutral"
              : "negative"
          }
          meta={[`Utang akhir ${outcome.finalDebtToGdpPct.toFixed(0)}% PDB`]}
        />
        <KpiCard
          title="Waktu Momen Minsky"
          value={
            outcome.minskyQuarter !== null ? `Q${outcome.minskyQuarter}` : "Tidak Terjadi"
          }
          deltaText={`Pangsa Ponzi puncak ${outcome.peakPonziPct.toFixed(1)}%`}
          deltaTone={outcome.minskyQuarter === null ? "positive" : "negative"}
          meta={[`Pemicu Q${Math.round(params.triggerQuarter)}`]}
        />
        <KpiCard
          title="Status Risiko Sistemik"
          value={outcome.riskLabel}
          deltaText={`LTV ${Math.round(params.macroprudentialLtvCapPct)}% · FX ${Math.round(params.fxDebtSharePct)}%`}
          deltaTone={riskTone(outcome.riskLabel)}
          meta={[`LLR ${Math.round(params.lenderOfLastResortPct)}%`]}
        />
      </div>

      {/* TAB 1: MINSKY CYCLE & ASSET BUBBLE */}
      {activeTab === "cycle" && (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-12 items-start">
          <div className="xl:col-span-8 space-y-4">
            <ChartContainer
              title={`Harga Aset vs Nilai Fundamental & Kredit Macet — ${profile.country}`}
              subtitle="Garis putus merah menandai kuartal Momen Minsky ketika kegagalan rollover memicu penjualan paksa"
              option={assetChartOption}
              height={320}
            />
            <ChartContainer
              title="Pergeseran Rezim Pembiayaan Minsky (Hedge / Speculative / Ponzi)"
              subtitle="Stabilitas memicu pergeseran ke pembiayaan berisiko hingga arus kas tidak lagi sanggup membayar bunga"
              option={regimeOption}
              height={240}
            />
            <div className="rounded-md border border-[#EDE9E0] bg-[#FAF8F5] p-4 space-y-3">
              <p className="text-sm text-[#121212] leading-relaxed">{outcome.narrativeId}</p>
              <p className="text-xs text-[#59554E] leading-relaxed">{profile.noteId}</p>
              <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-[#E6E2DA]">
                <input
                  type="text"
                  value={scenarioName}
                  onChange={(e) => setScenarioName(e.target.value)}
                  placeholder="Beri nama skenario (opsional)..."
                  aria-label="Nama skenario Momen Minsky"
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
              <div className="text-xs font-semibold text-[#121212]">Preset Krisis Cepat</div>
              <div className="grid grid-cols-2 gap-1.5">
                {MINSKY_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleApplyPreset(preset.id)}
                    title={preset.description}
                    className="rounded border border-[#D6D1C7] bg-[#FFFFFF] px-2.5 py-2 text-left text-xs font-medium text-[#121212] transition-colors hover:border-[#E3120B] hover:text-[#E3120B] whitespace-nowrap truncate"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-3">
              <SliderControl
                id="mk-credit"
                label="Ekspansi Kredit Tahunan"
                valueDisplay={`${Math.round(params.creditGrowthBiasPct)}%`}
                min={2}
                max={22}
                step={1}
                value={params.creditGrowthBiasPct}
                onChange={(v) => setParams((p) => ({ ...p, creditGrowthBiasPct: v }))}
              />
              <SliderControl
                id="mk-lev"
                label="Leverage Spekulatif Awal"
                valueDisplay={`${params.speculativeLeverage.toFixed(1)}×`}
                min={10}
                max={45}
                step={1}
                value={Math.round(params.speculativeLeverage * 10)}
                onChange={(v) => setParams((p) => ({ ...p, speculativeLeverage: v / 10 }))}
              />
              <SliderControl
                id="mk-rate"
                label="Guncangan Suku Bunga Pemicu"
                valueDisplay={`${Math.round(params.interestRateShockBps)} bps`}
                min={0}
                max={500}
                step={25}
                value={params.interestRateShockBps}
                onChange={(v) => setParams((p) => ({ ...p, interestRateShockBps: v }))}
              />
              <SliderControl
                id="mk-fx"
                label="Utang Valas (Unhedged FX)"
                valueDisplay={`${Math.round(params.fxDebtSharePct)}%`}
                min={0}
                max={65}
                step={5}
                value={params.fxDebtSharePct}
                onChange={(v) => setParams((p) => ({ ...p, fxDebtSharePct: v }))}
                hint="Faktor pengali utama Krismon Indonesia 1998"
              />
              <SliderControl
                id="mk-ltv"
                label="Batas LTV Makroprudensial"
                valueDisplay={`${Math.round(params.macroprudentialLtvCapPct)}%`}
                min={55}
                max={95}
                step={5}
                value={params.macroprudentialLtvCapPct}
                onChange={(v) =>
                  setParams((p) => ({ ...p, macroprudentialLtvCapPct: v }))
                }
                hint="Lebih rendah = rem kredit lebih ketat"
              />
              <SliderControl
                id="mk-fire"
                label="Sensitivitas Fire-Sale"
                valueDisplay={params.fireSaleSensitivity.toFixed(2)}
                min={15}
                max={100}
                step={5}
                value={Math.round(params.fireSaleSensitivity * 100)}
                onChange={(v) =>
                  setParams((p) => ({ ...p, fireSaleSensitivity: v / 100 }))
                }
              />
              <SliderControl
                id="mk-llr"
                label="Likuiditas Lender of Last Resort"
                valueDisplay={`${Math.round(params.lenderOfLastResortPct)}%`}
                min={0}
                max={100}
                step={5}
                value={params.lenderOfLastResortPct}
                onChange={(v) =>
                  setParams((p) => ({ ...p, lenderOfLastResortPct: v }))
                }
              />
              <SliderControl
                id="mk-trigger"
                label="Kuartal Pemicu Pengetatan"
                valueDisplay={`Q${Math.round(params.triggerQuarter)}`}
                min={6}
                max={16}
                step={1}
                value={params.triggerQuarter}
                onChange={(v) => setParams((p) => ({ ...p, triggerQuarter: v }))}
              />
            </div>

            <div className="border-t border-[#E6E2DA] pt-3 space-y-1.5 text-[11px] text-[#59554E] font-mono tabular-nums">
              <div className="flex justify-between">
                <span>Rasio Utang Awal</span>
                <span className="text-[#121212]">{profile.initialDebtToGdpPct}% PDB</span>
              </div>
              <div className="flex justify-between">
                <span>Rasio Utang Akhir (Q24)</span>
                <span className="text-[#006BA2]">{outcome.finalDebtToGdpPct.toFixed(1)}% PDB</span>
              </div>
              <div className="flex justify-between">
                <span>Kualitas Pengawasan</span>
                <span className="text-[#121212]">{profile.supervisionStrength.toFixed(2)} / 1.00</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: SENSITIVITY */}
      {activeTab === "sensitivity" && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <ChartContainer
              title="Sensitivitas Batas LTV Makroprudensial (55%–95%)"
              subtitle="Semakin ketat batas LTV, semakin rendah puncak gelembung dan kredit macet pasca-pemicu"
              option={ltvSweepOption}
              height={300}
            />
            <ChartContainer
              title="Sensitivitas Eksposur Utang Valas (0%–65%)"
              subtitle="Dampak pengali currency mismatch terhadap drawdown harga aset dan kerugian ekuitas bank"
              option={fxSweepOption}
              height={300}
            />
          </div>

          <div className="overflow-x-auto rounded-md border border-[#EDE9E0]">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#FAF8F5] text-[#59554E] border-b border-[#EDE9E0]">
                <tr>
                  <th className="px-3.5 py-2.5 font-medium">Batas LTV</th>
                  <th className="px-3.5 py-2.5 font-medium text-right">Puncak Gelembung</th>
                  <th className="px-3.5 py-2.5 font-medium text-right">Pangsa Ponzi Puncak</th>
                  <th className="px-3.5 py-2.5 font-medium text-right">Drawdown Maks</th>
                  <th className="px-3.5 py-2.5 font-medium text-right">Puncak NPL</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDE9E0] font-mono tabular-nums">
                {ltvSweep.map((row) => {
                  const isNear =
                    Math.abs(row.ltvCapPct - params.macroprudentialLtvCapPct) <= 2.5;
                  return (
                    <tr
                      key={row.ltvCapPct}
                      className={isNear ? "bg-[#FAF8F5]" : "hover:bg-[#FAF8F5]/60"}
                    >
                      <td className="px-3.5 py-2 text-[#121212] font-medium">
                        {row.ltvCapPct}%{isNear ? " (aktif)" : ""}
                      </td>
                      <td className="px-3.5 py-2 text-right text-[#006BA2]">
                        {fmtSigned(row.peakBubblePct, 1, "%")}
                      </td>
                      <td className="px-3.5 py-2 text-right text-[#B45309]">
                        {row.peakPonziPct.toFixed(1)}%
                      </td>
                      <td className="px-3.5 py-2 text-right text-[#75050A]">
                        −{row.maxDrawdownPct.toFixed(1)}%
                      </td>
                      <td className="px-3.5 py-2 text-right text-[#E3120B]">
                        {row.peakNplPct.toFixed(2)}%
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: HISTORICAL CASE STUDIES */}
      {activeTab === "cases" && (
        <div className="space-y-5">
          <ChartContainer
            title="Perbandingan Historis Drawdown Harga Aset vs Puncak NPL"
            subtitle="Ilustrasi empiris terkalibrasi dari enam episode ketidakstabilan keuangan global & Indonesia"
            option={casesChartOption}
            height={280}
          />
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {MINSKY_HISTORICAL_CASES.map((cs) => (
              <article
                key={cs.id}
                className="flex flex-col justify-between rounded-md border border-[#D6D1C7] bg-[#FAF8F5] p-4 space-y-3"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs text-[#59554E]">
                    <span>{cs.period}</span>
                    <span
                      className="font-semibold"
                      style={{ color: riskColor(cs.riskLabel) }}
                    >
                      {cs.riskLabel}
                    </span>
                  </div>
                  <div>
                    <h3 className="font-serif text-base font-bold text-[#121212]">
                      {cs.country}
                    </h3>
                    <div className="text-xs text-[#59554E]">{cs.episodeTitle}</div>
                  </div>
                  <p className="text-xs text-[#4A4640] leading-relaxed">{cs.keyLessonId}</p>
                </div>

                <div className="space-y-3 pt-2 border-t border-[#E6E2DA]">
                  <div className="grid grid-cols-3 gap-2 font-mono text-[11px] tabular-nums">
                    <div>
                      <div className="text-[#59554E]">Drawdown</div>
                      <div className="font-semibold text-[#006BA2]">
                        −{cs.histDrawdownPct.toFixed(0)}%
                      </div>
                    </div>
                    <div>
                      <div className="text-[#59554E]">NPL Puncak</div>
                      <div className="font-semibold text-[#E3120B]">
                        {cs.histPeakNplPct.toFixed(1)}%
                      </div>
                    </div>
                    <div>
                      <div className="text-[#59554E]">Utang Valas</div>
                      <div className="font-semibold text-[#B45309]">
                        {cs.histFxExposurePct}%
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleLoadCase(cs)}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-[#121212] bg-[#FFFFFF] px-3 py-2 text-xs font-medium text-[#121212] transition-colors hover:bg-[#121212] hover:text-[#FFFFFF]"
                  >
                    <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />
                    Muat ke Simulator
                  </button>
                </div>
              </article>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: SCENARIOS */}
      {activeTab === "scenarios" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-[#59554E]">
              Simpan hingga 6 konfigurasi untuk membandingkan efek rem LTV, utang valas, dan
              intervensi bank sentral (LLR) secara berdampingan.
            </p>
            {savedScenarios.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setSavedScenarios(clearMinskyScenarios());
                  setStatusNotice("Seluruh skenario tersimpan telah dihapus.");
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
              <p className="text-sm font-medium text-[#121212]">Belum ada skenario tersimpan</p>
              <p className="text-xs text-[#59554E]">
                Atur parameter pada tab Siklus Minsky &amp; Aset lalu klik Simpan Skenario untuk
                mulai membandingkan.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-md border border-[#EDE9E0]">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#FAF8F5] text-[#59554E] border-b border-[#EDE9E0]">
                  <tr>
                    <th className="px-3.5 py-2.5 font-medium">Nama Skenario</th>
                    <th className="px-3.5 py-2.5 font-medium">Profil</th>
                    <th className="px-3.5 py-2.5 font-medium text-right">Gelembung</th>
                    <th className="px-3.5 py-2.5 font-medium text-right">Drawdown</th>
                    <th className="px-3.5 py-2.5 font-medium text-right">NPL Puncak</th>
                    <th className="px-3.5 py-2.5 font-medium text-right">Minsky</th>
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
                      <td className="px-3.5 py-2.5 text-[#59554E]">{sc.countryLabel}</td>
                      <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-[#006BA2]">
                        {fmtSigned(sc.peakBubblePct, 1, "%")}
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-[#75050A]">
                        −{sc.maxDrawdownPct.toFixed(1)}%
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-[#E3120B]">
                        {sc.peakNplPct.toFixed(1)}%
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-[#121212]">
                        {sc.minskyQuarter !== null ? `Q${sc.minskyQuarter}` : "—"}
                      </td>
                      <td
                        className="px-3.5 py-2.5 text-right font-semibold"
                        style={{ color: riskColor(sc.riskLabel) }}
                      >
                        {sc.riskLabel}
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
                            onClick={() => setSavedScenarios(deleteMinskyScenario(sc.id))}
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
        className="w-full accent-[#E3120B] cursor-pointer"
      />
      {hint && <div className="text-[11px] text-[#59554E]">{hint}</div>}
    </div>
  );
}
