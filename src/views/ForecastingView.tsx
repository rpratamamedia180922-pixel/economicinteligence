import { useEffect, useMemo, useState } from "react";
import * as echarts from "echarts";
import { ChartContainer, TERMINAL_CHART_BASE } from "../components/ChartContainer";
import { ModuleIntelligencePanel } from "../components/ModuleIntelligencePanel";
import { ErrorState, KpiCard, SectionHeader } from "../components/UiPrimitives";
import { apiFetch } from "../lib/apiClient";
import { formatNumber } from "../lib/formatters";
import { useAppStore } from "../store/useAppStore";

interface ForecastModelRow {
  id: string;
  code: string;
  name: string;
  family: string;
  version: string;
  description: string;
  status: "candidate" | "approved" | "deprecated";
}

interface ForecastRunSummary {
  id: string;
  modelCode: string;
  modelVersion: string;
  horizonSteps: number;
  trainingStart: string;
  trainingEnd: string;
  dataVintage: string;
  metricsJson: {
    mae: number;
    rmse: number;
    mape: number;
    directionalAccuracyPct: number;
    baselineRmse: number;
    skillVsBaselinePct: number;
    backtestPoints: number;
  };
  createdAt: string;
}

interface ForecastResponse {
  run: ForecastRunSummary;
  indicator: { code: string; name: string; unit: string };
  history: Array<{ date: string; value: number }>;
  result: {
    modelCode: string;
    modelVersion: string;
    stationarity: {
      isLikelyStationary: boolean;
      differencingOrder: number;
      lag1Autocorrelation: number;
      hasSeasonality: boolean;
    };
    metrics: ForecastRunSummary["metricsJson"];
    points: Array<{
      targetDate: string;
      predictedValue: number;
      lower80: number;
      upper80: number;
      lower95: number;
      upper95: number;
      baselineValue: number;
    }>;
    methodologyNote: string;
  };
}

export function ForecastingView({ mode = "forecasting" }: { mode?: "forecasting" | "model_governance" }) {
  const { indicators, user } = useAppStore();
  const [models, setModels] = useState<ForecastModelRow[]>([]);
  const [recentRuns, setRecentRuns] = useState<ForecastRunSummary[]>([]);
  const [selectedIndicator, setSelectedIndicator] = useState<string>("FX_USD_IDR");
  const [selectedModel, setSelectedModel] = useState<string>("Ensemble");
  const [horizon, setHorizon] = useState<number>(6);
  const [forecastData, setForecastData] = useState<ForecastResponse | null>(null);
  const [running, setRunning] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadModels = async () => {
    try {
      const res = await apiFetch<{ models: ForecastModelRow[]; recentRuns: ForecastRunSummary[] }>(
        "/api/v1/forecasts/models"
      );
      setModels(res.models);
      setRecentRuns(res.recentRuns);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal memuat registry model.");
    }
  };

  useEffect(() => {
    void loadModels();
  }, []);

  const handleRunForecast = async () => {
    setRunning(true);
    setErrorMsg(null);
    try {
      const res = await apiFetch<ForecastResponse>("/api/v1/forecasts/run", {
        method: "POST",
        body: JSON.stringify({
          indicatorCode: selectedIndicator,
          modelCode: selectedModel,
          horizonSteps: horizon,
        }),
      });
      setForecastData(res);
      await loadModels();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Eksekusi forecasting gagal.");
    } finally {
      setRunning(false);
    }
  };

  useEffect(() => {
    if (mode === "forecasting" && indicators.length > 0 && !forecastData) {
      void handleRunForecast();
    }
  }, [mode, indicators.length]);

  const handleUpdateModelStatus = async (code: string, status: "approved" | "candidate" | "deprecated") => {
    try {
      await apiFetch(`/api/v1/models/${code}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      await loadModels();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal memperbarui status tata kelola model.");
    }
  };

  const fanChartOption = useMemo<echarts.EChartsCoreOption | null>(() => {
    if (!forecastData) return null;
    const hist = forecastData.history;
    const fc = forecastData.result.points;
    const allDates = [...hist.map((h) => h.date), ...fc.map((f) => f.targetDate)];
    const padHist = hist.length;

    const histSeries = [...hist.map((h) => h.value), ...fc.map(() => null)];
    const lastHistVal = hist[hist.length - 1]?.value ?? null;

    const predSeries = [
      ...hist.slice(0, -1).map(() => null),
      lastHistVal,
      ...fc.map((f) => f.predictedValue),
    ];
    const baselineSeries = [
      ...hist.slice(0, -1).map(() => null),
      lastHistVal,
      ...fc.map((f) => f.baselineValue),
    ];
    const lower95 = [...Array(padHist).fill(null), ...fc.map((f) => f.lower95)];
    const band95 = [...Array(padHist).fill(null), ...fc.map((f) => Number((f.upper95 - f.lower95).toFixed(4)))];
    const lower80 = [...Array(padHist).fill(null), ...fc.map((f) => f.lower80)];
    const band80 = [...Array(padHist).fill(null), ...fc.map((f) => Number((f.upper80 - f.lower80).toFixed(4)))];

    return {
      ...TERMINAL_CHART_BASE,
      legend: {
        top: 0,
        textStyle: { color: "#929EB3", fontSize: 11 },
      },
      grid: { top: 40, left: 56, right: 24, bottom: 28, containLabel: true },
      xAxis: {
        type: "category",
        data: allDates,
        axisLabel: { color: "#929EB3", fontSize: 11 },
        axisLine: { lineStyle: { color: "#273449" } },
      },
      yAxis: {
        type: "value",
        scale: true,
        splitLine: { lineStyle: { color: "#273449", type: "dashed" } },
        axisLabel: { color: "#929EB3", fontSize: 11 },
      },
      series: [
        {
          name: "95% Lower",
          type: "line",
          stack: "ci95",
          symbol: "none",
          lineStyle: { opacity: 0 },
          data: lower95,
          silent: true,
        },
        {
          name: "95% Confidence Band",
          type: "line",
          stack: "ci95",
          symbol: "none",
          lineStyle: { opacity: 0 },
          areaStyle: { color: "rgba(101, 120, 255, 0.14)" },
          data: band95,
        },
        {
          name: "80% Lower",
          type: "line",
          stack: "ci80",
          symbol: "none",
          lineStyle: { opacity: 0 },
          data: lower80,
          silent: true,
        },
        {
          name: "80% Confidence Band",
          type: "line",
          stack: "ci80",
          symbol: "none",
          lineStyle: { opacity: 0 },
          areaStyle: { color: "rgba(34, 201, 160, 0.22)" },
          data: band80,
        },
        {
          name: "Aktual Historis",
          type: "line",
          data: histSeries,
          lineStyle: { color: "#F2F5FC", width: 2 },
          itemStyle: { color: "#F2F5FC" },
        },
        {
          name: `Forecast (${forecastData.result.modelCode})`,
          type: "line",
          data: predSeries,
          lineStyle: { color: "#22C9A0", width: 2.5 },
          itemStyle: { color: "#22C9A0" },
        },
        {
          name: "Naive Baseline",
          type: "line",
          data: baselineSeries,
          lineStyle: { color: "#929EB3", width: 1.5, type: "dashed" },
          itemStyle: { color: "#929EB3" },
        },
      ],
    };
  }, [forecastData]);

  if (mode === "model_governance") {
    const canApprove = user?.permissions.includes("approve_model") ?? false;
    return (
      <div className="space-y-6">
        <SectionHeader
          title="Model Governance & Validation Registry"
          subtitle="Kontrol versi model ekonometrika, status persetujuan (approved / candidate / deprecated), dan riwayat walk-forward backtest"
        />
        {errorMsg && <ErrorState message={errorMsg} />}

        <div className="overflow-x-auto rounded-lg border border-[#273449] bg-[#111827]">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#273449] bg-[#192235] text-[#929EB3]">
              <tr>
                <th className="px-4 py-3 font-medium">Model</th>
                <th className="px-4 py-3 font-medium">Family</th>
                <th className="px-4 py-3 font-medium">Versi</th>
                <th className="px-4 py-3 font-medium">Metodologi</th>
                <th className="px-4 py-3 font-medium">Status</th>
                {canApprove && <th className="px-4 py-3 text-right font-medium">Tata Kelola</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#273449]/60">
              {models.map((m) => (
                <tr key={m.id} className="hover:bg-[#192235]/40">
                  <td className="font-mono-tabular px-4 py-3 font-semibold text-[#6578FF]">{m.code}</td>
                  <td className="px-4 py-3 text-[#F2F5FC]">{m.family}</td>
                  <td className="font-mono-tabular px-4 py-3 text-[#929EB3]">{m.version}</td>
                  <td className="px-4 py-3 text-[#929EB3]">{m.description}</td>
                  <td className="px-4 py-3">
                    <span
                      className={
                        m.status === "approved"
                          ? "text-[#22C9A0] font-medium"
                          : m.status === "candidate"
                          ? "text-[#F5B942] font-medium"
                          : "text-[#F15B68] font-medium"
                      }
                    >
                      {m.status}
                    </span>
                  </td>
                  {canApprove && (
                    <td className="px-4 py-3 text-right">
                      <select
                        value={m.status}
                        onChange={(e) =>
                          handleUpdateModelStatus(m.code, e.target.value as "approved" | "candidate" | "deprecated")
                        }
                        className="rounded border border-[#273449] bg-[#080D17] px-2.5 py-1 text-xs text-[#F2F5FC]"
                      >
                        <option value="approved">approved</option>
                        <option value="candidate">candidate</option>
                        <option value="deprecated">deprecated</option>
                      </select>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="rounded-lg border border-[#273449] bg-[#111827] p-4">
          <h3 className="mb-3 text-sm font-semibold text-[#F2F5FC]">Audit Log Eksekusi Forecast</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#273449] text-[#929EB3]">
                <tr>
                  <th className="py-2 pr-3 font-medium">Model</th>
                  <th className="py-2 pr-3 font-medium">Training Window</th>
                  <th className="py-2 pr-3 text-right font-medium">Horizon</th>
                  <th className="py-2 pr-3 text-right font-medium">RMSE</th>
                  <th className="py-2 pr-3 text-right font-medium">MAPE</th>
                  <th className="py-2 text-right font-medium">Skill vs Baseline</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#273449]/50">
                {recentRuns.map((r) => (
                  <tr key={r.id}>
                    <td className="font-mono-tabular py-2 pr-3 text-[#F2F5FC]">{r.modelCode} ({r.modelVersion})</td>
                    <td className="font-mono-tabular py-2 pr-3 text-[#929EB3]">{r.trainingStart} → {r.trainingEnd}</td>
                    <td className="font-mono-tabular py-2 pr-3 text-right text-[#F2F5FC]">{r.horizonSteps}</td>
                    <td className="font-mono-tabular py-2 pr-3 text-right text-[#22C9A0]">{formatNumber(r.metricsJson.rmse)}</td>
                    <td className="font-mono-tabular py-2 pr-3 text-right text-[#F2F5FC]">{formatNumber(r.metricsJson.mape)}%</td>
                    <td className="font-mono-tabular py-2 text-right text-[#6578FF]">{formatNumber(r.metricsJson.skillVsBaselinePct)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Module 10 — Forecasting & Nowcasting Engine"
        subtitle="Proyeksi multivariat/univariat dengan expanding-window walk-forward backtest (zero future leakage) dan interval prediksi 80%/95%"
      />

      {errorMsg && <ErrorState message={errorMsg} />}

      {/* Controls */}
      <div className="grid grid-cols-1 gap-3 rounded-lg border border-[#273449] bg-[#111827] p-4 sm:grid-cols-4">
        <div>
          <label className="mb-1 block text-xs text-[#929EB3]">Indikator Target</label>
          <select
            value={selectedIndicator}
            onChange={(e) => setSelectedIndicator(e.target.value)}
            className="w-full rounded border border-[#273449] bg-[#080D17] px-3 py-2 text-xs text-[#F2F5FC]"
          >
            {indicators.map((ind) => (
              <option key={ind.code} value={ind.code}>
                {ind.code} — {ind.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs text-[#929EB3]">Model Ekonometrika</label>
          <select
            value={selectedModel}
            onChange={(e) => setSelectedModel(e.target.value)}
            className="w-full rounded border border-[#273449] bg-[#080D17] px-3 py-2 text-xs text-[#F2F5FC]"
          >
            {["Ensemble", "ARIMA", "SARIMA", "VAR", "GARCH", "StateSpace", "ML_Ridge"].map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs text-[#929EB3]">Horizon Proyeksi (Periode)</label>
          <select
            value={horizon}
            onChange={(e) => setHorizon(Number(e.target.value))}
            className="w-full rounded border border-[#273449] bg-[#080D17] px-3 py-2 text-xs text-[#F2F5FC]"
          >
            {[3, 6, 9, 12, 18].map((h) => (
              <option key={h} value={h}>
                {h} Periode ke Depan
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-end">
          <button
            type="button"
            disabled={running}
            onClick={handleRunForecast}
            className="w-full rounded bg-[#6578FF] px-4 py-2 text-xs font-medium text-[#F2F5FC] hover:bg-[#5366ee] disabled:opacity-50 whitespace-nowrap"
          >
            {running ? "Menghitung Backtest..." : "Jalankan Forecast & Backtest"}
          </button>
        </div>
      </div>

      {forecastData && (
        <>
          <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
            <KpiCard
              title="Walk-Forward RMSE"
              value={formatNumber(forecastData.result.metrics.rmse)}
              deltaText={`Baseline: ${formatNumber(forecastData.result.metrics.baselineRmse)}`}
              deltaTone={forecastData.result.metrics.skillVsBaselinePct >= 0 ? "positive" : "warning"}
              meta={[`${forecastData.result.metrics.backtestPoints} titik validasi`, `MAE: ${formatNumber(forecastData.result.metrics.mae)}`]}
            />
            <KpiCard
              title="MAPE & Akurasi Arah"
              value={`${formatNumber(forecastData.result.metrics.mape)}%`}
              deltaText={`Dir: ${forecastData.result.metrics.directionalAccuracyPct}%`}
              deltaTone="positive"
              meta={[`Skill vs Naive: ${formatNumber(forecastData.result.metrics.skillVsBaselinePct)}%`]}
            />
            <KpiCard
              title="Uji Stasioneritas & Musiman"
              value={forecastData.result.stationarity.isLikelyStationary ? "Stationary (I(0))" : "Non-Stationary (I(1))"}
              deltaText={`Lag-1 ACF: ${forecastData.result.stationarity.lag1Autocorrelation}`}
              deltaTone="neutral"
              meta={[`Seasonality: ${forecastData.result.stationarity.hasSeasonality ? "Detected" : "Low"}`]}
            />
            <KpiCard
              title={`Proyeksi Akhir (T+${horizon})`}
              value={formatNumber(forecastData.result.points[forecastData.result.points.length - 1]?.predictedValue)}
              deltaText={`80% CI: ${formatNumber(forecastData.result.points[forecastData.result.points.length - 1]?.lower80)}–${formatNumber(forecastData.result.points[forecastData.result.points.length - 1]?.upper80)}`}
              deltaTone="neutral"
              meta={[forecastData.indicator.unit, forecastData.result.modelVersion]}
            />
          </div>

          <ChartContainer
            title={`Forecast Fan Chart: ${forecastData.indicator.name}`}
            subtitle={forecastData.result.methodologyNote}
            option={fanChartOption}
            loading={running}
            height={340}
          />
        </>
      )}

      <ModuleIntelligencePanel moduleId="P3.10" />
    </div>
  );
}
