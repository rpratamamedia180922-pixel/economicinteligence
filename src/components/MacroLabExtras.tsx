import { useEffect, useMemo, useState } from "react";
import * as echarts from "echarts";
import { RefreshCw } from "lucide-react";
import { ChartContainer, ECONOMIST_PALETTE, TERMINAL_CHART_BASE } from "./ChartContainer";
import {
  MACRO_SHOCK_PRESETS,
  runMacroShockSimulation,
  SeriesPoint,
} from "../engines/macroOsIntelligenceEngine";
import { calcPearsonCorrelation } from "../engines/economicCalculations";
import { apiFetch } from "../lib/apiClient";
import { formatNumber } from "../lib/formatters";

interface BaselineMacro {
  gdpYoy: number;
  cpiYoy: number;
  biRate: number;
  usdIdr: number;
  sbn10y: number;
  debtGdp: number;
}

// =========================================================================
// 1. SIDE-BY-SIDE SCENARIO COMPARATOR (BULL vs BASE vs BEAR vs STAGFLATION)
// =========================================================================
export function ScenarioComparatorPanel({ baselineMacro }: { baselineMacro: BaselineMacro }) {
  const scenarios = useMemo(() => {
    const keys = ["bull", "baseline", "bear", "stagflation"] as const;
    return keys.map((preset) =>
      runMacroShockSimulation({
        input: { preset, ...MACRO_SHOCK_PRESETS[preset] },
        baseline: baselineMacro,
      })
    );
  }, [baselineMacro]);

  const metrics: Array<{ key: keyof BaselineMacro; label: string; unit: string; digits?: number }> = [
    { key: "gdpYoy", label: "PDB Riil (YoY)", unit: "% YoY" },
    { key: "cpiYoy", label: "Inflasi IHK", unit: "% YoY" },
    { key: "biRate", label: "BI Rate", unit: "%" },
    { key: "sbn10y", label: "Yield SBN 10Y", unit: "%" },
    { key: "debtGdp", label: "Utang Pemerintah", unit: "% PDB" },
    { key: "usdIdr", label: "Kurs USD/IDR", unit: "IDR", digits: 0 },
  ];

  const chartOption = useMemo<echarts.EChartsCoreOption>(() => {
    const chartMetrics = metrics.filter((m) => m.key !== "usdIdr");
    const colorMap: Record<string, string> = {
      bull: "#146C43",
      baseline: "#006BA2",
      bear: "#B45309",
      stagflation: "#E3120B",
    };
    const labelMap: Record<string, string> = {
      bull: "Bull",
      baseline: "Base",
      bear: "Bear",
      stagflation: "Stagflation",
    };
    return {
      ...TERMINAL_CHART_BASE,
      legend: { top: 0, textStyle: { color: "#59554E", fontSize: 11 } },
      tooltip: {
        ...TERMINAL_CHART_BASE.tooltip,
        trigger: "axis",
        axisPointer: { type: "shadow" },
      },
      grid: { top: 36, left: 40, right: 20, bottom: 28, containLabel: true },
      xAxis: {
        type: "category",
        data: chartMetrics.map((m) => m.label),
        axisLabel: { color: "#59554E", fontSize: 10 },
      },
      yAxis: {
        type: "value",
        splitLine: { lineStyle: { color: "#D6D1C7", type: "dashed" } },
        axisLabel: { color: "#59554E", fontSize: 10 },
      },
      series: scenarios.map((sc) => ({
        name: labelMap[sc.preset],
        type: "bar",
        barMaxWidth: 20,
        itemStyle: { color: colorMap[sc.preset], borderRadius: [3, 3, 0, 0] },
        data: chartMetrics.map((m) => Number(sc.projected[m.key].toFixed(2))),
      })),
    };
  }, [scenarios]);

  return (
    <div className="space-y-4">
      <ChartContainer
        title="Komparator Skenario Makroekonomi: Bull vs Base vs Bear vs Stagflation"
        subtitle="Proyeksi 12 bulan berdampingan menggunakan elastisitas pass-through FX, komoditas, & kurva imbal hasil"
        option={chartOption}
        height={290}
      />

      <div className="glass-bento p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-serif text-sm font-bold text-[#121212]">Matriks Proyeksi Lintas Skenario (12 Bulan)</h3>
          <span className="font-mono-tabular rounded border border-[#006BA2]/35 bg-[#EFF6FF] px-1.5 py-0.5 text-[10px] font-semibold text-[#006BA2]">
            MODEL DETERMINISTIK
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#D6D1C7] text-[#59554E]">
              <tr>
                <th className="py-2 pr-3">Indikator Makro</th>
                <th className="py-2 px-3 text-right text-[#146C43]">Bull</th>
                <th className="py-2 px-3 text-right text-[#006BA2]">Baseline</th>
                <th className="py-2 px-3 text-right text-[#B45309]">Bear</th>
                <th className="py-2 px-3 text-right text-[#E3120B]">Stagflation</th>
                <th className="py-2 pl-3 text-right">Rentang (Bull–Stag)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EDE9E0]">
              {metrics.map((m) => {
                const vals = scenarios.map((s) => s.projected[m.key]);
                const digits = m.digits ?? 2;
                const spread = vals[3] - vals[0];
                return (
                  <tr key={m.key} className="hover:bg-white/60">
                    <td className="py-2.5 pr-3 font-medium text-[#121212]">
                      {m.label} <span className="text-[10px] text-[#59554E]">({m.unit})</span>
                    </td>
                    <td className="font-mono-tabular py-2.5 px-3 text-right font-semibold text-[#146C43]">
                      {formatNumber(vals[0], digits)}
                    </td>
                    <td className="font-mono-tabular py-2.5 px-3 text-right font-bold text-[#121212]">
                      {formatNumber(vals[1], digits)}
                    </td>
                    <td className="font-mono-tabular py-2.5 px-3 text-right font-semibold text-[#B45309]">
                      {formatNumber(vals[2], digits)}
                    </td>
                    <td className="font-mono-tabular py-2.5 px-3 text-right font-bold text-[#E3120B]">
                      {formatNumber(vals[3], digits)}
                    </td>
                    <td className="font-mono-tabular py-2.5 pl-3 text-right text-[#59554E]">
                      {spread >= 0 ? "+" : ""}
                      {formatNumber(spread, digits)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// =========================================================================
// 2. ROLLING CORRELATION ANALYZER (DYNAMIC REGIME SHIFT)
// =========================================================================
export function RollingCorrelationPanel({
  seriesByCode,
  indicatorOptions,
}: {
  seriesByCode: Record<string, SeriesPoint[]>;
  indicatorOptions: Array<{ code: string; name: string; unit: string; countryCode: string }>;
}) {
  const defaultA = indicatorOptions.some((o) => o.code === "FX_USD_IDR")
    ? "FX_USD_IDR"
    : indicatorOptions[0]?.code ?? "";
  const defaultB = indicatorOptions.some((o) => o.code === "IDN_CPI_YOY")
    ? "IDN_CPI_YOY"
    : indicatorOptions[1]?.code ?? "";

  const [codeA, setCodeA] = useState(defaultA);
  const [codeB, setCodeB] = useState(defaultB);
  const [windowSize, setWindowSize] = useState<number>(6);

  const rolling = useMemo(() => {
    const sA = seriesByCode[codeA] ?? [];
    const sB = seriesByCode[codeB] ?? [];
    const mapB = new Map(sB.map((p) => [p.date.slice(0, 7), p.value]));
    const aligned: Array<{ date: string; x: number; y: number }> = [];
    for (const pt of sA) {
      const ym = pt.date.slice(0, 7);
      const y = mapB.get(ym);
      if (y !== undefined && Number.isFinite(pt.value) && Number.isFinite(y)) {
        aligned.push({ date: ym, x: pt.value, y });
      }
    }
    const pts: Array<{ date: string; r: number }> = [];
    for (let i = windowSize - 1; i < aligned.length; i++) {
      const slice = aligned.slice(i - windowSize + 1, i + 1);
      const r = calcPearsonCorrelation(
        slice.map((s) => s.x),
        slice.map((s) => s.y)
      ).output;
      if (Number.isFinite(r)) {
        pts.push({ date: aligned[i].date, r: Number(r.toFixed(3)) });
      }
    }
    const vals = pts.map((p) => p.r);
    return {
      alignedCount: aligned.length,
      pts,
      latest: vals.length ? vals[vals.length - 1] : null,
      avg: vals.length ? Number((vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(3)) : null,
      min: vals.length ? Math.min(...vals) : null,
      max: vals.length ? Math.max(...vals) : null,
    };
  }, [seriesByCode, codeA, codeB, windowSize]);

  const option = useMemo<echarts.EChartsCoreOption | null>(() => {
    if (rolling.pts.length < 2) return null;
    return {
      ...TERMINAL_CHART_BASE,
      tooltip: {
        ...TERMINAL_CHART_BASE.tooltip,
        trigger: "axis",
        valueFormatter: (v: unknown) => (typeof v === "number" ? `r = ${v >= 0 ? "+" : ""}${v.toFixed(3)}` : "—"),
      },
      grid: { top: 28, left: 46, right: 20, bottom: 26, containLabel: true },
      xAxis: {
        type: "category",
        data: rolling.pts.map((p) => p.date),
        axisLabel: { color: "#59554E", fontSize: 10 },
      },
      yAxis: {
        type: "value",
        min: -1,
        max: 1,
        splitLine: { lineStyle: { color: "#D6D1C7", type: "dashed" } },
        axisLabel: { color: "#59554E", fontSize: 10 },
      },
      visualMap: {
        show: false,
        pieces: [
          { lt: 0, color: "#E3120B" },
          { gte: 0, color: "#006BA2" },
        ],
      },
      series: [
        {
          name: `Rolling r (${windowSize}M)`,
          type: "line",
          smooth: 0.28,
          showSymbol: true,
          symbolSize: 5,
          data: rolling.pts.map((p) => p.r),
          lineStyle: { width: 2.5 },
          areaStyle: { opacity: 0.14 },
          markLine: {
            silent: true,
            symbol: "none",
            lineStyle: { color: "#121212", type: "solid", width: 1 },
            data: [{ yAxis: 0 }],
          },
        },
      ],
    };
  }, [rolling, windowSize]);

  return (
    <div className="space-y-4">
      <div className="glass-bento flex flex-wrap items-end gap-3 p-4">
        <label className="min-w-[190px] flex-1 space-y-1 text-xs">
          <span className="text-[10px] font-bold uppercase tracking-wide text-[#59554E]">Indikator A</span>
          <select
            value={codeA}
            onChange={(e) => setCodeA(e.target.value)}
            className="w-full rounded-md border border-[#D6D1C7] bg-white px-2.5 py-2 text-xs text-[#121212]"
          >
            {indicatorOptions.map((o) => (
              <option key={o.code} value={o.code}>
                {o.code} — {o.name}
              </option>
            ))}
          </select>
        </label>
        <label className="min-w-[190px] flex-1 space-y-1 text-xs">
          <span className="text-[10px] font-bold uppercase tracking-wide text-[#59554E]">Indikator B</span>
          <select
            value={codeB}
            onChange={(e) => setCodeB(e.target.value)}
            className="w-full rounded-md border border-[#D6D1C7] bg-white px-2.5 py-2 text-xs text-[#121212]"
          >
            {indicatorOptions.map((o) => (
              <option key={o.code} value={o.code}>
                {o.code} — {o.name}
              </option>
            ))}
          </select>
        </label>
        <div className="space-y-1 text-xs">
          <span className="block text-[10px] font-bold uppercase tracking-wide text-[#59554E]">Jendela Bergulir</span>
          <div className="flex gap-1">
            {[4, 6, 9, 12].map((w) => (
              <button
                key={w}
                type="button"
                onClick={() => setWindowSize(w)}
                className={`font-mono-tabular rounded-md px-2.5 py-2 text-[11px] font-semibold ${
                  windowSize === w ? "btn-red-gradient" : "border border-[#D6D1C7] bg-white text-[#59554E]"
                }`}
              >
                {w}P
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="glass-bento p-3">
          <div className="text-[10px] text-[#59554E]">Korelasi Terbaru</div>
          <div className={`font-mono-tabular text-xl font-bold ${(rolling.latest ?? 0) >= 0 ? "text-[#006BA2]" : "text-[#E3120B]"}`}>
            {rolling.latest !== null ? `${rolling.latest >= 0 ? "+" : ""}${rolling.latest}` : "—"}
          </div>
        </div>
        <div className="glass-bento p-3">
          <div className="text-[10px] text-[#59554E]">Rata-rata Historis</div>
          <div className="font-mono-tabular text-xl font-bold text-[#121212]">
            {rolling.avg !== null ? `${rolling.avg >= 0 ? "+" : ""}${rolling.avg}` : "—"}
          </div>
        </div>
        <div className="glass-bento p-3">
          <div className="text-[10px] text-[#59554E]">Rentang (Min / Max)</div>
          <div className="font-mono-tabular text-lg font-bold text-[#121212]">
            {rolling.min !== null && rolling.max !== null ? `${rolling.min} / ${rolling.max}` : "—"}
          </div>
        </div>
        <div className="glass-bento p-3">
          <div className="text-[10px] text-[#59554E]">Irisan Periode</div>
          <div className="font-mono-tabular text-xl font-bold text-[#121212]">{rolling.alignedCount}</div>
        </div>
      </div>

      <ChartContainer
        title={`Korelasi Bergulir (${windowSize} Periode): ${codeA} vs ${codeB}`}
        subtitle="Biru = hubungan positif · Merah = hubungan negatif · Pergeseran menandakan perubahan rezim makro"
        option={option}
        height={290}
        emptyMessage="Irisan periode kedua indikator kurang panjang untuk jendela ini. Coba turunkan ukuran jendela atau pilih pasangan indikator bulanan."
      />
    </div>
  );
}

// =========================================================================
// 3. REAL INTEREST RATE & FX-ADJUSTED CARRY SIMULATOR (0ms SLIDERS)
// =========================================================================
export function RealRateCarrySimulator({ baselineMacro }: { baselineMacro: BaselineMacro }) {
  const [biRate, setBiRate] = useState(Number(baselineMacro.biRate.toFixed(2)));
  const [cpiIdn, setCpiIdn] = useState(Number(baselineMacro.cpiYoy.toFixed(2)));
  const [fxDeprPct, setFxDeprPct] = useState(2.0);
  const [fedRate, setFedRate] = useState(4.5);
  const [cpiUsa, setCpiUsa] = useState(2.7);
  const [sbn10y, setSbn10y] = useState(Number(baselineMacro.sbn10y.toFixed(2)));
  const [ust10y, setUst10y] = useState(4.35);

  const calc = useMemo(() => {
    const realBiRate = Number((biRate - cpiIdn).toFixed(2));
    const realFedRate = Number((fedRate - cpiUsa).toFixed(2));
    const realPolicySpreadBps = Math.round((realBiRate - realFedRate) * 100);
    const nominalBondSpreadBps = Math.round((sbn10y - ust10y) * 100);
    const fxAdjustedCarryPct = Number((sbn10y - ust10y - fxDeprPct).toFixed(2));
    const stance =
      fxAdjustedCarryPct >= 1.2
        ? "Sangat Menarik (Buffer Rupiah Kuat)"
        : fxAdjustedCarryPct >= 0.0
        ? "Moderat / Netral"
        : "Tertekan (Risiko Outflow Asing)";
    return { realBiRate, realFedRate, realPolicySpreadBps, nominalBondSpreadBps, fxAdjustedCarryPct, stance };
  }, [biRate, cpiIdn, fxDeprPct, fedRate, cpiUsa, sbn10y, ust10y]);

  const chartOption = useMemo<echarts.EChartsCoreOption>(() => {
    const labels = ["BI Rate", "Inflasi IDN", "Real BI Rate", "Real Fed Rate", "Carry 10Y FX-Adj"];
    const values = [biRate, -cpiIdn, calc.realBiRate, calc.realFedRate, calc.fxAdjustedCarryPct];
    return {
      ...TERMINAL_CHART_BASE,
      tooltip: {
        ...TERMINAL_CHART_BASE.tooltip,
        trigger: "axis",
        valueFormatter: (v: unknown) => (typeof v === "number" ? `${v >= 0 ? "+" : ""}${v.toFixed(2)}%` : "—"),
      },
      grid: { top: 24, left: 36, right: 20, bottom: 26, containLabel: true },
      xAxis: { type: "category", data: labels, axisLabel: { color: "#59554E", fontSize: 10 } },
      yAxis: {
        type: "value",
        name: "%",
        splitLine: { lineStyle: { color: "#D6D1C7", type: "dashed" } },
      },
      series: [
        {
          type: "bar",
          barMaxWidth: 38,
          data: values.map((v, i) => ({
            value: v,
            itemStyle: {
              color: i === 1 ? "#E3120B" : i === 4 ? (v >= 0 ? "#146C43" : "#B91C1C") : "#006BA2",
              borderRadius: v >= 0 ? [3, 3, 0, 0] : [0, 0, 3, 3],
            },
          })),
          label: {
            show: true,
            position: "top",
            formatter: (p: any) => `${p.value >= 0 ? "+" : ""}${Number(p.value).toFixed(2)}%`,
            color: "#121212",
            fontFamily: "IBM Plex Mono",
            fontSize: 10,
          },
        },
      ],
    };
  }, [biRate, cpiIdn, calc]);

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      <div className="glass-bento space-y-3 p-4 lg:col-span-5">
        <div>
          <h3 className="font-serif text-sm font-bold text-[#121212]">Simulasi Kurs &amp; Inflasi → Suku Bunga Riil</h3>
          <p className="text-[10px] font-semibold text-[#146C43]">Live 0ms — analisis daya tarik Rupiah &amp; SBN vs USD</p>
        </div>
        <div className="space-y-2.5 text-xs">
          {[
            { label: "BI Rate Nominal", value: biRate, min: 2.5, max: 9.0, step: 0.25, unit: "%", set: setBiRate },
            { label: "Inflasi IHK Indonesia (YoY)", value: cpiIdn, min: 0.5, max: 8.0, step: 0.1, unit: "%", set: setCpiIdn },
            { label: "Depresiasi Kurs USD/IDR / thn", value: fxDeprPct, min: -6.0, max: 12.0, step: 0.5, unit: "%", set: setFxDeprPct },
            { label: "Yield SBN 10Y", value: sbn10y, min: 4.0, max: 10.0, step: 0.1, unit: "%", set: setSbn10y },
            { label: "Fed Funds Rate", value: fedRate, min: 1.0, max: 7.0, step: 0.25, unit: "%", set: setFedRate },
            { label: "Inflasi CPI AS (YoY)", value: cpiUsa, min: 0.5, max: 7.0, step: 0.1, unit: "%", set: setCpiUsa },
            { label: "Yield US Treasury 10Y", value: ust10y, min: 2.0, max: 7.0, step: 0.1, unit: "%", set: setUst10y },
          ].map((s) => (
            <div key={s.label} className="space-y-1">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-[#4A4640]">{s.label}</span>
                <span className="font-mono-tabular font-bold text-[#121212]">
                  {s.value > 0 && s.min < 0 ? "+" : ""}
                  {s.value} {s.unit}
                </span>
              </div>
              <input
                type="range"
                min={s.min}
                max={s.max}
                step={s.step}
                value={s.value}
                onChange={(e) => s.set(Number(e.target.value))}
                className="ei-slider w-full"
                aria-label={s.label}
              />
            </div>
          ))}
        </div>
      </div>

      <div className="space-y-4 lg:col-span-7">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="glass-bento p-3.5">
            <div className="text-[10px] text-[#59554E]">Real BI Rate (Ex-Post)</div>
            <div className={`font-mono-tabular text-2xl font-bold ${calc.realBiRate >= 1.5 ? "text-[#146C43]" : "text-[#B45309]"}`}>
              {calc.realBiRate >= 0 ? "+" : ""}
              {calc.realBiRate}%
            </div>
            <div className="text-[10px] text-[#59554E]">Spread riil vs Fed: {calc.realPolicySpreadBps >= 0 ? "+" : ""}{calc.realPolicySpreadBps} bps</div>
          </div>
          <div className="glass-bento p-3.5">
            <div className="text-[10px] text-[#59554E]">Spread SBN–UST 10Y</div>
            <div className="font-mono-tabular text-2xl font-bold text-[#006BA2]">
              {calc.nominalBondSpreadBps >= 0 ? "+" : ""}
              {calc.nominalBondSpreadBps} bps
            </div>
            <div className="text-[10px] text-[#59554E]">Sebelum penyesuaian FX</div>
          </div>
          <div className="glass-bento p-3.5">
            <div className="text-[10px] text-[#59554E]">Carry SBN 10Y (FX-Adjusted)</div>
            <div className={`font-mono-tabular text-2xl font-bold ${calc.fxAdjustedCarryPct >= 0 ? "text-[#146C43]" : "text-[#E3120B]"}`}>
              {calc.fxAdjustedCarryPct >= 0 ? "+" : ""}
              {calc.fxAdjustedCarryPct}%
            </div>
            <div className="text-[10px] font-semibold text-[#121212]">{calc.stance}</div>
          </div>
        </div>

        <ChartContainer
          title="Dekomposisi Suku Bunga Riil & FX-Adjusted Carry"
          subtitle="Formula: Real Rate = Nominal − Inflasi · Carry FX-Adj = (SBN 10Y − UST 10Y) − Ekspektasi Depresiasi FX"
          option={chartOption}
          height={250}
          enableZoom={false}
        />
      </div>
    </div>
  );
}

// =========================================================================
// 4. LIVE IMF WEO PROJECTIONS & OECD SDMX CLI OUTLOOK
// =========================================================================
interface ImfOecdPayload {
  fetchedAt: string;
  cached: boolean;
  imf: {
    source: string;
    years: string[];
    gdp: Array<{ iso3: string; label: string; values: Array<number | null> }>;
    cpi: Array<{ iso3: string; label: string; values: Array<number | null> }>;
    debt: Array<{ iso3: string; label: string; values: Array<number | null> }>;
  };
  oecd: {
    source: string;
    note: string;
    periods: string[];
    seriesByCountry: Record<string, Array<{ period: string; value: number }>>;
  };
}

export function ImfOecdOutlookPanel() {
  const [data, setData] = useState<ImfOecdPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [imfMetric, setImfMetric] = useState<"gdp" | "cpi" | "debt">("gdp");

  const loadOutlook = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await apiFetch<ImfOecdPayload>("/api/v1/macro-os/imf-oecd-outlook");
      setData(res);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal memuat data live IMF & OECD.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadOutlook();
  }, []);

  const imfChartOption = useMemo<echarts.EChartsCoreOption | null>(() => {
    if (!data?.imf) return null;
    const rows = data.imf[imfMetric];
    if (!rows?.length) return null;
    return {
      ...TERMINAL_CHART_BASE,
      legend: { top: 0, textStyle: { color: "#59554E", fontSize: 10 } },
      grid: { top: 36, left: 40, right: 20, bottom: 26, containLabel: true },
      xAxis: { type: "category", data: data.imf.years, axisLabel: { color: "#59554E", fontSize: 10 } },
      yAxis: {
        type: "value",
        name: imfMetric === "debt" ? "% PDB" : "%",
        scale: true,
        splitLine: { lineStyle: { color: "#D6D1C7", type: "dashed" } },
      },
      series: rows.map((r, idx) => ({
        name: r.label,
        type: "line",
        smooth: 0.25,
        data: r.values,
        lineStyle: {
          color: r.iso3 === "IDN" ? "#E3120B" : ECONOMIST_PALETTE[(idx + 1) % ECONOMIST_PALETTE.length],
          width: r.iso3 === "IDN" ? 3 : 1.9,
          type: r.iso3 === "WEOWORLD" ? "dashed" : "solid",
        },
        itemStyle: { color: r.iso3 === "IDN" ? "#E3120B" : ECONOMIST_PALETTE[(idx + 1) % ECONOMIST_PALETTE.length] },
      })),
    };
  }, [data, imfMetric]);

  const oecdChartOption = useMemo<echarts.EChartsCoreOption | null>(() => {
    if (!data?.oecd?.periods?.length) return null;
    const countries: Array<{ iso3: string; label: string; color: string }> = [
      { iso3: "IDN", label: "Indonesia", color: "#E3120B" },
      { iso3: "USA", label: "Amerika Serikat", color: "#006BA2" },
      { iso3: "CHN", label: "Tiongkok", color: "#B45309" },
      { iso3: "JPN", label: "Jepang", color: "#146C43" },
    ];
    return {
      ...TERMINAL_CHART_BASE,
      legend: { top: 0, textStyle: { color: "#59554E", fontSize: 11 } },
      grid: { top: 36, left: 46, right: 20, bottom: 26, containLabel: true },
      xAxis: { type: "category", data: data.oecd.periods, axisLabel: { color: "#59554E", fontSize: 10 } },
      yAxis: {
        type: "value",
        scale: true,
        splitLine: { lineStyle: { color: "#D6D1C7", type: "dashed" } },
      },
      series: countries
        .filter((c) => (data.oecd.seriesByCountry[c.iso3]?.length ?? 0) > 0)
        .map((c) => {
          const map = new Map(data.oecd.seriesByCountry[c.iso3].map((p) => [p.period, p.value]));
          return {
            name: c.label,
            type: "line",
            smooth: 0.25,
            data: data.oecd.periods.map((per) => map.get(per) ?? null),
            lineStyle: { color: c.color, width: c.iso3 === "IDN" ? 3 : 2 },
            itemStyle: { color: c.color },
            markLine:
              c.iso3 === "IDN"
                ? {
                    silent: true,
                    symbol: "none",
                    lineStyle: { color: "#121212", type: "dashed", width: 1 },
                    data: [{ yAxis: 100 }],
                  }
                : undefined,
          };
        }),
    };
  }, [data]);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <ChartContainer
            title="IMF World Economic Outlook (2023–2029) — Live API"
            subtitle={data?.imf.source ?? "Menarik proyeksi resmi IMF DataMapper API v1..."}
            option={imfChartOption}
            height={295}
            loading={loading}
            error={errorMsg}
            rightSlot={
              <div className="flex items-center gap-1">
                {([
                  { id: "gdp", label: "PDB Riil" },
                  { id: "cpi", label: "Inflasi" },
                  { id: "debt", label: "Utang/PDB" },
                ] as const).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setImfMetric(t.id)}
                    className={`rounded-md px-2 py-1 text-[11px] font-medium ${
                      imfMetric === t.id ? "btn-red-gradient" : "border border-[#D6D1C7] bg-white text-[#59554E]"
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => void loadOutlook()}
                  aria-label="Muat ulang data IMF dan OECD"
                  className="rounded border border-[#D6D1C7] bg-white p-1 text-[#59554E] hover:border-[#006BA2]"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
                </button>
              </div>
            }
          />
        </div>
        <div className="lg:col-span-5">
          <ChartContainer
            title="OECD Composite Leading Indicator (CLI) — Live SDMX"
            subtitle={data?.oecd.note ?? "Menarik indeks momentum bulanan OECD..."}
            option={oecdChartOption}
            height={295}
            loading={loading}
            error={errorMsg}
          />
        </div>
      </div>
    </div>
  );
}
