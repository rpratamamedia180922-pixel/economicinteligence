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
  AffordabilityLevel,
  DEFAULT_URBAN_PARAMS,
  SavedUrbanScenario,
  URBAN_CITY_PROFILES,
  URBAN_HISTORICAL_CASES,
  URBAN_PRESETS,
  UrbanHistoricalCase,
  UrbanPolicyParams,
  buildFarSensitivitySweep,
  buildLvtSensitivitySweep,
  clearUrbanScenarios,
  deleteUrbanScenario,
  loadSavedUrbanScenarios,
  runUrbanLandSimulation,
  saveUrbanScenario,
} from "../engines/urbanLandRentEngine";

type UrbanTab = "bidrent" | "sensitivity" | "cases" | "scenarios";

function affordColor(level: AffordabilityLevel): string {
  if (level === "Terjangkau") return "#146C43";
  if (level === "Moderat") return "#006BA2";
  if (level === "Terbebani") return "#B45309";
  return "#E3120B";
}

function affordTone(level: AffordabilityLevel): "positive" | "negative" | "neutral" {
  if (level === "Terjangkau") return "positive";
  if (level === "Moderat") return "neutral";
  return "negative";
}

export function UrbanLandRentSimulator() {
  const [activeTab, setActiveTab] = useState<UrbanTab>("bidrent");
  const [selectedProfileId, setSelectedProfileId] = useState<string>(
    URBAN_CITY_PROFILES[0].id
  );
  const [params, setParams] = useState<UrbanPolicyParams>({ ...DEFAULT_URBAN_PARAMS });
  const [savedScenarios, setSavedScenarios] = useState<SavedUrbanScenario[]>(() =>
    loadSavedUrbanScenarios()
  );
  const [scenarioName, setScenarioName] = useState<string>("");
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const profile =
    URBAN_CITY_PROFILES.find((p) => p.id === selectedProfileId) ??
    URBAN_CITY_PROFILES[0];

  const outcome = useMemo(
    () => runUrbanLandSimulation(profile, params),
    [profile, params]
  );

  const farSweep = useMemo(
    () => buildFarSensitivitySweep(profile, params),
    [profile, params]
  );

  const lvtSweep = useMemo(
    () => buildLvtSensitivitySweep(profile, params),
    [profile, params]
  );

  const handleSelectProfile = (id: string) => {
    const next = URBAN_CITY_PROFILES.find((p) => p.id === id);
    if (!next) return;
    setSelectedProfileId(id);
    setParams({
      commuteCostPerKm: next.defaultCommuteCost,
      transitEfficiencyPct: next.defaultTransitEfficiencyPct,
      maxFarRatio: next.defaultMaxFar,
      landValueTaxPct: next.defaultLvtPct,
      rentControlDiscountPct: next.defaultRentControlPct,
      publicHousingSharePct: next.defaultPublicHousingPct,
      agriculturalFloor: next.defaultAgriFloor,
    });
    setStatusNotice(`Profil kota ${next.shortLabel} aktif.`);
  };

  const handleApplyPreset = (presetId: string) => {
    const preset = URBAN_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setParams((prev) => ({ ...prev, ...preset.params }));
    setStatusNotice(`Preset "${preset.label}" diterapkan.`);
  };

  const handleReset = () => {
    setSelectedProfileId(URBAN_CITY_PROFILES[0].id);
    setParams({ ...DEFAULT_URBAN_PARAMS });
    setStatusNotice("Parameter dikembalikan ke konfigurasi awal Jabodetabek.");
  };

  const handleLoadCase = (cs: UrbanHistoricalCase) => {
    setSelectedProfileId(cs.profileId);
    setParams({ ...cs.suggestedParams });
    setActiveTab("bidrent");
    setStatusNotice(`Studi kasus ${cs.city} dimuat ke simulator.`);
  };

  const handleSaveScenario = () => {
    const label =
      scenarioName.trim() ||
      `${profile.shortLabel} · KLB ${params.maxFarRatio.toFixed(1)}×`;
    const next = saveUrbanScenario(label, profile, params, outcome);
    setSavedScenarios(next);
    setScenarioName("");
    setStatusNotice(`Skenario "${label}" tersimpan di browser.`);
  };

  const handleLoadScenario = (sc: SavedUrbanScenario) => {
    setSelectedProfileId(sc.profileId);
    setParams({ ...sc.params });
    setActiveTab("bidrent");
    setStatusNotice(`Skenario "${sc.name}" dimuat.`);
  };

  // Tab 1 Chart A: Bid-Rent Curves (Commercial, Baseline Res, Policy Res, Agricultural Floor)
  const bidRentOption = useMemo<echarts.EChartsCoreOption>(() => {
    const radii = outcome.profileByRadius.map((d) => d.label);
    return {
      ...TERMINAL_CHART_BASE,
      legend: { top: 0, textStyle: { fontSize: 10, color: "#4A4640" } },
      grid: { top: 44, left: 48, right: 24, bottom: 32, containLabel: true },
      xAxis: {
        type: "category",
        name: "Jarak dari Pusat Kota (CBD)",
        nameLocation: "middle",
        nameGap: 20,
        data: radii,
        axisLabel: { fontSize: 10, color: "#59554E" },
      },
      yAxis: {
        type: "value",
        name: "Indeks Sewa Lahan",
        nameTextStyle: { fontSize: 10, color: "#59554E" },
        min: 0,
        splitLine: { lineStyle: { color: "#EDE9E0" } },
        axisLabel: { fontSize: 10, color: "#59554E" },
      },
      series: [
        {
          name: "Komersial / Kantor",
          type: "line",
          smooth: true,
          symbol: "none",
          data: outcome.profileByRadius.map((d) => d.commercialRent),
          lineStyle: { color: "#E3120B", width: 2.2 },
        },
        {
          name: "Hunian Dasar (Tanpa Reformasi)",
          type: "line",
          smooth: true,
          symbol: "none",
          data: outcome.profileByRadius.map((d) => d.baselineResidentialRent),
          lineStyle: { color: "#9C968B", width: 1.7, type: "dashed" },
        },
        {
          name: "Hunian Kebijakan Aktif",
          type: "line",
          smooth: true,
          symbolSize: 4,
          data: outcome.profileByRadius.map((d) => d.policyResidentialRent),
          lineStyle: { color: "#006BA2", width: 2.5 },
          itemStyle: { color: "#006BA2" },
          markLine: {
            silent: true,
            symbol: "none",
            lineStyle: { color: "#B45309", type: "dashed", width: 1.5 },
            label: {
              formatter: `Sprawl r* ${outcome.urbanFringeKm.toFixed(1)} km`,
              color: "#B45309",
              fontSize: 10,
              position: "insideEndTop",
            },
            data: [{ xAxis: `${Math.min(30, Math.round(outcome.urbanFringeKm))} km` }],
          },
        },
        {
          name: "Nilai Lahan Pertanian (Rₐ)",
          type: "line",
          symbol: "none",
          data: outcome.profileByRadius.map((d) => d.agriculturalFloor),
          lineStyle: { color: "#146C43", width: 1.8, type: "dotted" },
        },
      ],
    };
  }, [outcome]);

  // Tab 1 Chart B: Total Household Cost (Rent + Commute) & FAR Building Density
  const densityOption = useMemo<echarts.EChartsCoreOption>(() => {
    const radii = outcome.profileByRadius.map((d) => d.label);
    return {
      ...TERMINAL_CHART_BASE,
      legend: { top: 0, textStyle: { fontSize: 10, color: "#4A4640" } },
      grid: { top: 40, left: 48, right: 48, bottom: 26, containLabel: true },
      xAxis: {
        type: "category",
        data: radii,
        axisLabel: { fontSize: 10, color: "#59554E" },
      },
      yAxis: [
        {
          type: "value",
          name: "Beban Total (Sewa+Komuter)",
          nameTextStyle: { fontSize: 10, color: "#B45309" },
          splitLine: { lineStyle: { color: "#EDE9E0" } },
          axisLabel: { fontSize: 10, color: "#59554E" },
        },
        {
          type: "value",
          name: "Kepadatan (KLB / FAR)",
          nameTextStyle: { fontSize: 10, color: "#146C43" },
          splitLine: { show: false },
          axisLabel: { fontSize: 10, color: "#59554E" },
        },
      ],
      series: [
        {
          name: "Beban Total Rumah Tangga",
          type: "line",
          smooth: true,
          symbolSize: 4,
          data: outcome.profileByRadius.map((d) => d.totalHouseholdCost),
          lineStyle: { color: "#B45309", width: 2.2 },
          itemStyle: { color: "#B45309" },
        },
        {
          name: "Kepadatan Bangunan (KLB)",
          type: "bar",
          yAxisIndex: 1,
          barMaxWidth: 16,
          data: outcome.profileByRadius.map((d) => d.buildingFarDensity),
          itemStyle: { color: "rgba(20, 108, 67, 0.55)" },
        },
      ],
    };
  }, [outcome]);

  // Tab 2 Chart A: FAR / Upzoning Sensitivity Sweep
  const farSweepOption = useMemo<echarts.EChartsCoreOption>(() => {
    return {
      ...TERMINAL_CHART_BASE,
      legend: { top: 0, textStyle: { fontSize: 10, color: "#4A4640" } },
      grid: { top: 40, left: 48, right: 48, bottom: 30, containLabel: true },
      xAxis: {
        type: "category",
        name: "Batas KLB / Upzoning",
        nameLocation: "middle",
        nameGap: 20,
        data: farSweep.map((p) => `${p.maxFar.toFixed(1)}×`),
        axisLabel: { fontSize: 10, color: "#59554E" },
      },
      yAxis: [
        {
          type: "value",
          name: "Sewa Inti (Indeks)",
          nameTextStyle: { fontSize: 10, color: "#006BA2" },
          splitLine: { lineStyle: { color: "#EDE9E0" } },
          axisLabel: { fontSize: 10, color: "#59554E" },
        },
        {
          type: "value",
          name: "Batas Kota r* (km)",
          nameTextStyle: { fontSize: 10, color: "#B45309" },
          splitLine: { show: false },
          axisLabel: { fontSize: 10, color: "#59554E" },
        },
      ],
      series: [
        {
          name: "Indeks Sewa Inti CBD",
          type: "line",
          smooth: true,
          symbolSize: 6,
          data: farSweep.map((p) => p.coreRentIndex),
          lineStyle: { color: "#006BA2", width: 2.3 },
          itemStyle: { color: "#006BA2" },
        },
        {
          name: "Batas Perluasan Kota r* (km)",
          type: "line",
          yAxisIndex: 1,
          smooth: true,
          symbolSize: 6,
          data: farSweep.map((p) => p.urbanFringeKm),
          lineStyle: { color: "#B45309", width: 2.1, type: "dashed" },
          itemStyle: { color: "#B45309" },
        },
      ],
    };
  }, [farSweep]);

  // Tab 2 Chart B: LVT Sensitivity Sweep
  const lvtSweepOption = useMemo<echarts.EChartsCoreOption>(() => {
    return {
      ...TERMINAL_CHART_BASE,
      legend: { top: 0, textStyle: { fontSize: 10, color: "#4A4640" } },
      grid: { top: 40, left: 48, right: 48, bottom: 30, containLabel: true },
      xAxis: {
        type: "category",
        name: "Tarif Pajak Nilai Tanah (LVT)",
        nameLocation: "middle",
        nameGap: 20,
        data: lvtSweep.map((p) => `${p.lvtPct}%`),
        axisLabel: { fontSize: 10, color: "#59554E" },
      },
      yAxis: [
        {
          type: "value",
          name: "Penerimaan LVT (Indeks)",
          nameTextStyle: { fontSize: 10, color: "#146C43" },
          splitLine: { lineStyle: { color: "#EDE9E0" } },
          axisLabel: { fontSize: 10, color: "#59554E" },
        },
        {
          type: "value",
          name: "Lahan Spekulatif (%)",
          nameTextStyle: { fontSize: 10, color: "#E3120B" },
          splitLine: { show: false },
          axisLabel: { fontSize: 10, color: "#59554E" },
        },
      ],
      series: [
        {
          name: "Penerimaan Pajak Tanah Daerah",
          type: "bar",
          barMaxWidth: 24,
          data: lvtSweep.map((p) => p.lvtRevenueIndex),
          itemStyle: { color: "rgba(20, 108, 67, 0.65)" },
        },
        {
          name: "Pangsa Lahan Kosong Spekulatif (%)",
          type: "line",
          yAxisIndex: 1,
          smooth: true,
          symbolSize: 6,
          data: lvtSweep.map((p) => p.speculativeVacantPct),
          lineStyle: { color: "#E3120B", width: 2.2 },
          itemStyle: { color: "#E3120B" },
        },
      ],
    };
  }, [lvtSweep]);

  // Tab 3 Chart: Global & Jakarta Benchmark Comparison
  const casesChartOption = useMemo<echarts.EChartsCoreOption>(() => {
    return {
      ...TERMINAL_CHART_BASE,
      legend: { top: 0, textStyle: { fontSize: 10, color: "#4A4640" } },
      grid: { top: 40, left: 48, right: 48, bottom: 32, containLabel: true },
      xAxis: {
        type: "category",
        data: URBAN_HISTORICAL_CASES.map((c) => c.city),
        axisLabel: { fontSize: 10, color: "#59554E" },
      },
      yAxis: [
        {
          type: "value",
          name: "Sewa / Pendapatan (%)",
          nameTextStyle: { fontSize: 10, color: "#E3120B" },
          splitLine: { lineStyle: { color: "#EDE9E0" } },
          axisLabel: { fontSize: 10, color: "#59554E" },
        },
        {
          type: "value",
          name: "Jarak Komuter (km)",
          nameTextStyle: { fontSize: 10, color: "#006BA2" },
          splitLine: { show: false },
          axisLabel: { fontSize: 10, color: "#59554E" },
        },
      ],
      series: [
        {
          name: "Beban Sewa (% Pendapatan)",
          type: "bar",
          barMaxWidth: 28,
          data: URBAN_HISTORICAL_CASES.map((c) => c.histRentToIncomePct),
          itemStyle: { color: "#E3120B" },
        },
        {
          name: "Rata-rata Jarak Komuter (km)",
          type: "line",
          yAxisIndex: 1,
          symbolSize: 8,
          data: URBAN_HISTORICAL_CASES.map((c) => c.histAvgCommuteKm),
          lineStyle: { color: "#006BA2", width: 2.3 },
          itemStyle: { color: "#006BA2" },
        },
      ],
    };
  }, []);

  return (
    <section
      id="urban-land-rent-simulator"
      className="scroll-mt-28 rounded-md border border-[#D6D1C7] bg-[#FFFFFF] p-5 md:p-6 space-y-5"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#EDE9E0] pb-4">
        <div className="space-y-1 max-w-3xl">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#59554E]">
            <span>Pasar &amp; Global</span>
            <span aria-hidden="true">·</span>
            <span>Model Alonso–Muth–Mills &amp; LVT Henry George</span>
            <span aria-hidden="true">·</span>
            <span>{profile.periodLabel}</span>
          </div>
          <h2 className="font-serif text-xl md:text-2xl font-bold text-[#121212] text-balance">
            Simulator Ekonomi Perkotaan &amp; Sewa Tanah
          </h2>
          <p className="text-sm text-[#59554E] leading-relaxed">
            Eksplorasi kurva bid-rent 0–30 km dari pusat kota, batas urban sprawl, pelonggaran
            zonasi KLB (upzoning), efisiensi MRT/TOD, Pajak Nilai Tanah tanpa deadweight loss,
            serta trade-off kontrol sewa pada Jabodetabek dibanding kota global.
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

      {/* Tabs & City Selector */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Tampilan Simulator Ekonomi Perkotaan"
          className="flex items-center gap-1 overflow-x-auto rounded-md border border-[#EDE9E0] bg-[#FAF8F5] p-1"
        >
          {(
            [
              { id: "bidrent", label: "Kurva Bid-Rent & Sprawl", icon: Activity },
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
          {URBAN_CITY_PROFILES.map((p) => {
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
          title="Sewa Inti (0 km CBD)"
          value={outcome.coreRentIndex.toFixed(1)}
          deltaText={`Rata-rata kota ${outcome.avgRentIndex.toFixed(1)}`}
          deltaTone={
            outcome.coreRentIndex <= 75
              ? "positive"
              : outcome.coreRentIndex <= 105
              ? "neutral"
              : "negative"
          }
          meta={[`KLB ${params.maxFarRatio.toFixed(1)}×`]}
        />
        <KpiCard
          title="Batas Kota (Sprawl r*)"
          value={`${outcome.urbanFringeKm.toFixed(1)} km`}
          deltaText={`Biaya komuter rata-rata ${outcome.avgCommuteCostIndex.toFixed(1)}`}
          deltaTone={
            outcome.urbanFringeKm <= 18
              ? "positive"
              : outcome.urbanFringeKm <= 25
              ? "neutral"
              : "negative"
          }
          meta={[`Transit −${params.transitEfficiencyPct}%`]}
        />
        <KpiCard
          title="Penerimaan Pajak Tanah (LVT)"
          value={outcome.lvtRevenueIndex.toFixed(1)}
          deltaText={`Lahan spekulatif ${outcome.speculativeVacantPct.toFixed(1)}%`}
          deltaTone={outcome.lvtRevenueIndex >= 20 ? "positive" : "neutral"}
          meta={[`Defisit kontrol sewa ${outcome.housingShortagePct.toFixed(1)}%`]}
        />
        <KpiCard
          title="Keterjangkauan Hunian"
          value={outcome.affordabilityLabel}
          deltaText={`${outcome.avgRentToIncomePct.toFixed(1)}% dari pendapatan`}
          deltaTone={affordTone(outcome.affordabilityLabel)}
          meta={[`Profil ${profile.code}`]}
        />
      </div>

      {/* TAB 1: BID-RENT & SPRAWL */}
      {activeTab === "bidrent" && (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-12 items-start">
          <div className="xl:col-span-8 space-y-4">
            <ChartContainer
              title={`Kurva Bid-Rent Lintas Guna Lahan — ${profile.city}`}
              subtitle="Perpotongan sewa hunian kebijakan dengan nilai lahan pertanian (Rₐ) membentuk batas urban sprawl (r*)"
              option={bidRentOption}
              height={320}
            />
            <ChartContainer
              title="Beban Total Rumah Tangga (Sewa + Komuter) & Kepadatan KLB"
              subtitle="Menunjukkan trade-off biaya hunian dekat pusat kota vs ongkos komuter di pinggiran"
              option={densityOption}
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
                  aria-label="Nama skenario ekonomi perkotaan"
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
              <div className="text-xs font-semibold text-[#121212]">Preset Kebijakan Kota</div>
              <div className="grid grid-cols-2 gap-1.5">
                {URBAN_PRESETS.map((preset) => (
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

            <div className="space-y-3">
              <SliderControl
                id="ur-far"
                label="Batas KLB / Upzoning"
                valueDisplay={`${params.maxFarRatio.toFixed(1)}×`}
                min={15}
                max={100}
                step={5}
                value={Math.round(params.maxFarRatio * 10)}
                onChange={(v) => setParams((p) => ({ ...p, maxFarRatio: v / 10 }))}
                hint="Lebih tinggi = kepadatan vertikal lebih leluasa"
              />
              <SliderControl
                id="ur-transit"
                label="Efisiensi Transit MRT/TOD"
                valueDisplay={`−${params.transitEfficiencyPct}%`}
                min={0}
                max={55}
                step={5}
                value={params.transitEfficiencyPct}
                onChange={(v) => setParams((p) => ({ ...p, transitEfficiencyPct: v }))}
              />
              <SliderControl
                id="ur-commute"
                label="Biaya Komuter Dasar per km"
                valueDisplay={params.commuteCostPerKm.toFixed(1)}
                min={20}
                max={140}
                step={5}
                value={Math.round(params.commuteCostPerKm * 10)}
                onChange={(v) => setParams((p) => ({ ...p, commuteCostPerKm: v / 10 }))}
              />
              <SliderControl
                id="ur-lvt"
                label="Pajak Nilai Tanah (LVT)"
                valueDisplay={`${params.landValueTaxPct}%`}
                min={0}
                max={85}
                step={5}
                value={params.landValueTaxPct}
                onChange={(v) => setParams((p) => ({ ...p, landValueTaxPct: v }))}
                hint="Non-distorsif: menekan spekulasi lahan tanpa DWL"
              />
              <SliderControl
                id="ur-rentcap"
                label="Diskon Kontrol Sewa"
                valueDisplay={`${params.rentControlDiscountPct}%`}
                min={0}
                max={35}
                step={5}
                value={params.rentControlDiscountPct}
                onChange={(v) =>
                  setParams((p) => ({ ...p, rentControlDiscountPct: v }))
                }
                hint="Memicu defisit pasokan hunian baru"
              />
              <SliderControl
                id="ur-pub"
                label="Porsi Hunian Publik (HDB/Sosial)"
                valueDisplay={`${params.publicHousingSharePct}%`}
                min={0}
                max={70}
                step={5}
                value={params.publicHousingSharePct}
                onChange={(v) =>
                  setParams((p) => ({ ...p, publicHousingSharePct: v }))
                }
              />
              <SliderControl
                id="ur-agri"
                label="Nilai Lahan Pertanian (Rₐ)"
                valueDisplay={params.agriculturalFloor.toFixed(0)}
                min={12}
                max={40}
                step={2}
                value={params.agriculturalFloor}
                onChange={(v) => setParams((p) => ({ ...p, agriculturalFloor: v }))}
              />
            </div>

            <div className="border-t border-[#E6E2DA] pt-3 space-y-1.5 text-[11px] text-[#59554E] font-mono tabular-nums">
              <div className="flex justify-between">
                <span>Defisit Pasokan Hunian</span>
                <span className="text-[#E3120B]">{outcome.housingShortagePct.toFixed(1)}%</span>
              </div>
              <div className="flex justify-between">
                <span>Lahan Kosong Spekulatif</span>
                <span className="text-[#B45309]">{outcome.speculativeVacantPct.toFixed(1)}%</span>
              </div>
              <div className="flex justify-between">
                <span>Sewa Rata-rata Kota</span>
                <span className="text-[#006BA2]">{outcome.avgRentIndex.toFixed(1)}</span>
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
              title="Sensitivitas Batas KLB / Upzoning (1.5×–10.0×)"
              subtitle="Peningkatan izin kepadatan menekan sewa inti dan mempersempit batas urban sprawl"
              option={farSweepOption}
              height={300}
            />
            <ChartContainer
              title="Sensitivitas Pajak Nilai Tanah / LVT (0%–85%)"
              subtitle="Penerimaan daerah naik dan lahan spekulatif turun tanpa menimbulkan defisit hunian"
              option={lvtSweepOption}
              height={300}
            />
          </div>

          <div className="overflow-x-auto rounded-md border border-[#EDE9E0]">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#FAF8F5] text-[#59554E] border-b border-[#EDE9E0]">
                <tr>
                  <th className="px-3.5 py-2.5 font-medium">Tarif LVT</th>
                  <th className="px-3.5 py-2.5 font-medium text-right">Penerimaan Daerah</th>
                  <th className="px-3.5 py-2.5 font-medium text-right">Lahan Spekulatif</th>
                  <th className="px-3.5 py-2.5 font-medium text-right">Defisit Pasokan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDE9E0] font-mono tabular-nums">
                {lvtSweep.map((row) => {
                  const isNear = Math.abs(row.lvtPct - params.landValueTaxPct) <= 5;
                  return (
                    <tr
                      key={row.lvtPct}
                      className={isNear ? "bg-[#FAF8F5]" : "hover:bg-[#FAF8F5]/60"}
                    >
                      <td className="px-3.5 py-2 text-[#121212] font-medium">
                        {row.lvtPct}%{isNear ? " (aktif)" : ""}
                      </td>
                      <td className="px-3.5 py-2 text-right text-[#146C43]">
                        {row.lvtRevenueIndex.toFixed(1)}
                      </td>
                      <td className="px-3.5 py-2 text-right text-[#B45309]">
                        {row.speculativeVacantPct.toFixed(1)}%
                      </td>
                      <td className="px-3.5 py-2 text-right text-[#121212]">
                        {row.housingShortagePct.toFixed(1)}%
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
            title="Perbandingan Beban Sewa & Jarak Komuter Lintas Kota Global"
            subtitle="Benchmark keterjangkauan dan struktur transit Jabodetabek dibandingkan 5 kota dunia"
            option={casesChartOption}
            height={280}
          />
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {URBAN_HISTORICAL_CASES.map((cs) => (
              <article
                key={cs.id}
                className="flex flex-col justify-between rounded-md border border-[#D6D1C7] bg-[#FAF8F5] p-4 space-y-3"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs text-[#59554E]">
                    <span>{cs.regionLabel}</span>
                    <span
                      className="font-semibold"
                      style={{ color: affordColor(cs.affordabilityLabel) }}
                    >
                      {cs.affordabilityLabel}
                    </span>
                  </div>
                  <div>
                    <h3 className="font-serif text-base font-bold text-[#121212]">
                      {cs.city}
                    </h3>
                    <div className="text-xs text-[#59554E]">{cs.policyModelLabel}</div>
                  </div>
                  <p className="text-xs text-[#4A4640] leading-relaxed">{cs.keyLessonId}</p>
                </div>

                <div className="space-y-3 pt-2 border-t border-[#E6E2DA]">
                  <div className="grid grid-cols-3 gap-2 font-mono text-[11px] tabular-nums">
                    <div>
                      <div className="text-[#59554E]">Sewa/Gaji</div>
                      <div className="font-semibold text-[#E3120B]">
                        {cs.histRentToIncomePct.toFixed(1)}%
                      </div>
                    </div>
                    <div>
                      <div className="text-[#59554E]">Komuter</div>
                      <div className="font-semibold text-[#006BA2]">
                        {cs.histAvgCommuteKm.toFixed(1)} km
                      </div>
                    </div>
                    <div>
                      <div className="text-[#59554E]">Publik</div>
                      <div className="font-semibold text-[#146C43]">
                        {cs.histPublicHousingPct}%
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
              Simpan hingga 6 konfigurasi kebijakan kota untuk membandingkan batas sprawl, sewa
              inti, penerimaan pajak tanah (LVT), dan keterjangkauan hunian.
            </p>
            {savedScenarios.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setSavedScenarios(clearUrbanScenarios());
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
                Atur kebijakan pada tab Kurva Bid-Rent &amp; Sprawl lalu klik Simpan Skenario
                untuk mulai membandingkan.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-md border border-[#EDE9E0]">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#FAF8F5] text-[#59554E] border-b border-[#EDE9E0]">
                  <tr>
                    <th className="px-3.5 py-2.5 font-medium">Nama Skenario</th>
                    <th className="px-3.5 py-2.5 font-medium">Kota</th>
                    <th className="px-3.5 py-2.5 font-medium text-right">Sewa Inti</th>
                    <th className="px-3.5 py-2.5 font-medium text-right">Sprawl r*</th>
                    <th className="px-3.5 py-2.5 font-medium text-right">LVT</th>
                    <th className="px-3.5 py-2.5 font-medium text-right">Defisit</th>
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
                      <td className="px-3.5 py-2.5 text-[#59554E]">{sc.cityLabel}</td>
                      <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-[#006BA2]">
                        {sc.coreRentIndex.toFixed(1)}
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-[#B45309]">
                        {sc.urbanFringeKm.toFixed(1)} km
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-[#146C43]">
                        {sc.lvtRevenueIndex.toFixed(1)}
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-[#E3120B]">
                        {sc.housingShortagePct.toFixed(1)}%
                      </td>
                      <td
                        className="px-3.5 py-2.5 text-right font-semibold"
                        style={{ color: affordColor(sc.affordabilityLabel) }}
                      >
                        {sc.affordabilityLabel}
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
                            onClick={() => setSavedScenarios(deleteUrbanScenario(sc.id))}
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
