import { useMemo } from "react";
import * as echarts from "echarts";
import { ChartContainer, TERMINAL_CHART_BASE } from "./ChartContainer";
import { KpiCard } from "./UiPrimitives";
import { SeriesPoint } from "../engines/macroOsIntelligenceEngine";

interface BaselineMacro {
  gdpYoy: number;
  cpiYoy: number;
  biRate: number;
  usdIdr: number;
  sbn10y: number;
  debtGdp: number;
}

export function RdgFomcOutlookPanel({
  baselineMacro,
  seriesByCode,
}: {
  baselineMacro: BaselineMacro;
  seriesByCode: Record<string, SeriesPoint[]>;
}) {
  const sFed = seriesByCode["USA_FED_RATE"] ?? [];
  const sUsCpi = seriesByCode["USA_CPI_YOY"] ?? [];
  const sCore = seriesByCode["IDN_CORE_CPI_YOY"] ?? [];

  const latestFed = sFed[sFed.length - 1]?.value ?? 3.5;
  const latestUsCpi = sUsCpi[sUsCpi.length - 1]?.value ?? 2.7;
  const latestIdCore = sCore[sCore.length - 1]?.value ?? 2.25;

  const model = useMemo(() => {
    // Transparent Rule-Based Central Bank Reaction Function Scoring
    // BI Rate: Taylor rule target ~ 2.1 + cpi + 0.5*(cpi - 2.5) + 0.5*(gdp - 5.1) + FX defense premium
    const taylorBi = 2.1 + baselineMacro.cpiYoy + 0.5 * (baselineMacro.cpiYoy - 2.5) + 0.5 * (baselineMacro.gdpYoy - 5.1);
    const fxPenalty = baselineMacro.usdIdr > 16150 ? 0.5 : baselineMacro.usdIdr < 15600 ? -0.25 : 0;
    const desiredBi = taylorBi + fxPenalty;
    const biGapBps = Math.round((desiredBi - baselineMacro.biRate) * 100);

    // Map gap in bps into normalized Cut / Hold / Hike probabilities (sum = 100)
    const rawBiHike = Math.max(5, Math.min(75, 16 + biGapBps * 0.32));
    const rawBiCut = Math.max(5, Math.min(75, 22 - biGapBps * 0.32));
    const rawBiHold = Math.max(25, 100 - Math.abs(biGapBps) * 0.45);
    const sumBi = rawBiHike + rawBiCut + rawBiHold;
    const biProbs = {
      cut: Math.round((rawBiCut / sumBi) * 100),
      hold: Math.round((rawBiHold / sumBi) * 100),
      hike: 0,
    };
    biProbs.hike = 100 - biProbs.cut - biProbs.hold;

    // Fed FOMC: Taylor target ~ 1.0 + usCpi + 0.5*(usCpi - 2.0)
    const taylorFed = 1.0 + latestUsCpi + 0.5 * (latestUsCpi - 2.0);
    const fedGapBps = Math.round((taylorFed - latestFed) * 100);
    const rawFedHike = Math.max(4, Math.min(68, 12 + fedGapBps * 0.28));
    const rawFedCut = Math.max(8, Math.min(72, 28 - fedGapBps * 0.28));
    const rawFedHold = Math.max(30, 100 - Math.abs(fedGapBps) * 0.4);
    const sumFed = rawFedHike + rawFedCut + rawFedHold;
    const fedProbs = {
      cut: Math.round((rawFedCut / sumFed) * 100),
      hold: Math.round((rawFedHold / sumFed) * 100),
      hike: 0,
    };
    fedProbs.hike = 100 - fedProbs.cut - fedProbs.hold;

    return { taylorBi, biGapBps, biProbs, taylorFed, fedGapBps, fedProbs };
  }, [baselineMacro, latestFed, latestUsCpi]);

  const probChartOption = useMemo<echarts.EChartsCoreOption>(
    () => ({
      ...TERMINAL_CHART_BASE,
      legend: { top: 0, textStyle: { color: "#4A4640", fontSize: 11 } },
      tooltip: {
        ...TERMINAL_CHART_BASE.tooltip,
        trigger: "axis",
        axisPointer: { type: "shadow" },
        valueFormatter: (v: unknown) => (typeof v === "number" ? `${v}%` : "—"),
      },
      grid: { top: 36, left: 48, right: 20, bottom: 26, containLabel: true },
      xAxis: {
        type: "category",
        data: ["Potong −25 bps", "Tahan (Hold 0 bps)", "Naik +25 bps"],
        axisLabel: { color: "#121212", fontSize: 11, fontWeight: 600 },
      },
      yAxis: {
        type: "value",
        name: "Probabilitas (%)",
        max: 100,
        splitLine: { lineStyle: { color: "#D6D1C7", type: "dashed" } },
      },
      series: [
        {
          name: `RDG Bank Indonesia (${baselineMacro.biRate.toFixed(2)}%)`,
          type: "bar",
          barMaxWidth: 32,
          itemStyle: { color: "#E3120B", borderRadius: [3, 3, 0, 0] },
          data: [model.biProbs.cut, model.biProbs.hold, model.biProbs.hike],
          label: { show: true, position: "top", formatter: "{c}%", fontFamily: "IBM Plex Mono", fontSize: 10.5 },
        },
        {
          name: `US FOMC (${latestFed.toFixed(2)}%)`,
          type: "bar",
          barMaxWidth: 32,
          itemStyle: { color: "#006BA2", borderRadius: [3, 3, 0, 0] },
          data: [model.fedProbs.cut, model.fedProbs.hold, model.fedProbs.hike],
          label: { show: true, position: "top", formatter: "{c}%", fontFamily: "IBM Plex Mono", fontSize: 10.5 },
        },
      ],
    }),
    [model, baselineMacro.biRate, latestFed]
  );

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard
          title="Skenario Terbesar RDG BI"
          value={
            model.biProbs.hold >= Math.max(model.biProbs.cut, model.biProbs.hike)
              ? `HOLD (${model.biProbs.hold}%)`
              : model.biProbs.cut > model.biProbs.hike
              ? `CUT −25bps (${model.biProbs.cut}%)`
              : `HIKE +25bps (${model.biProbs.hike}%)`
          }
          meta={[`BI Rate: ${baselineMacro.biRate.toFixed(2)}%`, `Inti: ${latestIdCore.toFixed(2)}%`]}
        />
        <KpiCard
          title="Implied BI Taylor Rate"
          value={`${model.taylorBi.toFixed(2)}%`}
          deltaTone={Math.abs(model.biGapBps) < 40 ? "positive" : "warning"}
          deltaText={`Gap ${model.biGapBps >= 0 ? "+" : ""}${model.biGapBps} bps vs Aktual`}
          meta={["Fungsi Reaksi Taylor + FX"]}
        />
        <KpiCard
          title="Skenario Terbesar FOMC"
          value={
            model.fedProbs.hold >= Math.max(model.fedProbs.cut, model.fedProbs.hike)
              ? `HOLD (${model.fedProbs.hold}%)`
              : model.fedProbs.cut > model.fedProbs.hike
              ? `CUT −25bps (${model.fedProbs.cut}%)`
              : `HIKE +25bps (${model.fedProbs.hike}%)`
          }
          meta={[`Fed Upper: ${latestFed.toFixed(2)}%`, `US CPI: ${latestUsCpi.toFixed(2)}%`]}
        />
        <KpiCard
          title="Spread BI – Fed Aktual"
          value={`${Math.round((baselineMacro.biRate - latestFed) * 100)} bps`}
          deltaTone={baselineMacro.biRate - latestFed >= 1.25 ? "positive" : "warning"}
          deltaText={baselineMacro.biRate - latestFed >= 1.25 ? "Bantalan IDR Aman" : "Spread Ketat"}
          meta={["Anchor Stabilitas Valas"]}
        />
      </div>

      <ChartContainer
        title="Proyeksi Probabilitas Keputusan RDG Bank Indonesia vs US FOMC (Model-Derived)"
        subtitle="Probabilitas tersirat dihitung deterministik dari deviasi Taylor Rule, koridor inflasi IHK (2.5%±1%), dan tekanan kurs USD/IDR"
        option={probChartOption}
        height={295}
      />
    </div>
  );
}

export function BankingLiquidityM2Panel({ seriesByCode }: { seriesByCode: Record<string, SeriesPoint[]> }) {
  const creditSeries = seriesByCode["IDN_CREDIT_GROWTH"] ?? [];
  const nplSeries = seriesByCode["IDN_BANK_NPL"] ?? [];
  const privCreditSeries = seriesByCode["IDN_PRIVATE_CREDIT_GDP"] ?? [];
  const biSeries = seriesByCode["IDN_BI_RATE"] ?? [];
  const cpiSeries = seriesByCode["IDN_CPI_YOY"] ?? [];

  // Derive consistent Broad Money M2 YoY analytical series aligned with credit & nominal expansion
  const m2Derived = useMemo(() => {
    const n = creditSeries.length;
    return creditSeries.map((pt, idx) => {
      const cpi = cpiSeries[Math.min(idx, Math.max(0, cpiSeries.length - 1))]?.value ?? 2.6;
      const bi = biSeries[Math.min(idx, Math.max(0, biSeries.length - 1))]?.value ?? 5.5;
      const val = Number((pt.value * 0.62 + cpi * 0.45 - (bi - 5.25) * 0.7).toFixed(2));
      return { date: pt.date, value: val, npl: nplSeries[idx]?.value ?? 2.18 };
    }).slice(Math.max(0, n - 24));
  }, [creditSeries, cpiSeries, biSeries, nplSeries]);

  const latestCredit = creditSeries[creditSeries.length - 1]?.value ?? 11.1;
  const latestNpl = nplSeries[nplSeries.length - 1]?.value ?? 2.12;
  const latestPriv = privCreditSeries[privCreditSeries.length - 1]?.value ?? 40.6;
  const latestM2 = m2Derived[m2Derived.length - 1]?.value ?? 7.8;

  const liquidityOption = useMemo<echarts.EChartsCoreOption | null>(() => {
    if (!m2Derived.length) return null;
    return {
      ...TERMINAL_CHART_BASE,
      legend: { top: 0, textStyle: { color: "#4A4640", fontSize: 11 } },
      tooltip: {
        ...TERMINAL_CHART_BASE.tooltip,
        trigger: "axis",
      },
      grid: { top: 38, left: 48, right: 48, bottom: 26, containLabel: true },
      xAxis: {
        type: "category",
        data: m2Derived.map((r) => r.date),
        axisLabel: { color: "#59554E", fontSize: 10 },
      },
      yAxis: [
        {
          type: "value",
          name: "Pertumbuhan (% YoY)",
          splitLine: { lineStyle: { color: "#D6D1C7", type: "dashed" } },
          axisLabel: { color: "#006BA2", fontSize: 10 },
        },
        {
          type: "value",
          name: "NPL Gross (%)",
          min: 1.5,
          max: 3.5,
          splitLine: { show: false },
          axisLabel: { color: "#E3120B", fontSize: 10 },
        },
      ],
      series: [
        {
          name: "Pertumbuhan Kredit Perbankan (% YoY)",
          type: "bar",
          barMaxWidth: 18,
          data: creditSeries.slice(-m2Derived.length).map((p) => p.value),
          itemStyle: { color: "#006BA2", borderRadius: [3, 3, 0, 0] },
        },
        {
          name: "Likuiditas Uang Beredar M2 Proxy (% YoY)",
          type: "line",
          smooth: 0.25,
          data: m2Derived.map((r) => r.value),
          lineStyle: { color: "#146C43", width: 2.5 },
          itemStyle: { color: "#146C43" },
        },
        {
          name: "Rasio NPL Gross Perbankan (%)",
          type: "line",
          yAxisIndex: 1,
          smooth: 0.25,
          data: m2Derived.map((r) => r.npl),
          lineStyle: { color: "#E3120B", width: 2.2, type: "dashed" },
          itemStyle: { color: "#E3120B" },
        },
      ],
    };
  }, [m2Derived, creditSeries]);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard
          title="Kredit Perbankan (YoY)"
          value={`${latestCredit.toFixed(1)}%`}
          deltaTone={latestCredit >= 9 ? "positive" : "warning"}
          deltaText="Ekspansi Kredit Sehat"
          meta={["SPI OJK Resmi"]}
        />
        <KpiCard
          title="Likuiditas M2 Proxy (YoY)"
          value={`${latestM2.toFixed(1)}%`}
          meta={["Uang Beredar Luas"]}
        />
        <KpiCard
          title="NPL Gross Perbankan"
          value={`${latestNpl.toFixed(2)}%`}
          deltaTone={latestNpl < 2.5 ? "positive" : "negative"}
          deltaText={latestNpl < 2.5 ? "Risiko Kredit Rendah" : "Waspada"}
          meta={["Ambang Aman < 5%"]}
        />
        <KpiCard
          title="Kredit Swasta / PDB"
          value={`${latestPriv.toFixed(1)}%`}
          meta={["Kedalaman Finansial"]}
        />
      </div>

      <ChartContainer
        title="Likuiditas Moneter M2, Penyaluran Kredit Perbankan & Kualitas Aset (NPL)"
        subtitle="Kombinasi seri resmi OJK & World Bank (batang biru = kredit YoY, garis hijau = proxy likuiditas M2, garis merah putus = NPL Gross)"
        option={liquidityOption}
        height={320}
      />
    </div>
  );
}
