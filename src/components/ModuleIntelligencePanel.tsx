import { useEffect, useMemo, useState } from "react";
import * as echarts from "echarts";
import { ChartContainer, TERMINAL_CHART_BASE } from "./ChartContainer";
import { ErrorState, KpiCard, LoadingSkeleton } from "./UiPrimitives";
import type { FinanceOsCompatibilityBundle } from "../engines/financeOsAdapters";
import type { StructuredNarrativeReport } from "../engines/narrativeEngine";
import type {
  CorporateRoleKey,
  EvaluatedCrossModuleLink,
  Phase3ModuleId,
  UniversalEconomicAnalysis,
} from "../engines/phase3DomainAnalytics";
import { apiFetch } from "../lib/apiClient";
import { formatCurrencyAmount, formatNumber } from "../lib/formatters";
import { useAppStore } from "../store/useAppStore";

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

type WorkbenchTab = "narrative" | "five_level" | "cross_viz" | "finance_os";

const ROLE_OPTIONS: CorporateRoleKey[] = [
  "CFO",
  "Finance Manager",
  "Treasury",
  "Procurement",
  "Operations",
  "Supply Chain",
  "Sales and Marketing",
  "Business Owner",
  "Strategic Management",
];

export function ModuleIntelligencePanel({ moduleId }: { moduleId: Phase3ModuleId }) {
  const { activeCompanyId, currency } = useAppStore();
  const [payload, setPayload] = useState<Phase3ModulePayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<WorkbenchTab>("narrative");
  const [selectedRole, setSelectedRole] = useState<string>("ALL");

  const loadIntelligence = async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = activeCompanyId ? `?companyId=${encodeURIComponent(activeCompanyId)}` : "";
      const res = await apiFetch<Phase3ModulePayload>(
        `/api/v1/phase3/modules/${moduleId}/intelligence${qs}`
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
  }, [moduleId, activeCompanyId]);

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
      legend: { top: 0, textStyle: { color: "#929EB3", fontSize: 11 } },
      grid: { top: 38, left: 52, right: 20, bottom: 28, containLabel: true },
      xAxis: {
        type: "category",
        data: allDates,
        axisLabel: { color: "#929EB3", fontSize: 10 },
        axisLine: { lineStyle: { color: "#273449" } },
      },
      yAxis: {
        type: "value",
        scale: true,
        name: l1?.unit ?? "",
        nameTextStyle: { color: "#929EB3", fontSize: 10 },
        splitLine: { lineStyle: { color: "#273449", type: "dashed" } },
        axisLabel: { color: "#929EB3", fontSize: 11 },
      },
      series: [
        {
          name: "Aktual Historis",
          type: "line",
          smooth: 0.25,
          data: actualSeries,
          lineStyle: { color: "#22C9A0", width: 2.5 },
          itemStyle: { color: "#22C9A0" },
        },
        {
          name: "ESTIMASI SEMENTARA (Tren Baseline)",
          type: "line",
          smooth: 0.25,
          data: estSeries,
          lineStyle: { color: "#F5B942", width: 2, type: "dashed" },
          itemStyle: { color: "#F5B942" },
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
        backgroundColor: "#192235",
        borderColor: "#273449",
        textStyle: { color: "#F2F5FC", fontSize: 11 },
      },
      legend: { top: 0, textStyle: { color: "#929EB3", fontSize: 11 } },
      grid: { top: 38, left: 56, right: 24, bottom: 38, containLabel: true },
      xAxis: {
        type: "value",
        scale: true,
        name: xLabel,
        nameLocation: "middle",
        nameGap: 24,
        nameTextStyle: { color: "#929EB3", fontSize: 10 },
        axisLabel: { color: "#929EB3", fontSize: 10 },
        splitLine: { lineStyle: { color: "#273449", type: "dashed" } },
      },
      yAxis: {
        type: "value",
        scale: true,
        name: yLabel,
        nameTextStyle: { color: "#929EB3", fontSize: 10 },
        axisLabel: { color: "#929EB3", fontSize: 10 },
        splitLine: { lineStyle: { color: "#273449", type: "dashed" } },
      },
      series: [
        {
          name: `${xLabel} vs ${yLabel}`,
          type: "scatter",
          symbolSize: 8,
          data: pts.map((p) => [p.x, p.y]),
          itemStyle: { color: "#6578FF" },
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
      legend: { top: 0, textStyle: { color: "#929EB3", fontSize: 11 } },
      grid: { top: 34, left: 44, right: 16, bottom: 32, containLabel: true },
      xAxis: {
        type: "category",
        data: bins.map((b) => b.label),
        axisLabel: { color: "#929EB3", fontSize: 10 },
        axisLine: { lineStyle: { color: "#273449" } },
      },
      yAxis: {
        type: "value",
        name: "Frekuensi",
        nameTextStyle: { color: "#929EB3", fontSize: 10 },
        axisLabel: { color: "#929EB3", fontSize: 10 },
        splitLine: { lineStyle: { color: "#273449", type: "dashed" } },
      },
      series: [
        {
          name: `Distribusi Historis (${l1?.unit ?? ""})`,
          type: "bar",
          data: bins.map((b) => b.count),
          itemStyle: { color: "#22C9A0", borderRadius: [3, 3, 0, 0] },
        },
      ],
    };
  }, [payload, l1]);

  if (loading && !payload) {
    return (
      <div className="mt-6 rounded-lg border border-[#273449] bg-[#111827] p-5">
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

  const filteredRoles =
    selectedRole === "ALL"
      ? payload.analysis.level4Prescriptive
      : payload.analysis.level4Prescriptive.filter((r) => r.role === selectedRole);

  return (
    <section className="mt-6 rounded-lg border border-[#273449] bg-[#111827] p-5">
      {/* Header + Segmented Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#273449] pb-4">
        <div>
          <h3 className="text-base font-semibold text-[#F2F5FC]">
            {payload.module.moduleId} · Intelligence Workbench & Narrative Engine
          </h3>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#929EB3]">
            <span>{payload.module.moduleName}</span>
            <span aria-hidden="true">·</span>
            <span>Indikator Utama: {l1.indicatorCode}</span>
            <span aria-hidden="true">·</span>
            <span>Materialitas: {l1.materialityLevel}</span>
            <span aria-hidden="true">·</span>
            <span>{l1.dataFreshnessLabel}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-md border border-[#273449] bg-[#080D17] p-1">
          {[
            { id: "narrative", label: "Narrative (A–J) & Metadata" },
            { id: "five_level", label: "Analisis 5-Level" },
            { id: "cross_viz", label: "Cross-Module & Chart" },
            { id: "finance_os", label: "Finance OS (13 Domain)" },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id as WorkbenchTab)}
              className={`rounded px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                activeTab === t.id
                  ? "bg-[#6578FF] text-[#F2F5FC]"
                  : "text-[#929EB3] hover:text-[#F2F5FC]"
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
                className="rounded border border-[#273449]/80 bg-[#080D17]/50 p-4"
              >
                <h4 className="text-xs font-semibold tracking-wide text-[#22C9A0]">
                  {sec.heading}
                </h4>
                <p className="mt-2 text-xs leading-relaxed text-[#F2F5FC]">{sec.body}</p>
                {sec.bullets && sec.bullets.length > 0 && (
                  <ul className="mt-2.5 space-y-1.5 border-t border-[#273449]/60 pt-2 text-[11px] leading-relaxed text-[#929EB3]">
                    {sec.bullets.map((b, i) => (
                      <li key={i}>• {b}</li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>

          {/* Section 8 Standard Metadata Table */}
          <div className="overflow-x-auto rounded border border-[#273449]">
            <div className="border-b border-[#273449] bg-[#192235] px-4 py-2.5 text-xs font-semibold text-[#F2F5FC]">
              Standar Metadata & Atribusi Indikator (Section 8)
            </div>
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#273449] bg-[#080D17] text-[#929EB3]">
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
              <tbody className="divide-y divide-[#273449]/60">
                {payload.metadataRows.map((row) => (
                  <tr key={row.indicatorId} className="hover:bg-[#192235]/40">
                    <td className="px-3 py-2">
                      <div className="font-mono-tabular font-semibold text-[#6578FF]">
                        {row.indicatorCode}
                      </div>
                      <div className="text-[11px] text-[#929EB3]">{row.indicatorName}</div>
                    </td>
                    <td className="px-3 py-2 text-[#F2F5FC]">
                      {row.country} · {row.region}
                    </td>
                    <td className="px-3 py-2 text-[#929EB3]">{row.source}</td>
                    <td className="px-3 py-2 text-[#929EB3]">
                      {row.frequency} · {row.seasonalAdjustmentStatus}
                    </td>
                    <td className="font-mono-tabular px-3 py-2 text-[#F2F5FC]">
                      {row.observationDate}
                    </td>
                    <td className="font-mono-tabular px-3 py-2 text-[#929EB3]">
                      {row.retrievalDate}
                    </td>
                    <td className="font-mono-tabular px-3 py-2 text-right font-semibold text-[#F2F5FC]">
                      {row.value !== null ? `${formatNumber(row.value)} ${row.unit}` : "—"}
                    </td>
                    <td className="font-mono-tabular px-3 py-2 text-[#929EB3]">
                      {row.vintageIdentifier} (v{row.revisionNumber})
                    </td>
                    <td className="font-mono-tabular px-3 py-2 text-right text-[#22C9A0]">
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
            <h4 className="mb-3 text-xs font-semibold tracking-wide text-[#6578FF]">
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
          <div className="rounded border border-[#273449] bg-[#080D17]/50 p-4">
            <h4 className="text-xs font-semibold tracking-wide text-[#6578FF]">
              LEVEL 2 — DIAGNOSTIC ANALYSIS (Pemisahan Fakta, Korelasi Statistik, Hipotesis & Interpretasi)
            </h4>
            <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
              <div className="rounded border border-[#273449]/70 bg-[#111827] p-3">
                <div className="text-xs font-semibold text-[#22C9A0]">1. Fakta Observasi</div>
                <ul className="mt-1.5 space-y-1 text-[11px] text-[#F2F5FC]">
                  {l2.epistemicSeparation.facts.map((f, i) => (
                    <li key={i}>• {f}</li>
                  ))}
                </ul>
              </div>
              <div className="rounded border border-[#273449]/70 bg-[#111827] p-3">
                <div className="text-xs font-semibold text-[#6578FF]">2. Hubungan Statistik</div>
                <ul className="mt-1.5 space-y-1 text-[11px] text-[#929EB3]">
                  {l2.epistemicSeparation.statisticalRelationships.map((s, i) => (
                    <li key={i}>• {s}</li>
                  ))}
                </ul>
              </div>
              <div className="rounded border border-[#273449]/70 bg-[#111827] p-3">
                <div className="text-xs font-semibold text-[#F5B942]">3. Hipotesis Transmisi</div>
                <ul className="mt-1.5 space-y-1 text-[11px] text-[#929EB3]">
                  {l2.epistemicSeparation.hypotheses.map((h, i) => (
                    <li key={i}>• {h}</li>
                  ))}
                </ul>
              </div>
              <div className="rounded border border-[#273449]/70 bg-[#111827] p-3">
                <div className="text-xs font-semibold text-[#F2F5FC]">4. Interpretasi Bisnis</div>
                <ul className="mt-1.5 space-y-1 text-[11px] text-[#929EB3]">
                  {l2.epistemicSeparation.interpretations.map((x, i) => (
                    <li key={i}>• {x}</li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#273449] text-[#929EB3]">
                  <tr>
                    <th className="py-2 pr-3 font-medium">Kategori Driver</th>
                    <th className="py-2 pr-3 font-medium">Analisis Pendorong</th>
                    <th className="py-2 pr-3 font-medium">Sifat</th>
                    <th className="py-2 font-medium">Klasifikasi Kausal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#273449]/50">
                  {l2.drivers.map((d) => (
                    <tr key={d.category}>
                      <td className="py-2 pr-3 font-medium text-[#F2F5FC] whitespace-nowrap">
                        {d.category}
                      </td>
                      <td className="py-2 pr-3 text-[#929EB3]">{d.summary}</td>
                      <td className="py-2 pr-3 text-[#F5B942] whitespace-nowrap">{d.classification}</td>
                      <td className="py-2 text-[#22C9A0] whitespace-nowrap">{d.causalStatus}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Level 3 Predictive */}
          <div className="rounded border border-[#273449] bg-[#080D17]/50 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-xs font-semibold tracking-wide text-[#F5B942]">
                LEVEL 3 — PREDICTIVE ANALYSIS ({l3.estimateLabel})
              </h4>
              <span className="text-[11px] text-[#929EB3]">{l3.historicalTrendDirection}</span>
            </div>
            <div className="mt-3 grid grid-cols-1 gap-4 lg:grid-cols-12">
              <div className="overflow-x-auto lg:col-span-6">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#273449] text-[#929EB3]">
                    <tr>
                      <th className="py-1.5 pr-3 font-medium">Horizon Proyeksi</th>
                      <th className="py-1.5 pr-3 text-right font-medium">Nilai Proyeksi</th>
                      <th className="py-1.5 text-right font-medium">Pita Estimasi ({l1.unit})</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#273449]/50">
                    {l3.baselineProjection.map((p) => (
                      <tr key={p.period}>
                        <td className="py-1.5 pr-3 font-medium text-[#F5B942]">
                          {p.period} · ESTIMASI SEMENTARA
                        </td>
                        <td className="font-mono-tabular py-1.5 pr-3 text-right font-semibold text-[#F2F5FC]">
                          {formatNumber(p.projectedValue)} {l1.unit}
                        </td>
                        <td className="font-mono-tabular py-1.5 text-right text-[#929EB3]">
                          {formatNumber(p.lowerBand)} – {formatNumber(p.upperBand)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 lg:col-span-6">
                <div className="rounded border border-[#273449]/60 bg-[#111827] p-2.5">
                  <div className="text-[11px] font-semibold text-[#22C9A0]">Leading Indicators</div>
                  <div className="mt-1.5 space-y-1 text-[11px] text-[#929EB3]">
                    {l3.leadingIndicators.length === 0 ? (
                      <div>Tidak ada di grup ini</div>
                    ) : (
                      l3.leadingIndicators.map((i) => (
                        <div key={i.code}>
                          {i.code}: <span className="font-mono-tabular text-[#F2F5FC]">{formatNumber(i.latestValue)}</span> ({i.signal})
                        </div>
                      ))
                    )}
                  </div>
                </div>
                <div className="rounded border border-[#273449]/60 bg-[#111827] p-2.5">
                  <div className="text-[11px] font-semibold text-[#6578FF]">Coincident Indicators</div>
                  <div className="mt-1.5 space-y-1 text-[11px] text-[#929EB3]">
                    {l3.coincidentIndicators.map((i) => (
                      <div key={i.code}>
                        {i.code}: <span className="font-mono-tabular text-[#F2F5FC]">{formatNumber(i.latestValue)}</span> ({i.signal})
                      </div>
                    ))}
                  </div>
                </div>
                <div className="rounded border border-[#273449]/60 bg-[#111827] p-2.5">
                  <div className="text-[11px] font-semibold text-[#F5B942]">Lagging Indicators</div>
                  <div className="mt-1.5 space-y-1 text-[11px] text-[#929EB3]">
                    {l3.laggingIndicators.length === 0 ? (
                      <div>Mengikuti siklus dasar</div>
                    ) : (
                      l3.laggingIndicators.map((i) => (
                        <div key={i.code}>
                          {i.code}: <span className="font-mono-tabular text-[#F2F5FC]">{formatNumber(i.latestValue)}</span> ({i.signal})
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Level 4 Prescriptive (9 Functional Roles) */}
          <div className="rounded border border-[#273449] bg-[#080D17]/50 p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-xs font-semibold tracking-wide text-[#22C9A0]">
                LEVEL 4 — PRESCRIPTIVE RECOMMENDATIONS (9 Fungsi Manajemen)
              </h4>
              <select
                value={selectedRole}
                onChange={(e) => setSelectedRole(e.target.value)}
                aria-label="Filter Peran Rekomendasi"
                className="rounded border border-[#273449] bg-[#111827] px-2.5 py-1 text-xs text-[#F2F5FC]"
              >
                <option value="ALL">Semua 9 Fungsi</option>
                {ROLE_OPTIONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#273449] text-[#929EB3]">
                  <tr>
                    <th className="py-2 pr-3 font-medium">Fungsi & Prioritas</th>
                    <th className="py-2 pr-3 font-medium">Masalah & Dampak</th>
                    <th className="py-2 pr-3 font-medium">Tindakan Disarankan & Alasan</th>
                    <th className="py-2 pr-3 font-medium">KPI & Trigger</th>
                    <th className="py-2 font-medium">Risiko Jika Tidak Bertindak</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#273449]/50">
                  {filteredRoles.map((rec) => (
                    <tr key={rec.role} className="align-top">
                      <td className="py-2.5 pr-3 whitespace-nowrap">
                        <div className="font-semibold text-[#F2F5FC]">{rec.role}</div>
                        <div className="text-[11px] text-[#F5B942]">
                          {rec.priority} · {rec.timeHorizon}
                        </div>
                      </td>
                      <td className="py-2.5 pr-3 text-[#929EB3]">
                        <div className="text-[#F2F5FC]">{rec.problemFound}</div>
                        <div className="mt-1 text-[11px]">Dampak: {rec.potentialImpact}</div>
                      </td>
                      <td className="py-2.5 pr-3 text-[#929EB3]">
                        <div className="text-[#22C9A0]">{rec.recommendedAction}</div>
                        <div className="mt-1 text-[11px]">Alasan: {rec.rationale}</div>
                      </td>
                      <td className="py-2.5 pr-3 text-[11px] text-[#929EB3]">
                        <div>KPI: {rec.monitoringKpi}</div>
                        <div className="mt-1 text-[#F5B942]">Trigger: {rec.actionTrigger}</div>
                      </td>
                      <td className="py-2.5 text-[11px] text-[#F15B68]">{rec.inactionRisk}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Level 5 Strategic (11 Dimensions) */}
          <div className="rounded border border-[#273449] bg-[#080D17]/50 p-4">
            <h4 className="mb-3 text-xs font-semibold tracking-wide text-[#6578FF]">
              LEVEL 5 — STRATEGIC IMPLICATIONS (11 Dimensi Jangka Menengah & Panjang)
            </h4>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
              {payload.analysis.level5Strategic.map((s) => (
                <div
                  key={s.dimension}
                  className="rounded border border-[#273449]/70 bg-[#111827] p-3"
                >
                  <div className="text-xs font-semibold text-[#F2F5FC]">{s.dimension}</div>
                  <p className="mt-1 text-[11px] leading-relaxed text-[#929EB3]">{s.assessment}</p>
                  <div className="mt-2 border-t border-[#273449]/50 pt-1.5 text-[10px] text-[#22C9A0]">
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
            <div className="overflow-x-auto rounded-lg border border-[#273449] bg-[#080D17]/50 p-4 lg:col-span-7">
              <h4 className="mb-3 text-xs font-semibold text-[#F2F5FC]">
                Peta Transmisi & Hubungan Lintas 12 Modul (Cross-Module Intelligence)
              </h4>
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#273449] text-[#929EB3]">
                  <tr>
                    <th className="py-2 pr-3 font-medium">Jalur Modul</th>
                    <th className="py-2 pr-3 font-medium">Indikator & Lag</th>
                    <th className="py-2 pr-3 text-right font-medium">Korelasi Empiris</th>
                    <th className="py-2 pr-3 font-medium">Klasifikasi Kausal</th>
                    <th className="py-2 font-medium">Ketersediaan Data</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#273449]/50">
                  {payload.crossLinks.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-4 text-center text-xs text-[#929EB3]">
                        Modul fondasi ini memasok seri waktu & struktur proyeksi ke seluruh jalur transmisi makro lintas modul (P3.02–P3.09 & P3.12).
                      </td>
                    </tr>
                  ) : (
                    payload.crossLinks.map((link) => (
                      <tr key={link.id}>
                        <td className="py-2.5 pr-3">
                          <div className="font-medium text-[#F2F5FC]">{link.chainLabel}</div>
                          <div className="text-[11px] text-[#929EB3]">{link.businessChain}</div>
                        </td>
                        <td className="font-mono-tabular py-2.5 pr-3 text-[#929EB3]">
                          <div>
                            {link.fromIndicatorCode} → {link.toIndicatorCode}
                          </div>
                          <div className="text-[11px]">Lag: {link.lagPeriods} periode</div>
                        </td>
                        <td className="font-mono-tabular py-2.5 pr-3 text-right font-semibold text-[#6578FF]">
                          {link.empiricalCorrelation !== null
                            ? `r = ${link.empiricalCorrelation.toFixed(2)}`
                            : "—"}
                        </td>
                        <td className="py-2.5 pr-3 text-[#22C9A0]">{link.causalLabel}</td>
                        <td className="py-2.5 text-[#F5B942]">{link.dataAvailability}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: FINANCE OS 13-DOMAIN INTEGRATION FOUNDATION */}
      {activeTab === "finance_os" && payload.financeOsMappings && (
        <div className="mt-5 space-y-4">
          <div className="rounded border border-[#22C9A0]/40 bg-[#080D17]/60 px-4 py-3 text-xs text-[#22C9A0]">
            Perlindungan Integritas Finance OS Aktif: {payload.financeOsMappings.companyName} (Periode{" "}
            {payload.financeOsMappings.basePeriod}) · Layer penyimpanan:{" "}
            {payload.financeOsMappings.readOnlyGuarantee.storageLayer} · Tidak mengubah GL aktual, tidak mengirim jurnal akuntansi, dan tidak mengubah budget yang telah disetujui.
          </div>

          <div className="overflow-x-auto rounded border border-[#273449]">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#273449] bg-[#192235] text-[#929EB3]">
                <tr>
                  <th className="px-3 py-2.5 font-medium">Domain Finance OS</th>
                  <th className="px-3 py-2.5 font-medium">Driver Makro Terkait</th>
                  <th className="px-3 py-2.5 font-medium">Basis Data</th>
                  <th className="px-3 py-2.5 text-right font-medium">Baseline Aktual</th>
                  <th className="px-3 py-2.5 text-right font-medium">Proyeksi Analitik</th>
                  <th className="px-3 py-2.5 font-medium">Catatan Proteksi & Kompatibilitas</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#273449]/60">
                {payload.financeOsMappings.domains.map((dom) => (
                  <tr key={dom.domain} className="hover:bg-[#192235]/40">
                    <td className="px-3 py-2.5 font-semibold text-[#F2F5FC] whitespace-nowrap">
                      {dom.domain}
                    </td>
                    <td className="font-mono-tabular px-3 py-2.5 text-[#6578FF]">
                      {dom.linkedMacroDrivers.join(", ")}
                    </td>
                    <td className="px-3 py-2.5 text-[11px] text-[#929EB3]">
                      <div>{dom.sourceEntity}</div>
                      <div>{dom.baselineMetricLabel}</div>
                    </td>
                    <td className="font-mono-tabular px-3 py-2.5 text-right text-[#F2F5FC]">
                      {formatCurrencyAmount(dom.baselineValueIdr, currency)}
                    </td>
                    <td
                      className={`font-mono-tabular px-3 py-2.5 text-right font-semibold ${
                        dom.projectedAnalyticalDeltaIdr >= 0 ? "text-[#22C9A0]" : "text-[#F15B68]"
                      }`}
                    >
                      {dom.projectedAnalyticalDeltaIdr >= 0 ? "+" : ""}
                      {formatCurrencyAmount(dom.projectedAnalyticalDeltaIdr, currency)}
                    </td>
                    <td className="px-3 py-2.5 text-[11px] text-[#929EB3]">
                      <div className="text-[#22C9A0]">{dom.writeProtection}</div>
                      <div>{dom.analyticalNote}</div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}
