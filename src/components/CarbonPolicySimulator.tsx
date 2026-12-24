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
  CARBON_COUNTRY_PROFILES,
  CARBON_HISTORICAL_CASES,
  CARBON_PRESETS,
  CarbonHistoricalCase,
  CarbonInstrument,
  CarbonPolicyParams,
  CarbonPolicyStatus,
  DEFAULT_CARBON_PARAMS,
  INSTRUMENT_LABELS,
  RECYCLING_LABELS,
  RevenueRecyclingMode,
  SavedCarbonScenario,
  buildCarbonTaxSweep,
  buildSccSweep,
  clearCarbonScenarios,
  deleteCarbonScenario,
  loadSavedCarbonScenarios,
  runCarbonPolicySimulation,
  saveCarbonScenario,
} from "../engines/carbonPolicyEngine";

type CarbonTab = "externality" | "sensitivity" | "cases" | "scenarios";

function statusColor(status: CarbonPolicyStatus): string {
  if (status === "Optimal") return "#146C43";
  if (status === "Kurang Ketat") return "#B45309";
  if (status === "Terlalu Tinggi") return "#006BA2";
  return "#E3120B";
}

function statusTone(status: CarbonPolicyStatus): "positive" | "negative" | "neutral" {
  if (status === "Optimal") return "positive";
  if (status === "Tanpa Kebijakan") return "negative";
  return "neutral";
}

export function CarbonPolicySimulator() {
  const [activeTab, setActiveTab] = useState<CarbonTab>("externality");
  const [selectedProfileId, setSelectedProfileId] = useState<string>(
    CARBON_COUNTRY_PROFILES[0].id
  );
  const [params, setParams] = useState<CarbonPolicyParams>({
    ...DEFAULT_CARBON_PARAMS,
  });
  const [savedScenarios, setSavedScenarios] = useState<SavedCarbonScenario[]>(() =>
    loadSavedCarbonScenarios()
  );
  const [scenarioName, setScenarioName] = useState<string>("");
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const profile =
    CARBON_COUNTRY_PROFILES.find((p) => p.id === selectedProfileId) ??
    CARBON_COUNTRY_PROFILES[0];

  const outcome = useMemo(
    () => runCarbonPolicySimulation(profile, params),
    [profile, params]
  );

  const taxSweep = useMemo(
    () => buildCarbonTaxSweep(profile, params),
    [profile, params]
  );

  const sccSweep = useMemo(
    () => buildSccSweep(profile, params),
    [profile, params]
  );

  const handleSelectProfile = (id: string) => {
    const next = CARBON_COUNTRY_PROFILES.find((p) => p.id === id);
    if (!next) return;
    setSelectedProfileId(id);
    setParams((prev) => ({
      ...prev,
      instrument: next.defaultInstrument,
      recyclingMode: next.defaultRecycling,
      carbonPriceUsdPerTon: next.defaultCarbonPriceUsd,
      socialCostUsdPerTon: next.defaultSccUsd,
      coverageSharePct: next.defaultCoveragePct,
    }));
    setStatusNotice(`Profil ${next.shortLabel} aktif (emisi dasar ${next.baselineEmissionsMt} MtCO₂).`);
  };

  const handleApplyPreset = (presetId: string) => {
    const preset = CARBON_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setParams((prev) => ({ ...prev, ...preset.params }));
    setStatusNotice(`Preset "${preset.label}" diterapkan.`);
  };

  const handleReset = () => {
    setSelectedProfileId(CARBON_COUNTRY_PROFILES[0].id);
    setParams({ ...DEFAULT_CARBON_PARAMS });
    setStatusNotice("Parameter dikembalikan ke konfigurasi awal Indonesia.");
  };

  const handleLoadCase = (cs: CarbonHistoricalCase) => {
    setSelectedProfileId(cs.profileId);
    setParams({ ...cs.suggestedParams });
    setActiveTab("externality");
    setStatusNotice(`Studi kasus ${cs.jurisdiction} dimuat ke simulator.`);
  };

  const handleSaveScenario = () => {
    const label =
      scenarioName.trim() ||
      `${profile.shortLabel} · ${INSTRUMENT_LABELS[params.instrument]} ($${outcome.effectivePriceUsd.toFixed(0)})`;
    const next = saveCarbonScenario(label, profile, params, outcome);
    setSavedScenarios(next);
    setScenarioName("");
    setStatusNotice(`Skenario "${label}" tersimpan di browser.`);
  };

  const handleLoadScenario = (sc: SavedCarbonScenario) => {
    setSelectedProfileId(sc.profileId);
    setParams({ ...sc.params });
    setActiveTab("externality");
    setStatusNotice(`Skenario "${sc.name}" dimuat.`);
  };

  // Tab 1 Chart A: Pigouvian Externality Diagram (Demand, MPC, MSC, Policy Supply)
  const externalityOption = useMemo<echarts.EChartsCoreOption>(() => {
    return {
      ...TERMINAL_CHART_BASE,
      legend: { top: 0, textStyle: { fontSize: 10, color: "#4A4640" } },
      grid: { top: 44, left: 52, right: 24, bottom: 44, containLabel: true },
      tooltip: {
        trigger: "axis",
        backgroundColor: "#FFFFFF",
        borderColor: "#121212",
        borderWidth: 1,
        textStyle: { color: "#121212", fontSize: 11 },
      },
      xAxis: {
        type: "value",
        name: "Emisi Tahunan (MtCO₂)",
        nameLocation: "middle",
        nameGap: 26,
        min: 0,
        max: Math.ceil(outcome.qMarketMt * 1.08),
        splitLine: { lineStyle: { color: "#EDE9E0" } },
        axisLabel: { fontSize: 10, color: "#59554E" },
      },
      yAxis: {
        type: "value",
        name: "Harga / Biaya ($/tCO₂)",
        nameTextStyle: { fontSize: 10, color: "#59554E" },
        min: 0,
        splitLine: { lineStyle: { color: "#EDE9E0" } },
        axisLabel: { fontSize: 10, color: "#59554E" },
      },
      series: [
        {
          name: "Permintaan (Manfaat Marginal)",
          type: "line",
          showSymbol: false,
          data: outcome.demandCurve,
          lineStyle: { color: "#006BA2", width: 2.3 },
        },
        {
          name: "Biaya Privat (MPC)",
          type: "line",
          showSymbol: false,
          data: outcome.mpcCurve,
          lineStyle: { color: "#B45309", width: 2 },
        },
        {
          name: "Biaya Sosial (MSC = MPC + SCC)",
          type: "line",
          showSymbol: false,
          data: outcome.mscCurve,
          lineStyle: { color: "#E3120B", width: 2.2, type: "dashed" },
        },
        {
          name: "MPC + Kebijakan Aktif",
          type: "line",
          showSymbol: false,
          data: outcome.policySupplyCurve,
          lineStyle: { color: "#146C43", width: 2.2 },
        },
        {
          name: "Ekuilibrium Pasar (Qm)",
          type: "scatter",
          symbolSize: 10,
          data: [[outcome.qMarketMt, outcome.pMarketUsd]],
          itemStyle: { color: "#B45309", borderColor: "#FFFFFF", borderWidth: 1.5 },
        },
        {
          name: "Optimal Sosial (Q*)",
          type: "scatter",
          symbolSize: 10,
          data: [[outcome.qOptimalMt, outcome.pOptimalUsd]],
          itemStyle: { color: "#E3120B", borderColor: "#FFFFFF", borderWidth: 1.5 },
        },
        {
          name: "Hasil Kebijakan (Qp)",
          type: "scatter",
          symbolSize: 11,
          data: [[outcome.qPolicyMt, outcome.pPolicyUsd]],
          itemStyle: { color: "#146C43", borderColor: "#FFFFFF", borderWidth: 1.5 },
        },
      ],
    };
  }, [outcome]);

  // Tab 1 Chart B: 2025–2045 Decarbonization Pathway
  const pathwayOption = useMemo<echarts.EChartsCoreOption>(() => {
    const years = outcome.timeline2045.map((d) => String(d.year));
    return {
      ...TERMINAL_CHART_BASE,
      legend: { top: 0, textStyle: { fontSize: 10, color: "#4A4640" } },
      grid: { top: 42, left: 52, right: 48, bottom: 26, containLabel: true },
      xAxis: {
        type: "category",
        data: years,
        axisLabel: { fontSize: 10, color: "#59554E" },
      },
      yAxis: [
        {
          type: "value",
          name: "Emisi (MtCO₂)",
          nameTextStyle: { fontSize: 10, color: "#59554E" },
          splitLine: { lineStyle: { color: "#EDE9E0" } },
          axisLabel: { fontSize: 10, color: "#59554E" },
        },
        {
          type: "value",
          name: "Energi Bersih (%)",
          nameTextStyle: { fontSize: 10, color: "#146C43" },
          min: 0,
          max: 100,
          splitLine: { show: false },
          axisLabel: { fontSize: 10, color: "#59554E" },
        },
      ],
      series: [
        {
          name: "Emisi Baseline (BAU)",
          type: "line",
          smooth: true,
          symbol: "none",
          data: outcome.timeline2045.map((d) => d.baselineEmissionsMt),
          lineStyle: { color: "#9C968B", width: 1.8, type: "dashed" },
        },
        {
          name: "Emisi Dengan Kebijakan",
          type: "line",
          smooth: true,
          symbolSize: 4,
          data: outcome.timeline2045.map((d) => d.policyEmissionsMt),
          lineStyle: { color: "#006BA2", width: 2.3 },
          itemStyle: { color: "#006BA2" },
          areaStyle: { color: "rgba(0, 107, 162, 0.08)" },
        },
        {
          name: "Porsi Energi Bersih (%)",
          type: "line",
          yAxisIndex: 1,
          smooth: true,
          symbolSize: 4,
          data: outcome.timeline2045.map((d) => d.cleanEnergySharePct),
          lineStyle: { color: "#146C43", width: 2.2 },
          itemStyle: { color: "#146C43" },
        },
      ],
    };
  }, [outcome]);

  // Tab 2 Chart A: Carbon Tax Sweep (Inverted-U Welfare Peak at SCC!)
  const taxSweepOption = useMemo<echarts.EChartsCoreOption>(() => {
    return {
      ...TERMINAL_CHART_BASE,
      legend: { top: 0, textStyle: { fontSize: 10, color: "#4A4640" } },
      grid: { top: 40, left: 52, right: 48, bottom: 30, containLabel: true },
      xAxis: {
        type: "category",
        name: "Tarif Pajak Karbon ($/tCO₂)",
        nameLocation: "middle",
        nameGap: 20,
        data: taxSweep.map((p) => `$${p.taxUsd}`),
        axisLabel: { fontSize: 10, color: "#59554E" },
      },
      yAxis: [
        {
          type: "value",
          name: "Kesejahteraan Bersih ($Mlr)",
          nameTextStyle: { fontSize: 10, color: "#146C43" },
          splitLine: { lineStyle: { color: "#EDE9E0" } },
          axisLabel: { fontSize: 10, color: "#59554E" },
        },
        {
          type: "value",
          name: "Reduksi Emisi (%)",
          nameTextStyle: { fontSize: 10, color: "#006BA2" },
          min: 0,
          max: 100,
          splitLine: { show: false },
          axisLabel: { fontSize: 10, color: "#59554E" },
        },
      ],
      series: [
        {
          name: "Perubahan Kesejahteraan Bersih ($ Miliar)",
          type: "line",
          smooth: true,
          symbolSize: 6,
          data: taxSweep.map((p) => p.netWelfareGainBillionUsd),
          lineStyle: { color: "#146C43", width: 2.4 },
          itemStyle: { color: "#146C43" },
        },
        {
          name: "Reduksi Emisi (%)",
          type: "line",
          yAxisIndex: 1,
          smooth: true,
          symbolSize: 5,
          data: taxSweep.map((p) => p.emissionReductionPct),
          lineStyle: { color: "#006BA2", width: 2, type: "dashed" },
          itemStyle: { color: "#006BA2" },
        },
      ],
    };
  }, [taxSweep]);

  // Tab 2 Chart B: SCC Sensitivity Sweep
  const sccSweepOption = useMemo<echarts.EChartsCoreOption>(() => {
    return {
      ...TERMINAL_CHART_BASE,
      legend: { top: 0, textStyle: { fontSize: 10, color: "#4A4640" } },
      grid: { top: 40, left: 52, right: 48, bottom: 30, containLabel: true },
      xAxis: {
        type: "category",
        name: "Social Cost of Carbon ($/tCO₂)",
        nameLocation: "middle",
        nameGap: 20,
        data: sccSweep.map((p) => `$${p.sccUsd}`),
        axisLabel: { fontSize: 10, color: "#59554E" },
      },
      yAxis: [
        {
          type: "value",
          name: "DWL Pasar Bebas ($Mlr)",
          nameTextStyle: { fontSize: 10, color: "#E3120B" },
          splitLine: { lineStyle: { color: "#EDE9E0" } },
          axisLabel: { fontSize: 10, color: "#59554E" },
        },
        {
          type: "value",
          name: "Reduksi Optimal (%)",
          nameTextStyle: { fontSize: 10, color: "#B45309" },
          min: 0,
          max: 100,
          splitLine: { show: false },
          axisLabel: { fontSize: 10, color: "#59554E" },
        },
      ],
      series: [
        {
          name: "DWL Pasar Tanpa Kebijakan ($ Miliar)",
          type: "bar",
          barMaxWidth: 24,
          data: sccSweep.map((p) => p.dwlMarketBillionUsd),
          itemStyle: { color: "rgba(227, 18, 11, 0.65)" },
        },
        {
          name: "Reduksi Emisi Optimal (%)",
          type: "line",
          yAxisIndex: 1,
          smooth: true,
          symbolSize: 6,
          data: sccSweep.map((p) => p.optimalReductionPct),
          lineStyle: { color: "#B45309", width: 2.2 },
          itemStyle: { color: "#B45309" },
        },
      ],
    };
  }, [sccSweep]);

  // Tab 3 Chart: Global & Indonesia Carbon Pricing Benchmark
  const casesChartOption = useMemo<echarts.EChartsCoreOption>(() => {
    return {
      ...TERMINAL_CHART_BASE,
      legend: { top: 0, textStyle: { fontSize: 10, color: "#4A4640" } },
      grid: { top: 40, left: 48, right: 48, bottom: 32, containLabel: true },
      xAxis: {
        type: "category",
        data: CARBON_HISTORICAL_CASES.map((c) => c.jurisdiction),
        axisLabel: { fontSize: 10, color: "#59554E" },
      },
      yAxis: [
        {
          type: "value",
          name: "Harga Karbon ($/tCO₂)",
          nameTextStyle: { fontSize: 10, color: "#006BA2" },
          splitLine: { lineStyle: { color: "#EDE9E0" } },
          axisLabel: { fontSize: 10, color: "#59554E" },
        },
        {
          type: "value",
          name: "Cakupan Emisi (%)",
          nameTextStyle: { fontSize: 10, color: "#146C43" },
          min: 0,
          max: 100,
          splitLine: { show: false },
          axisLabel: { fontSize: 10, color: "#59554E" },
        },
      ],
      series: [
        {
          name: "Harga Karbon Efektif ($/tCO₂)",
          type: "bar",
          barMaxWidth: 28,
          data: CARBON_HISTORICAL_CASES.map((c) => c.histPriceUsd),
          itemStyle: { color: "#006BA2" },
        },
        {
          name: "Cakupan Emisi Nasional (%)",
          type: "line",
          yAxisIndex: 1,
          symbolSize: 8,
          data: CARBON_HISTORICAL_CASES.map((c) => c.histCoveragePct),
          lineStyle: { color: "#146C43", width: 2.2 },
          itemStyle: { color: "#146C43" },
        },
      ],
    };
  }, []);

  return (
    <section
      id="carbon-policy-simulator"
      className="scroll-mt-28 rounded-md border border-[#D6D1C7] bg-[#FFFFFF] p-5 md:p-6 space-y-5"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#EDE9E0] pb-4">
        <div className="space-y-1 max-w-3xl">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#59554E]">
            <span>Pertumbuhan &amp; Data</span>
            <span aria-hidden="true">·</span>
            <span>Eksternalitas Pigou &amp; Dekarbonisasi 2045</span>
            <span aria-hidden="true">·</span>
            <span>{profile.periodLabel}</span>
          </div>
          <h2 className="font-serif text-xl md:text-2xl font-bold text-[#121212] text-balance">
            Simulator Ekonomi Lingkungan &amp; Pajak Karbon
          </h2>
          <p className="text-sm text-[#59554E] leading-relaxed">
            Bandingkan instrumen Pajak Karbon Pigouvian, Cap-and-Trade, Subsidi Energi Bersih,
            serta skema daur ulang penerimaan (Dividen Tunai vs R&amp;D Hijau) terhadap deadweight
            loss, kesejahteraan sosial bersih, dan transisi energi Indonesia hingga 2045.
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
          aria-label="Tampilan Simulator Pajak Karbon"
          className="flex items-center gap-1 overflow-x-auto rounded-md border border-[#EDE9E0] bg-[#FAF8F5] p-1"
        >
          {(
            [
              { id: "externality", label: "Eksternalitas & Emisi", icon: Activity },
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
          {CARBON_COUNTRY_PROFILES.map((p) => {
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
          title="Reduksi Emisi Tahunan"
          value={`−${outcome.emissionReductionPct.toFixed(1)}%`}
          deltaText={`${outcome.qPolicyMt.toFixed(0)} vs ${outcome.qMarketMt.toFixed(0)} MtCO₂`}
          deltaTone={
            outcome.emissionReductionPct >= 25
              ? "positive"
              : outcome.emissionReductionPct > 5
              ? "neutral"
              : "negative"
          }
          meta={[`Harga efektif $${outcome.effectivePriceUsd.toFixed(1)}/t`]}
        />
        <KpiCard
          title="Kesejahteraan Sosial Bersih"
          value={`${outcome.netWelfareGainBillionUsd >= 0 ? "+" : ""}$${outcome.netWelfareGainBillionUsd.toFixed(2)}B`}
          deltaText={`DWL sisa $${outcome.dwlResidualBillionUsd.toFixed(2)}B`}
          deltaTone={
            outcome.policyStatusLabel === "Optimal"
              ? "positive"
              : outcome.netWelfareGainBillionUsd >= 0
              ? "neutral"
              : "negative"
          }
          meta={[`Status: ${outcome.policyStatusLabel}`]}
        />
        <KpiCard
          title="Fiskal Bersih Tahunan"
          value={`${outcome.fiscalNetBillionUsd >= 0 ? "+" : ""}$${outcome.fiscalNetBillionUsd.toFixed(2)}B`}
          deltaText={`Pajak $${outcome.revenueBillionUsd.toFixed(2)}B · Subsidi $${outcome.subsidyCostBillionUsd.toFixed(2)}B`}
          deltaTone={outcome.fiscalNetBillionUsd >= 0 ? "positive" : "neutral"}
          meta={[outcome.bottom40NetLabel]}
        />
        <KpiCard
          title="Porsi Energi Bersih 2045"
          value={`${outcome.cleanShare2045Pct.toFixed(1)}%`}
          deltaText={`Awal ${profile.cleanEnergySharePct}%`}
          deltaTone={outcome.cleanShare2045Pct >= 50 ? "positive" : "neutral"}
          meta={[`Batu bara awal ${profile.coalIntensityPct}%`]}
        />
      </div>

      {/* TAB 1: EXTERNALITY & EMISSIONS */}
      {activeTab === "externality" && (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-12 items-start">
          <div className="xl:col-span-8 space-y-4">
            <ChartContainer
              title={`Keseimbangan Eksternalitas Pigouvian — ${profile.country}`}
              subtitle="Perbandingan ekuilibrium pasar bebas (Qm), optimal sosial (Q* di MSC), dan hasil kebijakan aktif (Qp)"
              option={externalityOption}
              height={320}
            />
            <ChartContainer
              title="Lintasan Dekarbonisasi & Porsi Energi Bersih (2025–2045)"
              subtitle="Dampak gabungan sinyal harga karbon, pembelajaran teknologi, dan daur ulang penerimaan"
              option={pathwayOption}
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
                  aria-label="Nama skenario pajak karbon"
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
              <div className="text-xs font-semibold text-[#121212]">Preset Kebijakan Cepat</div>
              <div className="grid grid-cols-2 gap-1.5">
                {CARBON_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleApplyPreset(preset.id)}
                    title={preset.description}
                    className="rounded border border-[#D6D1C7] bg-[#FFFFFF] px-2.5 py-2 text-left text-xs font-medium text-[#121212] transition-colors hover:border-[#146C43] hover:text-[#146C43] whitespace-nowrap truncate"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Instrument */}
            <div className="space-y-2">
              <div className="text-xs font-semibold text-[#121212]">Instrumen Kebijakan Iklim</div>
              <div className="grid grid-cols-2 gap-1.5">
                {(Object.keys(INSTRUMENT_LABELS) as CarbonInstrument[]).map((inst) => {
                  const active = params.instrument === inst;
                  return (
                    <button
                      key={inst}
                      type="button"
                      onClick={() => setParams((p) => ({ ...p, instrument: inst }))}
                      className={`rounded border px-2 py-1.5 text-[11px] font-medium transition-colors whitespace-nowrap truncate ${
                        active
                          ? "border-[#146C43] bg-[#146C43] text-[#FFFFFF]"
                          : "border-[#D6D1C7] bg-[#FFFFFF] text-[#59554E] hover:border-[#121212] hover:text-[#121212]"
                      }`}
                    >
                      {INSTRUMENT_LABELS[inst]}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Revenue Recycling */}
            <div className="space-y-2">
              <div className="text-xs font-semibold text-[#121212]">Daur Ulang Penerimaan</div>
              <div className="grid grid-cols-1 gap-1.5">
                {(Object.keys(RECYCLING_LABELS) as RevenueRecyclingMode[]).map((mode) => {
                  const active = params.recyclingMode === mode;
                  return (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setParams((p) => ({ ...p, recyclingMode: mode }))}
                      className={`rounded border px-2.5 py-1.5 text-left text-[11px] font-medium transition-colors whitespace-nowrap truncate ${
                        active
                          ? "border-[#006BA2] bg-[#006BA2] text-[#FFFFFF]"
                          : "border-[#D6D1C7] bg-[#FFFFFF] text-[#59554E] hover:border-[#121212] hover:text-[#121212]"
                      }`}
                    >
                      {RECYCLING_LABELS[mode]}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-3 pt-1">
              {(params.instrument === "tax" || params.instrument === "hybrid") && (
                <SliderControl
                  id="cb-tax"
                  label="Tarif Pajak Karbon"
                  valueDisplay={`$${params.carbonPriceUsdPerTon}/t`}
                  min={0}
                  max={160}
                  step={5}
                  value={params.carbonPriceUsdPerTon}
                  onChange={(v) => setParams((p) => ({ ...p, carbonPriceUsdPerTon: v }))}
                />
              )}
              {params.instrument === "cap" && (
                <SliderControl
                  id="cb-cap"
                  label="Target Pangkas Kuota Emisi"
                  valueDisplay={`−${params.capReductionPct}%`}
                  min={5}
                  max={75}
                  step={5}
                  value={params.capReductionPct}
                  onChange={(v) => setParams((p) => ({ ...p, capReductionPct: v }))}
                />
              )}
              {(params.instrument === "subsidy" || params.instrument === "hybrid") && (
                <SliderControl
                  id="cb-sub"
                  label="Subsidi Energi Bersih (Ekuivalen)"
                  valueDisplay={`$${params.subsidyUsdPerTonEq}/t`}
                  min={0}
                  max={80}
                  step={5}
                  value={params.subsidyUsdPerTonEq}
                  onChange={(v) => setParams((p) => ({ ...p, subsidyUsdPerTonEq: v }))}
                />
              )}
              <SliderControl
                id="cb-scc"
                label="Social Cost of Carbon (SCC)"
                valueDisplay={`$${params.socialCostUsdPerTon}/t`}
                min={20}
                max={200}
                step={5}
                value={params.socialCostUsdPerTon}
                onChange={(v) => setParams((p) => ({ ...p, socialCostUsdPerTon: v }))}
                hint="Kesejahteraan mencapai puncak saat tarif = SCC"
              />
              <SliderControl
                id="cb-cov"
                label="Cakupan Emisi Nasional"
                valueDisplay={`${params.coverageSharePct}%`}
                min={25}
                max={100}
                step={5}
                value={params.coverageSharePct}
                onChange={(v) => setParams((p) => ({ ...p, coverageSharePct: v }))}
              />
              <SliderControl
                id="cb-learn"
                label="Laju Belajar Teknologi Bersih"
                valueDisplay={`${params.techLearningRatePct.toFixed(1)}%/thn`}
                min={5}
                max={50}
                step={1}
                value={Math.round(params.techLearningRatePct * 10)}
                onChange={(v) => setParams((p) => ({ ...p, techLearningRatePct: v / 10 }))}
              />
            </div>

            <div className="border-t border-[#E6E2DA] pt-3 space-y-1.5 text-[11px] text-[#59554E] font-mono tabular-nums">
              <div className="flex justify-between">
                <span>DWL Pasar Tanpa Kebijakan</span>
                <span className="text-[#E3120B]">${outcome.dwlMarketBillionUsd.toFixed(2)}B</span>
              </div>
              <div className="flex justify-between">
                <span>DWL Tersisa (Residual)</span>
                <span className="text-[#121212]">${outcome.dwlResidualBillionUsd.toFixed(2)}B</span>
              </div>
              <div className="flex justify-between">
                <span>Emisi Optimal Sosial (Q*)</span>
                <span className="text-[#146C43]">{outcome.qOptimalMt.toFixed(0)} MtCO₂</span>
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
              title="Sensitivitas Tarif Pajak Karbon ($0–$160/tCO₂)"
              subtitle="Kurva cekung (inverted-U) membuktikan kesejahteraan bersih maksimum tepat saat tarif = SCC"
              option={taxSweepOption}
              height={300}
            />
            <ChartContainer
              title="Sensitivitas Social Cost of Carbon ($20–$200/tCO₂)"
              subtitle="Semakin tinggi kerusakan sosial karbon, semakin besar DWL pasar bebas dan reduksi optimal"
              option={sccSweepOption}
              height={300}
            />
          </div>

          <div className="overflow-x-auto rounded-md border border-[#EDE9E0]">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#FAF8F5] text-[#59554E] border-b border-[#EDE9E0]">
                <tr>
                  <th className="px-3.5 py-2.5 font-medium">Tarif Pajak Karbon</th>
                  <th className="px-3.5 py-2.5 font-medium text-right">Reduksi Emisi</th>
                  <th className="px-3.5 py-2.5 font-medium text-right">Kesejahteraan Bersih</th>
                  <th className="px-3.5 py-2.5 font-medium text-right">DWL Tersisa</th>
                  <th className="px-3.5 py-2.5 font-medium text-right">Penerimaan Pajak</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDE9E0] font-mono tabular-nums">
                {taxSweep.map((row) => {
                  const isOptimal =
                    Math.abs(row.taxUsd - params.socialCostUsdPerTon) <= 10;
                  return (
                    <tr
                      key={row.taxUsd}
                      className={isOptimal ? "bg-[#FAF8F5]" : "hover:bg-[#FAF8F5]/60"}
                    >
                      <td className="px-3.5 py-2 text-[#121212] font-medium">
                        ${row.taxUsd}/tCO₂{isOptimal ? " (sekitar SCC)" : ""}
                      </td>
                      <td className="px-3.5 py-2 text-right text-[#006BA2]">
                        −{row.emissionReductionPct.toFixed(1)}%
                      </td>
                      <td className="px-3.5 py-2 text-right text-[#146C43]">
                        {row.netWelfareGainBillionUsd >= 0 ? "+" : ""}$
                        {row.netWelfareGainBillionUsd.toFixed(2)}B
                      </td>
                      <td className="px-3.5 py-2 text-right text-[#E3120B]">
                        ${row.dwlResidualBillionUsd.toFixed(2)}B
                      </td>
                      <td className="px-3.5 py-2 text-right text-[#121212]">
                        ${row.revenueBillionUsd.toFixed(2)}B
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
            title="Perbandingan Harga Karbon Efektif & Cakupan Emisi Global"
            subtitle="Benchmark kebijakan iklim lintas yurisdiksi dibandingkan transisi bertahap Indonesia"
            option={casesChartOption}
            height={280}
          />
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {CARBON_HISTORICAL_CASES.map((cs) => (
              <article
                key={cs.id}
                className="flex flex-col justify-between rounded-md border border-[#D6D1C7] bg-[#FAF8F5] p-4 space-y-3"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs text-[#59554E]">
                    <span>{cs.period}</span>
                    <span
                      className="font-semibold"
                      style={{ color: statusColor(cs.statusLabel as CarbonPolicyStatus) }}
                    >
                      {cs.statusLabel}
                    </span>
                  </div>
                  <div>
                    <h3 className="font-serif text-base font-bold text-[#121212]">
                      {cs.jurisdiction}
                    </h3>
                    <div className="text-xs text-[#59554E]">{cs.instrumentLabel}</div>
                  </div>
                  <p className="text-xs text-[#4A4640] leading-relaxed">{cs.keyLessonId}</p>
                </div>

                <div className="space-y-3 pt-2 border-t border-[#E6E2DA]">
                  <div className="grid grid-cols-3 gap-2 font-mono text-[11px] tabular-nums">
                    <div>
                      <div className="text-[#59554E]">Harga</div>
                      <div className="font-semibold text-[#006BA2]">${cs.histPriceUsd}/t</div>
                    </div>
                    <div>
                      <div className="text-[#59554E]">Cakupan</div>
                      <div className="font-semibold text-[#121212]">{cs.histCoveragePct}%</div>
                    </div>
                    <div>
                      <div className="text-[#59554E]">EBT Awal</div>
                      <div className="font-semibold text-[#146C43]">{cs.histCleanSharePct}%</div>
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
              Simpan hingga 6 konfigurasi kebijakan iklim untuk membandingkan efisiensi reduksi
              emisi, kesejahteraan sosial bersih, dan porsi energi bersih 2045.
            </p>
            {savedScenarios.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setSavedScenarios(clearCarbonScenarios());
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
                Atur instrumen pada tab Eksternalitas &amp; Emisi lalu klik Simpan Skenario untuk
                mulai membandingkan.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-md border border-[#EDE9E0]">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#FAF8F5] text-[#59554E] border-b border-[#EDE9E0]">
                  <tr>
                    <th className="px-3.5 py-2.5 font-medium">Nama Skenario</th>
                    <th className="px-3.5 py-2.5 font-medium">Profil &amp; Instrumen</th>
                    <th className="px-3.5 py-2.5 font-medium text-right">Harga Efektif</th>
                    <th className="px-3.5 py-2.5 font-medium text-right">Reduksi Emisi</th>
                    <th className="px-3.5 py-2.5 font-medium text-right">Kesejahteraan</th>
                    <th className="px-3.5 py-2.5 font-medium text-right">EBT 2045</th>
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
                        {sc.countryLabel} · {sc.instrumentLabel}
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-[#006BA2]">
                        ${sc.effectivePriceUsd.toFixed(0)}/t
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-[#121212]">
                        −{sc.emissionReductionPct.toFixed(1)}%
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-[#146C43]">
                        {sc.netWelfareGainBillionUsd >= 0 ? "+" : ""}$
                        {sc.netWelfareGainBillionUsd.toFixed(2)}B
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-[#146C43]">
                        {sc.cleanShare2045Pct.toFixed(1)}%
                      </td>
                      <td
                        className="px-3.5 py-2.5 text-right font-semibold"
                        style={{ color: statusColor(sc.policyStatusLabel) }}
                      >
                        {sc.policyStatusLabel}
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
                            onClick={() => setSavedScenarios(deleteCarbonScenario(sc.id))}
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
        className="w-full accent-[#146C43] cursor-pointer"
      />
      {hint && <div className="text-[11px] text-[#59554E]">{hint}</div>}
    </div>
  );
}
