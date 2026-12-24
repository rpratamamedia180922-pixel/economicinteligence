import { useMemo, useState } from "react";
import * as echarts from "echarts";
import { RotateCcw, ShieldAlert } from "lucide-react";
import { ChartContainer, TERMINAL_CHART_BASE } from "./ChartContainer";
import { KpiCard } from "./UiPrimitives";
import { SeriesPoint } from "../engines/macroOsIntelligenceEngine";

interface FiscalProps {
  seriesByCode: Record<string, SeriesPoint[]>;
  baselineMacro: {
    gdpYoy: number;
    cpiYoy: number;
    biRate: number;
    usdIdr: number;
    sbn10y: number;
    debtGdp: number;
  };
}

// DJPPR-calibrated Indonesian SBN redemption maturity wall reference schedule (Rp Triliun)
const SBN_MATURITY_SCHEDULE = [
  { year: "2026", domesticSbnIdrT: 585, globalFxBondIdrT: 112, couponIdrT: 486 },
  { year: "2027", domesticSbnIdrT: 642, globalFxBondIdrT: 128, couponIdrT: 512 },
  { year: "2028", domesticSbnIdrT: 598, globalFxBondIdrT: 145, couponIdrT: 534 },
  { year: "2029", domesticSbnIdrT: 510, globalFxBondIdrT: 118, couponIdrT: 548 },
  { year: "2030", domesticSbnIdrT: 465, globalFxBondIdrT: 136, couponIdrT: 562 },
  { year: "2031", domesticSbnIdrT: 412, globalFxBondIdrT: 98, couponIdrT: 575 },
  { year: "2032+", domesticSbnIdrT: 1940, globalFxBondIdrT: 615, couponIdrT: 610 },
];

export function FiscalSbnMaturityPanel({ seriesByCode, baselineMacro }: FiscalProps) {
  const fiscalSeries = seriesByCode["IDN_FISCAL_BALANCE_GDP"] ?? [];
  const primarySeries = seriesByCode["IDN_PRIMARY_BALANCE_GDP"] ?? [];
  const debtSeries = seriesByCode["IDN_GOVT_DEBT_GDP"] ?? [];

  const latestFiscal = fiscalSeries[fiscalSeries.length - 1]?.value ?? -2.3;
  const latestPrimary = primarySeries[primarySeries.length - 1]?.value ?? -0.15;
  const latestDebt = debtSeries[debtSeries.length - 1]?.value ?? baselineMacro.debtGdp ?? 39.2;

  // Interactive APBN sensitivity assumptions
  const [icpOilUsd, setIcpOilUsd] = useState(76);
  const [apbnUsdIdr, setApbnUsdIdr] = useState(Math.round(baselineMacro.usdIdr || 15890));
  const [gdpGrowthPct, setGdpGrowthPct] = useState(Number((baselineMacro.gdpYoy || 5.1).toFixed(1)));
  const [taxBuoyancyPp, setTaxBuoyancyPp] = useState(0);

  const apbnSim = useMemo(() => {
    // Baseline APBN assumptions: ICP $75, USD/IDR 15,890, GDP 5.1%
    const oilDelta = icpOilUsd - 75;
    const fxDeltaPer100 = (apbnUsdIdr - 15890) / 100;
    const gdpDelta = gdpGrowthPct - 5.1;

    // Estimated net fiscal impact (Rp Triliun, Nominal GDP ~ Rp 23,600T)
    // Oil +$1/bbl: +Rp 3.1T oil revenue vs -Rp 6.8T energy subsidy/comp -> net -Rp 3.7T
    // FX +Rp 100/USD: +Rp 1.8T oil/export tax vs -Rp 3.4T subsidy & external debt interest -> net -Rp 1.6T
    // GDP +0.1pp: +Rp 4.2T tax base buoyancy
    const netFiscalImpactT = -oilDelta * 3.7 - fxDeltaPer100 * 1.6 + gdpDelta * 42 + taxBuoyancyPp * 236;
    const nominalGdpT = 23600;
    const baseDeficitT = (latestFiscal / 100) * nominalGdpT;
    const projectedDeficitT = baseDeficitT + netFiscalImpactT;
    const projectedDeficitPct = Number(((projectedDeficitT / nominalGdpT) * 100).toFixed(2));
    const headroomTo3Pct = Number((3.0 + projectedDeficitPct).toFixed(2)); // e.g. 3.0 + (-2.4) = 0.6pp headroom
    const grossSbnIssuanceT = Math.round(Math.abs(projectedDeficitT) + SBN_MATURITY_SCHEDULE[0].domesticSbnIdrT + SBN_MATURITY_SCHEDULE[0].globalFxBondIdrT);

    return {
      netFiscalImpactT,
      projectedDeficitT,
      projectedDeficitPct,
      headroomTo3Pct,
      grossSbnIssuanceT,
    };
  }, [icpOilUsd, apbnUsdIdr, gdpGrowthPct, taxBuoyancyPp, latestFiscal]);

  const fiscalTrendOption = useMemo<echarts.EChartsCoreOption | null>(() => {
    if (!fiscalSeries.length) return null;
    return {
      ...TERMINAL_CHART_BASE,
      legend: { top: 0, textStyle: { color: "#4A4640", fontSize: 11 } },
      tooltip: {
        ...TERMINAL_CHART_BASE.tooltip,
        trigger: "axis",
        valueFormatter: (v: unknown) => (typeof v === "number" ? `${v.toFixed(2)}% PDB` : "—"),
      },
      grid: { top: 38, left: 48, right: 20, bottom: 26, containLabel: true },
      xAxis: {
        type: "category",
        data: fiscalSeries.map((p) => p.date),
        axisLabel: { color: "#59554E", fontSize: 10 },
      },
      yAxis: {
        type: "value",
        name: "% PDB",
        min: -3.5,
        max: 1.0,
        splitLine: { lineStyle: { color: "#D6D1C7", type: "dashed" } },
      },
      series: [
        {
          name: "Defisit Fiskal APBN (% PDB)",
          type: "bar",
          barMaxWidth: 24,
          data: fiscalSeries.map((p) => p.value),
          itemStyle: { color: "#E3120B", borderRadius: [0, 0, 3, 3] },
          markLine: {
            silent: true,
            symbol: "none",
            lineStyle: { color: "#75050A", type: "dashed", width: 2 },
            label: { formatter: "Batas UU Fiskal -3.0%", position: "insideEndTop", color: "#75050A", fontSize: 10, fontWeight: 700 },
            data: [{ yAxis: -3.0 }],
          },
        },
        {
          name: "Keseimbangan Primer (% PDB)",
          type: "line",
          smooth: 0.25,
          data: primarySeries.map((p) => p.value),
          lineStyle: { color: "#006BA2", width: 2.5 },
          itemStyle: { color: "#006BA2" },
        },
      ],
    };
  }, [fiscalSeries, primarySeries]);

  const maturityWallOption = useMemo<echarts.EChartsCoreOption>(
    () => ({
      ...TERMINAL_CHART_BASE,
      legend: { top: 0, textStyle: { color: "#4A4640", fontSize: 11 } },
      tooltip: {
        ...TERMINAL_CHART_BASE.tooltip,
        trigger: "axis",
        axisPointer: { type: "shadow" },
        valueFormatter: (v: unknown) => (typeof v === "number" ? `Rp ${v} Triliun` : "—"),
      },
      grid: { top: 38, left: 48, right: 20, bottom: 26, containLabel: true },
      xAxis: {
        type: "category",
        data: SBN_MATURITY_SCHEDULE.map((r) => r.year),
        axisLabel: { color: "#121212", fontFamily: "IBM Plex Mono", fontSize: 10, fontWeight: 600 },
      },
      yAxis: {
        type: "value",
        name: "Rp Triliun",
        splitLine: { lineStyle: { color: "#D6D1C7", type: "dashed" } },
      },
      series: [
        {
          name: "SBN Domestik Jatuh Tempo (IDR)",
          type: "bar",
          stack: "mat",
          barMaxWidth: 34,
          data: SBN_MATURITY_SCHEDULE.map((r) => r.domesticSbnIdrT),
          itemStyle: { color: "#006BA2" },
        },
        {
          name: "Obligasi Valas Global Jatuh Tempo",
          type: "bar",
          stack: "mat",
          barMaxWidth: 34,
          data: SBN_MATURITY_SCHEDULE.map((r) => r.globalFxBondIdrT),
          itemStyle: { color: "#E3120B", borderRadius: [3, 3, 0, 0] },
        },
        {
          name: "Beban Pembayaran Bunga Utang",
          type: "line",
          smooth: 0.25,
          data: SBN_MATURITY_SCHEDULE.map((r) => r.couponIdrT),
          lineStyle: { color: "#B45309", width: 2.5, type: "dashed" },
          itemStyle: { color: "#B45309" },
        },
      ],
    }),
    []
  );

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard
          title="Proyeksi Defisit APBN"
          value={`${apbnSim.projectedDeficitPct.toFixed(2)}%`}
          deltaTone={apbnSim.projectedDeficitPct <= -2.9 ? "negative" : apbnSim.projectedDeficitPct <= -2.5 ? "warning" : "positive"}
          deltaText={`Rp ${Math.abs(Math.round(apbnSim.projectedDeficitT))}T · Ruang UU: ${apbnSim.headroomTo3Pct.toFixed(2)}pp`}
          meta={["Batas Maks UU -3.0%"]}
        />
        <KpiCard
          title="Keseimbangan Primer"
          value={`${latestPrimary.toFixed(2)}%`}
          deltaTone={latestPrimary >= 0 ? "positive" : "warning"}
          deltaText={latestPrimary >= 0 ? "Surplus Primer" : "Defisit Primer Tipis"}
          meta={["DB Kemenkeu RI"]}
        />
        <KpiCard
          title="Rasio Utang Pemerintah"
          value={`${latestDebt.toFixed(1)}%`}
          deltaTone={latestDebt < 45 ? "positive" : "warning"}
          deltaText={`Sisa ruang ${(60 - latestDebt).toFixed(1)} pp vs UU 60%`}
          meta={["World Bank / DJPPR"]}
        />
        <KpiCard
          title="Est. Kebutuhan Lelang SBN Bruto"
          value={`Rp ${apbnSim.grossSbnIssuanceT}T`}
          meta={["Defisit + Jatuh Tempo 2026"]}
        />
      </div>

      {/* Interactive APBN Stress Controls + Charts */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="glass-bento space-y-3 p-4 lg:col-span-4">
          <div className="flex items-center justify-between">
            <h3 className="font-serif text-sm font-bold text-[#121212]">Simulator Sensitivitas APBN</h3>
            <button
              type="button"
              onClick={() => {
                setIcpOilUsd(76);
                setApbnUsdIdr(Math.round(baselineMacro.usdIdr || 15890));
                setGdpGrowthPct(Number((baselineMacro.gdpYoy || 5.1).toFixed(1)));
                setTaxBuoyancyPp(0);
              }}
              className="inline-flex items-center gap-1 rounded border border-[#D6D1C7] bg-white px-2 py-0.5 text-[10px] font-medium text-[#59554E] hover:border-[#E3120B]"
            >
              <RotateCcw className="h-3 w-3" /> Reset
            </button>
          </div>

          {[
            { label: "Asumsi Harga Minyak ICP", val: icpOilUsd, set: setIcpOilUsd, min: 55, max: 120, step: 1, unit: "USD/bbl" },
            { label: "Asumsi Kurs USD/IDR", val: apbnUsdIdr, set: setApbnUsdIdr, min: 14800, max: 17500, step: 50, unit: "IDR" },
            { label: "Pertumbuhan PDB Riil", val: gdpGrowthPct, set: setGdpGrowthPct, min: 3.0, max: 6.5, step: 0.1, unit: "%" },
            { label: "Tambahan Reformasi Pajak", val: taxBuoyancyPp, set: setTaxBuoyancyPp, min: -0.6, max: 0.8, step: 0.05, unit: "pp PDB" },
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

          <div className="rounded border border-[#D6D1C7]/80 bg-[#F4F1EA]/75 p-2.5 text-[11px] text-[#3F3D39]">
            <div className="flex items-center gap-1.5 font-semibold text-[#121212]">
              <ShieldAlert className="h-3.5 w-3.5 text-[#E3120B]" />
              Dampak Bersih ke Saldo APBN
            </div>
            <div className={`font-mono-tabular mt-1 text-sm font-bold ${apbnSim.netFiscalImpactT >= 0 ? "text-[#146C43]" : "text-[#B91C1C]"}`}>
              {apbnSim.netFiscalImpactT >= 0 ? "+" : ""}Rp {apbnSim.netFiscalImpactT.toFixed(1)} Triliun
            </div>
          </div>
        </div>

        <div className="space-y-4 lg:col-span-8">
          <ChartContainer
            title="Profil Jatuh Tempo SBN (Maturity Wall 2026–2032+) & Beban Bunga"
            subtitle="Komposisi SBN domestik IDR vs obligasi valas serta lintasan biaya bunga APBN (referensi DJPPR)"
            option={maturityWallOption}
            height={250}
          />
          <ChartContainer
            title="Lintasan Historis Defisit Fiskal & Keseimbangan Primer APBN (% PDB)"
            subtitle="Data kuartalan APBN Indonesia dengan garis pengaman batas legal defisit -3.0% PDB"
            option={fiscalTrendOption}
            height={230}
          />
        </div>
      </div>
    </div>
  );
}
