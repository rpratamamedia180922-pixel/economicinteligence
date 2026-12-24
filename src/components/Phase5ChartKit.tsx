import React from "react";
import * as echarts from "echarts";
import { ChartContainer, TERMINAL_CHART_BASE } from "./ChartContainer";

export interface ChartMetadataProps {
  title: string;
  description: string;
  unit: string;
  frequency: string;
  dateRange: string;
  source: string;
  distinctionNote?: string;
  freshnessLabel?: string;
  option: echarts.EChartsCoreOption | null;
  height?: number;
  loading?: boolean;
  rightSlot?: React.ReactNode;
}

export function InstitutionalChartCard({
  title,
  description,
  unit,
  frequency,
  dateRange,
  source,
  distinctionNote = "Garis hitam solid = Aktual Historis · Garis biru putus-putus = Proyeksi Model",
  freshnessLabel = "Verified Vintage Cutoff",
  option,
  height = 300,
  loading = false,
  rightSlot,
}: ChartMetadataProps) {
  return (
    <div className="glass-bento relative overflow-hidden">
      <div className="h-[3px] w-full bg-gradient-to-r from-[#E3120B] via-[#B91C1C] to-[#75050A]/60" aria-hidden="true" />
      <ChartContainer
        embedded
        title={title}
        subtitle={description}
        option={option}
        height={height}
        loading={loading}
        rightSlot={
          rightSlot ?? (
            <span className="font-mono-tabular text-[11px] font-medium text-[#006BA2]">
              {freshnessLabel}
            </span>
          )
        }
      />
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#D6D1C7]/80 bg-[#EDE9E0]/65 px-4 py-2 text-[11px] text-[#59554E] backdrop-blur-sm">
        <div className="flex flex-wrap items-center gap-3">
          <span>Unit: <strong className="font-mono-tabular text-[#121212]">{unit}</strong></span>
          <span>·</span>
          <span>Frekuensi: <strong className="text-[#121212]">{frequency}</strong></span>
          <span>·</span>
          <span>Rentang: <strong className="font-mono-tabular text-[#121212]">{dateRange}</strong></span>
          <span>·</span>
          <span>Sumber: <strong className="text-[#121212]">{source}</strong></span>
        </div>
        <span className="font-medium text-[#E3120B]">{distinctionNote}</span>
      </div>
    </div>
  );
}

export function buildFanForecastOption(params: {
  history: Array<{ date: string; value: number }>;
  forecast: Array<{
    targetDate: string;
    predictedValue: number;
    lower80: number;
    upper80: number;
    lower95?: number;
    upper95?: number;
    baselineValue?: number;
  }>;
  modelLabel: string;
  unit: string;
}): echarts.EChartsCoreOption | null {
  const { history, forecast, modelLabel, unit } = params;
  if (!history.length && !forecast.length) return null;

  const dates = [...history.map((h) => h.date), ...forecast.map((f) => f.targetDate)];
  const pad = history.length;
  const histLine = [...history.map((h) => h.value), ...forecast.map(() => null)];
  const lastHist = history[history.length - 1]?.value ?? null;
  const predLine = [...history.slice(0, -1).map(() => null), lastHist, ...forecast.map((f) => f.predictedValue)];
  const baseLine = [...history.slice(0, -1).map(() => null), lastHist, ...forecast.map((f) => f.baselineValue ?? lastHist)];

  const lo80 = [...Array(pad).fill(null), ...forecast.map((f) => f.lower80)];
  const band80 = [...Array(pad).fill(null), ...forecast.map((f) => Number((f.upper80 - f.lower80).toFixed(4)))];
  const lo95 = [...Array(pad).fill(null), ...forecast.map((f) => f.lower95 ?? f.lower80)];
  const band95 = [...Array(pad).fill(null), ...forecast.map((f) => Number(((f.upper95 ?? f.upper80) - (f.lower95 ?? f.lower80)).toFixed(4)))];

  return {
    ...TERMINAL_CHART_BASE,
    tooltip: {
      ...TERMINAL_CHART_BASE.tooltip,
      trigger: "axis",
      valueFormatter: (v: unknown) => (typeof v === "number" ? `${v} ${unit}` : "-"),
    },
    legend: { top: 0, textStyle: { color: "#59554E", fontSize: 11 } },
    grid: { top: 38, left: 54, right: 20, bottom: 26, containLabel: true },
    xAxis: {
      type: "category",
      data: dates,
      axisLabel: { color: "#59554E", fontSize: 10 },
      axisLine: { lineStyle: { color: "#D6D1C7" } },
    },
    yAxis: {
      type: "value",
      scale: true,
      splitLine: { lineStyle: { color: "#D6D1C7", type: "dashed" } },
      axisLabel: { color: "#59554E", fontSize: 11 },
    },
    series: [
      { name: "95% Lower Base", type: "line", stack: "ci95", symbol: "none", lineStyle: { opacity: 0 }, data: lo95, silent: true },
      { name: "Band 95%", type: "line", stack: "ci95", symbol: "none", lineStyle: { opacity: 0 }, areaStyle: { color: "rgba(227, 18, 11, 0.09)" }, data: band95 },
      { name: "80% Lower Base", type: "line", stack: "ci80", symbol: "none", lineStyle: { opacity: 0 }, data: lo80, silent: true },
      { name: "Band 80%", type: "line", stack: "ci80", symbol: "none", lineStyle: { opacity: 0 }, areaStyle: { color: "rgba(0, 107, 162, 0.16)" }, data: band80 },
      { name: "Aktual Historis", type: "line", data: histLine, lineStyle: { color: "#121212", width: 2 }, itemStyle: { color: "#121212" } },
      { name: `Proyeksi (${modelLabel})`, type: "line", data: predLine, lineStyle: { color: "#006BA2", width: 2.5, type: "dashed" }, itemStyle: { color: "#006BA2" } },
      { name: "Benchmark Random Walk", type: "line", data: baseLine, lineStyle: { color: "#59554E", width: 1.3, type: "dotted" }, itemStyle: { color: "#59554E" } },
    ],
  };
}

export function buildActualVsPredictedScatterOption(
  folds: Array<{ actual: number; predicted: number; targetDate: string }>
): echarts.EChartsCoreOption | null {
  if (!folds.length) return null;
  const pts = folds.map((f) => [f.actual, f.predicted, f.targetDate]);
  const allVals = folds.flatMap((f) => [f.actual, f.predicted]);
  const minV = Math.min(...allVals);
  const maxV = Math.max(...allVals);
  return {
    ...TERMINAL_CHART_BASE,
    tooltip: { trigger: "item", backgroundColor: "#F7F5F0", borderColor: "#D6D1C7", textStyle: { color: "#121212", fontSize: 12 } },
    legend: { top: 0, textStyle: { color: "#59554E", fontSize: 11 } },
    grid: { top: 38, left: 52, right: 20, bottom: 28, containLabel: true },
    xAxis: { type: "value", scale: true, name: "Aktual", nameTextStyle: { color: "#59554E", fontSize: 10 }, splitLine: { lineStyle: { color: "#D6D1C7", type: "dashed" } }, axisLabel: { color: "#59554E" } },
    yAxis: { type: "value", scale: true, name: "Prediksi", nameTextStyle: { color: "#59554E", fontSize: 10 }, splitLine: { lineStyle: { color: "#D6D1C7", type: "dashed" } }, axisLabel: { color: "#59554E" } },
    series: [
      { name: "Garis Ideal (Aktual = Prediksi)", type: "line", symbol: "none", lineStyle: { color: "#B45309", type: "dashed" }, data: [[minV, minV], [maxV, maxV]] },
      { name: "Titik Uji Out-of-Sample", type: "scatter", symbolSize: 9, itemStyle: { color: "#E3120B" }, data: pts },
    ],
  };
}

export function buildResidualDiagnosticOption(
  residuals: Array<{ date: string; residual: number }>
): echarts.EChartsCoreOption | null {
  if (!residuals.length) return null;
  return {
    ...TERMINAL_CHART_BASE,
    legend: { top: 0, textStyle: { color: "#59554E", fontSize: 11 } },
    grid: { top: 36, left: 50, right: 20, bottom: 24, containLabel: true },
    xAxis: { type: "category", data: residuals.map((r) => r.date), axisLabel: { color: "#59554E", fontSize: 10 } },
    yAxis: { type: "value", splitLine: { lineStyle: { color: "#D6D1C7", type: "dashed" } }, axisLabel: { color: "#59554E" } },
    series: [
      {
        name: "Residual Error (Actual - Fitted)",
        type: "bar",
        data: residuals.map((r) => r.residual),
        itemStyle: { color: (p: { value: number }) => (p.value >= 0 ? "#006BA2" : "#B91C1C") },
      },
    ],
  };
}

export function buildAcfPacfOption(
  acfPacf: Array<{ lag: number; acf: number; pacf: number; ciBound: number }>
): echarts.EChartsCoreOption | null {
  if (!acfPacf.length) return null;
  return {
    ...TERMINAL_CHART_BASE,
    legend: { top: 0, textStyle: { color: "#59554E", fontSize: 11 } },
    grid: { top: 36, left: 48, right: 20, bottom: 24, containLabel: true },
    xAxis: { type: "category", data: acfPacf.map((a) => `Lag ${a.lag}`), axisLabel: { color: "#59554E", fontSize: 10 } },
    yAxis: { type: "value", min: -1, max: 1, splitLine: { lineStyle: { color: "#D6D1C7", type: "dashed" } }, axisLabel: { color: "#59554E" } },
    series: [
      { name: "ACF", type: "bar", data: acfPacf.map((a) => a.acf), itemStyle: { color: "#E3120B" } },
      { name: "PACF", type: "bar", data: acfPacf.map((a) => a.pacf), itemStyle: { color: "#006BA2" } },
      { name: "CI Upper (95%)", type: "line", symbol: "none", data: acfPacf.map((a) => a.ciBound), lineStyle: { color: "#B45309", type: "dashed", width: 1 } },
      { name: "CI Lower (95%)", type: "line", symbol: "none", data: acfPacf.map((a) => -a.ciBound), lineStyle: { color: "#B45309", type: "dashed", width: 1 } },
    ],
  };
}

export function buildHeatmapComparisonOption(
  rows: Array<{ model: string; metrics: [number, number, number, number] }>
): echarts.EChartsCoreOption | null {
  if (!rows.length) return null;
  const cols = ["MAE", "RMSE", "sMAPE %", "MASE"];
  const models = rows.map((r) => r.model);
  const data: Array<[number, number, number]> = [];
  let maxVal = 0.01;
  rows.forEach((r, yIdx) => {
    r.metrics.forEach((val, xIdx) => {
      if (val > maxVal) maxVal = val;
      data.push([xIdx, yIdx, Number(val.toFixed(3))]);
    });
  });
  return {
    ...TERMINAL_CHART_BASE,
    tooltip: { position: "top", trigger: "item", backgroundColor: "#FFFFFF", borderColor: "#121212", textStyle: { color: "#121212" } },
    grid: { top: 20, left: 130, right: 20, bottom: 32 },
    xAxis: { type: "category", data: cols, axisLabel: { color: "#121212", fontSize: 11 } },
    yAxis: { type: "category", data: models, axisLabel: { color: "#59554E", fontSize: 11 } },
    visualMap: { min: 0, max: maxVal, show: false, inRange: { color: ["#E6F0F5", "#F9E7E6", "#F2B6B3"] } },
    series: [{ name: "Skor Error", type: "heatmap", data, label: { show: true, color: "#121212", fontSize: 11 } }],
  };
}
