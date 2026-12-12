import { useEffect, useRef } from "react";
import * as echarts from "echarts";
import { CHART_THEME_BASE } from "../lib/designTokens";

interface ChartContainerProps {
  title: string;
  subtitle?: string;
  option: echarts.EChartsCoreOption | null;
  height?: number;
  loading?: boolean;
  error?: string | null;
  emptyMessage?: string;
  rightSlot?: React.ReactNode;
}

export function ChartContainer({
  title,
  subtitle,
  option,
  height = 290,
  loading = false,
  error = null,
  emptyMessage = "Tidak ada observasi untuk periode terpilih.",
  rightSlot,
}: ChartContainerProps) {
  const chartRef = useRef<HTMLDivElement | null>(null);
  const instanceRef = useRef<echarts.ECharts | null>(null);

  useEffect(() => {
    const el = chartRef.current;
    if (!el || loading || error || !option) return;

    const chart = echarts.init(el, undefined, { renderer: "canvas" });
    instanceRef.current = chart;
    chart.setOption(option, true);

    const observer = new ResizeObserver(() => {
      chart.resize();
    });
    observer.observe(el);

    return () => {
      observer.disconnect();
      chart.dispose();
      instanceRef.current = null;
    };
  }, [option, loading, error]);

  return (
    <section className="chart-panel rounded-xl border border-[#2B3139] bg-[#1E2329]">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold tracking-tight text-white">{title}</h3>
          {subtitle && (
            <p className="mt-0.5 text-xs text-[#848E9C]">{subtitle}</p>
          )}
        </div>
        {rightSlot && <div className="flex items-center gap-2">{rightSlot}</div>}
      </div>

      {loading ? (
        <div
          style={{ height }}
          className="animate-pulse rounded-lg border border-[#2B3139] bg-[#2B3139]/40"
        />
      ) : error ? (
        <div
          style={{ height }}
          className="flex items-center justify-center rounded-lg border border-[#F6465D]/40 bg-[#0B0E11] px-4 text-center text-xs text-[#FFBBC4]"
        >
          {error}
        </div>
      ) : !option ? (
        <div
          style={{ height }}
          className="flex items-center justify-center rounded-lg border border-[#2B3139] bg-[#0B0E11] px-4 text-center text-xs text-[#848E9C]"
        >
          {emptyMessage}
        </div>
      ) : (
        <div ref={chartRef} style={{ height, width: "100%" }} />
      )}
    </section>
  );
}

export const TERMINAL_CHART_BASE = CHART_THEME_BASE;
