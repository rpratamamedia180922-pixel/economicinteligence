import { useMemo, useState, type ComponentType } from "react";
import * as echarts from "echarts";
import { Activity, BarChart3, Bot, DollarSign, Percent, TrendingUp } from "lucide-react";
import { ChartContainer, TERMINAL_CHART_BASE } from "../components/ChartContainer";
import { formatCurrencyAmount, formatNumber, formatSignedPct } from "../lib/formatters";
import { useAppStore } from "../store/useAppStore";

interface SeriesPoint {
  date: string;
  value: number;
}

interface AnalyticsPayload {
  seriesByCode: Record<string, SeriesPoint[]>;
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

type MetricAccent = "cyan" | "magenta" | "violet" | "amber";
type DeltaTone = "positive" | "negative" | "neutral" | "warning";

function TrendSparkline({
  points,
  accent,
}: {
  points: SeriesPoint[];
  accent: MetricAccent;
}) {
  const values = points
    .slice(-12)
    .map((point) => point.value)
    .filter(Number.isFinite);
  if (values.length < 2) return <span className="exec-sparkline-empty">—</span>;

  const min = Math.min(...values);
  const range = Math.max(...values) - min || 1;
  const path = values
    .map((value, index) => {
      const x = (index / (values.length - 1)) * 100;
      const y = 30 - ((value - min) / range) * 24;
      return `${index === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(" ");

  return (
    <svg className={`exec-sparkline accent-${accent}`} viewBox="0 0 100 34" aria-hidden="true">
      <path d={path} />
    </svg>
  );
}

function ExecutiveMetricCard({
  title,
  value,
  deltaText,
  deltaTone,
  source,
  date,
  points,
  accent,
  Icon,
  active,
  onClick,
}: {
  title: string;
  value: string;
  deltaText: string;
  deltaTone: DeltaTone;
  source: string;
  date: string;
  points: SeriesPoint[];
  accent: MetricAccent;
  Icon: ComponentType<{ className?: string }>;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className={`exec-metric-card accent-${accent}${active ? " is-active" : ""}`}
      onClick={onClick}
      aria-pressed={active}
      aria-label={`${title}: ${value}. ${deltaText}. ${source}. ${date}`}
    >
      <span className="exec-metric-heading">
        <span className="exec-metric-icon" aria-hidden="true">
          <Icon className="h-4 w-4" />
        </span>
        <span className="exec-metric-title">{title}</span>
        <span className="exec-metric-indicator" aria-hidden="true" />
      </span>
      <span className="exec-metric-value-row">
        <span className="exec-metric-value font-mono-tabular">{value}</span>
        <TrendSparkline points={points} accent={accent} />
      </span>
      <span className="exec-metric-meta">
        <span className={`exec-metric-delta tone-${deltaTone}`}>{deltaText}</span>
        <span className="exec-metric-source">
          <span>{source}</span>
          <span aria-hidden="true">·</span>
          <span>{date}</span>
        </span>
      </span>
    </button>
  );
}

function codeLabel(code: string) {
  return code.replace("IDN_", "").replace("FX_", "").replace("CMDTY_", "");
}

function DataTable({
  caption,
  headers,
  rows,
}: {
  caption: string;
  headers: string[];
  rows: Array<Array<string | number>>;
}) {
  return (
    <table className="exec-data-table">
      <caption>{caption}</caption>
      <thead>
        <tr>
          {headers.map((header, index) => (
            <th key={`${header}-${index}`} scope="col">
              {header}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row, rowIndex) => (
          <tr key={`${caption}-${rowIndex}`}>
            {row.map((cell, cellIndex) =>
              cellIndex === 0 ? (
                <th key={`${rowIndex}-${cellIndex}`} scope="row">
                  {cell}
                </th>
              ) : (
                <td key={`${rowIndex}-${cellIndex}`}>{cell}</td>
              )
            )}
          </tr>
        ))}
      </tbody>
    </table>
  );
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
  const isEnglish = language === "en";

  const activeCompany = companies.find((company) => company.id === activeCompanyId) ?? companies[0];
  const isSeedWorkspace = ["PT_NMI", "PT_SDR", "PT_CEL"].includes(activeCompany?.code ?? "");
  const getIndicator = (code: string) => indicators.find((indicator) => indicator.code === code);
  const cpi = getIndicator("IDN_CPI_YOY");
  const biRate = getIndicator("IDN_BI_RATE");
  const fxUsd = getIndicator("FX_USD_IDR");
  const gdp = getIndicator("IDN_GDP_YOY");
  const selectedIndicator = getIndicator(selectedCode);
  const sliceCount = periodFilter === "6M" ? 6 : periodFilter === "12M" ? 12 : 24;
  const mainSeries = analytics?.seriesByCode[selectedCode]?.slice(-sliceCount) ?? [];
  const correlationLabels = analytics?.correlationCodes.map(codeLabel) ?? [];

  const mainSeriesOption = useMemo<echarts.EChartsCoreOption | null>(() => {
    if (!analytics) return null;
    const raw = analytics.seriesByCode[selectedCode] ?? [];
    if (raw.length === 0) return null;
    const sliced = raw.slice(-sliceCount);
    const lineColor =
      selectedCode === "IDN_CPI_YOY"
        ? "#F472D0"
        : selectedCode === "IDN_BI_RATE"
          ? "#B79AFF"
          : selectedCode === "IDN_GDP_YOY"
            ? "#F4C767"
            : "#48DDF1";

    return {
      ...TERMINAL_CHART_BASE,
      animationDuration: 550,
      grid: { top: 28, left: 58, right: 20, bottom: 42, containLabel: true },
      tooltip: {
        ...TERMINAL_CHART_BASE.tooltip,
        trigger: "axis",
        axisPointer: { type: "cross", lineStyle: { color: "#7C8BA7", type: "dashed" } },
        valueFormatter: (value: unknown) =>
          typeof value === "number"
            ? `${formatNumber(value)} ${selectedIndicator?.unit ?? ""}`.trim()
            : String(value),
      },
      xAxis: {
        type: "category",
        data: sliced.map((point) => point.date),
        boundaryGap: false,
        axisLine: { lineStyle: { color: "#34435E" } },
        axisTick: { show: false },
        axisLabel: { color: "#AAB6CC", fontSize: 10, hideOverlap: true, margin: 14 },
      },
      yAxis: {
        type: "value",
        scale: true,
        splitLine: { lineStyle: { color: "rgba(142, 160, 190, 0.13)", type: "dashed" } },
        axisLabel: { color: "#AAB6CC", fontSize: 10 },
      },
      series: [
        {
          name: selectedIndicator?.name ?? selectedCode,
          type: "line",
          smooth: 0.28,
          showSymbol: false,
          emphasis: { focus: "series", scale: 1.5 },
          data: sliced.map((point) => point.value),
          lineStyle: { color: lineColor, width: 3, shadowColor: `${lineColor}77`, shadowBlur: 14 },
          itemStyle: { color: lineColor },
          areaStyle: {
            color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: `${lineColor}55` },
              { offset: 1, color: `${lineColor}03` },
            ]),
          },
        },
      ],
    };
  }, [analytics, selectedCode, selectedIndicator?.name, selectedIndicator?.unit, sliceCount]);

  const corrOption = useMemo<echarts.EChartsCoreOption | null>(() => {
    if (!analytics || !analytics.correlationMatrix.length) return null;
    const data = analytics.correlationMatrix.map((item) => [
      analytics.correlationCodes.indexOf(item.x),
      analytics.correlationCodes.indexOf(item.y),
      Number(item.value.toFixed(2)),
    ]);

    return {
      backgroundColor: "transparent",
      tooltip: {
        trigger: "item",
        position: "top",
        backgroundColor: "#151F32",
        borderColor: "#41516E",
        textStyle: { color: "#F5F7FC", fontSize: 12 },
        formatter: (params: { value: [number, number, number] }) => {
          const [xIndex, yIndex, value] = params.value;
          return `${correlationLabels[xIndex]} × ${correlationLabels[yIndex]}<br/><strong>${value.toFixed(2)}</strong>`;
        },
      },
      grid: { top: 16, bottom: 48, left: 70, right: 12 },
      xAxis: {
        type: "category",
        data: correlationLabels,
        axisLabel: { color: "#C2CBDB", fontSize: 9, interval: 0, rotate: 18 },
        axisLine: { lineStyle: { color: "#34435E" } },
        axisTick: { show: false },
      },
      yAxis: {
        type: "category",
        data: correlationLabels,
        axisLabel: { color: "#C2CBDB", fontSize: 9 },
        axisLine: { lineStyle: { color: "#34435E" } },
        axisTick: { show: false },
      },
      visualMap: {
        min: -1,
        max: 1,
        calculable: false,
        show: false,
        inRange: { color: ["#7B3157", "#1A2539", "#176D6D"] },
      },
      series: [
        {
          type: "heatmap",
          data,
          label: { show: true, color: "#F7F9FF", fontSize: 10, fontFamily: "IBM Plex Mono" },
          itemStyle: { borderColor: "#0B1220", borderWidth: 2, borderRadius: 3 },
          emphasis: { itemStyle: { borderColor: "#F6F8FF", borderWidth: 1 } },
        },
      ],
    };
  }, [analytics, correlationLabels]);

  const volatilityRows = useMemo(() => {
    if (!analytics) return [];
    return [
      { label: "USD / IDR", value: analytics.calculations.fxVolatility.output, color: "#48DDF1" },
      { label: "Brent Oil", value: analytics.calculations.brentVolatility.output, color: "#F472D0" },
    ].filter((row) => Number.isFinite(row.value));
  }, [analytics]);

  const volatilityOption = useMemo<echarts.EChartsCoreOption | null>(() => {
    if (!volatilityRows.length) return null;
    const maxValue = Math.max(...volatilityRows.map((row) => row.value), 0);

    return {
      ...TERMINAL_CHART_BASE,
      grid: { top: 14, left: 72, right: 42, bottom: 24, containLabel: true },
      tooltip: {
        ...TERMINAL_CHART_BASE.tooltip,
        trigger: "axis",
        valueFormatter: (value: unknown) =>
          typeof value === "number" ? `${formatNumber(value)}%` : String(value),
      },
      xAxis: {
        type: "value",
        min: 0,
        max: maxValue > 0 ? maxValue * 1.3 : 1,
        axisLabel: { color: "#AAB6CC", fontSize: 9, formatter: (value: number) => `${formatNumber(value)}%` },
        axisLine: { show: false },
        axisTick: { show: false },
        splitLine: { lineStyle: { color: "rgba(142, 160, 190, 0.13)", type: "dashed" } },
      },
      yAxis: {
        type: "category",
        data: volatilityRows.map((row) => row.label),
        axisLabel: { color: "#D4DBE8", fontSize: 11 },
        axisLine: { show: false },
        axisTick: { show: false },
      },
      series: [
        {
          name: isEnglish ? "Annualized volatility" : "Volatilitas tahunan",
          type: "bar",
          barMaxWidth: 18,
          data: volatilityRows.map((row) => ({
            value: row.value,
            itemStyle: { color: row.color, borderRadius: [0, 6, 6, 0] },
          })),
          label: {
            show: true,
            position: "right",
            color: "#F5F7FC",
            fontSize: 10,
            fontFamily: "IBM Plex Mono",
            formatter: (params: { value: number }) => `${formatNumber(params.value)}%`,
          },
        },
      ],
    };
  }, [volatilityRows, isEnglish]);

  const metricCards = [
    {
      code: "IDN_CPI_YOY",
      title: isEnglish ? "Indonesia CPI · YoY" : "Inflasi IHK · YoY",
      value: cpi?.latestValue !== null && cpi?.latestValue !== undefined ? `${formatNumber(cpi.latestValue)}%` : "—",
      deltaText:
        cpi?.delta !== null && cpi?.delta !== undefined
          ? `${cpi.delta >= 0 ? "+" : ""}${cpi.delta.toFixed(2)} pp`
          : isEnglish ? "Change unavailable" : "Perubahan belum tersedia",
      deltaTone: (cpi?.delta ?? 0) > 0.2 ? "warning" as const : "positive" as const,
      source: cpi?.sourceCode ?? "BPS_IDN",
      date: cpi?.latestDate ?? "—",
      accent: "magenta" as const,
      Icon: TrendingUp,
    },
    {
      code: "IDN_BI_RATE",
      title: isEnglish ? "BI policy rate" : "Suku bunga BI",
      value: biRate?.latestValue !== null && biRate?.latestValue !== undefined ? `${formatNumber(biRate.latestValue)}%` : "—",
      deltaText: `${isEnglish ? "Real rate" : "Real rate"} · ${formatNumber(analytics?.calculations.realBiRate.output)}%`,
      deltaTone: "neutral" as const,
      source: biRate?.sourceCode ?? "BANK_INDONESIA",
      date: biRate?.latestDate ?? "—",
      accent: "violet" as const,
      Icon: Percent,
    },
    {
      code: "FX_USD_IDR",
      title: isEnglish ? "USD / IDR spot" : "Kurs spot USD / IDR",
      value: fxUsd?.latestValue !== null && fxUsd?.latestValue !== undefined ? `Rp ${formatNumber(fxUsd.latestValue, 0)}` : "—",
      deltaText: formatSignedPct(analytics?.calculations.fxReturn.output) || (isEnglish ? "Return unavailable" : "Return belum tersedia"),
      deltaTone: (analytics?.calculations.fxReturn.output ?? 0) > 0.5 ? "negative" as const : "positive" as const,
      source: fxUsd?.sourceCode ?? "FX_USD_IDR",
      date: fxUsd?.latestDate ?? "—",
      accent: "cyan" as const,
      Icon: DollarSign,
    },
    {
      code: "IDN_GDP_YOY",
      title: isEnglish ? "Real GDP growth · YoY" : "Pertumbuhan PDB riil · YoY",
      value: gdp?.latestValue !== null && gdp?.latestValue !== undefined ? `${formatNumber(gdp.latestValue)}%` : "—",
      deltaText:
        gdp?.surprise !== null && gdp?.surprise !== undefined
          ? `${isEnglish ? "Surprise" : "Kejutan"} · ${gdp.surprise >= 0 ? "+" : ""}${gdp.surprise.toFixed(2)} pp`
          : isEnglish ? "Surprise unavailable" : "Kejutan belum tersedia",
      deltaTone: "positive" as const,
      source: gdp?.sourceCode ?? "BPS_IDN",
      date: gdp?.latestDate ?? "—",
      accent: "amber" as const,
      Icon: BarChart3,
    },
  ];

  const companyMetrics = activeCompany
    ? [
        {
          label: isSeedWorkspace
            ? isEnglish ? "Annual revenue · sample" : "Pendapatan tahunan · contoh"
            : isEnglish ? "Annual revenue · actual" : "Pendapatan tahunan · aktual",
          value: formatCurrencyAmount(Number(activeCompany.annualRevenueIdr), currency),
          accent: "cyan",
        },
        {
          label: isSeedWorkspace
            ? isEnglish ? "EBITDA margin · sample" : "Margin EBITDA · contoh"
            : isEnglish ? "EBITDA margin · baseline" : "Margin EBITDA · baseline",
          value: `${formatNumber(Number(activeCompany.ebitdaMarginPct))}%`,
          accent: "violet",
        },
        {
          label: isSeedWorkspace
            ? isEnglish ? "Interest-bearing debt · sample" : "Utang berbunga · contoh"
            : isEnglish ? "Interest-bearing debt" : "Total utang berbunga",
          value: formatCurrencyAmount(Number(activeCompany.totalDebtIdr), currency),
          accent: "magenta",
        },
        {
          label: isSeedWorkspace
            ? isEnglish ? "Internal inflation index · sample" : "Indeks inflasi internal · contoh"
            : isEnglish ? "Internal inflation index" : "Indeks inflasi internal",
          value: `${formatNumber(analytics?.calculations.companyInflation.output)}%`,
          accent: "amber",
        },
      ]
    : [];

  const corrTableRows =
    analytics?.correlationCodes.map((rowCode) => [
      codeLabel(rowCode),
      ...analytics.correlationCodes.map((columnCode) => {
        const point = analytics.correlationMatrix.find(
          (item) => item.x === rowCode && item.y === columnCode
        );
        return point ? formatNumber(point.value, 2) : "—";
      }),
    ]) ?? [];

  const corrHeaders = [
    isEnglish ? "Indicator" : "Indikator",
    ...correlationLabels,
  ];

  const periodLabel = periodFilter.replace("M", isEnglish ? " mo" : " bln");

  return (
    <div className="executive-dashboard space-y-5">
      <header className="executive-hero">
        <div className="executive-hero-copy">
          <div className="executive-eyebrow">
            <span className="executive-live-dot" aria-hidden="true" />
            {isEnglish ? "MACRO INTELLIGENCE · EXECUTIVE BRIEF" : "INTELIJEN MAKRO · RINGKASAN EKSEKUTIF"}
            {isSeedWorkspace && (
              <span className="executive-demo-badge">
                {isEnglish ? "SEED DEMO DATA" : "DATA DEMO SEED"}
              </span>
            )}
          </div>
          <h1>{isEnglish ? "Economic pulse" : "Pantauan ekonomi"}</h1>
          <p>
            {activeCompany
              ? `${activeCompany.name} · ${activeCompany.industry}`
              : isEnglish ? "Company profile unavailable" : "Profil perusahaan belum tersedia"}
            <span aria-hidden="true"> · </span>
            {isEnglish ? "Indonesia & global markets" : "Pasar Indonesia & global"}
          </p>
        </div>

        <div className="executive-hero-status">
          <div className="executive-status-label">{isEnglish ? "MACRO REGIME" : "REZIM MAKRO"}</div>
          <div className="executive-regime-value">
            {analytics?.calculations.regime.output ?? (loading ? (isEnglish ? "Loading" : "Memuat") : "—")}
          </div>
          <button
            type="button"
            className="executive-alert-link"
            onClick={() => onNavigate("risk_radar")}
          >
            <Activity className="h-3.5 w-3.5" aria-hidden="true" />
            {alertsCount} {isEnglish ? "active alerts" : "peringatan aktif"}
          </button>
        </div>

        <div className="executive-hero-actions">
          <button
            type="button"
            onClick={() => onNavigate("scenarios")}
            className="executive-action executive-action-secondary"
          >
            {isEnglish ? "Financial scenarios" : "Simulasi finansial"}
          </button>
          <button
            type="button"
            onClick={() => onNavigate("ai_workspace")}
            className="executive-action executive-action-primary"
          >
            <Bot className="h-4 w-4" aria-hidden="true" />
            {isEnglish ? "Ask AI" : "Tanya AI"}
          </button>
        </div>
      </header>

      <section aria-label={isEnglish ? "Key economic indicators" : "Indikator ekonomi utama"}>
        <div className="executive-section-caption">
          <h2>{isEnglish ? "Market snapshot" : "Ringkasan pasar"}</h2>
          <span>
            {isSeedWorkspace
              ? isEnglish ? "Illustrative seed data · not live quotes" : "Data seed contoh · bukan kutipan live"
              : isEnglish ? "Latest stored values · source and date shown" : "Nilai tersimpan · sumber dan tanggal ditampilkan"}
          </span>
        </div>
        <div className="executive-metric-grid">
          {metricCards.map((metric) => (
            <ExecutiveMetricCard
              key={metric.code}
              {...metric}
              points={analytics?.seriesByCode[metric.code] ?? []}
              active={selectedCode === metric.code}
              onClick={() => setSelectedCode(metric.code)}
            />
          ))}
        </div>
      </section>

      <h2 className="sr-only">{isEnglish ? "Macroeconomic charts" : "Grafik makroekonomi"}</h2>
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <div className="xl:col-span-8">
          <ChartContainer
            className="executive-chart"
            title={`${isEnglish ? "Historical trend" : "Tren historis"} · ${selectedIndicator?.name ?? selectedCode}`}
            subtitle={`${selectedIndicator?.sourceCode ?? (isEnglish ? "Official source" : "Sumber resmi")} · ${selectedIndicator?.unit ?? ""} · ${periodLabel}`}
            option={mainSeriesOption}
            loading={loading}
            height={330}
            chartLabel={`${selectedIndicator?.name ?? selectedCode}. ${isEnglish ? "Historical values for" : "Nilai historis untuk"} ${periodLabel}. ${selectedIndicator?.unit ?? ""}`}
            rightSlot={
              <label className="executive-chart-control">
                <span className="sr-only">{isEnglish ? "Choose indicator" : "Pilih indikator"}</span>
                <select
                  aria-label={isEnglish ? "Choose indicator" : "Pilih indikator"}
                  value={selectedCode}
                  onChange={(event) => setSelectedCode(event.target.value)}
                >
                  {indicators.map((indicator) => (
                    <option key={indicator.code} value={indicator.code}>
                      {indicator.code} — {isEnglish ? indicator.nameEn : indicator.name}
                    </option>
                  ))}
                </select>
              </label>
            }
            dataTable={
              mainSeries.length > 0 ? (
                <DataTable
                  caption={`${selectedIndicator?.name ?? selectedCode} · ${selectedIndicator?.unit ?? ""}`}
                  headers={[isEnglish ? "Period" : "Periode", isEnglish ? "Value" : "Nilai"]}
                  rows={mainSeries.map((point) => [point.date, `${formatNumber(point.value)} ${selectedIndicator?.unit ?? ""}`.trim()])}
                />
              ) : undefined
            }
          />
        </div>

        <div className="xl:col-span-4">
          <ChartContainer
            className="executive-chart"
            title={isEnglish ? "Macro correlation" : "Korelasi makro"}
            subtitle={isEnglish ? "Pearson correlation · 24-month window" : "Korelasi Pearson · rentang 24 bulan"}
            option={corrOption}
            loading={loading}
            height={330}
            chartLabel={isEnglish ? "Correlation heatmap for macroeconomic indicators. Values range from minus one to plus one." : "Peta panas korelasi indikator makroekonomi. Nilai berkisar dari minus satu sampai plus satu."}
            rightSlot={
              <div
                className="executive-correlation-legend"
                role="img"
                aria-label={isEnglish ? "Correlation scale from minus one to plus one" : "Skala korelasi dari minus satu sampai plus satu"}
              >
                <span>−1</span>
                <span className="executive-correlation-gradient" aria-hidden="true" />
                <span>+1</span>
              </div>
            }
            dataTable={
              corrTableRows.length > 0 ? (
                <DataTable
                  caption={isEnglish ? "Macro indicator correlation matrix" : "Matriks korelasi indikator makro"}
                  headers={corrHeaders}
                  rows={corrTableRows}
                />
              ) : undefined
            }
          />
        </div>
      </div>

      <h2 className="sr-only">{isEnglish ? "Company and market risk summary" : "Ringkasan perusahaan dan risiko pasar"}</h2>
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        {activeCompany && (
          <section className="company-panel executive-company-panel xl:col-span-7" aria-labelledby="company-baseline-title">
            <div className="executive-panel-heading">
              <div>
                <div className="executive-section-caption">
                  <span>{isEnglish ? "COMPANY BASELINE" : "BASELINE PERUSAHAAN"}</span>
                  <span>
                    {isSeedWorkspace
                      ? isEnglish ? "Demo seed · not verified company actuals" : "Contoh seed · bukan data aktual terverifikasi"
                      : isEnglish ? "Stored general ledger metrics" : "Metrik tersimpan dari general ledger"}
                  </span>
                </div>
                <h2 id="company-baseline-title">
                  {activeCompany.name}
                </h2>
                <p>
                  {isSeedWorkspace
                    ? isEnglish ? "Illustrative sample figures, separate from scenario simulations." : "Angka contoh untuk ilustrasi, terpisah dari simulasi skenario."
                    : isEnglish ? "Stored financial data, separate from scenario simulations." : "Data finansial tersimpan, terpisah dari simulasi skenario."}
                </p>
              </div>
              <div className="executive-company-actions">
                <button type="button" onClick={() => onNavigate("forecasting")}>
                  {isEnglish ? "Run forecast" : "Jalankan forecast"}
                </button>
                <button type="button" onClick={() => onNavigate("risk_radar")}>
                  {isEnglish ? "Open risk radar" : "Buka risk radar"}
                </button>
              </div>
            </div>
            <dl className="executive-company-metrics">
              {companyMetrics.map((metric) => (
                <div key={metric.label} className={`company-metric accent-${metric.accent}`}>
                  <dt>{metric.label}</dt>
                  <dd className="font-mono-tabular">{metric.value}</dd>
                </div>
              ))}
            </dl>
          </section>
        )}

        <ChartContainer
          className={`executive-chart executive-volatility${activeCompany ? " xl:col-span-5" : " xl:col-span-12"}`}
          title={isEnglish ? "Cross-market volatility" : "Volatilitas lintas pasar"}
          subtitle={isEnglish ? "Annualized volatility · comparable percentage scale" : "Volatilitas tahunan · skala persentase sebanding"}
          option={volatilityOption}
          loading={loading}
          height={activeCompany ? 185 : 220}
          chartLabel={isEnglish ? "Annualized volatility for USD IDR and Brent Oil." : "Volatilitas tahunan USD IDR dan Brent Oil."}
          dataTable={
            volatilityRows.length > 0 ? (
              <DataTable
                caption={isEnglish ? "Annualized volatility" : "Volatilitas tahunan"}
                headers={[isEnglish ? "Market" : "Pasar", isEnglish ? "Volatility" : "Volatilitas"]}
                rows={volatilityRows.map((row) => [row.label, `${formatNumber(row.value)}%`])}
              />
            ) : undefined
          }
        />
      </div>
    </div>
  );
}
