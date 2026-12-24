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
  COMMODITY_PRESETS,
  COUNTRY_COMMODITY_PROFILES,
  CommodityPolicyParams,
  DEFAULT_COMMODITY_PARAMS,
  DutchDiseaseRiskLevel,
  HISTORICAL_CASE_STUDIES,
  HistoricalCaseStudy,
  SHOCK_PATTERN_LABELS,
  SavedCommodityScenario,
  ShockPattern,
  buildShockSensitivitySweep,
  buildSwfSensitivitySweep,
  clearCommodityScenarios,
  deleteCommodityScenario,
  loadSavedCommodityScenarios,
  runCommodityCycleSimulation,
  saveCommodityScenario,
} from "../engines/commodityCycleEngine";

type CommodityTab = "dynamics" | "sensitivity" | "cases" | "scenarios";

function fmtSigned(n: number, decimals = 1, suffix = ""): string {
  const sign = n > 0 ? "+" : "";
  return `${sign}${n.toFixed(decimals)}${suffix}`;
}

function riskColor(level: DutchDiseaseRiskLevel): string {
  if (level === "Rendah") return "#146C43";
  if (level === "Moderat") return "#B45309";
  if (level === "Tinggi") return "#E3120B";
  return "#75050A";
}

function riskDeltaTone(level: DutchDiseaseRiskLevel): "positive" | "negative" | "neutral" {
  if (level === "Rendah") return "positive";
  if (level === "Moderat") return "neutral";
  return "negative";
}

export function CommodityCycleSimulator() {
  const [activeTab, setActiveTab] = useState<CommodityTab>("dynamics");
  const [selectedProfileId, setSelectedProfileId] = useState<string>(
    COUNTRY_COMMODITY_PROFILES[0].id
  );
  const [params, setParams] = useState<CommodityPolicyParams>({
    ...DEFAULT_COMMODITY_PARAMS,
  });
  const [savedScenarios, setSavedScenarios] = useState<SavedCommodityScenario[]>(() =>
    loadSavedCommodityScenarios()
  );
  const [scenarioName, setScenarioName] = useState<string>("");
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const profile =
    COUNTRY_COMMODITY_PROFILES.find((p) => p.id === selectedProfileId) ??
    COUNTRY_COMMODITY_PROFILES[0];

  const outcome = useMemo(
    () => runCommodityCycleSimulation(profile, params),
    [profile, params]
  );

  const swfSweep = useMemo(
    () => buildSwfSensitivitySweep(profile, params),
    [profile, params]
  );

  const shockSweep = useMemo(
    () => buildShockSensitivitySweep(profile, params),
    [profile, params]
  );

  const handleSelectProfile = (id: string) => {
    const next = COUNTRY_COMMODITY_PROFILES.find((p) => p.id === id);
    if (!next) return;
    setSelectedProfileId(id);
    setParams((prev) => ({
      ...prev,
      resourceMovementElasticity: next.defaultResourceElasticity,
    }));
    setStatusNotice(`Profil ${next.shortLabel} aktif (${next.commodityFocus}).`);
  };

  const handleApplyPreset = (presetId: string) => {
    const preset = COMMODITY_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setParams((prev) => ({ ...prev, ...preset.params }));
    setStatusNotice(`Preset "${preset.label}" diterapkan.`);
  };

  const handleReset = () => {
    setSelectedProfileId(COUNTRY_COMMODITY_PROFILES[0].id);
    setParams({ ...DEFAULT_COMMODITY_PARAMS });
    setStatusNotice("Parameter dikembalikan ke konfigurasi awal Indonesia.");
  };

  const handleLoadCaseStudy = (cs: HistoricalCaseStudy) => {
    setSelectedProfileId(cs.profileId);
    setParams({ ...cs.suggestedParams });
    setActiveTab("dynamics");
    setStatusNotice(`Studi kasus ${cs.country} (${cs.period}) dimuat ke simulator.`);
  };

  const handleSaveScenario = () => {
    const label =
      scenarioName.trim() ||
      `${profile.shortLabel} · SWF ${Math.round(params.swfSavingShare * 100)}%`;
    const next = saveCommodityScenario(label, profile, params, outcome);
    setSavedScenarios(next);
    setScenarioName("");
    setStatusNotice(`Skenario "${label}" tersimpan di browser.`);
  };

  const handleLoadScenario = (sc: SavedCommodityScenario) => {
    setSelectedProfileId(sc.profileId);
    setParams({ ...sc.params });
    setActiveTab("dynamics");
    setStatusNotice(`Skenario "${sc.name}" dimuat.`);
  };

  // Tab 1 Chart A: 3-Sector Output & Real Exchange Rate (20-year horizon)
  const sectorOption = useMemo<echarts.EChartsCoreOption>(() => {
    const years = outcome.timeline.map((d) => d.label);
    return {
      ...TERMINAL_CHART_BASE,
      legend: {
        top: 0,
        textStyle: { fontSize: 10, color: "#4A4640" },
      },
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
        axisLine: { lineStyle: { color: "#D6D1C7" } },
      },
      yAxis: [
        {
          type: "value",
          name: "Indeks (Thn 0 = 100)",
          nameTextStyle: { fontSize: 10, color: "#59554E" },
          min: (val: { min: number }) => Math.max(40, Math.floor((val.min - 6) / 5) * 5),
          max: (val: { max: number }) => Math.ceil((val.max + 6) / 5) * 5,
          splitLine: { lineStyle: { color: "#EDE9E0" } },
          axisLabel: { fontSize: 10, color: "#59554E" },
        },
        {
          type: "value",
          name: "Harga Komoditas",
          nameTextStyle: { fontSize: 10, color: "#59554E" },
          min: 30,
          max: (val: { max: number }) => Math.max(140, Math.ceil((val.max + 10) / 10) * 10),
          splitLine: { show: false },
          axisLabel: { fontSize: 10, color: "#59554E" },
        },
      ],
      series: [
        {
          name: "Manufaktur (Lagging)",
          type: "line",
          smooth: true,
          symbolSize: 5,
          data: outcome.timeline.map((d) => d.manufacturingIndex),
          lineStyle: { color: "#E3120B", width: 2.5 },
          itemStyle: { color: "#E3120B" },
          markLine: {
            silent: true,
            symbol: "none",
            lineStyle: { color: "#9C968B", type: "dashed", width: 1 },
            data: [{ yAxis: 100 }],
          },
        },
        {
          name: "Nilai Tukar Riil (RER)",
          type: "line",
          smooth: true,
          symbolSize: 4,
          data: outcome.timeline.map((d) => d.rerIndex),
          lineStyle: { color: "#006BA2", width: 2 },
          itemStyle: { color: "#006BA2" },
        },
        {
          name: "Non-Tradable (Jasa)",
          type: "line",
          smooth: true,
          symbolSize: 4,
          data: outcome.timeline.map((d) => d.nonTradableIndex),
          lineStyle: { color: "#B45309", width: 1.8 },
          itemStyle: { color: "#B45309" },
        },
        {
          name: "Sektor Komoditas",
          type: "line",
          smooth: true,
          symbolSize: 4,
          data: outcome.timeline.map((d) => d.commodityIndex),
          lineStyle: { color: "#146C43", width: 1.8, type: "dotted" },
          itemStyle: { color: "#146C43" },
        },
        {
          name: "Harga Komoditas Dunia",
          type: "line",
          yAxisIndex: 1,
          smooth: true,
          symbol: "none",
          data: outcome.timeline.map((d) => d.priceIndex),
          lineStyle: { color: "#66625A", width: 1.4, type: "dashed" },
          areaStyle: { color: "rgba(102, 98, 90, 0.06)" },
        },
      ],
    };
  }, [outcome]);

  // Tab 1 Chart B: Sovereign Wealth Fund (% GDP) & Fiscal Balance (% GDP)
  const fiscalSwfOption = useMemo<echarts.EChartsCoreOption>(() => {
    const years = outcome.timeline.map((d) => d.label);
    return {
      ...TERMINAL_CHART_BASE,
      legend: { top: 0, textStyle: { fontSize: 10, color: "#4A4640" } },
      grid: { top: 40, left: 48, right: 48, bottom: 26, containLabel: true },
      xAxis: {
        type: "category",
        data: years,
        axisLabel: { fontSize: 10, color: "#59554E" },
        axisLine: { lineStyle: { color: "#D6D1C7" } },
      },
      yAxis: [
        {
          type: "value",
          name: "Saldo SWF (% PDB)",
          nameTextStyle: { fontSize: 10, color: "#146C43" },
          splitLine: { lineStyle: { color: "#EDE9E0" } },
          axisLabel: { fontSize: 10, color: "#59554E" },
        },
        {
          type: "value",
          name: "Fiskal (% PDB)",
          nameTextStyle: { fontSize: 10, color: "#59554E" },
          splitLine: { show: false },
          axisLabel: { fontSize: 10, color: "#59554E" },
        },
      ],
      series: [
        {
          name: "Aset Dana Abadi (SWF)",
          type: "line",
          smooth: true,
          symbolSize: 4,
          data: outcome.timeline.map((d) => d.swfPctGdp),
          lineStyle: { color: "#146C43", width: 2.2 },
          itemStyle: { color: "#146C43" },
          areaStyle: { color: "rgba(20, 108, 67, 0.10)" },
        },
        {
          name: "Keseimbangan Fiskal (% PDB)",
          type: "bar",
          yAxisIndex: 1,
          barMaxWidth: 18,
          data: outcome.timeline.map((d) => ({
            value: d.fiscalBalancePctGdp,
            itemStyle: {
              color:
                d.fiscalBalancePctGdp >= 0
                  ? "rgba(0, 107, 162, 0.65)"
                  : "rgba(227, 18, 11, 0.65)",
            },
          })),
        },
      ],
    };
  }, [outcome]);

  // Tab 2 Chart A: SWF Saving Share Sensitivity Sweep
  const swfSweepOption = useMemo<echarts.EChartsCoreOption>(() => {
    const labels = swfSweep.map((p) => `${p.swfSavingPct}%`);
    return {
      ...TERMINAL_CHART_BASE,
      legend: { top: 0, textStyle: { fontSize: 10, color: "#4A4640" } },
      grid: { top: 40, left: 48, right: 48, bottom: 30, containLabel: true },
      xAxis: {
        type: "category",
        name: "Rasio Tabungan SWF",
        nameLocation: "middle",
        nameGap: 20,
        data: labels,
        axisLabel: { fontSize: 10, color: "#59554E" },
      },
      yAxis: [
        {
          type: "value",
          name: "Indeks Manufaktur",
          nameTextStyle: { fontSize: 10, color: "#59554E" },
          min: (v: { min: number }) => Math.floor((v.min - 4) / 2) * 2,
          max: (v: { max: number }) => Math.ceil((v.max + 4) / 2) * 2,
          splitLine: { lineStyle: { color: "#EDE9E0" } },
          axisLabel: { fontSize: 10, color: "#59554E" },
        },
        {
          type: "value",
          name: "RER Puncak (%)",
          nameTextStyle: { fontSize: 10, color: "#006BA2" },
          splitLine: { show: false },
          axisLabel: { fontSize: 10, color: "#59554E" },
        },
      ],
      series: [
        {
          name: "Indeks Manufaktur Akhir",
          type: "line",
          smooth: true,
          symbolSize: 6,
          data: swfSweep.map((p) => p.manufacturingEndIndex),
          lineStyle: { color: "#146C43", width: 2.3 },
          itemStyle: { color: "#146C43" },
        },
        {
          name: "Puncak Apresiasi RER (%)",
          type: "line",
          yAxisIndex: 1,
          smooth: true,
          symbolSize: 6,
          data: swfSweep.map((p) => p.peakRerAppreciationPct),
          lineStyle: { color: "#006BA2", width: 2.1, type: "dashed" },
          itemStyle: { color: "#006BA2" },
        },
      ],
    };
  }, [swfSweep]);

  // Tab 2 Chart B: Shock Amplitude Sensitivity Sweep
  const shockSweepOption = useMemo<echarts.EChartsCoreOption>(() => {
    const labels = shockSweep.map((p) => fmtSigned(p.shockAmplitudePct, 0, "%"));
    return {
      ...TERMINAL_CHART_BASE,
      legend: { top: 0, textStyle: { fontSize: 10, color: "#4A4640" } },
      grid: { top: 40, left: 48, right: 48, bottom: 30, containLabel: true },
      xAxis: {
        type: "category",
        name: "Amplitudo Guncangan Harga",
        nameLocation: "middle",
        nameGap: 20,
        data: labels,
        axisLabel: { fontSize: 10, color: "#59554E" },
      },
      yAxis: [
        {
          type: "value",
          name: "Skor Dutch Disease",
          nameTextStyle: { fontSize: 10, color: "#E3120B" },
          min: 0,
          max: 100,
          splitLine: { lineStyle: { color: "#EDE9E0" } },
          axisLabel: { fontSize: 10, color: "#59554E" },
        },
        {
          type: "value",
          name: "Fiskal Terburuk (% PDB)",
          nameTextStyle: { fontSize: 10, color: "#B45309" },
          splitLine: { show: false },
          axisLabel: { fontSize: 10, color: "#59554E" },
        },
      ],
      series: [
        {
          name: "Skor Risiko Dutch Disease",
          type: "line",
          smooth: true,
          symbolSize: 6,
          data: shockSweep.map((p) => p.dutchDiseaseScore),
          lineStyle: { color: "#E3120B", width: 2.3 },
          itemStyle: { color: "#E3120B" },
        },
        {
          name: "Defisit Fiskal Terburuk (% PDB)",
          type: "bar",
          yAxisIndex: 1,
          barMaxWidth: 22,
          data: shockSweep.map((p) => p.worstBustFiscalPct),
          itemStyle: { color: "rgba(180, 83, 9, 0.55)" },
        },
      ],
    };
  }, [shockSweep]);

  // Tab 3 Chart: Historical Benchmark Comparison (Peak RER vs Manufacturing Delta)
  const casesChartOption = useMemo<echarts.EChartsCoreOption>(() => {
    return {
      ...TERMINAL_CHART_BASE,
      legend: { top: 0, textStyle: { fontSize: 10, color: "#4A4640" } },
      grid: { top: 40, left: 48, right: 24, bottom: 32, containLabel: true },
      xAxis: {
        type: "category",
        data: HISTORICAL_CASE_STUDIES.map((c) => c.country),
        axisLabel: { fontSize: 10, color: "#59554E" },
      },
      yAxis: {
        type: "value",
        name: "Persentase (%)",
        nameTextStyle: { fontSize: 10, color: "#59554E" },
        splitLine: { lineStyle: { color: "#EDE9E0" } },
        axisLabel: { fontSize: 10, color: "#59554E" },
      },
      series: [
        {
          name: "Puncak Apresiasi RER (%)",
          type: "bar",
          barMaxWidth: 28,
          data: HISTORICAL_CASE_STUDIES.map((c) => c.histRerPeakPct),
          itemStyle: { color: "#006BA2" },
        },
        {
          name: "Perubahan Manufaktur (%)",
          type: "bar",
          barMaxWidth: 28,
          data: HISTORICAL_CASE_STUDIES.map((c) => c.histMfgDeltaPct),
          itemStyle: { color: "#E3120B" },
        },
      ],
    };
  }, []);

  const totalAllocated = Math.round((params.swfSavingShare + params.downstreamShare) * 100);

  return (
    <section
      id="commodity-cycle-simulator"
      className="scroll-mt-28 rounded-md border border-[#D6D1C7] bg-[#FFFFFF] p-5 md:p-6 space-y-5"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#EDE9E0] pb-4">
        <div className="space-y-1 max-w-3xl">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#59554E]">
            <span>Pasar &amp; Global</span>
            <span aria-hidden="true">·</span>
            <span>Model Corden–Neary (1982)</span>
            <span aria-hidden="true">·</span>
            <span>{profile.periodLabel}</span>
          </div>
          <h2 className="font-serif text-xl md:text-2xl font-bold text-[#121212] text-balance">
            Simulator Siklus Komoditas &amp; Dutch Disease
          </h2>
          <p className="text-sm text-[#59554E] leading-relaxed">
            Uji bagaimana lonjakan maupun kejatuhan harga komoditas memicu penguatan kurs riil,
            kontraksi manufaktur, serta peran Dana Abadi (SWF), aturan fiskal counter-cyclical,
            dan hilirisasi pada Indonesia dibanding acuan global.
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

      {/* Tab Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Tampilan Simulator Siklus Komoditas"
          className="flex items-center gap-1 overflow-x-auto rounded-md border border-[#EDE9E0] bg-[#FAF8F5] p-1"
        >
          {(
            [
              { id: "dynamics", label: "Dinamika & RER", icon: Activity },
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

        {/* Country selector strip */}
        <div className="flex items-center gap-1 overflow-x-auto">
          {COUNTRY_COMMODITY_PROFILES.map((p) => {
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
          title="Manufaktur Akhir (Thn 20)"
          value={outcome.manufacturingEndIndex.toFixed(1)}
          deltaText={`${fmtSigned(outcome.manufacturingChangePct, 1, "%")} vs dasar`}
          deltaTone={
            outcome.manufacturingChangePct >= 0
              ? "positive"
              : outcome.manufacturingChangePct > -6
              ? "neutral"
              : "negative"
          }
          meta={[`Titik terendah ${outcome.manufacturingTroughIndex.toFixed(1)}`]}
        />
        <KpiCard
          title="Puncak Apresiasi RER"
          value={fmtSigned(outcome.peakRerAppreciationPct, 1, "%")}
          deltaText={`Thn 20: ${fmtSigned(outcome.finalRerPctVsBase, 1, "%")}`}
          deltaTone={
            outcome.peakRerAppreciationPct <= 10
              ? "positive"
              : outcome.peakRerAppreciationPct <= 22
              ? "neutral"
              : "negative"
          }
          meta={[`Komoditas puncak ${outcome.peakCommodityIndex.toFixed(1)}`]}
        />
        <KpiCard
          title="Aset Dana Abadi (SWF)"
          value={`${outcome.finalSwfPctGdp.toFixed(1)}% PDB`}
          deltaText={`Fiskal terburuk ${outcome.worstBustFiscalPct.toFixed(1)}%`}
          deltaTone={outcome.finalSwfPctGdp >= 25 ? "positive" : "neutral"}
          meta={[`Bonus hilirisasi +${outcome.downstreamCumulativePct.toFixed(1)}%`]}
        />
        <KpiCard
          title="Risiko Dutch Disease"
          value={`${outcome.dutchDiseaseScore} / 100`}
          deltaText={`Status: ${outcome.dutchDiseaseRiskLabel}`}
          deltaTone={riskDeltaTone(outcome.dutchDiseaseRiskLabel)}
          meta={[`Profil ${profile.code}`, profile.commodityFocus]}
        />
      </div>

      {/* TAB 1: DYNAMICS & RER */}
      {activeTab === "dynamics" && (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-12 items-start">
          {/* Interactive Stage */}
          <div className="xl:col-span-8 space-y-4">
            <ChartContainer
              title={`Lintasan 3 Sektor & Nilai Tukar Riil — ${profile.country}`}
              subtitle="Indeks Thn 0 = 100 · Kenaikan RER menandakan apresiasi riil yang menekan daya saing manufaktur"
              option={sectorOption}
              height={320}
            />
            <ChartContainer
              title="Bantalan Dana Abadi (SWF) & Keseimbangan Fiskal"
              subtitle="Akumulasi aset antar-generasi (% PDB) terhadap risiko defisit ketika harga komoditas turun"
              option={fiscalSwfOption}
              height={240}
            />
            {/* Narrative & Inline Save */}
            <div className="rounded-md border border-[#EDE9E0] bg-[#FAF8F5] p-4 space-y-3">
              <p className="text-sm text-[#121212] leading-relaxed">{outcome.narrativeId}</p>
              <p className="text-xs text-[#59554E] leading-relaxed">{profile.noteId}</p>
              <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-[#E6E2DA]">
                <input
                  type="text"
                  value={scenarioName}
                  onChange={(e) => setScenarioName(e.target.value)}
                  placeholder="Beri nama skenario (opsional)..."
                  aria-label="Nama skenario siklus komoditas"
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
                {COMMODITY_PRESETS.map((preset) => (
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

            {/* Shock Pattern */}
            <div className="space-y-2">
              <div className="text-xs font-semibold text-[#121212]">Pola Siklus Harga Komoditas</div>
              <div className="grid grid-cols-2 gap-1.5">
                {(Object.keys(SHOCK_PATTERN_LABELS) as ShockPattern[]).map((pat) => {
                  const active = params.shockPattern === pat;
                  return (
                    <button
                      key={pat}
                      type="button"
                      onClick={() => setParams((p) => ({ ...p, shockPattern: pat }))}
                      className={`rounded border px-2 py-1.5 text-[11px] font-medium transition-colors whitespace-nowrap truncate ${
                        active
                          ? "border-[#006BA2] bg-[#006BA2] text-[#FFFFFF]"
                          : "border-[#D6D1C7] bg-[#FFFFFF] text-[#59554E] hover:border-[#121212] hover:text-[#121212]"
                      }`}
                    >
                      {SHOCK_PATTERN_LABELS[pat]}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Parameter Sliders */}
            <div className="space-y-3 pt-1">
              <SliderControl
                id="cc-shock"
                label="Amplitudo Guncangan Harga"
                valueDisplay={fmtSigned(params.shockAmplitudePct, 0, "%")}
                min={-40}
                max={120}
                step={5}
                value={params.shockAmplitudePct}
                onChange={(v) => setParams((p) => ({ ...p, shockAmplitudePct: v }))}
              />
              <SliderControl
                id="cc-swf"
                label="Tabungan Dana Abadi (SWF)"
                valueDisplay={`${Math.round(params.swfSavingShare * 100)}%`}
                min={0}
                max={85}
                step={5}
                value={Math.round(params.swfSavingShare * 100)}
                onChange={(v) => setParams((p) => ({ ...p, swfSavingShare: v / 100 }))}
                hint={`Total alokasi SWF + Hilirisasi: ${totalAllocated}%`}
              />
              <SliderControl
                id="cc-fiscal"
                label="Disiplin Fiskal Counter-Cyclical"
                valueDisplay={`${Math.round(params.fiscalRuleStrictness * 100)}%`}
                min={0}
                max={100}
                step={5}
                value={Math.round(params.fiscalRuleStrictness * 100)}
                onChange={(v) => setParams((p) => ({ ...p, fiscalRuleStrictness: v / 100 }))}
              />
              <SliderControl
                id="cc-downstream"
                label="Investasi Hilirisasi & Produktivitas"
                valueDisplay={`${Math.round(params.downstreamShare * 100)}%`}
                min={0}
                max={60}
                step={2}
                value={Math.round(params.downstreamShare * 100)}
                onChange={(v) => setParams((p) => ({ ...p, downstreamShare: v / 100 }))}
              />
              <SliderControl
                id="cc-fx"
                label="Sterilisasi Valas / Cadangan Devisa"
                valueDisplay={`${Math.round(params.fxSterilization * 100)}%`}
                min={0}
                max={80}
                step={5}
                value={Math.round(params.fxSterilization * 100)}
                onChange={(v) => setParams((p) => ({ ...p, fxSterilization: v / 100 }))}
              />
              <SliderControl
                id="cc-rm"
                label="Elastisitas Perpindahan Faktor"
                valueDisplay={params.resourceMovementElasticity.toFixed(2)}
                min={10}
                max={100}
                step={5}
                value={Math.round(params.resourceMovementElasticity * 100)}
                onChange={(v) =>
                  setParams((p) => ({ ...p, resourceMovementElasticity: v / 100 }))
                }
              />
              <SliderControl
                id="cc-return"
                label="Imbal Hasil Riil Tahunan SWF"
                valueDisplay={`${(params.swfRealReturn * 100).toFixed(1)}%`}
                min={10}
                max={60}
                step={5}
                value={Math.round(params.swfRealReturn * 1000)}
                onChange={(v) => setParams((p) => ({ ...p, swfRealReturn: v / 1000 }))}
              />
            </div>

            {totalAllocated > 95 && (
              <p className="text-[11px] text-[#B45309]">
                Catatan: Alokasi SWF dan hilirisasi melebihi 95%; mesin otomatis menormalkan
                proporsi dari total surplus windfall.
              </p>
            )}

            {/* Structural profile readout */}
            <div className="border-t border-[#E6E2DA] pt-3 space-y-1.5 text-[11px] text-[#59554E] font-mono tabular-nums">
              <div className="flex justify-between">
                <span>Porsi Sektor Komoditas</span>
                <span className="text-[#121212]">{profile.commoditySharePct}% PDB</span>
              </div>
              <div className="flex justify-between">
                <span>Porsi Manufaktur Awal</span>
                <span className="text-[#121212]">{profile.manufacturingSharePct}% PDB</span>
              </div>
              <div className="flex justify-between">
                <span>Ketergantungan Fiskal SDA</span>
                <span className="text-[#121212]">{Math.round(profile.fiscalDependence * 100)}%</span>
              </div>
              <div className="flex justify-between">
                <span>Tata Kelola Institusi</span>
                <span className="text-[#121212]">{profile.governanceScore.toFixed(2)} / 1.00</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: SENSITIVITY SWEEP */}
      {activeTab === "sensitivity" && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <ChartContainer
              title="Sensitivitas Rasio Tabungan Dana Abadi (0%–80%)"
              subtitle="Semakin besar surplus yang disterilkan ke SWF, semakin rendah tekanan apresiasi RER"
              option={swfSweepOption}
              height={300}
            />
            <ChartContainer
              title="Sensitivitas Amplitudo Guncangan Harga (-40% hingga +120%)"
              subtitle="Dampak non-linier besaran boom/bust terhadap skor Dutch Disease dan defisit fiskal"
              option={shockSweepOption}
              height={300}
            />
          </div>

          <div className="overflow-x-auto rounded-md border border-[#EDE9E0]">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#FAF8F5] text-[#59554E] border-b border-[#EDE9E0]">
                <tr>
                  <th className="px-3.5 py-2.5 font-medium">Tabungan SWF</th>
                  <th className="px-3.5 py-2.5 font-medium text-right">Puncak RER</th>
                  <th className="px-3.5 py-2.5 font-medium text-right">Manufaktur Thn 20</th>
                  <th className="px-3.5 py-2.5 font-medium text-right">Aset SWF Akhir</th>
                  <th className="px-3.5 py-2.5 font-medium text-right">Fiskal Terburuk</th>
                  <th className="px-3.5 py-2.5 font-medium text-right">Skor Risiko</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDE9E0] font-mono tabular-nums">
                {swfSweep.map((row) => {
                  const isNearCurrent =
                    Math.abs(row.swfSavingPct - params.swfSavingShare * 100) <= 5;
                  return (
                    <tr
                      key={row.swfSavingPct}
                      className={isNearCurrent ? "bg-[#FAF8F5]" : "hover:bg-[#FAF8F5]/60"}
                    >
                      <td className="px-3.5 py-2 text-[#121212] font-medium">
                        {row.swfSavingPct}%{isNearCurrent ? " (aktif)" : ""}
                      </td>
                      <td className="px-3.5 py-2 text-right text-[#006BA2]">
                        {fmtSigned(row.peakRerAppreciationPct, 1, "%")}
                      </td>
                      <td className="px-3.5 py-2 text-right text-[#121212]">
                        {row.manufacturingEndIndex.toFixed(1)}
                      </td>
                      <td className="px-3.5 py-2 text-right text-[#146C43]">
                        {row.finalSwfPctGdp.toFixed(1)}% PDB
                      </td>
                      <td className="px-3.5 py-2 text-right text-[#E3120B]">
                        {row.worstBustFiscalPct.toFixed(2)}% PDB
                      </td>
                      <td className="px-3.5 py-2 text-right text-[#121212]">
                        {row.dutchDiseaseScore} / 100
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
            title="Perbandingan Historis Apresiasi RER vs Kontraksi Manufaktur"
            subtitle="Ilustrasi empiris terkalibrasi dari enam episode boom komoditas global & Indonesia"
            option={casesChartOption}
            height={280}
          />
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {HISTORICAL_CASE_STUDIES.map((cs) => (
              <article
                key={cs.id}
                className="flex flex-col justify-between rounded-md border border-[#D6D1C7] bg-[#FAF8F5] p-4 space-y-3"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs text-[#59554E]">
                    <span>
                      {cs.period} · {cs.commodity}
                    </span>
                    <span
                      className="font-semibold"
                      style={{ color: riskColor(cs.outcomeLabel) }}
                    >
                      {cs.outcomeLabel}
                    </span>
                  </div>
                  <h3 className="font-serif text-base font-bold text-[#121212]">
                    {cs.country}
                  </h3>
                  <p className="text-xs text-[#4A4640] leading-relaxed">{cs.keyLessonId}</p>
                </div>

                <div className="space-y-3 pt-2 border-t border-[#E6E2DA]">
                  <div className="grid grid-cols-3 gap-2 font-mono text-[11px] tabular-nums">
                    <div>
                      <div className="text-[#59554E]">RER Puncak</div>
                      <div className="font-semibold text-[#006BA2]">
                        {fmtSigned(cs.histRerPeakPct, 0, "%")}
                      </div>
                    </div>
                    <div>
                      <div className="text-[#59554E]">Manufaktur</div>
                      <div className="font-semibold text-[#E3120B]">
                        {fmtSigned(cs.histMfgDeltaPct, 1, "%")}
                      </div>
                    </div>
                    <div>
                      <div className="text-[#59554E]">SWF</div>
                      <div className="font-semibold text-[#146C43]">
                        {cs.histSwfPctGdp.toFixed(0)}% PDB
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleLoadCaseStudy(cs)}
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

      {/* TAB 4: SAVED SCENARIOS */}
      {activeTab === "scenarios" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-[#59554E]">
              Simpan hingga 6 kombinasi parameter untuk membandingkan efek Dana Abadi, hilirisasi,
              dan guncangan harga secara berdampingan.
            </p>
            {savedScenarios.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setSavedScenarios(clearCommodityScenarios());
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
                Atur kebijakan pada tab Dinamika &amp; RER lalu klik Simpan Skenario untuk mulai
                membandingkan.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-md border border-[#EDE9E0]">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#FAF8F5] text-[#59554E] border-b border-[#EDE9E0]">
                  <tr>
                    <th className="px-3.5 py-2.5 font-medium">Nama Skenario</th>
                    <th className="px-3.5 py-2.5 font-medium">Profil &amp; Pola</th>
                    <th className="px-3.5 py-2.5 font-medium text-right">Manufaktur</th>
                    <th className="px-3.5 py-2.5 font-medium text-right">RER Puncak</th>
                    <th className="px-3.5 py-2.5 font-medium text-right">SWF Akhir</th>
                    <th className="px-3.5 py-2.5 font-medium text-right">Risiko</th>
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
                        {sc.countryLabel} · {sc.patternLabel}
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-[#121212]">
                        {sc.manufacturingEndIndex.toFixed(1)}
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-[#006BA2]">
                        {fmtSigned(sc.peakRerAppreciationPct, 1, "%")}
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-[#146C43]">
                        {sc.finalSwfPctGdp.toFixed(1)}%
                      </td>
                      <td
                        className="px-3.5 py-2.5 text-right font-mono tabular-nums font-semibold"
                        style={{ color: riskColor(sc.dutchDiseaseRiskLabel) }}
                      >
                        {sc.dutchDiseaseScore} · {sc.dutchDiseaseRiskLabel}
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
                            onClick={() => setSavedScenarios(deleteCommodityScenario(sc.id))}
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
