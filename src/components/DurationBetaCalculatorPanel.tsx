import { useMemo, useState } from "react";
import * as echarts from "echarts";
import { RotateCcw } from "lucide-react";
import { ChartContainer, TERMINAL_CHART_BASE } from "./ChartContainer";
import { KpiCard } from "./UiPrimitives";
import { formatNumber } from "../lib/formatters";

export function DurationBetaCalculatorPanel({ biRate }: { biRate: number }) {
  const [bondHoldingBn, setBondHoldingBn] = useState(500); // Rp Miliar SBN
  const [modDuration, setModDuration] = useState(6.2); // Years
  const [convexity, setConvexity] = useState(48);
  const [equityHoldingBn, setEquityHoldingBn] = useState(350); // Rp Miliar IHSG
  const [equityBeta, setEquityBeta] = useState(1.1);
  const [rateShockBps, setRateShockBps] = useState(50);

  const calc = useMemo(() => {
    const computeShock = (bps: number) => {
      const dy = bps / 10000; // e.g., +50bps = 0.005
      // SBN Modified Duration + Convexity price return formula
      const bondPct = (-modDuration * dy + 0.5 * convexity * dy * dy) * 100;
      const bondPnlBn = (bondHoldingBn * bondPct) / 100;
      // Equity sensitivity: ERP discount + banking/rate drag ~ -0.022% per 1 bps BI shock * beta
      const equityPct = -0.022 * bps * equityBeta;
      const equityPnlBn = (equityHoldingBn * equityPct) / 100;
      const totalValueBn = bondHoldingBn + equityHoldingBn;
      const totalPnlBn = bondPnlBn + equityPnlBn;
      const totalPct = totalValueBn > 0 ? (totalPnlBn / totalValueBn) * 100 : 0;
      return { bps, bondPct, bondPnlBn, equityPct, equityPnlBn, totalPnlBn, totalPct };
    };

    const active = computeShock(rateShockBps);
    const dv01Bn = Number(((bondHoldingBn * modDuration) / 10000).toFixed(3));
    const gridBps = [-150, -100, -50, -25, 0, 25, 50, 100, 150];
    const curve = gridBps.map((b) => computeShock(b));
    return { active, dv01Bn, curve };
  }, [bondHoldingBn, modDuration, convexity, equityHoldingBn, equityBeta, rateShockBps]);

  const payoffOption = useMemo<echarts.EChartsCoreOption>(
    () => ({
      ...TERMINAL_CHART_BASE,
      legend: { top: 0, textStyle: { color: "#4A4640", fontSize: 11 } },
      tooltip: {
        ...TERMINAL_CHART_BASE.tooltip,
        trigger: "axis",
        valueFormatter: (v: unknown) => (typeof v === "number" ? `Rp ${v >= 0 ? "+" : ""}${v.toFixed(2)} Miliar` : "—"),
      },
      grid: { top: 38, left: 52, right: 24, bottom: 26, containLabel: true },
      xAxis: {
        type: "category",
        data: calc.curve.map((c) => `${c.bps >= 0 ? "+" : ""}${c.bps} bps`),
        axisLabel: { color: "#59554E", fontFamily: "IBM Plex Mono", fontSize: 10 },
      },
      yAxis: {
        type: "value",
        name: "MTM P&L (Rp Miliar)",
        splitLine: { lineStyle: { color: "#D6D1C7", type: "dashed" } },
      },
      series: [
        {
          name: "Dampak Obligasi SBN (Rp Miliar)",
          type: "bar",
          stack: "pnl",
          barMaxWidth: 24,
          data: calc.curve.map((c) => Number(c.bondPnlBn.toFixed(2))),
          itemStyle: { color: "#006BA2" },
        },
        {
          name: "Dampak Saham IHSG (Rp Miliar)",
          type: "bar",
          stack: "pnl",
          barMaxWidth: 24,
          data: calc.curve.map((c) => Number(c.equityPnlBn.toFixed(2))),
          itemStyle: { color: "#B45309" },
        },
        {
          name: "Total Dampak Portofolio (Rp Miliar)",
          type: "line",
          smooth: 0.25,
          data: calc.curve.map((c) => Number(c.totalPnlBn.toFixed(2))),
          lineStyle: { color: "#E3120B", width: 2.8 },
          itemStyle: { color: "#E3120B" },
          markLine: {
            silent: true,
            symbol: "none",
            data: [
              { yAxis: 0, lineStyle: { type: "solid", color: "#121212", width: 1.2 } },
              {
                xAxis: calc.curve.findIndex((c) => c.bps === rateShockBps),
                lineStyle: { type: "dashed", color: "#146C43", width: 1.6 },
                label: {
                  formatter: `Shock ${rateShockBps >= 0 ? "+" : ""}${rateShockBps} bps`,
                  position: "insideEndTop",
                  color: "#146C43",
                  fontWeight: 700,
                  fontSize: 10,
                },
              },
            ],
          },
          markPoint: {
            symbolSize: 14,
            data: [
              {
                name: "Skenario Aktif",
                coord: [
                  Math.max(0, calc.curve.findIndex((c) => c.bps === rateShockBps)),
                  Number(calc.active.totalPnlBn.toFixed(2)),
                ],
                itemStyle: { color: "#146C43", borderColor: "#FFFFFF", borderWidth: 2 },
                label: {
                  show: true,
                  position: "top",
                  formatter: `Rp ${calc.active.totalPnlBn >= 0 ? "+" : ""}${calc.active.totalPnlBn.toFixed(1)}M`,
                  color: "#146C43",
                  fontWeight: 700,
                  fontSize: 10,
                },
              },
            ],
          },
        },
      ],
    }),
    [calc, rateShockBps]
  );

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard
          title="Dampak MTM SBN"
          value={`${calc.active.bondPnlBn >= 0 ? "+" : ""}Rp ${formatNumber(calc.active.bondPnlBn, 2)}M`}
          deltaTone={calc.active.bondPnlBn >= 0 ? "positive" : "negative"}
          deltaText={`${calc.active.bondPct >= 0 ? "+" : ""}${calc.active.bondPct.toFixed(2)}% harga obligasi`}
          meta={[`Durasi ${modDuration} Thn`]}
        />
        <KpiCard
          title="DV01 Obligasi (per 1 bps)"
          value={`Rp ${calc.dv01Bn}M`}
          meta={["Sensitivitas 1 Basis Poin"]}
        />
        <KpiCard
          title="Dampak MTM Saham IHSG"
          value={`${calc.active.equityPnlBn >= 0 ? "+" : ""}Rp ${formatNumber(calc.active.equityPnlBn, 2)}M`}
          deltaTone={calc.active.equityPnlBn >= 0 ? "positive" : "negative"}
          deltaText={`${calc.active.equityPct >= 0 ? "+" : ""}${calc.active.equityPct.toFixed(2)}% (Beta ${equityBeta.toFixed(2)}x)`}
          meta={["Diskonto ERP"]}
        />
        <KpiCard
          title="Total P&L Gabungan"
          value={`${calc.active.totalPnlBn >= 0 ? "+" : ""}Rp ${formatNumber(calc.active.totalPnlBn, 2)}M`}
          deltaTone={calc.active.totalPnlBn >= 0 ? "positive" : "negative"}
          deltaText={`${calc.active.totalPct >= 0 ? "+" : ""}${calc.active.totalPct.toFixed(2)}% Total AUM`}
          meta={[`BI Rate Base ${biRate.toFixed(2)}%`]}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="glass-bento space-y-3 p-4 lg:col-span-5">
          <div className="flex items-center justify-between">
            <h3 className="font-serif text-sm font-bold text-[#121212]">Parameter Portofolio SBN &amp; Ekuitas</h3>
            <button
              type="button"
              onClick={() => {
                setBondHoldingBn(500);
                setModDuration(6.2);
                setConvexity(48);
                setEquityHoldingBn(350);
                setEquityBeta(1.1);
                setRateShockBps(50);
              }}
              className="inline-flex items-center gap-1 rounded border border-[#D6D1C7] bg-white px-2 py-0.5 text-[10px] font-medium text-[#59554E] hover:border-[#E3120B]"
            >
              <RotateCcw className="h-3 w-3" /> Reset
            </button>
          </div>

          {[
            { label: "Kejutan Suku Bunga BI Rate / Yield", val: rateShockBps, set: setRateShockBps, min: -150, max: 150, step: 25, unit: "bps" },
            { label: "Nilai Portofolio SBN", val: bondHoldingBn, set: setBondHoldingBn, min: 50, max: 2000, step: 50, unit: "Rp Miliar" },
            { label: "Modified Duration SBN", val: modDuration, set: setModDuration, min: 1.5, max: 14.0, step: 0.2, unit: "tahun" },
            { label: "Nilai Portofolio Saham IHSG", val: equityHoldingBn, set: setEquityHoldingBn, min: 50, max: 2000, step: 50, unit: "Rp Miliar" },
            { label: "Beta Ekuitas vs Pasar", val: equityBeta, set: setEquityBeta, min: 0.5, max: 1.8, step: 0.05, unit: "x" },
          ].map((s) => (
            <div key={s.label} className="space-y-1">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-[#4A4640]">{s.label}</span>
                <span className="font-mono-tabular font-bold text-[#121212]">
                  {s.val} {s.unit}
                </span>
              </div>
              <input
                type="range"
                min={s.min}
                max={s.max}
                step={s.step}
                value={s.val}
                onChange={(e) => s.set(Number(e.target.value))}
                className="ei-slider w-full"
                aria-label={s.label}
              />
            </div>
          ))}
        </div>

        <div className="space-y-3 lg:col-span-7">
          <ChartContainer
            title="Kurva Sensitivitas Portofolio SBN (Durasi + Konveksitas) & Saham (Beta)"
            subtitle="Simulasi Mark-to-Market portofolio lintas skenario kejutan suku bunga −150 bps hingga +150 bps"
            option={payoffOption}
            height={320}
          />
          <div className="rounded-lg border border-[#D6D1C7] bg-white px-4 py-3 text-xs text-[#3F3D39]">
            <span className="font-semibold text-[#121212]">Dinamika Model Aktif: </span>
            Pada kejutan suku bunga{" "}
            <strong className="font-mono-tabular text-[#E3120B]">
              {rateShockBps >= 0 ? "+" : ""}
              {rateShockBps} bps
            </strong>
            , durasi modifikasi SBN ({modDuration} thn) dengan konveksitas {convexity} menghasilkan perubahan nilai obligasi{" "}
            <strong className="font-mono-tabular text-[#006BA2]">
              {calc.active.bondPct >= 0 ? "+" : ""}
              {calc.active.bondPct.toFixed(2)}%
            </strong>
            , sementara ekuitas (Beta {equityBeta.toFixed(2)}x) bergerak{" "}
            <strong className="font-mono-tabular text-[#B45309]">
              {calc.active.equityPct >= 0 ? "+" : ""}
              {calc.active.equityPct.toFixed(2)}%
            </strong>
            .
          </div>
        </div>
      </div>
    </div>
  );
}
