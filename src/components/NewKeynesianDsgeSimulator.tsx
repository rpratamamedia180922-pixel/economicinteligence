import { useMemo, useState } from "react";
import * as echarts from "echarts";
import { Activity, Play, RotateCcw, Sliders, Zap, ShieldAlert, TrendingUp } from "lucide-react";
import { ChartContainer, TERMINAL_CHART_BASE } from "../components/ChartContainer";
import { KpiCard } from "../components/UiPrimitives";

export function NewKeynesianDsgeSimulator() {
  const [taylorPhiPi, setTaylorPhiPi] = useState<number>(1.5); // Inflation response coefficient
  const [taylorPhiY, setTaylorPhiY] = useState<number>(0.5); // Output gap response coefficient
  const [demandShock, setDemandShock] = useState<number>(0.0); // IS shock (e.g., fiscal/confidence)
  const [supplyShock, setSupplyShock] = useState<number>(0.0); // Cost push shock (e.g., oil price)
  const [persistence, setPersistence] = useState<number>(0.7); // Shock persistence parameter

  const simulationData = useMemo(() => {
    const periods = Array.from({ length: 16 }, (_, i) => `T${i}`);
    
    // Simulate Impulse Response Function (IRF) over 15 periods
    let yGap = 0;
    let inflation = 2.0;
    let nominalRate = 4.0;

    const yGapPath: number[] = [];
    const inflationPath: number[] = [];
    const nominalRatePath: number[] = [];

    // Initial shock impact at T1
    yGap += demandShock * 1.8 - supplyShock * 1.2;
    inflation += supplyShock * 2.5 + demandShock * 0.8;
    nominalRate = 2.0 + taylorPhiPi * (inflation - 2.0) + taylorPhiY * yGap;

    for (let t = 0; t < 16; t++) {
      if (t > 0) {
        // Dynamic evolution (New Keynesian IS & Phillips Curve + Taylor Rule)
        yGap = persistence * yGap - 0.4 * (nominalRate - (2.0 + inflation)) + (t === 1 ? demandShock : 0);
        inflation = 0.8 * inflation + 0.3 * yGap + (t === 1 ? supplyShock * 2 : 0) + 0.4 * 2.0;
        nominalRate = Math.max(0.0, 2.0 + 1.5 * (inflation - 2.0) + 0.5 * yGap);
      }
      yGapPath.push(Number(yGap.toFixed(2)));
      inflationPath.push(Number(inflation.toFixed(2)));
      nominalRatePath.push(Number(nominalRate.toFixed(2)));
    }

    return {
      periods,
      yGapPath,
      inflationPath,
      nominalRatePath,
      peakInflation: Math.max(...inflationPath),
      troughOutput: Math.min(...yGapPath),
      avgRate: Number((nominalRatePath.reduce((a, b) => a + b, 0) / nominalRatePath.length).toFixed(2)),
    };
  }, [taylorPhiPi, taylorPhiY, demandShock, supplyShock, persistence]);

  const irfChartOption = useMemo<echarts.EChartsCoreOption>(
    () => ({
      ...TERMINAL_CHART_BASE,
      legend: { top: 0, textStyle: { fontSize: 10, color: "#4A4640" } },
      grid: { top: 38, left: 42, right: 24, bottom: 28, containLabel: true },
      xAxis: {
        type: "category",
        data: simulationData.periods,
        axisLabel: { fontSize: 10, color: "#59554E" },
      },
      yAxis: {
        type: "value",
        name: "Deviasi (%)",
        splitLine: { lineStyle: { color: "#D6D1C7", type: "dashed" } },
      },
      series: [
        {
          name: "Output Gap (y_t - y*)",
          type: "line",
          smooth: true,
          data: simulationData.yGapPath,
          lineStyle: { width: 3, color: "#006BA2" },
          itemStyle: { color: "#006BA2" },
          showSymbol: true,
        },
        {
          name: "Inflasi (π_t)",
          type: "line",
          smooth: true,
          data: simulationData.inflationPath,
          lineStyle: { width: 3, color: "#E3120B" },
          itemStyle: { color: "#E3120B" },
          showSymbol: true,
        },
        {
          name: "Suku Bunga Kebijakan (i_t)",
          type: "line",
          smooth: true,
          data: simulationData.nominalRatePath,
          lineStyle: { width: 3, color: "#146C43", type: "dashed" },
          itemStyle: { color: "#146C43" },
          showSymbol: true,
        },
      ],
    }),
    [simulationData]
  );

  return (
    <div className="bg-[#FAF8F5] border border-[#D6D1C7] rounded-xl p-6 shadow-sm space-y-6">
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border-b border-[#D6D1C7] pb-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="bg-[#E3120B] text-white text-xs px-2.5 py-0.5 rounded-full font-semibold uppercase tracking-wider">
              DSGE New Keynesian
            </span>
            <span className="text-xs text-[#59554E] font-medium">Taylor Rule & Impulse Response Analysis</span>
          </div>
          <h2 className="text-xl font-bold text-[#141414] mt-1">Explorable DSGE Monetary Policy Simulator</h2>
          <p className="text-xs text-[#59554E] mt-0.5">
            Simulasi dinamika stokastik umum baru (New Keynesian DSGE) dengan aturan suku bunga Taylor, kurva Phillips, dan guncangan kejutan makroekonomi secara real-time.
          </p>
        </div>
        <button
          onClick={() => {
            setTaylorPhiPi(1.5);
            setTaylorPhiY(0.5);
            setDemandShock(0.0);
            setSupplyShock(0.0);
            setPersistence(0.7);
          }}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-[#EFECE6] hover:bg-[#D6D1C7] text-[#141414] rounded-lg text-xs font-medium transition"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Reset Parameter
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Controls Column */}
        <div className="lg:col-span-4 space-y-4 bg-white border border-[#D6D1C7] rounded-xl p-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#141414] border-b border-[#D6D1C7] pb-2">
            <Sliders className="w-4 h-4 text-[#E3120B]" />
            <span>Parameter Kebijakan & Guncangan</span>
          </div>

          <div className="space-y-3 text-xs">
            <div>
              <div className="flex justify-between font-medium text-[#141414] mb-1">
                <span>Respons Inflasi Taylor (φ_π = {taylorPhiPi})</span>
                <span className="text-[#59554E]">Target &gt; 1.0 (Principle)</span>
              </div>
              <input
                type="range"
                min={0.5}
                max={3.0}
                step={0.1}
                value={taylorPhiPi}
                onChange={(e) => setTaylorPhiPi(Number(e.target.value))}
                className="w-full accent-[#E3120B]"
              />
            </div>

            <div>
              <div className="flex justify-between font-medium text-[#141414] mb-1">
                <span>Respons Output Gap Taylor (φ_y = {taylorPhiY})</span>
                <span className="text-[#59554E]">Stabilisasi Output</span>
              </div>
              <input
                type="range"
                min={0.0}
                max={1.5}
                step={0.1}
                value={taylorPhiY}
                onChange={(e) => setTaylorPhiY(Number(e.target.value))}
                className="w-full accent-[#006BA2]"
              />
            </div>

            <div>
              <div className="flex justify-between font-medium text-[#141414] mb-1">
                <span>Guncangan Permintaan / Fiskal (ε_d = {demandShock})</span>
                <span className="text-[#59554E]">IS Shocks</span>
              </div>
              <input
                type="range"
                min={-5.0}
                max={5.0}
                step={0.5}
                value={demandShock}
                onChange={(e) => setDemandShock(Number(e.target.value))}
                className="w-full accent-[#146C43]"
              />
            </div>

            <div>
              <div className="flex justify-between font-medium text-[#141414] mb-1">
                <span>Guncangan Penawaran / Energi (ε_s = {supplyShock})</span>
                <span className="text-[#59554E]">Cost-Push Shocks</span>
              </div>
              <input
                type="range"
                min={-3.0}
                max={5.0}
                step={0.5}
                value={supplyShock}
                onChange={(e) => setSupplyShock(Number(e.target.value))}
                className="w-full accent-[#E3120B]"
              />
            </div>

            <div>
              <div className="flex justify-between font-medium text-[#141414] mb-1">
                <span>Persistensi Guncangan (ρ = {persistence})</span>
                <span className="text-[#59554E]">Kelezatan Memori</span>
              </div>
              <input
                type="range"
                min={0.1}
                max={0.95}
                step={0.05}
                value={persistence}
                onChange={(e) => setPersistence(Number(e.target.value))}
                className="w-full accent-[#59554E]"
              />
            </div>
          </div>

          <div className="p-3 bg-[#FAF8F5] border border-[#D6D1C7] rounded-lg space-y-1.5 text-[11px] text-[#59554E]">
            <div className="font-bold text-[#141414] flex items-center gap-1">
              <Zap className="w-3.5 h-3.5 text-[#E3120B]" />
              Aturan Kebijakan Taylor:
            </div>
            <p className="font-mono bg-white p-1.5 rounded border border-[#D6D1C7] text-[#141414]">
              i_t = r* + π_t + φ_π(π_t - π*) + φ_y(y_t - y*)
            </p>
            <p>
              Jika φ_π &gt; 1, bank sentral menaikkan suku bunga riil saat inflasi melonjak untuk menstabilkan perekonomian (Taylor Principle).
            </p>
          </div>
        </div>

        {/* Chart & KPI Column */}
        <div className="lg:col-span-8 space-y-4">
          <div className="grid grid-cols-3 gap-3">
            <div className="bg-white border border-[#D6D1C7] rounded-xl p-3 shadow-sm">
              <span className="text-[11px] text-[#59554E] block">Puncak Inflasi (π max)</span>
              <span className="text-lg font-bold text-[#E3120B] mt-0.5 block">{simulationData.peakInflation}%</span>
            </div>
            <div className="bg-white border border-[#D6D1C7] rounded-xl p-3 shadow-sm">
              <span className="text-[11px] text-[#59554E] block">Terdampar Output Gap</span>
              <span className="text-lg font-bold text-[#006BA2] mt-0.5 block">{simulationData.troughOutput}%</span>
            </div>
            <div className="bg-white border border-[#D6D1C7] rounded-xl p-3 shadow-sm">
              <span className="text-[11px] text-[#59554E] block">Rata-rata Suku Bunga (i)</span>
              <span className="text-lg font-bold text-[#146C43] mt-0.5 block">{simulationData.avgRate}%</span>
            </div>
          </div>

          <div className="bg-white border border-[#D6D1C7] rounded-xl p-4 shadow-sm">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-[#141414] uppercase tracking-wider">
                Fungsi Respons Impuls (Impulse Response Functions)
              </span>
              <span className="text-[11px] text-[#59554E]">Horizon 16 Kuartal</span>
            </div>
            <ChartContainer title="Fungsi Respons Impuls DSGE" height={300} option={irfChartOption} />
          </div>
        </div>
      </div>
    </div>
  );
}
