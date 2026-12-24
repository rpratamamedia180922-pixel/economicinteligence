import { useMemo, useState } from "react";
import * as echarts from "echarts";
import {
  Activity,
  Calculator,
  Globe,
  RotateCcw,
  Sliders,
} from "lucide-react";
import { ChartContainer, TERMINAL_CHART_BASE } from "./ChartContainer";
import { KpiCard } from "./UiPrimitives";
import {
  DEFAULT_TAYLOR_PARAMS,
  TAYLOR_CASE_STUDIES,
  TAYLOR_PRESETS,
  TaylorCaseStudy,
  TaylorRuleParams,
  runTaylorRuleSimulation,
} from "../engines/taylorRuleEngine";

type TaylorTab = "calculator" | "dynamics" | "cases";

function fmtPct(v: number, digits = 2): string {
  return `${v.toLocaleString("id-ID", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })}%`;
}

function fmtSignedPct(v: number, digits = 2): string {
  const sign = v > 0 ? "+" : v < 0 ? "−" : "";
  return `${sign}${fmtPct(Math.abs(v), digits)}`;
}

interface TaylorSliderSpec {
  key: keyof TaylorRuleParams;
  label: string;
  min: number;
  max: number;
  step: number;
  unit: string;
  digits: number;
  hint: string;
}

const TAYLOR_SLIDER_GROUPS: Array<{
  title: string;
  items: TaylorSliderSpec[];
}> = [
  {
    title: "Kondisi Makro & Sasaran Inflasi",
    items: [
      {
        key: "actualInflationPct",
        label: "Inflasi Aktual (π)",
        min: 0.0,
        max: 10.0,
        step: 0.1,
        unit: "%",
        digits: 2,
        hint: "Laju inflasi IHK tahunan saat ini (YoY).",
      },
      {
        key: "targetInflationPct",
        label: "Target Inflasi BI (π*)",
        min: 1.0,
        max: 5.0,
        step: 0.25,
        unit: "%",
        digits: 2,
        hint: "Titik tengah koridor sasaran inflasi Bank Indonesia (2,5%±1%).",
      },
      {
        key: "outputGapPct",
        label: "Kesenjangan Output (y = Y − Y*)",
        min: -6.0,
        max: 6.0,
        step: 0.1,
        unit: "%",
        digits: 1,
        hint: "Positif: ekonomi di atas kapasitas potensial; Negatif: resesi.",
      },
      {
        key: "neutralRealRatePct",
        label: "Suku Bunga Riil Netral (r*)",
        min: 0.5,
        max: 4.5,
        step: 0.25,
        unit: "%",
        digits: 2,
        hint: "Suku bunga riil keseimbangan jangka panjang.",
      },
    ],
  },
  {
    title: "Bobot Kebijakan & Inersia Bank Sentral",
    items: [
      {
        key: "inflationWeight",
        label: "Bobot Kesenjangan Inflasi (φ_π)",
        min: -0.3,
        max: 1.5,
        step: 0.05,
        unit: "",
        digits: 2,
        hint: "Harus > 0 agar kemiringan total (1 + φ_π) > 1 (Prinsip Taylor).",
      },
      {
        key: "outputWeight",
        label: "Bobot Output Gap (φ_y)",
        min: 0.0,
        max: 1.5,
        step: 0.05,
        unit: "",
        digits: 2,
        hint: "Klasik Taylor (1993) = 0,50; Taylor (1999) lebih responsif = 1,00.",
      },
      {
        key: "smoothingRho",
        label: "Faktor Inersia / Smoothing (ρ)",
        min: 0.0,
        max: 0.9,
        step: 0.05,
        unit: "",
        digits: 2,
        hint: "Meratakan penyesuaian BI-Rate terhadap suku bunga periode sebelumnya.",
      },
      {
        key: "currentBiRatePct",
        label: "BI-Rate Berjalan Saat Ini (i_{t−1})",
        min: 1.0,
        max: 12.0,
        step: 0.25,
        unit: "%",
        digits: 2,
        hint: "Acuan suku bunga saat ini sebelum Rapat Dewan Gubernur.",
      },
    ],
  },
  {
    title: "Mandat Stabilitas Kurs (Ekonomi Terbuka BI)",
    items: [
      {
        key: "fxDepreciationPct",
        label: "Depresiasi Kurs Rupiah (Δe YoY)",
        min: -8.0,
        max: 15.0,
        step: 0.5,
        unit: "%",
        digits: 1,
        hint: "Positif = pelemahan Rupiah terhadap USD; Negatif = apresiasi.",
      },
      {
        key: "fxWeight",
        label: "Respons Kurs (φ_e)",
        min: 0.0,
        max: 0.4,
        step: 0.05,
        unit: "",
        digits: 2,
        hint: "0,00 untuk aturan tertutup AS; 0,10–0,25 untuk bank sentral emerging.",
      },
    ],
  },
];

function decisionBadgeColor(
  decision: "Naikkan BI-Rate" | "Pertahankan BI-Rate" | "Pangkas BI-Rate"
): string {
  if (decision === "Naikkan BI-Rate") return "#E3120B";
  if (decision === "Pangkas BI-Rate") return "#146C43";
  return "#006BA2";
}

export function TaylorRuleSimulator() {
  const [activeTab, setActiveTab] = useState<TaylorTab>("calculator");
  const [params, setParams] = useState<TaylorRuleParams>({
    ...DEFAULT_TAYLOR_PARAMS,
  });
  const [selectedCaseId, setSelectedCaseId] = useState<string>(
    TAYLOR_CASE_STUDIES[0].id
  );
  const [notice, setNotice] = useState<string | null>(null);

  const result = useMemo(() => runTaylorRuleSimulation(params), [params]);

  const caseBenchmarks = useMemo(
    () =>
      TAYLOR_CASE_STUDIES.map((cs) => ({
        cs,
        sim: runTaylorRuleSimulation(cs.params),
      })),
    []
  );

  const handleReset = () => {
    setParams({ ...DEFAULT_TAYLOR_PARAMS });
    setSelectedCaseId(TAYLOR_CASE_STUDIES[0].id);
    setNotice("Parameter Aturan Taylor dikembalikan ke acuan normal BI.");
  };

  const handleLoadCase = (cs: TaylorCaseStudy) => {
    setSelectedCaseId(cs.id);
    setParams({ ...cs.params });
    setActiveTab("calculator");
    setNotice(`Studi kasus "${cs.shortLabel}" dimuat ke kalkulator.`);
  };

  // Chart 1: Decomposition Bar Chart
  const decompositionOption = useMemo<echarts.EChartsOption>(
    () => ({
      ...TERMINAL_CHART_BASE,
      tooltip: {
        trigger: "axis",
        axisPointer: { type: "shadow" },
        backgroundColor: "#FFFFFF",
        borderColor: "#D6D1C7",
        borderWidth: 1,
        textStyle: { color: "#121212", fontSize: 11 },
      },
      grid: { left: 48, right: 20, top: 32, bottom: 52 },
      xAxis: {
        type: "category",
        data: result.decomposition.map((d) => d.label),
        axisLabel: {
          color: "#3F3D39",
          fontSize: 10,
          interval: 0,
          rotate: 16,
        },
      },
      yAxis: {
        type: "value",
        name: "Suku Bunga (%)",
        nameTextStyle: { color: "#59554E", fontSize: 10 },
        axisLabel: { color: "#59554E", fontSize: 10, formatter: "{value}%" },
        splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
      },
      series: [
        {
          name: "Kontribusi (%)",
          type: "bar",
          barMaxWidth: 36,
          data: result.decomposition.map((d) => ({
            value: d.contributionPct,
            itemStyle: {
              color:
                d.kind === "total"
                  ? "#121212"
                  : d.kind === "base"
                    ? "#006BA2"
                    : d.contributionPct >= 0
                      ? "#B45309"
                      : "#146C43",
            },
          })),
          label: {
            show: true,
            position: "top",
            formatter: (p: { value?: unknown }) =>
              `${Number(p.value ?? 0).toFixed(2)}%`,
            fontSize: 10,
            color: "#121212",
          },
          markLine: {
            symbol: "none",
            silent: true,
            lineStyle: { color: "#E3120B", type: "dashed", width: 1.5 },
            data: [
              {
                yAxis: params.currentBiRatePct,
                label: {
                  show: true,
                  position: "insideEndTop",
                  formatter: `BI-Rate Aktual ${fmtPct(params.currentBiRatePct)}`,
                  color: "#E3120B",
                  fontSize: 10,
                },
              },
            ],
          },
        },
      ],
    }),
    [result.decomposition, params.currentBiRatePct]
  );

  // Chart 2: Policy Reaction Curve i(pi) vs Fisher 45-degree Neutral Line
  const reactionPlaneOption = useMemo<echarts.EChartsOption>(
    () => ({
      ...TERMINAL_CHART_BASE,
      tooltip: {
        trigger: "axis",
        backgroundColor: "#FFFFFF",
        borderColor: "#D6D1C7",
        borderWidth: 1,
        textStyle: { color: "#121212", fontSize: 11 },
      },
      legend: { top: 0, textStyle: { fontSize: 10, color: "#3F3D39" } },
      grid: { left: 48, right: 20, top: 42, bottom: 40 },
      xAxis: {
        type: "value",
        name: "Inflasi Aktual π (%)",
        nameLocation: "middle",
        nameGap: 24,
        min: 0,
        max: 9,
        nameTextStyle: { color: "#59554E", fontSize: 10 },
        axisLabel: { color: "#59554E", fontSize: 10, formatter: "{value}%" },
        splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
      },
      yAxis: {
        type: "value",
        name: "Suku Bunga (%)",
        min: 0,
        nameTextStyle: { color: "#59554E", fontSize: 10 },
        axisLabel: { color: "#59554E", fontSize: 10, formatter: "{value}%" },
        splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
      },
      series: [
        {
          name: "Garis Netral Fisher (r* + π, slope=1)",
          type: "line",
          showSymbol: false,
          data: result.reactionCurves.map((pt) => [
            pt.inflationPct,
            pt.fisherNeutralPct,
          ]),
          lineStyle: { color: "#8C857B", width: 1.8, type: "dashed" },
          itemStyle: { color: "#8C857B" },
        },
        {
          name: "Reaksi Output Gap y = −2%",
          type: "line",
          showSymbol: false,
          data: result.reactionCurves.map((pt) => [
            pt.inflationPct,
            pt.recessionRatePct,
          ]),
          lineStyle: { color: "#146C43", width: 1.8 },
          itemStyle: { color: "#146C43" },
        },
        {
          name: "Reaksi Dasar y = 0%",
          type: "line",
          showSymbol: false,
          data: result.reactionCurves.map((pt) => [
            pt.inflationPct,
            pt.baselineRatePct,
          ]),
          lineStyle: { color: "#006BA2", width: 2.4 },
          itemStyle: { color: "#006BA2" },
        },
        {
          name: "Reaksi Overheat y = +2%",
          type: "line",
          showSymbol: false,
          data: result.reactionCurves.map((pt) => [
            pt.inflationPct,
            pt.overheatRatePct,
          ]),
          lineStyle: { color: "#E3120B", width: 1.8 },
          itemStyle: { color: "#E3120B" },
        },
        {
          name: "Titik Kebijakan Aktif",
          type: "scatter",
          symbolSize: 11,
          z: 8,
          data: [[params.actualInflationPct, result.targetRatePct]],
          itemStyle: { color: "#121212" },
        },
      ],
    }),
    [result.reactionCurves, result.targetRatePct, params.actualInflationPct]
  );

  // Chart 3: Forward 12-Quarter Macro Path
  const forwardPathOption = useMemo<echarts.EChartsOption>(
    () => ({
      ...TERMINAL_CHART_BASE,
      tooltip: {
        trigger: "axis",
        backgroundColor: "#FFFFFF",
        borderColor: "#D6D1C7",
        borderWidth: 1,
        textStyle: { color: "#121212", fontSize: 11 },
      },
      legend: { top: 0, textStyle: { fontSize: 10, color: "#3F3D39" } },
      grid: { left: 48, right: 20, top: 40, bottom: 32 },
      xAxis: {
        type: "category",
        data: result.forwardPath.map((q) => q.label),
        axisLabel: { color: "#59554E", fontSize: 10 },
      },
      yAxis: {
        type: "value",
        name: "Persentase (%)",
        nameTextStyle: { color: "#59554E", fontSize: 10 },
        axisLabel: { color: "#59554E", fontSize: 10, formatter: "{value}%" },
        splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
      },
      series: [
        {
          name: "BI-Rate Tersmooth",
          type: "line",
          data: result.forwardPath.map((q) => q.smoothedRatePct),
          lineStyle: { color: "#121212", width: 2.5 },
          itemStyle: { color: "#121212" },
        },
        {
          name: "Taylor Murni (Tanpa Inersia)",
          type: "line",
          data: result.forwardPath.map((q) => q.unsmoothedRatePct),
          lineStyle: { color: "#8C857B", width: 1.8, type: "dashed" },
          itemStyle: { color: "#8C857B" },
        },
        {
          name: "Jalur Inflasi (π)",
          type: "line",
          data: result.forwardPath.map((q) => q.inflationPct),
          lineStyle: { color: "#E3120B", width: 2.1 },
          itemStyle: { color: "#E3120B" },
        },
        {
          name: "Output Gap (y)",
          type: "line",
          data: result.forwardPath.map((q) => q.outputGapPct),
          lineStyle: { color: "#006BA2", width: 2.0 },
          itemStyle: { color: "#006BA2" },
        },
      ],
    }),
    [result.forwardPath]
  );

  // Chart 4: Case Study Rate Comparison
  const caseBenchmarkOption = useMemo<echarts.EChartsOption>(
    () => ({
      ...TERMINAL_CHART_BASE,
      tooltip: {
        trigger: "axis",
        axisPointer: { type: "shadow" },
        backgroundColor: "#FFFFFF",
        borderColor: "#D6D1C7",
        borderWidth: 1,
        textStyle: { color: "#121212", fontSize: 11 },
      },
      legend: { top: 0, textStyle: { fontSize: 10, color: "#3F3D39" } },
      grid: { left: 48, right: 20, top: 38, bottom: 42 },
      xAxis: {
        type: "category",
        data: caseBenchmarks.map((b) => b.cs.shortLabel),
        axisLabel: { color: "#59554E", fontSize: 10, interval: 0, rotate: 10 },
      },
      yAxis: {
        type: "value",
        name: "Suku Bunga (%)",
        axisLabel: { color: "#59554E", fontSize: 10, formatter: "{value}%" },
        splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
      },
      series: [
        {
          name: "Suku Bunga Berjalan",
          type: "bar",
          barMaxWidth: 22,
          data: caseBenchmarks.map((b) => b.cs.params.currentBiRatePct),
          itemStyle: { color: "#8C857B" },
        },
        {
          name: "Rekomendasi RDG Tersmooth",
          type: "bar",
          barMaxWidth: 22,
          data: caseBenchmarks.map((b) => b.sim.rdgRoundedRatePct),
          itemStyle: { color: "#006BA2" },
        },
        {
          name: "Sasaran Taylor Murni",
          type: "bar",
          barMaxWidth: 22,
          data: caseBenchmarks.map((b) => b.sim.targetRatePct),
          itemStyle: { color: "#121212" },
        },
      ],
    }),
    [caseBenchmarks]
  );

  return (
    <section
      id="taylor-rule-simulator"
      className="rounded-md border border-[#D6D1C7] bg-[#FFFFFF] p-4 sm:p-6 space-y-5"
    >
      {/* Header */}
      <div className="flex flex-col gap-3 border-b border-[#EDE9E0] pb-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="space-y-1.5 max-w-3xl">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium uppercase tracking-wider text-[#59554E]">
            <Calculator className="h-3.5 w-3.5 text-[#006BA2]" aria-hidden="true" />
            <span>Ekonomi Moneter</span>
            <span className="text-[#C8C2B7]">·</span>
            <span>Aturan Reaksi Kebijakan Bank Sentral</span>
          </div>
          <h2 className="font-serif text-xl sm:text-2xl font-bold tracking-tight text-[#121212]">
            Kalkulator Aturan Taylor (Taylor Rule) &amp; Rekomendasi BI-Rate
          </h2>
          <p className="text-xs sm:text-sm leading-relaxed text-[#59554E]">
            Hitung rekomendasi suku bunga acuan berdasarkan deviasi inflasi terhadap sasaran (<em>π − π*</em>), kesenjangan output (<em>output gap</em>), bobot stabilitas kurs Rupiah, serta perataan inersia suku bunga antar Rapat Dewan Gubernur.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            className="inline-flex items-center rounded border px-2.5 py-1 text-[11px] font-semibold"
            style={{
              borderColor: decisionBadgeColor(result.rdgDecision),
              color: decisionBadgeColor(result.rdgDecision),
              backgroundColor: "#FAF8F5",
            }}
          >
            Sinyal RDG: {result.rdgDecision}
          </span>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex min-h-[34px] items-center gap-1.5 whitespace-nowrap rounded border border-[#D6D1C7] bg-[#FAF8F5] px-2.5 py-1 text-xs font-medium text-[#121212] transition-colors hover:border-[#121212]"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Reset
          </button>
        </div>
      </div>

      {/* Presets Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-[#EDE9E0] bg-[#FAF8F5] p-3">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-[#59554E]">
          Skenario Cepat:
        </span>
        <div className="flex flex-wrap items-center gap-1.5">
          {TAYLOR_PRESETS.map((pr) => (
            <button
              key={pr.id}
              type="button"
              onClick={() => {
                setParams({ ...pr.params });
                setNotice(`Skenario "${pr.label}" diterapkan.`);
              }}
              className="inline-flex min-h-[30px] items-center whitespace-nowrap rounded border border-[#D6D1C7] bg-white px-2.5 py-1 text-[11px] font-medium text-[#121212] transition-colors hover:border-[#121212]"
            >
              {pr.label}
            </button>
          ))}
        </div>
      </div>

      {notice && (
        <div className="rounded border border-[#D6D1C7] bg-[#FAF8F5] px-3 py-2 text-xs text-[#3F3D39]">
          {notice}
        </div>
      )}

      {/* 4 KPI Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard
          title="Rekomendasi Taylor Murni (i*)"
          value={fmtPct(result.targetRatePct)}
          deltaText={`Taylor 1993: ${fmtPct(result.taylor1993RatePct)} | Riil ${fmtSignedPct(result.realPolicyRatePct)}`}
          deltaTone={result.isZeroLowerBound ? "warning" : "neutral"}
        />
        <KpiCard
          title="Rekomendasi RDG (Inersia 25 bps)"
          value={fmtPct(result.rdgRoundedRatePct)}
          deltaText={`Tersmooth ${fmtPct(result.smoothedRatePct)} (ρ=${params.smoothingRho.toFixed(2)})`}
          deltaTone="neutral"
        />
        <KpiCard
          title="Selisih vs BI-Rate Aktual"
          value={`${result.rateGapVsCurrentBps >= 0 ? "+" : ""}${result.rateGapVsCurrentBps} bps`}
          deltaText={`${result.rdgDecision} (dari ${fmtPct(params.currentBiRatePct)})`}
          deltaTone={
            result.rateGapVsCurrentBps >= 12
              ? "negative"
              : result.rateGapVsCurrentBps <= -12
                ? "positive"
                : "neutral"
          }
        />
        <KpiCard
          title="Prinsip Taylor (1 + φ_π)"
          value={`${result.totalInflationSlope.toFixed(2)}×`}
          deltaText={
            result.satisfiesTaylorPrinciple
              ? `Stabil (>1,00) · ${result.policyStance}`
              : "Tidak Stabil (≤1,00)"
          }
          deltaTone={result.satisfiesTaylorPrinciple ? "positive" : "negative"}
        />
      </div>

      {/* Tabs */}
      <div
        role="tablist"
        aria-label="Tab Kalkulator Aturan Taylor"
        className="flex items-center gap-1 overflow-x-auto border-b border-[#EDE9E0]"
      >
        {[
          { id: "calculator", label: "Kalkulator & Dekomposisi", icon: Sliders },
          { id: "dynamics", label: "Jalur 12 Kuartal & Matriks RDG", icon: Activity },
          { id: "cases", label: "Studi Kasus BI & Global", icon: Globe },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id as TaylorTab)}
              className={`inline-flex min-h-[38px] shrink-0 items-center gap-1.5 whitespace-nowrap border-b-2 px-3 py-2 text-xs font-semibold transition-colors ${
                active
                  ? "border-[#121212] text-[#121212]"
                  : "border-transparent text-[#59554E] hover:text-[#121212]"
              }`}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: CALCULATOR & DECOMPOSITION */}
      {activeTab === "calculator" && (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
          {/* Left Sliders */}
          <div className="xl:col-span-4 space-y-4 rounded border border-[#EDE9E0] bg-[#FAF8F5] p-3.5">
            {TAYLOR_SLIDER_GROUPS.map((group) => (
              <div key={group.title} className="space-y-2.5">
                <h3 className="border-b border-[#E6E2DA] pb-1 text-[11px] font-bold uppercase tracking-wider text-[#121212]">
                  {group.title}
                </h3>
                {group.items.map((spec) => (
                  <div key={spec.key} className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <label
                        htmlFor={`taylor-${spec.key}`}
                        className="font-medium text-[#121212]"
                      >
                        {spec.label}
                      </label>
                      <span className="font-mono-tabular font-semibold text-[#121212]">
                        {params[spec.key].toLocaleString("id-ID", {
                          minimumFractionDigits: spec.digits,
                          maximumFractionDigits: spec.digits,
                        })}
                        {spec.unit ? ` ${spec.unit}` : ""}
                      </span>
                    </div>
                    <input
                      id={`taylor-${spec.key}`}
                      type="range"
                      min={spec.min}
                      max={spec.max}
                      step={spec.step}
                      value={params[spec.key]}
                      onChange={(e) =>
                        setParams((prev) => ({
                          ...prev,
                          [spec.key]: Number(e.target.value),
                        }))
                      }
                      className="w-full accent-[#121212]"
                    />
                    <p className="text-[10px] leading-snug text-[#59554E]">
                      {spec.hint}
                    </p>
                  </div>
                ))}
              </div>
            ))}
          </div>

          {/* Right Stage */}
          <div className="xl:col-span-8 space-y-4">
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div className="rounded border border-[#EDE9E0] bg-white p-3.5 space-y-2">
                <h3 className="text-sm font-bold text-[#121212]">
                  Dekomposisi Pembentuk Suku Bunga Acuan
                </h3>
                <p className="text-[11px] text-[#59554E]">
                  Rincian kontribusi komponen <em>r*</em>, inflasi, kesenjangan inflasi, <em>output gap</em>, serta tekanan kurs hingga rekomendasi RDG.
                </p>
                <ChartContainer
                  title="Dekomposisi Aturan Taylor vs BI-Rate Aktual"
                  option={decompositionOption}
                  height={290}
                  embedded
                />
              </div>

              <div className="rounded border border-[#EDE9E0] bg-white p-3.5 space-y-2">
                <h3 className="text-sm font-bold text-[#121212]">
                  Kurva Reaksi Kebijakan i(π) vs Garis Netral Fisher
                </h3>
                <p className="text-[11px] text-[#59554E]">
                  Garis kebijakan harus lebih curam dari garis Fisher (slope &gt; 1) agar suku bunga riil naik saat inflasi meningkat.
                </p>
                <ChartContainer
                  title="Kurva Reaksi Moneter terhadap Inflasi & Output Gap"
                  option={reactionPlaneOption}
                  height={290}
                  embedded
                />
              </div>
            </div>

            {/* Formula Sheet & Verdict */}
            <div className="rounded border border-[#D6D1C7] bg-[#FAF8F5] p-3.5 space-y-2 text-xs">
              <div className="font-mono-tabular text-[11px] text-[#121212]">
                <strong>Persamaan Aktif:</strong> i* = {fmtPct(params.neutralRealRatePct)} + {fmtPct(params.actualInflationPct)} + {params.inflationWeight.toFixed(2)}×({fmtSignedPct(result.inflationGapPct)}) + {params.outputWeight.toFixed(2)}×({fmtSignedPct(params.outputGapPct, 1)}) + {params.fxWeight.toFixed(2)}×({fmtSignedPct(params.fxDepreciationPct, 1)}) = <strong>{fmtPct(result.targetRatePct)}</strong>
              </div>
              <p className="leading-relaxed text-[#3F3D39]">
                {result.verdictSummary}
              </p>
              <p
                className={`leading-relaxed font-medium ${
                  result.satisfiesTaylorPrinciple ? "text-[#146C43]" : "text-[#E3120B]"
                }`}
              >
                {result.stabilityNote}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: 12-QUARTER CONVERGENCE & RDG DECISION MATRIX */}
      {activeTab === "dynamics" && (
        <div className="space-y-4">
          <div className="rounded border border-[#EDE9E0] bg-white p-3.5 space-y-2">
            <h3 className="text-sm font-bold text-[#121212]">
              Proyeksi Konvergensi 12 Kuartal (Inflasi, Output Gap &amp; BI-Rate)
            </h3>
            <p className="text-[11px] text-[#59554E]">
              Simulasi dinamis bagaimana aturan suku bunga tersmooth (ρ={params.smoothingRho.toFixed(2)}) mengarahkan inflasi kembali ke sasaran <em>π* = {fmtPct(params.targetInflationPct)}</em>.
            </p>
            <ChartContainer
              title="Lintasan Dinamis Suku Bunga, Inflasi & Output Gap"
              option={forwardPathOption}
              height={310}
              embedded
            />
          </div>

          <div className="rounded border border-[#EDE9E0] bg-white p-3.5 space-y-2.5">
            <div>
              <h3 className="text-sm font-bold text-[#121212]">
                Matriks Rekomendasi Suku Bunga RDG (Inflasi × Output Gap, pembulatan 25 bps)
              </h3>
              <p className="text-[11px] text-[#59554E]">
                Dengan parameter r*, bobot φ_π, φ_y, dan kurs aktif saat ini.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[600px] border-collapse text-center text-xs font-mono-tabular">
                <thead>
                  <tr className="border-b border-[#D6D1C7] bg-[#FAF8F5] text-[10px] font-semibold uppercase tracking-wider text-[#59554E]">
                    <th className="py-2 px-2 text-left">Output Gap \ Inflasi</th>
                    {result.matrixInflations.map((piVal) => (
                      <th key={piVal} className="py-2 px-2">
                        π = {fmtPct(piVal, 1)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDE9E0]">
                  {result.decisionMatrix.map((row) => (
                    <tr key={row.outputGapPct}>
                      <td className="py-2 px-2 text-left font-semibold text-[#121212] bg-[#FAF8F5]">
                        y = {fmtSignedPct(row.outputGapPct, 1)}
                      </td>
                      {row.ratesByInflation.map((cell) => {
                        const aboveCurrent =
                          cell.recommendedRatePct > params.currentBiRatePct + 0.12;
                        const belowCurrent =
                          cell.recommendedRatePct < params.currentBiRatePct - 0.12;
                        return (
                          <td
                            key={cell.inflationPct}
                            className={`py-2 px-2 font-semibold ${
                              aboveCurrent
                                ? "text-[#E3120B] bg-[#FEF2F2]/60"
                                : belowCurrent
                                  ? "text-[#146C43] bg-[#ECFDF5]/60"
                                  : "text-[#121212]"
                            }`}
                          >
                            {fmtPct(cell.recommendedRatePct)}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: CASE STUDIES */}
      {activeTab === "cases" && (
        <div className="space-y-4">
          <div className="rounded border border-[#EDE9E0] bg-white p-3.5 space-y-2">
            <h3 className="text-sm font-bold text-[#121212]">
              Perbandingan Rekomendasi Taylor vs Suku Bunga Aktual Historis
            </h3>
            <ChartContainer
              title="Studi Kasus Kebijakan Suku Bunga Bank Indonesia & Global"
              option={caseBenchmarkOption}
              height={265}
              embedded
            />
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {caseBenchmarks.map(({ cs, sim }) => {
              const isSelected = cs.id === selectedCaseId;
              return (
                <article
                  key={cs.id}
                  className={`flex flex-col justify-between rounded border p-3.5 space-y-3 ${
                    isSelected
                      ? "border-[#121212] bg-[#FAF8F5]"
                      : "border-[#EDE9E0] bg-white"
                  }`}
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-[#59554E]">
                      <span>{cs.categoryTag}</span>
                      <span className="font-mono-tabular">{cs.period}</span>
                    </div>
                    <h4 className="text-sm font-bold text-[#121212]">
                      {cs.episode}
                    </h4>
                    <p className="text-[11px] leading-relaxed text-[#59554E]">
                      {cs.contextSummary}
                    </p>
                    <p className="border-t border-[#EDE9E0] pt-1.5 text-[11px] leading-relaxed text-[#3F3D39]">
                      <span className="font-semibold text-[#121212]">
                        Pelajaran:{" "}
                      </span>
                      {cs.policyLesson}
                    </p>
                  </div>

                  <div className="space-y-2 border-t border-[#EDE9E0] pt-2">
                    <div className="grid grid-cols-3 gap-1.5 text-center font-mono-tabular text-[11px]">
                      <div className="rounded border border-[#EDE9E0] bg-[#FAF8F5] px-1.5 py-1">
                        <div className="text-[9px] text-[#6E685E]">Aktual</div>
                        <div className="font-semibold text-[#59554E]">
                          {fmtPct(cs.params.currentBiRatePct)}
                        </div>
                      </div>
                      <div className="rounded border border-[#EDE9E0] bg-[#FAF8F5] px-1.5 py-1">
                        <div className="text-[9px] text-[#6E685E]">Taylor*</div>
                        <div className="font-semibold text-[#121212]">
                          {fmtPct(sim.targetRatePct)}
                        </div>
                      </div>
                      <div className="rounded border border-[#EDE9E0] bg-[#FAF8F5] px-1.5 py-1">
                        <div className="text-[9px] text-[#6E685E]">RDG</div>
                        <div className="font-semibold text-[#006BA2]">
                          {fmtPct(sim.rdgRoundedRatePct)}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleLoadCase(cs)}
                      className="inline-flex min-h-[32px] w-full items-center justify-center rounded border border-[#121212] bg-white px-3 py-1 text-xs font-semibold text-[#121212] transition-colors hover:bg-[#121212] hover:text-white"
                    >
                      Muat ke Kalkulator
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
