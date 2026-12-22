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
}

export function ChartContainer({
  title,
  subtitle,
  option,
  height = 260,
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
    <section className="chart-panel px-4 py-3.5">
      <div className="mb-2 flex flex-wrap items-start justify-between gap-2 border-b border-[#EDE9E0] pb-2">
        <div>
          <h3 className="font-serif text-[14px] font-bold leading-snug text-[#121212]">
            {title}
          </h3>
          {subtitle && (
            <p className="mt-0.5 text-[11px] text-[#59554E]">{subtitle}</p>
          )}
        </div>
        {rightSlot && <div className="flex items-center gap-2">{rightSlot}</div>}
      </div>

      {loading ? (
        <div
          style={{ height }}
          className="animate-pulse border border-[#E6E2DA] bg-[#F4F1EA]"
        />
      ) : error ? (
        <div
          style={{ height }}
          className="flex items-center justify-center border border-[#B91C1C]/30 bg-[#FEF2F2] px-4 text-center text-xs text-[#B91C1C]"
        >
          {error}
        </div>
      ) : !option ? (
        <div
          style={{ height }}
          className="flex items-center justify-center border border-[#E6E2DA] bg-[#FAF8F4] px-4 text-center text-xs text-[#59554E]"
        >
          {emptyMessage}
        </div>
      ) : (
        <div ref={chartRef} style={{ height, width: "100%" }} />
      )}
    </section>
  );
}

export const ECONOMIST_PALETTE = [
  "#E3120B",
  "#006BA2",
  "#3EBCD2",
  "#146C43",
  "#B45309",
  "#75050A",
  "#66625A",
];

export const TERMINAL_CHART_BASE = {
  backgroundColor: "transparent",
  color: ECONOMIST_PALETTE,
  textStyle: {
    color: "#3F3D39",
    fontFamily: "DM Sans, system-ui, sans-serif",
  },
  grid: {
    top: 26,
    left: 48,
    right: 16,
    bottom: 24,
    containLabel: true,
  },
  tooltip: {
    trigger: "axis",
    backgroundColor: "#FFFFFF",
    borderColor: "#121212",
    borderWidth: 1,
    textStyle: { color: "#121212", fontSize: 11 },
  },
};
