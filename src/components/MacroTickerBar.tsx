import { useMemo } from "react";
import { ArrowDownRight, ArrowUpRight, Minus, RefreshCw, Timer } from "lucide-react";
import { IndicatorSummary } from "../store/useAppStore";
import { formatNumber } from "../lib/formatters";

const PRIORITY_CODES = [
  "FX_USD_IDR",
  "IDN_BI_RATE",
  "IDN_CPI_YOY",
  "IDN_GDP_YOY",
  "IDN_SBN_10Y",
  "CMDTY_BRENT",
  "CMDTY_CPO",
  "IDN_PMI_MFG",
  "USA_FED_RATE",
  "USA_UST_10Y",
  "FX_EUR_IDR",
  "IDN_IDX_COMPOSITE",
];

const SHORT_LABELS: Record<string, string> = {
  FX_USD_IDR: "USD/IDR",
  FX_EUR_IDR: "EUR/IDR",
  IDN_BI_RATE: "BI Rate",
  IDN_CPI_YOY: "CPI IDN",
  IDN_GDP_YOY: "PDB IDN",
  IDN_SBN_10Y: "SBN 10Y",
  IDN_PMI_MFG: "PMI Mfg",
  IDN_IDX_COMPOSITE: "IHSG",
  CMDTY_BRENT: "Brent",
  CMDTY_CPO: "CPO",
  USA_FED_RATE: "Fed Rate",
  USA_UST_10Y: "UST 10Y",
};

function formatShortAge(dateStr: string | null): string {
  if (!dateStr) return "—";
  const parsed = Date.parse(dateStr);
  if (Number.isNaN(parsed)) return dateStr;
  const diffDays = Math.max(0, Math.floor((Date.now() - parsed) / 86_400_000));
  if (diffDays === 0) return "Hari ini";
  if (diffDays === 1) return "1h lalu";
  if (diffDays < 31) return `${diffDays}h lalu`;
  const months = Math.floor(diffDays / 30);
  if (months < 12) return `${months}bln lalu`;
  return dateStr.slice(0, 7);
}

export function MacroTickerBar({
  indicators,
  language,
  syncing,
  autoRefresh,
  lastSyncedAt,
  onToggleAutoRefresh,
  onSyncNow,
  onSelectIndicator,
}: {
  indicators: IndicatorSummary[];
  language: "id" | "en";
  syncing: boolean;
  autoRefresh: boolean;
  lastSyncedAt: string | null;
  onToggleAutoRefresh: () => void;
  onSyncNow: () => void;
  onSelectIndicator: (code: string) => void;
}) {
  const tickerItems = useMemo(() => {
    const byCode = new Map(indicators.map((i) => [i.code, i]));
    const picked: IndicatorSummary[] = [];
    for (const code of PRIORITY_CODES) {
      const item = byCode.get(code);
      if (item && item.latestValue !== null) picked.push(item);
    }
    if (picked.length < 8) {
      for (const item of indicators) {
        if (item.latestValue !== null && !picked.some((p) => p.code === item.code)) {
          picked.push(item);
        }
        if (picked.length >= 12) break;
      }
    }
    return picked;
  }, [indicators]);

  const newestDate = useMemo(() => {
    let best: string | null = null;
    for (const i of indicators) {
      if (i.latestDate && (!best || i.latestDate > best)) {
        best = i.latestDate;
      }
    }
    return best;
  }, [indicators]);

  if (tickerItems.length === 0) return null;

  const renderTrackItems = (prefix: string) =>
    tickerItems.map((item) => {
      const label = SHORT_LABELS[item.code] ?? item.code.replace("IDN_", "").replace("USA_", "");
      const delta = item.delta ?? null;
      const isPos = delta !== null && delta > 0.0001;
      const isNeg = delta !== null && delta < -0.0001;
      const digits = item.unit === "IDR/USD" || item.unit === "IDR/EUR" || item.unit === "index" ? 0 : 2;
      const unitShort =
        item.unit === "% YoY" || item.unit === "%"
          ? "%"
          : item.unit === "IDR/USD" || item.unit === "IDR/EUR" || item.unit === "index"
          ? ""
          : ` ${item.unit}`;

      return (
        <button
          key={`${prefix}-${item.code}`}
          type="button"
          onClick={() => onSelectIndicator(item.code)}
          className="group inline-flex shrink-0 items-center gap-2 border-r border-white/10 px-3.5 py-1.5 text-[11px] transition-colors hover:bg-white/10 focus-visible:bg-white/15"
          title={`${item.name} (${item.latestDate ?? "—"}) — ${
            language === "en" ? "Click to open chart" : "Klik untuk buka grafik"
          }`}
        >
          <span className="font-mono-tabular font-bold tracking-wide text-[#F9C6C4] group-hover:text-white">
            {label}
          </span>
          <span className="font-mono-tabular font-semibold text-white">
            {formatNumber(item.latestValue, digits)}
            <span className="text-[10px] font-normal text-white/70">{unitShort}</span>
          </span>
          {delta !== null ? (
            <span
              className={`font-mono-tabular inline-flex items-center gap-0.5 text-[10px] font-semibold ${
                isPos ? "text-[#6EE7B7]" : isNeg ? "text-[#FCA5A5]" : "text-white/60"
              }`}
            >
              {isPos ? (
                <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
              ) : isNeg ? (
                <ArrowDownRight className="h-3 w-3" aria-hidden="true" />
              ) : (
                <Minus className="h-3 w-3" aria-hidden="true" />
              )}
              {isPos ? "+" : ""}
              {delta.toFixed(digits === 0 ? 0 : 2)}
            </span>
          ) : null}
        </button>
      );
    });

  return (
    <div
      className="macro-ticker-bar flex items-stretch justify-between text-xs"
      role="region"
      aria-label={language === "en" ? "Macro indicator live ticker" : "Ticker indikator makro berjalan"}
    >
      {/* Left live badge */}
      <div className="hidden shrink-0 items-center gap-1.5 border-r border-white/15 bg-[#E3120B] px-2.5 text-[10px] font-bold tracking-[0.08em] text-white uppercase sm:flex">
        <span className="anim-live-dot" aria-hidden="true" />
        <span>MACRO LIVE</span>
      </div>

      {/* Hover-pausable scrolling track */}
      <div
        className="macro-ticker-viewport min-w-0 flex-1"
        title={
          language === "en"
            ? "Hover to pause ticker · Click any indicator to inspect"
            : "Arahkan kursor untuk menjeda · Klik indikator untuk detail"
        }
      >
        <div className="macro-ticker-track">
          <div className="flex items-stretch">{renderTrackItems("a")}</div>
          <div className="flex items-stretch" aria-hidden="true">
            {renderTrackItems("b")}
          </div>
        </div>
      </div>

      {/* Right freshness & auto-refresh controls */}
      <div className="flex shrink-0 items-center gap-1.5 border-l border-white/15 bg-black/25 px-2.5 py-1 text-[10px]">
        <span
          className="hidden items-center gap-1 font-mono-tabular text-white/80 md:inline-flex"
          title={
            lastSyncedAt
              ? `Sync terakhir: ${new Date(lastSyncedAt).toLocaleTimeString("id-ID")}`
              : `Data terbaru: ${newestDate ?? "—"}`
          }
        >
          <span className="h-1.5 w-1.5 rounded-full bg-[#34D399]" aria-hidden="true" />
          <span>{formatShortAge(newestDate)}</span>
        </span>

        <button
          type="button"
          onClick={onToggleAutoRefresh}
          aria-pressed={autoRefresh}
          title={
            autoRefresh
              ? "Auto-refresh aktif setiap 5 menit (klik untuk matikan)"
              : "Aktifkan auto-refresh data live setiap 5 menit"
          }
          className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-mono-tabular font-semibold transition-colors ${
            autoRefresh
              ? "bg-[#146C43] text-white"
              : "bg-white/10 text-white/75 hover:bg-white/20 hover:text-white"
          }`}
        >
          <Timer className="h-3 w-3" aria-hidden="true" />
          <span className="hidden sm:inline">{autoRefresh ? "5m ON" : "Auto"}</span>
        </button>

        <button
          type="button"
          disabled={syncing}
          onClick={onSyncNow}
          aria-label="Sinkronisasi data live sekarang"
          title="Sinkronisasi data live dari World Bank & ECB Frankfurter"
          className="inline-flex items-center justify-center rounded bg-white/10 p-1 text-white/85 transition-colors hover:bg-[#E3120B] hover:text-white disabled:opacity-50"
        >
          <RefreshCw className={`h-3 w-3 ${syncing ? "animate-spin" : ""}`} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
