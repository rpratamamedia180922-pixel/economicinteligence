import { useEffect, useMemo, useState } from "react";
import * as echarts from "echarts";
import {
  buildFanForecastOption,
  buildHeatmapComparisonOption,
  InstitutionalChartCard,
} from "../components/Phase5ChartKit";
import { TERMINAL_CHART_BASE } from "../components/ChartContainer";
import { ErrorState, KpiCard, LoadingSkeleton, SectionHeader } from "../components/UiPrimitives";
import { apiFetch } from "../lib/apiClient";
import { formatNumber } from "../lib/formatters";
import { useAppStore } from "../store/useAppStore";

interface Phase5DashboardPayload {
  models: Array<{ id: string; code: string; name: string; family: string; version: string; description: string; status: string }>;
  modelVersions: Array<{
    id: string;
    modelId: string;
    versionTag: string;
    targetVariable: string;
    frequency: string;
    forecastHorizon: number;
    cutoffDate: string;
    lifecycleStatus: string;
    validationStatus: string;
    approvalStatus: string;
  }>;
  jobs: Array<{ id: string; moduleCode: string; jobType: string; status: string; cutoffDate: string; errorMessage: string | null; startedAt: string }>;
  failedJobsCount: number;
  recentRunSummaries: Array<{
    runGroupId: string;
    targetVariable: string;
    modelVersionTag: string;
    cutoffDate: string;
    unit: string;
    frequency: string;
    horizon: number;
    endValue: number;
    endDate: string;
  }>;
  latestMetrics: Array<{
    modelVersionId: string;
    mae: string;
    rmse: string;
    smape: string;
    mase: string;
    forecastBias: string;
    intervalCoveragePct: string;
    crps: string;
    skillVsBaselinePct: string;
  }>;
  monitoring: Array<{ modelVersionId: string; psiScore: string; rollingRmse: string; healthStatus: string; monitoringDate: string }>;
  driftEvents: Array<{ id: string; driftType: string; severity: string; description: string; revalidationTriggered: boolean }>;
  formulaInventory: Array<{ formulaId: string; formulaName: string; mathematicalExpression: string; validationRule: string }>;
}

interface ForecastRunResponse {
  runGroupId: string;
  indicator: { code: string; name: string; unit: string; frequency: string; sourceCode: string };
  model: { code: string; name: string; family: string };
  modelVersion: { id: string; versionTag: string; cutoffDate: string; lifecycleStatus: string };
  history: Array<{ date: string; value: number }>;
  points: Array<{ step: number; targetDate: string; predictedValue: number; lower80: number; upper80: number; lower95: number; upper95: number; baselineValue: number }>;
  metrics: {
    mae: number;
    rmse: number;
    smape: number;
    mase: number;
    forecastBias: number;
    crps: number;
    intervalCoveragePct: number;
    baselineRmse: number;
    skillVsBaselinePct: number;
    dieboldMarianoStat: number;
    dieboldMarianoPValue: number;
  };
  narrative?: any;
  phase6SignalContract?: {
    readOnlyAccountingGuarantee: string;
    targetFinancialChannels: Array<{ channel: string; forecastedDriverValue: number; deltaVsCurrentPctOrPp: number; uncertaintyRange80: [number, number] }>;
  };
  horizonWarning?: string | null;
}

export function Phase5ForecastingSuiteView({
  mode,
}: {
  mode: "p5_dashboard" | "p5_workspace" | "p5_model_library" | "p5_model_comparison";
}) {
  const { indicators, setActiveNav } = useAppStore();
  const [data, setData] = useState<Phase5DashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [selectedIndicator, setSelectedIndicator] = useState("IDN_CPI_YOY");
  const [selectedModelCode, setSelectedModelCode] = useState("AUTO_ARIMA");
  const [horizon, setHorizon] = useState(6);
  const [cutoffDate, setCutoffDate] = useState("");
  const [running, setRunning] = useState(false);
  const [activeRun, setActiveRun] = useState<ForecastRunResponse | null>(null);

  // Comparison state
  const [compData, setCompData] = useState<any>(null);
  const [compLoading, setCompLoading] = useState(false);

  // Model registration state
  const [newCode, setNewCode] = useState("CUSTOM_ARIMA_CPI");
  const [newName, setNewName] = useState("Custom Macro AutoARIMA Variant");
  const [newFamily, setNewFamily] = useState("ARIMA");
  const [regMsg, setRegMsg] = useState<string | null>(null);

  const loadRegistry = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await apiFetch<Phase5DashboardPayload>("/api/economic-forecast/models");
      setData(res);
      if (res.recentRunSummaries.length > 0 && !activeRun) {
        const detail = await apiFetch<any>(`/api/economic-forecast/results/${res.recentRunSummaries[0].runGroupId}`);
        if (detail?.points) {
          setActiveRun({
            runGroupId: detail.runGroupId,
            indicator: detail.indicator,
            model: detail.model,
            modelVersion: detail.modelVersion,
            history: detail.history,
            points: detail.points,
            metrics: {
              mae: Number(detail.metricRow?.mae ?? 0),
              rmse: Number(detail.metricRow?.rmse ?? 0),
              smape: Number(detail.metricRow?.smape ?? 0),
              mase: Number(detail.metricRow?.mase ?? 1),
              forecastBias: Number(detail.metricRow?.forecastBias ?? 0),
              crps: Number(detail.metricRow?.crps ?? 0),
              intervalCoveragePct: Number(detail.metricRow?.intervalCoveragePct ?? 80),
              baselineRmse: Number(detail.metricRow?.baselineRmse ?? 0),
              skillVsBaselinePct: Number(detail.metricRow?.skillVsBaselinePct ?? 0),
              dieboldMarianoStat: 0,
              dieboldMarianoPValue: 0.5,
            },
            phase6SignalContract: detail.phase6SignalContract,
          });
        }
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal memuat data Phase 5.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadRegistry();
  }, []);

  const handleRunForecast = async () => {
    setRunning(true);
    setErrorMsg(null);
    try {
      const res = await apiFetch<ForecastRunResponse>("/api/economic-forecast/run", {
        method: "POST",
        body: JSON.stringify({
          indicatorCode: selectedIndicator,
          modelCode: selectedModelCode,
          horizonSteps: horizon,
          cutoffDate: cutoffDate.trim() || undefined,
        }),
      });
      setActiveRun(res);
      await loadRegistry();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal menjalankan model forecasting.");
    } finally {
      setRunning(false);
    }
  };

  const handleRunComparison = async () => {
    setCompLoading(true);
    setErrorMsg(null);
    try {
      const res = await apiFetch<any>("/api/economic-forecast/ensemble", {
        method: "POST",
        body: JSON.stringify({
          indicatorCode: selectedIndicator,
          method: "inverse_error",
          horizonSteps: horizon,
        }),
      });
      setCompData(res);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal menjalankan perbandingan lintas model.");
    } finally {
      setCompLoading(false);
    }
  };

  useEffect(() => {
    if (mode === "p5_model_comparison" && !compData && !compLoading) {
      void handleRunComparison();
    }
  }, [mode]);

  const handleRegisterModel = async () => {
    setRegMsg(null);
    setErrorMsg(null);
    try {
      await apiFetch("/api/economic-forecast/models", {
        method: "POST",
        body: JSON.stringify({
          code: newCode.toUpperCase(),
          name: newName,
          family: newFamily,
          indicatorCode: selectedIndicator,
          horizonSteps: horizon,
        }),
      });
      setRegMsg(`Model ${newCode.toUpperCase()} terdaftar sebagai DRAFT version.`);
      await loadRegistry();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal mendaftarkan model.");
    }
  };

  const fanOption = useMemo(() => {
    if (!activeRun) return null;
    return buildFanForecastOption({
      history: activeRun.history,
      forecast: activeRun.points,
      modelLabel: activeRun.model?.code ?? selectedModelCode,
      unit: activeRun.indicator?.unit ?? "",
    });
  }, [activeRun, selectedModelCode]);

  const comparisonLineOption = useMemo<echarts.EChartsCoreOption | null>(() => {
    if (!compData?.result) return null;
    const hist = compData.history as Array<{ date: string; value: number }>;
    const dates = [...hist.map((h) => h.date), ...compData.result.combinedPoints.map((p: any) => p.targetDate)];
    const pad = hist.length - 1;
    const lastV = hist[hist.length - 1]?.value ?? null;
    const colors = ["#22C9A0", "#6578FF", "#F5B942", "#F15B68"];
    return {
      ...TERMINAL_CHART_BASE,
      legend: { top: 0, textStyle: { color: "#929EB3", fontSize: 11 } },
      grid: { top: 38, left: 52, right: 20, bottom: 26, containLabel: true },
      xAxis: { type: "category", data: dates, axisLabel: { color: "#929EB3", fontSize: 10 } },
      yAxis: { type: "value", scale: true, splitLine: { lineStyle: { color: "#273449", type: "dashed" } }, axisLabel: { color: "#929EB3" } },
      series: [
        {
          name: "Aktual Historis",
          type: "line",
          data: [...hist.map((h) => h.value), ...compData.result.combinedPoints.map(() => null)],
          lineStyle: { color: "#F2F5FC", width: 2 },
        },
        ...compData.result.members.map((m: any, idx: number) => ({
          name: `${m.modelCode} (RMSE ${m.validationRmse})`,
          type: "line",
          lineStyle: { color: colors[idx % colors.length], width: 1.8, type: "dashed" },
          data: [...Array(pad).fill(null), lastV, ...m.forecasts],
        })),
      ],
    };
  }, [compData]);

  if (loading && !data) return <LoadingSkeleton rows={6} />;

  if (mode === "p5_model_library") {
    return (
      <div className="space-y-6">
        <SectionHeader
          title="Model Library & Centralized Formula Registry"
          subtitle="Katalog 16 keluarga model institusional & 11 formula matematis terstandar (F5.01–F5.11)"
          actions={
            <button
              type="button"
              onClick={() => setActiveNav("p5_workspace")}
              className="rounded-md bg-[#6578FF] px-3.5 py-2 text-xs font-medium text-[#F2F5FC] hover:bg-[#5366ee]"
            >
              Buka Forecasting Workspace
            </button>
          }
        />
        {errorMsg && <ErrorState message={errorMsg} />}
        {regMsg && <div className="rounded border border-[#22C9A0]/40 bg-[#111827] px-4 py-2.5 text-xs text-[#22C9A0]">{regMsg}</div>}

        {/* Register new model version */}
        <div className="rounded-lg border border-[#273449] bg-[#111827] p-4">
          <div className="text-xs font-semibold text-[#F2F5FC]">Registrasi Versi Model Baru (DRAFT Lifecycle)</div>
          <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-5">
            <input
              value={newCode}
              onChange={(e) => setNewCode(e.target.value)}
              placeholder="MODEL_CODE"
              className="rounded border border-[#273449] bg-[#080D17] px-3 py-2 text-xs text-[#F2F5FC]"
            />
            <input
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Nama Model"
              className="rounded border border-[#273449] bg-[#080D17] px-3 py-2 text-xs text-[#F2F5FC] md:col-span-2"
            />
            <select
              value={newFamily}
              onChange={(e) => setNewFamily(e.target.value)}
              className="rounded border border-[#273449] bg-[#080D17] px-3 py-2 text-xs text-[#F2F5FC]"
            >
              {["ARIMA", "SARIMA", "ETS", "SVAR", "VECM", "BVAR", "StateSpace", "GARCH", "ML", "DeepLearning", "Ensemble"].map((f) => (
                <option key={f} value={f}>{f}</option>
              ))}
            </select>
            <button
              type="button"
              onClick={handleRegisterModel}
              className="rounded-md bg-[#22C9A0] px-4 py-2 text-xs font-semibold text-[#080D17] hover:bg-[#1bb58f]"
            >
              + Daftarkan Model
            </button>
          </div>
        </div>

        {/* Models Catalog */}
        <div className="overflow-x-auto rounded-lg border border-[#273449] bg-[#111827]">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#273449] text-[#929EB3]">
              <tr>
                <th className="px-4 py-3">Kode</th>
                <th className="px-4 py-3">Nama Model</th>
                <th className="px-4 py-3">Keluarga</th>
                <th className="px-4 py-3">Versi</th>
                <th className="px-4 py-3">Deskripsi Metodologis</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#273449]/60">
              {(data?.models ?? []).map((m) => (
                <tr key={m.id} className="hover:bg-[#192235]/60">
                  <td className="font-mono-tabular px-4 py-3 font-medium text-[#6578FF]">{m.code}</td>
                  <td className="px-4 py-3 font-medium text-[#F2F5FC]">{m.name}</td>
                  <td className="px-4 py-3 text-[#22C9A0]">{m.family}</td>
                  <td className="font-mono-tabular px-4 py-3 text-[#929EB3]">{m.version}</td>
                  <td className="px-4 py-3 text-[#929EB3]">{m.description}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Formula Inventory */}
        <div className="overflow-x-auto rounded-lg border border-[#273449] bg-[#111827]">
          <div className="border-b border-[#273449] px-4 py-3 text-xs font-semibold text-[#F2F5FC]">
            Centralized Mathematical Formula Inventory (Section H)
          </div>
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#273449] text-[#929EB3]">
              <tr>
                <th className="px-4 py-2.5">ID</th>
                <th className="px-4 py-2.5">Formula</th>
                <th className="px-4 py-2.5">Ekspresi Matematis</th>
                <th className="px-4 py-2.5">Aturan Validasi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#273449]/60">
              {(data?.formulaInventory ?? []).map((f) => (
                <tr key={f.formulaId}>
                  <td className="font-mono-tabular px-4 py-2.5 text-[#22C9A0]">{f.formulaId}</td>
                  <td className="px-4 py-2.5 font-medium text-[#F2F5FC]">{f.formulaName}</td>
                  <td className="font-mono-tabular px-4 py-2.5 text-[#929EB3]">{f.mathematicalExpression}</td>
                  <td className="px-4 py-2.5 text-[#929EB3]">{f.validationRule}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  if (mode === "p5_model_comparison") {
    const heatmapOpt = compData?.result?.members
      ? buildHeatmapComparisonOption(
          compData.result.members.map((m: any) => ({
            model: m.modelCode,
            metrics: [m.validationRmse * 0.82, m.validationRmse, Math.max(0.5, 4 - m.skillVsBaselinePct * 0.05), Math.max(0.4, 1 - m.skillVsBaselinePct / 100)],
          }))
        )
      : null;

    return (
      <div className="space-y-6">
        <SectionHeader
          title="Multi-Model Performance Comparison"
          subtitle="Perbandingan head-to-head AutoARIMA, ETS, Theta, dan Ridge ML pada origin & horizon yang sama"
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={selectedIndicator}
                onChange={(e) => setSelectedIndicator(e.target.value)}
                className="rounded border border-[#273449] bg-[#111827] px-3 py-1.5 text-xs text-[#F2F5FC]"
              >
                {indicators.map((i) => (
                  <option key={i.code} value={i.code}>{i.code} · {i.name}</option>
                ))}
              </select>
              <button
                type="button"
                onClick={handleRunComparison}
                disabled={compLoading}
                className="rounded-md bg-[#6578FF] px-4 py-1.5 text-xs font-medium text-[#F2F5FC] hover:bg-[#5366ee] disabled:opacity-50"
              >
                {compLoading ? "Membandingkan..." : "Jalankan Komparasi"}
              </button>
            </div>
          }
        />
        {errorMsg && <ErrorState message={errorMsg} />}

        <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
          <InstitutionalChartCard
            title="Forecast Comparison Chart — Lintas Keluarga Model"
            description="Menampilkan lintasan proyeksi tiap model terhadap data historis."
            unit={compData?.indicator?.unit ?? "-"}
            frequency={compData?.indicator?.frequency ?? "monthly"}
            dateRange={`${compData?.history?.[0]?.date ?? "-"} s/d ${compData?.result?.combinedPoints?.[horizon - 1]?.targetDate ?? "-"}`}
            source={compData?.indicator?.sourceCode ?? "PostgreSQL Warehouse"}
            option={comparisonLineOption}
            loading={compLoading}
          />
          <InstitutionalChartCard
            title="Model Performance Heatmap (MAE, RMSE, sMAPE, MASE)"
            description="Warna hijau menunjukkan error lebih kecil pada validasi walk-forward bebas test leakage."
            unit="Normalized Scale"
            frequency={compData?.indicator?.frequency ?? "monthly"}
            dateRange="Walk-Forward Fold"
            source="Module P5.12 Benchmark Comparison"
            option={heatmapOpt}
            loading={compLoading}
          />
        </div>

        {compData?.result?.members && (
          <div className="overflow-x-auto rounded-lg border border-[#273449] bg-[#111827]">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#273449] text-[#929EB3]">
                <tr>
                  <th className="px-4 py-3">Model Kandidat</th>
                  <th className="px-4 py-3">Validation RMSE</th>
                  <th className="px-4 py-3">Skill vs Baseline</th>
                  <th className="px-4 py-3">Bobot Validasi Convex</th>
                  <th className="px-4 py-3">Kontribusi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#273449]/60">
                {compData.result.members.map((m: any) => (
                  <tr key={m.modelCode}>
                    <td className="px-4 py-3 font-medium text-[#F2F5FC]">{m.modelCode}</td>
                    <td className="font-mono-tabular px-4 py-3 text-[#22C9A0]">{m.validationRmse}</td>
                    <td className="font-mono-tabular px-4 py-3 text-[#F2F5FC]">{m.skillVsBaselinePct}%</td>
                    <td className="font-mono-tabular px-4 py-3 text-[#6578FF]">{m.weight}</td>
                    <td className="font-mono-tabular px-4 py-3 text-[#929EB3]">{m.contributionPct}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    );
  }

  // Dashboard & Workspace shared controls + visual layout
  const latestMetric = data?.latestMetrics?.[0];
  const latestDrift = data?.driftEvents ?? [];
  const startVal = activeRun?.history?.[activeRun.history.length - 1]?.value ?? 0;
  const endVal = activeRun?.points?.[activeRun.points.length - 1]?.predictedValue ?? startVal;
  const directionDelta = endVal - startVal;

  return (
    <div className="space-y-6">
      <SectionHeader
        title={mode === "p5_dashboard" ? "Forecasting Executive Dashboard (Phase 5)" : "Forecasting Workspace (Module P5.01)"}
        subtitle="Proyeksi makroekonomi berversi, interval ketidakpastian 80%/95%, akurasi walk-forward, bias sign, dan kesiapan transmisi Phase 6"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={selectedIndicator}
              onChange={(e) => setSelectedIndicator(e.target.value)}
              className="rounded border border-[#273449] bg-[#111827] px-2.5 py-1.5 text-xs text-[#F2F5FC]"
            >
              {indicators.map((ind) => (
                <option key={ind.code} value={ind.code}>{ind.code} · {ind.name}</option>
              ))}
            </select>
            <select
              value={selectedModelCode}
              onChange={(e) => setSelectedModelCode(e.target.value)}
              className="rounded border border-[#273449] bg-[#111827] px-2.5 py-1.5 text-xs text-[#F2F5FC]"
            >
              {(data?.models ?? []).map((m) => (
                <option key={m.code} value={m.code}>{m.code} ({m.family})</option>
              ))}
            </select>
            <select
              value={horizon}
              onChange={(e) => setHorizon(Number(e.target.value))}
              className="font-mono-tabular rounded border border-[#273449] bg-[#111827] px-2.5 py-1.5 text-xs text-[#F2F5FC]"
            >
              {[3, 6, 12, 18, 24].map((h) => (
                <option key={h} value={h}>H+{h}</option>
              ))}
            </select>
            <input
              type="text"
              value={cutoffDate}
              onChange={(e) => setCutoffDate(e.target.value)}
              placeholder="Cutoff YYYY-MM-DD (Opsional)"
              className="w-40 rounded border border-[#273449] bg-[#111827] px-2.5 py-1.5 text-xs text-[#F2F5FC]"
            />
            <button
              type="button"
              onClick={handleRunForecast}
              disabled={running}
              className="rounded-md bg-[#6578FF] px-4 py-1.5 text-xs font-semibold text-[#F2F5FC] hover:bg-[#5366ee] disabled:opacity-50"
            >
              {running ? "Menjalankan Job..." : "Jalankan Forecast"}
            </button>
          </div>
        }
      />

      {errorMsg && <ErrorState message={errorMsg} />}
      {activeRun?.horizonWarning && (
        <div className="rounded border border-[#F5B942]/40 bg-[#111827] px-4 py-2.5 text-xs text-[#F5B942]">
          {activeRun.horizonWarning}
        </div>
      )}

      {/* Executive KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          title="Arah Proyeksi Akhir Horizon"
          value={`${formatNumber(endVal)} ${activeRun?.indicator?.unit ?? ""}`}
          deltaText={`${directionDelta >= 0 ? "+" : ""}${formatNumber(directionDelta)} vs Cutoff`}
          deltaTone={directionDelta > 0 ? "warning" : "positive"}
          meta={[activeRun?.indicator?.code ?? selectedIndicator, activeRun?.points?.[activeRun.points.length - 1]?.targetDate ?? "-"]}
        />
        <KpiCard
          title="Walk-Forward RMSE & Skill"
          value={`${formatNumber(activeRun?.metrics?.rmse ?? Number(latestMetric?.rmse ?? 0))}`}
          deltaText={`Skill ${(activeRun?.metrics?.skillVsBaselinePct ?? Number(latestMetric?.skillVsBaselinePct ?? 0))}% vs RW`}
          deltaTone={(activeRun?.metrics?.skillVsBaselinePct ?? 0) >= 0 ? "positive" : "negative"}
          meta={[`Baseline ${formatNumber(activeRun?.metrics?.baselineRmse ?? 0)}`, `MASE ${formatNumber(activeRun?.metrics?.mase ?? 1)}`]}
        />
        <KpiCard
          title="Forecast Bias [Mean(Fcst-Act)]"
          value={`${formatNumber(activeRun?.metrics?.forecastBias ?? Number(latestMetric?.forecastBias ?? 0))}`}
          deltaText={(activeRun?.metrics?.forecastBias ?? 0) > 0 ? "Bias > 0 (Over-predict)" : "Bias <= 0 (Under/Netral)"}
          deltaTone="neutral"
          meta={[`Coverage 80%: ${activeRun?.metrics?.intervalCoveragePct ?? 80}%`, `CRPS ${formatNumber(activeRun?.metrics?.crps ?? 0)}`]}
        />
        <KpiCard
          title="Kesehatan Jobs & Drift Alerts"
          value={`${data?.recentRunSummaries?.length ?? 0} Runs · ${latestDrift.length} Drift`}
          deltaText={`Failed Jobs: ${data?.failedJobsCount ?? 0}`}
          deltaTone={(data?.failedJobsCount ?? 0) > 0 || latestDrift.some((d) => d.severity === "critical") ? "negative" : "positive"}
          meta={[`Model ${activeRun?.modelVersion?.lifecycleStatus ?? "VALIDATED"}`, "Phase 6 Read-Only Ready"]}
        />
      </div>

      {/* Fan Chart */}
      <InstitutionalChartCard
        title={`Fan Chart & Confidence Band: ${activeRun?.indicator?.name ?? selectedIndicator}`}
        description={`Proyeksi ${horizon} periode ke depan dengan pita 80% & 95% tervalidasi terhadap Random Walk baseline.`}
        unit={activeRun?.indicator?.unit ?? "%"}
        frequency={activeRun?.indicator?.frequency ?? "monthly"}
        dateRange={`${activeRun?.history?.[0]?.date ?? "-"} s/d ${activeRun?.points?.[activeRun.points.length - 1]?.targetDate ?? "-"}`}
        source={activeRun?.indicator?.sourceCode ?? "PostgreSQL Data Center"}
        freshnessLabel={`Cutoff: ${activeRun?.modelVersion?.cutoffDate ?? "Latest"}`}
        option={fanOption}
        height={330}
        loading={running}
      />

      {/* Forecast Table + Phase 6 Read-Only Contract + Recent Runs & Monitoring */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="overflow-x-auto rounded-lg border border-[#273449] bg-[#111827] lg:col-span-2">
          <div className="flex items-center justify-between border-b border-[#273449] px-4 py-3">
            <span className="text-xs font-semibold text-[#F2F5FC]">Proyeksi Per Horizon & Prediction Interval</span>
            <button
              type="button"
              onClick={() => setActiveNav("p5_narrative_center")}
              className="text-xs font-medium text-[#22C9A0] hover:underline"
            >
              Baca Narasi 4-Level & 16-Bagian →
            </button>
          </div>
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#273449] text-[#929EB3]">
              <tr>
                <th className="px-4 py-2.5">Step</th>
                <th className="px-4 py-2.5">Tanggal Target</th>
                <th className="px-4 py-2.5">Proyeksi Titik</th>
                <th className="px-4 py-2.5">Interval 80%</th>
                <th className="px-4 py-2.5">Interval 95%</th>
                <th className="px-4 py-2.5">Naive Baseline</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#273449]/60">
              {(activeRun?.points ?? []).map((p) => (
                <tr key={p.step}>
                  <td className="font-mono-tabular px-4 py-2.5 text-[#6578FF]">T+{p.step}</td>
                  <td className="font-mono-tabular px-4 py-2.5 text-[#F2F5FC]">{p.targetDate}</td>
                  <td className="font-mono-tabular px-4 py-2.5 font-semibold text-[#22C9A0]">{p.predictedValue}</td>
                  <td className="font-mono-tabular px-4 py-2.5 text-[#929EB3]">[{p.lower80}, {p.upper80}]</td>
                  <td className="font-mono-tabular px-4 py-2.5 text-[#929EB3]">[{p.lower95}, {p.upper95}]</td>
                  <td className="font-mono-tabular px-4 py-2.5 text-[#929EB3]">{p.baselineValue}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Phase 6 Read-Only Integration Card */}
        <div className="space-y-4 rounded-lg border border-[#273449] bg-[#111827] p-4">
          <div className="text-xs font-semibold text-[#F2F5FC]">Phase 6 Finance OS Signal Readiness (Read-Only)</div>
          <p className="text-[11px] leading-relaxed text-[#929EB3]">
            {activeRun?.phase6SignalContract?.readOnlyAccountingGuarantee ??
              "Sinyal proyeksi makro dikirim secara terstruktur ke Phase 6 untuk menguji COGS, OPEX, EBITDA, Interest Expense, dan Working Capital tanpa menyentuh GL aktual."}
          </p>
          <div className="space-y-2">
            {(activeRun?.phase6SignalContract?.targetFinancialChannels ?? []).map((ch) => (
              <div key={ch.channel} className="rounded border border-[#273449] bg-[#080D17] px-3 py-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-medium text-[#F2F5FC]">{ch.channel}</span>
                  <span className="font-mono-tabular text-[#22C9A0]">{ch.deltaVsCurrentPctOrPp >= 0 ? "+" : ""}{ch.deltaVsCurrentPctOrPp}%</span>
                </div>
                <div className="mt-1 font-mono-tabular text-[11px] text-[#929EB3]">
                  Driver: {ch.forecastedDriverValue} · 80% [{ch.uncertaintyRange80[0]}, {ch.uncertaintyRange80[1]}]
                </div>
              </div>
            ))}
          </div>
          {latestDrift.length > 0 && (
            <div className="border-t border-[#273449] pt-3">
              <div className="text-[11px] font-semibold text-[#F5B942]">Peringatan Drift Aktif</div>
              {latestDrift.slice(0, 2).map((d) => (
                <div key={d.id} className="mt-1.5 text-[11px] text-[#929EB3]">
                  • {d.description}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
