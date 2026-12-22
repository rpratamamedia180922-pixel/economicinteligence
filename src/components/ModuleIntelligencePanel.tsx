import { useEffect, useMemo, useState } from "react";
import * as echarts from "echarts";
import { ChartContainer, TERMINAL_CHART_BASE } from "./ChartContainer";
import { ErrorState, KpiCard, LoadingSkeleton } from "./UiPrimitives";
import type { FinanceOsCompatibilityBundle } from "../engines/financeOsAdapters";
import type { StructuredNarrativeReport } from "../engines/narrativeEngine";
import type {
  EvaluatedCrossModuleLink,
  Phase3ModuleId,
  UniversalEconomicAnalysis,
} from "../engines/phase3DomainAnalytics";
import { apiFetch } from "../lib/apiClient";
import { formatNumber } from "../lib/formatters";

interface MetadataRow {
  indicatorId: string;
  indicatorCode: string;
  indicatorName: string;
  country: string;
  region: string;
  source: string;
  unit: string;
  frequency: string;
  observationDate: string;
  publicationDate: string | null;
  retrievalDate: string;
  value: number | null;
  currency: string | null;
  seasonalAdjustmentStatus: string;
  vintageIdentifier: string | null;
  revisionNumber: number;
  dataQualityStatus: string;
  overallQualityScore: number | null;
}

export interface Phase3ModulePayload {
  module: {
    moduleId: Phase3ModuleId;
    moduleName: string;
    description: string;
    primaryIndicatorCode: string;
  };
  metadataRows: MetadataRow[];
  analysis: UniversalEconomicAnalysis;
  narrative: StructuredNarrativeReport;
  crossLinks: EvaluatedCrossModuleLink[];
  financeOsMappings: FinanceOsCompatibilityBundle | null;
  visualizations: {
    primaryCode: string;
    primarySeries: Array<{ date: string; value: number }>;
    scatterTargetCode: string | null;
    scatterPoints: Array<{ date: string; x: number; y: number }>;
  };
}

type WorkbenchTab = "narrative" | "five_level" | "cross_viz";

export function ModuleIntelligencePanel({ moduleId }: { moduleId: Phase3ModuleId }) {
  const [payload, setPayload] = useState<Phase3ModulePayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<WorkbenchTab>("narrative");

  const loadIntelligence = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<Phase3ModulePayload>(
        `/api/v1/phase3/modules/${moduleId}/intelligence`
      );
      setPayload(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat analisis intelijen modul.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadIntelligence();
  }, [moduleId]);

  const l1 = payload?.analysis.level1Descriptive;
  const l2 = payload?.analysis.level2Diagnostic;
  const l3 = payload?.analysis.level3Predictive;

  // Chart 1: Actual Series vs Interim Baseline Projection (Section 9 compliant)
  const actualVsProjectionOption = useMemo<echarts.EChartsCoreOption | null>(() => {
    if (!payload || !payload.visualizations.primarySeries.length || !l3) return null;
    const hist = payload.visualizations.primarySeries.slice(-18);
    const proj = l3.baselineProjection;
    const allDates = [...hist.map((h) => h.date), ...proj.map((p) => p.period)];
    const lastHist = hist[hist.length - 1]?.value ?? null;

    const actualSeries = [...hist.map((h) => h.value), ...proj.map(() => null)];
    const estSeries = [
      ...hist.slice(0, -1).map(() => null),
      lastHist,
      ...proj.map((p) => p.projectedValue),
    ];

    return {
      ...TERMINAL_CHART_BASE,
      legend: { top: 0, textStyle: { color: "#59554E", fontSize: 11 } },
      grid: { top: 38, left: 52, right: 20, bottom: 28, containLabel: true },
      xAxis: {
        type: "category",
        data: allDates,
        axisLabel: { color: "#59554E", fontSize: 10 },
        axisLine: { lineStyle: { color: "#D6D1C7" } },
      },
      yAxis: {
        type: "value",
        scale: true,
        name: l1?.unit ?? "",
        nameTextStyle: { color: "#59554E", fontSize: 10 },
        splitLine: { lineStyle: { color: "#D6D1C7", type: "dashed" } },
        axisLabel: { color: "#59554E", fontSize: 11 },
      },
      series: [
        {
          name: "Aktual Historis",
          type: "line",
          smooth: 0.25,
          data: actualSeries,
          lineStyle: { color: "#006BA2", width: 2.5 },
          itemStyle: { color: "#006BA2" },
        },
        {
          name: "ESTIMASI SEMENTARA (Tren Baseline)",
          type: "line",
          smooth: 0.25,
          data: estSeries,
          lineStyle: { color: "#B45309", width: 2, type: "dashed" },
          itemStyle: { color: "#B45309" },
        },
      ],
    };
  }, [payload, l1, l3]);

  // Chart 2: Cross-Indicator Scatter Plot
  const scatterOption = useMemo<echarts.EChartsCoreOption | null>(() => {
    if (!payload || payload.visualizations.scatterPoints.length < 3) return null;
    const pts = payload.visualizations.scatterPoints;
    const xLabel = payload.visualizations.primaryCode;
    const yLabel = payload.visualizations.scatterTargetCode ?? "Target";

    return {
      ...TERMINAL_CHART_BASE,
      tooltip: {
        trigger: "item",
        backgroundColor: "#F7F5F0",
        borderColor: "#D6D1C7",
        textStyle: { color: "#121212", fontSize: 11 },
      },
      legend: { top: 0, textStyle: { color: "#59554E", fontSize: 11 } },
      grid: { top: 38, left: 56, right: 24, bottom: 38, containLabel: true },
      xAxis: {
        type: "value",
        scale: true,
        name: xLabel,
        nameLocation: "middle",
        nameGap: 24,
        nameTextStyle: { color: "#59554E", fontSize: 10 },
        axisLabel: { color: "#59554E", fontSize: 10 },
        splitLine: { lineStyle: { color: "#D6D1C7", type: "dashed" } },
      },
      yAxis: {
        type: "value",
        scale: true,
        name: yLabel,
        nameTextStyle: { color: "#59554E", fontSize: 10 },
        axisLabel: { color: "#59554E", fontSize: 10 },
        splitLine: { lineStyle: { color: "#D6D1C7", type: "dashed" } },
      },
      series: [
        {
          name: `${xLabel} vs ${yLabel}`,
          type: "scatter",
          symbolSize: 8,
          data: pts.map((p) => [p.x, p.y]),
          itemStyle: { color: "#E3120B" },
        },
      ],
    };
  }, [payload]);

  // Chart 3: Historical Value Distribution Histogram
  const distributionOption = useMemo<echarts.EChartsCoreOption | null>(() => {
    if (!payload || payload.visualizations.primarySeries.length < 4) return null;
    const vals = payload.visualizations.primarySeries.map((p) => p.value);
    const min = Math.min(...vals);
    const max = Math.max(...vals);
    if (max <= min) return null;
    const binCount = 6;
    const step = (max - min) / binCount;
    const bins = Array.from({ length: binCount }, (_, idx) => {
      const lo = min + idx * step;
      const hi = lo + step;
      const count = vals.filter((v) =>
        idx === binCount - 1 ? v >= lo && v <= hi : v >= lo && v < hi
      ).length;
      return {
        label: `${lo.toFixed(1)}–${hi.toFixed(1)}`,
        count,
      };
    });

    return {
      ...TERMINAL_CHART_BASE,
      legend: { top: 0, textStyle: { color: "#59554E", fontSize: 11 } },
      grid: { top: 34, left: 44, right: 16, bottom: 32, containLabel: true },
      xAxis: {
        type: "category",
        data: bins.map((b) => b.label),
        axisLabel: { color: "#59554E", fontSize: 10 },
        axisLine: { lineStyle: { color: "#D6D1C7" } },
      },
      yAxis: {
        type: "value",
        name: "Frekuensi",
        nameTextStyle: { color: "#59554E", fontSize: 10 },
        axisLabel: { color: "#59554E", fontSize: 10 },
        splitLine: { lineStyle: { color: "#D6D1C7", type: "dashed" } },
      },
      series: [
        {
          name: `Distribusi Historis (${l1?.unit ?? ""})`,
          type: "bar",
          data: bins.map((b) => b.count),
          itemStyle: { color: "#006BA2", borderRadius: [3, 3, 0, 0] },
        },
      ],
    };
  }, [payload, l1]);

  if (loading && !payload) {
    return (
      <div className="mt-6 rounded-none border border-[#D6D1C7] bg-[#FFFFFF] p-5">
        <LoadingSkeleton rows={5} />
      </div>
    );
  }

  if (error) {
    return (
      <div className="mt-6">
        <ErrorState message={error} onRetry={loadIntelligence} />
      </div>
    );
  }

  if (!payload || !l1 || !l2 || !l3) return null;

  return (
    <section className="mt-6 rounded-none border border-[#D6D1C7] bg-[#FFFFFF] p-5">
      {/* Header + Segmented Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#D6D1C7] pb-4">
        <div>
          <h3 className="text-base font-semibold text-[#121212]">
            {payload.module.moduleId} · Intelligence Workbench & Narrative Engine
          </h3>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#59554E]">
            <span>{payload.module.moduleName}</span>
            <span aria-hidden="true">·</span>
            <span>Indikator Utama: {l1.indicatorCode}</span>
            <span aria-hidden="true">·</span>
            <span>Materialitas: {l1.materialityLevel}</span>
            <span aria-hidden="true">·</span>
            <span>{l1.dataFreshnessLabel}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-[2px] border border-[#D6D1C7] bg-[#F4F1EA] p-1">
          {[
            { id: "narrative", label: "Narrative (A–J) & Metadata" },
            { id: "five_level", label: "Analisis Makroekonomi" },
            { id: "cross_viz", label: "Cross-Module & Chart" },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id as WorkbenchTab)}
              className={`rounded px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                activeTab === t.id
                  ? "bg-[#E3120B] text-white"
                  : "text-[#59554E] hover:text-[#121212]"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* TAB 1: REUSABLE NARRATIVE A-J & SECTION 8 METADATA */}
      {activeTab === "narrative" && (
        <div className="mt-5 space-y-6">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {payload.narrative.sections.map((sec) => (
              <div
                key={sec.sectionCode}
                className="rounded border border-[#D6D1C7]/80 bg-[#F4F1EA] p-4"
              >
                <h4 className="text-xs font-semibold tracking-wide text-[#006BA2]">
                  {sec.heading}
                </h4>
                <p className="mt-2 text-xs leading-relaxed text-[#121212]">{sec.body}</p>
                {sec.bullets && sec.bullets.length > 0 && (
                  <ul className="mt-2.5 space-y-1.5 border-t border-[#D6D1C7]/60 pt-2 text-[11px] leading-relaxed text-[#59554E]">
                    {sec.bullets.map((b, i) => (
                      <li key={i}>• {b}</li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>

          {/* Section 8 Standard Metadata Table */}
          <div className="overflow-x-auto rounded border border-[#D6D1C7]">
            <div className="border-b border-[#D6D1C7] bg-[#F7F5F0] px-4 py-2.5 text-xs font-semibold text-[#121212]">
              Standar Metadata & Atribusi Indikator (Section 8)
            </div>
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#D6D1C7] bg-[#F4F1EA] text-[#59554E]">
                <tr>
                  <th className="px-3 py-2 font-medium">Kode & Nama</th>
                  <th className="px-3 py-2 font-medium">Negara / Region</th>
                  <th className="px-3 py-2 font-medium">Sumber</th>
                  <th className="px-3 py-2 font-medium">Freq · SA</th>
                  <th className="px-3 py-2 font-medium">Obs Date</th>
                  <th className="px-3 py-2 font-medium">Retrieval</th>
                  <th className="px-3 py-2 text-right font-medium">Nilai & Satuan</th>
                  <th className="px-3 py-2 font-medium">Vintage / Rev</th>
                  <th className="px-3 py-2 text-right font-medium">Kualitas</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D6D1C7]/60">
                {payload.metadataRows.map((row) => (
                  <tr key={row.indicatorId} className="hover:bg-[#FAF8F4]">
                    <td className="px-3 py-2">
                      <div className="font-mono-tabular font-semibold text-[#E3120B]">
                        {row.indicatorCode}
                      </div>
                      <div className="text-[11px] text-[#59554E]">{row.indicatorName}</div>
                    </td>
                    <td className="px-3 py-2 text-[#121212]">
                      {row.country} · {row.region}
                    </td>
                    <td className="px-3 py-2 text-[#59554E]">{row.source}</td>
                    <td className="px-3 py-2 text-[#59554E]">
                      {row.frequency} · {row.seasonalAdjustmentStatus}
                    </td>
                    <td className="font-mono-tabular px-3 py-2 text-[#121212]">
                      {row.observationDate}
                    </td>
                    <td className="font-mono-tabular px-3 py-2 text-[#59554E]">
                      {row.retrievalDate}
                    </td>
                    <td className="font-mono-tabular px-3 py-2 text-right font-semibold text-[#121212]">
                      {row.value !== null ? `${formatNumber(row.value)} ${row.unit}` : "—"}
                    </td>
                    <td className="font-mono-tabular px-3 py-2 text-[#59554E]">
                      {row.vintageIdentifier} (v{row.revisionNumber})
                    </td>
                    <td className="font-mono-tabular px-3 py-2 text-right text-[#006BA2]">
                      {row.dataQualityStatus}
                      {row.overallQualityScore !== null ? ` (${row.overallQualityScore.toFixed(0)}%)` : ""}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: UNIVERSAL 5-LEVEL FRAMEWORK */}
      {activeTab === "five_level" && (
        <div className="mt-5 space-y-6">
          {/* Level 1 Descriptive */}
          <div>
            <h4 className="mb-3 text-xs font-semibold tracking-wide text-[#E3120B]">
              LEVEL 1 — DESCRIPTIVE ANALYSIS ({l1.indicatorCode})
            </h4>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <KpiCard
                title="Nilai Terbaru & Sebelumnya"
                value={l1.latestValue !== null ? `${formatNumber(l1.latestValue)} ${l1.unit}` : "—"}
                deltaText={
                  l1.absoluteChange !== null
                    ? `${l1.absoluteChange >= 0 ? "+" : ""}${formatNumber(l1.absoluteChange)} (${l1.latestDate})`
                    : undefined
                }
                deltaTone={l1.absoluteChange && l1.absoluteChange > 0 ? "warning" : "positive"}
                meta={[`Sebelumnya: ${formatNumber(l1.previousValue)} ${l1.unit}`]}
              />
              <KpiCard
                title="Dinamika YoY / MoM / QoQ"
                value={l1.yoyChange !== null ? `YoY ${l1.yoyChange >= 0 ? "+" : ""}${formatNumber(l1.yoyChange)}` : "YoY —"}
                deltaText={`MoM: ${l1.momChange !== null ? formatNumber(l1.momChange) : "—"} · QoQ: ${l1.qoqChange !== null ? formatNumber(l1.qoqChange) : "—"}`}
                deltaTone="neutral"
                meta={[
                  l1.cagrApplicable && l1.cagrPct !== null
                    ? `CAGR: ${formatNumber(l1.cagrPct)}%`
                    : "Transformasi rasio tepat",
                ]}
              />
              <KpiCard
                title="Posisi Rentang Historis"
                value={`${formatNumber(l1.currentPositionInRangePct, 0)}% Persentil`}
                deltaText={`Avg: ${formatNumber(l1.historicalAverage)} ${l1.unit}`}
                deltaTone="neutral"
                meta={[`Min: ${formatNumber(l1.historicalMin)} · Max: ${formatNumber(l1.historicalMax)}`]}
              />
              <KpiCard
                title="Tren, Kesegaran & Revisi"
                value={l1.historicalTrend}
                deltaText={`Slope: ${l1.trendSlopePerPeriod}/prd`}
                deltaTone="neutral"
                meta={[l1.dataFreshnessLabel, l1.revisionStatusLabel]}
              />
            </div>
          </div>

          {/* Level 2 Diagnostic (Epistemic Separation + 7 Drivers) */}
          <div className="rounded border border-[#D6D1C7] bg-[#F4F1EA] p-4">
            <h4 className="text-xs font-semibold tracking-wide text-[#E3120B]">
              LEVEL 2 — DIAGNOSTIC ANALYSIS (Pemisahan Fakta, Korelasi Statistik, Hipotesis & Interpretasi)
            </h4>
            <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
              <div className="rounded border border-[#D6D1C7]/70 bg-[#FFFFFF] p-3">
                <div className="text-xs font-semibold text-[#006BA2]">1. Fakta Observasi</div>
                <ul className="mt-1.5 space-y-1 text-[11px] text-[#121212]">
                  {l2.epistemicSeparation.facts.map((f, i) => (
                    <li key={i}>• {f}</li>
                  ))}
                </ul>
              </div>
              <div className="rounded border border-[#D6D1C7]/70 bg-[#FFFFFF] p-3">
                <div className="text-xs font-semibold text-[#E3120B]">2. Hubungan Statistik</div>
                <ul className="mt-1.5 space-y-1 text-[11px] text-[#59554E]">
                  {l2.epistemicSeparation.statisticalRelationships.map((s, i) => (
                    <li key={i}>• {s}</li>
                  ))}
                </ul>
              </div>
              <div className="rounded border border-[#D6D1C7]/70 bg-[#FFFFFF] p-3">
                <div className="text-xs font-semibold text-[#B45309]">3. Hipotesis Transmisi</div>
                <ul className="mt-1.5 space-y-1 text-[11px] text-[#59554E]">
                  {l2.epistemicSeparation.hypotheses.map((h, i) => (
                    <li key={i}>• {h}</li>
                  ))}
                </ul>
              </div>
              <div className="rounded border border-[#D6D1C7]/70 bg-[#FFFFFF] p-3">
                <div className="text-xs font-semibold text-[#121212]">4. Interpretasi Makroekonomi</div>
                <ul className="mt-1.5 space-y-1 text-[11px] text-[#59554E]">
                  {l2.epistemicSeparation.interpretations.map((x, i) => (
                    <li key={i}>• {x}</li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#D6D1C7] text-[#59554E]">
                  <tr>
                    <th className="py-2 pr-3 font-medium">Kategori Driver</th>
                    <th className="py-2 pr-3 font-medium">Analisis Pendorong</th>
                    <th className="py-2 pr-3 font-medium">Sifat</th>
                    <th className="py-2 font-medium">Klasifikasi Kausal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#D6D1C7]/50">
                  {l2.drivers.map((d) => (
                    <tr key={d.category}>
                      <td className="py-2 pr-3 font-medium text-[#121212] whitespace-nowrap">
                        {d.category}
                      </td>
                      <td className="py-2 pr-3 text-[#59554E]">{d.summary}</td>
                      <td className="py-2 pr-3 text-[#B45309] whitespace-nowrap">{d.classification}</td>
                      <td className="py-2 text-[#006BA2] whitespace-nowrap">{d.causalStatus}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Level 3 Predictive */}
          <div className="rounded border border-[#D6D1C7] bg-[#F4F1EA] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-xs font-semibold tracking-wide text-[#B45309]">
                LEVEL 3 — PREDICTIVE ANALYSIS ({l3.estimateLabel})
              </h4>
              <span className="text-[11px] text-[#59554E]">{l3.historicalTrendDirection}</span>
            </div>
            <div className="mt-3 grid grid-cols-1 gap-4 lg:grid-cols-12">
              <div className="overflow-x-auto lg:col-span-6">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#D6D1C7] text-[#59554E]">
                    <tr>
                      <th className="py-1.5 pr-3 font-medium">Horizon Proyeksi</th>
                      <th className="py-1.5 pr-3 text-right font-medium">Nilai Proyeksi</th>
                      <th className="py-1.5 text-right font-medium">Pita Estimasi ({l1.unit})</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#D6D1C7]/50">
                    {l3.baselineProjection.map((p) => (
                      <tr key={p.period}>
                        <td className="py-1.5 pr-3 font-medium text-[#B45309]">
                          {p.period} · ESTIMASI SEMENTARA
                        </td>
                        <td className="font-mono-tabular py-1.5 pr-3 text-right font-semibold text-[#121212]">
                          {formatNumber(p.projectedValue)} {l1.unit}
                        </td>
                        <td className="font-mono-tabular py-1.5 text-right text-[#59554E]">
                          {formatNumber(p.lowerBand)} – {formatNumber(p.upperBand)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 lg:col-span-6">
                <div className="rounded border border-[#D6D1C7]/60 bg-[#FFFFFF] p-2.5">
                  <div className="text-[11px] font-semibold text-[#006BA2]">Leading Indicators</div>
                  <div className="mt-1.5 space-y-1 text-[11px] text-[#59554E]">
                    {l3.leadingIndicators.length === 0 ? (
                      <div>Tidak ada di grup ini</div>
                    ) : (
                      l3.leadingIndicators.map((i) => (
                        <div key={i.code}>
                          {i.code}: <span className="font-mono-tabular text-[#121212]">{formatNumber(i.latestValue)}</span> ({i.signal})
                        </div>
                      ))
                    )}
                  </div>
                </div>
                <div className="rounded border border-[#D6D1C7]/60 bg-[#FFFFFF] p-2.5">
                  <div className="text-[11px] font-semibold text-[#E3120B]">Coincident Indicators</div>
                  <div className="mt-1.5 space-y-1 text-[11px] text-[#59554E]">
                    {l3.coincidentIndicators.map((i) => (
                      <div key={i.code}>
                        {i.code}: <span className="font-mono-tabular text-[#121212]">{formatNumber(i.latestValue)}</span> ({i.signal})
                      </div>
                    ))}
                  </div>
                </div>
                <div className="rounded border border-[#D6D1C7]/60 bg-[#FFFFFF] p-2.5">
                  <div className="text-[11px] font-semibold text-[#B45309]">Lagging Indicators</div>
                  <div className="mt-1.5 space-y-1 text-[11px] text-[#59554E]">
                    {l3.laggingIndicators.length === 0 ? (
                      <div>Mengikuti siklus dasar</div>
                    ) : (
                      l3.laggingIndicators.map((i) => (
                        <div key={i.code}>
                          {i.code}: <span className="font-mono-tabular text-[#121212]">{formatNumber(i.latestValue)}</span> ({i.signal})
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Level 5 Strategic (11 Dimensions) */}
          <div className="rounded border border-[#D6D1C7] bg-[#F4F1EA] p-4">
            <h4 className="mb-3 text-xs font-semibold tracking-wide text-[#E3120B]">
              LEVEL 5 — STRATEGIC IMPLICATIONS (11 Dimensi Jangka Menengah & Panjang)
            </h4>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
              {payload.analysis.level5Strategic.map((s) => (
                <div
                  key={s.dimension}
                  className="rounded border border-[#D6D1C7]/70 bg-[#FFFFFF] p-3"
                >
                  <div className="text-xs font-semibold text-[#121212]">{s.dimension}</div>
                  <p className="mt-1 text-[11px] leading-relaxed text-[#59554E]">{s.assessment}</p>
                  <div className="mt-2 border-t border-[#D6D1C7]/50 pt-1.5 text-[10px] text-[#006BA2]">
                    Evidence: {s.evidenceBasis}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: CROSS-MODULE INTELLIGENCE & STANDARDIZED CHARTS */}
      {activeTab === "cross_viz" && (
        <div className="mt-5 space-y-6">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="lg:col-span-6">
              <ChartContainer
                title={`Aktual vs ESTIMASI SEMENTARA: ${l1.indicatorCode}`}
                subtitle={`Satuan: ${l1.unit} · Periode: ${l1.latestDate ?? "—"} · Freshness: ${l1.dataFreshnessLabel}`}
                option={actualVsProjectionOption}
                loading={loading}
              />
            </div>
            <div className="lg:col-span-6">
              <ChartContainer
                title={`Scatter Plot Hubungan Lintas Indikator (${payload.visualizations.primaryCode} vs ${payload.visualizations.scatterTargetCode ?? "—"})`}
                subtitle="Observasi historis terpasang · Korelasi bukan pembuktian kausalitas tunggal"
                option={scatterOption}
                loading={loading}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <ChartContainer
                title={`Distribusi Frekuensi Nilai Historis (${l1.indicatorCode})`}
                subtitle={`Rentang: ${formatNumber(l1.historicalMin)}–${formatNumber(l1.historicalMax)} ${l1.unit} · Rata-rata: ${formatNumber(l1.historicalAverage)} ${l1.unit}`}
                option={distributionOption}
                loading={loading}
              />
            </div>
            <div className="overflow-x-auto rounded-none border border-[#D6D1C7] bg-[#F4F1EA] p-4 lg:col-span-7">
              <h4 className="mb-3 text-xs font-semibold text-[#121212]">
                Peta Transmisi & Hubungan Lintas 12 Modul (Cross-Module Intelligence)
              </h4>
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#D6D1C7] text-[#59554E]">
                  <tr>
                    <th className="py-2 pr-3 font-medium">Jalur Modul</th>
                    <th className="py-2 pr-3 font-medium">Indikator & Lag</th>
                    <th className="py-2 pr-3 text-right font-medium">Korelasi Empiris</th>
                    <th className="py-2 pr-3 font-medium">Klasifikasi Kausal</th>
                    <th className="py-2 font-medium">Ketersediaan Data</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#D6D1C7]/50">
                  {payload.crossLinks.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-4 text-center text-xs text-[#59554E]">
                        Modul fondasi ini memasok seri waktu & struktur proyeksi ke seluruh jalur transmisi makro lintas modul (P3.02–P3.09 & P3.12).
                      </td>
                    </tr>
                  ) : (
                    payload.crossLinks.map((link) => (
                      <tr key={link.id}>
                        <td className="py-2.5 pr-3">
                          <div className="font-medium text-[#121212]">{link.chainLabel}</div>
                          <div className="text-[11px] text-[#59554E]">{link.businessChain}</div>
                        </td>
                        <td className="font-mono-tabular py-2.5 pr-3 text-[#59554E]">
                          <div>
                            {link.fromIndicatorCode} → {link.toIndicatorCode}
                          </div>
                          <div className="text-[11px]">Lag: {link.lagPeriods} periode</div>
                        </td>
                        <td className="font-mono-tabular py-2.5 pr-3 text-right font-semibold text-[#E3120B]">
                          {link.empiricalCorrelation !== null
                            ? `r = ${link.empiricalCorrelation.toFixed(2)}`
                            : "—"}
                        </td>
                        <td className="py-2.5 pr-3 text-[#006BA2]">{link.causalLabel}</td>
                        <td className="py-2.5 text-[#B45309]">{link.dataAvailability}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}


    </section>
  );
}
