import { useMemo, useState } from "react";
import * as echarts from "echarts";
import {
  Activity,
  Bookmark,
  History,
  PieChart,
  RotateCcw,
  Save,
  Sliders,
  Trash2,
} from "lucide-react";
import { ChartContainer, TERMINAL_CHART_BASE } from "./ChartContainer";
import { KpiCard } from "./UiPrimitives";
import {
  AtkinsonEpsilon,
  DEFAULT_REDISTRIBUTION_PARAMS,
  HISTORICAL_GINI_SERIES,
  INEQUALITY_PROFILES,
  RedistributionParams,
  SavedInequalityScenario,
  TransferProgramType,
  buildSensitivitySweep,
  clearInequalityScenarios,
  computeRedistribution,
  deleteInequalityScenario,
  loadSavedInequalityScenarios,
  saveInequalityScenario,
} from "../engines/inequalityLorenzEngine";

type InequalityTab = "lorenz" | "sensitivity" | "historical" | "scenarios";

function fmtSigned(n: number, decimals = 3): string {
  const sign = n > 0 ? "+" : "";
  return `${sign}${n.toFixed(decimals)}`;
}

export function InequalityLorenzSimulator() {
  const [activeTab, setActiveTab] = useState<InequalityTab>("lorenz");
  const [selectedProfileId, setSelectedProfileId] = useState<string>(INEQUALITY_PROFILES[0].id);
  const [params, setParams] = useState<RedistributionParams>({ ...DEFAULT_REDISTRIBUTION_PARAMS });
  const [activeHistCodes, setActiveHistCodes] = useState<string[]>([
    "IDN",
    "KOR",
    "SWE",
    "MYS",
    "BRA",
  ]);
  const [savedScenarios, setSavedScenarios] = useState<SavedInequalityScenario[]>(() =>
    loadSavedInequalityScenarios()
  );
  const [scenarioName, setScenarioName] = useState<string>("");
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const profile =
    INEQUALITY_PROFILES.find((p) => p.id === selectedProfileId) ?? INEQUALITY_PROFILES[0];

  const outcome = useMemo(() => computeRedistribution(profile, params), [profile, params]);
  const sweep = useMemo(() => buildSensitivitySweep(profile, params), [profile, params]);

  const handleSave = () => {
    const label =
      scenarioName.trim() ||
      `${profile.shortLabel} · ${
        params.programType === "targeted"
          ? "PKH/BLT"
          : params.programType === "universal"
          ? "Universal"
          : "Campuran"
      } (${params.transferBudgetPct.toFixed(1)}%)`;
    const next = saveInequalityScenario(label, profile, params, outcome);
    setSavedScenarios(next);
    setScenarioName("");
    setStatusNotice(`Skenario "${label}" tersimpan di browser.`);
  };

  const handleLoadScenario = (sc: SavedInequalityScenario) => {
    setSelectedProfileId(sc.profileId);
    setParams({ ...sc.params });
    setActiveTab("lorenz");
    setStatusNotice(`Skenario "${sc.name}" dimuat.`);
  };

  const toggleHistCountry = (code: string) => {
    if (code === "IDN") return; // keep Indonesia always anchored
    setActiveHistCodes((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]
    );
  };

  // Tab 1 ECharts: Dual Lorenz Curve
  const lorenzOption = useMemo<echarts.EChartsCoreOption>(() => {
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
        formatter: (items: any) => {
          const arr = Array.isArray(items) ? items : [items];
          const x = arr[0]?.value?.[0] ?? 0;
          const lines = arr.map(
            (it: any) => `${it.seriesName}: <strong>${Number(it.value[1]).toFixed(1)}%</strong>`
          );
          return `<strong>Populasi Kumulatif: ${x}%</strong><br/>${lines.join("<br/>")}`;
        },
      },
      xAxis: {
        type: "value",
        name: "Populasi Kumulatif (%)",
        nameLocation: "middle",
        nameGap: 26,
        min: 0,
        max: 100,
        interval: 20,
        axisLabel: { fontSize: 10, color: "#59554E" },
        splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
      },
      yAxis: {
        type: "value",
        name: "Pendapatan Kumulatif (%)",
        min: 0,
        max: 100,
        interval: 20,
        axisLabel: { fontSize: 10, color: "#59554E" },
        splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
      },
      series: [
        {
          name: "Pemerataan Sempurna (45°)",
          type: "line",
          showSymbol: false,
          data: [
            [0, 0],
            [100, 100],
          ],
          lineStyle: { color: "#59554E", width: 1.5, type: "dashed" },
        },
        {
          name: `Pasar Awal (G=${outcome.market.gini.toFixed(3)})`,
          type: "line",
          smooth: true,
          symbolSize: 5,
          data: outcome.lorenzMarket,
          lineStyle: { color: "#E3120B", width: 2.5 },
          itemStyle: { color: "#E3120B" },
          areaStyle: { color: "rgba(227, 18, 11, 0.08)" },
        },
        {
          name: `Pasca-Kebijakan (G=${outcome.disposable.gini.toFixed(3)})`,
          type: "line",
          smooth: true,
          symbolSize: 5,
          data: outcome.lorenzDisposable,
          lineStyle: { color: "#146C43", width: 2.8 },
          itemStyle: { color: "#146C43" },
          areaStyle: { color: "rgba(20, 108, 67, 0.08)" },
        },
      ],
    };
  }, [outcome]);

  // Tab 2 ECharts A: Sensitivity Sweep (Transfer Budget vs Gini & Efficiency Loss)
  const sensitivityOption = useMemo<echarts.EChartsCoreOption>(() => {
    return {
      ...TERMINAL_CHART_BASE,
      legend: {
        top: 0,
        textStyle: { fontSize: 10, color: "#4A4640" },
      },
      grid: { top: 40, left: 52, right: 54, bottom: 32, containLabel: true },
      tooltip: {
        trigger: "axis",
        backgroundColor: "#FFFFFF",
        borderColor: "#121212",
        borderWidth: 1,
        textStyle: { color: "#121212", fontSize: 11 },
      },
      xAxis: {
        type: "category",
        name: "Anggaran Transfer (% Pendapatan)",
        nameLocation: "middle",
        nameGap: 22,
        data: sweep.map((s) => `${s.budgetPct}%`),
        axisLabel: { fontSize: 10, color: "#121212" },
      },
      yAxis: [
        {
          type: "value",
          name: "Gini / Atkinson",
          scale: true,
          axisLabel: { fontSize: 10, color: "#146C43" },
          splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
        },
        {
          type: "value",
          name: "Rasio Palma",
          scale: true,
          axisLabel: { fontSize: 10, color: "#B45309" },
          splitLine: { show: false },
        },
      ],
      series: [
        {
          name: "Gini Disposabel",
          type: "line",
          smooth: true,
          symbolSize: 6,
          lineStyle: { color: "#146C43", width: 2.6 },
          itemStyle: { color: "#146C43" },
          data: sweep.map((s) => s.giniDisposable),
        },
        {
          name: `Atkinson A(ε=${params.atkinsonEpsilon})`,
          type: "line",
          smooth: true,
          symbolSize: 5,
          lineStyle: { color: "#006BA2", width: 2, type: "dashed" },
          itemStyle: { color: "#006BA2" },
          data: sweep.map((s) => s.atkinsonDisposable),
        },
        {
          name: "Rasio Palma (D10 / D1–D4)",
          type: "line",
          yAxisIndex: 1,
          smooth: true,
          symbolSize: 5,
          lineStyle: { color: "#B45309", width: 2 },
          itemStyle: { color: "#B45309" },
          data: sweep.map((s) => s.palmaDisposable),
        },
      ],
    };
  }, [sweep, params.atkinsonEpsilon]);

  // Tab 2 ECharts B: Net % Change per Decile (D1..D10)
  const decileImpactOption = useMemo<echarts.EChartsCoreOption>(() => {
    return {
      ...TERMINAL_CHART_BASE,
      legend: { show: false },
      grid: { top: 24, left: 48, right: 20, bottom: 26, containLabel: true },
      tooltip: {
        trigger: "axis",
        axisPointer: { type: "shadow" },
        backgroundColor: "#FFFFFF",
        borderColor: "#121212",
        borderWidth: 1,
        textStyle: { color: "#121212", fontSize: 11 },
        formatter: (items: any) => {
          const it = Array.isArray(items) ? items[0] : items;
          const row = outcome.deciles[it.dataIndex];
          if (!row) return "";
          return `<strong>${row.label}</strong><br/>Perubahan Bersih: ${fmtSigned(row.netChangePctOfMarket, 1)}%<br/>Pajak Efektif: ${row.effectiveTaxRatePct.toFixed(1)}%<br/>Transfer Diterima: ${row.transferReceivedPctIncome.toFixed(2)}% PDB`;
        },
      },
      xAxis: {
        type: "category",
        data: outcome.deciles.map((d) => d.label),
        axisLabel: { fontSize: 10, color: "#121212" },
      },
      yAxis: {
        type: "value",
        name: "Δ Bersih (%)",
        axisLabel: { fontSize: 10, color: "#59554E" },
        splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
      },
      series: [
        {
          type: "bar",
          barWidth: "58%",
          data: outcome.deciles.map((d) => ({
            value: d.netChangePctOfMarket,
            itemStyle: {
              color: d.netChangePctOfMarket >= 0 ? "#146C43" : "#E3120B",
            },
          })),
        },
      ],
    };
  }, [outcome.deciles]);

  // Tab 3 ECharts: Historical Gini 1990-2024
  const historicalOption = useMemo<echarts.EChartsCoreOption>(() => {
    const visible = HISTORICAL_GINI_SERIES.filter((c) => activeHistCodes.includes(c.code));
    return {
      ...TERMINAL_CHART_BASE,
      legend: {
        top: 0,
        textStyle: { fontSize: 10, color: "#4A4640" },
      },
      grid: { top: 44, left: 52, right: 24, bottom: 40, containLabel: true },
      tooltip: {
        trigger: "item",
        backgroundColor: "#FFFFFF",
        borderColor: "#121212",
        borderWidth: 1,
        textStyle: { color: "#121212", fontSize: 11 },
        formatter: (info: any) => {
          if (Array.isArray(info.value)) {
            return `<strong>${info.seriesName}</strong><br/>Tahun: ${info.value[0]}<br/>Gini: ${Number(info.value[1]).toFixed(3)}`;
          }
          return info.seriesName;
        },
      },
      xAxis: {
        type: "value",
        name: "Tahun",
        nameLocation: "middle",
        nameGap: 24,
        min: 1990,
        max: 2024,
        interval: 6,
        axisLabel: {
          fontSize: 10,
          color: "#59554E",
          formatter: (val: number) => String(Math.round(val)),
        },
        splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
      },
      yAxis: {
        type: "value",
        name: "Koefisien Gini",
        min: 0.2,
        max: 0.68,
        axisLabel: { fontSize: 10, color: "#59554E" },
        splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
      },
      series: visible.map((c) => ({
        name: c.name,
        type: "line",
        smooth: true,
        showSymbol: c.code === "IDN",
        symbolSize: 6,
        data: c.points,
        lineStyle: { color: c.color, width: c.code === "IDN" ? 3 : 1.9 },
        itemStyle: { color: c.color },
        ...(c.code === "IDN"
          ? {
              markPoint: {
                symbolSize: 38,
                label: { fontSize: 8, color: "#FFFFFF" },
                data: [
                  { name: "1998", coord: [1999, 0.312], value: "98" },
                  { name: "Puncak", coord: [2013, 0.413], value: "0.41" },
                  { name: "2024", coord: [2024, 0.379], value: "0.38" },
                ],
              },
            }
          : {}),
      })),
    };
  }, [activeHistCodes]);

  return (
    <section
      id="inequality-lorenz-simulator"
      className="glass-bento p-5 space-y-5"
      aria-label="Simulator Ketimpangan, Kurva Lorenz dan Koefisien Gini"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E6E2DA] pb-4">
        <div className="max-w-2xl">
          <p className="text-[11px] font-medium text-[#59554E]">
            Distribusi Pendapatan & Ekonomi Kesejahteraan · Analisis 10 Desil Mendalam
          </p>
          <h2 className="mt-1 font-serif text-xl font-bold leading-tight text-[#121212] text-balance">
            Simulator Ketimpangan, Kurva Lorenz & Koefisien Gini
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-[#59554E]">
            Evaluasi dampak pajak progresif, kebocoran penargetan PKH/BLT vs subsidi energi
            universal, indeks Atkinson/Theil/Palma/Kakwani, serta lintasan historis 1990–2024.
          </p>
        </div>

        {/* 4 Tabs */}
        <div
          role="tablist"
          aria-label="Mode simulator ketimpangan"
          className="flex flex-wrap items-center gap-1 rounded-md border border-[#D6D1C7] bg-[#FAF8F5] p-1"
        >
          {[
            { id: "lorenz" as InequalityTab, label: "Lorenz & Indeks", icon: PieChart },
            { id: "sensitivity" as InequalityTab, label: "Sensitivitas", icon: Activity },
            { id: "historical" as InequalityTab, label: "Historis 1990–2024", icon: History },
            { id: "scenarios" as InequalityTab, label: "Skenario", icon: Bookmark },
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
                className={`flex min-h-[36px] items-center gap-1.5 whitespace-nowrap shrink-0 rounded px-2.5 py-1.5 text-xs font-medium transition-colors duration-150 ${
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

      {/* Profile Selector Bar */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[11px] font-medium text-[#59554E]">Profil negara:</span>
        {INEQUALITY_PROFILES.map((p) => {
          const active = p.id === selectedProfileId;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => setSelectedProfileId(p.id)}
              className={`whitespace-nowrap shrink-0 rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                active
                  ? "border-[#E3120B] bg-[#E3120B] text-white"
                  : "border-[#D6D1C7] bg-white text-[#3F3D39] hover:border-[#121212]"
              }`}
            >
              {p.shortLabel}
            </button>
          );
        })}
      </div>

      {/* TAB 1: LORENZ CURVE, FULL METRICS & D1-D10 BREAKDOWN */}
      {activeTab === "lorenz" && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-stretch">
            <div className="lg:col-span-7">
              <ChartContainer
                title={`Kurva Lorenz: ${profile.country}`}
                subtitle={`${profile.periodLabel} · ${profile.noteId}`}
                option={lorenzOption}
                height={365}
              />
            </div>

            {/* Deep Analytical Controls & Progressivity Readout */}
            <div className="lg:col-span-5 flex flex-col justify-between gap-4 rounded-md border border-[#E6E2DA] bg-[#FAF8F5] p-4">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#121212]">
                    <Sliders className="h-3.5 w-3.5" aria-hidden="true" />
                    Parameter Kebijakan Redistribusi
                  </span>
                  <div className="flex items-center gap-1 text-[10px]">
                    <span className="text-[#59554E]">ε:</span>
                    {([0.5, 1.0, 2.0] as AtkinsonEpsilon[]).map((eps) => (
                      <button
                        key={eps}
                        type="button"
                        onClick={() => setParams((p) => ({ ...p, atkinsonEpsilon: eps }))}
                        className={`rounded px-1.5 py-0.5 font-mono-tabular font-medium ${
                          params.atkinsonEpsilon === eps
                            ? "bg-[#006BA2] text-white"
                            : "border border-[#D6D1C7] bg-white text-[#59554E]"
                        }`}
                      >
                        {eps}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Program Type Toggle */}
                <div className="grid grid-cols-3 gap-1 rounded-md border border-[#D6D1C7] bg-white p-1">
                  {(
                    [
                      { id: "targeted", label: "PKH / BLT" },
                      { id: "hybrid", label: "Campuran" },
                      { id: "universal", label: "Subsidi BBM" },
                    ] as Array<{ id: TransferProgramType; label: string }>
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setParams((p) => ({ ...p, programType: opt.id }))}
                      className={`min-h-[32px] whitespace-nowrap rounded px-2 py-1 text-[11px] font-medium transition-colors ${
                        params.programType === opt.id
                          ? "bg-[#121212] text-white"
                          : "text-[#59554E] hover:bg-[#FAF8F5] hover:text-[#121212]"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px]">
                      <label htmlFor="iq-tax-base" className="font-medium text-[#121212]">
                        Tarif Pajak Dasar
                      </label>
                      <span className="font-mono-tabular font-semibold text-[#B45309]">
                        {Math.round(params.taxBaseRate * 100)}%
                      </span>
                    </div>
                    <input
                      id="iq-tax-base"
                      type="range"
                      min={0}
                      max={35}
                      step={1}
                      value={Math.round(params.taxBaseRate * 100)}
                      onChange={(e) =>
                        setParams((p) => ({ ...p, taxBaseRate: Number(e.target.value) / 100 }))
                      }
                      className="w-full accent-[#B45309]"
                    />
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px]">
                      <label htmlFor="iq-prog" className="font-medium text-[#121212]">
                        Progresivitas (Kakwani)
                      </label>
                      <span className="font-mono-tabular font-semibold text-[#006BA2]">
                        {fmtSigned(params.progressivity * 100, 0)}%
                      </span>
                    </div>
                    <input
                      id="iq-prog"
                      type="range"
                      min={-12}
                      max={35}
                      step={1}
                      value={Math.round(params.progressivity * 100)}
                      onChange={(e) =>
                        setParams((p) => ({ ...p, progressivity: Number(e.target.value) / 100 }))
                      }
                      className="w-full accent-[#006BA2]"
                    />
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px]">
                      <label htmlFor="iq-budget" className="font-medium text-[#121212]">
                        Anggaran Transfer
                      </label>
                      <span className="font-mono-tabular font-semibold text-[#146C43]">
                        {params.transferBudgetPct.toFixed(1)}% PDB
                      </span>
                    </div>
                    <input
                      id="iq-budget"
                      type="range"
                      min={0}
                      max={16}
                      step={0.5}
                      value={params.transferBudgetPct}
                      onChange={(e) =>
                        setParams((p) => ({ ...p, transferBudgetPct: Number(e.target.value) }))
                      }
                      className="w-full accent-[#146C43]"
                    />
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px]">
                      <label htmlFor="iq-leak" className="font-medium text-[#121212]">
                        Galat Penargetan
                      </label>
                      <span className="font-mono-tabular font-semibold text-[#E3120B]">
                        {Math.round(params.targetingLeakage * 100)}%
                      </span>
                    </div>
                    <input
                      id="iq-leak"
                      type="range"
                      min={0}
                      max={60}
                      step={2}
                      value={Math.round(params.targetingLeakage * 100)}
                      onChange={(e) =>
                        setParams((p) => ({ ...p, targetingLeakage: Number(e.target.value) / 100 }))
                      }
                      className="w-full accent-[#E3120B]"
                    />
                  </div>
                </div>

                {/* Live Narrative */}
                <div className="rounded border border-[#E6E2DA] bg-white p-3 space-y-1">
                  <div className="flex items-center justify-between text-[11px] font-semibold text-[#121212]">
                    <span>Sintesis Redistribusi</span>
                    <span className="font-mono-tabular text-[#146C43]">
                      Pro-miskin: {outcome.proPoorEfficiencyPct.toFixed(1)}%
                    </span>
                  </div>
                  <p className="text-[11px] leading-relaxed text-[#3F3D39]">
                    {outcome.narrativeId}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 border-t border-[#E6E2DA] pt-3">
                <input
                  type="text"
                  value={scenarioName}
                  onChange={(e) => setScenarioName(e.target.value)}
                  placeholder="Nama paket kebijakan"
                  aria-label="Nama skenario redistribusi yang akan disimpan"
                  className="min-w-0 flex-1 rounded border border-[#D6D1C7] bg-white px-2.5 py-1.5 text-xs text-[#121212] placeholder:text-[#787268] focus:border-[#121212] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleSave}
                  className="inline-flex min-h-[34px] shrink-0 items-center gap-1 whitespace-nowrap rounded bg-[#121212] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#333333]"
                >
                  <Save className="h-3.5 w-3.5" aria-hidden="true" />
                  Simpan
                </button>
                <button
                  type="button"
                  onClick={() => setParams({ ...DEFAULT_REDISTRIBUTION_PARAMS })}
                  title="Reset parameter"
                  aria-label="Reset parameter redistribusi"
                  className="inline-flex min-h-[34px] items-center justify-center rounded border border-[#D6D1C7] bg-white px-2 text-[#59554E] hover:text-[#121212]"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* 5-Metric Full Analytical Suite Strip */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <KpiCard
              title="Gini Disposabel"
              value={outcome.disposable.gini.toFixed(3)}
              deltaText={`RS ${fmtSigned(outcome.reynoldsSmolensky)}`}
              deltaTone={outcome.reynoldsSmolensky > 0 ? "positive" : "negative"}
              meta={[`Pasar: ${outcome.market.gini.toFixed(3)}`]}
            />
            <KpiCard
              title={`Atkinson A(ε=${params.atkinsonEpsilon})`}
              value={outcome.disposable.atkinson.toFixed(3)}
              deltaText={fmtSigned(outcome.disposable.atkinson - outcome.market.atkinson)}
              deltaTone={outcome.disposable.atkinson < outcome.market.atkinson ? "positive" : "warning"}
              meta={[`Pasar: ${outcome.market.atkinson.toFixed(3)}`]}
            />
            <KpiCard
              title="Theil GE(1)"
              value={outcome.disposable.theil.toFixed(3)}
              deltaText={fmtSigned(outcome.disposable.theil - outcome.market.theil)}
              deltaTone="neutral"
              meta={[`Pasar: ${outcome.market.theil.toFixed(3)}`]}
            />
            <KpiCard
              title="Rasio Palma"
              value={`${outcome.disposable.palma.toFixed(2)}×`}
              deltaText={`S80/S20 ${outcome.disposable.s80s20.toFixed(1)}×`}
              deltaTone={outcome.disposable.palma < outcome.market.palma ? "positive" : "warning"}
              meta={[`D10 ÷ D1–D4 (awal ${outcome.market.palma.toFixed(2)}×)`]}
            />
            <KpiCard
              title="Indeks Kakwani"
              value={fmtSigned(outcome.kakwani)}
              deltaText={`Friksi ${outcome.efficiencyLossPct.toFixed(2)}%`}
              deltaTone={outcome.kakwani > 0 ? "positive" : outcome.kakwani < 0 ? "negative" : "neutral"}
              meta={[`Pajak: ${outcome.totalTaxRevenuePct.toFixed(1)}% PDB`]}
            />
          </div>

          {/* 10-Decile Complete Analytical Table */}
          <div className="rounded-md border border-[#E6E2DA] bg-white p-4 space-y-2.5">
            <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#EDE9E0] pb-2">
              <h3 className="font-serif text-sm font-bold text-[#121212]">
                Dekomposisi Distribusi 10 Desil (D1 Terbawah – D10 Teratas)
              </h3>
              <span className="font-mono-tabular text-[11px] text-[#59554E]">
                Pangsa 40% Terbawah: {outcome.market.bottom40SharePct.toFixed(1)}% →{" "}
                <strong className="text-[#146C43]">
                  {outcome.disposable.bottom40SharePct.toFixed(1)}%
                </strong>{" "}
                · P90/P10: {outcome.disposable.p90p10.toFixed(1)}×
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] text-left text-xs">
                <thead>
                  <tr className="border-b border-[#E6E2DA] text-[11px] font-medium text-[#59554E]">
                    <th className="py-1.5 pr-3">Desil</th>
                    <th className="py-1.5 pr-3 text-right">Pangsa Pasar</th>
                    <th className="py-1.5 pr-3 text-right">Tarif Pajak Efektif</th>
                    <th className="py-1.5 pr-3 text-right">Pajak (% PDB)</th>
                    <th className="py-1.5 pr-3 text-right">Transfer (% PDB)</th>
                    <th className="py-1.5 pr-3 text-right">Pangsa Disposabel</th>
                    <th className="py-1.5 text-right">Δ Bersih</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDE9E0] font-mono-tabular">
                  {outcome.deciles.map((row) => (
                    <tr key={row.decile} className="hover:bg-[#FAF8F5]">
                      <td className="py-1.5 pr-3 font-semibold text-[#121212]">{row.label}</td>
                      <td className="py-1.5 pr-3 text-right text-[#3F3D39]">
                        {row.marketSharePct.toFixed(2)}%
                      </td>
                      <td className="py-1.5 pr-3 text-right text-[#B45309]">
                        {row.effectiveTaxRatePct.toFixed(1)}%
                      </td>
                      <td className="py-1.5 pr-3 text-right text-[#E3120B]">
                        −{row.taxPaidPctIncome.toFixed(2)}
                      </td>
                      <td className="py-1.5 pr-3 text-right text-[#146C43]">
                        +{row.transferReceivedPctIncome.toFixed(2)}
                      </td>
                      <td className="py-1.5 pr-3 text-right font-semibold text-[#121212]">
                        {row.disposableSharePct.toFixed(2)}%
                      </td>
                      <td
                        className={`py-1.5 text-right font-semibold ${
                          row.netChangePctOfMarket >= 0 ? "text-[#146C43]" : "text-[#E3120B]"
                        }`}
                      >
                        {fmtSigned(row.netChangePctOfMarket, 1)}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: REDISTRIBUTION SENSITIVITY & DECILE INCIDENCE */}
      {activeTab === "sensitivity" && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <ChartContainer
                title="Kurva Sensitivitas Anggaran Transfer terhadap Indeks Ketimpangan"
                subtitle="Memetakan penurunan Gini, Atkinson, dan Rasio Palma dari anggaran 0% hingga 16% pendapatan"
                option={sensitivityOption}
                height={340}
              />
            </div>
            <div className="lg:col-span-5">
              <ChartContainer
                title="Insidensi Bersih per Desil (Δ% dari Pendapatan Pasar)"
                subtitle={`Skema: ${
                  params.programType === "targeted"
                    ? "Transfer Tepat Sasaran (PKH/BLT)"
                    : params.programType === "universal"
                    ? "Subsidi Energi Universal"
                    : "Campuran 50/50"
                }`}
                option={decileImpactOption}
                height={340}
              />
            </div>
          </div>

          {/* Deep Sensitivity Parameters Bar */}
          <div className="grid grid-cols-1 gap-4 rounded-md border border-[#E6E2DA] bg-[#FAF8F5] p-4 md:grid-cols-3">
            <div className="space-y-1">
              <div className="flex justify-between text-xs">
                <label htmlFor="sens-elast" className="font-medium text-[#121212]">
                  Elastisitas Friksi Efisiensi (Okun)
                </label>
                <span className="font-mono-tabular font-semibold text-[#E3120B]">
                  {params.efficiencyElasticity.toFixed(2)}
                </span>
              </div>
              <input
                id="sens-elast"
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={params.efficiencyElasticity}
                onChange={(e) =>
                  setParams((p) => ({ ...p, efficiencyElasticity: Number(e.target.value) }))
                }
                className="w-full accent-[#E3120B]"
              />
              <p className="text-[10px] text-[#59554E]">
                Estimasi biaya distorsi insentif pajak: {outcome.efficiencyLossPct.toFixed(2)}% output.
              </p>
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-xs">
                <label htmlFor="sens-leak" className="font-medium text-[#121212]">
                  Galat Inklusi / Kebocoran Target
                </label>
                <span className="font-mono-tabular font-semibold text-[#B45309]">
                  {Math.round(params.targetingLeakage * 100)}%
                </span>
              </div>
              <input
                id="sens-leak"
                type="range"
                min={0}
                max={60}
                step={2}
                value={Math.round(params.targetingLeakage * 100)}
                onChange={(e) =>
                  setParams((p) => ({ ...p, targetingLeakage: Number(e.target.value) / 100 }))
                }
                className="w-full accent-[#B45309]"
              />
              <p className="text-[10px] text-[#59554E]">
                Porsi transfer yang benar-benar diterima D1–D4: {outcome.proPoorEfficiencyPct.toFixed(1)}%.
              </p>
            </div>

            <div className="space-y-1">
              <div className="text-xs font-medium text-[#121212]">Bandingkan Arsitektur Program</div>
              <div className="grid grid-cols-3 gap-1 pt-0.5">
                {(
                  [
                    { id: "targeted", label: "PKH/BLT" },
                    { id: "hybrid", label: "Campuran" },
                    { id: "universal", label: "Universal" },
                  ] as Array<{ id: TransferProgramType; label: string }>
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setParams((p) => ({ ...p, programType: opt.id }))}
                    className={`rounded px-2 py-1.5 text-[11px] font-medium transition-colors ${
                      params.programType === opt.id
                        ? "bg-[#121212] text-white"
                        : "border border-[#D6D1C7] bg-white text-[#59554E] hover:text-[#121212]"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              <p className="text-[10px] text-[#59554E]">
                Keseimbangan fiskal skema: {fmtSigned(outcome.fiscalBalancePct, 1)}% PDB.
              </p>
            </div>
          </div>

          {/* Mathematical Reference Block */}
          <div className="rounded-md border border-[#D6D1C7] bg-white p-4">
            <h3 className="mb-2 font-serif text-sm font-bold text-[#121212]">
              Persamaan Formal Pengukuran Ketimpangan
            </h3>
            <div className="grid grid-cols-1 gap-2.5 font-mono-tabular text-[11px] md:grid-cols-4">
              <div className="rounded border border-[#EDE9E0] bg-[#FAF8F5] p-2.5">
                <div className="text-[10px] text-[#59554E]">Gini (Trapesium Lorenz)</div>
                <div className="mt-0.5 font-semibold text-[#121212]">G = 1 − 2·∫L(p)dp</div>
              </div>
              <div className="rounded border border-[#EDE9E0] bg-[#FAF8F5] p-2.5">
                <div className="text-[10px] text-[#59554E]">Atkinson (Aversi ε)</div>
                <div className="mt-0.5 font-semibold text-[#006BA2]">A(ε) = 1 − y_EDE / μ</div>
              </div>
              <div className="rounded border border-[#EDE9E0] bg-[#FAF8F5] p-2.5">
                <div className="text-[10px] text-[#59554E]">Kakwani (Progresivitas)</div>
                <div className="mt-0.5 font-semibold text-[#B45309]">K = C_pajak − G_pasar</div>
              </div>
              <div className="rounded border border-[#EDE9E0] bg-[#FAF8F5] p-2.5">
                <div className="text-[10px] text-[#59554E]">Reynolds–Smolensky</div>
                <div className="mt-0.5 font-semibold text-[#146C43]">RS = G_pasar − G_dispos</div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: HISTORICAL CASE STUDIES 1990-2024 */}
      {activeTab === "historical" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-medium text-[#59554E]">Negara pembanding:</span>
            {HISTORICAL_GINI_SERIES.map((c) => {
              const active = activeHistCodes.includes(c.code);
              return (
                <button
                  key={c.code}
                  type="button"
                  onClick={() => toggleHistCountry(c.code)}
                  className={`whitespace-nowrap shrink-0 rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                    active
                      ? c.code === "IDN"
                        ? "border-[#E3120B] bg-[#E3120B] text-white"
                        : "border-[#121212] bg-[#121212] text-white"
                      : "border-[#D6D1C7] bg-white text-[#59554E] hover:border-[#121212]"
                  }`}
                >
                  {c.shortName}
                </button>
              );
            })}
          </div>

          <ChartContainer
            title="Lintasan Historis Koefisien Gini: Indonesia vs Global (1990–2024)"
            subtitle="Pola seri historis terkalibrasi berbasis rujukan BPS & World Bank untuk evaluasi jangka panjang"
            option={historicalOption}
            height={365}
          />

          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {[
              {
                title: "1998–1999 · Penurunan Sesaat Krisis",
                text: "Gini Indonesia turun ke ~0.312 akibat kontraksi tajam aset & pendapatan kelompok berpendapatan atas di perkotaan saat krisis moneter Asia.",
              },
              {
                title: "2011–2014 · Puncak Boom Komoditas",
                text: "Lonjakan ketimpangan ke puncak ~0.413 mencerminkan manfaat pertumbuhan yang terkonsentrasi pada sektor komoditas dan pekerja berkeahlian tinggi.",
              },
              {
                title: "2020–2024 · Konsolidasi Jaring Pengaman",
                text: "Perluasan bansos PKH, BLT, dan Dana Desa membantu menahan dampak pandemi sehingga Gini kembali melandai di kisaran 0.379.",
              },
            ].map((item) => (
              <div
                key={item.title}
                className="rounded-md border border-[#E6E2DA] bg-[#FAF8F5] p-3.5 space-y-1"
              >
                <div className="font-serif text-xs font-bold text-[#121212]">{item.title}</div>
                <p className="text-[11px] leading-relaxed text-[#3F3D39]">{item.text}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: SAVED SCENARIOS COMPARISON */}
      {activeTab === "scenarios" && (
        <div className="rounded-md border border-[#E6E2DA] bg-white p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EDE9E0] pb-2.5">
            <div>
              <h3 className="font-serif text-sm font-bold text-[#121212]">
                Perbandingan Paket Kebijakan Redistribusi Tersimpan
              </h3>
              <p className="text-[11px] text-[#59554E]">
                Disimpan lokal di browser Anda ({savedScenarios.length}/6 slot).
              </p>
            </div>
            {savedScenarios.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setSavedScenarios(clearInequalityScenarios());
                  setStatusNotice("Semua skenario redistribusi telah dihapus.");
                }}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-[#E3120B] hover:underline"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                Hapus Semua
              </button>
            )}
          </div>

          {savedScenarios.length === 0 ? (
            <p className="py-6 text-center text-xs text-[#59554E]">
              Belum ada paket kebijakan tersimpan. Atur pajak, progresivitas, atau skema transfer di tab Lorenz & Indeks lalu tekan Simpan.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[700px] text-left text-xs">
                <thead>
                  <tr className="border-b border-[#E6E2DA] text-[11px] font-medium text-[#59554E]">
                    <th className="py-2 pr-3">Nama Skenario</th>
                    <th className="py-2 pr-3">Profil & Skema</th>
                    <th className="py-2 pr-3 text-right">Gini Awal → Akhir</th>
                    <th className="py-2 pr-3 text-right">RS</th>
                    <th className="py-2 pr-3 text-right">Palma</th>
                    <th className="py-2 pr-3 text-right">D1–D4</th>
                    <th className="py-2 pr-3 text-right">Friksi</th>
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
                      <td className="py-2 pr-3 font-sans text-[11px] text-[#3F3D39]">
                        {sc.countryLabel} · {sc.programType}
                      </td>
                      <td className="py-2 pr-3 text-right text-[#121212]">
                        {sc.giniMarket.toFixed(3)} → <strong>{sc.giniDisposable.toFixed(3)}</strong>
                      </td>
                      <td className="py-2 pr-3 text-right font-semibold text-[#146C43]">
                        {fmtSigned(sc.reynoldsSmolensky)}
                      </td>
                      <td className="py-2 pr-3 text-right text-[#B45309]">
                        {sc.palmaDisposable.toFixed(2)}×
                      </td>
                      <td className="py-2 pr-3 text-right text-[#006BA2]">
                        {sc.bottom40SharePct.toFixed(1)}%
                      </td>
                      <td className="py-2 pr-3 text-right text-[#E3120B]">
                        {sc.efficiencyLossPct.toFixed(2)}%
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
                            onClick={() => setSavedScenarios(deleteInequalityScenario(sc.id))}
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
