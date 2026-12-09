import { useEffect, useRef } from "react";
import * as echarts from "echarts";

interface ChartContainerProps {
  title: string;
  subtitle?: string;
  option: echarts.EChartsCoreOption | null;
  height?: number;
  loading?: boolean;
  error?: string | null;
  emptyMessage?: string;
  rightSlot?: React.ReactNode;
  chartLabel?: string;
  dataTable?: React.ReactNode;
  className?: string;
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
  chartLabel,
  dataTable,
  className = "",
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
    <section className={`chart-panel rounded-lg border border-[#273449] bg-[#111827] p-4 ${className}`}>
      <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-[#F2F5FC]">{title}</h3>
          {subtitle && (
            <p className="mt-0.5 text-xs text-[#929EB3]">{subtitle}</p>
          )}
        </div>
        {rightSlot && <div className="flex items-center gap-2">{rightSlot}</div>}
      </div>

      {loading ? (
        <div
          style={{ height }}
          className="animate-pulse rounded border border-[#273449]/60 bg-[#192235]"
        />
      ) : error ? (
        <div
          style={{ height }}
          className="flex items-center justify-center rounded border border-[#F15B68]/30 bg-[#192235] px-4 text-center text-xs text-[#F15B68]"
        >
          {error}
        </div>
      ) : !option ? (
        <div
          style={{ height }}
          className="flex items-center justify-center rounded border border-[#273449]/60 bg-[#192235] px-4 text-center text-xs text-[#929EB3]"
        >
          {emptyMessage}
        </div>
      ) : (
        <div
          ref={chartRef}
          style={{ height, width: "100%" }}
          role="img"
          aria-label={chartLabel ?? `${title}${subtitle ? `. ${subtitle}` : ""}`}
        />
      )}
      {dataTable && (
        <details className="chart-data-disclosure">
          <summary>Lihat data sebagai tabel / View data as a table</summary>
          {dataTable}
        </details>
      )}
    </section>
  );
}

export const TERMINAL_CHART_BASE = {
  backgroundColor: "transparent",
  textStyle: {
    color: "#929EB3",
    fontFamily: "DM Sans, system-ui, sans-serif",
  },
  grid: {
    top: 28,
    left: 52,
    right: 20,
    bottom: 28,
    containLabel: true,
  },
  tooltip: {
    trigger: "axis",
    backgroundColor: "#192235",
    borderColor: "#273449",
    borderWidth: 1,
    textStyle: { color: "#F2F5FC", fontSize: 12 },
  },
};
