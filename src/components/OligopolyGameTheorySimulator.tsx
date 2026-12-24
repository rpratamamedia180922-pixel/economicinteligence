import { useEffect, useMemo, useState } from "react";
import * as echarts from "echarts";
import {
  CheckCircle2,
  Pause,
  Play,
  RotateCcw,
  Sliders,
  StepForward,
} from "lucide-react";
import { ChartContainer, TERMINAL_CHART_BASE } from "./ChartContainer";
import { OligopolyMatrixPanel } from "./OligopolyMatrixPanel";
import { OligopolyWalkthroughPanel } from "./OligopolyWalkthroughPanel";
import { KpiCard } from "./UiPrimitives";
import {
  bertrandBR1,
  bertrandBR2,
  buildCournotIsoprofitFirm1,
  computeBestResponsePath,
  computeCartelStability,
  computeNFirmCournotSeries,
  cournotBR1,
  cournotBR2,
  evaluatePriceProfile,
  evaluateQuantityProfile,
  OLIGOPOLY_PRESETS,
  OligopolyParams,
  solveAllRegimes,
} from "../engines/oligopolyGameEngine";

type SimTab = "reaction" | "matrix" | "welfare" | "walkthrough";

const DEFAULT_PRESET = OLIGOPOLY_PRESETS[0];

export function OligopolyGameTheorySimulator() {
  const [activeTab, setActiveTab] = useState<SimTab>("reaction");
  const [mode, setMode] = useState<"cournot" | "bertrand">("cournot");
  const [params, setParams] = useState<OligopolyParams>({ ...DEFAULT_PRESET.params });
  const [activePresetId, setActivePresetId] = useState<string>(DEFAULT_PRESET.id);
  const [showIsoprofit, setShowIsoprofit] = useState<boolean>(true);
  const [showStackelbergAndCartel, setShowStackelbergAndCartel] = useState<boolean>(true);

  // Manual strategy probe (q1, q2 in Cournot or p1, p2 in Bertrand)
  const [manual1, setManual1] = useState<number>(12);
  const [manual2, setManual2] = useState<number>(48);

  // Iterated best-response cobweb animation
  const [cobwebVisibleSteps, setCobwebVisibleSteps] = useState<number>(0);
  const [isPlayingCobweb, setIsPlayingCobweb] = useState<boolean>(false);

  const regimes = useMemo(() => solveAllRegimes(params), [params]);
  const stability = useMemo(
    () => computeCartelStability(mode, params),
    [mode, params]
  );
  const nFirmRows = useMemo(
    () => computeNFirmCournotSeries(params, 20),
    [params]
  );

  const activeOutcome = mode === "cournot" ? regimes.cournot : regimes.bertrand;

  // Axis bounds adapted cleanly to parameters
  const qAxisMax = useMemo(() => {
    const raw = (params.demandInterceptA - Math.min(params.marginalCost1, params.marginalCost2)) / params.demandSlopeB;
    return Math.max(20, Math.ceil((raw * 1.05) / 10) * 10);
  }, [params]);

  const pAxisMin = useMemo(
    () => Math.max(0, Math.floor(Math.min(params.marginalCost1, params.marginalCost2) * 0.7)),
    [params]
  );

  const pAxisMax = useMemo(
    () => Math.max(pAxisMin + 20, Math.ceil((params.demandInterceptA * 1.02) / 10) * 10),
    [params, pAxisMin]
  );

  // Reset cobweb when mode or parameters change
  useEffect(() => {
    setIsPlayingCobweb(false);
    setCobwebVisibleSteps(0);
  }, [mode, params.demandInterceptA, params.demandSlopeB, params.marginalCost1, params.marginalCost2, params.substitutability]);

  const handleSwitchMode = (nextMode: "cournot" | "bertrand") => {
    setMode(nextMode);
    setIsPlayingCobweb(false);
    setCobwebVisibleSteps(0);
    if (nextMode === "cournot") {
      setManual1(Math.round(qAxisMax * 0.15));
      setManual2(Math.round(qAxisMax * 0.6));
    } else {
      const span = pAxisMax - pAxisMin;
      setManual1(Math.round(pAxisMin + span * 0.25));
      setManual2(Math.round(pAxisMin + span * 0.75));
    }
  };

  const handleApplyPreset = (presetId: string) => {
    const found = OLIGOPOLY_PRESETS.find((p) => p.id === presetId);
    if (!found) return;
    setActivePresetId(found.id);
    setParams({ ...found.params });
    setMode(found.recommendedMode);
    setIsPlayingCobweb(false);
    setCobwebVisibleSteps(0);
    const maxQ = Math.max(
      20,
      Math.ceil(((found.params.demandInterceptA - Math.min(found.params.marginalCost1, found.params.marginalCost2)) / found.params.demandSlopeB) / 10) * 10
    );
    if (found.recommendedMode === "cournot") {
      setManual1(Math.round(maxQ * 0.15));
      setManual2(Math.round(maxQ * 0.58));
    } else {
      const pMin = Math.max(0, Math.floor(Math.min(found.params.marginalCost1, found.params.marginalCost2) * 0.7));
      const pMax = found.params.demandInterceptA;
      setManual1(Math.round(pMin + (pMax - pMin) * 0.25));
      setManual2(Math.round(pMin + (pMax - pMin) * 0.72));
    }
  };

  const updateParam = <K extends keyof OligopolyParams>(key: K, value: number) => {
    setActivePresetId("custom");
    setParams((prev) => ({ ...prev, [key]: value }));
  };

  // Manual probe evaluation & deviation incentive
  const manualEvaluation = useMemo(() => {
    if (mode === "cournot") {
      const clamped1 = Math.min(qAxisMax, Math.max(0, manual1));
      const clamped2 = Math.min(qAxisMax, Math.max(0, manual2));
      const current = evaluateQuantityProfile(clamped1, clamped2, params, "cournot", "Profil Manual");
      const br1 = cournotBR1(clamped2, params);
      const br2 = cournotBR2(clamped1, params);
      const br1Out = evaluateQuantityProfile(br1, clamped2, params, "cournot", "BR1");
      const br2Out = evaluateQuantityProfile(clamped1, br2, params, "cournot", "BR2");
      return {
        x: clamped1,
        y: clamped2,
        current,
        br1,
        br2,
        gain1: Math.max(0, br1Out.profit1 - current.profit1),
        gain2: Math.max(0, br2Out.profit2 - current.profit2),
        isBR1: Math.abs(clamped1 - br1) < 0.75,
        isBR2: Math.abs(clamped2 - br2) < 0.75,
      };
    }

    const clamped1 = Math.min(pAxisMax, Math.max(pAxisMin, manual1));
    const clamped2 = Math.min(pAxisMax, Math.max(pAxisMin, manual2));
    const current = evaluatePriceProfile(clamped1, clamped2, params, "bertrand", "Profil Manual");
    const br1 = bertrandBR1(clamped2, params);
    const br2 = bertrandBR2(clamped1, params);
    const br1Out = evaluatePriceProfile(br1, clamped2, params);
    const br2Out = evaluatePriceProfile(clamped1, br2, params);
    return {
      x: clamped1,
      y: clamped2,
      current,
      br1,
      br2,
      gain1: Math.max(0, br1Out.profit1 - current.profit1),
      gain2: Math.max(0, br2Out.profit2 - current.profit2),
      isBR1: Math.abs(clamped1 - br1) < 0.75,
      isBR2: Math.abs(clamped2 - br2) < 0.75,
    };
  }, [mode, manual1, manual2, params, qAxisMax, pAxisMin, pAxisMax]);

  const cobwebPath = useMemo(
    () => computeBestResponsePath(mode, manualEvaluation.x, manualEvaluation.y, params, 12),
    [mode, manualEvaluation.x, manualEvaluation.y, params]
  );

  // Playback timer for Iterated Best Response cobweb
  useEffect(() => {
    if (!isPlayingCobweb) return;
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      setCobwebVisibleSteps(cobwebPath.length);
      setIsPlayingCobweb(false);
      return;
    }
    const timer = window.setInterval(() => {
      setCobwebVisibleSteps((prev) => {
        if (prev >= cobwebPath.length) {
          setIsPlayingCobweb(false);
          return cobwebPath.length;
        }
        return prev + 1;
      });
    }, 520);
    return () => window.clearInterval(timer);
  }, [isPlayingCobweb, cobwebPath.length]);

  const visibleCobwebCoords = useMemo(
    () => cobwebPath.slice(0, cobwebVisibleSteps).map((s) => [s.x, s.y]),
    [cobwebPath, cobwebVisibleSteps]
  );

  // Primary Reaction Functions & Isoprofit ECharts Option
  const reactionChartOption = useMemo<echarts.EChartsCoreOption>(() => {
    if (mode === "cournot") {
      const steps = 60;
      const qGrid = Array.from({ length: steps + 1 }, (_, i) => (qAxisMax * i) / steps);

      // BR1(q2) plotted as [q1, q2]
      const br1Line = qGrid.map((q2) => [Number(cournotBR1(q2, params).toFixed(2)), Number(q2.toFixed(2))]);
      // BR2(q1) plotted as [q1, q2]
      const br2Line = qGrid.map((q1) => [Number(q1.toFixed(2)), Number(cournotBR2(q1, params).toFixed(2))]);

      const series: any[] = [
        {
          name: "BR₁(q₂) — Reaksi Perusahaan 1",
          type: "line",
          data: br1Line,
          showSymbol: false,
          lineStyle: { width: 3, color: "#E3120B" },
          itemStyle: { color: "#E3120B" },
        },
        {
          name: "BR₂(q₁) — Reaksi Perusahaan 2",
          type: "line",
          data: br2Line,
          showSymbol: false,
          lineStyle: { width: 3, color: "#006BA2" },
          itemStyle: { color: "#006BA2" },
        },
      ];

      // Isoprofit contours for Firm 1 (operating profit = ps1)
      if (showIsoprofit && params.substitutability > 0.01) {
        const cournotOp1 = regimes.cournot.profit1 + params.fixedCost1;
        const stackOp1 = regimes.stackelberg.profit1 + params.fixedCost1;
        const cContour = buildCournotIsoprofitFirm1(cournotOp1, params, qGrid);
        const sContour = buildCournotIsoprofitFirm1(stackOp1, params, qGrid);

        series.push({
          name: `Isoprofit π₁ Cournot (${Math.round(regimes.cournot.profit1)})`,
          type: "line",
          data: qGrid.map((q1, idx) => (cContour[idx] !== null ? [Number(q1.toFixed(2)), cContour[idx]] : [Number(q1.toFixed(2)), null])),
          showSymbol: false,
          connectNulls: false,
          lineStyle: { width: 1.5, color: "#E3120B", type: "dashed", opacity: 0.65 },
          itemStyle: { color: "#E3120B" },
        });
        if (Math.abs(stackOp1 - cournotOp1) > 10) {
          series.push({
            name: `Isoprofit π₁ Stackelberg (${Math.round(regimes.stackelberg.profit1)})`,
            type: "line",
            data: qGrid.map((q1, idx) => (sContour[idx] !== null ? [Number(q1.toFixed(2)), sContour[idx]] : [Number(q1.toFixed(2)), null])),
            showSymbol: false,
            connectNulls: false,
            lineStyle: { width: 1.5, color: "#B45309", type: "dotted", opacity: 0.85 },
            itemStyle: { color: "#B45309" },
          });
        }
      }

      if (visibleCobwebCoords.length > 0) {
        series.push({
          name: "Jalur Best-Response (Cobweb)",
          type: "line",
          data: visibleCobwebCoords,
          symbol: "circle",
          symbolSize: 7,
          lineStyle: { width: 2.2, color: "#121212" },
          itemStyle: { color: "#121212", borderColor: "#FFFFFF", borderWidth: 1.5 },
        });
      }

      // Equilibrium scatter markers
      const markerData: any[] = [
        {
          name: "Cournot–Nash (E*)",
          value: [Number(regimes.cournot.q1.toFixed(2)), Number(regimes.cournot.q2.toFixed(2))],
          itemStyle: { color: "#146C43", borderColor: "#FFFFFF", borderWidth: 2 },
          label: { show: true, position: "top", formatter: `E* Cournot (${regimes.cournot.q1.toFixed(1)}, ${regimes.cournot.q2.toFixed(1)})`, color: "#146C43", fontWeight: 700, fontSize: 10 },
        },
        {
          name: "Titik Manual",
          value: [Number(manualEvaluation.x.toFixed(2)), Number(manualEvaluation.y.toFixed(2))],
          symbol: "diamond",
          symbolSize: 13,
          itemStyle: { color: "#121212", borderColor: "#FFFFFF", borderWidth: 1.5 },
          label: { show: true, position: "right", formatter: `Manual (${manualEvaluation.x.toFixed(0)}, ${manualEvaluation.y.toFixed(0)})`, color: "#121212", fontSize: 10, fontWeight: 600 },
        },
      ];

      if (showStackelbergAndCartel) {
        markerData.push(
          {
            name: "Stackelberg",
            value: [Number(regimes.stackelberg.q1.toFixed(2)), Number(regimes.stackelberg.q2.toFixed(2))],
            itemStyle: { color: "#B45309", borderColor: "#FFFFFF", borderWidth: 2 },
            label: { show: true, position: "bottom", formatter: `Stackelberg`, color: "#B45309", fontWeight: 700, fontSize: 10 },
          },
          {
            name: "Kartel / Kolusi",
            value: [Number(regimes.cartel.q1.toFixed(2)), Number(regimes.cartel.q2.toFixed(2))],
            itemStyle: { color: "#7C3AED", borderColor: "#FFFFFF", borderWidth: 2 },
            label: { show: true, position: "left", formatter: `Kartel`, color: "#7C3AED", fontWeight: 700, fontSize: 10 },
          }
        );
      }

      series.push({
        name: "Titik Ekuilibrium",
        type: "scatter",
        symbolSize: 14,
        data: markerData,
        z: 10,
        markLine: {
          silent: true,
          symbol: "none",
          lineStyle: { type: "dashed", color: "#146C43", width: 1.2 },
          data: [
            { xAxis: regimes.cournot.q1, label: { show: false } },
            { yAxis: regimes.cournot.q2, label: { show: false } },
          ],
        },
      });

      return {
        ...TERMINAL_CHART_BASE,
        tooltip: {
          ...TERMINAL_CHART_BASE.tooltip,
          trigger: "item",
          formatter: (p: any) => {
            if (Array.isArray(p.value)) {
              return `<strong>${p.seriesName}</strong><br/>q₁: <b>${p.value[0]}</b> · q₂: <b>${p.value[1]}</b>`;
            }
            return p.name;
          },
        },
        legend: { top: 0, textStyle: { fontSize: 10, color: "#4A4640" } },
        grid: { top: 44, left: 52, right: 28, bottom: 38, containLabel: true },
        xAxis: {
          type: "value",
          name: "Kuantitas Perusahaan 1 (q₁)",
          nameLocation: "middle",
          nameGap: 26,
          min: 0,
          max: qAxisMax,
          splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
        },
        yAxis: {
          type: "value",
          name: "Kuantitas Perusahaan 2 (q₂)",
          min: 0,
          max: qAxisMax,
          splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
        },
        series,
      };
    }

    // Bertrand Price Reaction Space
    const steps = 60;
    const pGrid = Array.from(
      { length: steps + 1 },
      (_, i) => pAxisMin + ((pAxisMax - pAxisMin) * i) / steps
    );

    const br1Line = pGrid.map((p2) => [Number(bertrandBR1(p2, params).toFixed(2)), Number(p2.toFixed(2))]);
    const br2Line = pGrid.map((p1) => [Number(p1.toFixed(2)), Number(bertrandBR2(p1, params).toFixed(2))]);
    const diagLine = [
      [pAxisMin, pAxisMin],
      [pAxisMax, pAxisMax],
    ];

    const series: any[] = [
      {
        name: "BR₁(p₂) — Reaksi Harga P1",
        type: "line",
        data: br1Line,
        showSymbol: false,
        lineStyle: { width: 3, color: "#E3120B" },
        itemStyle: { color: "#E3120B" },
      },
      {
        name: "BR₂(p₁) — Reaksi Harga P2",
        type: "line",
        data: br2Line,
        showSymbol: false,
        lineStyle: { width: 3, color: "#006BA2" },
        itemStyle: { color: "#006BA2" },
      },
      {
        name: "Garis Simetri (p₁ = p₂)",
        type: "line",
        data: diagLine,
        showSymbol: false,
        lineStyle: { width: 1.2, color: "#A8A29E", type: "dotted" },
        itemStyle: { color: "#A8A29E" },
      },
    ];

    if (visibleCobwebCoords.length > 0) {
      series.push({
        name: "Jalur Perang Harga (Cobweb)",
        type: "line",
        data: visibleCobwebCoords,
        symbol: "circle",
        symbolSize: 7,
        lineStyle: { width: 2.2, color: "#121212" },
        itemStyle: { color: "#121212", borderColor: "#FFFFFF", borderWidth: 1.5 },
      });
    }

    const markerData: any[] = [
      {
        name: "Bertrand–Nash (E*)",
        value: [Number(regimes.bertrand.p1.toFixed(2)), Number(regimes.bertrand.p2.toFixed(2))],
        itemStyle: { color: "#146C43", borderColor: "#FFFFFF", borderWidth: 2 },
        label: { show: true, position: "top", formatter: `E* Bertrand (${regimes.bertrand.p1.toFixed(1)}, ${regimes.bertrand.p2.toFixed(1)})`, color: "#146C43", fontWeight: 700, fontSize: 10 },
      },
      {
        name: "Titik Manual",
        value: [Number(manualEvaluation.x.toFixed(2)), Number(manualEvaluation.y.toFixed(2))],
        symbol: "diamond",
        symbolSize: 13,
        itemStyle: { color: "#121212", borderColor: "#FFFFFF", borderWidth: 1.5 },
        label: { show: true, position: "right", formatter: `Manual (${manualEvaluation.x.toFixed(0)}, ${manualEvaluation.y.toFixed(0)})`, color: "#121212", fontSize: 10, fontWeight: 600 },
      },
    ];

    if (showStackelbergAndCartel) {
      markerData.push({
        name: "Harga Kartel",
        value: [Number(regimes.cartel.p1.toFixed(2)), Number(regimes.cartel.p2.toFixed(2))],
        itemStyle: { color: "#7C3AED", borderColor: "#FFFFFF", borderWidth: 2 },
        label: { show: true, position: "left", formatter: `Kartel`, color: "#7C3AED", fontWeight: 700, fontSize: 10 },
      });
    }

    series.push({
      name: "Titik Ekuilibrium",
      type: "scatter",
      symbolSize: 14,
      data: markerData,
      z: 10,
    });

    return {
      ...TERMINAL_CHART_BASE,
      tooltip: {
        ...TERMINAL_CHART_BASE.tooltip,
        trigger: "item",
        formatter: (p: any) => {
          if (Array.isArray(p.value)) {
            return `<strong>${p.seriesName}</strong><br/>p₁: <b>${p.value[0]}</b> · p₂: <b>${p.value[1]}</b>`;
          }
          return p.name;
        },
      },
      legend: { top: 0, textStyle: { fontSize: 10, color: "#4A4640" } },
      grid: { top: 44, left: 52, right: 28, bottom: 38, containLabel: true },
      xAxis: {
        type: "value",
        name: "Harga Perusahaan 1 (p₁)",
        nameLocation: "middle",
        nameGap: 26,
        min: pAxisMin,
        max: pAxisMax,
        splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
      },
      yAxis: {
        type: "value",
        name: "Harga Perusahaan 2 (p₂)",
        min: pAxisMin,
        max: pAxisMax,
        splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
      },
      series,
    };
  }, [
    mode,
    params,
    regimes,
    qAxisMax,
    pAxisMin,
    pAxisMax,
    showIsoprofit,
    showStackelbergAndCartel,
    visibleCobwebCoords,
    manualEvaluation.x,
    manualEvaluation.y,
  ]);

  // Welfare Decomposition Stacked Bar Chart (Tab 3)
  const welfareChartOption = useMemo<echarts.EChartsCoreOption>(
    () => ({
      ...TERMINAL_CHART_BASE,
      legend: { top: 0, textStyle: { fontSize: 10, color: "#4A4640" } },
      grid: { top: 40, left: 54, right: 24, bottom: 28, containLabel: true },
      xAxis: {
        type: "category",
        data: regimes.list.map((r) => r.label.replace(" (P1 Pemimpin)", "")),
        axisLabel: { fontSize: 10, color: "#3F3D39" },
      },
      yAxis: {
        type: "value",
        name: "Surplus / Nilai",
        splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
      },
      series: [
        {
          name: "Surplus Konsumen (CS)",
          type: "bar",
          stack: "welfare",
          data: regimes.list.map((r) => Number(r.consumerSurplus.toFixed(1))),
          itemStyle: { color: "#006BA2" },
        },
        {
          name: "Surplus Produsen (PS)",
          type: "bar",
          stack: "welfare",
          data: regimes.list.map((r) => Number(r.producerSurplus.toFixed(1))),
          itemStyle: { color: "#146C43" },
        },
        {
          name: "Deadweight Loss (DWL)",
          type: "bar",
          stack: "welfare",
          data: regimes.list.map((r) => Number(r.deadweightLoss.toFixed(1))),
          itemStyle: { color: "#E3120B" },
        },
      ],
    }),
    [regimes.list]
  );

  // N-Firm Symmetric Cournot Convergence Chart (Tab 3)
  const nFirmChartOption = useMemo<echarts.EChartsCoreOption>(() => {
    const selectedN = Math.max(1, Math.min(20, Math.round(params.firmCountN)));
    const avgMC = (params.marginalCost1 + params.marginalCost2) / 2;
    return {
      ...TERMINAL_CHART_BASE,
      legend: { top: 0, textStyle: { fontSize: 10, color: "#4A4640" } },
      grid: { top: 42, left: 50, right: 54, bottom: 32, containLabel: true },
      xAxis: {
        type: "category",
        name: "Jumlah Perusahaan (N)",
        nameLocation: "middle",
        nameGap: 22,
        data: nFirmRows.map((r) => `N=${r.n}`),
        axisLabel: { fontSize: 10, color: "#59554E" },
      },
      yAxis: [
        {
          type: "value",
          name: "Harga P(N) & Output Q(N)",
          splitLine: { lineStyle: { color: "#EDE9E0", type: "dashed" } },
        },
        {
          type: "value",
          name: "Indeks Lerner (%)",
          min: 0,
          max: 100,
          splitLine: { show: false },
          axisLabel: { formatter: "{value}%" },
        },
      ],
      series: [
        {
          name: "Harga Ekuilibrium P(N)",
          type: "line",
          smooth: true,
          data: nFirmRows.map((r) => r.price),
          lineStyle: { width: 3, color: "#E3120B" },
          itemStyle: { color: "#E3120B" },
          markLine: {
            silent: true,
            symbol: "none",
            lineStyle: { type: "dashed", color: "#146C43", width: 1.2 },
            data: [
              {
                yAxis: Number(avgMC.toFixed(1)),
                label: { formatter: `P = MC (${avgMC.toFixed(1)})`, position: "insideEndTop", color: "#146C43", fontSize: 10 },
              },
              {
                xAxis: `N=${selectedN}`,
                label: { formatter: `N=${selectedN}`, position: "insideEndTop", color: "#121212", fontSize: 10, fontWeight: 700 },
              },
            ],
          },
        },
        {
          name: "Total Output Industri Q(N)",
          type: "line",
          smooth: true,
          data: nFirmRows.map((r) => r.totalQ),
          lineStyle: { width: 2.5, color: "#006BA2" },
          itemStyle: { color: "#006BA2" },
        },
        {
          name: "Margin Lerner (%)",
          type: "bar",
          yAxisIndex: 1,
          data: nFirmRows.map((r) => Number((r.lernerIndex * 100).toFixed(1))),
          itemStyle: { color: "rgba(180, 83, 9, 0.28)" },
        },
      ],
    };
  }, [nFirmRows, params.firmCountN, params.marginalCost1, params.marginalCost2]);

  const currentNRow =
    nFirmRows[Math.max(0, Math.min(nFirmRows.length - 1, Math.round(params.firmCountN) - 1))];

  const hhiLabel = (hhi: number) =>
    hhi >= 2500 ? "Terkonsentrasi Tinggi" : hhi >= 1500 ? "Moderat" : "Kompetitif";

  return (
    <section className="glass-bento p-5 space-y-5" aria-label="Simulator Teori Permainan dan Oligopoli">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E6E2DA] pb-4">
        <div className="max-w-3xl">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium text-[#59554E]">
            <span>Teori Permainan &amp; Organisasi Industri</span>
            <span aria-hidden="true">·</span>
            <span>JEL C72 / D43 / L13</span>
            <span aria-hidden="true">·</span>
            <span>Cournot · Bertrand · Stackelberg · Kartel</span>
          </div>
          <h3 className="mt-1 font-serif text-xl font-bold leading-snug text-[#121212]">
            Simulator Teori Permainan &amp; Oligopoli: Ekuilibrium Nash Real-Time
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-[#59554E]">
            Analisis interaktif strategi kuantitas (Cournot &amp; Stackelberg), kompetisi harga (Bertrand &amp; diferensiasi Singh–Vives), stabilitas kartel permainan berulang (Teorema Folk), serta matriks payoff 2×2 lengkap dengan perhitungan strategi campuran.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-md border border-[#D6D1C7] bg-[#FAF8F4] p-0.5">
            <button
              type="button"
              onClick={() => handleSwitchMode("cournot")}
              className={`rounded px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                mode === "cournot" ? "bg-[#E3120B] text-white" : "text-[#3F3D39] hover:text-[#121212]"
              }`}
            >
              Cournot (Kuantitas)
            </button>
            <button
              type="button"
              onClick={() => handleSwitchMode("bertrand")}
              className={`rounded px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                mode === "bertrand" ? "bg-[#006BA2] text-white" : "text-[#3F3D39] hover:text-[#121212]"
              }`}
            >
              Bertrand (Harga)
            </button>
          </div>
          <button
            type="button"
            onClick={() => handleApplyPreset(DEFAULT_PRESET.id)}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#D6D1C7] bg-white px-3 py-1.5 text-xs font-semibold text-[#121212] hover:border-[#E3120B] hover:text-[#E3120B] whitespace-nowrap shrink-0"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Reset
          </button>
        </div>
      </div>

      {/* Scenario Presets Strip */}
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="mr-1 text-[11px] font-semibold text-[#59554E]">
          Skenario Industri:
        </span>
        {OLIGOPOLY_PRESETS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            onClick={() => handleApplyPreset(preset.id)}
            title={preset.shortDesc}
            className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              activePresetId === preset.id
                ? "bg-[#121212] text-white"
                : "border border-[#D6D1C7] bg-white text-[#3F3D39] hover:border-[#121212]"
            }`}
          >
            {preset.label}
          </button>
        ))}
      </div>

      {/* Live Equilibrium KPI Row */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          title={`Harga Ekuilibrium (${mode === "cournot" ? "Cournot" : "Bertrand"})`}
          value={activeOutcome.avgPrice.toFixed(2)}
          deltaText={`Lerner ${(activeOutcome.avgLerner * 100).toFixed(1)}%`}
          deltaTone={activeOutcome.avgLerner > 0.35 ? "warning" : "positive"}
          meta={[`P₁=${activeOutcome.p1.toFixed(1)}`, `P₂=${activeOutcome.p2.toFixed(1)}`]}
        />
        <KpiCard
          title="Output Total Pasar (Q*)"
          value={`${activeOutcome.totalQ.toFixed(1)} unit`}
          deltaText={`vs PC ${regimes.perfectCompetition.totalQ.toFixed(1)}`}
          deltaTone="neutral"
          meta={[`q₁=${activeOutcome.q1.toFixed(1)}`, `q₂=${activeOutcome.q2.toFixed(1)}`]}
        />
        <KpiCard
          title="Total Laba Ekonomi (π₁ + π₂)"
          value={activeOutcome.totalProfit.toFixed(0)}
          deltaText={`Kartel ${regimes.cartel.totalProfit.toFixed(0)}`}
          deltaTone={activeOutcome.totalProfit > 0 ? "positive" : "neutral"}
          meta={[`π₁=${activeOutcome.profit1.toFixed(0)}`, `π₂=${activeOutcome.profit2.toFixed(0)}`]}
        />
        <KpiCard
          title="Konsentrasi (HHI) & DWL"
          value={`${Math.round(activeOutcome.hhi).toLocaleString("id-ID")}`}
          deltaText={hhiLabel(activeOutcome.hhi)}
          deltaTone={activeOutcome.hhi >= 2500 ? "negative" : "neutral"}
          meta={[`DWL ${activeOutcome.deadweightLoss.toFixed(0)}`, `CS ${activeOutcome.consumerSurplus.toFixed(0)}`]}
        />
      </div>

      {/* Sub-navigation Tabs */}
      <div
        role="tablist"
        aria-label="Panel analisis oligopoli"
        className="flex flex-wrap gap-1 border-b border-[#D6D1C7] pb-2"
      >
        {(
          [
            { id: "reaction", label: "Kurva Reaksi & Ekuilibrium" },
            { id: "matrix", label: "Matriks Payoff 2×2 & Nash Campuran" },
            { id: "welfare", label: "Kesejahteraan & Konvergensi N-Perusahaan" },
            { id: "walkthrough", label: "Panduan Langkah & Rumus" },
          ] as Array<{ id: SimTab; label: string }>
        ).map((tab) => (
          <button
            key={tab.id}
            role="tab"
            type="button"
            aria-selected={activeTab === tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`rounded-md px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              activeTab === tab.id
                ? "bg-[#E3120B] text-white"
                : "text-[#3F3D39] hover:bg-[#EDE9E0]"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* TAB 1: REACTION FUNCTIONS, ISOPROFIT, COBWEB & COMPARISON TABLE */}
      {activeTab === "reaction" && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-start">
            {/* Control Deck */}
            <div className="space-y-4 rounded-lg border border-[#D6D1C7] bg-[#FAF8F4] p-4 lg:col-span-4">
              <div className="flex items-center gap-2 border-b border-[#E6E2DA] pb-2">
                <Sliders className="h-4 w-4 text-[#E3120B]" aria-hidden="true" />
                <h4 className="font-serif text-sm font-bold text-[#121212]">
                  Parameter Pasar &amp; Biaya
                </h4>
              </div>

              <div className="space-y-3 text-xs">
                <div>
                  <div className="flex justify-between">
                    <label htmlFor="oligo-a" className="font-semibold text-[#121212]">
                      Intersep Permintaan (a)
                    </label>
                    <span className="font-mono-tabular font-bold text-[#121212]">{params.demandInterceptA}</span>
                  </div>
                  <input
                    id="oligo-a"
                    type="range"
                    min={60}
                    max={200}
                    step={5}
                    value={params.demandInterceptA}
                    onChange={(e) => updateParam("demandInterceptA", Number(e.target.value))}
                    className="w-full accent-[#121212]"
                  />
                </div>

                <div>
                  <div className="flex justify-between">
                    <label htmlFor="oligo-b" className="font-semibold text-[#121212]">
                      Kemiringan Permintaan (b)
                    </label>
                    <span className="font-mono-tabular font-bold text-[#121212]">{params.demandSlopeB.toFixed(1)}</span>
                  </div>
                  <input
                    id="oligo-b"
                    type="range"
                    min={0.5}
                    max={3.0}
                    step={0.1}
                    value={params.demandSlopeB}
                    onChange={(e) => updateParam("demandSlopeB", Number(e.target.value))}
                    className="w-full accent-[#121212]"
                  />
                </div>

                <div>
                  <div className="flex justify-between">
                    <label htmlFor="oligo-c1" className="font-semibold text-[#E3120B]">
                      Biaya Marjinal Perusahaan 1 (c₁)
                    </label>
                    <span className="font-mono-tabular font-bold text-[#E3120B]">{params.marginalCost1}</span>
                  </div>
                  <input
                    id="oligo-c1"
                    type="range"
                    min={0}
                    max={80}
                    step={1}
                    value={params.marginalCost1}
                    onChange={(e) => updateParam("marginalCost1", Number(e.target.value))}
                    className="w-full accent-[#E3120B]"
                  />
                </div>

                <div>
                  <div className="flex justify-between">
                    <label htmlFor="oligo-c2" className="font-semibold text-[#006BA2]">
                      Biaya Marjinal Perusahaan 2 (c₂)
                    </label>
                    <span className="font-mono-tabular font-bold text-[#006BA2]">{params.marginalCost2}</span>
                  </div>
                  <input
                    id="oligo-c2"
                    type="range"
                    min={0}
                    max={80}
                    step={1}
                    value={params.marginalCost2}
                    onChange={(e) => updateParam("marginalCost2", Number(e.target.value))}
                    className="w-full accent-[#006BA2]"
                  />
                </div>

                <div>
                  <div className="flex justify-between">
                    <label htmlFor="oligo-g" className="font-semibold text-[#146C43]">
                      Substitusi Produk (γ)
                    </label>
                    <span className="font-mono-tabular font-bold text-[#146C43]">
                      {params.substitutability.toFixed(2)}{" "}
                      {params.substitutability >= 0.999 ? "(Homogen)" : params.substitutability === 0 ? "(Independen)" : ""}
                    </span>
                  </div>
                  <input
                    id="oligo-g"
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={params.substitutability}
                    onChange={(e) => updateParam("substitutability", Number(e.target.value))}
                    className="w-full accent-[#146C43]"
                  />
                  <div className="flex justify-between text-[10px] text-[#59554E]">
                    <span>0.00 Unik</span>
                    <span>0.50 Diferensiasi</span>
                    <span>1.00 Identik</span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-1">
                  <div>
                    <label htmlFor="oligo-f1" className="block text-[11px] text-[#59554E]">
                      Biaya Tetap F₁
                    </label>
                    <input
                      id="oligo-f1"
                      type="number"
                      min={0}
                      max={2000}
                      step={50}
                      value={params.fixedCost1}
                      onChange={(e) => updateParam("fixedCost1", Math.max(0, Number(e.target.value) || 0))}
                      className="font-mono-tabular mt-0.5 w-full rounded border border-[#C9C3B8] bg-white px-2 py-1 text-xs text-[#121212]"
                    />
                  </div>
                  <div>
                    <label htmlFor="oligo-f2" className="block text-[11px] text-[#59554E]">
                      Biaya Tetap F₂
                    </label>
                    <input
                      id="oligo-f2"
                      type="number"
                      min={0}
                      max={2000}
                      step={50}
                      value={params.fixedCost2}
                      onChange={(e) => updateParam("fixedCost2", Math.max(0, Number(e.target.value) || 0))}
                      className="font-mono-tabular mt-0.5 w-full rounded border border-[#C9C3B8] bg-white px-2 py-1 text-xs text-[#121212]"
                    />
                  </div>
                </div>
              </div>

              {/* Manual Strategy & Best Response Cobweb Controls */}
              <div className="space-y-2.5 border-t border-[#E6E2DA] pt-3 text-xs">
                <div className="font-bold text-[#121212]">
                  Uji Strategi Manual &amp; Konvergensi Best-Response
                </div>
                <div>
                  <div className="flex justify-between">
                    <label htmlFor="oligo-m1" className="text-[#3F3D39]">
                      {mode === "cournot" ? "Output Manual q₁" : "Harga Manual p₁"}
                    </label>
                    <span className="font-mono-tabular font-bold text-[#121212]">
                      {manualEvaluation.x.toFixed(1)}
                    </span>
                  </div>
                  <input
                    id="oligo-m1"
                    type="range"
                    min={mode === "cournot" ? 0 : pAxisMin}
                    max={mode === "cournot" ? qAxisMax : pAxisMax}
                    step={1}
                    value={manualEvaluation.x}
                    onChange={(e) => {
                      setManual1(Number(e.target.value));
                      setCobwebVisibleSteps(0);
                      setIsPlayingCobweb(false);
                    }}
                    className="w-full accent-[#E3120B]"
                  />
                </div>
                <div>
                  <div className="flex justify-between">
                    <label htmlFor="oligo-m2" className="text-[#3F3D39]">
                      {mode === "cournot" ? "Output Manual q₂" : "Harga Manual p₂"}
                    </label>
                    <span className="font-mono-tabular font-bold text-[#121212]">
                      {manualEvaluation.y.toFixed(1)}
                    </span>
                  </div>
                  <input
                    id="oligo-m2"
                    type="range"
                    min={mode === "cournot" ? 0 : pAxisMin}
                    max={mode === "cournot" ? qAxisMax : pAxisMax}
                    step={1}
                    value={manualEvaluation.y}
                    onChange={(e) => {
                      setManual2(Number(e.target.value));
                      setCobwebVisibleSteps(0);
                      setIsPlayingCobweb(false);
                    }}
                    className="w-full accent-[#006BA2]"
                  />
                </div>

                <div className="flex flex-wrap gap-1.5 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      if (isPlayingCobweb) {
                        setIsPlayingCobweb(false);
                      } else {
                        if (cobwebVisibleSteps >= cobwebPath.length || cobwebVisibleSteps === 0) {
                          setCobwebVisibleSteps(1);
                        }
                        setIsPlayingCobweb(true);
                      }
                    }}
                    className="btn-red-gradient inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0"
                  >
                    {isPlayingCobweb ? (
                      <>
                        <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                        Jeda
                      </>
                    ) : (
                      <>
                        <Play className="h-3.5 w-3.5" aria-hidden="true" />
                        Animasi Cobweb
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsPlayingCobweb(false);
                      setCobwebVisibleSteps((prev) =>
                        prev < cobwebPath.length ? prev + 1 : 0
                      );
                    }}
                    className="inline-flex items-center gap-1 rounded-md border border-[#D6D1C7] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#121212] hover:border-[#121212] whitespace-nowrap shrink-0"
                  >
                    <StepForward className="h-3.5 w-3.5" aria-hidden="true" />
                    Langkah ({cobwebVisibleSteps}/{cobwebPath.length})
                  </button>
                </div>

                {/* Live Deviation Incentive Readout */}
                <div className="space-y-1 border-t border-[#E6E2DA] pt-2 text-[11px] text-[#3F3D39]">
                  <div className="flex items-center justify-between">
                    <span>Laba manual saat ini:</span>
                    <span className="font-mono-tabular font-bold text-[#121212]">
                      π₁={manualEvaluation.current.profit1.toFixed(0)} · π₂={manualEvaluation.current.profit2.toFixed(0)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Insentif deviasi P1 (ke BR₁={manualEvaluation.br1.toFixed(1)}):</span>
                    <span className={`font-mono-tabular font-semibold ${manualEvaluation.isBR1 ? "text-[#146C43]" : "text-[#E3120B]"}`}>
                      {manualEvaluation.isBR1 ? "Optimal" : `+${manualEvaluation.gain1.toFixed(0)}`}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Insentif deviasi P2 (ke BR₂={manualEvaluation.br2.toFixed(1)}):</span>
                    <span className={`font-mono-tabular font-semibold ${manualEvaluation.isBR2 ? "text-[#146C43]" : "text-[#006BA2]"}`}>
                      {manualEvaluation.isBR2 ? "Optimal" : `+${manualEvaluation.gain2.toFixed(0)}`}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Interactive Chart Stage */}
            <div className="space-y-3 lg:col-span-8">
              <ChartContainer
                title={
                  mode === "cournot"
                    ? "Ruang Strategi Kuantitas (Cournot–Stackelberg–Kartel)"
                    : "Ruang Strategi Harga (Bertrand–Nash & Paradoks Harga)"
                }
                subtitle={
                  mode === "cournot"
                    ? "Perpotongan kurva reaksi BR₁ dan BR₂ menandai Ekuilibrium Nash. Aktifkan animasi Cobweb untuk melacak penyesuaian berulang dari titik manual."
                    : params.substitutability >= 0.9999
                    ? "Untuk barang homogen (γ = 1), kompetisi harga mendorong P₁ dan P₂ turun ke biaya marjinal (Paradoks Bertrand)."
                    : `Produk terdiferensiasi (γ = ${params.substitutability.toFixed(2)}): kurva reaksi miring ke atas (strategic complements).`
                }
                option={reactionChartOption}
                height={390}
                rightSlot={
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    {mode === "cournot" && (
                      <button
                        type="button"
                        onClick={() => setShowIsoprofit((v) => !v)}
                        className={`rounded border px-2 py-1 font-semibold whitespace-nowrap ${
                          showIsoprofit
                            ? "border-[#E3120B] bg-[#FEF2F2] text-[#E3120B]"
                            : "border-[#D6D1C7] bg-white text-[#59554E]"
                        }`}
                      >
                        Isoprofit P1
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setShowStackelbergAndCartel((v) => !v)}
                      className={`rounded border px-2 py-1 font-semibold whitespace-nowrap ${
                        showStackelbergAndCartel
                          ? "border-[#146C43] bg-[#ECFDF3] text-[#146C43]"
                          : "border-[#D6D1C7] bg-white text-[#59554E]"
                      }`}
                    >
                      Pembanding Rezim
                    </button>
                  </div>
                }
              />

              {activeOutcome.cornerNote && (
                <div className="flex items-start gap-2 rounded-md border border-[#B45309]/30 bg-[#FFFBEB] px-3.5 py-2 text-xs text-[#92400E]">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{activeOutcome.cornerNote}</span>
                </div>
              )}

              {/* 5-Regime Comparison Table */}
              <div className="overflow-x-auto rounded-lg border border-[#D6D1C7] bg-white">
                <table className="w-full min-w-[680px] text-xs">
                  <thead>
                    <tr className="border-b border-[#D6D1C7] bg-[#FAF8F4] text-left">
                      <th className="px-3 py-2.5">Struktur Pasar</th>
                      <th className="px-3 py-2.5 text-right">q₁</th>
                      <th className="px-3 py-2.5 text-right">q₂</th>
                      <th className="px-3 py-2.5 text-right">Total Q</th>
                      <th className="px-3 py-2.5 text-right">Harga Rata²</th>
                      <th className="px-3 py-2.5 text-right">π₁</th>
                      <th className="px-3 py-2.5 text-right">π₂</th>
                      <th className="px-3 py-2.5 text-right">CS</th>
                      <th className="px-3 py-2.5 text-right">DWL</th>
                      <th className="px-3 py-2.5 text-right">HHI</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EDE9E0]">
                    {regimes.list.map((row) => {
                      const highlighted = row.regime === mode;
                      return (
                        <tr
                          key={row.regime}
                          className={highlighted ? "bg-[#FEF2F2]/60 font-semibold" : "hover:bg-[#FAF8F4]"}
                        >
                          <td className="px-3 py-2 text-[#121212]">
                            {row.label}
                          </td>
                          <td className="font-mono-tabular px-3 py-2 text-right">{row.q1.toFixed(1)}</td>
                          <td className="font-mono-tabular px-3 py-2 text-right">{row.q2.toFixed(1)}</td>
                          <td className="font-mono-tabular px-3 py-2 text-right">{row.totalQ.toFixed(1)}</td>
                          <td className="font-mono-tabular px-3 py-2 text-right text-[#006BA2]">{row.avgPrice.toFixed(2)}</td>
                          <td className="font-mono-tabular px-3 py-2 text-right">{row.profit1.toFixed(0)}</td>
                          <td className="font-mono-tabular px-3 py-2 text-right">{row.profit2.toFixed(0)}</td>
                          <td className="font-mono-tabular px-3 py-2 text-right">{row.consumerSurplus.toFixed(0)}</td>
                          <td className="font-mono-tabular px-3 py-2 text-right text-[#E3120B]">{row.deadweightLoss.toFixed(0)}</td>
                          <td className="font-mono-tabular px-3 py-2 text-right">{Math.round(row.hhi).toLocaleString("id-ID")}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: EDITABLE 2x2 NORMAL FORM MATRIX & REPEATED GAMES */}
      {activeTab === "matrix" && (
        <OligopolyMatrixPanel
          mode={mode}
          params={params}
          stability={stability}
        />
      )}

      {/* TAB 3: WELFARE DECOMPOSITION & N-FIRM COURNOT CONVERGENCE */}
      {activeTab === "welfare" && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <ChartContainer
              title="Dekomposisi Kesejahteraan Sosial per Struktur Pasar"
              subtitle="Perbandingan Surplus Konsumen (CS), Surplus Produsen (PS), dan Deadweight Loss (DWL)"
              option={welfareChartOption}
              height={320}
            />
            <ChartContainer
              title="Konvergensi Cournot N-Perusahaan (N = 1 → 20)"
              subtitle="Semakin banyak pesaing N, harga turun menuju biaya marjinal dan indeks Lerner mendekati 0%"
              option={nFirmChartOption}
              height={320}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 rounded-lg border border-[#D6D1C7] bg-[#FAF8F4] p-4 lg:grid-cols-12 items-center">
            <div className="space-y-1.5 lg:col-span-4">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="oligo-n-slider" className="font-bold text-[#121212]">
                  Jumlah Pesaing Aktif (N)
                </label>
                <span className="font-mono-tabular font-bold text-[#E3120B]">
                  {params.firmCountN} Perusahaan
                </span>
              </div>
              <input
                id="oligo-n-slider"
                type="range"
                min={1}
                max={20}
                step={1}
                value={params.firmCountN}
                onChange={(e) => updateParam("firmCountN", Number(e.target.value))}
                className="w-full accent-[#E3120B]"
              />
              <div className="flex justify-between text-[10px] text-[#59554E]">
                <span>N=1 Monopoli</span>
                <span>N=2 Duopoli</span>
                <span>N=20 Kompetitif</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:col-span-8 text-xs">
              <div className="rounded-md border border-[#E6E2DA] bg-white p-2.5">
                <div className="text-[11px] text-[#59554E]">Harga P(N)</div>
                <div className="font-mono-tabular mt-0.5 text-base font-bold text-[#E3120B]">
                  {currentNRow.price.toFixed(2)}
                </div>
              </div>
              <div className="rounded-md border border-[#E6E2DA] bg-white p-2.5">
                <div className="text-[11px] text-[#59554E]">Output per Firm</div>
                <div className="font-mono-tabular mt-0.5 text-base font-bold text-[#006BA2]">
                  {currentNRow.qPerFirm.toFixed(2)}
                </div>
              </div>
              <div className="rounded-md border border-[#E6E2DA] bg-white p-2.5">
                <div className="text-[11px] text-[#59554E]">Laba per Firm</div>
                <div className="font-mono-tabular mt-0.5 text-base font-bold text-[#146C43]">
                  {currentNRow.profitPerFirm.toFixed(0)}
                </div>
              </div>
              <div className="rounded-md border border-[#E6E2DA] bg-white p-2.5">
                <div className="text-[11px] text-[#59554E]">Indeks HHI</div>
                <div className="font-mono-tabular mt-0.5 text-base font-bold text-[#121212]">
                  {currentNRow.hhi.toLocaleString("id-ID")}
                </div>
                <div className="text-[10px] text-[#59554E]">{hhiLabel(currentNRow.hhi)}</div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: GUIDED WALKTHROUGH & DERIVATIONS */}
      {activeTab === "walkthrough" && (
        <OligopolyWalkthroughPanel
          params={params}
          cournot={regimes.cournot}
          bertrand={regimes.bertrand}
          stackelberg={regimes.stackelberg}
          cartel={regimes.cartel}
          perfectCompetition={regimes.perfectCompetition}
          stability={stability}
        />
      )}
    </section>
  );
}
