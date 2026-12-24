import { useMemo, useState } from "react";
import * as echarts from "echarts";
import { Activity, Download, RefreshCw, Sliders, Zap } from "lucide-react";
import { ChartContainer, TERMINAL_CHART_BASE } from "../components/ChartContainer";

export function DsgeImpulseResponsePanel() {
  const [shockType, setShockType] = useState<"monetary" | "demand" | "supply">("monetary");
  const [shockSize, setShockSize] = useState<number>(2.5);
  const [persistence, setPersistence] = useState<number>(0.7);
  const [horizon, setHorizon] = useState<number>(16);

  const irfData = useMemo(() => {
    const periods = Array.from({ length: horizon }, (_, i) => `Q${i}`);
    const outputGap: number[] = [];
    const inflation: number[] = [];
    const nominalRate: number[] = [];

    let y = 0;
    let pi = 2.0;
    let r = 4.0;

    for (let t = 0; t < horizon; t++) {
      if (t === 0) {
        if (shockType === "monetary") {
          r += shockSize;
          y -= shockSize * 0.8;
          pi -= shockSize * 0.5;
        } else if (shockType === "demand") {
          y += shockSize;
          pi += shockSize * 0.4;
          r += shockSize * 0.6;
        } else {
          // supply shock
          pi += shockSize * 1.5;
          y -= shockSize * 0.7;
          r += shockSize * 1.2;
        }
      } else {
        const decay = Math.pow(persistence, t);
        if (shockType === "monetary") {
          y = -shockSize * 0.8 * decay;
          pi = 2.0 - shockSize * 0.5 * decay;
          r = 4.0 + shockSize * 0.7 * decay;
        } else if (shockType === "demand") {
          y = shockSize * decay;
          pi = 2.0 + shockSize * 0.4 * decay;
          r = 4.0 + shockSize * 0.8 * decay;
        } else {
          y = -shockSize * 0.7 * decay;
          pi = 2.0 + shockSize * 1.5 * decay;
          r = 4.0 + shockSize * 1.4 * decay;
        }
      }
      outputGap.push(Number(y.toFixed(2)));
      inflation.push(Number(pi.toFixed(2)));
      nominalRate.push(Number(r.toFixed(2)));
    }

    return { periods, outputGap, inflation, nominalRate };
  }, [shockType, shockSize, persistence, horizon]);

  const irfChartOption = useMemo<echarts.EChartsCoreOption>(
    () => ({
      ...TERMINAL_CHART_BASE,
      legend: { top: 0, textStyle: { fontSize: 10, color: "#4A4640" } },
      grid: { top: 38, left: 42, right: 24, bottom: 28, containLabel: true },
      xAxis: {
        type: "category",
        data: irfData.periods,
        axisLabel: { fontSize: 10, color: "#59554E" },
      },
      yAxis: {
        type: "value",
        name: "Deviasi (%)",
        splitLine: { lineStyle: { color: "#D6D1C7", type: "dashed" } },
      },
      series: [
        {
          name: "Output Gap (ỹ_t)",
          type: "line",
          smooth: true,
          data: irfData.outputGap,
          lineStyle: { width: 3, color: "#006BA2" },
          itemStyle: { color: "#006BA2" },
          showSymbol: true,
        },
        {
          name: "Inflasi (π_t)",
          type: "line",
          smooth: true,
          data: irfData.inflation,
          lineStyle: { width: 3, color: "#E3120B" },
          itemStyle: { color: "#E3120B" },
          showSymbol: true,
        },
        {
          name: "Suku Bunga Kebijakan (i_t)",
          type: "line",
          smooth: true,
          data: irfData.nominalRate,
          lineStyle: { width: 3, color: "#146C43", type: "dashed" },
          itemStyle: { color: "#146C43" },
          showSymbol: true,
        },
      ],
    }),
    [irfData]
  );

  return (
    <div className="bg-[#FAF8F5] border border-[#D6D1C7] rounded-xl p-6 shadow-sm space-y-6">
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border-b border-[#D6D1C7] pb-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="bg-[#146C43] text-white text-xs px-2.5 py-0.5 rounded-full font-semibold uppercase tracking-wider">
              DSGE Advanced Lab
            </span>
            <span className="text-xs text-[#59554E] font-medium">Impulse Response Functions (IRF)</span>
          </div>
          <h2 className="text-xl font-bold text-[#141414] mt-1">Panel Analisis Interaktif Fungsi Respons Impuls (IRF)</h2>
          <p className="text-xs text-[#59554E] mt-0.5">
            Menganalisis lintasan waktu respons variabel makroekonomi (output gap, inflasi, dan suku bunga) akibat guncangan moneter, permintaan, atau penawaran.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              setShockType("monetary");
              setShockSize(2.5);
              setPersistence(0.7);
              setHorizon(16);
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-[#EFECE6] hover:bg-[#D6D1C7] text-[#141414] rounded-lg text-xs font-medium transition"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Reset IRF
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Controls */}
        <div className="lg:col-span-4 space-y-4 bg-white border border-[#D6D1C7] rounded-xl p-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#141414] border-b border-[#D6D1C7] pb-2">
            <Sliders className="w-4 h-4 text-[#146C43]" />
            <span>Konfigurasi Guncangan IRF</span>
          </div>

          <div className="space-y-3 text-xs">
            <div>
              <label className="font-medium text-[#141414] block mb-1">Jenis Guncangan (Shock Type)</label>
              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  onClick={() => setShockType("monetary")}
                  className={`py-1.5 rounded text-xs font-semibold border ${
                    shockType === "monetary"
                      ? "bg-[#146C43] text-white border-[#146C43]"
                      : "bg-white text-[#3F3D39] border-[#D6D1C7]"
                  }`}
                >
                  Moneter
                </button>
                <button
                  type="button"
                  onClick={() => setShockType("demand")}
                  className={`py-1.5 rounded text-xs font-semibold border ${
                    shockType === "demand"
                      ? "bg-[#006BA2] text-white border-[#006BA2]"
                      : "bg-white text-[#3F3D39] border-[#D6D1C7]"
                  }`}
                >
                  Permintaan
                </button>
                <button
                  type="button"
                  onClick={() => setShockType("supply")}
                  className={`py-1.5 rounded text-xs font-semibold border ${
                    shockType === "supply"
                      ? "bg-[#E3120B] text-white border-[#E3120B]"
                      : "bg-white text-[#3F3D39] border-[#D6D1C7]"
                  }`}
                >
                  Penawaran
                </button>
              </div>
            </div>

            <div>
              <div className="flex justify-between font-medium text-[#141414] mb-1">
                <span>Besaran Guncangan (Magnitude = {shockSize})</span>
                <span className="text-[#59554E]">Poin Persen</span>
              </div>
              <input
                type="range"
                min={0.5}
                max={5.0}
                step={0.5}
                value={shockSize}
                onChange={(e) => setShockSize(Number(e.target.value))}
                className="w-full accent-[#146C43]"
              />
            </div>

            <div>
              <div className="flex justify-between font-medium text-[#141414] mb-1">
                <span>Persistensi Guncangan (ρ = {persistence})</span>
                <span className="text-[#59554E]">Decay Rate</span>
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

            <div>
              <div className="flex justify-between font-medium text-[#141414] mb-1">
                <span>Horizon Waktu (Quarters = {horizon})</span>
                <span className="text-[#59554E]">Kuartal</span>
              </div>
              <input
                type="range"
                min={8}
                max={24}
                step={4}
                value={horizon}
                onChange={(e) => setHorizon(Number(e.target.value))}
                className="w-full accent-[#006BA2]"
              />
            </div>
          </div>

          <div className="p-3 bg-[#FAF8F5] border border-[#D6D1C7] rounded-lg space-y-1.5 text-[11px] text-[#59554E]">
            <div className="font-bold text-[#141414] flex items-center gap-1">
              <Zap className="w-3.5 h-3.5 text-[#146C43]" />
              Interpretasi IRF:
            </div>
            <p>
              Grafik IRF melacak deviasi dari steady-state akibat guncangan sesaat pada periode Q0, menunjukkan kecepatan penyesuaian ekonomi menuju ekuilibrium jangka panjang.
            </p>
          </div>
        </div>

        {/* Chart Column */}
        <div className="lg:col-span-8 space-y-4">
          <div className="bg-white border border-[#D6D1C7] rounded-xl p-4 shadow-sm">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-[#141414] uppercase tracking-wider">
                Kurva Respons Dinamis IRF ({shockType.toUpperCase()} SHOCK)
              </span>
              <span className="text-[11px] text-[#59554E]">Horizon {horizon} Kuartal</span>
            </div>
            <ChartContainer title="Kurva Respons Dinamis IRF" height={340} option={irfChartOption} />
          </div>
        </div>
      </div>
    </div>
  );
}
