import { useMemo, useState } from "react";
import * as echarts from "echarts";
import { ChartContainer, TERMINAL_CHART_BASE } from "../components/ChartContainer";
import { KpiCard, SectionHeader } from "../components/UiPrimitives";
import { formatCurrencyAmount, formatNumber, formatSignedPct } from "../lib/formatters";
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
  onNavigate: (nav: "forecasting" | "scenarios" | "ai_workspace" | "risk_radar" | "data_center") => void;
}) {
  const { indicators, companies, activeCompanyId, currency, language, periodFilter } = useAppStore();
  const [selectedCode, setSelectedCode] = useState<string>("FX_USD_IDR");

  const activeCompany = companies.find((c) => c.id === activeCompanyId) ?? companies[0];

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
        axisLine: { lineStyle: { color: "#273449" } },
        axisLabel: { color: "#929EB3", fontSize: 11 },
      },
      yAxis: {
        type: "value",
        scale: true,
        splitLine: { lineStyle: { color: "#273449", type: "dashed" } },
        axisLabel: { color: "#929EB3", fontSize: 11 },
      },
      series: [
        {
          name: selectedCode,
          type: "line",
          smooth: 0.25,
          data: sliced.map((p) => p.value),
          lineStyle: { color: "#6578FF", width: 2.5 },
          itemStyle: { color: "#6578FF" },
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
        backgroundColor: "#192235",
        borderColor: "#273449",
        textStyle: { color: "#F2F5FC", fontSize: 12 },
      },
      grid: { top: 16, bottom: 42, left: 72, right: 16 },
      xAxis: {
        type: "category",
        data: codes,
        axisLabel: { color: "#929EB3", fontSize: 10 },
        axisLine: { lineStyle: { color: "#273449" } },
      },
      yAxis: {
        type: "category",
        data: codes,
        axisLabel: { color: "#929EB3", fontSize: 10 },
        axisLine: { lineStyle: { color: "#273449" } },
      },
      visualMap: {
        min: -1,
        max: 1,
        calculable: false,
        show: false,
        inRange: {
          color: ["#F15B68", "#192235", "#22C9A0"],
        },
      },
      series: [
        {
          type: "heatmap",
          data,
          label: { show: true, color: "#F2F5FC", fontSize: 11, fontFamily: "IBM Plex Mono" },
          itemStyle: { borderColor: "#080D17", borderWidth: 2 },
        },
      ],
    };
  }, [analytics]);

  return (
    <div className="space-y-6">
      <SectionHeader
        title={language === "en" ? "Executive Macroeconomic & Corporate Overview" : "Ringkasan Eksekutif Makroekonomi & Perusahaan"}
        subtitle={
          activeCompany
            ? `${activeCompany.name} · ${activeCompany.industry} · Rezim Makro: ${analytics?.calculations.regime.output ?? "Memuat..."}`
            : "Memuat profil perusahaan..."
        }
        actions={
          <>
            <button
              type="button"
              onClick={() => onNavigate("scenarios")}
              className="rounded-md border border-[#273449] bg-[#192235] px-3.5 py-2 text-xs font-medium text-[#F2F5FC] hover:border-[#6578FF] whitespace-nowrap"
            >
              Simulasi Dampak Finansial
            </button>
            <button
              type="button"
              onClick={() => onNavigate("ai_workspace")}
              className="rounded-md bg-[#6578FF] px-3.5 py-2 text-xs font-medium text-[#F2F5FC] hover:bg-[#5366ee] whitespace-nowrap"
            >
              Tanya AI Multi-Agent
            </button>
          </>
        }
      />

      {/* 4 Primary Macro KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          title="Inflasi IHK Indonesia (YoY)"
          value={cpi?.latestValue !== null && cpi?.latestValue !== undefined ? `${formatNumber(cpi.latestValue)}%` : "—"}
          deltaText={cpi?.delta !== null && cpi?.delta !== undefined ? `${cpi.delta >= 0 ? "+" : ""}${cpi.delta.toFixed(2)} pp` : undefined}
          deltaTone={cpi?.delta && cpi.delta > 0.2 ? "warning" : "positive"}
          meta={[cpi?.sourceCode ?? "BPS_IDN", cpi?.latestDate ?? "—", `Indeks Perusahaan: ${formatNumber(analytics?.calculations.companyInflation.output)}%`]}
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

      {/* Main Chart + Correlation Matrix */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <ChartContainer
            title={`Tren Historis: ${getInd(selectedCode)?.name ?? selectedCode}`}
            subtitle={`Sumber: ${getInd(selectedCode)?.sourceCode ?? "Official"} · Satuan: ${getInd(selectedCode)?.unit ?? ""}`}
            option={mainSeriesOption}
            loading={loading}
            rightSlot={
              <select
                value={selectedCode}
                onChange={(e) => setSelectedCode(e.target.value)}
                className="rounded border border-[#273449] bg-[#192235] px-2.5 py-1 text-xs text-[#F2F5FC] outline-none focus:border-[#6578FF]"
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
            title="Matriks Korelasi Faktor Makro (24M)"
            subtitle="Korelasi Pearson antar inflasi, suku bunga, kurs, energi, dan PMI"
            option={corrOption}
            loading={loading}
          />
        </div>
      </div>

      {/* Company Baseline & Direct Action Grid */}
      {activeCompany && (
        <div className="company-panel rounded-lg border border-[#273449] bg-[#111827] p-5">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#273449] pb-3">
            <div>
              <h3 className="text-sm font-semibold text-[#F2F5FC]">
                Baseline Finansial Perusahaan ({activeCompany.name})
              </h3>
              <p className="text-xs text-[#929EB3]">
                Data General Ledger aktual terpisah dari layer simulasi & skenario
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onNavigate("forecasting")}
                className="rounded border border-[#273449] px-3 py-1.5 text-xs font-medium text-[#F2F5FC] hover:bg-[#192235] whitespace-nowrap"
              >
                Jalankan Forecast
              </button>
              <button
                type="button"
                onClick={() => onNavigate("risk_radar")}
                className="rounded border border-[#273449] px-3 py-1.5 text-xs font-medium text-[#F2F5FC] hover:bg-[#192235] whitespace-nowrap"
              >
                Buka Risk Radar ({alertsCount})
              </button>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-4 md:grid-cols-4">
            <div>
              <div className="text-xs text-[#929EB3]">Pendapatan Tahunan (Actual)</div>
              <div className="font-mono-tabular mt-1 text-lg font-semibold text-[#F2F5FC]">
                {formatCurrencyAmount(Number(activeCompany.annualRevenueIdr), currency)}
              </div>
            </div>
            <div>
              <div className="text-xs text-[#929EB3]">Margin EBITDA Baseline</div>
              <div className="font-mono-tabular mt-1 text-lg font-semibold text-[#22C9A0]">
                {formatNumber(Number(activeCompany.ebitdaMarginPct))}%
              </div>
            </div>
            <div>
              <div className="text-xs text-[#929EB3]">Total Utang Berbunga</div>
              <div className="font-mono-tabular mt-1 text-lg font-semibold text-[#F2F5FC]">
                {formatCurrencyAmount(Number(activeCompany.totalDebtIdr), currency)}
              </div>
            </div>
            <div>
              <div className="text-xs text-[#929EB3]">Indeks Inflasi Internal</div>
              <div className="font-mono-tabular mt-1 text-lg font-semibold text-[#F5B942]">
                {formatNumber(analytics?.calculations.companyInflation.output)}%
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
