import { useEffect, useMemo, useRef, useState } from "react";
import * as echarts from "echarts";
import {
  ChevronDown,
  ChevronUp,
  Download,
  GitBranch,
  MousePointerClick,
  Plus,
  RotateCcw,
  ScatterChart,
  SplitSquareHorizontal,
  Trash2,
} from "lucide-react";
import { ChartContainer, TERMINAL_CHART_BASE } from "./ChartContainer";
import { KpiCard } from "./UiPrimitives";
import {
  CONFOUNDER_CASES,
  DID_PRESETS,
  DataPoint,
  SIMPSON_PARADOX_SAMPLE,
  computeConfounderAnalysis,
  computeDidAnalysis,
  computeOlsRegression,
  generateOlsSample,
} from "../engines/econometricsSandboxEngine";

type EcoTab = "ols" | "confounder" | "did";

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function fmtSigned(n: number, decimals = 2): string {
  const sign = n > 0 ? "+" : "";
  return `${sign}${n.toFixed(decimals)}`;
}

export function EconometricsSandboxPanel() {
  const [activeTab, setActiveTab] = useState<EcoTab>("ols");
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [showFormulas, setShowFormulas] = useState<boolean>(false);

  // Tab 1: OLS & Simpson's Paradox state
  const [olsMode, setOlsMode] = useState<"normal" | "simpson">("normal");
  const [noiseScale, setNoiseScale] = useState<number>(1.0);
  const [customPoints, setCustomPoints] = useState<DataPoint[]>(() => generateOlsSample(1.0));
  const [showResiduals, setShowResiduals] = useState<boolean>(true);
  const olsChartRef = useRef<HTMLDivElement | null>(null);
  const olsInstanceRef = useRef<echarts.ECharts | null>(null);

  // Tab 2: Confounder / FWL state
  const [selectedConfounderId, setSelectedConfounderId] = useState<string>(CONFOUNDER_CASES[0].id);
  const [controlConfounder, setControlConfounder] = useState<boolean>(false);

  // Tab 3: DiD state
  const [selectedDidId, setSelectedDidId] = useState<string>(DID_PRESETS[0].id);
  const [trueEffect, setTrueEffect] = useState<number>(DID_PRESETS[0].defaultTrueEffect);
  const [parallelViolation, setParallelViolation] = useState<number>(
    DID_PRESETS[0].defaultParallelViolation
  );

  const activePoints = olsMode === "simpson" ? SIMPSON_PARADOX_SAMPLE : customPoints;
  const olsResult = useMemo(() => computeOlsRegression(activePoints), [activePoints]);

  const simpsonGroupOls = useMemo(() => {
    if (olsMode !== "simpson") return null;
    return {
      A: computeOlsRegression(SIMPSON_PARADOX_SAMPLE.filter((p) => p.group === "A")),
      B: computeOlsRegression(SIMPSON_PARADOX_SAMPLE.filter((p) => p.group === "B")),
      C: computeOlsRegression(SIMPSON_PARADOX_SAMPLE.filter((p) => p.group === "C")),
    };
  }, [olsMode]);

  const confounderCase =
    CONFOUNDER_CASES.find((c) => c.id === selectedConfounderId) ?? CONFOUNDER_CASES[0];
  const confounderAnalysis = useMemo(
    () => computeConfounderAnalysis(confounderCase),
    [confounderCase]
  );

  const didPreset = DID_PRESETS.find((d) => d.id === selectedDidId) ?? DID_PRESETS[0];
  const didResult = useMemo(
    () => computeDidAnalysis(didPreset, trueEffect, parallelViolation),
    [didPreset, trueEffect, parallelViolation]
  );

  // Build ECharts option for Tab 1 OLS interactive canvas
  const olsOption = useMemo<echarts.EChartsCoreOption>(() => {
    const xMin = 0;
    const xMax = 10;
    const yMin = 0;
    const yMax = 80;

    const lineSeries: any[] = [
      {
        name: olsMode === "simpson" ? "Garis Agregat Gabungan" : "Garis Regresi OLS",
        type: "line",
        showSymbol: false,
        z: 4,
        data: [
          [xMin, olsResult.intercept + olsResult.slope * xMin],
          [xMax, olsResult.intercept + olsResult.slope * xMax],
        ],
        lineStyle: {
          color: olsMode === "simpson" ? "#121212" : "#E3120B",
          width: 2.5,
          type: olsMode === "simpson" ? "dashed" : "solid",
        },
      },
    ];

    if (olsMode === "simpson" && simpsonGroupOls) {
      const grpMeta: Array<{ key: "A" | "B" | "C"; label: string; color: string; x1: number; x2: number }> = [
        { key: "A", label: "Kelompok A", color: "#006BA2", x1: 0.8, x2: 4.2 },
        { key: "B", label: "Kelompok B", color: "#146C43", x1: 3.2, x2: 6.6 },
        { key: "C", label: "Kelompok C", color: "#B45309", x1: 5.6, x2: 9.0 },
      ];
      for (const g of grpMeta) {
        const res = simpsonGroupOls[g.key];
        lineSeries.push({
          name: `Tren ${g.label} (${fmtSigned(res.slope)})`,
          type: "line",
          showSymbol: false,
          z: 5,
          data: [
            [g.x1, res.intercept + res.slope * g.x1],
            [g.x2, res.intercept + res.slope * g.x2],
          ],
          lineStyle: { color: g.color, width: 2.4 },
        });
      }
    }

    const residualSeries: any[] =
      showResiduals && olsMode === "normal"
        ? [
            {
              name: "Residual (Error)",
              type: "custom",
              silent: true,
              z: 2,
              renderItem: (params: any, api: any) => {
                const idx = params.dataIndex;
                const pt = olsResult.residuals[idx];
                if (!pt) return null;
                const p1 = api.coord([pt.x, pt.y]);
                const p2 = api.coord([pt.x, pt.yHat]);
                return {
                  type: "line",
                  shape: { x1: p1[0], y1: p1[1], x2: p2[0], y2: p2[1] },
                  style: {
                    stroke: pt.isOutlier ? "#E3120B" : "rgba(227, 18, 11, 0.45)",
                    lineWidth: pt.isOutlier ? 2 : 1.2,
                    lineDash: [3, 3],
                  },
                };
              },
              data: olsResult.residuals.map((r) => [r.x, r.y]),
            },
          ]
        : [];

    const scatterSeries: any[] =
      olsMode === "simpson"
        ? [
            {
              name: "Kelompok A",
              type: "scatter",
              symbolSize: 10,
              z: 6,
              itemStyle: { color: "#006BA2", borderColor: "#FFFFFF", borderWidth: 1.5 },
              data: SIMPSON_PARADOX_SAMPLE.filter((p) => p.group === "A").map((p) => [p.x, p.y]),
            },
            {
              name: "Kelompok B",
              type: "scatter",
              symbolSize: 10,
              z: 6,
              itemStyle: { color: "#146C43", borderColor: "#FFFFFF", borderWidth: 1.5 },
              data: SIMPSON_PARADOX_SAMPLE.filter((p) => p.group === "B").map((p) => [p.x, p.y]),
            },
            {
              name: "Kelompok C",
              type: "scatter",
              symbolSize: 10,
              z: 6,
              itemStyle: { color: "#B45309", borderColor: "#FFFFFF", borderWidth: 1.5 },
              data: SIMPSON_PARADOX_SAMPLE.filter((p) => p.group === "C").map((p) => [p.x, p.y]),
            },
          ]
        : [
            {
              name: "Observasi Normal",
              type: "scatter",
              symbolSize: 10,
              z: 6,
              itemStyle: { color: "#006BA2", borderColor: "#FFFFFF", borderWidth: 1.5 },
              data: customPoints.filter((p) => !p.isOutlier).map((p) => [p.x, p.y]),
            },
            {
              name: "Outlier Ekstrem",
              type: "scatter",
              symbol: "diamond",
              symbolSize: 14,
              z: 7,
              itemStyle: { color: "#E3120B", borderColor: "#FFFFFF", borderWidth: 1.5 },
              data: customPoints.filter((p) => p.isOutlier).map((p) => [p.x, p.y]),
            },
          ];

    const reduced = prefersReducedMotion();

    return {
      ...TERMINAL_CHART_BASE,
      animation: !reduced,
      animationDuration: reduced ? 0 : 280,
      animationDurationUpdate: reduced ? 0 : 220,
      legend: {
        top: 0,
        textStyle: { fontSize: 10, color: "#4A4640" },
      },
      grid: { top: 40, left: 48, right: 20, bottom: 42, containLabel: true },
      tooltip: {
        trigger: "item",
        backgroundColor: "#FFFFFF",
        borderColor: "#121212",
        borderWidth: 1,
        textStyle: { color: "#121212", fontSize: 11 },
        formatter: (info: any) => {
          if (info.seriesType === "scatter" && Array.isArray(info.value)) {
            return `<strong>${info.seriesName}</strong><br/>X: ${info.value[0].toFixed(2)}<br/>Y: ${info.value[1].toFixed(2)}`;
          }
          return info.seriesName;
        },
      },
      xAxis: {
        type: "value",
        name: olsMode === "simpson" ? "Skor Faktor X" : "Variabel Bebas (X)",
        nameLocation: "middle",
        nameGap: 24,
        min: xMin,
        max: xMax,
        axisLabel: { fontSize: 10, color: "#59554E" },
        splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
      },
      yAxis: {
        type: "value",
        name: olsMode === "simpson" ? "Hasil Y" : "Variabel Terikat (Y)",
        min: yMin,
        max: yMax,
        axisLabel: { fontSize: 10, color: "#59554E" },
        splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
      },
      series: [...residualSeries, ...lineSeries, ...scatterSeries],
    };
  }, [olsMode, olsResult, simpsonGroupOls, showResiduals, customPoints]);

  // Mount & manage interactive click-to-add-point OLS ECharts instance
  useEffect(() => {
    if (activeTab !== "ols" || !olsChartRef.current) return;
    const chart = echarts.init(olsChartRef.current, undefined, { renderer: "canvas" });
    olsInstanceRef.current = chart;

    const zr = chart.getZr();
    zr.on("click", (event: any) => {
      if (olsMode !== "normal") return;
      const pointInPixel = [event.offsetX, event.offsetY];
      if (!chart.containPixel("grid", pointInPixel)) return;
      const coord = chart.convertFromPixel("grid", pointInPixel);
      if (!Array.isArray(coord)) return;
      const x = Math.round(Math.max(0.2, Math.min(9.8, coord[0])) * 100) / 100;
      const y = Math.round(Math.max(2, Math.min(78, coord[1])) * 100) / 100;
      const isFar = Math.abs(y - (olsResult.intercept + olsResult.slope * x)) > 16;
      setCustomPoints((prev) => [
        ...prev,
        {
          id: `usr_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          x,
          y,
          isOutlier: isFar,
          isUserAdded: true,
        },
      ]);
      setStatusNotice(`Titik baru ditambahkan pada (X=${x.toFixed(1)}, Y=${y.toFixed(1)}).`);
    });

    const observer = new ResizeObserver(() => chart.resize());
    observer.observe(olsChartRef.current);

    return () => {
      observer.disconnect();
      chart.dispose();
      olsInstanceRef.current = null;
    };
    // Rebind click handler cleanly when olsMode changes
  }, [activeTab, olsMode]);

  useEffect(() => {
    if (activeTab !== "ols" || !olsInstanceRef.current) return;
    olsInstanceRef.current.setOption(olsOption, { notMerge: true, lazyUpdate: false });
  }, [activeTab, olsOption]);

  const handleAddExtremeOutlier = () => {
    setOlsMode("normal");
    setCustomPoints((prev) => [
      ...prev,
      {
        id: `out_${Date.now()}`,
        x: 9.2,
        y: 8.5,
        isOutlier: true,
        isUserAdded: true,
      },
    ]);
    setStatusNotice("Outlier ekstrem ditambahkan di pojok kanan bawah (X=9.2, Y=8.5). Lihat bagaimana garis OLS tertarik ke bawah!");
  };

  const handleRemoveLastPoint = () => {
    if (customPoints.length <= 4) return;
    setCustomPoints((prev) => prev.slice(0, prev.length - 1));
  };

  const handleResetOls = (nextNoise = noiseScale) => {
    setNoiseScale(nextNoise);
    setCustomPoints(generateOlsSample(nextNoise));
    setStatusNotice("Titik sampel OLS dikembalikan ke kondisi awal.");
  };

  const handleDownloadOlsPng = () => {
    const chart = olsInstanceRef.current;
    if (!chart) return;
    const url = chart.getDataURL({ type: "png", pixelRatio: 2, backgroundColor: "#FFFFFF" });
    const a = document.createElement("a");
    a.href = url;
    a.download = "sandbox_regresi_ols.png";
    a.click();
  };

  // Tab 2 ECharts option: Confounder raw vs FWL controlled
  const confounderChartOption = useMemo<echarts.EChartsCoreOption>(() => {
    const pts = controlConfounder ? confounderAnalysis.controlledPoints : confounderAnalysis.rawPoints;
    const ols = controlConfounder ? confounderAnalysis.controlledOls : confounderAnalysis.rawOls;

    const xs = pts.map((p) => p.x);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const padX = Math.max(0.5, (maxX - minX) * 0.08);

    return {
      ...TERMINAL_CHART_BASE,
      legend: {
        top: 0,
        textStyle: { fontSize: 10, color: "#4A4640" },
      },
      grid: { top: 38, left: 52, right: 20, bottom: 42, containLabel: true },
      tooltip: {
        trigger: "item",
        backgroundColor: "#FFFFFF",
        borderColor: "#121212",
        borderWidth: 1,
        textStyle: { color: "#121212", fontSize: 11 },
        formatter: (info: any) => {
          if (info.seriesType === "scatter" && Array.isArray(info.value)) {
            return `<strong>Observasi</strong><br/>${info.value[0].toFixed(2)}, ${info.value[1].toFixed(2)}`;
          }
          return info.seriesName;
        },
      },
      xAxis: {
        type: "value",
        name: controlConfounder ? `Residual ${confounderCase.xLabel} (X⊥Z)` : confounderCase.xLabel,
        nameLocation: "middle",
        nameGap: 25,
        axisLabel: { fontSize: 10, color: "#59554E" },
        splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
      },
      yAxis: {
        type: "value",
        name: controlConfounder ? `Residual Y (Y⊥Z)` : confounderCase.yLabel,
        axisLabel: { fontSize: 10, color: "#59554E" },
        splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
      },
      series: [
        {
          name: controlConfounder ? "Titik Bersih (FWL)" : "Data Mentah",
          type: "scatter",
          symbolSize: 10,
          itemStyle: {
            color: controlConfounder ? "#146C43" : "#B45309",
            borderColor: "#FFFFFF",
            borderWidth: 1.5,
          },
          data: pts.map((p) => [p.x, p.y]),
        },
        {
          name: controlConfounder
            ? `Efek Bersih (β₁ = ${fmtSigned(ols.slope)})`
            : `Korelasi Mentah (β₁ = ${fmtSigned(ols.slope)})`,
          type: "line",
          showSymbol: false,
          data: [
            [minX - padX, ols.intercept + ols.slope * (minX - padX)],
            [maxX + padX, ols.intercept + ols.slope * (maxX + padX)],
          ],
          lineStyle: {
            color: controlConfounder ? "#146C43" : "#E3120B",
            width: 2.5,
          },
        },
      ],
    };
  }, [confounderAnalysis, controlConfounder, confounderCase]);

  // Tab 3 ECharts option: Difference-in-Differences trajectories
  const didChartOption = useMemo<echarts.EChartsCoreOption>(() => {
    return {
      ...TERMINAL_CHART_BASE,
      legend: {
        top: 0,
        textStyle: { fontSize: 10, color: "#4A4640" },
      },
      grid: { top: 42, left: 52, right: 24, bottom: 32, containLabel: true },
      tooltip: {
        trigger: "axis",
        backgroundColor: "#FFFFFF",
        borderColor: "#121212",
        borderWidth: 1,
        textStyle: { color: "#121212", fontSize: 11 },
      },
      xAxis: {
        type: "category",
        data: didResult.periods,
        axisLabel: { fontSize: 10, color: "#121212" },
      },
      yAxis: {
        type: "value",
        name: didPreset.unitLabel,
        scale: true,
        axisLabel: { fontSize: 10, color: "#59554E" },
        splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
      },
      series: [
        {
          name: didPreset.treatmentLabel,
          type: "line",
          symbolSize: 8,
          data: didResult.treatmentSeries,
          lineStyle: { color: "#146C43", width: 2.8 },
          itemStyle: { color: "#146C43" },
          markLine: {
            silent: true,
            symbol: "none",
            lineStyle: { color: "#E3120B", type: "dashed", width: 1.5 },
            label: {
              formatter: "Kebijakan Dimulai",
              position: "insideEndTop",
              fontSize: 10,
              color: "#E3120B",
            },
            data: [{ xAxis: 2.5 }],
          },
        },
        {
          name: "Kontrafaktual (Tanpa Kebijakan)",
          type: "line",
          symbolSize: 6,
          data: didResult.counterfactualSeries,
          lineStyle: { color: "#B45309", width: 2, type: "dotted" },
          itemStyle: { color: "#B45309" },
        },
        {
          name: didPreset.controlLabel,
          type: "line",
          symbolSize: 8,
          data: didResult.controlSeries,
          lineStyle: { color: "#006BA2", width: 2.4 },
          itemStyle: { color: "#006BA2" },
        },
      ],
    };
  }, [didResult, didPreset]);

  return (
    <section
      id="econometrics-sandbox"
      className="glass-bento p-5 space-y-5"
      aria-label="Sandbox Ekonometrika dan Korelasi vs Kausalitas"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E6E2DA] pb-4">
        <div className="max-w-2xl">
          <p className="text-[11px] font-medium text-[#59554E]">
            Ekonometrika & Inferensi Kausal · Eksperimen Data Interaktif
          </p>
          <h2 className="mt-1 font-serif text-xl font-bold leading-tight text-[#121212] text-balance">
            Sandbox Ekonometrika & Korelasi vs Kausalitas
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-[#59554E]">
            Uji bagaimana outlier menarik garis regresi OLS, bongkar korelasi palsu akibat variabel
            pengganggu, dan evaluasi dampak kebijakan publik menggunakan Difference-in-Differences.
          </p>
        </div>

        {/* Interactive Tab Selector */}
        <div
          role="tablist"
          aria-label="Mode sandbox ekonometrika"
          className="flex flex-wrap items-center gap-1 rounded-md border border-[#D6D1C7] bg-[#FAF8F5] p-1"
        >
          {[
            { id: "ols" as EcoTab, label: "Regresi OLS", icon: ScatterChart },
            { id: "confounder" as EcoTab, label: "Variabel Pengganggu", icon: GitBranch },
            { id: "did" as EcoTab, label: "Diff-in-Differences", icon: SplitSquareHorizontal },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`flex min-h-[36px] items-center gap-1.5 whitespace-nowrap shrink-0 rounded px-3 py-1.5 text-xs font-medium transition-colors duration-150 ${
                  active
                    ? "bg-[#121212] text-white"
                    : "text-[#59554E] hover:bg-white hover:text-[#121212]"
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {statusNotice && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center justify-between gap-3 rounded-md border border-[#D6D1C7] bg-[#FAF8F5] px-3 py-2 text-xs text-[#121212]"
        >
          <span>{statusNotice}</span>
          <button
            type="button"
            onClick={() => setStatusNotice(null)}
            className="whitespace-nowrap shrink-0 text-[11px] font-medium text-[#59554E] hover:text-[#121212]"
          >
            Tutup
          </button>
        </div>
      )}

      {/* TAB 1: OLS, OUTLIERS & SIMPSON'S PARADOX */}
      {activeTab === "ols" && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-stretch">
            {/* Clickable OLS Canvas */}
            <div className="lg:col-span-8 flex flex-col gap-2">
              <div className="chart-panel px-4 py-3.5">
                <div className="mb-2 flex flex-wrap items-start justify-between gap-2 border-b border-[#EDE9E0] pb-2">
                  <div>
                    <h3 className="font-serif text-[14px] font-bold text-[#121212]">
                      {olsMode === "simpson"
                        ? "Paradoks Simpson: Tren Positif Gabungan vs Negatif per Kelompok"
                        : "Bidang Regresi Linear OLS Interaktif"}
                    </h3>
                    <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-[#59554E]">
                      {olsMode === "simpson" ? (
                        "Bandingkan kemiringan garis putus-putus hitam (agregat) dengan ketiga garis warna kelompok."
                      ) : (
                        <>
                          <MousePointerClick className="h-3.5 w-3.5 text-[#006BA2]" aria-hidden="true" />
                          Klik langsung area kosong pada grafik untuk menambah titik data baru.
                        </>
                      )}
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={handleDownloadOlsPng}
                      title="Unduh grafik PNG"
                      aria-label="Unduh grafik OLS PNG"
                      className="rounded border border-[#D6D1C7] bg-white p-1 text-[#59554E] hover:border-[#006BA2] hover:text-[#006BA2]"
                    >
                      <Download className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
                <div
                  ref={olsChartRef}
                  className={olsMode === "normal" ? "cursor-crosshair" : ""}
                  style={{ height: 350, width: "100%" }}
                />
              </div>
            </div>

            {/* Control Deck */}
            <div className="lg:col-span-4 flex flex-col justify-between gap-4 rounded-md border border-[#E6E2DA] bg-[#FAF8F5] p-4">
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[#121212]">Mode Eksperimen</label>
                  <div className="grid grid-cols-2 gap-1 rounded-md border border-[#D6D1C7] bg-white p-1">
                    <button
                      type="button"
                      onClick={() => setOlsMode("normal")}
                      className={`min-h-[34px] whitespace-nowrap rounded px-2 py-1 text-xs font-medium transition-colors ${
                        olsMode === "normal"
                          ? "bg-[#121212] text-white"
                          : "text-[#59554E] hover:bg-[#FAF8F5] hover:text-[#121212]"
                      }`}
                    >
                      OLS & Outlier
                    </button>
                    <button
                      type="button"
                      onClick={() => setOlsMode("simpson")}
                      className={`min-h-[34px] whitespace-nowrap rounded px-2 py-1 text-xs font-medium transition-colors ${
                        olsMode === "simpson"
                          ? "bg-[#121212] text-white"
                          : "text-[#59554E] hover:bg-[#FAF8F5] hover:text-[#121212]"
                      }`}
                    >
                      Simpson's Paradox
                    </button>
                  </div>
                </div>

                {olsMode === "normal" && (
                  <>
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <label htmlFor="ols-noise-slider" className="font-medium text-[#121212]">
                          Tingkat Sebaran Data (Noise)
                        </label>
                        <span className="font-mono-tabular font-semibold text-[#006BA2]">
                          {noiseScale.toFixed(1)}×
                        </span>
                      </div>
                      <input
                        id="ols-noise-slider"
                        type="range"
                        min={0}
                        max={2.6}
                        step={0.2}
                        value={noiseScale}
                        onChange={(e) => {
                          const next = Number(e.target.value);
                          setNoiseScale(next);
                          setCustomPoints(generateOlsSample(next));
                        }}
                        className="w-full accent-[#006BA2]"
                      />
                    </div>

                    <div className="flex items-center justify-between rounded border border-[#E6E2DA] bg-white px-3 py-2">
                      <span className="text-xs font-medium text-[#121212]">Tampilkan Garis Residual</span>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={showResiduals}
                        onClick={() => setShowResiduals((v) => !v)}
                        className={`rounded px-2.5 py-1 text-[11px] font-medium transition-colors ${
                          showResiduals
                            ? "bg-[#E3120B] text-white"
                            : "border border-[#D6D1C7] bg-[#FAF8F5] text-[#59554E]"
                        }`}
                      >
                        {showResiduals ? "Aktif" : "Nonaktif"}
                      </button>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={handleAddExtremeOutlier}
                        className="inline-flex min-h-[34px] flex-1 items-center justify-center gap-1 whitespace-nowrap rounded bg-[#E3120B] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#b80e08]"
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        Tambah Outlier
                      </button>
                      <button
                        type="button"
                        onClick={handleRemoveLastPoint}
                        disabled={customPoints.length <= 4}
                        className="inline-flex min-h-[34px] items-center justify-center gap-1 whitespace-nowrap rounded border border-[#D6D1C7] bg-white px-2.5 py-1.5 text-xs font-medium text-[#121212] hover:border-[#121212] disabled:opacity-40"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Hapus Akhir
                      </button>
                    </div>
                  </>
                )}

                <div className="rounded border border-[#E6E2DA] bg-white p-3 space-y-1.5">
                  <div className="text-[11px] font-semibold text-[#121212]">Interpretasi Cepat</div>
                  <p className="text-[11px] leading-relaxed text-[#3F3D39]">
                    {olsMode === "simpson" && simpsonGroupOls
                      ? `Jika data digabung, garis regresi terlihat positif (${fmtSigned(olsResult.slope)}). Namun di dalam tiap kelompok, trennya justru negatif (A: ${fmtSigned(simpsonGroupOls.A.slope)}, B: ${fmtSigned(simpsonGroupOls.B.slope)}, C: ${fmtSigned(simpsonGroupOls.C.slope)})—inilah jebakan Paradoks Simpson.`
                      : `Setiap kenaikan 1 unit X berkaitan dengan perubahan ${fmtSigned(olsResult.slope)} unit Y. Nilai R² sebesar ${(olsResult.rSquared * 100).toFixed(1)}% berarti variasi X menjelaskan porsi tersebut dari variasi Y.`}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-[#E6E2DA] pt-3">
                <button
                  type="button"
                  onClick={() => handleResetOls(1.0)}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-[#59554E] hover:text-[#121212]"
                >
                  <RotateCcw className="h-3 w-3" aria-hidden="true" />
                  Reset Titik
                </button>
                <button
                  type="button"
                  onClick={() => setShowFormulas((v) => !v)}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-[#006BA2] hover:underline"
                >
                  {showFormulas ? "Sembunyikan Rumus" : "Lihat Rincian Rumus"}
                  {showFormulas ? (
                    <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <KpiCard
              title="Kemiringan (β₁)"
              value={fmtSigned(olsResult.slope)}
              deltaText={`Intersep ${olsResult.intercept.toFixed(1)}`}
              deltaTone={olsResult.slope >= 0 ? "positive" : "negative"}
              meta={[`n = ${olsResult.n} observasi`]}
            />
            <KpiCard
              title="Koefisien Determinasi (R²)"
              value={`${(olsResult.rSquared * 100).toFixed(1)}%`}
              deltaText={`r = ${fmtSigned(olsResult.r)}`}
              deltaTone={olsResult.rSquared >= 0.7 ? "positive" : "warning"}
              meta={["Seberapa dekat titik ke garis"]}
            />
            <KpiCard
              title="Galat Standar (SE)"
              value={olsResult.seSlope.toFixed(3)}
              deltaText={`t-stat ${fmtSigned(olsResult.tStat, 1)}`}
              deltaTone={Math.abs(olsResult.tStat) >= 2 ? "positive" : "neutral"}
              meta={["Signifikan bila |t| > 2"]}
            />
            <KpiCard
              title="Jumlah Kuadrat Error (SSE)"
              value={olsResult.sse.toFixed(1)}
              deltaTone="neutral"
              meta={["Meminimumkan nilai ini adalah prinsip OLS"]}
            />
          </div>

          {showFormulas && (
            <div className="rounded-md border border-[#D6D1C7] bg-[#FAF8F5] p-4 space-y-2">
              <h3 className="font-serif text-sm font-bold text-[#121212]">
                Persamaan Estimasi Kuadrat Terkecil (OLS)
              </h3>
              <div className="grid grid-cols-1 gap-3 font-mono-tabular text-xs md:grid-cols-3">
                <div className="rounded border border-[#E6E2DA] bg-white p-2.5">
                  <div className="text-[10px] text-[#59554E]">Persamaan Garis</div>
                  <div className="mt-1 font-semibold text-[#121212]">
                    Ŷ = {olsResult.intercept.toFixed(2)} {olsResult.slope >= 0 ? "+" : "−"}{" "}
                    {Math.abs(olsResult.slope).toFixed(3)}·X
                  </div>
                </div>
                <div className="rounded border border-[#E6E2DA] bg-white p-2.5">
                  <div className="text-[10px] text-[#59554E]">Rumus Kemiringan</div>
                  <div className="mt-1 font-semibold text-[#006BA2]">
                    β̂₁ = Σ(xᵢ−x̄)(yᵢ−ȳ) / Σ(xᵢ−x̄)²
                  </div>
                </div>
                <div className="rounded border border-[#E6E2DA] bg-white p-2.5">
                  <div className="text-[10px] text-[#59554E]">Rumus R²</div>
                  <div className="mt-1 font-semibold text-[#146C43]">
                    R² = 1 − (SSE / SST) = {olsResult.rSquared.toFixed(3)}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: CONFOUNDERS & SPURIOUS CORRELATION (FWL) */}
      {activeTab === "confounder" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-medium text-[#59554E]">Pilih kasus:</span>
            {CONFOUNDER_CASES.map((c) => {
              const active = c.id === selectedConfounderId;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    setSelectedConfounderId(c.id);
                    setControlConfounder(false);
                  }}
                  className={`whitespace-nowrap shrink-0 rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                    active
                      ? "border-[#B45309] bg-[#B45309] text-white"
                      : "border-[#D6D1C7] bg-white text-[#3F3D39] hover:border-[#121212]"
                  }`}
                >
                  {c.shortLabel}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-stretch">
            <div className="lg:col-span-8">
              <ChartContainer
                title={confounderCase.title}
                subtitle={
                  controlConfounder
                    ? `Setelah mengontrol ${confounderCase.zLabel} (Residualisasi Frisch–Waugh–Lovell)`
                    : `Tampilan mentah sebelum mengontrol ${confounderCase.zLabel}`
                }
                option={confounderChartOption}
                height={350}
              />
            </div>

            <div className="lg:col-span-4 flex flex-col justify-between gap-4 rounded-md border border-[#E6E2DA] bg-[#FAF8F5] p-4">
              <div className="space-y-4">
                <p className="text-xs leading-relaxed text-[#3F3D39]">
                  {confounderCase.descriptionId}
                </p>

                {/* Crisp Causal DAG SVG */}
                <div className="rounded border border-[#E6E2DA] bg-white p-3">
                  <div className="mb-1 text-[10px] font-semibold text-[#59554E]">
                    Diagram Kausal (DAG)
                  </div>
                  <svg
                    viewBox="0 0 260 110"
                    className="h-24 w-full"
                    role="img"
                    aria-label={`Variabel pengganggu ${confounderCase.zLabel} memengaruhi X dan Y`}
                  >
                    <defs>
                      <marker
                        id="arrow-amber"
                        markerWidth="8"
                        markerHeight="8"
                        refX="7"
                        refY="4"
                        orient="auto"
                      >
                        <path d="M0,0 L8,4 L0,8 Z" fill="#B45309" />
                      </marker>
                      <marker
                        id="arrow-muted"
                        markerWidth="8"
                        markerHeight="8"
                        refX="7"
                        refY="4"
                        orient="auto"
                      >
                        <path d="M0,0 L8,4 L0,8 Z" fill="#59554E" />
                      </marker>
                    </defs>
                    <rect x="85" y="6" width="90" height="28" rx="4" fill="#FEF3C7" stroke="#B45309" />
                    <text x="130" y="24" textAnchor="middle" fontSize="10" fontWeight="600" fill="#92400E">
                      Pengganggu (Z)
                    </text>

                    <rect x="12" y="72" width="76" height="28" rx="4" fill="#EFF6FF" stroke="#006BA2" />
                    <text x="50" y="90" textAnchor="middle" fontSize="10" fontWeight="600" fill="#006BA2">
                      Faktor X
                    </text>

                    <rect x="172" y="72" width="76" height="28" rx="4" fill="#ECFDF5" stroke="#146C43" />
                    <text x="210" y="90" textAnchor="middle" fontSize="10" fontWeight="600" fill="#146C43">
                      Hasil Y
                    </text>

                    <line x1="112" y1="34" x2="62" y2="70" stroke="#B45309" strokeWidth="1.6" markerEnd="url(#arrow-amber)" />
                    <line x1="148" y1="34" x2="198" y2="70" stroke="#B45309" strokeWidth="1.6" markerEnd="url(#arrow-amber)" />
                    <line x1="88" y1="86" x2="170" y2="86" stroke="#59554E" strokeWidth="1.4" strokeDasharray="4 3" markerEnd="url(#arrow-muted)" />
                    <text x="130" y="80" textAnchor="middle" fontSize="9" fill="#59554E">
                      {controlConfounder ? "Efek bersih?" : "Semu?"}
                    </text>
                  </svg>
                </div>

                {/* Main Toggle Button */}
                <button
                  type="button"
                  onClick={() => setControlConfounder((v) => !v)}
                  className={`min-h-[40px] w-full rounded px-4 py-2 text-xs font-semibold transition-colors ${
                    controlConfounder
                      ? "bg-[#146C43] text-white hover:bg-[#0f5233]"
                      : "bg-[#121212] text-white hover:bg-[#333333]"
                  }`}
                >
                  {controlConfounder
                    ? "Kembali ke Data Mentah (Y ~ X)"
                    : `Kontrol ${confounderCase.zLabel} (FWL)`}
                </button>
              </div>

              <div className="rounded border border-[#E6E2DA] bg-white p-3 space-y-1">
                <div className="text-[11px] font-semibold text-[#121212]">Temuan Utama</div>
                <p className="text-[11px] leading-relaxed text-[#3F3D39]">
                  {controlConfounder ? confounderCase.takeawayId : confounderAnalysis.narrativeId}
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <KpiCard
              title="Kemiringan Mentah"
              value={fmtSigned(confounderAnalysis.rawOls.slope)}
              deltaText={`R² ${(confounderAnalysis.rawOls.rSquared * 100).toFixed(0)}%`}
              deltaTone="warning"
              meta={["Bias akibat tidak mengontrol Z"]}
            />
            <KpiCard
              title="Kemiringan Terkontrol (FWL)"
              value={fmtSigned(confounderAnalysis.controlledOls.slope)}
              deltaText={`R² ${(confounderAnalysis.controlledOls.rSquared * 100).toFixed(0)}%`}
              deltaTone="positive"
              meta={["Setelah pengaruh Z dikeluarkan"]}
            />
            <KpiCard
              title="Korelasi Z dengan X"
              value={fmtSigned(confounderAnalysis.xZCorr)}
              deltaTone="neutral"
              meta={[confounderCase.zLabel]}
            />
            <KpiCard
              title="Korelasi Z dengan Y"
              value={fmtSigned(confounderAnalysis.yZCorr)}
              deltaTone="neutral"
              meta={[confounderCase.yLabel]}
            />
          </div>
        </div>
      )}

      {/* TAB 3: DIFFERENCE-IN-DIFFERENCES (DiD) */}
      {activeTab === "did" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-medium text-[#59554E]">Studi kebijakan:</span>
            {DID_PRESETS.map((preset) => {
              const active = preset.id === selectedDidId;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    setSelectedDidId(preset.id);
                    setTrueEffect(preset.defaultTrueEffect);
                    setParallelViolation(preset.defaultParallelViolation);
                  }}
                  className={`whitespace-nowrap shrink-0 rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                    active
                      ? "border-[#146C43] bg-[#146C43] text-white"
                      : "border-[#D6D1C7] bg-white text-[#3F3D39] hover:border-[#121212]"
                  }`}
                >
                  {preset.shortLabel}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-stretch">
            <div className="lg:col-span-8">
              <ChartContainer
                title={didPreset.title}
                subtitle={`${didPreset.descriptionId}`}
                option={didChartOption}
                height={355}
              />
            </div>

            <div className="lg:col-span-4 flex flex-col justify-between gap-4 rounded-md border border-[#E6E2DA] bg-[#FAF8F5] p-4">
              <div className="space-y-4">
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <label htmlFor="did-effect-slider" className="font-medium text-[#121212]">
                      Efek Kausal Asli Kebijakan
                    </label>
                    <span className="font-mono-tabular font-semibold text-[#146C43]">
                      {fmtSigned(trueEffect, 0)}
                    </span>
                  </div>
                  <input
                    id="did-effect-slider"
                    type="range"
                    min={-15}
                    max={30}
                    step={1}
                    value={trueEffect}
                    onChange={(e) => setTrueEffect(Number(e.target.value))}
                    className="w-full accent-[#146C43]"
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <label htmlFor="did-violation-slider" className="font-medium text-[#121212]">
                      Pelanggaran Tren Paralel
                    </label>
                    <span className="font-mono-tabular font-semibold text-[#E3120B]">
                      {fmtSigned(parallelViolation, 1)} / periode
                    </span>
                  </div>
                  <input
                    id="did-violation-slider"
                    type="range"
                    min={-6}
                    max={6}
                    step={0.5}
                    value={parallelViolation}
                    onChange={(e) => setParallelViolation(Number(e.target.value))}
                    className="w-full accent-[#E3120B]"
                  />
                  <div className="flex justify-between font-mono-tabular text-[10px] text-[#59554E]">
                    <span>−6 (Bias turun)</span>
                    <span>0 (Ideal)</span>
                    <span>+6 (Bias naik)</span>
                  </div>
                </div>

                <div className="rounded border border-[#E6E2DA] bg-white p-3 space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] font-semibold text-[#121212]">
                    <span>Diagnostik Estimasi</span>
                    <span
                      className={`font-mono-tabular ${
                        didResult.isParallelSatisfied ? "text-[#146C43]" : "text-[#E3120B]"
                      }`}
                    >
                      {didResult.isParallelSatisfied ? "Akurat" : "Bias Tren"}
                    </span>
                  </div>
                  <p className="text-[11px] leading-relaxed text-[#3F3D39]">
                    {didResult.narrativeId}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-[#E6E2DA] pt-3">
                <button
                  type="button"
                  onClick={() => {
                    setTrueEffect(didPreset.defaultTrueEffect);
                    setParallelViolation(0);
                  }}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-[#59554E] hover:text-[#121212]"
                >
                  <RotateCcw className="h-3 w-3" aria-hidden="true" />
                  Uji Tren Paralel Ideal
                </button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <KpiCard
              title="Perubahan Perlakuan (ΔT)"
              value={fmtSigned(didResult.treatmentDiff, 1)}
              deltaTone="positive"
              meta={[`${didResult.treatmentPre} → ${didResult.treatmentPost}`]}
            />
            <KpiCard
              title="Perubahan Kontrol (ΔC)"
              value={fmtSigned(didResult.controlDiff, 1)}
              deltaTone="neutral"
              meta={[`${didResult.controlPre} → ${didResult.controlPost}`]}
            />
            <KpiCard
              title="Estimasi DiD (ΔT − ΔC)"
              value={fmtSigned(didResult.estimatedDid, 1)}
              deltaText={`Asli: ${fmtSigned(didResult.trueCausalEffect, 1)}`}
              deltaTone={didResult.isParallelSatisfied ? "positive" : "warning"}
              meta={["Rumus selisih ganda 2×2"]}
            />
            <KpiCard
              title="Bias Tren Paralel"
              value={fmtSigned(didResult.trendBias, 1)}
              deltaTone={Math.abs(didResult.trendBias) < 0.2 ? "positive" : "negative"}
              meta={[didResult.isParallelSatisfied ? "Tidak bias" : "Waspada tren awal beda"]}
            />
          </div>
        </div>
      )}
    </section>
  );
}
