import { useEffect, useMemo, useState } from "react";
import * as echarts from "echarts";
import { Check, Copy, Star, X } from "lucide-react";
import bentoVisualImg from "../assets/images/econ_bento_visual_1797942513252.jpg";
import { ChartContainer, TERMINAL_CHART_BASE } from "../components/ChartContainer";
import { Sparkline } from "../components/Sparkline";
import { KpiCard, SectionHeader } from "../components/UiPrimitives";
import { WorldMacroMap } from "../components/WorldMacroMap";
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

const DEFAULT_WATCHLIST = ["IDN_CPI_YOY", "IDN_BI_RATE", "FX_USD_IDR", "CMDTY_BRENT", "IDN_SBN_10Y"];
const WATCHLIST_STORAGE_KEY = "ei_watchlist_codes_v1";

export function ExecutiveOverviewView({
  analytics,
  loading,
  alertsCount,
  externalSelectedCode,
  onExternalSelectedConsumed,
  onNavigate,
}: {
  analytics: AnalyticsPayload | null;
  loading: boolean;
  alertsCount: number;
  externalSelectedCode?: string | null;
  onExternalSelectedConsumed?: () => void;
  onNavigate: (nav: "forecasting" | "ai_workspace" | "risk_radar" | "data_center" | "analytics_overview") => void;
}) {
  const { indicators, language, periodFilter } = useAppStore();
  const [selectedCode, setSelectedCode] = useState<string>("FX_USD_IDR");
  const [compareCode, setCompareCode] = useState<string>("");
  const [categoryFilter, setCategoryFilter] = useState<string>("ALL");
  const [copiedBrief, setCopiedBrief] = useState(false);
  const [watchlist, setWatchlist] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(WATCHLIST_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed.filter((x) => typeof x === "string");
      }
    } catch {
      // ignore storage errors
    }
    return DEFAULT_WATCHLIST;
  });

  useEffect(() => {
    if (externalSelectedCode) {
      setSelectedCode(externalSelectedCode);
      onExternalSelectedConsumed?.();
    }
  }, [externalSelectedCode, onExternalSelectedConsumed]);

  const toggleWatchlist = (code: string) => {
    setWatchlist((prev) => {
      const next = prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code].slice(0, 8);
      try {
        localStorage.setItem(WATCHLIST_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const getInd = (code: string) => indicators.find((i) => i.code === code);
  const cpi = getInd("IDN_CPI_YOY");
  const biRate = getInd("IDN_BI_RATE");
  const fxUsd = getInd("FX_USD_IDR");
  const gdp = getInd("IDN_GDP_YOY");

  const handleCopyExecutiveSummary = async () => {
    const today = new Date().toISOString().slice(0, 10);
    const regime = analytics?.calculations.regime.output ?? "Monitoring";
    const pinnedLines = watchlist
      .map((code) => {
        const item = getInd(code);
        if (!item) return null;
        const val = item.latestValue !== null ? formatNumber(item.latestValue) : "—";
        return `• ${item.name} (${item.code}): ${val} ${item.unit}`.trim();
      })
      .filter(Boolean)
      .join("\n");

    const text = [
      `*RINGKASAN EKSEKUTIF MAKRO INDONESIA* (${today})`,
      `Rezim Makro: ${regime} | Peringatan Aktif: ${alertsCount}`,
      ``,
      `*Indikator Utama:*`,
      `• Inflasi IHK (YoY): ${cpi?.latestValue !== null && cpi?.latestValue !== undefined ? `${formatNumber(cpi.latestValue)}%` : "—"}`,
      `• BI Rate: ${biRate?.latestValue !== null && biRate?.latestValue !== undefined ? `${formatNumber(biRate.latestValue)}%` : "—"} (Real Rate: ${formatNumber(analytics?.calculations.realBiRate.output)}%)`,
      `• Kurs USD/IDR: ${fxUsd?.latestValue !== null && fxUsd?.latestValue !== undefined ? `Rp ${formatNumber(fxUsd.latestValue, 0)}` : "—"}`,
      `• PDB Riil (YoY): ${gdp?.latestValue !== null && gdp?.latestValue !== undefined ? `${formatNumber(gdp.latestValue)}%` : "—"}`,
      pinnedLines ? `\n*KPI Tersemat (${watchlist.length}):*\n${pinnedLines}` : "",
    ]
      .filter(Boolean)
      .join("\n");

    try {
      await navigator.clipboard.writeText(text);
      setCopiedBrief(true);
      window.setTimeout(() => setCopiedBrief(false), 2400);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
      setCopiedBrief(true);
      window.setTimeout(() => setCopiedBrief(false), 2400);
    }
  };

  const sliceCount = periodFilter === "6M" ? 6 : periodFilter === "12M" ? 12 : 24;
  const sparkValues = (code: string) =>
    (analytics?.seriesByCode?.[code] ?? []).slice(-14).map((p) => p.value);

  const categories = useMemo(() => {
    const unique = Array.from(new Set(indicators.map((i) => i.category).filter(Boolean)));
    return unique.sort((a, b) => a.localeCompare(b));
  }, [indicators]);

  const filteredIndicators = useMemo(() => {
    if (categoryFilter === "ALL") return indicators;
    return indicators.filter((ind) => ind.category === categoryFilter);
  }, [indicators, categoryFilter]);

  const primaryInd = getInd(selectedCode);
  const compareInd = compareCode && compareCode !== selectedCode ? getInd(compareCode) : undefined;

  const mainSeriesOption = useMemo<echarts.EChartsCoreOption | null>(() => {
    if (!analytics) return null;
    const rawPrimary = analytics.seriesByCode[selectedCode] ?? [];
    if (rawPrimary.length === 0) return null;

    const slicedPrimary = rawPrimary.slice(-sliceCount);
    const activeCompareCode = compareCode && compareCode !== selectedCode ? compareCode : "";
    const rawCompare = activeCompareCode ? analytics.seriesByCode[activeCompareCode] ?? [] : [];
    const hasCompare = rawCompare.length > 0;

    if (!hasCompare) {
      return {
        ...TERMINAL_CHART_BASE,
        tooltip: {
          ...TERMINAL_CHART_BASE.tooltip,
          trigger: "axis",
          valueFormatter: (v: unknown) =>
            typeof v === "number" ? `${formatNumber(v)} ${primaryInd?.unit ?? ""}`.trim() : "—",
        },
        xAxis: {
          type: "category",
          data: slicedPrimary.map((p) => p.date),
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
            name: primaryInd?.name ?? selectedCode,
            type: "line",
            smooth: 0.25,
            data: slicedPrimary.map((p) => p.value),
            lineStyle: { color: "#E3120B", width: 2.5 },
            itemStyle: { color: "#E3120B" },
            areaStyle: {
              color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
                { offset: 0, color: "rgba(227, 18, 11, 0.16)" },
                { offset: 1, color: "rgba(227, 18, 11, 0.01)" },
              ]),
            },
          },
        ],
      };
    }

    const slicedCompare = rawCompare.slice(-sliceCount);
    const primaryMap = new Map(slicedPrimary.map((p) => [p.date, p.value]));
    const compareMap = new Map(slicedCompare.map((p) => [p.date, p.value]));
    const mergedDates = Array.from(new Set([...slicedPrimary.map((p) => p.date), ...slicedCompare.map((p) => p.date)]))
      .sort()
      .slice(-sliceCount);

    return {
      ...TERMINAL_CHART_BASE,
      legend: {
        top: 0,
        left: 0,
        textStyle: { color: "#4A4640", fontSize: 11 },
      },
      grid: { top: 40, left: 56, right: 56, bottom: 26, containLabel: true },
      tooltip: {
        ...TERMINAL_CHART_BASE.tooltip,
        trigger: "axis",
      },
      xAxis: {
        type: "category",
        data: mergedDates,
        axisLine: { lineStyle: { color: "#D6D1C7" } },
        axisLabel: { color: "#59554E", fontSize: 11 },
      },
      yAxis: [
        {
          type: "value",
          name: primaryInd?.unit ?? "",
          nameTextStyle: { color: "#E3120B", fontSize: 10 },
          scale: true,
          splitLine: { lineStyle: { color: "#D6D1C7", type: "dashed" } },
          axisLabel: { color: "#E3120B", fontSize: 11 },
        },
        {
          type: "value",
          name: compareInd?.unit ?? "",
          nameTextStyle: { color: "#006BA2", fontSize: 10 },
          scale: true,
          splitLine: { show: false },
          axisLabel: { color: "#006BA2", fontSize: 11 },
        },
      ],
      series: [
        {
          name: primaryInd?.name ?? selectedCode,
          type: "line",
          yAxisIndex: 0,
          smooth: 0.25,
          connectNulls: true,
          data: mergedDates.map((d) => primaryMap.get(d) ?? null),
          lineStyle: { color: "#E3120B", width: 2.5 },
          itemStyle: { color: "#E3120B" },
          areaStyle: {
            color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: "rgba(227, 18, 11, 0.12)" },
              { offset: 1, color: "rgba(227, 18, 11, 0.01)" },
            ]),
          },
        },
        {
          name: compareInd?.name ?? activeCompareCode,
          type: "line",
          yAxisIndex: 1,
          smooth: 0.25,
          connectNulls: true,
          data: mergedDates.map((d) => compareMap.get(d) ?? null),
          lineStyle: { color: "#006BA2", width: 2.25, type: "dashed" },
          itemStyle: { color: "#006BA2" },
        },
      ],
    };
  }, [analytics, selectedCode, compareCode, sliceCount, primaryInd, compareInd]);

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

  const moverBarOption = useMemo<echarts.EChartsCoreOption | null>(() => {
    const candidates = filteredIndicators
      .filter((ind) => typeof ind.delta === "number" && Number.isFinite(ind.delta) && ind.delta !== 0)
      .sort((a, b) => Math.abs(b.delta ?? 0) - Math.abs(a.delta ?? 0))
      .slice(0, 10)
      .reverse();
    if (!candidates.length) return null;
    return {
      ...TERMINAL_CHART_BASE,
      tooltip: {
        ...TERMINAL_CHART_BASE.tooltip,
        trigger: "axis",
        axisPointer: { type: "shadow" },
        formatter: (params: any) => {
          const item = Array.isArray(params) ? params[0] : params;
          const ind = candidates[item.dataIndex];
          return `<b>${ind.code} — ${ind.name}</b><br/>Perubahan terbaru: <b>${(ind.delta ?? 0) >= 0 ? "+" : ""}${(ind.delta ?? 0).toFixed(2)} ${ind.unit}</b><br/>Klik untuk tampilkan di grafik utama`;
        },
      },
      grid: { top: 16, left: 16, right: 44, bottom: 26, containLabel: true },
      xAxis: {
        type: "value",
        splitLine: { lineStyle: { color: "#D6D1C7", type: "dashed" } },
        axisLabel: { color: "#59554E", fontSize: 10 },
      },
      yAxis: {
        type: "category",
        data: candidates.map((ind) => ind.code),
        axisLine: { lineStyle: { color: "#D6D1C7" } },
        axisLabel: { color: "#121212", fontSize: 10, fontFamily: "IBM Plex Mono" },
      },
      series: [
        {
          name: "Perubahan Terbaru",
          type: "bar",
          barMaxWidth: 16,
          data: candidates.map((ind) => ({
            value: Number((ind.delta ?? 0).toFixed(2)),
            code: ind.code,
            itemStyle: {
              color:
                ind.code === selectedCode
                  ? "#121212"
                  : (ind.delta ?? 0) >= 0
                  ? "#006BA2"
                  : "#E3120B",
              borderRadius: (ind.delta ?? 0) >= 0 ? [0, 3, 3, 0] : [3, 0, 0, 3],
            },
          })),
          label: {
            show: true,
            position: "right",
            formatter: (p: any) => `${p.value >= 0 ? "+" : ""}${p.value}`,
            color: "#121212",
            fontSize: 10,
            fontFamily: "IBM Plex Mono",
          },
        },
      ],
    };
  }, [filteredIndicators, selectedCode]);

  return (
    <div className="space-y-3.5">
      <SectionHeader
        title={language === "en" ? "Executive Macroeconomic Overview" : "Ringkasan Eksekutif Makroekonomi"}
        subtitle={`Rezim Makro: ${analytics?.calculations.regime.output ?? "Memuat..."} · ${indicators.length} indikator ekonomi aktif (Indonesia & Global)`}
        actions={
          <>
            <button
              type="button"
              onClick={handleCopyExecutiveSummary}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#D6D1C7] bg-white/85 px-3 py-2 text-xs font-medium text-[#121212] transition-all hover:border-[#006BA2] hover:text-[#006BA2] whitespace-nowrap"
              title="Salin ringkasan makroekonomi berformat rapi untuk WhatsApp & Slack"
            >
              {copiedBrief ? <Check className="h-3.5 w-3.5 text-[#146C43]" /> : <Copy className="h-3.5 w-3.5" />}
              {copiedBrief ? "Tersalin ke Clipboard!" : "Salin Ringkasan WA/Slack"}
            </button>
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

      {/* 4 Primary Macro KPIs with Animated Mini Sparklines */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          title="Inflasi IHK Indonesia (YoY)"
          value={cpi?.latestValue !== null && cpi?.latestValue !== undefined ? `${formatNumber(cpi.latestValue)}%` : "—"}
          deltaText={cpi?.delta !== null && cpi?.delta !== undefined ? `${cpi.delta >= 0 ? "+" : ""}${cpi.delta.toFixed(2)} pp` : undefined}
          deltaTone={cpi?.delta && cpi.delta > 0.2 ? "warning" : "positive"}
          meta={[cpi?.sourceCode ?? "BPS_IDN", cpi?.latestDate ?? "—", cpi?.frequency ?? "Monthly"]}
          sparkline={sparkValues("IDN_CPI_YOY")}
          sparklineColor="#E3120B"
          active={selectedCode === "IDN_CPI_YOY"}
          onClick={() => setSelectedCode("IDN_CPI_YOY")}
        />
        <KpiCard
          title="Suku Bunga BI Rate & Real Rate"
          value={biRate?.latestValue !== null && biRate?.latestValue !== undefined ? `${formatNumber(biRate.latestValue)}%` : "—"}
          deltaText={`Real: ${formatNumber(analytics?.calculations.realBiRate.output)}%`}
          deltaTone="neutral"
          meta={[biRate?.sourceCode ?? "BANK_INDONESIA", biRate?.latestDate ?? "—", "Fisher Exact"]}
          sparkline={sparkValues("IDN_BI_RATE")}
          sparklineColor="#006BA2"
          active={selectedCode === "IDN_BI_RATE"}
          onClick={() => setSelectedCode("IDN_BI_RATE")}
        />
        <KpiCard
          title="Kurs Spot USD/IDR"
          value={fxUsd?.latestValue !== null && fxUsd?.latestValue !== undefined ? `Rp ${formatNumber(fxUsd.latestValue, 0)}` : "—"}
          deltaText={formatSignedPct(analytics?.calculations.fxReturn.output)}
          deltaTone={(analytics?.calculations.fxReturn.output ?? 0) > 0.5 ? "negative" : "positive"}
          meta={[`Volatilitas Ann: ${formatNumber(analytics?.calculations.fxVolatility.output)}%`, fxUsd?.latestDate ?? "—"]}
          sparkline={sparkValues("FX_USD_IDR")}
          active={selectedCode === "FX_USD_IDR"}
          onClick={() => setSelectedCode("FX_USD_IDR")}
        />
        <KpiCard
          title="Pertumbuhan PDB Riil (YoY)"
          value={gdp?.latestValue !== null && gdp?.latestValue !== undefined ? `${formatNumber(gdp.latestValue)}%` : "—"}
          deltaText={gdp?.surprise !== null && gdp?.surprise !== undefined ? `Surprise: ${gdp.surprise >= 0 ? "+" : ""}${gdp.surprise.toFixed(2)}pp` : undefined}
          deltaTone="positive"
          meta={[gdp?.sourceCode ?? "BPS_IDN", gdp?.latestDate ?? "—", `${alertsCount} Peringatan Aktif`]}
          sparkline={sparkValues("IDN_GDP_YOY")}
          sparklineColor="#146C43"
          active={selectedCode === "IDN_GDP_YOY"}
          onClick={() => setSelectedCode("IDN_GDP_YOY")}
        />
      </div>

      {/* Custom Pinned Watchlist Bento Strip */}
      <div className="glass-bento px-3.5 py-2.5">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-wide text-[#59554E] uppercase">
            <Star className="h-3.5 w-3.5 fill-[#E3120B] text-[#E3120B]" />
            {language === "en" ? "Pinned KPIs" : "KPI Tersemat Pilihan"} ({watchlist.length}/8)
          </span>
          <div className="flex items-center gap-2">
            {watchlist.length < 8 && indicators.length > 0 && (
              <select
                aria-label="Sematkan KPI ke baris atas"
                value=""
                onChange={(e) => {
                  if (e.target.value) toggleWatchlist(e.target.value);
                }}
                className="rounded border border-[#D6D1C7] bg-white px-2 py-1 text-[11px] font-medium text-[#121212] outline-none focus:border-[#E3120B]"
              >
                <option value="">+ Sematkan KPI...</option>
                {indicators
                  .filter((i) => !watchlist.includes(i.code))
                  .map((i) => (
                    <option key={i.code} value={i.code}>
                      {i.code} — {i.name}
                    </option>
                  ))}
              </select>
            )}
            <span className="hidden text-[10px] text-[#59554E] sm:inline">
              {language === "en" ? "Pin up to 8 KPIs" : "Klik × untuk lepas sematan"}
            </span>
          </div>
        </div>
        {watchlist.length > 0 ? (
          <div className="flex gap-2 overflow-x-auto pb-0.5">
            {watchlist.map((code) => {
              const wInd = getInd(code);
              if (!wInd) return null;
              const isAct = selectedCode === code;
              return (
                <div
                  key={code}
                  className={`group relative flex shrink-0 items-center gap-2 rounded-lg border px-2.5 py-1.5 transition-all hover:-translate-y-0.5 ${
                    isAct
                      ? "border-[#E3120B] bg-white shadow-sm ring-1 ring-[#E3120B]/20"
                      : "border-[#D6D1C7]/80 bg-white/75 hover:border-[#E3120B]/60"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setSelectedCode(code)}
                    className="flex items-center gap-2.5 text-left"
                  >
                    <div>
                      <div className="font-mono-tabular text-[10px] font-bold text-[#E3120B]">
                        {code.replace("IDN_", "").replace("CMDTY_", "")}
                      </div>
                      <div className="font-mono-tabular text-xs font-semibold text-[#121212]">
                        {wInd.latestValue !== null ? formatNumber(wInd.latestValue) : "—"}
                      </div>
                    </div>
                    <Sparkline values={sparkValues(code)} width={54} height={20} label={`Sparkline ${code}`} />
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleWatchlist(code)}
                    title={`Lepas ${code}`}
                    aria-label={`Lepas sematan ${code}`}
                    className="ml-0.5 rounded p-0.5 text-[#8B847A] opacity-70 transition hover:bg-[#F4F1EA] hover:text-[#E3120B] hover:opacity-100"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="text-[11px] text-[#59554E]">
            Belum ada KPI tersemat. Pilih indikator dari menu "+ Sematkan KPI..." di kanan atas.
          </div>
        )}
      </div>

      {/* Asymmetric Bento Grid: Main Chart + Visual Editorial Spotlight + Correlation Matrix */}
      <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-8">
          <ChartContainer
            title={
              compareInd
                ? `Perbandingan: ${primaryInd?.name ?? selectedCode} vs ${compareInd.name}`
                : `Tren Historis: ${primaryInd?.name ?? selectedCode}`
            }
            subtitle={
              compareInd
                ? `Sumbu Kiri (Merah): ${primaryInd?.unit || "-"} · Sumbu Kanan (Biru): ${compareInd.unit || "-"}`
                : `Sumber: ${primaryInd?.sourceCode ?? "Official"} · Satuan: ${primaryInd?.unit ?? ""}`
            }
            option={mainSeriesOption}
            loading={loading}
            rightSlot={
              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Indikator utama"
                  value={selectedCode}
                  onChange={(e) => setSelectedCode(e.target.value)}
                  className="max-w-[200px] rounded-md border border-[#D6D1C7] bg-white/85 px-2.5 py-1 text-xs text-[#121212] outline-none focus:border-[#E3120B]"
                >
                  {indicators.map((ind) => (
                    <option key={ind.code} value={ind.code}>
                      {ind.code} — {ind.name}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Bandingkan indikator kedua"
                  value={compareCode}
                  onChange={(e) => setCompareCode(e.target.value)}
                  className="max-w-[190px] rounded-md border border-[#D6D1C7] bg-white/85 px-2.5 py-1 text-xs text-[#006BA2] outline-none focus:border-[#006BA2]"
                >
                  <option value="">+ Bandingkan indikator...</option>
                  {indicators
                    .filter((ind) => ind.code !== selectedCode)
                    .map((ind) => (
                      <option key={ind.code} value={ind.code}>
                        vs {ind.code} — {ind.name}
                      </option>
                    ))}
                </select>
                {compareCode && (
                  <button
                    type="button"
                    onClick={() => setCompareCode("")}
                    className="rounded-md border border-[#D6D1C7] bg-white/80 px-2 py-1 text-[11px] font-medium text-[#59554E] hover:border-[#E3120B] hover:text-[#E3120B]"
                  >
                    Reset
                  </button>
                )}
              </div>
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
              className="hub-hero-img pointer-events-none absolute inset-0 h-full w-full object-cover object-center"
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

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setCategoryFilter("ALL")}
              className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-all ${
                categoryFilter === "ALL"
                  ? "btn-red-gradient"
                  : "border border-[#D6D1C7] bg-white/75 text-[#4A4640] hover:border-[#E3120B] hover:text-[#121212]"
              }`}
            >
              Semua ({indicators.length})
            </button>
            {categories.map((cat) => {
              const count = indicators.filter((i) => i.category === cat).length;
              const isActive = categoryFilter === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-medium capitalize transition-all ${
                    isActive
                      ? "btn-red-gradient"
                      : "border border-[#D6D1C7] bg-white/75 text-[#4A4640] hover:border-[#E3120B] hover:text-[#121212]"
                  }`}
                >
                  {cat.replace(/_/g, " ")} ({count})
                </button>
              );
            })}
          </div>
          <span className="font-mono-tabular text-[11px] text-[#59554E]">
            Menampilkan {Math.min(filteredIndicators.length, 30)} dari {filteredIndicators.length} indikator
          </span>
        </div>

        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#D6D1C7] text-[#59554E]">
              <tr>
                <th className="py-2 pr-2 font-medium" aria-label="Sematkan watchlist">★</th>
                <th className="py-2 pr-3 font-medium">Kode</th>
                <th className="py-2 pr-3 font-medium">Indikator</th>
                <th className="py-2 pr-3 font-medium">Tren Mini</th>
                <th className="py-2 pr-3 font-medium">Negara</th>
                <th className="py-2 pr-3 text-right font-medium">Nilai Terbaru</th>
                <th className="py-2 pr-3 text-right font-medium">Perubahan</th>
                <th className="py-2 font-medium">Periode</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D6D1C7]/50">
              {filteredIndicators.slice(0, 30).map((ind) => {
                const isSelected = ind.code === selectedCode;
                const isCompared = ind.code === compareCode;
                const isPinned = watchlist.includes(ind.code);
                return (
                  <tr
                    key={ind.code}
                    onClick={() => setSelectedCode(ind.code)}
                    className={`cursor-pointer transition-colors ${
                      isSelected
                        ? "bg-[#E3120B]/8"
                        : isCompared
                        ? "bg-[#006BA2]/8"
                        : "hover:bg-white/70"
                    }`}
                  >
                    <td className="py-2 pr-2">
                      <button
                        type="button"
                        aria-label={isPinned ? `Lepas ${ind.code} dari watchlist` : `Sematkan ${ind.code} ke watchlist`}
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleWatchlist(ind.code);
                        }}
                        className="rounded p-0.5 transition-transform hover:scale-110"
                      >
                        <Star
                          className={`h-3.5 w-3.5 ${
                            isPinned ? "fill-[#E3120B] text-[#E3120B]" : "text-[#B8B1A4] hover:text-[#E3120B]"
                          }`}
                        />
                      </button>
                    </td>
                    <td className={`font-mono-tabular py-2 pr-3 font-semibold ${isCompared ? "text-[#006BA2]" : "text-[#E3120B]"}`}>
                      {ind.code}
                    </td>
                    <td className="py-2 pr-3 text-[#121212]">{ind.name}</td>
                    <td className="py-2 pr-3">
                      <Sparkline values={sparkValues(ind.code)} width={64} height={18} showEndDot={false} label={`Tren ${ind.code}`} />
                    </td>
                    <td className="py-2 pr-3 text-[#59554E]">{ind.countryCode}</td>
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
                    <td className="font-mono-tabular py-2 text-[#59554E]">{ind.latestDate ?? "—"}</td>
                  </tr>
                );
              })}
              {filteredIndicators.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-6 text-center text-xs text-[#59554E]">
                    Tidak ada indikator pada kategori ini.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        </div>
      </div>

      {/* Live Interactive World Macro Map */}
      <WorldMacroMap language={language} />

      {/* Bento Row 3: Interactive Top Movers Diverging Chart */}
      <ChartContainer
        title="Indikator Penggerak Utama Terbaru (Klik Batang untuk Analisis)"
        subtitle={`10 perubahan absolut terbesar pada kategori ${categoryFilter === "ALL" ? "semua makro" : categoryFilter.replace(/_/g, " ")} · Biru = naik, Merah = turun`}
        option={moverBarOption}
        height={270}
        loading={loading}
        onChartClick={(params) => {
          const code = params?.data?.code;
          if (typeof code === "string" && code) {
            setSelectedCode(code);
          }
        }}
      />
    </div>
  );
}
