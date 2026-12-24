import { useEffect, useMemo, useRef, useState } from "react";
import * as echarts from "echarts";
import { Download, Maximize2, RotateCcw, X, ZoomIn } from "lucide-react";

interface ChartContainerProps {
  title: string;
  subtitle?: string;
  option: echarts.EChartsCoreOption | null;
  height?: number;
  loading?: boolean;
  error?: string | null;
  emptyMessage?: string;
  rightSlot?: React.ReactNode;
  embedded?: boolean;
  enableZoom?: boolean;
  onChartClick?: (params: any) => void;
}

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function attachZoomIfEligible(
  option: echarts.EChartsCoreOption,
  zoomActive: boolean
): echarts.EChartsCoreOption {
  if (!zoomActive) return option;
  const raw = option as Record<string, any>;
  const hasCartesian = Boolean(raw.xAxis && raw.yAxis);
  const isGraph = Array.isArray(raw.series) && raw.series.some((s: any) => s?.type === "graph");
  if (!hasCartesian || isGraph) return option;
  const existing = Array.isArray(raw.dataZoom) ? raw.dataZoom : [];
  if (existing.length > 0) return option;
  return {
    ...raw,
    dataZoom: [
      { type: "inside", xAxisIndex: 0, filterMode: "none" },
      {
        type: "slider",
        xAxisIndex: 0,
        height: 18,
        bottom: 4,
        borderColor: "#D6D1C7",
        fillerColor: "rgba(227, 18, 11, 0.14)",
        handleStyle: { color: "#E3120B", borderColor: "#FFFFFF" },
        textStyle: { color: "#59554E", fontSize: 10 },
      },
    ],
  };
}

function decorateWithAnimation(option: echarts.EChartsCoreOption): echarts.EChartsCoreOption {
  const reduced = prefersReducedMotion();
  const raw = option as Record<string, any>;
  const series = Array.isArray(raw.series)
    ? raw.series.map((s: any, sIdx: number) => {
        if (!s || typeof s !== "object") return s;
        const type = s.type;
        const baseDelay = (idx: number) => {
          if (reduced) return 0;
          if (type === "bar" || type === "heatmap") return Math.min(idx * 28 + sIdx * 60, 420);
          if (type === "scatter" || type === "effectScatter") return Math.min(idx * 45, 420);
          if (type === "pie") return Math.min(idx * 55, 360);
          return sIdx * 90;
        };
        const emphasisDefaults =
          type === "pie" || type === "bar" || type === "heatmap" || type === "graph"
            ? { focus: "none", scale: type === "pie", ...(s.emphasis ?? {}) }
            : s.emphasis;
        return {
          ...s,
          ...(emphasisDefaults ? { emphasis: emphasisDefaults } : {}),
          animationDuration: s.animationDuration ?? (reduced ? 0 : type === "line" ? 780 : 620),
          animationEasing: s.animationEasing ?? (type === "bar" ? "elasticOut" : "cubicOut"),
          animationDelay: s.animationDelay ?? baseDelay,
          animationDurationUpdate: s.animationDurationUpdate ?? (reduced ? 0 : 460),
          animationEasingUpdate: s.animationEasingUpdate ?? "cubicInOut",
        };
      })
    : raw.series;

  return {
    ...raw,
    animation: !reduced,
    animationDuration: reduced ? 0 : raw.animationDuration ?? 680,
    animationEasing: raw.animationEasing ?? "cubicOut",
    animationDurationUpdate: reduced ? 0 : raw.animationDurationUpdate ?? 460,
    animationEasingUpdate: raw.animationEasingUpdate ?? "cubicInOut",
    ...(series !== undefined ? { series } : {}),
  };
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
  embedded = false,
  enableZoom = false,
  onChartClick,
}: ChartContainerProps) {
  const chartRef = useRef<HTMLDivElement | null>(null);
  const modalChartRef = useRef<HTMLDivElement | null>(null);
  const instanceRef = useRef<echarts.ECharts | null>(null);
  const clickHandlerRef = useRef<typeof onChartClick>(onChartClick);
  const [zoomActive, setZoomActive] = useState(enableZoom);
  const [expanded, setExpanded] = useState(false);
  const [replaySeed, setReplaySeed] = useState(0);

  useEffect(() => {
    clickHandlerRef.current = onChartClick;
  }, [onChartClick]);

  const canZoom = useMemo(() => {
    if (!option) return false;
    const raw = option as Record<string, any>;
    const isGraph = Array.isArray(raw.series) && raw.series.some((s: any) => s?.type === "graph");
    return Boolean(raw.xAxis && raw.yAxis) && !isGraph;
  }, [option]);

  const effectiveOption = useMemo(() => {
    if (!option) return null;
    return decorateWithAnimation(attachZoomIfEligible(option, zoomActive));
  }, [option, zoomActive]);

  // Lifecycle effect: init once per container mount / replaySeed for smooth morph updates
  useEffect(() => {
    const el = chartRef.current;
    if (!el || loading || error || !option) return;

    const chart = echarts.init(el, undefined, { renderer: "canvas" });
    instanceRef.current = chart;
    chart.on("click", (params) => {
      clickHandlerRef.current?.(params);
    });

    const observer = new ResizeObserver(() => {
      chart.resize();
    });
    observer.observe(el);

    return () => {
      observer.disconnect();
      chart.dispose();
      instanceRef.current = null;
    };
  }, [loading, error, replaySeed, Boolean(option)]);

  // Update effect: smoothly morph series data when option or zoom changes
  useEffect(() => {
    const chart = instanceRef.current;
    if (!chart || !effectiveOption) return;
    chart.setOption(effectiveOption, { notMerge: true, lazyUpdate: false });
  }, [effectiveOption, replaySeed]);

  useEffect(() => {
    if (!expanded) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setExpanded(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [expanded]);

  useEffect(() => {
    if (!expanded || !modalChartRef.current || !option) return;
    const expandedOpt = decorateWithAnimation(attachZoomIfEligible(option, canZoom));
    const chart = echarts.init(modalChartRef.current, undefined, { renderer: "canvas" });
    chart.setOption(expandedOpt, true);
    chart.on("click", (params) => {
      clickHandlerRef.current?.(params);
    });
    const observer = new ResizeObserver(() => chart.resize());
    observer.observe(modalChartRef.current);
    return () => {
      observer.disconnect();
      chart.dispose();
    };
  }, [expanded, option, canZoom]);

  const handleDownloadPng = () => {
    const chart = instanceRef.current;
    if (!chart) return;
    const url = chart.getDataURL({
      type: "png",
      pixelRatio: 2,
      backgroundColor: "#FFFFFF",
    });
    const a = document.createElement("a");
    a.href = url;
    a.download = `${title.toLowerCase().replace(/[^a-z0-9]+/g, "_").slice(0, 48) || "chart"}.png`;
    a.click();
  };

  return (
    <>
      <section className={embedded ? "px-4 py-3.5" : "chart-panel px-4 py-3.5"}>
        <div className="mb-2 flex flex-wrap items-start justify-between gap-2 border-b border-[#EDE9E0] pb-2">
          <div className="min-w-0 flex-1">
            <h3 className="font-serif text-[14px] font-bold leading-snug text-[#121212]">
              {title}
            </h3>
            {subtitle && (
              <p className="mt-0.5 text-[11px] text-[#59554E]">{subtitle}</p>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {rightSlot}
            {option && !loading && !error && (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setReplaySeed((s) => s + 1)}
                  title="Putar ulang animasi grafik"
                  aria-label="Putar ulang animasi grafik"
                  className="rounded border border-[#D6D1C7] bg-white/80 p-1 text-[#59554E] transition-all duration-150 hover:scale-105 hover:border-[#E3120B] hover:text-[#E3120B] active:scale-95"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
                {canZoom && (
                  <button
                    type="button"
                    onClick={() => setZoomActive((z) => !z)}
                    title={zoomActive ? "Matikan Zoom & Slider" : "Aktifkan Zoom & Slider"}
                    aria-label={zoomActive ? "Matikan Zoom" : "Aktifkan Zoom"}
                    className={`rounded p-1 transition-all duration-150 hover:scale-105 active:scale-95 ${
                      zoomActive
                        ? "bg-[#E3120B] text-white"
                        : "border border-[#D6D1C7] bg-white/80 text-[#59554E] hover:border-[#E3120B] hover:text-[#E3120B]"
                    }`}
                  >
                    <ZoomIn className="h-3.5 w-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleDownloadPng}
                  title="Unduh grafik PNG"
                  aria-label="Unduh grafik PNG"
                  className="rounded border border-[#D6D1C7] bg-white/80 p-1 text-[#59554E] transition-all duration-150 hover:scale-105 hover:border-[#006BA2] hover:text-[#006BA2] active:scale-95"
                >
                  <Download className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setExpanded(true)}
                  title="Perbesar grafik"
                  aria-label="Perbesar grafik"
                  className="rounded border border-[#D6D1C7] bg-white/80 p-1 text-[#59554E] transition-all duration-150 hover:scale-105 hover:border-[#121212] hover:text-[#121212] active:scale-95"
                >
                  <Maximize2 className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>
        </div>

        {loading ? (
          <div
            style={{ height }}
            className="anim-skeleton rounded-md border border-[#E6E2DA]"
          />
        ) : error ? (
          <div
            style={{ height }}
            className="anim-badge-pop flex items-center justify-center rounded-md border border-[#B91C1C]/30 bg-[#FEF2F2] px-4 text-center text-xs text-[#B91C1C]"
          >
            {error}
          </div>
        ) : !option ? (
          <div
            style={{ height }}
            className="flex items-center justify-center rounded-md border border-[#E6E2DA] bg-[#FAF8F4] px-4 text-center text-xs text-[#59554E]"
          >
            {emptyMessage}
          </div>
        ) : (
          <div ref={chartRef} style={{ height, width: "100%" }} />
        )}
      </section>

      {expanded && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={title}
          className="anim-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-[#121212]/50 p-4 backdrop-blur-sm"
          onClick={() => setExpanded(false)}
        >
          <div
            className="anim-modal-in glass-bento flex w-full max-w-6xl flex-col overflow-hidden bg-white/95 p-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-start justify-between gap-4 border-b border-[#D6D1C7] pb-3">
              <div>
                <h3 className="font-serif text-lg font-bold text-[#121212]">{title}</h3>
                {subtitle && <p className="text-xs text-[#59554E]">{subtitle}</p>}
              </div>
              <button
                type="button"
                onClick={() => setExpanded(false)}
                aria-label="Tutup tampilan penuh"
                className="rounded-md border border-[#D6D1C7] bg-[#F7F5F0] p-1.5 text-[#121212] transition-all hover:scale-105 hover:border-[#E3120B] hover:text-[#E3120B] active:scale-95"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div ref={modalChartRef} className="h-[68vh] min-h-[420px] w-full" />
          </div>
        </div>
      )}
    </>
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
