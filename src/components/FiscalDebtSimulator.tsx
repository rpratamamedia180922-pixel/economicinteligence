import { useMemo, useState } from "react";
import * as echarts from "echarts";
import {
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Globe,
  Landmark,
  Layers,
  RotateCcw,
  Save,
  Trash2,
  TrendingUp,
} from "lucide-react";
import { ChartContainer, TERMINAL_CHART_BASE } from "./ChartContainer";
import { KpiCard } from "./UiPrimitives";
import {
  DebtParams,
  FISCAL_PRESETS,
  FiscalInstrument,
  GLOBAL_DEBT_BENCHMARKS,
  IDN_STATUTORY_DEBT_LIMIT,
  MultiplierParams,
  SavedFiscalScenario,
  clearFiscalScenarios,
  computeDebtTrajectory,
  computeMultiplierOutcome,
  deleteFiscalScenario,
  loadSavedFiscalScenarios,
  saveFiscalScenario,
} from "../engines/fiscalDebtEngine";

type FiscalTab = "multiplier" | "debt" | "benchmark";
type BenchmarkMetric = "debtToGdpPct" | "fiscalBalancePct";

function fmtSigned(n: number, decimals = 1, suffix = ""): string {
  const sign = n > 0 ? "+" : "";
  return `${sign}${n.toFixed(decimals)}${suffix}`;
}

export function FiscalDebtSimulator() {
  const defaultPreset = FISCAL_PRESETS[0];
  const [activeTab, setActiveTab] = useState<FiscalTab>("multiplier");
  const [selectedPresetId, setSelectedPresetId] = useState<string>(defaultPreset.id);
  const [multParams, setMultParams] = useState<MultiplierParams>({
    ...defaultPreset.multiplierParams,
  });
  const [debtParams, setDebtParams] = useState<DebtParams>({ ...defaultPreset.debtParams });
  const [showFormulas, setShowFormulas] = useState<boolean>(false);
  const [benchmarkMetric, setBenchmarkMetric] = useState<BenchmarkMetric>("debtToGdpPct");

  const [savedScenarios, setSavedScenarios] = useState<SavedFiscalScenario[]>(() =>
    loadSavedFiscalScenarios()
  );
  const [scenarioName, setScenarioName] = useState<string>("");
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const activePreset = FISCAL_PRESETS.find((p) => p.id === selectedPresetId) ?? defaultPreset;

  const multOutcome = useMemo(() => computeMultiplierOutcome(multParams), [multParams]);
  const debtOutcome = useMemo(() => computeDebtTrajectory(debtParams, 2025, 2040), [debtParams]);

  const applyPreset = (presetId: string, jumpToTab?: FiscalTab) => {
    const preset = FISCAL_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setSelectedPresetId(preset.id);
    setMultParams({ ...preset.multiplierParams });
    setDebtParams({ ...preset.debtParams });
    if (jumpToTab) setActiveTab(jumpToTab);
    setStatusNotice(`Preset "${preset.shortLabel}" dimuat.`);
  };

  const handleSaveScenario = () => {
    const label =
      scenarioName.trim() ||
      `${activePreset.shortLabel} (r−g ${fmtSigned(debtOutcome.rateGrowthGapPct)}%)`;
    const next = saveFiscalScenario(label, multParams, debtParams, multOutcome, debtOutcome);
    setSavedScenarios(next);
    setScenarioName("");
    setStatusNotice(`Skenario "${label}" tersimpan di browser.`);
  };

  const handleLoadScenario = (sc: SavedFiscalScenario) => {
    setMultParams({ ...sc.multiplierParams });
    setDebtParams({ ...sc.debtParams });
    setActiveTab("debt");
    setStatusNotice(`Skenario "${sc.name}" dimuat ke panggung grafik.`);
  };

  // Tab 1 ECharts: Multiplier Rounds (marginal bars + cumulative line)
  const multiplierChartOption = useMemo<echarts.EChartsCoreOption>(() => {
    return {
      ...TERMINAL_CHART_BASE,
      legend: {
        top: 0,
        textStyle: { fontSize: 10, color: "#4A4640" },
      },
      grid: { top: 42, left: 52, right: 54, bottom: 32, containLabel: true },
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
        data: multOutcome.rounds.map((r) => r.label),
        axisLabel: { fontSize: 10, color: "#121212" },
      },
      yAxis: [
        {
          type: "value",
          name: "Tambahan/Ronde (Rp T)",
          axisLabel: { fontSize: 10, color: "#59554E" },
          splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
        },
        {
          type: "value",
          name: "Kumulatif (Rp T)",
          axisLabel: { fontSize: 10, color: "#006BA2" },
          splitLine: { show: false },
        },
      ],
      series: [
        {
          name: "Dampak Putaran (Rp T)",
          type: "bar",
          barWidth: "54%",
          itemStyle: {
            color:
              multParams.instrument === "belanja"
                ? "#146C43"
                : multParams.instrument === "pajak"
                ? "#006BA2"
                : "#B45309",
          },
          data: multOutcome.rounds.map((r) => r.marginalImpact),
        },
        {
          name: "Akumulasi PDB (Rp T)",
          type: "line",
          yAxisIndex: 1,
          smooth: true,
          symbolSize: 7,
          lineStyle: { color: "#E3120B", width: 2.5 },
          itemStyle: { color: "#E3120B" },
          data: multOutcome.rounds.map((r) => r.cumulativeImpact),
          markLine: {
            silent: true,
            symbol: "none",
            lineStyle: { color: "#121212", type: "dotted", width: 1.3 },
            label: {
              formatter: `Total ≈ Rp${multOutcome.totalGdpImpact.toFixed(0)}T`,
              position: "insideEndTop",
              fontSize: 10,
              fontFamily: "IBM Plex Mono, monospace",
              color: "#121212",
            },
            data: [{ yAxis: multOutcome.totalGdpImpact }],
          },
        },
      ],
    };
  }, [multOutcome, multParams.instrument]);

  // Tab 2 ECharts: Public Debt Trajectory 2025-2040
  const debtChartOption = useMemo<echarts.EChartsCoreOption>(() => {
    const years = debtOutcome.series.map((s) => String(s.year));
    const debts = debtOutcome.series.map((s) => s.debtPct);
    const interestBills = debtOutcome.series.map((s) => s.interestBillPct);

    const maxDebt = Math.max(70, Math.ceil(Math.max(...debts) / 10) * 10 + 5);

    return {
      ...TERMINAL_CHART_BASE,
      legend: {
        top: 0,
        textStyle: { fontSize: 10, color: "#4A4640" },
      },
      grid: { top: 42, left: 52, right: 50, bottom: 32, containLabel: true },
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
        axisLabel: { fontSize: 10, color: "#121212" },
      },
      yAxis: [
        {
          type: "value",
          name: "Utang (% PDB)",
          min: 0,
          max: maxDebt,
          axisLabel: { fontSize: 10, color: "#59554E" },
          splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
        },
        {
          type: "value",
          name: "Bunga (% PDB)",
          min: 0,
          axisLabel: { fontSize: 10, color: "#B45309" },
          splitLine: { show: false },
        },
      ],
      series: [
        {
          name: "Rasio Utang / PDB (%)",
          type: "line",
          smooth: true,
          symbolSize: 6,
          data: debts,
          lineStyle: {
            color: debtOutcome.breach60Year || debtOutcome.isSnowball ? "#E3120B" : "#146C43",
            width: 3,
          },
          itemStyle: {
            color: debtOutcome.breach60Year || debtOutcome.isSnowball ? "#E3120B" : "#146C43",
          },
          areaStyle: {
            color:
              debtOutcome.breach60Year || debtOutcome.isSnowball
                ? "rgba(227, 18, 11, 0.08)"
                : "rgba(20, 108, 67, 0.08)",
          },
          markLine: {
            silent: true,
            symbol: "none",
            data: [
              {
                yAxis: IDN_STATUTORY_DEBT_LIMIT,
                lineStyle: { color: "#E3120B", width: 1.6, type: "dashed" },
                label: {
                  formatter: "Batas UU RI (60% PDB)",
                  position: "insideStartTop",
                  fontSize: 10,
                  color: "#E3120B",
                },
              },
            ],
          },
        },
        {
          name: "Beban Bunga Tahunan (% PDB)",
          type: "bar",
          yAxisIndex: 1,
          barWidth: "46%",
          data: interestBills,
          itemStyle: { color: "rgba(180, 83, 9, 0.35)" },
        },
      ],
    };
  }, [debtOutcome]);

  // Tab 3 ECharts: Global Debt Benchmarks
  const benchmarkChartOption = useMemo<echarts.EChartsCoreOption>(() => {
    const isDebt = benchmarkMetric === "debtToGdpPct";
    const sorted = [...GLOBAL_DEBT_BENCHMARKS].sort((a, b) =>
      isDebt ? b.debtToGdpPct - a.debtToGdpPct : a.fiscalBalancePct - b.fiscalBalancePct
    );

    return {
      ...TERMINAL_CHART_BASE,
      legend: { show: false },
      grid: { top: 24, left: 24, right: 36, bottom: 26, containLabel: true },
      tooltip: {
        trigger: "axis",
        axisPointer: { type: "shadow" },
        backgroundColor: "#FFFFFF",
        borderColor: "#121212",
        borderWidth: 1,
        textStyle: { color: "#121212", fontSize: 11 },
        formatter: (paramsArr: any) => {
          const item = Array.isArray(paramsArr) ? paramsArr[0] : paramsArr;
          const row = sorted[item.dataIndex];
          if (!row) return "";
          return `<strong>${row.country} (${row.region})</strong><br/>Utang/PDB: ${row.debtToGdpPct}%<br/>Defisit Fiskal: ${row.fiscalBalancePct}% PDB<br/><span style="color:#59554E">${row.noteId}</span>`;
        },
      },
      xAxis: {
        type: "value",
        axisLabel: { fontSize: 10, color: "#59554E", formatter: (v: number) => `${v}%` },
        splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
      },
      yAxis: {
        type: "category",
        inverse: true,
        data: sorted.map((r) => r.country),
        axisLabel: { fontSize: 11, color: "#121212" },
      },
      series: [
        {
          name: isDebt ? "Utang Publik (% PDB)" : "Keseimbangan Fiskal (% PDB)",
          type: "bar",
          barWidth: "60%",
          data: sorted.map((r) => ({
            value: isDebt ? r.debtToGdpPct : Math.abs(r.fiscalBalancePct),
            itemStyle: {
              color: r.code === "IDN" ? "#E3120B" : r.region === "ASEAN" ? "#146C43" : "#006BA2",
            },
          })),
          label: {
            show: true,
            position: "right",
            fontFamily: "IBM Plex Mono, monospace",
            fontSize: 10,
            color: "#121212",
            formatter: (p: any) => {
              const row = sorted[p.dataIndex];
              return isDebt ? `${row.debtToGdpPct}%` : `${row.fiscalBalancePct}%`;
            },
          },
        },
      ],
    };
  }, [benchmarkMetric]);

  return (
    <section
      id="fiscal-debt-simulator"
      className="glass-bento p-5 space-y-5"
      aria-label="Simulator Fiskal, Utang Publik dan Pengganda Keynes"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E6E2DA] pb-4">
        <div className="max-w-2xl">
          <p className="text-[11px] font-medium text-[#59554E]">
            Kebijakan Fiskal & APBN · Aturan 3% / 60% UU RI & Dinamika r − g
          </p>
          <h2 className="mt-1 font-serif text-xl font-bold leading-tight text-[#121212] text-balance">
            Simulator Fiskal, Utang Publik & Pengganda Keynes
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-[#59554E]">
            Lacak bagaimana stimulus APBN berputar di perekonomian lewat pengganda Keynes dan uji
            apakah rasio utang publik Indonesia tetap aman di bawah batas 60% PDB.
          </p>
        </div>

        {/* Mode Tabs */}
        <div
          role="tablist"
          aria-label="Mode simulator fiskal dan utang publik"
          className="flex flex-wrap items-center gap-1 rounded-md border border-[#D6D1C7] bg-[#FAF8F5] p-1"
        >
          {[
            { id: "multiplier" as FiscalTab, label: "Pengganda Keynes", icon: Layers },
            { id: "debt" as FiscalTab, label: "Utang Publik (r−g)", icon: TrendingUp },
            { id: "benchmark" as FiscalTab, label: "Global & Skenario", icon: Globe },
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

      {/* Quick Presets */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[11px] font-medium text-[#59554E]">Skenario cepat:</span>
        {FISCAL_PRESETS.map((preset) => {
          const active = preset.id === selectedPresetId;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => applyPreset(preset.id)}
              className={`whitespace-nowrap shrink-0 rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                active
                  ? "border-[#121212] bg-[#121212] text-white"
                  : "border-[#D6D1C7] bg-white text-[#3F3D39] hover:border-[#121212]"
              }`}
            >
              {preset.shortLabel}
            </button>
          );
        })}
      </div>

      {/* TAB 1: KEYNESIAN MULTIPLIER */}
      {activeTab === "multiplier" && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-stretch">
            <div className="lg:col-span-8">
              <ChartContainer
                title={`Gelombang Putaran Pengganda: ${activePreset.label}`}
                subtitle={`${activePreset.contextBadge} · Ronde R1–R8 menuju akumulasi total PDB`}
                option={multiplierChartOption}
                height={360}
              />
            </div>

            <div className="lg:col-span-4 flex flex-col justify-between gap-4 rounded-md border border-[#E6E2DA] bg-[#FAF8F5] p-4">
              <div className="space-y-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[#121212]">Instrumen Fiskal</label>
                  <div className="grid grid-cols-3 gap-1 rounded-md border border-[#D6D1C7] bg-white p-1">
                    {(
                      [
                        { id: "belanja", label: "Belanja" },
                        { id: "pajak", label: "Pajak" },
                        { id: "berimbang", label: "Berimbang" },
                      ] as Array<{ id: FiscalInstrument; label: string }>
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setMultParams((p) => ({ ...p, instrument: opt.id }))}
                        className={`min-h-[34px] whitespace-nowrap rounded px-2 py-1 text-[11px] font-medium transition-colors ${
                          multParams.instrument === opt.id
                            ? "bg-[#121212] text-white"
                            : "text-[#59554E] hover:bg-[#FAF8F5] hover:text-[#121212]"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <label htmlFor="fiscal-stim-slider" className="font-medium text-[#121212]">
                      Nilai Stimulus (ΔG / ΔT)
                    </label>
                    <span className="font-mono-tabular font-semibold text-[#121212]">
                      Rp{multParams.stimulusTrillion} T
                    </span>
                  </div>
                  <input
                    id="fiscal-stim-slider"
                    type="range"
                    min={20}
                    max={400}
                    step={10}
                    value={multParams.stimulusTrillion}
                    onChange={(e) =>
                      setMultParams((p) => ({ ...p, stimulusTrillion: Number(e.target.value) }))
                    }
                    className="w-full accent-[#121212]"
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <label htmlFor="fiscal-mpc-slider" className="font-medium text-[#121212]">
                      Kecenderungan Konsumsi (MPC)
                    </label>
                    <span className="font-mono-tabular font-semibold text-[#146C43]">
                      {multParams.mpc.toFixed(2)}
                    </span>
                  </div>
                  <input
                    id="fiscal-mpc-slider"
                    type="range"
                    min={0.3}
                    max={0.9}
                    step={0.02}
                    value={multParams.mpc}
                    onChange={(e) => setMultParams((p) => ({ ...p, mpc: Number(e.target.value) }))}
                    className="w-full accent-[#146C43]"
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <label htmlFor="fiscal-imp-slider" className="font-medium text-[#121212]">
                      Bocoran Impor (m)
                    </label>
                    <span className="font-mono-tabular font-semibold text-[#B45309]">
                      {Math.round(multParams.importPropensity * 100)}%
                    </span>
                  </div>
                  <input
                    id="fiscal-imp-slider"
                    type="range"
                    min={0}
                    max={40}
                    step={2}
                    value={Math.round(multParams.importPropensity * 100)}
                    onChange={(e) =>
                      setMultParams((p) => ({ ...p, importPropensity: Number(e.target.value) / 100 }))
                    }
                    className="w-full accent-[#B45309]"
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <label htmlFor="fiscal-co-slider" className="font-medium text-[#121212]">
                      Efek Crowding Out
                    </label>
                    <span className="font-mono-tabular font-semibold text-[#E3120B]">
                      {Math.round(multParams.crowdingOutShare * 100)}%
                    </span>
                  </div>
                  <input
                    id="fiscal-co-slider"
                    type="range"
                    min={0}
                    max={55}
                    step={5}
                    value={Math.round(multParams.crowdingOutShare * 100)}
                    onChange={(e) =>
                      setMultParams((p) => ({ ...p, crowdingOutShare: Number(e.target.value) / 100 }))
                    }
                    className="w-full accent-[#E3120B]"
                  />
                </div>

                <div className="rounded border border-[#E6E2DA] bg-white p-3 space-y-1">
                  <div className="text-[11px] font-semibold text-[#121212]">Intuisi Ekonomi</div>
                  <p className="text-[11px] leading-relaxed text-[#3F3D39]">
                    {multOutcome.narrativeId}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-[#E6E2DA] pt-3">
                <button
                  type="button"
                  onClick={() => applyPreset(activePreset.id)}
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

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <KpiCard
              title="Pengganda Bersih"
              value={`${multOutcome.netMultiplier.toFixed(2)}×`}
              deltaText={`Mentah ${multOutcome.activeRawMultiplier.toFixed(2)}×`}
              deltaTone={multOutcome.netMultiplier >= 1 ? "positive" : "warning"}
              meta={[`Perputaran domestik ρ = ${multOutcome.retentionRate.toFixed(2)}`]}
            />
            <KpiCard
              title="Tambahan PDB Total"
              value={`Rp${multOutcome.totalGdpImpact.toFixed(1)} T`}
              deltaTone="positive"
              meta={[`Dari stimulus Rp${multParams.stimulusTrillion} T`]}
            />
            <KpiCard
              title="Banding Belanja vs Pajak"
              value={`${multOutcome.rawSpendingMultiplier.toFixed(2)}× / ${multOutcome.rawTaxMultiplier.toFixed(2)}×`}
              deltaTone="neutral"
              meta={["Belanja selalu lebih besar dari potong pajak"]}
            />
            <KpiCard
              title="Anggaran Berimbang"
              value={`${multOutcome.rawBalancedMultiplier.toFixed(2)}×`}
              deltaTone="neutral"
              meta={["Bernilai 1,0× saat pajak t=0 & impor m=0"]}
            />
          </div>

          {showFormulas && (
            <div className="rounded-md border border-[#D6D1C7] bg-[#FAF8F5] p-4 space-y-2">
              <h3 className="font-serif text-sm font-bold text-[#121212]">
                Rumus Pengganda Ekonomi Terbuka
              </h3>
              <div className="grid grid-cols-1 gap-3 font-mono-tabular text-xs md:grid-cols-3">
                <div className="rounded border border-[#E6E2DA] bg-white p-2.5">
                  <div className="text-[10px] text-[#59554E]">Rasio Retensi Domestik</div>
                  <div className="mt-1 font-semibold text-[#121212]">
                    ρ = MPC·(1 − t) − m = {multOutcome.retentionRate.toFixed(2)}
                  </div>
                </div>
                <div className="rounded border border-[#E6E2DA] bg-white p-2.5">
                  <div className="text-[10px] text-[#59554E]">Pengganda Belanja (kG)</div>
                  <div className="mt-1 font-semibold text-[#146C43]">
                    kG = 1 / (1 − ρ) = {multOutcome.rawSpendingMultiplier.toFixed(2)}×
                  </div>
                </div>
                <div className="rounded border border-[#E6E2DA] bg-white p-2.5">
                  <div className="text-[10px] text-[#59554E]">Pengganda Pajak (|kT|)</div>
                  <div className="mt-1 font-semibold text-[#006BA2]">
                    |kT| = MPC / (1 − ρ) = {multOutcome.rawTaxMultiplier.toFixed(2)}×
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: PUBLIC DEBT DYNAMICS (r - g) */}
      {activeTab === "debt" && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-stretch">
            <div className="lg:col-span-8">
              <ChartContainer
                title="Proyeksi Rasio Utang Publik terhadap PDB (2025–2040)"
                subtitle="Hukum gerak utang: d(t+1) = ((1+r)/(1+g))·d(t) − keseimbangan primer"
                option={debtChartOption}
                height={365}
              />
            </div>

            <div className="lg:col-span-4 flex flex-col justify-between gap-4 rounded-md border border-[#E6E2DA] bg-[#FAF8F5] p-4">
              <div className="space-y-3">
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <label htmlFor="debt-r-slider" className="font-medium text-[#121212]">
                      Suku Bunga Utang Rata-Rata (r)
                    </label>
                    <span className="font-mono-tabular font-semibold text-[#E3120B]">
                      {debtParams.interestRatePct.toFixed(1)}%
                    </span>
                  </div>
                  <input
                    id="debt-r-slider"
                    type="range"
                    min={2.0}
                    max={12.0}
                    step={0.2}
                    value={debtParams.interestRatePct}
                    onChange={(e) =>
                      setDebtParams((p) => ({ ...p, interestRatePct: Number(e.target.value) }))
                    }
                    className="w-full accent-[#E3120B]"
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <label htmlFor="debt-g-slider" className="font-medium text-[#121212]">
                      Pertumbuhan PDB Nominal (g)
                    </label>
                    <span className="font-mono-tabular font-semibold text-[#146C43]">
                      {debtParams.nominalGrowthPct.toFixed(1)}%
                    </span>
                  </div>
                  <input
                    id="debt-g-slider"
                    type="range"
                    min={1.0}
                    max={12.0}
                    step={0.2}
                    value={debtParams.nominalGrowthPct}
                    onChange={(e) =>
                      setDebtParams((p) => ({ ...p, nominalGrowthPct: Number(e.target.value) }))
                    }
                    className="w-full accent-[#146C43]"
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <label htmlFor="debt-pb-slider" className="font-medium text-[#121212]">
                      Keseimbangan Primer (% PDB)
                    </label>
                    <span className="font-mono-tabular font-semibold text-[#B45309]">
                      {fmtSigned(debtParams.primaryBalancePct, 1, "%")}
                    </span>
                  </div>
                  <input
                    id="debt-pb-slider"
                    type="range"
                    min={-5.0}
                    max={3.0}
                    step={0.2}
                    value={debtParams.primaryBalancePct}
                    onChange={(e) =>
                      setDebtParams((p) => ({ ...p, primaryBalancePct: Number(e.target.value) }))
                    }
                    className="w-full accent-[#B45309]"
                  />
                  <div className="flex justify-between font-mono-tabular text-[10px] text-[#59554E]">
                    <span>Defisit −5%</span>
                    <span>Penstabil: {fmtSigned(debtOutcome.stabilizingPrimaryBalancePct, 2, "%")}</span>
                    <span>Surplus +3%</span>
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <label htmlFor="debt-d0-slider" className="font-medium text-[#121212]">
                      Rasio Utang Awal (d₀)
                    </label>
                    <span className="font-mono-tabular font-semibold text-[#006BA2]">
                      {debtParams.initialDebtPct.toFixed(1)}% PDB
                    </span>
                  </div>
                  <input
                    id="debt-d0-slider"
                    type="range"
                    min={20}
                    max={140}
                    step={1}
                    value={debtParams.initialDebtPct}
                    onChange={(e) =>
                      setDebtParams((p) => ({ ...p, initialDebtPct: Number(e.target.value) }))
                    }
                    className="w-full accent-[#006BA2]"
                  />
                </div>

                <div className="rounded border border-[#E6E2DA] bg-white p-3 space-y-1">
                  <div className="flex items-center justify-between text-[11px] font-semibold text-[#121212]">
                    <span>Diagnostik Keberlanjutan</span>
                    <span
                      className={`font-mono-tabular ${
                        debtOutcome.isSnowball ? "text-[#E3120B]" : "text-[#146C43]"
                      }`}
                    >
                      {debtOutcome.isSnowball ? "Bola Salju (r > g)" : "Terkendali (g ≥ r)"}
                    </span>
                  </div>
                  <p className="text-[11px] leading-relaxed text-[#3F3D39]">
                    {debtOutcome.narrativeId}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 border-t border-[#E6E2DA] pt-3">
                <input
                  type="text"
                  value={scenarioName}
                  onChange={(e) => setScenarioName(e.target.value)}
                  placeholder="Nama skenario APBN"
                  aria-label="Nama skenario fiskal yang akan disimpan"
                  className="min-w-0 flex-1 rounded border border-[#D6D1C7] bg-white px-2.5 py-1.5 text-xs text-[#121212] placeholder:text-[#787268] focus:border-[#121212] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleSaveScenario}
                  className="inline-flex min-h-[34px] shrink-0 items-center gap-1 whitespace-nowrap rounded bg-[#121212] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#333333]"
                >
                  <Save className="h-3.5 w-3.5" aria-hidden="true" />
                  Simpan
                </button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <KpiCard
              title="Rasio Utang 2040"
              value={`${debtOutcome.debt2040Pct.toFixed(1)}%`}
              deltaText={fmtSigned(debtOutcome.debt2040Pct - debtParams.initialDebtPct, 1, " poin")}
              deltaTone={debtOutcome.debt2040Pct >= 60 ? "negative" : debtOutcome.isRising ? "warning" : "positive"}
              meta={[`Dari awal ${debtParams.initialDebtPct.toFixed(1)}% PDB`]}
            />
            <KpiCard
              title="Selisih Bunga − Tumbuh"
              value={fmtSigned(debtOutcome.rateGrowthGapPct, 1, " poin %")}
              deltaTone={debtOutcome.isSnowball ? "negative" : "positive"}
              meta={[debtOutcome.isSnowball ? "Efek bola salju aktif" : "Pertumbuhan menekan rasio"]}
            />
            <KpiCard
              title="Primer Penstabil (pb*)"
              value={fmtSigned(debtOutcome.stabilizingPrimaryBalancePct, 2, "%")}
              deltaTone="neutral"
              meta={["Level agar utang tetap konstan"]}
            />
            <KpiCard
              title="Status Batas 60% UU RI"
              value={debtOutcome.breach60Year ? `Lampaui ${debtOutcome.breach60Year}` : "Aman ≤ 60%"}
              deltaTone={debtOutcome.breach60Year ? "negative" : "positive"}
              meta={["Aturan UU Keuangan Negara"]}
            />
          </div>
        </div>
      )}

      {/* TAB 3: GLOBAL BENCHMARKS & SAVED SCENARIOS */}
      {activeTab === "benchmark" && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <ChartContainer
                title="Perbandingan Utang Publik & Defisit: Indonesia vs ASEAN & Global"
                subtitle="Data ilustratif terkalibrasi secara struktural untuk pemahaman fiskal"
                option={benchmarkChartOption}
                height={330}
                rightSlot={
                  <div className="flex items-center gap-1 rounded border border-[#D6D1C7] bg-[#FAF8F5] p-0.5">
                    <button
                      type="button"
                      onClick={() => setBenchmarkMetric("debtToGdpPct")}
                      className={`whitespace-nowrap rounded px-2 py-1 text-[10px] font-medium ${
                        benchmarkMetric === "debtToGdpPct"
                          ? "bg-[#121212] text-white"
                          : "text-[#59554E] hover:text-[#121212]"
                      }`}
                    >
                      Utang % PDB
                    </button>
                    <button
                      type="button"
                      onClick={() => setBenchmarkMetric("fiscalBalancePct")}
                      className={`whitespace-nowrap rounded px-2 py-1 text-[10px] font-medium ${
                        benchmarkMetric === "fiscalBalancePct"
                          ? "bg-[#121212] text-white"
                          : "text-[#59554E] hover:text-[#121212]"
                      }`}
                    >
                      Defisit Fiskal
                    </button>
                  </div>
                }
              />
            </div>

            <div className="lg:col-span-5 flex flex-col gap-2.5">
              <h3 className="flex items-center gap-1.5 font-serif text-sm font-bold text-[#121212]">
                <Landmark className="h-4 w-4 text-[#E3120B]" aria-hidden="true" />
                Preset Skenario Kebijakan APBN
              </h3>
              <div className="divide-y divide-[#E6E2DA] rounded-md border border-[#E6E2DA] bg-[#FAF8F5]">
                {FISCAL_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => applyPreset(preset.id, "debt")}
                    className="group flex w-full items-start justify-between gap-3 px-3.5 py-2.5 text-left transition-colors hover:bg-white"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[#121212] group-hover:text-[#E3120B]">
                        {preset.label}
                      </div>
                      <p className="mt-0.5 text-[11px] leading-snug text-[#59554E]">
                        {preset.descriptionId}
                      </p>
                    </div>
                    <ArrowRight
                      className="mt-1 h-4 w-4 shrink-0 text-[#59554E] transition-transform group-hover:translate-x-0.5 group-hover:text-[#E3120B]"
                      aria-hidden="true"
                    />
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="rounded-md border border-[#E6E2DA] bg-white p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EDE9E0] pb-2.5">
              <div>
                <h3 className="font-serif text-sm font-bold text-[#121212]">
                  Perbandingan Skenario Fiskal Tersimpan
                </h3>
                <p className="text-[11px] text-[#59554E]">
                  Disimpan lokal di browser Anda ({savedScenarios.length}/6 slot).
                </p>
              </div>
              {savedScenarios.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setSavedScenarios(clearFiscalScenarios());
                    setStatusNotice("Semua skenario fiskal tersimpan telah dihapus.");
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
                Belum ada skenario fiskal tersimpan. Atur slider di tab Utang Publik (r−g) lalu tekan Simpan untuk membandingkan beberapa strategi APBN.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[600px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#E6E2DA] text-[11px] font-medium text-[#59554E]">
                      <th className="py-2 pr-3">Nama Skenario</th>
                      <th className="py-2 pr-3 text-right">Pengganda</th>
                      <th className="py-2 pr-3 text-right">r − g</th>
                      <th className="py-2 pr-3 text-right">Utang 2040</th>
                      <th className="py-2 pr-3 text-right">Batas 60%</th>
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
                          {sc.netMultiplier.toFixed(2)}×
                        </td>
                        <td
                          className={`py-2 pr-3 text-right ${
                            sc.rateGrowthGapPct > 0 ? "text-[#E3120B]" : "text-[#146C43]"
                          }`}
                        >
                          {fmtSigned(sc.rateGrowthGapPct, 1, " poin")}
                        </td>
                        <td className="py-2 pr-3 text-right font-semibold text-[#121212]">
                          {sc.debt2040Pct.toFixed(1)}%
                        </td>
                        <td
                          className={`py-2 pr-3 text-right font-sans text-[11px] font-medium ${
                            sc.breach60Year ? "text-[#E3120B]" : "text-[#146C43]"
                          }`}
                        >
                          {sc.breach60Year ? `Lampaui ${sc.breach60Year}` : "Aman"}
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
                              onClick={() => setSavedScenarios(deleteFiscalScenario(sc.id))}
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
