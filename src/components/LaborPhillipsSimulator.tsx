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
  DEFAULT_PHILLIPS_PARAMS,
  LABOR_MARKET_PROFILES,
  PHILLIPS_HISTORICAL_CASES,
  PHILLIPS_PRESETS,
  PhillipsHistoricalCase,
  PhillipsParams,
  PhillipsRegimeLevel,
  SavedPhillipsScenario,
  buildAnchorSensitivitySweep,
  buildKappaSensitivitySweep,
  clearPhillipsScenarios,
  deletePhillipsScenario,
  loadSavedPhillipsScenarios,
  runPhillipsSimulation,
  savePhillipsScenario,
} from "../engines/laborPhillipsEngine";

type PhillipsTab = "phillips" | "sensitivity" | "cases" | "scenarios";

function fmtSigned(n: number, decimals = 1, suffix = ""): string {
  const sign = n > 0 ? "+" : "";
  return `${sign}${n.toFixed(decimals)}${suffix}`;
}

function regimeColor(level: PhillipsRegimeLevel): string {
  if (level === "Soft Landing") return "#146C43";
  if (level === "Disinflasi Terkelola") return "#006BA2";
  if (level === "Disinflasi Mahal") return "#B45309";
  return "#E3120B";
}

function regimeTone(level: PhillipsRegimeLevel): "positive" | "negative" | "neutral" {
  if (level === "Soft Landing") return "positive";
  if (level === "Disinflasi Terkelola") return "neutral";
  return "negative";
}

export function LaborPhillipsSimulator() {
  const [activeTab, setActiveTab] = useState<PhillipsTab>("phillips");
  const [selectedProfileId, setSelectedProfileId] = useState<string>(
    LABOR_MARKET_PROFILES[0].id
  );
  const [params, setParams] = useState<PhillipsParams>({ ...DEFAULT_PHILLIPS_PARAMS });
  const [savedScenarios, setSavedScenarios] = useState<SavedPhillipsScenario[]>(() =>
    loadSavedPhillipsScenarios()
  );
  const [scenarioName, setScenarioName] = useState<string>("");
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const profile =
    LABOR_MARKET_PROFILES.find((p) => p.id === selectedProfileId) ??
    LABOR_MARKET_PROFILES[0];

  const outcome = useMemo(
    () => runPhillipsSimulation(profile, params),
    [profile, params]
  );

  const anchorSweep = useMemo(
    () => buildAnchorSensitivitySweep(profile, params),
    [profile, params]
  );

  const kappaSweep = useMemo(
    () => buildKappaSensitivitySweep(profile, params),
    [profile, params]
  );

  const handleSelectProfile = (id: string) => {
    const next = LABOR_MARKET_PROFILES.find((p) => p.id === id);
    if (!next) return;
    setSelectedProfileId(id);
    setParams((prev) => ({
      ...prev,
      anchorWeight: next.defaultAnchorWeight,
      phillipsSlope: next.defaultKappa,
      minWageKaitzRatio: next.defaultKaitzRatio,
      informalShockAbsorption: next.defaultInformalAbsorption,
    }));
    setStatusNotice(`Profil ${next.shortLabel} aktif (target inflasi ${next.inflationTargetPct}%).`);
  };

  const handleApplyPreset = (presetId: string) => {
    const preset = PHILLIPS_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setParams((prev) => ({ ...prev, ...preset.params }));
    setStatusNotice(`Preset "${preset.label}" diterapkan.`);
  };

  const handleReset = () => {
    setSelectedProfileId(LABOR_MARKET_PROFILES[0].id);
    setParams({ ...DEFAULT_PHILLIPS_PARAMS });
    setStatusNotice("Parameter dikembalikan ke konfigurasi dasar Indonesia.");
  };

  const handleLoadCase = (cs: PhillipsHistoricalCase) => {
    setSelectedProfileId(cs.profileId);
    setParams({ ...cs.suggestedParams });
    setActiveTab("phillips");
    setStatusNotice(`Studi kasus ${cs.country} (${cs.period}) dimuat ke simulator.`);
  };

  const handleSaveScenario = () => {
    const label =
      scenarioName.trim() ||
      `${profile.shortLabel} · Jangkar ${Math.round(params.anchorWeight * 100)}%`;
    const next = savePhillipsScenario(label, profile, params, outcome);
    setSavedScenarios(next);
    setScenarioName("");
    setStatusNotice(`Skenario "${label}" tersimpan di browser.`);
  };

  const handleLoadScenario = (sc: SavedPhillipsScenario) => {
    setSelectedProfileId(sc.profileId);
    setParams({ ...sc.params });
    setActiveTab("phillips");
    setStatusNotice(`Skenario "${sc.name}" dimuat.`);
  };

  // Tab 1 Chart A: Phillips Curve Phase Diagram (SRPC initial vs final, LRPC/NAIRU, path loop)
  const phaseOption = useMemo<echarts.EChartsCoreOption>(() => {
    const pathPts = outcome.timeline.map((d) => ({
      value: [d.unemploymentPct, d.inflationPct],
      quarterLabel: d.label,
      expInf: d.expectedInflationPct,
    }));
    const allU = [
      ...pathPts.map((p) => p.value[0]),
      outcome.effectiveNairuPct,
      ...outcome.shortRunCurveInitial.map((p) => p[0]),
    ];
    const minU = Math.max(0.5, Math.floor(Math.min(...allU) - 0.5));
    const maxU = Math.ceil(Math.max(...allU) + 0.5);

    const allPi = pathPts.map((p) => p.value[1]);
    const minPi = Math.min(-1, Math.floor(Math.min(...allPi) - 1));
    const maxPi = Math.ceil(Math.max(...allPi, profile.inflationTargetPct + 2) + 1.5);

    return {
      ...TERMINAL_CHART_BASE,
      legend: { top: 0, textStyle: { fontSize: 10, color: "#4A4640" } },
      grid: { top: 44, left: 52, right: 24, bottom: 44, containLabel: true },
      tooltip: {
        trigger: "item",
        backgroundColor: "#FFFFFF",
        borderColor: "#121212",
        borderWidth: 1,
        textStyle: { color: "#121212", fontSize: 11 },
        formatter: (item: any) => {
          const val = item?.value;
          if (!Array.isArray(val)) return "";
          const q = item?.data?.quarterLabel ? ` (${item.data.quarterLabel})` : "";
          const exp =
            typeof item?.data?.expInf === "number"
              ? `<br/>Ekspektasi: <strong>${item.data.expInf.toFixed(2)}%</strong>`
              : "";
          return `<strong>${item.seriesName}${q}</strong><br/>Pengangguran: <strong>${Number(
            val[0]
          ).toFixed(2)}%</strong><br/>Inflasi: <strong>${Number(val[1]).toFixed(2)}%</strong>${exp}`;
        },
      },
      xAxis: {
        type: "value",
        name: "Pengangguran (%)",
        nameLocation: "middle",
        nameGap: 26,
        min: minU,
        max: maxU,
        splitLine: { lineStyle: { color: "#EDE9E0" } },
        axisLabel: { fontSize: 10, color: "#59554E" },
      },
      yAxis: {
        type: "value",
        name: "Inflasi (%)",
        nameTextStyle: { fontSize: 10, color: "#59554E" },
        min: minPi,
        max: maxPi,
        splitLine: { lineStyle: { color: "#EDE9E0" } },
        axisLabel: { fontSize: 10, color: "#59554E" },
      },
      series: [
        {
          name: "SRPC Awal (Q0)",
          type: "line",
          showSymbol: false,
          data: outcome.shortRunCurveInitial,
          lineStyle: { color: "#9C968B", width: 1.5, type: "dashed" },
        },
        {
          name: "SRPC Akhir (Q20)",
          type: "line",
          showSymbol: false,
          data: outcome.shortRunCurveFinal,
          lineStyle: { color: "#146C43", width: 1.6, type: "dotted" },
        },
        {
          name: "Lintasan Aktual (Q0→Q20)",
          type: "line",
          smooth: false,
          symbolSize: 6,
          data: pathPts,
          lineStyle: { color: "#E3120B", width: 2.5 },
          itemStyle: { color: "#E3120B" },
          markLine: {
            silent: true,
            symbol: "none",
            lineStyle: { color: "#006BA2", type: "dashed", width: 1.5 },
            label: {
              formatter: `NAIRU ${outcome.effectiveNairuPct.toFixed(1)}%`,
              color: "#006BA2",
              fontSize: 10,
              position: "insideEndTop",
            },
            data: [{ xAxis: outcome.effectiveNairuPct }],
          },
        },
        {
          name: "Titik Awal (Q0)",
          type: "scatter",
          symbolSize: 11,
          data: [pathPts[0]],
          itemStyle: { color: "#121212", borderColor: "#FFFFFF", borderWidth: 1.5 },
        },
        {
          name: "Titik Akhir (Q20)",
          type: "scatter",
          symbolSize: 11,
          data: [pathPts[pathPts.length - 1]],
          itemStyle: { color: "#146C43", borderColor: "#FFFFFF", borderWidth: 1.5 },
        },
      ],
    };
  }, [outcome, profile.inflationTargetPct]);

  // Tab 1 Chart B: 20-Quarter Trajectory (Inflation, Expected, Unemployment, Informal)
  const trajectoryOption = useMemo<echarts.EChartsCoreOption>(() => {
    const labels = outcome.timeline.map((d) => d.label);
    return {
      ...TERMINAL_CHART_BASE,
      legend: { top: 0, textStyle: { fontSize: 10, color: "#4A4640" } },
      grid: { top: 42, left: 48, right: 48, bottom: 26, containLabel: true },
      xAxis: {
        type: "category",
        data: labels,
        axisLabel: { fontSize: 10, color: "#59554E" },
      },
      yAxis: [
        {
          type: "value",
          name: "Persen (%)",
          nameTextStyle: { fontSize: 10, color: "#59554E" },
          splitLine: { lineStyle: { color: "#EDE9E0" } },
          axisLabel: { fontSize: 10, color: "#59554E" },
        },
        {
          type: "value",
          name: "Porsi Informal (%)",
          nameTextStyle: { fontSize: 10, color: "#B45309" },
          min: (v: { min: number }) => Math.max(0, Math.floor(v.min - 3)),
          max: (v: { max: number }) => Math.min(90, Math.ceil(v.max + 3)),
          splitLine: { show: false },
          axisLabel: { fontSize: 10, color: "#59554E" },
        },
      ],
      series: [
        {
          name: "Inflasi Aktual (%)",
          type: "line",
          smooth: true,
          symbolSize: 4,
          data: outcome.timeline.map((d) => d.inflationPct),
          lineStyle: { color: "#E3120B", width: 2.3 },
          itemStyle: { color: "#E3120B" },
          markLine: {
            silent: true,
            symbol: "none",
            lineStyle: { color: "#146C43", type: "dashed", width: 1 },
            data: [{ yAxis: profile.inflationTargetPct }],
          },
        },
        {
          name: "Ekspektasi Inflasi (%)",
          type: "line",
          smooth: true,
          symbolSize: 3,
          data: outcome.timeline.map((d) => d.expectedInflationPct),
          lineStyle: { color: "#B45309", width: 1.7, type: "dashed" },
          itemStyle: { color: "#B45309" },
        },
        {
          name: "Pengangguran (%)",
          type: "line",
          smooth: true,
          symbolSize: 4,
          data: outcome.timeline.map((d) => d.unemploymentPct),
          lineStyle: { color: "#006BA2", width: 2.1 },
          itemStyle: { color: "#006BA2" },
        },
        {
          name: "Porsi Informal (%)",
          type: "line",
          yAxisIndex: 1,
          smooth: true,
          symbolSize: 3,
          data: outcome.timeline.map((d) => d.informalSharePct),
          lineStyle: { color: "#66625A", width: 1.6, type: "dotted" },
          itemStyle: { color: "#66625A" },
        },
      ],
    };
  }, [outcome, profile.inflationTargetPct]);

  // Tab 2 Chart A: Anchor Credibility Sweep
  const anchorSweepOption = useMemo<echarts.EChartsCoreOption>(() => {
    return {
      ...TERMINAL_CHART_BASE,
      legend: { top: 0, textStyle: { fontSize: 10, color: "#4A4640" } },
      grid: { top: 40, left: 48, right: 48, bottom: 30, containLabel: true },
      xAxis: {
        type: "category",
        name: "Kredibilitas Jangkar Ekspektasi",
        nameLocation: "middle",
        nameGap: 20,
        data: anchorSweep.map((p) => `${p.anchorPct}%`),
        axisLabel: { fontSize: 10, color: "#59554E" },
      },
      yAxis: [
        {
          type: "value",
          name: "Sacrifice Ratio",
          nameTextStyle: { fontSize: 10, color: "#E3120B" },
          splitLine: { lineStyle: { color: "#EDE9E0" } },
          axisLabel: { fontSize: 10, color: "#59554E" },
        },
        {
          type: "value",
          name: "Puncak Pengangguran (%)",
          nameTextStyle: { fontSize: 10, color: "#006BA2" },
          splitLine: { show: false },
          axisLabel: { fontSize: 10, color: "#59554E" },
        },
      ],
      series: [
        {
          name: "Sacrifice Ratio",
          type: "line",
          smooth: true,
          symbolSize: 6,
          data: anchorSweep.map((p) => p.sacrificeRatio),
          lineStyle: { color: "#E3120B", width: 2.3 },
          itemStyle: { color: "#E3120B" },
        },
        {
          name: "Puncak Pengangguran (%)",
          type: "line",
          yAxisIndex: 1,
          smooth: true,
          symbolSize: 6,
          data: anchorSweep.map((p) => p.peakUnemploymentPct),
          lineStyle: { color: "#006BA2", width: 2.1, type: "dashed" },
          itemStyle: { color: "#006BA2" },
        },
      ],
    };
  }, [anchorSweep]);

  // Tab 2 Chart B: Slope Kappa Sweep
  const kappaSweepOption = useMemo<echarts.EChartsCoreOption>(() => {
    return {
      ...TERMINAL_CHART_BASE,
      legend: { top: 0, textStyle: { fontSize: 10, color: "#4A4640" } },
      grid: { top: 40, left: 48, right: 48, bottom: 30, containLabel: true },
      xAxis: {
        type: "category",
        name: "Kemiringan Kurva Phillips (κ)",
        nameLocation: "middle",
        nameGap: 20,
        data: kappaSweep.map((p) => p.kappa.toFixed(2)),
        axisLabel: { fontSize: 10, color: "#59554E" },
      },
      yAxis: [
        {
          type: "value",
          name: "Kehilangan Output Okun (%)",
          nameTextStyle: { fontSize: 10, color: "#B45309" },
          splitLine: { lineStyle: { color: "#EDE9E0" } },
          axisLabel: { fontSize: 10, color: "#59554E" },
        },
        {
          type: "value",
          name: "Inflasi Akhir (%)",
          nameTextStyle: { fontSize: 10, color: "#146C43" },
          splitLine: { show: false },
          axisLabel: { fontSize: 10, color: "#59554E" },
        },
      ],
      series: [
        {
          name: "Kehilangan Output Okun Kumulatif (%)",
          type: "bar",
          barMaxWidth: 26,
          data: kappaSweep.map((p) => p.cumulativeOutputLossPct),
          itemStyle: { color: "rgba(180, 83, 9, 0.62)" },
        },
        {
          name: "Inflasi Akhir (%)",
          type: "line",
          yAxisIndex: 1,
          smooth: true,
          symbolSize: 6,
          data: kappaSweep.map((p) => p.finalInflationPct),
          lineStyle: { color: "#146C43", width: 2.2 },
          itemStyle: { color: "#146C43" },
        },
      ],
    };
  }, [kappaSweep]);

  // Tab 3 Chart: Historical Benchmark Comparison
  const casesChartOption = useMemo<echarts.EChartsCoreOption>(() => {
    return {
      ...TERMINAL_CHART_BASE,
      legend: { top: 0, textStyle: { fontSize: 10, color: "#4A4640" } },
      grid: { top: 40, left: 48, right: 48, bottom: 32, containLabel: true },
      xAxis: {
        type: "category",
        data: PHILLIPS_HISTORICAL_CASES.map((c) => c.country),
        axisLabel: { fontSize: 10, color: "#59554E" },
      },
      yAxis: [
        {
          type: "value",
          name: "Puncak Pengangguran (%)",
          nameTextStyle: { fontSize: 10, color: "#006BA2" },
          splitLine: { lineStyle: { color: "#EDE9E0" } },
          axisLabel: { fontSize: 10, color: "#59554E" },
        },
        {
          type: "value",
          name: "Sacrifice Ratio",
          nameTextStyle: { fontSize: 10, color: "#E3120B" },
          splitLine: { show: false },
          axisLabel: { fontSize: 10, color: "#59554E" },
        },
      ],
      series: [
        {
          name: "Puncak Pengangguran (%)",
          type: "bar",
          barMaxWidth: 28,
          data: PHILLIPS_HISTORICAL_CASES.map((c) => c.histPeakUnemploymentPct),
          itemStyle: { color: "#006BA2" },
        },
        {
          name: "Sacrifice Ratio",
          type: "line",
          yAxisIndex: 1,
          symbolSize: 8,
          data: PHILLIPS_HISTORICAL_CASES.map((c) => c.histSacrificeRatio),
          lineStyle: { color: "#E3120B", width: 2.3 },
          itemStyle: { color: "#E3120B" },
        },
      ],
    };
  }, []);

  return (
    <section
      id="labor-phillips-simulator"
      className="scroll-mt-28 rounded-md border border-[#D6D1C7] bg-[#FFFFFF] p-5 md:p-6 space-y-5"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#EDE9E0] pb-4">
        <div className="space-y-1 max-w-3xl">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#59554E]">
            <span>Makro &amp; Kebijakan</span>
            <span aria-hidden="true">·</span>
            <span>Kurva Phillips Berjangkar Ekspektasi</span>
            <span aria-hidden="true">·</span>
            <span>{profile.periodLabel}</span>
          </div>
          <h2 className="font-serif text-xl md:text-2xl font-bold text-[#121212] text-balance">
            Simulator Pasar Tenaga Kerja &amp; Kurva Phillips
          </h2>
          <p className="text-sm text-[#59554E] leading-relaxed">
            Eksplorasi trade-off inflasi dan pengangguran, peran jangkar ekspektasi bank sentral,
            biaya disinflasi (sacrifice ratio), hukum Okun, serta dampak upah minimum dan sektor
            informal Indonesia dibandingkan episode historis global.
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

      {/* Tabs & Country Selector */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Tampilan Simulator Kurva Phillips"
          className="flex items-center gap-1 overflow-x-auto rounded-md border border-[#EDE9E0] bg-[#FAF8F5] p-1"
        >
          {(
            [
              { id: "phillips", label: "Kurva Phillips & Dinamika", icon: Activity },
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
          {LABOR_MARKET_PROFILES.map((p) => {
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
          title="Inflasi Akhir (Q20)"
          value={`${outcome.finalInflationPct.toFixed(1)}%`}
          deltaText={`Target ${profile.inflationTargetPct.toFixed(1)}% · Puncak ${outcome.peakInflationPct.toFixed(1)}%`}
          deltaTone={
            Math.abs(outcome.finalInflationPct - profile.inflationTargetPct) <= 1.0
              ? "positive"
              : "negative"
          }
          meta={[`Profil ${profile.code}`]}
        />
        <KpiCard
          title="Pengangguran Puncak"
          value={`${outcome.peakUnemploymentPct.toFixed(1)}%`}
          deltaText={`Akhir ${outcome.finalUnemploymentPct.toFixed(1)}%`}
          deltaTone={
            outcome.peakUnemploymentPct - outcome.effectiveNairuPct <= 1.5
              ? "positive"
              : outcome.peakUnemploymentPct - outcome.effectiveNairuPct <= 3.0
              ? "neutral"
              : "negative"
          }
          meta={[`NAIRU efektif ${outcome.effectiveNairuPct.toFixed(2)}%`]}
        />
        <KpiCard
          title="Sacrifice Ratio"
          value={outcome.sacrificeRatio.toFixed(2)}
          deltaText={`Output Okun −${outcome.cumulativeOutputLossPct.toFixed(1)}%`}
          deltaTone={
            outcome.sacrificeRatio <= 1.0
              ? "positive"
              : outcome.sacrificeRatio <= 2.0
              ? "neutral"
              : "negative"
          }
          meta={[`Informal ${fmtSigned(outcome.informalDeltaPp, 1, " pp")}`]}
        />
        <KpiCard
          title="Rezim Disinflasi"
          value={outcome.regimeLabel}
          deltaText={`Jangkar ${Math.round(params.anchorWeight * 100)}%`}
          deltaTone={regimeTone(outcome.regimeLabel)}
          meta={[`Kaitz ${params.minWageKaitzRatio.toFixed(2)}`]}
        />
      </div>

      {/* TAB 1: PHILLIPS & DYNAMICS */}
      {activeTab === "phillips" && (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-12 items-start">
          {/* Visual Stage */}
          <div className="xl:col-span-8 space-y-4">
            <ChartContainer
              title={`Diagram Fase Kurva Phillips — ${profile.country}`}
              subtitle="Perbandingan SRPC awal (Q0) vs akhir (Q20), garis vertikal NAIRU efektif, dan lintasan aktual 20 kuartal"
              option={phaseOption}
              height={320}
            />
            <ChartContainer
              title="Lintasan Inflasi, Ekspektasi, Pengangguran & Sektor Informal"
              subtitle="Garis putus hijau menandai target inflasi bank sentral; sumbu kanan melacak porsi tenaga kerja informal"
              option={trajectoryOption}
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
                  aria-label="Nama skenario Kurva Phillips"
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
              <div className="text-xs font-semibold text-[#121212]">Preset Skenario Cepat</div>
              <div className="grid grid-cols-2 gap-1.5">
                {PHILLIPS_PRESETS.map((preset) => (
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
                id="lp-anchor"
                label="Kredibilitas Jangkar Ekspektasi"
                valueDisplay={`${Math.round(params.anchorWeight * 100)}%`}
                min={0}
                max={100}
                step={5}
                value={Math.round(params.anchorWeight * 100)}
                onChange={(v) => setParams((p) => ({ ...p, anchorWeight: v / 100 }))}
                hint="0% adaptif murni · 100% terjangkar ke target"
              />
              <SliderControl
                id="lp-kappa"
                label="Kemiringan Kurva Phillips (κ)"
                valueDisplay={params.phillipsSlope.toFixed(2)}
                min={15}
                max={120}
                step={5}
                value={Math.round(params.phillipsSlope * 100)}
                onChange={(v) => setParams((p) => ({ ...p, phillipsSlope: v / 100 }))}
              />
              <SliderControl
                id="lp-shock"
                label="Guncangan Biaya Pasokan (ν)"
                valueDisplay={fmtSigned(params.supplyShockPct, 1, "%")}
                min={-20}
                max={60}
                step={2}
                value={Math.round(params.supplyShockPct * 10)}
                onChange={(v) => setParams((p) => ({ ...p, supplyShockPct: v / 10 }))}
              />
              <SliderControl
                id="lp-persist"
                label="Persistensi Guncangan Pasokan"
                valueDisplay={params.shockPersistence.toFixed(2)}
                min={30}
                max={90}
                step={5}
                value={Math.round(params.shockPersistence * 100)}
                onChange={(v) => setParams((p) => ({ ...p, shockPersistence: v / 100 }))}
              />
              <SliderControl
                id="lp-agg"
                label="Agresivitas Disinflasi Moneter"
                valueDisplay={params.disinflationAggression.toFixed(2)}
                min={10}
                max={120}
                step={5}
                value={Math.round(params.disinflationAggression * 100)}
                onChange={(v) =>
                  setParams((p) => ({ ...p, disinflationAggression: v / 100 }))
                }
              />
              <SliderControl
                id="lp-kaitz"
                label="Rasio Upah Minimum (Kaitz)"
                valueDisplay={params.minWageKaitzRatio.toFixed(2)}
                min={35}
                max={85}
                step={1}
                value={Math.round(params.minWageKaitzRatio * 100)}
                onChange={(v) => setParams((p) => ({ ...p, minWageKaitzRatio: v / 100 }))}
                hint="Ambang friksi formal: 0.50 terhadap upah median"
              />
              <SliderControl
                id="lp-informal"
                label="Kapasitas Serap Sektor Informal"
                valueDisplay={`${Math.round(params.informalShockAbsorption * 100)}%`}
                min={0}
                max={80}
                step={5}
                value={Math.round(params.informalShockAbsorption * 100)}
                onChange={(v) =>
                  setParams((p) => ({ ...p, informalShockAbsorption: v / 100 }))
                }
              />
              <SliderControl
                id="lp-index"
                label="Indeksasi Upah ke Inflasi Lalu"
                valueDisplay={`${Math.round(params.wageIndexation * 100)}%`}
                min={0}
                max={85}
                step={5}
                value={Math.round(params.wageIndexation * 100)}
                onChange={(v) => setParams((p) => ({ ...p, wageIndexation: v / 100 }))}
              />
            </div>

            <div className="border-t border-[#E6E2DA] pt-3 space-y-1.5 text-[11px] text-[#59554E] font-mono tabular-nums">
              <div className="flex justify-between">
                <span>NAIRU Struktural Dasar</span>
                <span className="text-[#121212]">{profile.baseNairuPct.toFixed(1)}%</span>
              </div>
              <div className="flex justify-between">
                <span>NAIRU Efektif (+Kaitz)</span>
                <span className="text-[#006BA2] font-semibold">
                  {outcome.effectiveNairuPct.toFixed(2)}%
                </span>
              </div>
              <div className="flex justify-between">
                <span>Sektor Informal Akhir</span>
                <span className="text-[#B45309]">
                  {outcome.finalInformalSharePct.toFixed(1)}% (
                  {fmtSigned(outcome.informalDeltaPp, 1, " pp")})
                </span>
              </div>
              <div className="flex justify-between">
                <span>Koefisien Hukum Okun (β)</span>
                <span className="text-[#121212]">{profile.okunBeta.toFixed(1)}</span>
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
              title="Sensitivitas Kredibilitas Jangkar Ekspektasi (0%–100%)"
              subtitle="Menunjukkan penurunan biaya disinflasi (sacrifice ratio) saat ekspektasi publik terjangkar"
              option={anchorSweepOption}
              height={300}
            />
            <ChartContainer
              title="Sensitivitas Kemiringan Kurva Phillips (κ = 0.15–1.15)"
              subtitle="Kurva yang lebih datar menuntut kehilangan output Okun lebih besar untuk menurunkan inflasi"
              option={kappaSweepOption}
              height={300}
            />
          </div>

          <div className="overflow-x-auto rounded-md border border-[#EDE9E0]">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#FAF8F5] text-[#59554E] border-b border-[#EDE9E0]">
                <tr>
                  <th className="px-3.5 py-2.5 font-medium">Jangkar Ekspektasi</th>
                  <th className="px-3.5 py-2.5 font-medium text-right">Sacrifice Ratio</th>
                  <th className="px-3.5 py-2.5 font-medium text-right">Puncak Pengangguran</th>
                  <th className="px-3.5 py-2.5 font-medium text-right">Puncak Inflasi</th>
                  <th className="px-3.5 py-2.5 font-medium text-right">Kehilangan Output Okun</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDE9E0] font-mono tabular-nums">
                {anchorSweep.map((row) => {
                  const isNear =
                    Math.abs(row.anchorPct - params.anchorWeight * 100) <= 6;
                  return (
                    <tr
                      key={row.anchorPct}
                      className={isNear ? "bg-[#FAF8F5]" : "hover:bg-[#FAF8F5]/60"}
                    >
                      <td className="px-3.5 py-2 text-[#121212] font-medium">
                        {row.anchorPct}%{isNear ? " (aktif)" : ""}
                      </td>
                      <td className="px-3.5 py-2 text-right text-[#E3120B]">
                        {row.sacrificeRatio.toFixed(2)}
                      </td>
                      <td className="px-3.5 py-2 text-right text-[#006BA2]">
                        {row.peakUnemploymentPct.toFixed(2)}%
                      </td>
                      <td className="px-3.5 py-2 text-right text-[#121212]">
                        {row.peakInflationPct.toFixed(2)}%
                      </td>
                      <td className="px-3.5 py-2 text-right text-[#B45309]">
                        −{row.cumulativeOutputLossPct.toFixed(2)}%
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
            title="Perbandingan Historis Puncak Pengangguran vs Sacrifice Ratio"
            subtitle="Ilustrasi empiris terkalibrasi dari enam episode inflasi dan pasar tenaga kerja"
            option={casesChartOption}
            height={280}
          />
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {PHILLIPS_HISTORICAL_CASES.map((cs) => (
              <article
                key={cs.id}
                className="flex flex-col justify-between rounded-md border border-[#D6D1C7] bg-[#FAF8F5] p-4 space-y-3"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs text-[#59554E]">
                    <span>{cs.period}</span>
                    <span
                      className="font-semibold"
                      style={{ color: regimeColor(cs.regimeLabel) }}
                    >
                      {cs.regimeLabel}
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
                      <div className="text-[#59554E]">Inflasi</div>
                      <div className="font-semibold text-[#E3120B]">
                        {cs.histPeakInflationPct.toFixed(1)}%
                      </div>
                    </div>
                    <div>
                      <div className="text-[#59554E]">Pengangguran</div>
                      <div className="font-semibold text-[#006BA2]">
                        {cs.histPeakUnemploymentPct.toFixed(1)}%
                      </div>
                    </div>
                    <div>
                      <div className="text-[#59554E]">Sacrifice</div>
                      <div className="font-semibold text-[#121212]">
                        {cs.histSacrificeRatio.toFixed(2)}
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
              Simpan hingga 6 konfigurasi kebijakan untuk membandingkan biaya disinflasi, NAIRU
              efektif, dan dampak sektor informal secara berdampingan.
            </p>
            {savedScenarios.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setSavedScenarios(clearPhillipsScenarios());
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
                Sesuaikan parameter pada tab Kurva Phillips &amp; Dinamika lalu klik Simpan
                Skenario untuk mulai membandingkan.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-md border border-[#EDE9E0]">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#FAF8F5] text-[#59554E] border-b border-[#EDE9E0]">
                  <tr>
                    <th className="px-3.5 py-2.5 font-medium">Nama Skenario</th>
                    <th className="px-3.5 py-2.5 font-medium">Profil</th>
                    <th className="px-3.5 py-2.5 font-medium text-right">Inflasi Q20</th>
                    <th className="px-3.5 py-2.5 font-medium text-right">U Puncak</th>
                    <th className="px-3.5 py-2.5 font-medium text-right">Sacrifice</th>
                    <th className="px-3.5 py-2.5 font-medium text-right">Rezim</th>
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
                      <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-[#E3120B]">
                        {sc.finalInflationPct.toFixed(1)}%
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-[#006BA2]">
                        {sc.peakUnemploymentPct.toFixed(1)}%
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-[#121212]">
                        {sc.sacrificeRatio.toFixed(2)}
                      </td>
                      <td
                        className="px-3.5 py-2.5 text-right font-semibold"
                        style={{ color: regimeColor(sc.regimeLabel) }}
                      >
                        {sc.regimeLabel}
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
                            onClick={() => setSavedScenarios(deletePhillipsScenario(sc.id))}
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
