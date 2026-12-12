import { useMemo, useState } from "react";
import * as echarts from "echarts";
import { ArrowRight, Compass, Cpu, Layers, ShieldAlert, Sparkles } from "lucide-react";
import { ChartContainer, TERMINAL_CHART_BASE } from "../components/ChartContainer";
import { KpiCard, SectionHeader } from "../components/UiPrimitives";
import { DESIGN_TOKENS } from "../lib/designTokens";
import {
  formatCurrencyAmount,
  formatNumber,
  formatRupiah,
  formatRupiahAxis,
  formatSignedNumber,
  formatSignedPct,
} from "../lib/formatters";
import { NavSectionId, useAppStore } from "../store/useAppStore";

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
  onNavigate: (nav: NavSectionId) => void;
}) {
  const { indicators, companies, activeCompanyId, currency, language, periodFilter } = useAppStore();
  const [selectedCode, setSelectedCode] = useState<string>("FX_USD_IDR");
  const isEn = language === "en";

  const activeCompany = companies.find((c) => c.id === activeCompanyId) ?? companies[0];

  const getInd = (code: string) => indicators.find((i) => i.code === code);
  const cpi = getInd("IDN_CPI_YOY");
  const biRate = getInd("IDN_BI_RATE");
  const fxUsd = getInd("FX_USD_IDR");
  const gdp = getInd("IDN_GDP_YOY");
  const brent = getInd("CMDTY_BRENT");
  const pmi = getInd("IDN_PMI_MFG");

  const sliceCount = periodFilter === "6M" ? 6 : periodFilter === "12M" ? 12 : 24;

  const tickerItems = [
    { code: "IDN_CPI_YOY", label: "IDN CPI", val: cpi?.latestValue, suffix: "%", delta: cpi?.delta },
    { code: "IDN_BI_RATE", label: "BI RATE", val: biRate?.latestValue, suffix: "%", delta: biRate?.delta },
    { code: "FX_USD_IDR", label: "USD/IDR", val: fxUsd?.latestValue, isRupiah: true, decimals: 0, delta: fxUsd?.delta },
    { code: "IDN_GDP_YOY", label: "IDN GDP", val: gdp?.latestValue, suffix: "%", delta: gdp?.delta },
    { code: "CMDTY_BRENT", label: "BRENT", val: brent?.latestValue, prefix: "$", suffix: "/bbl", delta: brent?.delta },
    { code: "IDN_PMI_MFG", label: "PMI MFG", val: pmi?.latestValue, suffix: "", delta: pmi?.delta },
  ].filter((t) => t.val !== null && t.val !== undefined);

  const selectedIndicator = getInd(selectedCode);
  const selectedIsIdr = Boolean(selectedIndicator?.unit?.toUpperCase().includes("IDR"));

  // Dual-Series Institutional Trend Chart (Actual + 3-Period Moving Average)
  const mainSeriesOption = useMemo<echarts.EChartsCoreOption | null>(() => {
    if (!analytics) return null;
    const raw = analytics.seriesByCode[selectedCode] ?? [];
    if (raw.length === 0) return null;
    const sliced = raw.slice(-sliceCount);
    const values = sliced.map((p) => p.value);
    const ma3 = values.map((_, idx) => {
      const start = Math.max(0, idx - 2);
      const win = values.slice(start, idx + 1);
      return Number((win.reduce((a, b) => a + b, 0) / win.length).toFixed(4));
    });

    return {
      ...TERMINAL_CHART_BASE,
      tooltip: {
        ...TERMINAL_CHART_BASE.tooltip,
        valueFormatter: (v: unknown) => {
          const num = Number(v);
          return selectedIsIdr ? formatRupiah(num) : formatNumber(num, 2);
        },
      },
      legend: {
        top: 0,
        right: 8,
        textStyle: { color: DESIGN_TOKENS.colors.text.muted, fontSize: 11 },
      },
      xAxis: {
        type: "category",
        data: sliced.map((p) => p.date),
        axisLine: { lineStyle: { color: "#2B3139" } },
        axisLabel: { color: DESIGN_TOKENS.colors.text.muted, fontSize: 11, fontFamily: "IBM Plex Mono" },
      },
      yAxis: {
        type: "value",
        scale: true,
        splitLine: { lineStyle: { color: "#2B3139", type: "dashed" } },
        axisLabel: {
          color: DESIGN_TOKENS.colors.text.muted,
          fontSize: 11,
          fontFamily: "IBM Plex Mono",
          formatter: (v: number) => (selectedIsIdr ? formatRupiah(v) : formatNumber(v, Math.abs(v) >= 100 ? 0 : 2)),
        },
      },
      series: [
        {
          name: selectedCode,
          type: "line",
          smooth: 0.25,
          symbolSize: 5,
          data: values,
          lineStyle: { color: "#FCD535", width: 2.5 },
          itemStyle: { color: "#FCD535" },
          areaStyle: {
            color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: "rgba(252, 213, 53, 0.24)" },
              { offset: 1, color: "rgba(252, 213, 53, 0.01)" },
            ]),
          },
        },
        {
          name: "MA-3",
          type: "line",
          smooth: 0.28,
          symbol: "none",
          data: ma3,
          lineStyle: { color: "#0ECB81", width: 1.75, type: "dashed" },
          itemStyle: { color: "#0ECB81" },
        },
      ],
    };
  }, [analytics, selectedCode, selectedIsIdr, sliceCount]);

  // Refined Pearson Correlation Matrix Heatmap
  const corrOption = useMemo<echarts.EChartsCoreOption | null>(() => {
    if (!analytics || !analytics.correlationMatrix.length) return null;
    const codes = analytics.correlationCodes.map((c) =>
      c.replace("IDN_", "").replace("FX_", "").replace("CMDTY_", "")
    );
    const data = analytics.correlationMatrix.map((item) => [
      analytics.correlationCodes.indexOf(item.x),
      analytics.correlationCodes.indexOf(item.y),
      Number(item.value.toFixed(2)),
    ]);
    return {
      backgroundColor: "transparent",
      tooltip: {
        position: "top",
        backgroundColor: "#1E2329",
        borderColor: "#2B3139",
        textStyle: { color: "#EAECEF", fontSize: 12 },
      },
      grid: { top: 14, bottom: 42, left: 74, right: 16 },
      xAxis: {
        type: "category",
        data: codes,
        axisLabel: { color: DESIGN_TOKENS.colors.text.muted, fontSize: 10, fontFamily: "IBM Plex Mono" },
        axisLine: { lineStyle: { color: "#2B3139" } },
      },
      yAxis: {
        type: "category",
        data: codes,
        axisLabel: { color: DESIGN_TOKENS.colors.text.muted, fontSize: 10, fontFamily: "IBM Plex Mono" },
        axisLine: { lineStyle: { color: "#2B3139" } },
      },
      visualMap: {
        min: -1,
        max: 1,
        calculable: false,
        show: false,
        inRange: {
          color: ["#C9364A", "#1E2329", "#0B9E65"],
        },
      },
      series: [
        {
          type: "heatmap",
          data,
          label: {
            show: true,
            color: "#FFFFFF",
            fontSize: 10.5,
            fontFamily: "IBM Plex Mono",
            formatter: (params: any) => formatNumber(Number(params.value?.[2]), 2),
          },
          itemStyle: { borderColor: "#0B0E11", borderWidth: 2, borderRadius: 4 },
        },
      ],
    };
  }, [analytics]);

  // Corporate Financial Structure Bar Visual (in Miliar IDR so every tick & label displays "Rp X.XXX M" and tooltip shows exact full "Rp X.XXX.XXX.XXX.XXX")
  const financialStructureOption = useMemo<echarts.EChartsCoreOption | null>(() => {
    if (!activeCompany) return null;
    const revenueIdr = Number(activeCompany.annualRevenueIdr);
    const ebitdaMargin = Number(activeCompany.ebitdaMarginPct) / 100;
    const ebitdaIdr = revenueIdr * ebitdaMargin;
    const operatingCostsIdr = Math.max(0, revenueIdr - ebitdaIdr);
    const totalDebtIdr = Number(activeCompany.totalDebtIdr);

    const maxIdr = Math.max(revenueIdr, totalDebtIdr, 1e9);

    return {
      ...TERMINAL_CHART_BASE,
      tooltip: {
        trigger: "axis",
        axisPointer: { type: "shadow" },
        backgroundColor: "#1E2329",
        borderColor: "#2B3139",
        textStyle: { color: "#EAECEF", fontSize: 12, fontFamily: "IBM Plex Mono" },
        valueFormatter: (v: unknown) => formatRupiah(Number(v)),
      },
      grid: { top: 18, left: 16, right: 98, bottom: 18, containLabel: true },
      xAxis: {
        type: "value",
        max: Math.ceil(maxIdr * 1.18),
        splitNumber: 3,
        splitLine: { lineStyle: { color: "#2B3139", type: "dashed" } },
        axisLabel: {
          color: "#848E9C",
          fontSize: 10,
          fontFamily: "IBM Plex Mono",
          hideOverlap: true,
          formatter: (v: number) => (v === 0 ? "Rp 0" : formatRupiahAxis(v)),
        },
      },
      yAxis: {
        type: "category",
        data: isEn
          ? ["Total Debt", "EBITDA", "Op. Costs", "Revenue"]
          : ["Total Utang", "EBITDA", "Biaya Ops.", "Pendapatan"],
        axisLine: { lineStyle: { color: "#2B3139" } },
        axisLabel: { color: "#EAECEF", fontSize: 11, fontWeight: 500 },
      },
      series: [
        {
          type: "bar",
          barWidth: 18,
          data: [
            { value: Math.round(totalDebtIdr), itemStyle: { color: "#3B82F6", borderRadius: [0, 4, 4, 0] } },
            { value: Math.round(ebitdaIdr), itemStyle: { color: "#0ECB81", borderRadius: [0, 4, 4, 0] } },
            { value: Math.round(operatingCostsIdr), itemStyle: { color: "#F6465D", borderRadius: [0, 4, 4, 0] } },
            { value: Math.round(revenueIdr), itemStyle: { color: "#FCD535", borderRadius: [0, 4, 4, 0] } },
          ],
          label: {
            show: true,
            position: "right",
            color: "#EAECEF",
            fontFamily: "IBM Plex Mono",
            fontSize: 10.5,
            formatter: (params: any) => formatRupiahAxis(Number(params.value)),
          },
        },
      ],
    };
  }, [activeCompany, isEn]);

  const debtToEbitda = useMemo(() => {
    if (!activeCompany) return null;
    const rev = Number(activeCompany.annualRevenueIdr);
    const ebitda = rev * (Number(activeCompany.ebitdaMarginPct) / 100);
    if (!ebitda) return null;
    return Number(activeCompany.totalDebtIdr) / ebitda;
  }, [activeCompany]);

  return (
    <div className="space-y-5">
      <SectionHeader
        title={isEn ? "Executive Macroeconomic & Corporate Cockpit" : "Kokpit Eksekutif Makroekonomi & Keuangan"}
        subtitle={
          activeCompany
            ? `${activeCompany.name} · ${activeCompany.industry} · ${isEn ? "Macro Regime" : "Rezim Makro"}: ${analytics?.calculations.regime.output ?? "..."}`
            : isEn ? "Loading company profile..." : "Memuat profil perusahaan..."
        }
        actions={
          <>
            <button
              type="button"
              onClick={() => onNavigate("logical_flow")}
              className="btn-binance-secondary text-xs"
            >
              <Compass className="h-3.5 w-3.5 text-[#FCD535]" aria-hidden="true" />
              <span>{isEn ? "Logical Flow" : "Alur Logika Sistem"}</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate("scenario_impact_hub")}
              className="btn-binance-secondary text-xs"
            >
              <Layers className="h-3.5 w-3.5 text-[#0ECB81]" aria-hidden="true" />
              <span>{isEn ? "P&L Stress Test" : "Simulasi Dampak P&L"}</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate("ai_research_hub")}
              className="btn-binance-primary text-xs"
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isEn ? "Ask Multi-Agent AI" : "Tanya AI Multi-Agent"}</span>
            </button>
          </>
        }
      />

      {/* Live Financial Telemetry Ticker Strip ({component.markets-row} style) */}
      {tickerItems.length > 0 && (
        <div className="telemetry-strip" role="region" aria-label={isEn ? "Macro telemetry ticker" : "Ticker telemetri makro"}>
          <span className="font-mono-tabular shrink-0 rounded-[4px] bg-[#FCD535] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#181A20]">
            LIVE MARKETS
          </span>
          {tickerItems.map((item) => {
            const up = (item.delta ?? 0) >= 0;
            const formattedVal = item.isRupiah
              ? formatRupiah(item.val ?? null)
              : `${item.prefix ?? ""}${formatNumber(item.val ?? null, item.decimals ?? 2)}${item.suffix ?? ""}`;
            return (
              <button
                key={item.code}
                type="button"
                onClick={() => setSelectedCode(item.code)}
                className={`telemetry-pill ${selectedCode === item.code ? "border-[#FCD535] bg-[#2B3139]" : ""}`}
              >
                <span className="font-mono-tabular text-[10px] font-semibold text-[#848E9C]">
                  {item.label}
                </span>
                <span className="font-mono-tabular text-xs font-bold text-white">
                  {formattedVal}
                </span>
                {item.delta !== null && item.delta !== undefined && (
                  <span
                    className={`font-mono-tabular text-[10px] font-semibold ${
                      up ? "text-[#0ECB81]" : "text-[#F6465D]"
                    }`}
                  >
                    {up ? "▲" : "▼"}
                    {formatNumber(Math.abs(item.delta), item.decimals === 0 ? 0 : 2)}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* 4 Primary Macro KPIs with Inline SVG Sparklines */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          title="Inflasi IHK Indonesia (YoY)"
          value={cpi?.latestValue !== null && cpi?.latestValue !== undefined ? `${formatNumber(cpi.latestValue)}%` : "—"}
          deltaText={cpi?.delta !== null && cpi?.delta !== undefined ? formatSignedNumber(cpi.delta, 2, " pp") : undefined}
          deltaTone={cpi?.delta && cpi.delta > 0.2 ? "warning" : "positive"}
          sparkline={cpi?.sparkline}
          meta={[cpi?.sourceCode ?? "BPS_IDN", cpi?.latestDate ?? "—", `Internal: ${formatNumber(analytics?.calculations.companyInflation.output)}%`]}
          active={selectedCode === "IDN_CPI_YOY"}
          onClick={() => setSelectedCode("IDN_CPI_YOY")}
        />
        <KpiCard
          title="Suku Bunga BI Rate & Real Rate"
          value={biRate?.latestValue !== null && biRate?.latestValue !== undefined ? `${formatNumber(biRate.latestValue)}%` : "—"}
          deltaText={`Real: ${formatNumber(analytics?.calculations.realBiRate.output)}%`}
          deltaTone="neutral"
          sparkline={biRate?.sparkline}
          meta={[biRate?.sourceCode ?? "BANK_INDONESIA", biRate?.latestDate ?? "—", "Fisher Exact"]}
          active={selectedCode === "IDN_BI_RATE"}
          onClick={() => setSelectedCode("IDN_BI_RATE")}
        />
        <KpiCard
          title="Kurs Spot USD/IDR"
          value={fxUsd?.latestValue !== null && fxUsd?.latestValue !== undefined ? formatRupiah(fxUsd.latestValue) : "—"}
          deltaText={formatSignedPct(analytics?.calculations.fxReturn.output)}
          deltaTone={(analytics?.calculations.fxReturn.output ?? 0) > 0.5 ? "negative" : "positive"}
          sparkline={fxUsd?.sparkline}
          meta={[`Vol Ann: ${formatNumber(analytics?.calculations.fxVolatility.output)}%`, fxUsd?.latestDate ?? "—"]}
          active={selectedCode === "FX_USD_IDR"}
          onClick={() => setSelectedCode("FX_USD_IDR")}
        />
        <KpiCard
          title="Pertumbuhan PDB Riil (YoY)"
          value={gdp?.latestValue !== null && gdp?.latestValue !== undefined ? `${formatNumber(gdp.latestValue)}%` : "—"}
          deltaText={gdp?.surprise !== null && gdp?.surprise !== undefined ? `Surprise: ${formatSignedNumber(gdp.surprise, 2, " pp")}` : undefined}
          deltaTone="positive"
          sparkline={gdp?.sparkline}
          meta={[gdp?.sourceCode ?? "BPS_IDN", gdp?.latestDate ?? "—", `${alertsCount} Alert Aktif`]}
          active={selectedCode === "IDN_GDP_YOY"}
          onClick={() => setSelectedCode("IDN_GDP_YOY")}
        />
      </div>

      {/* Main Dual-Series Chart + Correlation Heatmap */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <ChartContainer
            title={`${isEn ? "Historical Trend & MA-3" : "Tren Historis & Moving Average (MA-3)"}: ${getInd(selectedCode)?.name ?? selectedCode}`}
            subtitle={`${isEn ? "Source" : "Sumber"}: ${getInd(selectedCode)?.sourceCode ?? "Official"} · ${isEn ? "Unit" : "Satuan"}: ${getInd(selectedCode)?.unit ?? ""}`}
            option={mainSeriesOption}
            loading={loading}
            rightSlot={
              <select
                value={selectedCode}
                onChange={(e) => setSelectedCode(e.target.value)}
                aria-label={isEn ? "Select macro indicator" : "Pilih indikator makro"}
                className="rounded-md border border-[#2B3139] bg-[#0B0E11] px-2.5 py-1.5 text-xs text-white outline-none focus:border-[#FCD535]"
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

        <div className="lg:col-span-5">
          <ChartContainer
            title={isEn ? "Macro Factor Correlation Matrix (24M)" : "Matriks Korelasi Faktor Makro (24M)"}
            subtitle={isEn ? "Pearson correlation across inflation, rates, FX, energy & PMI" : "Korelasi Pearson antar inflasi, suku bunga, kurs, energi, dan PMI"}
            option={corrOption}
            loading={loading}
          />
        </div>
      </div>

      {/* Corporate Financial Baseline + Interactive Structure Bar Chart */}
      {activeCompany && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="company-panel flex flex-col justify-between rounded-xl border border-[#2B3139] bg-[#1E2329] lg:col-span-7">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#2B3139] pb-3">
                <div>
                  <h3 className="text-sm font-bold text-white">
                    {isEn ? "Corporate Financial Baseline" : "Baseline Finansial Perusahaan"} ({activeCompany.name})
                  </h3>
                  <p className="mt-0.5 text-xs text-[#848E9C]">
                    {isEn
                      ? "Actual General Ledger records remain strictly isolated from scenario simulation writes."
                      : "Data General Ledger aktual terlindungi secara ketat dan terpisah dari layer simulasi skenario."}
                  </p>
                </div>
                <span className="font-mono-tabular rounded-[4px] border border-[#0ECB81]/35 bg-[#0ECB81]/10 px-2.5 py-1 text-[10px] font-semibold text-[#0ECB81]">
                  GL READ-ONLY SAFU
                </span>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-lg border border-[#2B3139] bg-[#0B0E11] p-3.5">
                  <div className="text-[11px] font-medium text-[#848E9C]">{isEn ? "Annual Revenue (Actual)" : "Pendapatan Tahunan (Aktual)"}</div>
                  <div className="font-mono-tabular kpi-nominal mt-1.5 font-bold text-[#FCD535]">
                    {formatCurrencyAmount(Number(activeCompany.annualRevenueIdr), currency)}
                  </div>
                </div>
                <div className="rounded-lg border border-[#2B3139] bg-[#0B0E11] p-3.5">
                  <div className="text-[11px] font-medium text-[#848E9C]">{isEn ? "Total Debt" : "Total Utang Korporasi"}</div>
                  <div className="font-mono-tabular kpi-nominal mt-1.5 font-bold text-white">
                    {formatCurrencyAmount(Number(activeCompany.totalDebtIdr), currency)}
                  </div>
                </div>
                <div className="rounded-lg border border-[#2B3139] bg-[#0B0E11] p-3.5">
                  <div className="text-[11px] font-medium text-[#848E9C]">{isEn ? "EBITDA Margin" : "Margin EBITDA"}</div>
                  <div className="font-mono-tabular kpi-nominal mt-1.5 font-bold text-[#0ECB81]">
                    {formatNumber(Number(activeCompany.ebitdaMarginPct))}%
                  </div>
                </div>
                <div className="rounded-lg border border-[#2B3139] bg-[#0B0E11] p-3.5">
                  <div className="text-[11px] font-medium text-[#848E9C]">{isEn ? "Debt / EBITDA Ratio" : "Rasio Utang / EBITDA"}</div>
                  <div className="font-mono-tabular kpi-nominal mt-1.5 font-bold text-[#3B82F6]">
                    {debtToEbitda !== null ? `${formatNumber(debtToEbitda, 2)}x` : "—"}
                  </div>
                </div>
              </div>
            </div>

            {/* Logical Next-Step Workflow Actions */}
            <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#2B3139] pt-3">
              <span className="text-[11px] font-medium text-[#848E9C]">
                {isEn ? "Recommended workflow:" : "Lanjutkan alur analisis:"}
              </span>
              <button
                type="button"
                onClick={() => onNavigate("forecasting_hub")}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#2B3139] bg-[#0B0E11] px-3 py-1.5 text-xs font-semibold text-[#EAECEF] hover:border-[#FCD535] hover:text-white"
              >
                <Cpu className="h-3.5 w-3.5 text-[#FCD535]" aria-hidden="true" />
                <span>{isEn ? "Run Forecast" : "Jalankan Forecast"}</span>
                <ArrowRight className="h-3 w-3" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate("scenario_impact_hub")}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#2B3139] bg-[#0B0E11] px-3 py-1.5 text-xs font-semibold text-[#EAECEF] hover:border-[#0ECB81] hover:text-white"
              >
                <Layers className="h-3.5 w-3.5 text-[#0ECB81]" aria-hidden="true" />
                <span>{isEn ? "Monte Carlo P&L" : "Uji Skenario P&L"}</span>
                <ArrowRight className="h-3 w-3" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate("risk_radar")}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#2B3139] bg-[#0B0E11] px-3 py-1.5 text-xs font-semibold text-[#EAECEF] hover:border-[#F6465D] hover:text-white"
              >
                <ShieldAlert className="h-3.5 w-3.5 text-[#F6465D]" aria-hidden="true" />
                <span>{isEn ? `Risk Radar (${alertsCount})` : `Radar Risiko (${alertsCount})`}</span>
              </button>
            </div>
          </div>

          <div className="lg:col-span-5">
            <ChartContainer
              title={isEn ? "Corporate P&L & Leverage Composition (IDR)" : "Komposisi P&L & Leverage Perusahaan (Rp · Skala Miliar)"}
              subtitle={isEn ? "Hover bars for full Rp nominal with dot separators" : "Arahkan kursor pada batang untuk nominal Rp penuh dengan tanda titik"}
              option={financialStructureOption}
              height={260}
            />
          </div>
        </div>
      )}
    </div>
  );
}
