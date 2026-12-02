import { useEffect, useState } from "react";
import type * as echarts from "echarts";
import { ChartContainer, TERMINAL_CHART_BASE } from "../components/ChartContainer";
import { Phase4DetailTabs } from "../components/Phase4DetailTabs";
import { ErrorState, KpiCard, LoadingSkeleton, SectionHeader } from "../components/UiPrimitives";
import { apiFetch } from "../lib/apiClient";
import { formatCurrencyIdr } from "../lib/formatters";
import { NavSectionId, useAppStore } from "../store/useAppStore";
import { Phase4ResearchSuiteView } from "./Phase4ResearchSuiteView";

const P401_METHODS = [
  { id: "yoy", label: "Pertumbuhan Year-on-Year (YoY)" },
  { id: "mom", label: "Pertumbuhan Month-on-Month (MoM)" },
  { id: "qoq", label: "Pertumbuhan Quarter-on-Quarter (QoQ)" },
  { id: "annualized", label: "Pertumbuhan Disetahunkan (Annualized)" },
  { id: "cagr", label: "CAGR Multi-Periode" },
  { id: "rolling_growth", label: "Rolling Growth" },
  { id: "compound_growth", label: "Compound Cumulative Growth" },
  { id: "headline_vs_core_spread", label: "Headline vs Core Spread" },
  { id: "inflation_acceleration", label: "Akselerasi / Perlambatan Inflasi" },
  { id: "cumulative_inflation", label: "Inflasi Kumulatif" },
  { id: "real_purchasing_power", label: "Real Purchasing Power Erosion" },
  { id: "index_rebase", label: "Index Rebasing (Base = 100)" },
  { id: "index_normalize_minmax", label: "Normalisasi Min-Max (0–100)" },
  { id: "chain_linked_index", label: "Chain-Linked Index" },
  { id: "gdp_deflator", label: "GDP Deflator Ratio" },
  { id: "real_interest_rate", label: "Real Interest Rate (Fisher)" },
  { id: "real_wage_growth", label: "Real Wage Growth (Fisher)" },
  { id: "log_transform", label: "Transformasi Logaritma (ln)" },
  { id: "first_difference", label: "First Difference (Delta 1)" },
  { id: "pct_difference", label: "Percentage Difference" },
  { id: "zscore", label: "Z-Score Standardization" },
  { id: "rolling_mean", label: "Rolling Mean (Moving Average)" },
  { id: "rolling_std", label: "Rolling Standard Deviation" },
];

export function EconomicAnalyticsView({ mode }: { mode: NavSectionId }) {
  const { activeCompanyId, indicators, setActiveNav } = useAppStore();
  const [overview, setOverview] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // P4.01 states
  const [calcInd, setCalcInd] = useState("IDN_CPI_YOY");
  const [calcSecInd, setCalcSecInd] = useState("IDN_CORE_CPI");
  const [calcMethod, setCalcMethod] = useState("yoy");
  const [calcWin, setCalcWin] = useState(3);
  const [calcResult, setCalcResult] = useState<any>(null);
  const [calcHistory, setCalcHistory] = useState<any[]>([]);
  const [methodCatalog, setMethodCatalog] = useState<any[]>([]);

  // P4.02 states
  const [corrPrim, setCorrPrim] = useState("FX_USD_IDR");
  const [corrSec, setCorrSec] = useState("IDN_PPI_YOY");
  const [corrCtrl, setCorrCtrl] = useState("IDN_BI_RATE");
  const [corrLag, setCorrLag] = useState(0);
  const [corrWin, setCorrWin] = useState(6);
  const [corrDiff, setCorrDiff] = useState(false);
  const [corrOutput, setCorrOutput] = useState<any>(null);
  const [corrHistory, setCorrHistory] = useState<any[]>([]);

  // P4.03 states
  const [statInd, setStatInd] = useState("IDN_CPI_YOY");
  const [statSecInd, setStatSecInd] = useState("IDN_PPI_YOY");
  const [statResult, setStatResult] = useState<any>(null);
  const [regTarget, setRegTarget] = useState("IDN_PPI_YOY");
  const [regPreds, setRegPreds] = useState<string[]>(["FX_USD_IDR", "CMDTY_BRENT"]);
  const [regType, setRegType] = useState("multiple_ols");
  const [regAlpha, setRegAlpha] = useState(0.5);
  const [regTau, setRegTau] = useState(0.5);
  const [regResult, setRegResult] = useState<any>(null);
  const [statHistory, setStatHistory] = useState<any[]>([]);
  const [regHistory, setRegHistory] = useState<any[]>([]);

  // P4.04 states
  const [cycleCountry, setCycleCountry] = useState("IDN");
  const [cycleResult, setCycleResult] = useState<any>(null);
  const [cycleHistory, setCycleHistory] = useState<any[]>([]);

  // P4.05 states
  const [regDomain, setRegDomain] = useState("inflation");
  const [regIndCode, setRegIndCode] = useState("IDN_CPI_YOY");
  const [regimeMethod, setRegimeMethod] = useState("markov_switching");
  const [regimeResult, setRegimeResult] = useState<any>(null);
  const [regimeHistory, setRegimeHistory] = useState<any[]>([]);

  const indicatorCodes =
    indicators.length > 0
      ? indicators.map((i) => i.code)
      : ["IDN_CPI_YOY", "IDN_CORE_CPI", "IDN_PPI_YOY", "FX_USD_IDR", "IDN_BI_RATE", "CMDTY_BRENT", "IDN_GDP_YOY", "IDN_PMI_MFG", "IDN_WAGE_GROWTH"];

  const loadOverview = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const qs = activeCompanyId ? `?companyId=${activeCompanyId}` : "";
      const res = await apiFetch<any>(`/api/v1/economic-analytics/overview${qs}`);
      setOverview(res);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal memuat overview analytics.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadOverview();
  }, [activeCompanyId]);

  useEffect(() => {
    setErrorMsg(null);
    if (mode === "p4_indicator_calc") void initP401();
    if (mode === "p4_correlation") void runP402();
    if (mode === "p4_statistics") void initP403();
    if (mode === "p4_cycle") void runP404();
    if (mode === "p4_regime") void runP405();
  }, [mode]);

  const initP401 = async () => {
    setLoading(true);
    try {
      const meta = await apiFetch<any>("/api/v1/economic-analytics/indicators");
      setCalcHistory(meta.calculationHistory ?? []);
      setMethodCatalog(meta.methodologies ?? []);
      await runP401();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal memuat P4.01.");
    } finally {
      setLoading(false);
    }
  };

  const runP401 = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await apiFetch<any>("/api/v1/economic-analytics/indicators/calculate", {
        method: "POST",
        body: JSON.stringify({
          indicatorCode: calcInd,
          secondaryIndicatorCode: calcSecInd || undefined,
          method: calcMethod,
          window: calcWin,
        }),
      });
      setCalcResult(res.result);
      const meta = await apiFetch<any>("/api/v1/economic-analytics/indicators");
      setCalcHistory(meta.calculationHistory ?? []);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal menjalankan kalkulasi indikator.");
    } finally {
      setLoading(false);
    }
  };

  const runP402 = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await apiFetch<any>("/api/v1/economic-analytics/correlation/run", {
        method: "POST",
        body: JSON.stringify({
          primaryCode: corrPrim,
          secondaryCode: corrSec,
          controlCode: corrCtrl || undefined,
          lagPeriods: corrLag,
          rollingWindow: corrWin,
          useFirstDifference: corrDiff,
        }),
      });
      setCorrOutput(res);
      const hist = await apiFetch<{ history: any[] }>("/api/v1/economic-analytics/correlation/history");
      setCorrHistory(hist.history);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal menghitung korelasi.");
    } finally {
      setLoading(false);
    }
  };

  const initP403 = async () => {
    setLoading(true);
    try {
      await Promise.all([runP403Stats(), runP403Regression()]);
      const hist = await apiFetch<any>("/api/v1/economic-analytics/statistics/history");
      setStatHistory(hist.statsHistory ?? []);
      setRegHistory(hist.regressionHistory ?? []);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal memuat engine statistik.");
    } finally {
      setLoading(false);
    }
  };

  const runP403Stats = async () => {
    const res = await apiFetch<any>("/api/v1/economic-analytics/statistics/run", {
      method: "POST",
      body: JSON.stringify({ indicatorCode: statInd, secondaryIndicatorCode: statSecInd || undefined }),
    });
    setStatResult(res.result);
  };

  const runP403Regression = async () => {
    const res = await apiFetch<any>("/api/v1/economic-analytics/regression/run", {
      method: "POST",
      body: JSON.stringify({
        targetCode: regTarget,
        predictorCodes: regPreds.length > 0 ? regPreds : ["FX_USD_IDR"],
        regressionType: regType,
        alpha: regAlpha,
        quantileTau: regTau,
      }),
    });
    setRegResult(res.result);
    const hist = await apiFetch<any>("/api/v1/economic-analytics/statistics/history");
    setStatHistory(hist.statsHistory ?? []);
    setRegHistory(hist.regressionHistory ?? []);
  };

  const runP404 = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await apiFetch<any>("/api/v1/economic-analytics/cycles/analyze", {
        method: "POST",
        body: JSON.stringify({ countryCode: cycleCountry }),
      });
      setCycleResult(res.result);
      const hist = await apiFetch<{ history: any[] }>("/api/v1/economic-analytics/cycles/history");
      setCycleHistory(hist.history);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal menganalisis siklus ekonomi.");
    } finally {
      setLoading(false);
    }
  };

  const runP405 = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await apiFetch<any>("/api/v1/economic-analytics/regimes/detect", {
        method: "POST",
        body: JSON.stringify({ domain: regDomain, indicatorCode: regIndCode, method: regimeMethod }),
      });
      setRegimeResult(res.result);
      const hist = await apiFetch<any>("/api/v1/economic-analytics/regimes/history");
      setRegimeHistory(hist.regimes ?? []);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal mendeteksi rezim & structural break.");
    } finally {
      setLoading(false);
    }
  };

  const handleCancelJob = async (jobId: string) => {
    await apiFetch(`/api/v1/economic-analytics/jobs/${jobId}/cancel`, { method: "POST" });
    await loadOverview();
  };

  const handleSaveResearchNote = async (payload: { title: string; content: string; stepNumber: number }) => {
    const projs = await apiFetch<{ projects: any[] }>("/api/v1/economic-analytics/research/projects");
    const targetId = projs.projects[0]?.id;
    if (!targetId) throw new Error("Buat proyek di Research Workspace terlebih dahulu.");
    await apiFetch("/api/v1/economic-analytics/research/analyze", {
      method: "POST",
      body: JSON.stringify({
        projectId: targetId,
        action: "add_note",
        noteTitle: `[${mode}] ${payload.title}`,
        noteContent: payload.content,
        stepNumber: payload.stepNumber,
      }),
    });
  };

  // Delegate P4.06 - P4.10, Narrative & Financial Transmission to Phase4ResearchSuiteView
  if (
    [
      "p4_event_study",
      "p4_country_compare",
      "p4_industry_research",
      "p4_research_workspace",
      "p4_custom_indicator",
      "p4_narrative",
      "p4_financial_transmission",
    ].includes(mode)
  ) {
    return (
      <Phase4ResearchSuiteView
        mode={mode}
        overview={overview}
        onSaveResearchNote={handleSaveResearchNote}
        onNavigate={(nav) => setActiveNav(nav)}
      />
    );
  }

  // ============================================================================
  // 1. ANALYTICS OVERVIEW DASHBOARD
  // ============================================================================
  if (mode === "analytics_overview") {
    const cycHist = overview?.cycleSummary?.cycleHistory ?? [];
    const quadrantOption: echarts.EChartsCoreOption | null = cycHist.length > 0
      ? {
          ...TERMINAL_CHART_BASE,
          tooltip: { trigger: "item", backgroundColor: "#192235", borderColor: "#273449", textStyle: { color: "#F2F5FC" } },
          xAxis: { name: "PDB YoY (%)", type: "value", scale: true, splitLine: { lineStyle: { color: "#273449" } }, axisLabel: { color: "#929EB3", fontSize: 10 } },
          yAxis: { name: "Inflasi IHK (%)", type: "value", scale: true, splitLine: { lineStyle: { color: "#273449" } }, axisLabel: { color: "#929EB3", fontSize: 10 } },
          series: [
            {
              name: "Trajektori Makro",
              type: "scatter",
              symbolSize: 11,
              data: cycHist.map((c: any) => [c.gdpGrowth, c.cpiInflation, c.date, c.phase]),
              itemStyle: { color: "#22C9A0" },
            },
          ],
        }
      : null;

    const rollSeries = overview?.correlationHighlight?.rollingSeries ?? [];
    const rollOption: echarts.EChartsCoreOption | null = rollSeries.length > 0
      ? {
          ...TERMINAL_CHART_BASE,
          xAxis: { type: "category", data: rollSeries.map((r: any) => r.date), axisLabel: { color: "#929EB3", fontSize: 10 } },
          yAxis: { type: "value", min: -1, max: 1, splitLine: { lineStyle: { color: "#273449" } }, axisLabel: { color: "#929EB3", fontSize: 10 } },
          series: [{ name: "Rolling r (FX_USD_IDR vs IDN_PPI_YOY)", type: "line", data: rollSeries.map((r: any) => r.r), lineStyle: { color: "#6578FF", width: 2.5 } }],
        }
      : null;

    return (
      <div>
        <SectionHeader
          title="Economic Analytics & Research Intelligence Overview"
          subtitle="Pusat analitik ekonometrika institusional (P4.01–P4.10) dengan pelacakan rezim riil, korelasi, transmisi 16-pos keuangan & narasi 5-level."
          actions={
            <button type="button" onClick={loadOverview} className="rounded border border-[#273449] bg-[#111827] px-3 py-1.5 text-xs text-[#929EB3] hover:text-[#F2F5FC]">
              Segarkan Analitik
            </button>
          }
        />
        {errorMsg && <ErrorState message={errorMsg} onRetry={loadOverview} />}
        {!overview && loading ? (
          <LoadingSkeleton rows={6} />
        ) : overview ? (
          <div className="space-y-5">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
              <KpiCard
                title="Fase Siklus Ekonomi (P4.04)"
                value={overview.cycleSummary?.currentPhase ?? "Expansion"}
                deltaText={`Mom ${overview.cycleSummary?.momentumIndex ?? 0}`}
                deltaTone="positive"
                meta={[overview.cycleSummary?.quadrant ?? "—"]}
                onClick={() => setActiveNav("p4_cycle")}
              />
              <KpiCard
                title="Rezim Inflasi Terkini (P4.05)"
                value={`${overview.regimeSummary?.regimeProbabilityPct ?? 0}%`}
                deltaText={overview.regimeSummary?.currentRegime ?? "—"}
                deltaTone={overview.regimeSummary?.needsModelRetrain ? "warning" : "positive"}
                meta={[`${overview.regimeSummary?.durationPeriods ?? 1} periode`]}
                onClick={() => setActiveNav("p4_regime")}
              />
              <KpiCard
                title="Korelasi USD/IDR -> PPI (P4.02)"
                value={`r = ${overview.correlationHighlight?.metrics?.pearson ?? 0}`}
                deltaText={`p = ${overview.correlationHighlight?.metrics?.pValue ?? 0}`}
                meta={[overview.correlationHighlight?.metrics?.stabilityClassification ?? "—"]}
                onClick={() => setActiveNav("p4_correlation")}
              />
              <KpiCard
                title="Skor Kualitas Data (Phase 2)"
                value={`${overview.averageDataQualityPct ?? 0}%`}
                deltaTone="positive"
                deltaText={`${overview.indicatorCount ?? 0} indikator aktif`}
                meta={[`Anomali IHK: ${overview.statisticalHighlight?.distribution?.outlierCount ?? 0}`]}
                onClick={() => setActiveNav("p4_statistics")}
              />
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <ChartContainer title="Growth-Inflation Quadrant Trajectory" subtitle="Posisi PDB Riil vs Inflasi IHK historis (BPS PostgreSQL Live)" option={quadrantOption} height={280} />
              <ChartContainer title="Rolling Correlation Stability: FX USD/IDR vs PPI" subtitle="Stabilitas hubungan transmisi nilai tukar ke harga produsen" option={rollOption} height={280} />
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
              <div className="rounded-lg border border-[#273449] bg-[#111827] p-4 text-xs lg:col-span-2">
                <div className="mb-2 flex items-center justify-between">
                  <span className="font-semibold text-[#F2F5FC]">Ringkasan Narasi 5-Level & Sinyal Finansial (16 Pos)</span>
                  <button type="button" onClick={() => setActiveNav("p4_narrative")} className="text-[#6578FF] hover:underline">Buka Narasi Lengkap</button>
                </div>
                <p className="text-[#D7E0F1]">{overview.fiveLevelNarrative?.level1Descriptive?.narrative}</p>
                <p className="mt-2 text-[#929EB3]">{overview.fiveLevelNarrative?.level5Prescriptive?.narrative}</p>
                {overview.financial16?.lines && (
                  <div className="mt-3 grid grid-cols-2 gap-2 border-t border-[#273449] pt-3 sm:grid-cols-4">
                    {overview.financial16.lines.slice(0, 4).map((l: any) => (
                      <div key={l.lineItem} className="rounded bg-[#080D17] p-2">
                        <div className="text-[10px] text-[#929EB3]">{l.lineItem}</div>
                        <div className="font-mono-tabular mt-0.5 font-semibold text-[#F2F5FC]">
                          {l.unit === "%" ? `${l.forecastAnalytical}%` : formatCurrencyIdr(l.forecastAnalytical)}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-lg border border-[#273449] bg-[#111827] p-4 text-xs">
                <div className="mb-2 font-semibold text-[#F2F5FC]">Background Analytics Jobs</div>
                <div className="space-y-2">
                  {(overview.recentJobs ?? []).length === 0 ? (
                    <div className="text-[#929EB3]">Belum ada background job terekam. Jalankan modul P4.01–P4.10.</div>
                  ) : (
                    overview.recentJobs.slice(0, 5).map((j: any) => (
                      <div key={j.id} className="flex items-center justify-between rounded border border-[#273449] bg-[#080D17] px-2.5 py-1.5">
                        <div>
                          <div className="font-semibold text-[#F2F5FC]">{j.moduleCode} · {j.jobType}</div>
                          <div className="font-mono-tabular text-[10px] text-[#22C9A0]">{j.status} ({j.progressPct}%)</div>
                        </div>
                        {j.status === "running" && (
                          <button type="button" onClick={() => handleCancelJob(j.id)} className="rounded border border-[#F15B68]/50 px-2 py-0.5 text-[10px] text-[#F15B68]">
                            Batal
                          </button>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        ) : null}
      </div>
    );
  }

  // ============================================================================
  // P4.01 INDICATOR CALCULATION ENGINE
  // ============================================================================
  if (mode === "p4_indicator_calc") {
    const sOut = calcResult?.series ?? [];
    const p401Option: echarts.EChartsCoreOption | null = sOut.length > 0
      ? {
          ...TERMINAL_CHART_BASE,
          legend: { data: [`Raw (${calcResult.originalUnit})`, `Transformed (${calcResult.unit})`], textStyle: { color: "#929EB3", fontSize: 11 }, top: 0 },
          xAxis: { type: "category", data: sOut.map((p: any) => p.date), axisLabel: { color: "#929EB3", fontSize: 10 } },
          yAxis: [
            { type: "value", name: calcResult.originalUnit, scale: true, splitLine: { lineStyle: { color: "#273449" } }, axisLabel: { color: "#929EB3", fontSize: 10 } },
            { type: "value", name: calcResult.unit, scale: true, splitLine: { show: false }, axisLabel: { color: "#22C9A0", fontSize: 10 } },
          ],
          series: [
            { name: `Raw (${calcResult.originalUnit})`, type: "line", data: sOut.map((p: any) => p.rawValue), lineStyle: { color: "#6578FF", width: 2 }, yAxisIndex: 0 },
            { name: `Transformed (${calcResult.unit})`, type: "line", data: sOut.map((p: any) => p.transformedValue), lineStyle: { color: "#22C9A0", width: 2.5 }, yAxisIndex: 1 },
          ],
        }
      : null;

    return (
      <div>
        <SectionHeader title="P4.01 Indicator Calculation Engine" subtitle="23 metode pertumbuhan, inflasi, rebasing indeks, Fisher real rates & transformasi statistik dengan audit kualitas data." />
        {errorMsg && <ErrorState message={errorMsg} />}

        <div className="mb-4 grid grid-cols-1 gap-3 rounded-lg border border-[#273449] bg-[#111827] p-4 text-xs md:grid-cols-5">
          <div>
            <label className="mb-1 block text-[11px] text-[#929EB3]">Indikator Utama</label>
            <select value={calcInd} onChange={(e) => setCalcInd(e.target.value)} className="w-full rounded border border-[#273449] bg-[#080D17] px-2.5 py-1.5 text-[#F2F5FC]">
              {indicatorCodes.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[11px] text-[#929EB3]">Indikator Pembanding / Deflator</label>
            <select value={calcSecInd} onChange={(e) => setCalcSecInd(e.target.value)} className="w-full rounded border border-[#273449] bg-[#080D17] px-2.5 py-1.5 text-[#F2F5FC]">
              <option value="">Otomatis / Tidak Ada</option>
              {indicatorCodes.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div className="md:col-span-2">
            <label className="mb-1 block text-[11px] text-[#929EB3]">Formula / Transformasi (P4.01)</label>
            <select value={calcMethod} onChange={(e) => setCalcMethod(e.target.value)} className="w-full rounded border border-[#273449] bg-[#080D17] px-2.5 py-1.5 text-[#F2F5FC]">
              {P401_METHODS.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
            </select>
          </div>
          <div className="flex items-end gap-2">
            <input type="number" min={2} max={24} value={calcWin} onChange={(e) => setCalcWin(Number(e.target.value))} title="Rolling Window" className="font-mono-tabular w-16 rounded border border-[#273449] bg-[#080D17] px-2 py-1.5 text-[#F2F5FC]" />
            <button type="button" onClick={runP401} disabled={loading} className="flex-1 rounded bg-[#6578FF] px-3 py-1.5 font-semibold text-[#F2F5FC] hover:bg-[#5366ee]">
              Hitung
            </button>
          </div>
        </div>

        <Phase4DetailTabs
          moduleCode="P4.01"
          moduleTitle="Indicator Calculation Engine"
          overviewContent={
            calcResult ? (
              <div className="space-y-4">
                <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
                  <KpiCard title="Nilai Transformasi Terkini" value={`${calcResult.latestValue ?? "N/A"} ${calcResult.unit}`} deltaText={`Delta ${calcResult.absoluteChange ?? 0}`} />
                  <KpiCard title="Z-Score Historis" value={`${calcResult.historicalZScore ?? 0} SD`} deltaText={calcResult.isAbnormal ? "Abnormal (>=2 SD)" : "Normal"} deltaTone={calcResult.isAbnormal ? "warning" : "positive"} />
                  <KpiCard title="Rata-Rata Historis" value={`${calcResult.historicalMean ?? "—"}`} meta={[`Freq: ${calcResult.frequency}`]} />
                  <KpiCard title="Audit Kualitas Seri" value={`${calcResult.qualityAudit.observationCount} obs`} meta={[`Missing: ${calcResult.qualityAudit.missingDatesCount}`, `Outliers: ${calcResult.qualityAudit.outlierCount}`]} />
                </div>
                <ChartContainer title={`${calcResult.indicatorCode} — Raw vs ${calcResult.method}`} subtitle={calcResult.narrativeSummary} option={p401Option} height={290} />
                {(calcResult.caveats?.length ?? 0) > 0 && (
                  <div className="rounded border border-[#F5B942]/40 bg-[#080D17] p-3 text-xs text-[#F5B942]">
                    {calcResult.caveats.join(" ")}
                  </div>
                )}
              </div>
            ) : <LoadingSkeleton rows={4} />
          }
          analyticsContent={<div className="text-xs text-[#D7E0F1]">{calcResult?.narrativeSummary ?? "—"}</div>}
          dataRows={sOut}
          chartTitle={`Transformasi ${calcInd} (${calcMethod})`}
          chartSubtitle={`Satuan Output: ${calcResult?.unit ?? "—"}`}
          chartOption={p401Option}
          narrativeData={overview?.fiveLevelNarrative}
          methodology={{
            title: methodCatalog.find((m) => m.moduleCode === "P4.01")?.title ?? "P4.01 Indicator Formula Engine",
            formula: methodCatalog.find((m) => m.moduleCode === "P4.01")?.mathematicalFormulation ?? "MoM, QoQ, YoY, CAGR, Fisher Real, Z-Score",
            assumptions: methodCatalog.find((m) => m.moduleCode === "P4.01")?.identificationAssumptions ?? [],
            limitations: methodCatalog.find((m) => m.moduleCode === "P4.01")?.limitations ?? [],
            source: "PostgreSQL Economic Observations",
            vintage: "latest",
            modelVersion: "4.0.0",
          }}
          financial16Lines={overview?.financial16?.lines ?? []}
          readOnlyNotice={overview?.financial16?.readOnlyAccountingNotice}
          historyRows={calcHistory.map((h) => ({ id: h.id, label: `${h.indicatorCode} · ${h.methodName}`, period: h.observationPeriod, metric: `${h.latestValue} ${h.unit}`, status: h.validationStatus, timestamp: h.createdAt }))}
          onSaveResearchNote={handleSaveResearchNote}
          exportPayload={calcResult ?? {}}
        />
      </div>
    );
  }

  // ============================================================================
  // P4.02 ECONOMIC CORRELATION ANALYSIS
  // ============================================================================
  if (mode === "p4_correlation") {
    const cr = corrOutput?.result;
    const mCodes: string[] = corrOutput?.matrixCodes ?? [];
    const matrix: Array<{ xCode: string; yCode: string; r: number }> = corrOutput?.matrix ?? [];

    const heatOption: echarts.EChartsCoreOption | null = mCodes.length > 0
      ? {
          ...TERMINAL_CHART_BASE,
          tooltip: { trigger: "item", backgroundColor: "#192235", borderColor: "#273449", textStyle: { color: "#F2F5FC" } },
          grid: { top: 20, left: 105, right: 30, bottom: 45 },
          xAxis: { type: "category", data: mCodes, axisLabel: { color: "#929EB3", fontSize: 10, rotate: 20 } },
          yAxis: { type: "category", data: mCodes, axisLabel: { color: "#929EB3", fontSize: 10 } },
          visualMap: { min: -1, max: 1, orient: "horizontal", left: "center", bottom: 0, inRange: { color: ["#F15B68", "#192235", "#22C9A0"] }, textStyle: { color: "#929EB3", fontSize: 10 } },
          series: [{
            name: "Correlation r",
            type: "heatmap",
            data: matrix.map((cell) => [mCodes.indexOf(cell.xCode), mCodes.indexOf(cell.yCode), cell.r]),
            label: { show: true, fontSize: 10, color: "#F2F5FC" },
          }],
        }
      : null;

    const scatterOption: echarts.EChartsCoreOption | null = cr?.scatterPairs?.length
      ? {
          ...TERMINAL_CHART_BASE,
          tooltip: { trigger: "item", backgroundColor: "#192235", borderColor: "#273449", textStyle: { color: "#F2F5FC" } },
          xAxis: { name: corrPrim, type: "value", scale: true, splitLine: { lineStyle: { color: "#273449" } }, axisLabel: { color: "#929EB3", fontSize: 10 } },
          yAxis: { name: corrSec, type: "value", scale: true, splitLine: { lineStyle: { color: "#273449" } }, axisLabel: { color: "#929EB3", fontSize: 10 } },
          series: [{ type: "scatter", data: cr.scatterPairs.map((p: any) => [p.x, p.y]), itemStyle: { color: "#6578FF" }, symbolSize: 9 }],
        }
      : null;

    return (
      <div>
        <SectionHeader title="P4.02 Economic Correlation Analysis" subtitle="Pearson, Spearman rank, Kendall Tau-b, Partial Correlation, Rolling Stability, Cross-Correlation Lag & anti-spurious First Difference." />
        {errorMsg && <ErrorState message={errorMsg} />}

        <div className="mb-4 grid grid-cols-1 gap-3 rounded-lg border border-[#273449] bg-[#111827] p-4 text-xs md:grid-cols-6">
          <div>
            <label className="mb-1 block text-[11px] text-[#929EB3]">Indikator X</label>
            <select value={corrPrim} onChange={(e) => setCorrPrim(e.target.value)} className="w-full rounded border border-[#273449] bg-[#080D17] px-2 py-1.5 text-[#F2F5FC]">
              {indicatorCodes.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[11px] text-[#929EB3]">Indikator Y</label>
            <select value={corrSec} onChange={(e) => setCorrSec(e.target.value)} className="w-full rounded border border-[#273449] bg-[#080D17] px-2 py-1.5 text-[#F2F5FC]">
              {indicatorCodes.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[11px] text-[#929EB3]">Kontrol (Partial)</label>
            <select value={corrCtrl} onChange={(e) => setCorrCtrl(e.target.value)} className="w-full rounded border border-[#273449] bg-[#080D17] px-2 py-1.5 text-[#F2F5FC]">
              <option value="">Tanpa Kontrol</option>
              {indicatorCodes.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[11px] text-[#929EB3]">Lag (-6..+6) / Win</label>
            <div className="flex gap-1">
              <input type="number" min={-6} max={6} value={corrLag} onChange={(e) => setCorrLag(Number(e.target.value))} className="font-mono-tabular w-1/2 rounded border border-[#273449] bg-[#080D17] px-2 py-1.5 text-[#F2F5FC]" />
              <input type="number" min={4} max={12} value={corrWin} onChange={(e) => setCorrWin(Number(e.target.value))} className="font-mono-tabular w-1/2 rounded border border-[#273449] bg-[#080D17] px-2 py-1.5 text-[#F2F5FC]" />
            </div>
          </div>
          <div className="flex items-end">
            <label className="flex cursor-pointer items-center gap-2 rounded border border-[#273449] bg-[#080D17] px-2.5 py-1.5 text-[11px] text-[#F2F5FC]">
              <input type="checkbox" checked={corrDiff} onChange={(e) => setCorrDiff(e.target.checked)} />
              First-Difference (Anti-Spurious)
            </label>
          </div>
          <div className="flex items-end">
            <button type="button" onClick={runP402} disabled={loading} className="w-full rounded bg-[#6578FF] px-3 py-1.5 font-semibold text-[#F2F5FC] hover:bg-[#5366ee]">
              Hitung Korelasi
            </button>
          </div>
        </div>

        <Phase4DetailTabs
          moduleCode="P4.02"
          moduleTitle="Economic Correlation Analysis"
          overviewContent={
            cr ? (
              <div className="space-y-4">
                <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
                  <KpiCard title="Pearson / Spearman / Kendall" value={`${cr.metrics.pearson} / ${cr.metrics.spearman}`} deltaText={`Tau ${cr.metrics.kendall}`} meta={[`p = ${cr.metrics.pValue}`]} />
                  <KpiCard title="Partial Correlation" value={cr.metrics.partial !== null ? String(cr.metrics.partial) : "N/A"} meta={[`Kontrol: ${cr.controlCode ?? "—"}`]} />
                  <KpiCard title="Stabilitas Bergulir" value={cr.metrics.stabilityClassification} deltaTone={cr.metrics.stabilityClassification === "breakdown_unstable" ? "warning" : "positive"} meta={[`CI 95%: [${cr.metrics.confidenceInterval95[0]}, ${cr.metrics.confidenceInterval95[1]}]`]} />
                  <KpiCard title="Lead-Lag Terkuat" value={`Lag ${cr.metrics.bestLeadLag.lag}`} deltaText={`r = ${cr.metrics.bestLeadLag.r}`} meta={[cr.usableForForecast ? "Layak fitur forecast" : "Hati-hati memakai fitur statis"]} />
                </div>
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                  <ChartContainer title="Correlation Matrix Heatmap (6 Indikator Inti)" subtitle="Diselaraskan secara sinkron" option={heatOption} height={300} />
                  <ChartContainer title={`Scatter Plot: ${corrPrim} vs ${corrSec}`} subtitle={cr.spuriousWarning} option={scatterOption} height={300} />
                </div>
                <p className="rounded border border-[#273449] bg-[#080D17] p-3 text-xs text-[#D7E0F1]">{cr.narrative}</p>
              </div>
            ) : <LoadingSkeleton rows={4} />
          }
          analyticsContent={
            <div className="grid grid-cols-2 gap-2 text-xs md:grid-cols-4">
              {(cr?.crossCorrelation ?? []).map((cc: any) => (
                <div key={cc.lag} className="rounded border border-[#273449] bg-[#080D17] p-2.5">
                  <div className="text-[#929EB3]">Lag {cc.lag} Periode</div>
                  <div className="font-mono-tabular mt-1 font-bold text-[#F2F5FC]">r = {cc.r}</div>
                </div>
              ))}
            </div>
          }
          dataRows={cr?.scatterPairs ?? []}
          chartTitle="Multi-Indicator Correlation Heatmap"
          chartSubtitle={corrDiff ? "Mode First-Difference" : "Mode Level"}
          chartOption={heatOption}
          narrativeData={overview?.fiveLevelNarrative}
          methodology={{
            title: "Pearson, Spearman, Kendall & Fisher-z Inference",
            formula: "r_xy.z = (r_xy - r_xz*r_yz)/sqrt((1-r_xz^2)(1-r_yz^2))",
            assumptions: ["Timestamp antar indikator diselaraskan secara ketat", "Mode First Difference menyingkirkan spurious trend correlation"],
            limitations: ["Korelasi statistik tinggi bukan pembuktian hubungan sebab-akibat."],
            source: "PostgreSQL Aligned Time Series",
            vintage: "latest",
            modelVersion: "4.0.0",
          }}
          financial16Lines={overview?.financial16?.lines ?? []}
          readOnlyNotice={overview?.financial16?.readOnlyAccountingNotice}
          historyRows={corrHistory.map((h) => ({ id: h.id, label: `${h.primaryIndicatorCode} vs ${h.secondaryIndicatorCode}`, period: h.observationPeriod, metric: `r=${h.correlationValue} (p=${h.pValue})`, status: h.stabilityClassification, timestamp: h.createdAt }))}
          onSaveResearchNote={handleSaveResearchNote}
          exportPayload={corrOutput ?? {}}
        />
      </div>
    );
  }

  // ============================================================================
  // P4.03 STATISTICAL ANALYSIS & REGRESSION ENGINE
  // ============================================================================
  if (mode === "p4_statistics") {
    const bins = statResult?.distribution?.histogramBins ?? [];
    const distOption: echarts.EChartsCoreOption | null = bins.length > 0
      ? {
          ...TERMINAL_CHART_BASE,
          xAxis: { type: "category", data: bins.map((b: any) => b.rangeLabel), axisLabel: { color: "#929EB3", fontSize: 10 } },
          yAxis: { type: "value", splitLine: { lineStyle: { color: "#273449" } }, axisLabel: { color: "#929EB3", fontSize: 10 } },
          series: [{ name: "Frekuensi", type: "bar", data: bins.map((b: any) => b.count), itemStyle: { color: "#6578FF" } }],
        }
      : null;

    const regPts = regResult?.points ?? [];
    const regOption: echarts.EChartsCoreOption | null = regPts.length > 0
      ? {
          ...TERMINAL_CHART_BASE,
          legend: { data: ["Actual", "Fitted"], textStyle: { color: "#929EB3", fontSize: 11 }, top: 0 },
          xAxis: { type: "category", data: regPts.map((p: any) => p.date), axisLabel: { color: "#929EB3", fontSize: 10 } },
          yAxis: { type: "value", scale: true, splitLine: { lineStyle: { color: "#273449" } }, axisLabel: { color: "#929EB3", fontSize: 10 } },
          series: [
            { name: "Actual", type: "line", data: regPts.map((p: any) => p.actual), lineStyle: { color: "#22C9A0", width: 2.5 } },
            { name: "Fitted", type: "line", data: regPts.map((p: any) => p.predicted), lineStyle: { color: "#F5B942", width: 2, type: "dashed" } },
          ],
        }
      : null;

    const togglePred = (code: string) => {
      setRegPreds((prev) =>
        prev.includes(code)
          ? prev.length > 1 ? prev.filter((c) => c !== code) : prev
          : [...prev.slice(0, 4), code]
      );
    };

    return (
      <div>
        <SectionHeader title="P4.03 Statistical Analysis & Regression Engine" subtitle="Statistik deskriptif, uji normalitas/stasioneritas (ADF, KPSS, JB, Shapiro, Ljung-Box) & 8 model regresi + diagnostik (DW, BP, VIF)." />
        {errorMsg && <ErrorState message={errorMsg} />}

        <div className="mb-4 grid grid-cols-1 gap-4 rounded-lg border border-[#273449] bg-[#111827] p-4 text-xs lg:grid-cols-2">
          <div className="space-y-2 border-b border-[#273449] pb-3 lg:border-b-0 lg:border-r lg:pr-4 lg:pb-0">
            <div className="font-semibold text-[#F2F5FC]">Statistik Deskriptif & 14 Uji Hipotesis</div>
            <div className="grid grid-cols-3 gap-2">
              <select value={statInd} onChange={(e) => setStatInd(e.target.value)} className="rounded border border-[#273449] bg-[#080D17] px-2 py-1.5 text-[#F2F5FC]">
                {indicatorCodes.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
              <select value={statSecInd} onChange={(e) => setStatSecInd(e.target.value)} className="rounded border border-[#273449] bg-[#080D17] px-2 py-1.5 text-[#F2F5FC]">
                <option value="">2-Sample (Opsional)</option>
                {indicatorCodes.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
              <button type="button" onClick={runP403Stats} className="rounded bg-[#22C9A0] px-3 py-1.5 font-semibold text-[#080D17] hover:bg-[#1db38d]">
                Uji Statistik
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <div className="font-semibold text-[#F2F5FC]">Pemodelan Regresi (8 Keluarga Model)</div>
            <div className="grid grid-cols-4 gap-2">
              <select value={regTarget} onChange={(e) => setRegTarget(e.target.value)} className="rounded border border-[#273449] bg-[#080D17] px-2 py-1.5 text-[#F2F5FC]">
                {indicatorCodes.map((c) => <option key={c} value={c}>Y: {c}</option>)}
              </select>
              <select value={regType} onChange={(e) => setRegType(e.target.value)} className="col-span-2 rounded border border-[#273449] bg-[#080D17] px-2 py-1.5 text-[#F2F5FC]">
                <option value="simple_ols">Simple Linear OLS</option>
                <option value="multiple_ols">Multiple OLS</option>
                <option value="polynomial">Polynomial (Quadratic)</option>
                <option value="ridge">Ridge Regularization (L2)</option>
                <option value="lasso">Lasso Regularization (L1)</option>
                <option value="elastic_net">Elastic Net (L1+L2)</option>
                <option value="quantile">Quantile Regression (IRLS)</option>
                <option value="robust">Robust Regression (Huber)</option>
              </select>
              <button type="button" onClick={runP403Regression} className="rounded bg-[#6578FF] px-3 py-1.5 font-semibold text-[#F2F5FC] hover:bg-[#5366ee]">
                Estimasi
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <span className="text-[11px] text-[#929EB3]">Prediktor X:</span>
              {indicatorCodes.filter((c) => c !== regTarget).slice(0, 7).map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => togglePred(c)}
                  className={`rounded px-2 py-0.5 text-[10px] ${regPreds.includes(c) ? "bg-[#6578FF] text-[#F2F5FC]" : "border border-[#273449] bg-[#080D17] text-[#929EB3]"}`}
                >
                  {c}
                </button>
              ))}
              {(regType === "ridge" || regType === "lasso" || regType === "elastic_net") && (
                <input type="number" step="0.1" value={regAlpha} onChange={(e) => setRegAlpha(Number(e.target.value))} title="Alpha penalty" className="font-mono-tabular w-16 rounded border border-[#273449] bg-[#080D17] px-1.5 py-0.5 text-[10px] text-[#F2F5FC]" />
              )}
              {regType === "quantile" && (
                <input type="number" step="0.1" min={0.1} max={0.9} value={regTau} onChange={(e) => setRegTau(Number(e.target.value))} title="Quantile tau" className="font-mono-tabular w-16 rounded border border-[#273449] bg-[#080D17] px-1.5 py-0.5 text-[10px] text-[#F2F5FC]" />
              )}
            </div>
          </div>
        </div>

        <Phase4DetailTabs
          moduleCode="P4.03"
          moduleTitle="Statistical & Regression Engine"
          overviewContent={
            statResult && regResult ? (
              <div className="space-y-4">
                <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
                  <KpiCard title={`Mean / Median (${statInd})`} value={`${statResult.descriptive.mean} / ${statResult.descriptive.median}`} deltaText={`SD ${statResult.descriptive.stdDev} (CV ${statResult.descriptive.coefficientOfVariationPct}%)`} />
                  <KpiCard title="Distribusi & Stasioneritas" value={statResult.distribution.bestFit} deltaText={statResult.tests.adfUnitRoot.isStationary ? "ADF Stationary" : "Non-Stationary (Needs Diff)"} deltaTone={statResult.tests.adfUnitRoot.isStationary ? "positive" : "warning"} />
                  <KpiCard title={`Regression R² (${regType})`} value={String(regResult.rSquared)} deltaText={`Adj R² ${regResult.adjustedRSquared} · RMSE ${regResult.rmse}`} />
                  <KpiCard title="Diagnostik Residual" value={`DW = ${regResult.diagnostics.durbinWatson}`} deltaText={`Max VIF ${regResult.diagnostics.maxVif} · BP p=${regResult.diagnostics.breuschPaganP}`} deltaTone={regResult.diagnostics.multicollinearityWarning ? "warning" : "positive"} />
                </div>
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                  <ChartContainer title={`Histogram Distribusi: ${statInd}`} subtitle={`Skewness ${statResult.descriptive.skewness} · Excess Kurtosis ${statResult.descriptive.kurtosisExcess}`} option={distOption} height={270} />
                  <ChartContainer title={`Fitted vs Actual (${regTarget})`} subtitle={regResult.observationPeriod} option={regOption} height={270} />
                </div>
                <p className="rounded border border-[#273449] bg-[#080D17] p-3 text-xs text-[#D7E0F1]">{regResult.economicInterpretation}</p>
              </div>
            ) : <LoadingSkeleton rows={4} />
          }
          analyticsContent={
            regResult && statResult ? (
              <div className="space-y-4 text-xs">
                <div className="overflow-x-auto rounded border border-[#273449]">
                  <table className="w-full text-left">
                    <thead className="bg-[#192235] text-[#929EB3]">
                      <tr>
                        <th className="px-3 py-2">Variabel</th>
                        <th className="px-3 py-2 text-right">Estimate (Beta)</th>
                        <th className="px-3 py-2 text-right">Std Error</th>
                        <th className="px-3 py-2 text-right">t-Stat</th>
                        <th className="px-3 py-2 text-right">p-Value</th>
                        <th className="px-3 py-2 text-right">95% CI</th>
                        <th className="px-3 py-2 text-right">VIF</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#273449] bg-[#080D17]">
                      {regResult.coefficients.map((c: any) => (
                        <tr key={c.variable}>
                          <td className="px-3 py-2 font-semibold text-[#F2F5FC]">{c.variable}</td>
                          <td className="font-mono-tabular px-3 py-2 text-right text-[#22C9A0]">{c.estimate}</td>
                          <td className="font-mono-tabular px-3 py-2 text-right text-[#929EB3]">{c.stdError}</td>
                          <td className="font-mono-tabular px-3 py-2 text-right text-[#F2F5FC]">{c.tStat}</td>
                          <td className="font-mono-tabular px-3 py-2 text-right text-[#F5B942]">{c.pValue}</td>
                          <td className="font-mono-tabular px-3 py-2 text-right text-[#929EB3]">[{c.ci95Low}, {c.ci95High}]</td>
                          <td className="font-mono-tabular px-3 py-2 text-right text-[#F2F5FC]">{c.vif}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
                  <div className="rounded border border-[#273449] bg-[#080D17] p-2.5"><div className="text-[#929EB3]">Jarque-Bera Normality</div><div className="font-mono-tabular mt-1 font-semibold text-[#F2F5FC]">JB={statResult.tests.jarqueBera.statistic} (p={statResult.tests.jarqueBera.pValue})</div></div>
                  <div className="rounded border border-[#273449] bg-[#080D17] p-2.5"><div className="text-[#929EB3]">Shapiro-Wilk Approx</div><div className="font-mono-tabular mt-1 font-semibold text-[#F2F5FC]">W={statResult.tests.shapiroWilkApprox.W}</div></div>
                  <div className="rounded border border-[#273449] bg-[#080D17] p-2.5"><div className="text-[#929EB3]">KPSS Stationarity</div><div className="font-mono-tabular mt-1 font-semibold text-[#F2F5FC]">LM={statResult.tests.kpssStationarity.lmStat} ({statResult.tests.kpssStationarity.isStationary ? "Stasioner" : "Tren"})</div></div>
                  <div className="rounded border border-[#273449] bg-[#080D17] p-2.5"><div className="text-[#929EB3]">Ljung-Box Q(1)</div><div className="font-mono-tabular mt-1 font-semibold text-[#F2F5FC]">Q={statResult.tests.ljungBoxLag1.qStat} (p={statResult.tests.ljungBoxLag1.pValue})</div></div>
                </div>
              </div>
            ) : null
          }
          dataRows={regPts}
          chartTitle={`Regression Actual vs Fitted (${regTarget})`}
          chartSubtitle={`Model ${regType} · R2 = ${regResult?.rSquared ?? 0}`}
          chartOption={regOption}
          narrativeData={overview?.fiveLevelNarrative}
          methodology={{
            title: "Statistical Inference & Regularized Regression",
            formula: "Y = X*Beta + eps (OLS / Ridge L2 / Lasso L1 / ElasticNet / Quantile IRLS / Huber Robust)",
            assumptions: ["Pemeriksaan multikolinearitas (VIF < 5), homoskedastisitas (Breusch-Pagan), dan stasioneritas (ADF/KPSS)."],
            limitations: ["Sampel historis bulanan makro terbatas; waspadai autokorelasi jika DW < 1.5."],
            source: "PostgreSQL Aligned Time Series",
            vintage: "latest",
            modelVersion: "4.0.0",
          }}
          financial16Lines={overview?.financial16?.lines ?? []}
          readOnlyNotice={overview?.financial16?.readOnlyAccountingNotice}
          historyRows={[
            ...regHistory.map((r) => ({ id: r.id, label: `Regression ${r.observationPeriod}`, period: r.observationPeriod, metric: `R2=${r.rSquared}, RMSE=${r.rmse}`, status: r.validationStatus, timestamp: r.createdAt })),
            ...statHistory.map((s) => ({ id: s.id, label: `Stats ${s.indicatorCode}`, period: s.observationPeriod, metric: `n=${s.sampleSize}`, status: s.validationStatus, timestamp: s.createdAt })),
          ]}
          onSaveResearchNote={handleSaveResearchNote}
          exportPayload={{ statResult, regResult }}
        />
      </div>
    );
  }

  // ============================================================================
  // P4.04 ECONOMIC CYCLE ANALYSIS
  // ============================================================================
  if (mode === "p4_cycle") {
    const cycHist = cycleResult?.cycleHistory ?? [];
    const cycOption: echarts.EChartsCoreOption | null = cycHist.length > 0
      ? {
          ...TERMINAL_CHART_BASE,
          legend: { data: ["Momentum Composite", "PMI Manufaktur", "GDP YoY (%)"], textStyle: { color: "#929EB3", fontSize: 11 }, top: 0 },
          xAxis: { type: "category", data: cycHist.map((c: any) => c.date), axisLabel: { color: "#929EB3", fontSize: 10 } },
          yAxis: [
            { type: "value", name: "Momentum / GDP", splitLine: { lineStyle: { color: "#273449" } }, axisLabel: { color: "#929EB3", fontSize: 10 } },
            { type: "value", name: "PMI", scale: true, splitLine: { show: false }, axisLabel: { color: "#F5B942", fontSize: 10 } },
          ],
          series: [
            { name: "Momentum Composite", type: "bar", data: cycHist.map((c: any) => c.momentumScore), itemStyle: { color: "#6578FF" } },
            { name: "GDP YoY (%)", type: "line", data: cycHist.map((c: any) => c.gdpGrowth), lineStyle: { color: "#22C9A0", width: 2.5 } },
            { name: "PMI Manufaktur", type: "line", yAxisIndex: 1, data: cycHist.map((c: any) => c.pmi), lineStyle: { color: "#F5B942", width: 2 } },
          ],
        }
      : null;

    return (
      <div>
        <SectionHeader
          title="P4.04 Economic Cycle Analysis"
          subtitle="Klasifikasi fase siklus bisnis multi-indikator (Expansion, Peak, Contraction, Trough, Recovery) & matriks transisi empiris."
          actions={
            <div className="flex gap-2">
              <select value={cycleCountry} onChange={(e) => setCycleCountry(e.target.value)} className="rounded border border-[#273449] bg-[#111827] px-3 py-1.5 text-xs text-[#F2F5FC]">
                <option value="IDN">Indonesia (IDN)</option>
                <option value="USA">United States (USA)</option>
              </select>
              <button type="button" onClick={runP404} className="rounded bg-[#6578FF] px-3 py-1.5 text-xs font-semibold text-[#F2F5FC]">
                Evaluasi Siklus
              </button>
            </div>
          }
        />
        {errorMsg && <ErrorState message={errorMsg} />}

        <Phase4DetailTabs
          moduleCode="P4.04"
          moduleTitle="Economic Cycle Analysis"
          overviewContent={
            cycleResult ? (
              <div className="space-y-4">
                <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
                  <KpiCard title="Fase Siklus Aktif" value={cycleResult.currentPhase} deltaTone="positive" deltaText={`Skor Mom ${cycleResult.momentumIndex}`} meta={[cycleResult.quadrant]} />
                  <KpiCard title="Leading / Coincident / Lagging" value={`${cycleResult.leadingScore} / ${cycleResult.coincidentScore}`} meta={[`Lagging: ${cycleResult.laggingScore}`]} />
                  <KpiCard title="Akselerasi PDB & Inflasi" value={`${cycleResult.growthAcceleration >= 0 ? "+" : ""}${cycleResult.growthAcceleration} pp`} deltaText={`CPI ${cycleResult.inflationAcceleration >= 0 ? "+" : ""}${cycleResult.inflationAcceleration} pp`} />
                  <KpiCard title="Sektor Diuntungkan" value={`${cycleResult.advantagedIndustries.length} Sektor`} meta={[cycleResult.advantagedIndustries.slice(0, 3).join(", ")]} />
                </div>
                <ChartContainer title="Composite Cycle Momentum, GDP Growth & PMI" subtitle={cycleResult.narrative} option={cycOption} height={290} />
              </div>
            ) : <LoadingSkeleton rows={4} />
          }
          analyticsContent={
            cycleResult ? (
              <div className="grid grid-cols-1 gap-4 text-xs md:grid-cols-2">
                <div className="rounded border border-[#273449] bg-[#080D17] p-3 space-y-1.5">
                  <div className="font-semibold text-[#22C9A0]">Implikasi Strategis & Operasional Perusahaan</div>
                  <div><strong className="text-[#F2F5FC]">Revenue:</strong> <span className="text-[#929EB3]">{cycleResult.companyImplications.revenue}</span></div>
                  <div><strong className="text-[#F2F5FC]">Cost:</strong> <span className="text-[#929EB3]">{cycleResult.companyImplications.cost}</span></div>
                  <div><strong className="text-[#F2F5FC]">CAPEX:</strong> <span className="text-[#929EB3]">{cycleResult.companyImplications.investment}</span></div>
                  <div><strong className="text-[#F2F5FC]">Cash Flow:</strong> <span className="text-[#929EB3]">{cycleResult.companyImplications.cashFlow}</span></div>
                </div>
                <div className="rounded border border-[#273449] bg-[#080D17] p-3">
                  <div className="mb-2 font-semibold text-[#F2F5FC]">Matriks Probabilitas Transisi Fase (%)</div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-[11px]">
                      <thead>
                        <tr className="text-[#929EB3]">
                          <th className="py-1">Dari \ Ke</th>
                          {Object.keys(cycleResult.transitionProbabilities).map((ph) => <th key={ph} className="py-1 text-right">{ph}</th>)}
                        </tr>
                      </thead>
                      <tbody>
                        {Object.entries(cycleResult.transitionProbabilities).map(([fromPh, row]: any) => (
                          <tr key={fromPh} className="border-t border-[#273449]/60">
                            <td className="py-1 font-medium text-[#F2F5FC]">{fromPh}</td>
                            {Object.values(row).map((p: any, idx: number) => <td key={idx} className="font-mono-tabular py-1 text-right text-[#22C9A0]">{p}%</td>)}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            ) : null
          }
          dataRows={cycHist}
          chartTitle="Economic Cycle Momentum & GDP"
          chartSubtitle={cycleResult?.observationPeriod ?? ""}
          chartOption={cycOption}
          narrativeData={overview?.fiveLevelNarrative}
          methodology={{
            title: "Multi-Indicator Business Cycle Classifier",
            formula: "Composite = 1.4*(GDP-5) + 2.5*DeltaGDP + 0.28*(PMI-50) + 0.8*(Consumption-5)",
            assumptions: ["Menggunakan kombinasi leading (PMI/PMTB), coincident (PDB/Konsumsi), dan lagging (IHK/TPT)."],
            limitations: ["Revisi data PDB kuartalan dapat menggeser batas transisi fase."],
            source: "BPS & Bank Indonesia (PostgreSQL Live)",
            vintage: "latest",
            modelVersion: "4.0.0",
          }}
          financial16Lines={overview?.financial16?.lines ?? []}
          readOnlyNotice={overview?.financial16?.readOnlyAccountingNotice}
          historyRows={cycleHistory.map((h) => ({ id: h.id, label: `${h.countryCode} · ${h.phase}`, period: h.observationPeriod, metric: `Mom=${h.momentumIndex}`, status: h.quadrant, timestamp: h.createdAt }))}
          onSaveResearchNote={handleSaveResearchNote}
          exportPayload={cycleResult ?? {}}
        />
      </div>
    );
  }

  // ============================================================================
  // P4.05 ECONOMIC REGIME & STRUCTURAL BREAK DETECTION
  // ============================================================================
  const regSeries = regimeResult?.regimeSeries ?? [];
  const regimeOption: echarts.EChartsCoreOption | null = regSeries.length > 0
    ? {
        ...TERMINAL_CHART_BASE,
        legend: { data: [regIndCode, "Probabilitas High-Pressure Regime (%)"], textStyle: { color: "#929EB3", fontSize: 11 }, top: 0 },
        xAxis: { type: "category", data: regSeries.map((r: any) => r.date), axisLabel: { color: "#929EB3", fontSize: 10 } },
        yAxis: [
          { type: "value", name: regIndCode, scale: true, splitLine: { lineStyle: { color: "#273449" } }, axisLabel: { color: "#929EB3", fontSize: 10 } },
          { type: "value", name: "Prob %", min: 0, max: 100, splitLine: { show: false }, axisLabel: { color: "#F15B68", fontSize: 10 } },
        ],
        series: [
          { name: regIndCode, type: "line", data: regSeries.map((r: any) => r.value), lineStyle: { color: "#6578FF", width: 2.5 }, yAxisIndex: 0 },
          { name: "Probabilitas High-Pressure Regime (%)", type: "bar", yAxisIndex: 1, data: regSeries.map((r: any) => Math.round(r.probHighRegime * 1000) / 10), itemStyle: { color: "rgba(241,91,104,0.45)" } },
        ],
      }
    : null;

  return (
    <div>
      <SectionHeader title="P4.05 Economic Regime & Structural Break Detection" subtitle="Deteksi probabilitas posterior Markov-Switching EM murni dari data serta uji structural break Bai-Perron Sup-F & Recursive CUSUM." />
      {errorMsg && <ErrorState message={errorMsg} />}

      <div className="mb-4 grid grid-cols-1 gap-3 rounded-lg border border-[#273449] bg-[#111827] p-4 text-xs md:grid-cols-4">
        <div>
          <label className="mb-1 block text-[11px] text-[#929EB3]">Domain Rezim</label>
          <select value={regDomain} onChange={(e) => setRegDomain(e.target.value)} className="w-full rounded border border-[#273449] bg-[#080D17] px-2.5 py-1.5 text-[#F2F5FC]">
            <option value="inflation">Inflation Regime</option>
            <option value="growth">Growth Regime</option>
            <option value="interest_rate">Interest Rate Regime</option>
            <option value="fx_volatility">FX Volatility Regime</option>
            <option value="commodity">Commodity Regime</option>
            <option value="liquidity">Liquidity Regime</option>
          </select>
        </div>
        <div>
          <label className="mb-1 block text-[11px] text-[#929EB3]">Indikator</label>
          <select value={regIndCode} onChange={(e) => setRegIndCode(e.target.value)} className="w-full rounded border border-[#273449] bg-[#080D17] px-2.5 py-1.5 text-[#F2F5FC]">
            {indicatorCodes.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-[11px] text-[#929EB3]">Algoritma Deteksi</label>
          <select value={regimeMethod} onChange={(e) => setRegimeMethod(e.target.value)} className="w-full rounded border border-[#273449] bg-[#080D17] px-2.5 py-1.5 text-[#F2F5FC]">
            <option value="markov_switching">Markov-Switching Gaussian EM</option>
            <option value="hmm">Hidden Markov Model (HMM)</option>
            <option value="bai_perron">Bai-Perron Sup-F Structural Break</option>
            <option value="cusum">CUSUM Recursive Stability</option>
            <option value="change_point">Change Point Segmentation</option>
            <option value="rolling_stability">Rolling Stability</option>
          </select>
        </div>
        <div className="flex items-end">
          <button type="button" onClick={runP405} disabled={loading} className="w-full rounded bg-[#6578FF] px-3 py-1.5 font-semibold text-[#F2F5FC] hover:bg-[#5366ee]">
            Deteksi Rezim & Break
          </button>
        </div>
      </div>

      <Phase4DetailTabs
        moduleCode="P4.05"
        moduleTitle="Regime & Structural Break Detection"
        overviewContent={
          regimeResult ? (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
                <KpiCard title="Rezim Terkini" value={regimeResult.currentRegime} deltaText={`Probabilitas ${regimeResult.regimeProbabilityPct}%`} deltaTone="positive" />
                <KpiCard title="Durasi Rezim" value={`${regimeResult.durationPeriods} Periode`} meta={[`Sebelumnya: ${regimeResult.previousRegime}`]} />
                <KpiCard title="CUSUM Max Deviasi" value={String(regimeResult.cusumMaxStat)} deltaText={regimeResult.needsModelRetrain ? "Retrain Disarankan" : "Stabil"} deltaTone={regimeResult.needsModelRetrain ? "warning" : "positive"} />
                <KpiCard title="Parameter State EM" value={`${regimeResult.stateEstimates.lowStateMean} / ${regimeResult.stateEstimates.highStateMean}`} meta={["Mean Low vs High State"]} />
              </div>
              <ChartContainer title={`Posterior Regime Probability & Level (${regIndCode})`} subtitle={regimeResult.forecastImpactNote} option={regimeOption} height={290} />
            </div>
          ) : <LoadingSkeleton rows={4} />
        }
        analyticsContent={
          <div className="overflow-x-auto rounded border border-[#273449] text-xs">
            <table className="w-full text-left">
              <thead className="bg-[#192235] text-[#929EB3]">
                <tr>
                  <th className="px-3 py-2">Tanggal Break</th>
                  <th className="px-3 py-2">Tipe Pergeseran</th>
                  <th className="px-3 py-2">Metode</th>
                  <th className="px-3 py-2 text-right">Test Stat</th>
                  <th className="px-3 py-2 text-right">p-Value</th>
                  <th className="px-3 py-2 text-right">Pre Mean &rarr; Post Mean</th>
                  <th className="px-3 py-2">Signifikansi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#273449] bg-[#080D17]">
                {(regimeResult?.structuralBreaks ?? []).map((b: any, idx: number) => (
                  <tr key={idx}>
                    <td className="font-mono-tabular px-3 py-2 font-semibold text-[#F2F5FC]">{b.breakDate}</td>
                    <td className="px-3 py-2 text-[#F5B942]">{b.breakType}</td>
                    <td className="px-3 py-2 text-[#929EB3]">{b.detectedByMethod}</td>
                    <td className="font-mono-tabular px-3 py-2 text-right text-[#F2F5FC]">{b.testStatistic}</td>
                    <td className="font-mono-tabular px-3 py-2 text-right text-[#929EB3]">{b.pValue ?? "—"}</td>
                    <td className="font-mono-tabular px-3 py-2 text-right text-[#22C9A0]">{b.preMean} &rarr; {b.postMean}</td>
                    <td className="px-3 py-2 text-[#F2F5FC]">{b.isSignificant ? "Signifikan (alpha 5%)" : "Moderat"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        }
        dataRows={regSeries}
        chartTitle={`Regime Detection (${regIndCode})`}
        chartSubtitle={`Metode ${regimeMethod}`}
        chartOption={regimeOption}
        narrativeData={overview?.fiveLevelNarrative}
        methodology={{
          title: "2-State Gaussian EM & Bai-Perron / CUSUM Structural Break",
          formula: "P(S_t=1|y_t) via EM Expectation Maximization + Sup-F = max_k [(SSE_total - SSE_split)/(SSE_split/(n-2))]",
          assumptions: ["Parameter rata-rata dan standar deviasi diestimasi murni dari distribusi data aktual, tanpa probabilitas sintetis."],
          limitations: ["Periode sampel sangat pendek mengurangi kekuatan statistik deteksi break ganda."],
          source: "PostgreSQL Economic Observations",
          vintage: "latest",
          modelVersion: "4.0.0",
        }}
        financial16Lines={overview?.financial16?.lines ?? []}
        readOnlyNotice={overview?.financial16?.readOnlyAccountingNotice}
        historyRows={regimeHistory.map((r) => ({ id: r.id, label: `${r.domain} · ${r.indicatorCode}`, period: r.observationPeriod, metric: `${r.currentRegime} (${r.regimeProbability}%)`, status: r.method, timestamp: r.createdAt }))}
        onSaveResearchNote={handleSaveResearchNote}
        exportPayload={regimeResult ?? {}}
      />
    </div>
  );
}
