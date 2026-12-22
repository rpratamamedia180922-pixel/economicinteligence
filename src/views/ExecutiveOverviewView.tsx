import { useMemo, useState } from "react";
import * as echarts from "echarts";
import bentoVisualImg from "../assets/images/econ_bento_visual_1797942513252.jpg";
import { ChartContainer, TERMINAL_CHART_BASE } from "../components/ChartContainer";
import { KpiCard, SectionHeader } from "../components/UiPrimitives";
import { formatNumber, formatSignedPct } from "../lib/formatters";
import { useAppStore } from "../store/useAppStore";

interface AnalyticsPayload {
  seriesByCode: Record<string, Array<{ date: string; value: number }>>;
  calculations: {
    realBiRate: { output: number; formulaExpression: string; period: string };
    regime: { output: string; inputs: Record<string, unknown> };
    fxReturn: { output: number; period: string };
    fxVolatility: { output: number };
    brentVolatility: { output: number };
    companyInflation: { output: number };
  };
  correlationMatrix: Array<{ x: string; y: string; value: number }>;
  correlationCodes: string[];
}

export function ExecutiveOverviewView({
  analytics,
  loading,
  alertsCount,
  onNavigate,
}: {
  analytics: AnalyticsPayload | null;
  loading: boolean;
  alertsCount: number;
  onNavigate: (nav: "forecasting" | "ai_workspace" | "risk_radar" | "data_center" | "analytics_overview") => void;
}) {
  const { indicators, language, periodFilter } = useAppStore();
  const [selectedCode, setSelectedCode] = useState<string>("FX_USD_IDR");

  const getInd = (code: string) => indicators.find((i) => i.code === code);
  const cpi = getInd("IDN_CPI_YOY");
  const biRate = getInd("IDN_BI_RATE");
  const fxUsd = getInd("FX_USD_IDR");
  const gdp = getInd("IDN_GDP_YOY");

  const sliceCount = periodFilter === "6M" ? 6 : periodFilter === "12M" ? 12 : 24;

  const mainSeriesOption = useMemo<echarts.EChartsCoreOption | null>(() => {
    if (!analytics) return null;
    const raw = analytics.seriesByCode[selectedCode] ?? [];
    if (raw.length === 0) return null;
    const sliced = raw.slice(-sliceCount);
    return {
      ...TERMINAL_CHART_BASE,
      xAxis: {
        type: "category",
        data: sliced.map((p) => p.date),
        axisLine: { lineStyle: { color: "#D6D1C7" } },
        axisLabel: { color: "#59554E", fontSize: 11 },
      },
      yAxis: {
        type: "value",
        scale: true,
        splitLine: { lineStyle: { color: "#D6D1C7", type: "dashed" } },
        axisLabel: { color: "#59554E", fontSize: 11 },
      },
      series: [
        {
          name: selectedCode,
          type: "line",
          smooth: 0.25,
          data: sliced.map((p) => p.value),
          lineStyle: { color: "#E3120B", width: 2.5 },
          itemStyle: { color: "#E3120B" },
          areaStyle: {
            color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: "rgba(101, 120, 255, 0.28)" },
              { offset: 1, color: "rgba(101, 120, 255, 0.01)" },
            ]),
          },
        },
      ],
    };
  }, [analytics, selectedCode, sliceCount]);

  const corrOption = useMemo<echarts.EChartsCoreOption | null>(() => {
    if (!analytics || !analytics.correlationMatrix.length) return null;
    const codes = analytics.correlationCodes.map((c) => c.replace("IDN_", "").replace("FX_", "").replace("CMDTY_", ""));
    const data = analytics.correlationMatrix.map((item) => [
      analytics.correlationCodes.indexOf(item.x),
      analytics.correlationCodes.indexOf(item.y),
      Number(item.value.toFixed(2)),
    ]);
    return {
      backgroundColor: "transparent",
      tooltip: {
        position: "top",
        backgroundColor: "#F7F5F0",
        borderColor: "#D6D1C7",
        textStyle: { color: "#121212", fontSize: 12 },
      },
      grid: { top: 16, bottom: 42, left: 72, right: 16 },
      xAxis: {
        type: "category",
        data: codes,
        axisLabel: { color: "#59554E", fontSize: 10 },
        axisLine: { lineStyle: { color: "#D6D1C7" } },
      },
      yAxis: {
        type: "category",
        data: codes,
        axisLabel: { color: "#59554E", fontSize: 10 },
        axisLine: { lineStyle: { color: "#D6D1C7" } },
      },
      visualMap: {
        min: -1,
        max: 1,
        calculable: false,
        show: false,
        inRange: {
          color: ["#F3C2C0", "#F7F5F0", "#B8D7E8"],
        },
      },
      series: [
        {
          type: "heatmap",
          data,
          label: { show: true, color: "#121212", fontSize: 11, fontFamily: "IBM Plex Mono" },
          itemStyle: { borderColor: "#FFFFFF", borderWidth: 2 },
        },
      ],
    };
  }, [analytics]);

  return (
    <div className="space-y-3.5">
      <SectionHeader
        title={language === "en" ? "Executive Macroeconomic Overview" : "Ringkasan Eksekutif Makroekonomi"}
        subtitle={`Rezim Makro: ${analytics?.calculations.regime.output ?? "Memuat..."} · ${indicators.length} indikator ekonomi aktif (Indonesia & Global)`}
        actions={
          <>
            <button
              type="button"
              onClick={() => onNavigate("analytics_overview")}
              className="rounded-md border border-[#D6D1C7] bg-white/80 px-3.5 py-2 text-xs font-medium text-[#121212] backdrop-blur-sm transition-all hover:border-[#E3120B] hover:bg-white whitespace-nowrap"
            >
              Analitik Ekonometrika
            </button>
            <button
              type="button"
              onClick={() => onNavigate("ai_workspace")}
              className="btn-red-gradient rounded-md px-3.5 py-2 text-xs font-semibold whitespace-nowrap"
            >
              Riset Ekonomi AI
            </button>
          </>
        }
      />

      {/* 4 Primary Macro KPIs */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          title="Inflasi IHK Indonesia (YoY)"
          value={cpi?.latestValue !== null && cpi?.latestValue !== undefined ? `${formatNumber(cpi.latestValue)}%` : "—"}
          deltaText={cpi?.delta !== null && cpi?.delta !== undefined ? `${cpi.delta >= 0 ? "+" : ""}${cpi.delta.toFixed(2)} pp` : undefined}
          deltaTone={cpi?.delta && cpi.delta > 0.2 ? "warning" : "positive"}
          meta={[cpi?.sourceCode ?? "BPS_IDN", cpi?.latestDate ?? "—", cpi?.frequency ?? "Monthly"]}
          active={selectedCode === "IDN_CPI_YOY"}
          onClick={() => setSelectedCode("IDN_CPI_YOY")}
        />
        <KpiCard
          title="Suku Bunga BI Rate & Real Rate"
          value={biRate?.latestValue !== null && biRate?.latestValue !== undefined ? `${formatNumber(biRate.latestValue)}%` : "—"}
          deltaText={`Real: ${formatNumber(analytics?.calculations.realBiRate.output)}%`}
          deltaTone="neutral"
          meta={[biRate?.sourceCode ?? "BANK_INDONESIA", biRate?.latestDate ?? "—", "Fisher Exact"]}
          active={selectedCode === "IDN_BI_RATE"}
          onClick={() => setSelectedCode("IDN_BI_RATE")}
        />
        <KpiCard
          title="Kurs Spot USD/IDR"
          value={fxUsd?.latestValue !== null && fxUsd?.latestValue !== undefined ? `Rp ${formatNumber(fxUsd.latestValue, 0)}` : "—"}
          deltaText={formatSignedPct(analytics?.calculations.fxReturn.output)}
          deltaTone={(analytics?.calculations.fxReturn.output ?? 0) > 0.5 ? "negative" : "positive"}
          meta={[`Volatilitas Ann: ${formatNumber(analytics?.calculations.fxVolatility.output)}%`, fxUsd?.latestDate ?? "—"]}
          active={selectedCode === "FX_USD_IDR"}
          onClick={() => setSelectedCode("FX_USD_IDR")}
        />
        <KpiCard
          title="Pertumbuhan PDB Riil (YoY)"
          value={gdp?.latestValue !== null && gdp?.latestValue !== undefined ? `${formatNumber(gdp.latestValue)}%` : "—"}
          deltaText={gdp?.surprise !== null && gdp?.surprise !== undefined ? `Surprise: ${gdp.surprise >= 0 ? "+" : ""}${gdp.surprise.toFixed(2)}pp` : undefined}
          deltaTone="positive"
          meta={[gdp?.sourceCode ?? "BPS_IDN", gdp?.latestDate ?? "—", `${alertsCount} Peringatan Aktif`]}
          active={selectedCode === "IDN_GDP_YOY"}
          onClick={() => setSelectedCode("IDN_GDP_YOY")}
        />
      </div>

      {/* Asymmetric Bento Grid: Main Chart + Visual Editorial Spotlight + Correlation Matrix */}
      <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-8">
          <ChartContainer
            title={`Tren Historis: ${getInd(selectedCode)?.name ?? selectedCode}`}
            subtitle={`Sumber: ${getInd(selectedCode)?.sourceCode ?? "Official"} · Satuan: ${getInd(selectedCode)?.unit ?? ""}`}
            option={mainSeriesOption}
            loading={loading}
            rightSlot={
              <select
                value={selectedCode}
                onChange={(e) => setSelectedCode(e.target.value)}
                className="rounded-md border border-[#D6D1C7] bg-white/85 px-2.5 py-1 text-xs text-[#121212] outline-none focus:border-[#E3120B]"
              >
                {indicators.map((ind) => (
                  <option key={ind.code} value={ind.code}>
                    {ind.code} — {ind.name}
                  </option>
                ))}
              </select>
            }
          />
        </div>

        <div className="lg:col-span-4 flex flex-col">
          <div className="hub-hero-banner flex h-full flex-col justify-between overflow-hidden">
            <img
              src={bentoVisualImg}
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#75050A]/92 via-[#B91C1C]/62 to-[#121212]/28"
            />
            <div className="relative z-10 flex h-full flex-col justify-between p-4 text-white">
              <div className="flex items-center justify-between gap-2 text-[11px] font-medium text-white/90">
                <span>Macroeconomic Brief</span>
                <span className="font-mono-tabular">{indicators.length} Seri Aktif</span>
              </div>
              <div className="mt-8">
                <div className="font-serif text-lg font-bold leading-snug tracking-tight">
                  {analytics?.calculations.regime.output ?? "Rezim Makro Terkalibrasi"}
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-white/90">
                  Real BI Rate di {formatNumber(analytics?.calculations.realBiRate.output)}% dengan {alertsCount} peringatan risiko makro aktif yang dipantau lintas hub.
                </p>
                <div className="mt-3.5 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => onNavigate("forecasting")}
                    className="rounded-md border border-white/35 bg-white/15 px-2.5 py-2 text-left text-[11px] font-semibold text-white backdrop-blur-md transition-colors hover:bg-white/25"
                  >
                    Proyeksi &amp; Nowcast
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate("risk_radar")}
                    className="rounded-md border border-white/35 bg-white/15 px-2.5 py-2 text-left text-[11px] font-semibold text-white backdrop-blur-md transition-colors hover:bg-white/25"
                  >
                    Radar Risiko ({alertsCount})
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bento Row 2: Correlation Matrix + Quick Macro Snapshot Table */}
      <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-12 items-start">
        <div className="lg:col-span-5">
          <ChartContainer
            title="Matriks Korelasi Faktor Makro (24M)"
            subtitle="Korelasi Pearson antar inflasi, suku bunga, kurs, energi, dan PMI"
            option={corrOption}
            loading={loading}
          />
        </div>

        <div className="glass-bento lg:col-span-7 p-4">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#D6D1C7] pb-3">
          <div>
            <h3 className="text-sm font-semibold text-[#121212]">
              Ikhtisar Indikator Makroekonomi Utama
            </h3>
            <p className="text-xs text-[#59554E]">
              Pembacaan terbaru seluruh seri ekonomi domestik & global langsung dari sumber resmi
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onNavigate("forecasting")}
              className="rounded border border-[#D6D1C7] px-3 py-1.5 text-xs font-medium text-[#121212] hover:bg-[#FAF8F4] whitespace-nowrap"
            >
              Lihat Forecast Makro
            </button>
            <button
              type="button"
              onClick={() => onNavigate("data_center")}
              className="rounded border border-[#D6D1C7] px-3 py-1.5 text-xs font-medium text-[#121212] hover:bg-[#FAF8F4] whitespace-nowrap"
            >
              Buka Data Center
            </button>
            <button
              type="button"
              onClick={() => onNavigate("risk_radar")}
              className="rounded border border-[#D6D1C7] px-3 py-1.5 text-xs font-medium text-[#121212] hover:bg-[#FAF8F4] whitespace-nowrap"
            >
              Peringatan Makro ({alertsCount})
            </button>
          </div>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#D6D1C7] text-[#59554E]">
              <tr>
                <th className="py-2 pr-3 font-medium">Kode</th>
                <th className="py-2 pr-3 font-medium">Indikator</th>
                <th className="py-2 pr-3 font-medium">Negara</th>
                <th className="py-2 pr-3 font-medium">Kategori</th>
                <th className="py-2 pr-3 text-right font-medium">Nilai Terbaru</th>
                <th className="py-2 pr-3 text-right font-medium">Perubahan</th>
                <th className="py-2 pr-3 font-medium">Periode</th>
                <th className="py-2 font-medium">Sumber</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D6D1C7]/50">
              {indicators.slice(0, 12).map((ind) => (
                <tr
                  key={ind.code}
                  onClick={() => setSelectedCode(ind.code)}
                  className="cursor-pointer hover:bg-[#FAF8F4]"
                >
                  <td className="font-mono-tabular py-2 pr-3 font-semibold text-[#E3120B]">{ind.code}</td>
                  <td className="py-2 pr-3 text-[#121212]">{ind.name}</td>
                  <td className="py-2 pr-3 text-[#59554E]">{ind.countryCode}</td>
                  <td className="py-2 pr-3 capitalize text-[#59554E]">{ind.category.replace("_", " ")}</td>
                  <td className="font-mono-tabular py-2 pr-3 text-right font-semibold text-[#121212]">
                    {ind.latestValue !== null ? `${formatNumber(ind.latestValue)} ${ind.unit}` : "—"}
                  </td>
                  <td
                    className={`font-mono-tabular py-2 pr-3 text-right ${
                      ind.delta === null
                        ? "text-[#59554E]"
                        : ind.delta >= 0
                        ? "text-[#006BA2]"
                        : "text-[#B91C1C]"
                    }`}
                  >
                    {ind.delta !== null ? `${ind.delta >= 0 ? "+" : ""}${ind.delta.toFixed(2)}` : "—"}
                  </td>
                  <td className="font-mono-tabular py-2 pr-3 text-[#59554E]">{ind.latestDate ?? "—"}</td>
                  <td className="py-2 text-[#59554E]">{ind.sourceCode}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        </div>
      </div>
    </div>
  );
}
