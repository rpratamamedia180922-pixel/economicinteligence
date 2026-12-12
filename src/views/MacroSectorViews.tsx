import { useMemo, useState } from "react";
import * as echarts from "echarts";
import { ChartContainer, TERMINAL_CHART_BASE } from "../components/ChartContainer";
import { ModuleIntelligencePanel } from "../components/ModuleIntelligencePanel";
import { KpiCard, SectionHeader } from "../components/UiPrimitives";
import {
  calcAnnualizedVolatility,
  calcCompanyInflationIndex,
  calcFxReturn,
  calcRealInterestRate,
} from "../engines/economicCalculations";
import type { Phase3ModuleId } from "../engines/phase3DomainAnalytics";
import {
  formatIndicatorValue,
  formatNumber,
  formatRupiah,
  formatSignedNumber,
  formatSignedPct,
} from "../lib/formatters";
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
    subtitle: "CPI Headline, Core CPI, Food Inflation, PPI Produsen, dan Kalkulator Indeks Inflasi Internal Perusahaan",
    category: "inflation",
  },
  interest_rates: {
    title: "Module 03 — Interest Rate & Yield Curve Intelligence",
    subtitle: "BI Rate, Fed Funds Rate, SBN Yield Curve 2Y/10Y, Real Interest Rate (Fisher Exact), dan Sensitivitas Utang Korporasi",
    category: "interest_rate",
  },
  fx_intelligence: {
    title: "Module 04 — FX & Currency Exposure Intelligence",
    subtitle: "Spot USD/IDR, Cross Rates (EUR, CNY, SGD), Volatilitas Tahunan, dan Skenario Lindung Nilai (Hedging)",
    category: "fx",
  },
  commodities: {
    title: "Module 05 — Commodity & Energy Intelligence",
    subtitle: "Brent Crude Oil, Thermal Coal Newcastle, CPO, Emas XAU, Tembaga LME, dan Transmisi ke COGS & Logistik",
    category: "commodity",
  },
  gdp_growth: {
    title: "Module 06 — GDP & Macroeconomic Growth",
    subtitle: "Real GDP Indonesia, Konsumsi Rumah Tangga, Investasi (PMTB), dan Elastisitas Permintaan Sektor",
    category: "gdp",
  },
  labor: {
    title: "Module 07 — Labor & Wage Intelligence",
    subtitle: "Tingkat Pengangguran Terbuka (TPT), Pertumbuhan Upah Industri, dan Proyeksi Biaya Tenaga Kerja",
    category: "labor",
  },
  industry: {
    title: "Module 08 — Industry & Sector Intelligence",
    subtitle: "PMI Manufaktur, Pertumbuhan Sektoral, Tekanan Margin Industri, dan Benchmark Kompetitif",
    category: "industry",
  },
  global_macro: {
    title: "Module 09 — Global Economic Intelligence",
    subtitle: "Pertumbuhan PDB Global, Amerika Serikat, Tiongkok, Kebijakan Bank Sentral Global, dan Transmisi Kontagion",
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
  const { indicators, companies, activeCompanyId, periodFilter } = useAppStore();
  const meta = MODULE_META[section] ?? MODULE_META.inflation;
  const sliceCount = periodFilter === "6M" ? 6 : periodFilter === "12M" ? 12 : 24;

  // Custom calculator interactive controls for Modules 02, 03, 04
  const [hedgeRatioInput, setHedgeRatioInput] = useState(45);
  const [floatingDebtB, setFloatingDebtB] = useState(980);
  const [energyWeight, setEnergyWeight] = useState(25);
  const [wageWeight, setWageWeight] = useState(30);

  const sectorIndicators = useMemo(() => {
    return indicators.filter((ind) => ind.category === meta.category);
  }, [indicators, meta.category]);

  const activeCompany = companies.find((c) => c.id === activeCompanyId) ?? companies[0];

  const multiLineOption = useMemo<echarts.EChartsCoreOption | null>(() => {
    if (sectorIndicators.length === 0) return null;
    const primary = sectorIndicators[0];
    const baseSeries = (seriesByCode[primary.code] ?? []).slice(-sliceCount);
    if (baseSeries.length === 0) return null;

    const palette = ["#FCD535", "#0ECB81", "#3B82F6", "#F6465D", "#2DBDB6"];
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

    const isFxSection = section === "fx_intelligence";

    return {
      ...TERMINAL_CHART_BASE,
      tooltip: {
        ...TERMINAL_CHART_BASE.tooltip,
        valueFormatter: (v: unknown) => {
          const num = Number(v);
          if (!Number.isFinite(num)) return "—";
          return isFxSection ? formatRupiah(num) : formatNumber(num, Math.abs(num) >= 100 ? 0 : 2);
        },
      },
      legend: {
        top: 0,
        textStyle: { color: "#929AA5", fontSize: 11 },
      },
      grid: { top: 38, left: 64, right: 20, bottom: 28, containLabel: true },
      xAxis: {
        type: "category",
        data: dates,
        axisLabel: { color: "#929AA5", fontSize: 11, fontFamily: "IBM Plex Mono" },
        axisLine: { lineStyle: { color: "#2B3139" } },
      },
      yAxis: {
        type: "value",
        scale: true,
        splitLine: { lineStyle: { color: "#2B3139", type: "dashed" } },
        axisLabel: {
          color: "#929AA5",
          fontSize: 11,
          fontFamily: "IBM Plex Mono",
          formatter: (v: number) => (isFxSection ? formatRupiah(v) : formatNumber(v, Math.abs(v) >= 100 ? 0 : 2)),
        },
      },
      series: seriesList,
    };
  }, [sectorIndicators, seriesByCode, sliceCount, section]);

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
      tooltip: {
        ...TERMINAL_CHART_BASE.tooltip,
        valueFormatter: (v: unknown) => `${formatNumber(Number(v), 2)}%`,
      },
      legend: { top: 0, textStyle: { color: "#929AA5", fontSize: 11 } },
      grid: { top: 38, left: 48, right: 20, bottom: 28, containLabel: true },
      xAxis: {
        type: "category",
        data: ["Policy Rate", "2Y Benchmark", "5Y Interpolated", "10Y Benchmark"],
        axisLabel: { color: "#929AA5", fontSize: 11 },
        axisLine: { lineStyle: { color: "#2B3139" } },
      },
      yAxis: {
        type: "value",
        min: 3,
        max: 8,
        axisLabel: {
          color: "#929AA5",
          fontSize: 11,
          fontFamily: "IBM Plex Mono",
          formatter: (v: number) => `${formatNumber(v, 1)}%`,
        },
        splitLine: { lineStyle: { color: "#2B3139", type: "dashed" } },
      },
      series: [
        {
          name: "Indonesia (SBN / BI)",
          type: "line",
          smooth: 0.3,
          data: [bi, sbn2, Number(((sbn2 + sbn10) / 2).toFixed(2)), sbn10],
          lineStyle: { color: "#0ECB81", width: 2.5 },
          itemStyle: { color: "#0ECB81" },
        },
        {
          name: "United States (UST / Fed)",
          type: "line",
          smooth: 0.3,
          data: [fed, Number((fed + 0.15).toFixed(2)), Number(((fed + ust10) / 2).toFixed(2)), ust10],
          lineStyle: { color: "#FCD535", width: 2.5 },
          itemStyle: { color: "#FCD535" },
        },
      ],
    };
  }, [section, indicators]);

  // Analytical callouts using centralized calculation engine
  const cpiVal = indicators.find((i) => i.code === "IDN_CPI_YOY")?.latestValue ?? 2.76;
  const ppiVal = indicators.find((i) => i.code === "IDN_PPI_YOY")?.latestValue ?? 3.4;
  const wageVal = indicators.find((i) => i.code === "IDN_WAGE_GROWTH")?.latestValue ?? 5.85;
  const biVal = indicators.find((i) => i.code === "IDN_BI_RATE")?.latestValue ?? 5.0;

  const customCompanyInflation = calcCompanyInflationIndex(
    [
      { name: "PPI Produsen", weightPct: 100 - energyWeight - wageWeight, inflationPct: ppiVal },
      { name: "Energi", weightPct: energyWeight, inflationPct: 4.1 },
      { name: "Upah", weightPct: wageWeight, inflationPct: wageVal },
    ],
    "Current"
  );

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
            value={formatIndicatorValue(ind.latestValue, ind.unit)}
            deltaText={
              ind.delta !== null
                ? ind.unit.toUpperCase().includes("IDR")
                  ? formatRupiah(ind.delta, { includeSign: true })
                  : formatSignedNumber(ind.delta, 2)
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
            <div className="h-full rounded-lg border border-[#2B3139] bg-[#1E2329] p-5">
              <h3 className="text-sm font-semibold text-[#EAECEF]">
                Kalkulator Transmisi Perusahaan
              </h3>
              <p className="mt-1 text-xs text-[#929AA5]">
                {activeCompany?.name ?? "Perusahaan Aktif"} · Formula Terpusat v1.0.0
              </p>

              {section === "inflation" && (
                <div className="mt-4 space-y-3">
                  <div>
                    <div className="flex justify-between text-xs text-[#929AA5]">
                      <span>Bobot Energi & Logistik</span>
                      <span className="font-mono-tabular text-[#EAECEF]">{energyWeight}%</span>
                    </div>
                    <input
                      type="range"
                      min={5}
                      max={50}
                      value={energyWeight}
                      onChange={(e) => setEnergyWeight(Number(e.target.value))}
                      className="mt-1 w-full accent-[#FCD535]"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-xs text-[#929AA5]">
                      <span>Bobot Upah & Tenaga Kerja</span>
                      <span className="font-mono-tabular text-[#EAECEF]">{wageWeight}%</span>
                    </div>
                    <input
                      type="range"
                      min={10}
                      max={50}
                      value={wageWeight}
                      onChange={(e) => setWageWeight(Number(e.target.value))}
                      className="mt-1 w-full accent-[#FCD535]"
                    />
                  </div>
                  <div className="border-t border-[#2B3139] pt-3">
                    <div className="text-xs text-[#929AA5]">Company Inflation Index</div>
                    <div className="font-mono-tabular mt-1 text-2xl font-semibold text-[#FCD535]">
                      {formatNumber(customCompanyInflation.output)}%
                    </div>
                    <div className="mt-1 text-[11px] text-[#929AA5]">
                      Formula: {customCompanyInflation.formulaExpression}
                    </div>
                  </div>
                </div>
              )}

              {section === "fx_intelligence" && (
                <div className="mt-4 space-y-3">
                  <div className="flex justify-between text-xs">
                    <span className="text-[#929AA5]">Return USD/IDR MoM</span>
                    <span className="font-mono-tabular font-semibold text-[#EAECEF]">
                      {formatSignedPct(fxRet?.output)}
                    </span>
                  </div>
                  <div className="flex justify-between text-xs">
                    <span className="text-[#929AA5]">Volatilitas Tahunan (24M)</span>
                    <span className="font-mono-tabular font-semibold text-[#FCD535]">
                      {formatNumber(fxVol.output)}%
                    </span>
                  </div>
                  <div>
                    <div className="flex justify-between text-xs text-[#929AA5]">
                      <span>Simulasi Rasio Hedging FX</span>
                      <span className="font-mono-tabular text-[#0ECB81]">{hedgeRatioInput}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={hedgeRatioInput}
                      onChange={(e) => setHedgeRatioInput(Number(e.target.value))}
                      className="mt-1 w-full accent-[#0ECB81]"
                    />
                  </div>
                  <div className="border-t border-[#2B3139] pt-3 text-xs text-[#929AA5]">
                    Eksposur COGS Impor Terbuka (Unhedged) pada depresiasi +5%:{" "}
                    <span className="font-mono-tabular font-semibold text-[#EAECEF]">
                      +{formatNumber((1 - hedgeRatioInput / 100) * 5 * 0.44, 2)}% COGS
                    </span>
                  </div>
                </div>
              )}

              {section !== "inflation" && section !== "fx_intelligence" && (
                <div className="mt-4 space-y-3 text-xs">
                  <div>
                    <div className="flex flex-wrap justify-between gap-1 text-[#929AA5]">
                      <span>Utang Floating Rate</span>
                      <span className="font-mono-tabular font-semibold text-[#EAECEF]">
                        {formatRupiah(floatingDebtB * 1e9)}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={100}
                      max={2500}
                      step={50}
                      value={floatingDebtB}
                      onChange={(e) => setFloatingDebtB(Number(e.target.value))}
                      className="mt-1 w-full accent-[#FCD535]"
                    />
                  </div>
                  <div className="flex flex-wrap justify-between gap-1 border-t border-[#2B3139] pt-3">
                    <span className="text-[#929AA5]">Dampak +100 bps Suku Bunga</span>
                    <span className="font-mono-tabular font-semibold text-[#F6465D]">
                      {formatRupiah(floatingDebtB * 0.01 * 1e9, { includeSign: true })} / tahun
                    </span>
                  </div>
                  <div className="text-[11px] text-[#929AA5]">
                    Gunakan tab Financial Impact Engine untuk simulasi penuh ke EBITDA, Net Income, Working Capital, dan Cash Flow.
                  </div>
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
