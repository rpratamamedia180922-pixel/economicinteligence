import { useMemo, useState } from "react";
import * as echarts from "echarts";
import { ChartContainer, TERMINAL_CHART_BASE } from "../components/ChartContainer";
import { ModuleIntelligencePanel } from "../components/ModuleIntelligencePanel";
import { KpiCard, SectionHeader } from "../components/UiPrimitives";
import {
  calcAnnualizedVolatility,
  calcFxReturn,
  calcRealInterestRate,
} from "../engines/economicCalculations";
import type { Phase3ModuleId } from "../engines/phase3DomainAnalytics";
import { formatNumber, formatSignedPct } from "../lib/formatters";
import { NavSectionId, useAppStore } from "../store/useAppStore";
import { SectorDeepAnalyticsView } from "./SectorDeepAnalyticsView";

const SECTION_TO_P3_ID: Record<string, Phase3ModuleId> = {
  inflation: "P3.02",
  interest_rates: "P3.03",
  fx_intelligence: "P3.04",
  commodities: "P3.05",
  gdp_growth: "P3.06",
  labor: "P3.07",
  industry: "P3.08",
  global_macro: "P3.09",
};

const MODULE_META: Record<string, { title: string; subtitle: string; category: string }> = {
  inflation: {
    title: "Module 02 — Inflation & Purchasing Power Intelligence",
    subtitle: "CPI Headline, Core CPI, Food Inflation, dan PPI Produsen Indonesia untuk pemantauan daya beli & tekanan harga",
    category: "inflation",
  },
  interest_rates: {
    title: "Module 03 — Interest Rate & Yield Curve Intelligence",
    subtitle: "BI Rate, Fed Funds Rate, SBN Yield Curve 2Y/10Y, dan Real Interest Rate (Fisher Exact)",
    category: "interest_rate",
  },
  fx_intelligence: {
    title: "Module 04 — FX & Currency Intelligence",
    subtitle: "Spot USD/IDR, Cross Rates (EUR, CNY, SGD), momentum perubahan nilai tukar, dan volatilitas tahunan",
    category: "fx",
  },
  commodities: {
    title: "Module 05 — Commodity & Energy Intelligence",
    subtitle: "Brent Crude Oil, Thermal Coal Newcastle, CPO, Emas XAU, dan Tembaga LME di pasar global",
    category: "commodity",
  },
  gdp_growth: {
    title: "Module 06 — GDP & Macroeconomic Growth",
    subtitle: "Real GDP Indonesia, Konsumsi Rumah Tangga, Investasi (PMTB), dan dinamika pertumbuhan agregat",
    category: "gdp",
  },
  labor: {
    title: "Module 07 — Labor & Wage Intelligence",
    subtitle: "Tingkat Pengangguran Terbuka (TPT), Pertumbuhan Upah Nominal, dan perbandingan daya beli riil",
    category: "labor",
  },
  industry: {
    title: "Module 08 — Industry & Sector Intelligence",
    subtitle: "PMI Manufaktur, spread harga produsen terhadap konsumen (PPI–CPI), dan siklus aktivitas sektoral",
    category: "industry",
  },
  global_macro: {
    title: "Module 09 — Global Economic Intelligence",
    subtitle: "Pertumbuhan PDB Global, Amerika Serikat, Tiongkok, diferensial suku bunga bank sentral, dan dinamika eksternal",
    category: "global",
  },
};

export function MacroSectorViews({
  section,
  seriesByCode,
  loading,
}: {
  section: NavSectionId;
  seriesByCode: Record<string, Array<{ date: string; value: number }>>;
  loading: boolean;
}) {
  const { indicators, periodFilter } = useAppStore();
  const meta = MODULE_META[section] ?? MODULE_META.inflation;
  const sliceCount = periodFilter === "6M" ? 6 : periodFilter === "12M" ? 12 : 24;

  const sectorIndicators = useMemo(() => {
    return indicators.filter((ind) => ind.category === meta.category);
  }, [indicators, meta.category]);

  const multiLineOption = useMemo<echarts.EChartsCoreOption | null>(() => {
    if (sectorIndicators.length === 0) return null;
    const primary = sectorIndicators[0];
    const baseSeries = (seriesByCode[primary.code] ?? []).slice(-sliceCount);
    if (baseSeries.length === 0) return null;

    const palette = ["#E3120B", "#006BA2", "#B45309", "#B91C1C", "#A78BFA"];
    const dates = baseSeries.map((p) => p.date);

    // If scales differ widely (e.g. commodities Brent 74 vs Gold 3070), normalize or pick top 3 compatible
    const seriesList = sectorIndicators.slice(0, 4).map((ind, idx) => {
      const pts = (seriesByCode[ind.code] ?? []).slice(-sliceCount);
      return {
        name: ind.code,
        type: "line",
        smooth: 0.25,
        data: pts.map((p) => p.value),
        lineStyle: { color: palette[idx % palette.length], width: 2 },
        itemStyle: { color: palette[idx % palette.length] },
      };
    });

    return {
      ...TERMINAL_CHART_BASE,
      legend: {
        top: 0,
        textStyle: { color: "#59554E", fontSize: 11 },
      },
      grid: { top: 38, left: 52, right: 20, bottom: 28, containLabel: true },
      xAxis: {
        type: "category",
        data: dates,
        axisLabel: { color: "#59554E", fontSize: 11 },
        axisLine: { lineStyle: { color: "#D6D1C7" } },
      },
      yAxis: {
        type: "value",
        scale: true,
        splitLine: { lineStyle: { color: "#D6D1C7", type: "dashed" } },
        axisLabel: { color: "#59554E", fontSize: 11 },
      },
      series: seriesList,
    };
  }, [sectorIndicators, seriesByCode, sliceCount]);

  // Special Yield Curve chart for Module 03
  const yieldCurveOption = useMemo<echarts.EChartsCoreOption | null>(() => {
    if (section !== "interest_rates") return null;
    const sbn2 = indicators.find((i) => i.code === "IDN_SBN_2Y")?.latestValue ?? 5.88;
    const sbn10 = indicators.find((i) => i.code === "IDN_SBN_10Y")?.latestValue ?? 6.46;
    const bi = indicators.find((i) => i.code === "IDN_BI_RATE")?.latestValue ?? 5.0;
    const ust10 = indicators.find((i) => i.code === "USA_UST_10Y")?.latestValue ?? 3.9;
    const fed = indicators.find((i) => i.code === "USA_FED_RATE")?.latestValue ?? 3.5;

    return {
      ...TERMINAL_CHART_BASE,
      legend: { top: 0, textStyle: { color: "#59554E", fontSize: 11 } },
      grid: { top: 38, left: 48, right: 20, bottom: 28, containLabel: true },
      xAxis: {
        type: "category",
        data: ["Policy Rate", "2Y Benchmark", "5Y Interpolated", "10Y Benchmark"],
        axisLabel: { color: "#59554E", fontSize: 11 },
        axisLine: { lineStyle: { color: "#D6D1C7" } },
      },
      yAxis: {
        type: "value",
        min: 3,
        max: 8,
        axisLabel: { color: "#59554E", fontSize: 11, formatter: "{value}%" },
        splitLine: { lineStyle: { color: "#D6D1C7", type: "dashed" } },
      },
      series: [
        {
          name: "Indonesia (SBN / BI)",
          type: "line",
          smooth: 0.3,
          data: [bi, sbn2, Number(((sbn2 + sbn10) / 2).toFixed(2)), sbn10],
          lineStyle: { color: "#006BA2", width: 2.5 },
          itemStyle: { color: "#006BA2" },
        },
        {
          name: "United States (UST / Fed)",
          type: "line",
          smooth: 0.3,
          data: [fed, Number((fed + 0.15).toFixed(2)), Number(((fed + ust10) / 2).toFixed(2)), ust10],
          lineStyle: { color: "#E3120B", width: 2.5 },
          itemStyle: { color: "#E3120B" },
        },
      ],
    };
  }, [section, indicators]);

  // Pure macroeconomic statistics & spreads
  const cpiVal = indicators.find((i) => i.code === "IDN_CPI_YOY")?.latestValue ?? 2.76;
  const coreCpiVal = indicators.find((i) => i.code === "IDN_CORE_CPI")?.latestValue ?? 2.1;
  const ppiVal = indicators.find((i) => i.code === "IDN_PPI_YOY")?.latestValue ?? 3.4;
  const biVal = indicators.find((i) => i.code === "IDN_BI_RATE")?.latestValue ?? 5.0;
  const fedVal = indicators.find((i) => i.code === "USA_FED_RATE")?.latestValue ?? 3.5;

  const headlineCoreSpread = cpiVal - coreCpiVal;
  const ppiCpiSpread = ppiVal - cpiVal;
  const biFedSpread = biVal - fedVal;
  const realRateCalc = calcRealInterestRate(biVal, cpiVal, "Current");
  const fxSeries = (seriesByCode["FX_USD_IDR"] ?? []).map((p) => p.value);
  const fxVol = calcAnnualizedVolatility(fxSeries, 12, "24M");
  const fxRet =
    fxSeries.length >= 2
      ? calcFxReturn(fxSeries[fxSeries.length - 1], fxSeries[fxSeries.length - 2], "MoM")
      : null;

  return (
    <div className="space-y-6">
      <SectionHeader title={meta.title} subtitle={meta.subtitle} />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {sectorIndicators.map((ind) => (
          <KpiCard
            key={ind.code}
            title={ind.name}
            value={ind.latestValue !== null ? `${formatNumber(ind.latestValue)} ${ind.unit}` : "—"}
            deltaText={
              ind.delta !== null
                ? `${ind.delta >= 0 ? "+" : ""}${ind.delta.toFixed(2)}`
                : undefined
            }
            deltaTone={
              ind.delta === null
                ? "neutral"
                : ind.category === "gdp" || ind.category === "industry"
                ? ind.delta >= 0
                  ? "positive"
                  : "negative"
                : ind.delta > 0
                ? "warning"
                : "positive"
            }
            meta={[ind.countryCode, ind.sourceCode, ind.latestDate ?? "—"]}
          />
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className={section === "interest_rates" ? "lg:col-span-6" : "lg:col-span-8"}>
          <ChartContainer
            title={`Perbandingan Seri Waktu — ${meta.category.toUpperCase()}`}
            subtitle="Data terpusat dari PostgreSQL · Periode terkendali dari selector toolbar"
            option={multiLineOption}
            loading={loading}
          />
        </div>

        <div className={section === "interest_rates" ? "lg:col-span-6" : "lg:col-span-4"}>
          {section === "interest_rates" ? (
            <ChartContainer
              title="Kurva Imbal Hasil Obligasi (SBN vs US Treasury)"
              subtitle={`Real BI Rate (Fisher Exact): ${formatNumber(realRateCalc.output)}%`}
              option={yieldCurveOption}
              loading={loading}
            />
          ) : (
            <div className="h-full rounded-none border border-[#D6D1C7] bg-[#FFFFFF] p-5">
              <h3 className="text-sm font-semibold text-[#121212]">
                Ringkasan Statistik Makroekonomi
              </h3>
              <p className="mt-1 text-xs text-[#59554E]">
                Metrik perbandingan & spread indikator ({periodFilter})
              </p>

              {section === "inflation" && (
                <div className="mt-4 space-y-3 text-xs">
                  <div className="flex justify-between">
                    <span className="text-[#59554E]">Spread Headline vs Core CPI</span>
                    <span className="font-mono-tabular font-semibold text-[#B45309]">
                      {headlineCoreSpread >= 0 ? "+" : ""}{formatNumber(headlineCoreSpread)} pp
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#59554E]">Spread PPI vs CPI</span>
                    <span className="font-mono-tabular font-semibold text-[#121212]">
                      {ppiCpiSpread >= 0 ? "+" : ""}{formatNumber(ppiCpiSpread)} pp
                    </span>
                  </div>
                  <div className="flex justify-between border-t border-[#D6D1C7] pt-3">
                    <span className="text-[#59554E]">Suku Bunga Riil (Fisher Exact)</span>
                    <span className="font-mono-tabular font-semibold text-[#006BA2]">
                      {formatNumber(realRateCalc.output)}%
                    </span>
                  </div>
                  <p className="text-[11px] leading-relaxed text-[#59554E]">
                    Selisih positif PPI terhadap CPI menunjukkan tekanan harga di tingkat produsen cenderung lebih tinggi dibanding inflasi konsumen.
                  </p>
                </div>
              )}

              {section === "fx_intelligence" && (
                <div className="mt-4 space-y-3 text-xs">
                  <div className="flex justify-between">
                    <span className="text-[#59554E]">Return USD/IDR MoM</span>
                    <span className="font-mono-tabular font-semibold text-[#121212]">
                      {formatSignedPct(fxRet?.output)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#59554E]">Volatilitas Tahunan (24M)</span>
                    <span className="font-mono-tabular font-semibold text-[#B45309]">
                      {formatNumber(fxVol.output)}%
                    </span>
                  </div>
                  <div className="flex justify-between border-t border-[#D6D1C7] pt-3">
                    <span className="text-[#59554E]">Diferensial BI Rate – Fed Funds</span>
                    <span className="font-mono-tabular font-semibold text-[#006BA2]">
                      {biFedSpread >= 0 ? "+" : ""}{formatNumber(biFedSpread)} pp
                    </span>
                  </div>
                  <p className="text-[11px] leading-relaxed text-[#59554E]">
                    Selisih imbal hasil kebijakan moneter menjadi salah satu faktor pemantauan stabilitas kurs dan arus modal eksternal.
                  </p>
                </div>
              )}

              {section !== "inflation" && section !== "fx_intelligence" && (
                <div className="mt-4 space-y-2.5 text-xs">
                  {sectorIndicators.slice(0, 5).map((ind) => {
                    const pts = (seriesByCode[ind.code] ?? []).slice(-sliceCount).map((p) => p.value);
                    const minV = pts.length ? Math.min(...pts) : null;
                    const maxV = pts.length ? Math.max(...pts) : null;
                    return (
                      <div key={ind.code} className="rounded border border-[#D6D1C7]/60 bg-[#F4F1EA] px-3 py-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono-tabular font-semibold text-[#E3120B]">{ind.code}</span>
                          <span className="font-mono-tabular font-semibold text-[#121212]">
                            {ind.latestValue !== null ? `${formatNumber(ind.latestValue)} ${ind.unit}` : "—"}
                          </span>
                        </div>
                        <div className="mt-0.5 font-mono-tabular text-[11px] text-[#59554E]">
                          Rentang {periodFilter}: {minV !== null ? formatNumber(minV) : "—"} – {maxV !== null ? formatNumber(maxV) : "—"}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <SectorDeepAnalyticsView section={section} />
      <ModuleIntelligencePanel moduleId={SECTION_TO_P3_ID[section] ?? "P3.02"} />
    </div>
  );
}
