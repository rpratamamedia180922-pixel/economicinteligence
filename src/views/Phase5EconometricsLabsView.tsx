import { useEffect, useMemo, useState } from "react";
import * as echarts from "echarts";
import {
  buildAcfPacfOption,
  buildFanForecastOption,
  buildResidualDiagnosticOption,
  InstitutionalChartCard,
} from "../components/Phase5ChartKit";
import { TERMINAL_CHART_BASE } from "../components/ChartContainer";
import { ErrorState, KpiCard, LoadingSkeleton, SectionHeader } from "../components/UiPrimitives";
import { apiFetch } from "../lib/apiClient";
import { useAppStore } from "../store/useAppStore";

type LabMode = "p5_arima_lab" | "p5_var_vecm_lab" | "p5_bayesian_lab" | "p5_statespace_lab" | "p5_garch_lab";

const MODE_META: Record<LabMode, { labType: string; title: string; subtitle: string; methods: string[] }> = {
  p5_arima_lab: {
    labType: "arima",
    title: "ARIMA, SARIMA & Statistical Time-Series Lab (Module P5.02)",
    subtitle: "Uji stasioneritas ADF/KPSS, seleksi BIC AutoARIMA/SARIMA/ETS/Theta, korelogram ACF/PACF, dan diagnostik Ljung-Box",
    methods: ["AutoARIMA", "ARIMA", "SARIMA", "ETS", "HoltWinters", "Theta", "AR", "MA"],
  },
  p5_var_vecm_lab: {
    labType: "var_vecm",
    title: "VAR, SVAR, Granger & VECM Cointegration Lab (Modules P5.03 & P5.04)",
    subtitle: "Hubungan multivariat dinamis, Impulse Response (Cholesky), Variance Decomposition (FEVD), Engle-Granger & Johansen Rank",
    methods: ["SVAR", "VAR", "BVAR"],
  },
  p5_bayesian_lab: {
    labType: "bayesian",
    title: "Bayesian Econometrics & Minnesota Prior Lab (Module P5.05)",
    subtitle: "Estimasi posterior dengan prior Minnesota shrinkage, uji konvergensi MCMC (ESS & R-hat), dan sensitivitas prior",
    methods: ["BayesianVAR", "BayesianLinear", "BayesianDynamic"],
  },
  p5_statespace_lab: {
    labType: "statespace",
    title: "State Space & Kalman Filter / RTS Smoother Lab (Module P5.06)",
    subtitle: "Estimasi latent underlying state vs noise observasi sementara (Local Level, Local Linear Trend, TVP)",
    methods: ["LocalLinearTrend", "LocalLevel", "DynamicFactor", "TVP"],
  },
  p5_garch_lab: {
    labType: "garch",
    title: "Volatility & ARCH/GARCH Risk Lab (Module P5.07)",
    subtitle: "Uji efek ARCH-LM, varians bersyarat GARCH/EGARCH/GJR-GARCH, asimetri guncangan, dan half-life volatilitas",
    methods: ["GARCH", "EGARCH", "GJR_GARCH", "TGARCH", "ARCH"],
  },
};

export function Phase5EconometricsLabsView({ mode }: { mode: LabMode }) {
  const { indicators } = useAppStore();
  const meta = MODE_META[mode];

  const [primaryCode, setPrimaryCode] = useState(mode === "p5_garch_lab" ? "FX_USD_IDR" : "IDN_CPI_YOY");
  const [secondaryCode, setSecondaryCode] = useState("IDN_BI_RATE");
  const [subMethod, setSubMethod] = useState(meta.methods[0]);
  const [horizon, setHorizon] = useState(6);
  const [resData, setResData] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    setSubMethod(MODE_META[mode].methods[0]);
    if (mode === "p5_garch_lab") setPrimaryCode("FX_USD_IDR");
    setResData(null);
  }, [mode]);

  const runLab = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const payload = await apiFetch<any>(`/api/economic-forecast/labs/${meta.labType}`, {
        method: "POST",
        body: JSON.stringify({
          primaryIndicatorCode: primaryCode,
          variableCodes: mode === "p5_var_vecm_lab" ? [primaryCode, secondaryCode, "FX_USD_IDR"].filter((v, i, a) => a.indexOf(v) === i) : [primaryCode, secondaryCode],
          horizonSteps: horizon,
          subMethod,
        }),
      });
      setResData(payload);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal menjalankan laboratorium ekonometrika.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void runLab();
  }, [mode]);

  const unit = resData?.indicator?.unit ?? "%";
  const freq = resData?.indicator?.frequency ?? "monthly";
  const src = resData?.indicator?.sourceCode ?? "PostgreSQL Warehouse";
  const hist: Array<{ date: string; value: number }> = resData?.history ?? [];

  const irfChartOption = useMemo<echarts.EChartsCoreOption | null>(() => {
    if (mode !== "p5_var_vecm_lab" || !resData?.varSvar?.irf) return null;
    const targetVar = resData.varSvar.variables[0];
    const shocks = resData.varSvar.variables as string[];
    const horizons = [1, 2, 3, 4, 5, 6, 7, 8];
    const colors = ["#E3120B", "#006BA2", "#B45309", "#B91C1C"];
    return {
      ...TERMINAL_CHART_BASE,
      legend: { top: 0, textStyle: { color: "#59554E", fontSize: 11 } },
      grid: { top: 36, left: 48, right: 20, bottom: 26, containLabel: true },
      xAxis: { type: "category", data: horizons.map((h) => `T+${h}`), axisLabel: { color: "#59554E" } },
      yAxis: { type: "value", splitLine: { lineStyle: { color: "#D6D1C7", type: "dashed" } }, axisLabel: { color: "#59554E" } },
      series: shocks.map((sVar, idx) => ({
        name: `Shock ${sVar} -> ${targetVar}`,
        type: "line",
        smooth: true,
        lineStyle: { color: colors[idx % colors.length], width: 2 },
        data: horizons.map((h) => resData.varSvar.irf.find((x: any) => x.horizon === h && x.shockVariable === sVar && x.responseVariable === targetVar)?.responseValue ?? 0),
      })),
    };
  }, [mode, resData]);

  const fevdChartOption = useMemo<echarts.EChartsCoreOption | null>(() => {
    if (mode !== "p5_var_vecm_lab" || !resData?.varSvar?.fevd) return null;
    const targetVar = resData.varSvar.variables[0];
    const rows = (resData.varSvar.fevd as any[]).filter((f) => f.targetVariable === targetVar);
    const shocks = resData.varSvar.variables as string[];
    const colors = ["#E3120B", "#006BA2", "#B45309", "#B91C1C"];
    return {
      ...TERMINAL_CHART_BASE,
      legend: { top: 0, textStyle: { color: "#59554E", fontSize: 11 } },
      grid: { top: 36, left: 48, right: 20, bottom: 26, containLabel: true },
      xAxis: { type: "category", data: rows.map((r) => `T+${r.horizon}`), axisLabel: { color: "#59554E" } },
      yAxis: { type: "value", max: 100, splitLine: { lineStyle: { color: "#D6D1C7", type: "dashed" } }, axisLabel: { color: "#59554E" } },
      series: shocks.map((sVar, idx) => ({
        name: sVar,
        type: "bar",
        stack: "fevd",
        itemStyle: { color: colors[idx % colors.length] },
        data: rows.map((r) => r.contributions[sVar] ?? 0),
      })),
    };
  }, [mode, resData]);

  const stateSpaceOption = useMemo<echarts.EChartsCoreOption | null>(() => {
    if (mode !== "p5_statespace_lab" || !resData?.output?.stateTrajectory) return null;
    const traj = resData.output.stateTrajectory as Array<{ date: string; observedValue: number; filteredState: number; smoothedState: number }>;
    return {
      ...TERMINAL_CHART_BASE,
      legend: { top: 0, textStyle: { color: "#59554E", fontSize: 11 } },
      grid: { top: 38, left: 52, right: 20, bottom: 26, containLabel: true },
      xAxis: { type: "category", data: traj.map((t) => t.date), axisLabel: { color: "#59554E", fontSize: 10 } },
      yAxis: { type: "value", scale: true, splitLine: { lineStyle: { color: "#D6D1C7", type: "dashed" } }, axisLabel: { color: "#59554E" } },
      series: [
        { name: "Observed Value (Aktual)", type: "line", data: traj.map((t) => t.observedValue), lineStyle: { color: "#59554E", width: 1.5, type: "dotted" } },
        { name: "Kalman Filtered State", type: "line", data: traj.map((t) => t.filteredState), lineStyle: { color: "#E3120B", width: 2 } },
        { name: "RTS Smoothed Underlying Trend", type: "line", data: traj.map((t) => t.smoothedState), lineStyle: { color: "#006BA2", width: 2.5 } },
      ],
    };
  }, [mode, resData]);

  const garchChartOption = useMemo<echarts.EChartsCoreOption | null>(() => {
    if (mode !== "p5_garch_lab" || !resData?.output?.conditionalSeries) return null;
    const cs = resData.output.conditionalSeries as Array<{ date: string; conditionalVolatility: number; annualizedVolPct: number }>;
    const vf = resData.output.volatilityForecast as Array<{ targetDate: string; annualizedVolPct: number }>;
    const dates = [...cs.map((c) => c.date), ...vf.map((f) => f.targetDate)];
    return {
      ...TERMINAL_CHART_BASE,
      legend: { top: 0, textStyle: { color: "#59554E", fontSize: 11 } },
      grid: { top: 38, left: 52, right: 20, bottom: 26, containLabel: true },
      xAxis: { type: "category", data: dates, axisLabel: { color: "#59554E", fontSize: 10 } },
      yAxis: { type: "value", scale: true, splitLine: { lineStyle: { color: "#D6D1C7", type: "dashed" } }, axisLabel: { color: "#59554E" } },
      series: [
        { name: "Volatilitas Kondisional Tahunan (%)", type: "line", data: [...cs.map((c) => c.annualizedVolPct), ...vf.map(() => null)], lineStyle: { color: "#B45309", width: 2 } },
        { name: "Proyeksi Volatilitas (Out-of-Sample)", type: "line", data: [...cs.slice(0, -1).map(() => null), cs[cs.length - 1]?.annualizedVolPct ?? null, ...vf.map((f) => f.annualizedVolPct)], lineStyle: { color: "#B91C1C", width: 2.5, type: "dashed" } },
      ],
    };
  }, [mode, resData]);

  return (
    <div className="space-y-6">
      <SectionHeader
        title={meta.title}
        subtitle={meta.subtitle}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={primaryCode}
              onChange={(e) => setPrimaryCode(e.target.value)}
              className="rounded border border-[#D6D1C7] bg-[#FFFFFF] px-2.5 py-1.5 text-xs text-[#121212]"
            >
              {indicators.map((i) => (
                <option key={i.code} value={i.code}>{i.code} · {i.name}</option>
              ))}
            </select>
            {(mode === "p5_var_vecm_lab" || mode === "p5_bayesian_lab") && (
              <select
                value={secondaryCode}
                onChange={(e) => setSecondaryCode(e.target.value)}
                className="rounded border border-[#D6D1C7] bg-[#FFFFFF] px-2.5 py-1.5 text-xs text-[#121212]"
              >
                {indicators.map((i) => (
                  <option key={i.code} value={i.code}>{i.code}</option>
                ))}
              </select>
            )}
            <select
              value={subMethod}
              onChange={(e) => setSubMethod(e.target.value)}
              className="rounded border border-[#D6D1C7] bg-[#FFFFFF] px-2.5 py-1.5 text-xs text-[#121212]"
            >
              {meta.methods.map((m) => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>
            <select
              value={horizon}
              onChange={(e) => setHorizon(Number(e.target.value))}
              className="font-mono-tabular rounded border border-[#D6D1C7] bg-[#FFFFFF] px-2.5 py-1.5 text-xs text-[#121212]"
            >
              {[4, 6, 8, 12].map((h) => (
                <option key={h} value={h}>H+{h}</option>
              ))}
            </select>
            <button
              type="button"
              onClick={runLab}
              disabled={loading}
              className="rounded-[2px] bg-[#E3120B] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#C4100A] disabled:opacity-50"
            >
              {loading ? "Mengestimasi..." : "Estimasi Model"}
            </button>
          </div>
        }
      />

      {errorMsg && <ErrorState message={errorMsg} />}
      {loading && !resData && <LoadingSkeleton rows={6} />}

      {/* ARIMA / SARIMA LAB */}
      {mode === "p5_arima_lab" && resData?.output && (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
            <KpiCard
              title="Order Terpilih & BIC"
              value={`${resData.output.modelFamily}(${resData.output.selectedOrder.p},${resData.output.selectedOrder.d},${resData.output.selectedOrder.q})`}
              deltaText={`BIC ${resData.output.informationCriteria.bic}`}
              meta={[`AIC ${resData.output.informationCriteria.aic}`]}
            />
            <KpiCard
              title="Uji Stasioneritas ADF & KPSS"
              value={`ADF ${resData.output.stationarity.adfStat}`}
              deltaText={resData.output.stationarity.recommendedDifferencingOrder === 0 ? "Stasioner I(0)" : "Non-Stasioner I(1)"}
              deltaTone={resData.output.stationarity.recommendedDifferencingOrder === 0 ? "positive" : "warning"}
              meta={[`KPSS ${resData.output.stationarity.kpssStat}`]}
            />
            <KpiCard
              title="Diagnostik Ljung-Box & ARCH-LM"
              value={`Q = ${resData.output.residualDiagnostics.ljungBoxQ}`}
              deltaText={resData.output.residualDiagnostics.residualsWhiteNoise ? "White Noise (p>=0.05)" : "Sisa Autokorelasi"}
              deltaTone={resData.output.residualDiagnostics.residualsWhiteNoise ? "positive" : "warning"}
              meta={[`p=${resData.output.residualDiagnostics.ljungBoxPValue}`]}
            />
            <KpiCard
              title="Akurasi Walk-Forward"
              value={`RMSE ${resData.output.metrics.rmse}`}
              deltaText={`Skill ${resData.output.metrics.skillVsBaselinePct}%`}
              deltaTone={resData.output.metrics.skillVsBaselinePct >= 0 ? "positive" : "negative"}
              meta={[`MASE ${resData.output.metrics.mase}`]}
            />
          </div>

          <div className="rounded-none border border-[#D6D1C7] bg-[#FFFFFF] p-4 text-xs text-[#59554E]">
            <strong className="text-[#121212]">Kesimpulan Kelayakan Model (P5.02):</strong> {resData.output.suitabilityAnalysisId.whySelected}{" "}
            Trend: <span className="text-[#006BA2]">{resData.output.suitabilityAnalysisId.hasTrend ? "Ya" : "Tidak"}</span> · Seasonality:{" "}
            <span className="text-[#006BA2]">{resData.output.suitabilityAnalysisId.hasSeasonality ? "Ya" : "Tidak"}</span> · Layak Dipakai:{" "}
            <span className="text-[#121212]">{resData.output.suitabilityAnalysisId.isModelFitForUse ? "YA" : "PERLU PENINJAUAN"}</span>.
          </div>

          <InstitutionalChartCard
            title={`Proyeksi ${resData.output.modelFamily}: ${primaryCode}`}
            description="Perbandingan historis vs proyeksi statistik dan pita keyakinan 80% / 95%."
            unit={unit}
            frequency={freq}
            dateRange={`${hist[0]?.date ?? "-"} s/d ${resData.output.points[resData.output.points.length - 1]?.targetDate ?? "-"}`}
            source={src}
            option={buildFanForecastOption({ history: hist, forecast: resData.output.points, modelLabel: resData.output.modelFamily, unit })}
          />

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <InstitutionalChartCard
              title="Korelogram ACF & PACF"
              description="Fungsi autokorelasi & autokorelasi parsial terhadap batas signifikansi 95%."
              unit="Correlation"
              frequency={freq}
              dateRange="Lag 1..12"
              source="Durbin-Levinson Estimator"
              option={buildAcfPacfOption(resData.output.acfPacf)}
            />
            <InstitutionalChartCard
              title="Residual Diagnostic Plot"
              description="Plot residual error in-sample untuk memeriksa pola acak atau klastering."
              unit={unit}
              frequency={freq}
              dateRange={`${hist[0]?.date ?? "-"} s/d ${hist[hist.length - 1]?.date ?? "-"}`}
              source="Ljung-Box Residual Check"
              option={buildResidualDiagnosticOption(resData.output.residuals)}
            />
          </div>
        </>
      )}

      {/* VAR / SVAR / VECM LAB */}
      {mode === "p5_var_vecm_lab" && resData?.varSvar && (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
            <KpiCard
              title="VAR Optimal Lag & Stabilitas"
              value={`p = ${resData.varSvar.selectedLag} · |λ|=${resData.varSvar.maxEigenvalueModulus}`}
              deltaText={resData.varSvar.isStable ? "Sistem Stabil (<1)" : "Tidak Stabil"}
              deltaTone={resData.varSvar.isStable ? "positive" : "negative"}
            />
            <KpiCard
              title="Johansen Cointegration Trace"
              value={`${resData.vecm.johansen.traceStat}`}
              deltaText={`Rank=${resData.vecm.johansen.estimatedRank} (Crit 5%: ${resData.vecm.johansen.traceCritical5Pct})`}
              deltaTone={resData.vecm.cointegrationSatisfied ? "positive" : "warning"}
            />
            <KpiCard
              title="Engle-Granger Residual ADF"
              value={`${resData.vecm.engleGranger.adfResidStat}`}
              deltaText={resData.vecm.engleGranger.cointegrated ? "Terkointegrasi" : "Belum Terkointegrasi"}
              deltaTone={resData.vecm.engleGranger.cointegrated ? "positive" : "neutral"}
            />
            <KpiCard
              title="ECT Speed of Adjustment (α)"
              value={`${resData.vecm.adjustmentSpeedAlpha[0]?.alpha ?? 0}`}
              deltaText={`Half-Life: ${resData.vecm.adjustmentSpeedAlpha[0]?.halfLifePeriods ?? "-"} prd`}
              meta={[resData.vecm.cointegrationSatisfied ? "VECM Valid" : "Gunakan VAR Diff"]}
            />
          </div>

          <div className="rounded-none border border-[#D6D1C7] bg-[#FFFFFF] p-4 text-xs leading-relaxed text-[#59554E]">
            <div><strong className="text-[#121212]">Identifikasi SVAR:</strong> {resData.varSvar.svarIdentificationNote}</div>
            <div className="mt-1"><strong className="text-[#006BA2]">Evaluasi Kointegrasi (VECM):</strong> {resData.vecm.narrativeExplanation}</div>
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <InstitutionalChartCard
              title={`Impulse Response Function (IRF Cholesky 1 SD Shock -> ${primaryCode})`}
              description="Melacak perambatan guncangan antarindikator hingga T+8 beserta waktu puncak respons."
              unit={unit}
              frequency={freq}
              dateRange="Horizon T+1 s/d T+8"
              source="Module P5.03 SVAR Engine"
              distinctionNote="Simulasi respons orthogonalized shock Cholesky"
              option={irfChartOption}
            />
            <InstitutionalChartCard
              title={`Forecast Error Variance Decomposition (FEVD -> ${primaryCode})`}
              description="Persentase kontribusi varians error setiap shock variabel terhadap fluktuasi target."
              unit="%"
              frequency={freq}
              dateRange="Horizon T+1 s/d T+8"
              source="Module P5.03 FEVD"
              distinctionNote="Total kontribusi tiap horizon = 100%"
              option={fevdChartOption}
            />
          </div>

          {/* Granger Table */}
          <div className="overflow-x-auto rounded-none border border-[#D6D1C7] bg-[#FFFFFF]">
            <div className="border-b border-[#D6D1C7] px-4 py-3 text-xs font-semibold text-[#121212]">
              Granger Predictive Precedence Tests (Bukan Kausalitas Struktural Otomatis)
            </div>
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#D6D1C7] text-[#59554E]">
                <tr>
                  <th className="px-4 py-2.5">Arah Prediktif</th>
                  <th className="px-4 py-2.5">F-Stat</th>
                  <th className="px-4 py-2.5">p-Value</th>
                  <th className="px-4 py-2.5">Precedence Signifikan (α=10%)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D6D1C7]/60">
                {resData.varSvar.grangerCausality.map((g: any, idx: number) => (
                  <tr key={idx}>
                    <td className="px-4 py-2.5 font-medium text-[#121212]">{g.causeVariable} → {g.effectVariable}</td>
                    <td className="font-mono-tabular px-4 py-2.5 text-[#E3120B]">{g.fStat}</td>
                    <td className="font-mono-tabular px-4 py-2.5 text-[#59554E]">{g.pValue}</td>
                    <td className={`px-4 py-2.5 font-medium ${g.predictivePrecedence ? "text-[#006BA2]" : "text-[#59554E]"}`}>
                      {g.predictivePrecedence ? "YA (Predictive Lead)" : "Tidak Signifikan"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* BAYESIAN ECONOMETRICS LAB */}
      {mode === "p5_bayesian_lab" && resData?.output && (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
            <KpiCard title="MCMC Convergence (R-hat)" value={`${resData.output.convergenceDiagnostics.rHat}`} deltaText={resData.output.convergenceDiagnostics.converged ? "Konvergen (<1.1)" : "Perlu Iterasi"} deltaTone="positive" />
            <KpiCard title="Effective Sample Size (ESS)" value={`${resData.output.convergenceDiagnostics.ess}`} deltaText={`${resData.output.convergenceDiagnostics.mcmcDraws} draws`} />
            <KpiCard title="Prior Precision (Minnesota)" value={`λ = ${resData.output.priorSpec.minnesotaLambda}`} deltaText={`Precision ${resData.output.priorSpec.priorPrecision}`} />
            <KpiCard title="Walk-Forward RMSE" value={`${resData.output.metrics.rmse}`} deltaText={`Skill ${resData.output.metrics.skillVsBaselinePct}%`} />
          </div>
          <div className="rounded-none border border-[#B45309]/40 bg-[#FFFFFF] px-4 py-3 text-xs text-[#B45309]">
            {resData.output.epistemicWarning}
          </div>
          <InstitutionalChartCard
            title={`Bayesian Posterior Predictive Path: ${primaryCode}`}
            description="Memperhitungkan ketidakpastian inovasi dan ketidakpastian parameter posterior."
            unit={unit}
            frequency={freq}
            dateRange={`${hist[0]?.date ?? "-"} s/d ${resData.output.forecastPoints[resData.output.forecastPoints.length - 1]?.targetDate ?? "-"}`}
            source={src}
            option={buildFanForecastOption({ history: hist, forecast: resData.output.forecastPoints, modelLabel: resData.output.modelFamily, unit })}
          />
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <div className="overflow-x-auto rounded-none border border-[#D6D1C7] bg-[#FFFFFF]">
              <div className="border-b border-[#D6D1C7] px-4 py-2.5 text-xs font-semibold text-[#121212]">Posterior Parameter Credible Intervals (95%)</div>
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#D6D1C7] text-[#59554E]">
                  <tr><th className="px-4 py-2">Parameter</th><th className="px-4 py-2">Prior Mean</th><th className="px-4 py-2">Posterior Mean</th><th className="px-4 py-2">Std</th><th className="px-4 py-2">95% CI</th></tr>
                </thead>
                <tbody className="divide-y divide-[#D6D1C7]/60">
                  {resData.output.posteriorParameters.map((pp: any) => (
                    <tr key={pp.name}>
                      <td className="px-4 py-2 font-medium text-[#121212]">{pp.name}</td>
                      <td className="font-mono-tabular px-4 py-2 text-[#59554E]">{pp.priorMean}</td>
                      <td className="font-mono-tabular px-4 py-2 text-[#006BA2]">{pp.posteriorMean}</td>
                      <td className="font-mono-tabular px-4 py-2 text-[#59554E]">{pp.posteriorStd}</td>
                      <td className="font-mono-tabular px-4 py-2 text-[#E3120B]">[{pp.ci95Low}, {pp.ci95High}]</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="overflow-x-auto rounded-none border border-[#D6D1C7] bg-[#FFFFFF]">
              <div className="border-b border-[#D6D1C7] px-4 py-2.5 text-xs font-semibold text-[#121212]">Analisis Sensitivitas Prior</div>
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#D6D1C7] text-[#59554E]">
                  <tr><th className="px-4 py-2">Spesifikasi Prior</th><th className="px-4 py-2">Mean T+1</th><th className="px-4 py-2">Lebar CI 95%</th></tr>
                </thead>
                <tbody className="divide-y divide-[#D6D1C7]/60">
                  {resData.output.priorSensitivity.map((ps: any) => (
                    <tr key={ps.priorLabel}>
                      <td className="px-4 py-2 text-[#121212]">{ps.priorLabel}</td>
                      <td className="font-mono-tabular px-4 py-2 text-[#006BA2]">{ps.posteriorNextPeriodMean}</td>
                      <td className="font-mono-tabular px-4 py-2 text-[#59554E]">{ps.ciWidth95}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* STATE SPACE & KALMAN FILTER LAB */}
      {mode === "p5_statespace_lab" && resData?.output && (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <KpiCard title="Signal-to-Noise Ratio (Q/R)" value={`${resData.output.signalToNoiseRatio}`} deltaText={resData.output.modelFamily} />
            <KpiCard title="State Covariance (Q)" value={`${resData.output.stateMatrices.stateCovarianceQ}`} deltaText={`Obs Covariance R=${resData.output.stateMatrices.observationCovarianceR}`} />
            <KpiCard title="Proyeksi Latent State Akhir" value={`${resData.output.forecastPoints[resData.output.forecastPoints.length - 1]?.predictedValue ?? "-"}`} deltaText={unit} deltaTone="positive" />
          </div>
          <div className="rounded-none border border-[#D6D1C7] bg-[#FFFFFF] px-4 py-3 text-xs text-[#006BA2]">
            <strong>Diagnosis Noise vs Trend Mendasar:</strong> {resData.output.latestNoiseVsTrendDiagnosis}
          </div>
          <InstitutionalChartCard
            title={`Kalman Filter & RTS Smoother: ${primaryCode}`}
            description="Memisahkan nilai observasi aktual (putus-putus) dari estimasi latent state terfilter & smoothed."
            unit={unit}
            frequency={freq}
            dateRange={`${hist[0]?.date ?? "-"} s/d ${hist[hist.length - 1]?.date ?? "-"}`}
            source="Module P5.06 State Space Engine"
            distinctionNote="Putus-putus = Observasi Aktual · Solid = Latent State"
            option={stateSpaceOption}
          />
        </>
      )}

      {/* GARCH & VOLATILITY LAB */}
      {mode === "p5_garch_lab" && resData?.output && (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
            <KpiCard title="Uji Efek ARCH-LM" value={`Stat ${resData.output.archLmTest.stat}`} deltaText={resData.output.archLmTest.archEffectPresent ? "Clustering Signifikan" : "Stabil"} deltaTone={resData.output.archLmTest.archEffectPresent ? "warning" : "positive"} meta={[`p=${resData.output.archLmTest.pValue}`]} />
            <KpiCard title="Persistensi Shock (α+β+γ/2)" value={`${resData.output.parameters.persistence}`} deltaText={resData.output.parameters.halfLifePeriods ? `Half-Life: ${resData.output.parameters.halfLifePeriods} prd` : "Non-stationary"} />
            <KpiCard title="Asimetri Leverage (γ)" value={`${resData.output.parameters.gammaAsymmetry}`} deltaText={resData.output.asymmetryDetected ? "Asymmetric Leverage" : "Simetris"} />
            <KpiCard title="Proyeksi Volatilitas Tahunan T+1" value={`${resData.output.volatilityForecast[0]?.annualizedVolPct ?? 0}%`} deltaText={`Long-Run SD ${resData.output.volatilityForecast[0]?.longRunVol ?? 0}`} deltaTone="warning" />
          </div>
          <div className="rounded-none border border-[#D6D1C7] bg-[#FFFFFF] px-4 py-3 text-xs text-[#59554E]">
            {resData.output.narrativeInterpretation}
          </div>
          <InstitutionalChartCard
            title={`Conditional Volatility & Forecast: ${primaryCode} (${resData.output.modelFamily})`}
            description="Volatilitas log-return/perubahan bersyarat tahunan (%) beserta jalur konvergensi menuju volatilitas jangka panjang."
            unit="% Annualized Vol"
            frequency={freq}
            dateRange={`${hist[1]?.date ?? "-"} s/d ${resData.output.volatilityForecast[resData.output.volatilityForecast.length - 1]?.targetDate ?? "-"}`}
            source="Module P5.07 GARCH Quasi-MLE"
            distinctionNote="Kuning = Volatilitas Kondisional Historis · Merah = Proyeksi Volatilitas"
            option={garchChartOption}
          />
        </>
      )}
    </div>
  );
}
