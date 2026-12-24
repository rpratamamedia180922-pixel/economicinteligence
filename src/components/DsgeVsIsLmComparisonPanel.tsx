import { useMemo, useState } from "react";
import * as echarts from "echarts";
import { ArrowRightLeft, BarChart3, Layers, Sliders, Zap } from "lucide-react";
import { ChartContainer, TERMINAL_CHART_BASE } from "../components/ChartContainer";

export function DsgeVsIsLmComparisonPanel() {
  const [shockSize, setShockSize] = useState<number>(3.0); // Fiscal/Monetary shock magnitude
  const [flexibility, setFlexibility] = useState<number>(0.6); // Price stickiness parameter

  const comparisonData = useMemo(() => {
    // IS-LM Static Comparative Equilibrium
    const islmOutput = 100 + shockSize * 4.2;
    const islmRate = 5.0 + shockSize * 1.8;
    const islmInflation = 2.0 + shockSize * 0.5;

    // DSGE New Keynesian Dynamic Path (Peak vs Steady State)
    const dsgePeakOutput = 100 + shockSize * 3.5 * (1 - flexibility * 0.3);
    const dsgePeakRate = 4.0 + shockSize * 2.2 * (1 + flexibility * 0.2);
    const dsgePeakInflation = 2.0 + shockSize * 1.5 * (1 - flexibility * 0.4);

    const periods = ["T0 (Pre)", "T1 (Shock)", "T2 (Adjustment)", "T3 (Medium)", "T4 (Steady)"];
    
    // IS-LM assumes static or backward-looking adjustment
    const islmPath = periods.map((_, i) => Math.min(islmOutput, 100 + shockSize * 4.2 * Math.min(1, i * 0.8)));
    
    // DSGE incorporates forward-looking expectations and Taylor rule smoothing
    const dsgePath = periods.map((_, i) => {
      const factor = [0, 1.0, 0.75, 0.4, 0.1][i];
      return 100 + (dsgePeakOutput - 100) * factor;
    });

    return {
      islm: { output: Number(islmOutput.toFixed(1)), rate: Number(islmRate.toFixed(2)), inflation: Number(islmInflation.toFixed(2)) },
      dsge: { output: Number(dsgePeakOutput.toFixed(1)), rate: Number(dsgePeakRate.toFixed(2)), inflation: Number(dsgePeakInflation.toFixed(2)) },
      periods,
      islmPath,
      dsgePath,
    };
  }, [shockSize, flexibility]);

  const comparisonChartOption = useMemo<echarts.EChartsCoreOption>(
    () => ({
      ...TERMINAL_CHART_BASE,
      legend: { top: 0, textStyle: { fontSize: 10, color: "#4A4640" } },
      grid: { top: 38, left: 42, right: 24, bottom: 28, containLabel: true },
      xAxis: {
        type: "category",
        data: comparisonData.periods,
        axisLabel: { fontSize: 10, color: "#59554E" },
      },
      yAxis: {
        type: "value",
        name: "Output Agregat (Y)",
        splitLine: { lineStyle: { color: "#D6D1C7", type: "dashed" } },
      },
      series: [
        {
          name: "IS-LM (Statis / Komparatif)",
          type: "line",
          data: comparisonData.islmPath,
          lineStyle: { width: 3, color: "#006BA2", type: "dashed" },
          itemStyle: { color: "#006BA2" },
          showSymbol: true,
        },
        {
          name: "DSGE New Keynesian (Dinamik)",
          type: "line",
          data: comparisonData.dsgePath,
          lineStyle: { width: 3, color: "#E3120B" },
          itemStyle: { color: "#E3120B" },
          showSymbol: true,
        },
      ],
    }),
    [comparisonData]
  );

  return (
    <div className="bg-[#FAF8F5] border border-[#D6D1C7] rounded-xl p-6 shadow-sm space-y-6">
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border-b border-[#D6D1C7] pb-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="bg-[#006BA2] text-white text-xs px-2.5 py-0.5 rounded-full font-semibold uppercase tracking-wider">
              Side-by-Side Analysis
            </span>
            <span className="text-xs text-[#59554E] font-medium">IS-LM Klasik vs New Keynesian DSGE</span>
          </div>
          <h2 className="text-xl font-bold text-[#141414] mt-1">Perbandingan Skenario IS-LM & Kebijakan Moneter DSGE</h2>
          <p className="text-xs text-[#59554E] mt-0.5">
            Analisis komparatif respons makroekonomi terhadap guncangan kebijakan di bawah kerangka ekuilibrium parsial IS-LM tradisional versus ekspektasi rasional DSGE.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Parameters */}
        <div className="lg:col-span-4 space-y-4 bg-white border border-[#D6D1C7] rounded-xl p-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#141414] border-b border-[#D6D1C7] pb-2">
            <Sliders className="w-4 h-4 text-[#006BA2]" />
            <span>Kontrol Simulasi Komparatif</span>
          </div>

          <div className="space-y-3 text-xs">
            <div>
              <div className="flex justify-between font-medium text-[#141414] mb-1">
                <span>Besaran Guncangan (Shock Magnitude = {shockSize})</span>
                <span className="text-[#59554E]">Fiskal / Moneter</span>
              </div>
              <input
                type="range"
                min={0.5}
                max={6.0}
                step={0.5}
                value={shockSize}
                onChange={(e) => setShockSize(Number(e.target.value))}
                className="w-full accent-[#006BA2]"
              />
            </div>

            <div>
              <div className="flex justify-between font-medium text-[#141414] mb-1">
                <span>Kekakuan Harga (Price Stickiness θ = {flexibility})</span>
                <span className="text-[#59554E]">Calvo Pricing</span>
              </div>
              <input
                type="range"
                min={0.1}
                max={0.9}
                step={0.1}
                value={flexibility}
                onChange={(e) => setFlexibility(Number(e.target.value))}
                className="w-full accent-[#E3120B]"
              />
            </div>
          </div>

          <div className="p-3 bg-[#FAF8F5] border border-[#D6D1C7] rounded-lg space-y-2 text-[11px] text-[#59554E]">
            <div className="font-bold text-[#141414] flex items-center gap-1">
              <ArrowRightLeft className="w-3.5 h-3.5 text-[#006BA2]" />
              Perbedaan Utama:
            </div>
            <p>
              • <strong>IS-LM:</strong> Mengasumsikan tingkat harga tetap (jangka pendek murni) tanpa ekspektasi ke depan atau aturan reaksi bank sentral otomatis.
            </p>
            <p>
              • <strong>DSGE:</strong> Mengasumsikan optimalisasi agen ekonomi mikro, ekspektasi rasional, kekakuan nominal, dan aturan Taylor Rule yang responsif terhadap inflasi.
            </p>
          </div>
        </div>

        {/* Comparison Table & Chart */}
        <div className="lg:col-span-8 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-white border border-[#D6D1C7] rounded-xl p-4 shadow-sm space-y-2">
              <div className="flex items-center justify-between border-b border-[#D6D1C7] pb-2">
                <span className="text-xs font-bold text-[#006BA2]">Model IS-LM Standar</span>
                <span className="text-[10px] bg-[#006BA2]/10 text-[#006BA2] px-2 py-0.5 rounded font-semibold">Statis</span>
              </div>
              <div className="grid grid-cols-3 gap-2 text-center pt-1 text-xs">
                <div className="bg-[#FAF8F5] p-2 rounded border border-[#D6D1C7]">
                  <span className="text-[10px] text-[#59554E] block">Output (Y*)</span>
                  <span className="font-bold text-[#141414]">{comparisonData.islm.output}</span>
                </div>
                <div className="bg-[#FAF8F5] p-2 rounded border border-[#D6D1C7]">
                  <span className="text-[10px] text-[#59554E] block">Suku Bunga (r)</span>
                  <span className="font-bold text-[#141414]">{comparisonData.islm.rate}%</span>
                </div>
                <div className="bg-[#FAF8F5] p-2 rounded border border-[#D6D1C7]">
                  <span className="text-[10px] text-[#59554E] block">Inflasi (π)</span>
                  <span className="font-bold text-[#141414]">{comparisonData.islm.inflation}%</span>
                </div>
              </div>
            </div>

            <div className="bg-white border border-[#D6D1C7] rounded-xl p-4 shadow-sm space-y-2">
              <div className="flex items-center justify-between border-b border-[#D6D1C7] pb-2">
                <span className="text-xs font-bold text-[#E3120B]">New Keynesian DSGE</span>
                <span className="text-[10px] bg-[#E3120B]/10 text-[#E3120B] px-2 py-0.5 rounded font-semibold">Dinamik</span>
              </div>
              <div className="grid grid-cols-3 gap-2 text-center pt-1 text-xs">
                <div className="bg-[#FAF8F5] p-2 rounded border border-[#D6D1C7]">
                  <span className="text-[10px] text-[#59554E] block">Output (Y*)</span>
                  <span className="font-bold text-[#141414]">{comparisonData.dsge.output}</span>
                </div>
                <div className="bg-[#FAF8F5] p-2 rounded border border-[#D6D1C7]">
                  <span className="text-[10px] text-[#59554E] block">Suku Bunga (i)</span>
                  <span className="font-bold text-[#141414]">{comparisonData.dsge.rate}%</span>
                </div>
                <div className="bg-[#FAF8F5] p-2 rounded border border-[#D6D1C7]">
                  <span className="text-[10px] text-[#59554E] block">Inflasi (π)</span>
                  <span className="font-bold text-[#141414]">{comparisonData.dsge.inflation}%</span>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-white border border-[#D6D1C7] rounded-xl p-4 shadow-sm">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-[#141414] uppercase tracking-wider">
                Kurva Jalur Penyesuaian Output (IS-LM vs DSGE)
              </span>
              <span className="text-[11px] text-[#59554E]">Dinamika Waktu</span>
            </div>
            <ChartContainer title="Kurva Jalur Penyesuaian Output (IS-LM vs DSGE)" height={280} option={comparisonChartOption} />
          </div>
        </div>
      </div>
    </div>
  );
}
