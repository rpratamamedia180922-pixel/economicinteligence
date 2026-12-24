import { useEffect, useMemo, useState } from "react";
import * as echarts from "echarts";
import { Pause, Play, RefreshCw, RotateCcw } from "lucide-react";
import { ChartContainer, TERMINAL_CHART_BASE } from "./ChartContainer";
import { ErrorState, KpiCard, LoadingSkeleton } from "./UiPrimitives";
import { apiFetch } from "../lib/apiClient";
import { formatNumber } from "../lib/formatters";

interface YieldFrame {
  date: string;
  monthLabel: string;
  ust: Array<number | null>;
  sbn: number[];
}

interface CommodityRow {
  code: string;
  name: string;
  unit: string;
  value: number;
  deltaPct: number;
  date: string;
  source: string;
  isLiveApi: boolean;
}

interface YieldCommodityPayload {
  fetchedAt: string;
  cached: boolean;
  ustSource: string;
  sbnSource: string;
  tenors: string[];
  frames: YieldFrame[];
  baselineCommodities: {
    brentUsd: number;
    cpoUsd: number;
    coalUsd: number;
    nickelUsd: number;
    usdIdr: number;
  };
  commodities: CommodityRow[];
}

export function YieldAndCommodityPanel({ section }: { section: "yield_curve" | "commodity_trade" }) {
  const [data, setData] = useState<YieldCommodityPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Yield curve timeline play state
  const [frameIdx, setFrameIdx] = useState(0);
  const [playing, setPlaying] = useState(false);

  // Commodity shock simulator state
  const [brentUsd, setBrentUsd] = useState(74);
  const [cpoUsd, setCpoUsd] = useState(970);
  const [nickelUsd, setNickelUsd] = useState(16200);
  const [coalUsd, setCoalUsd] = useState(122);
  const [usdIdr, setUsdIdr] = useState(15890);

  const loadData = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await apiFetch<YieldCommodityPayload>("/api/v1/macro-os/yield-commodity-live");
      setData(res);
      if (res.frames?.length) {
        setFrameIdx(res.frames.length - 1);
      }
      if (res.baselineCommodities) {
        setBrentUsd(Math.round(res.baselineCommodities.brentUsd));
        setCpoUsd(Math.round(res.baselineCommodities.cpoUsd));
        setCoalUsd(Math.round(res.baselineCommodities.coalUsd));
        setNickelUsd(Math.round(res.baselineCommodities.nickelUsd));
        setUsdIdr(Math.round(res.baselineCommodities.usdIdr));
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal memuat data kurva yield & komoditas.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  const totalFrames = data?.frames?.length ?? 0;

  useEffect(() => {
    if (!playing || totalFrames <= 1) return;
    const timer = window.setInterval(() => {
      setFrameIdx((prev) => {
        if (prev >= totalFrames - 1) {
          setPlaying(false);
          return totalFrames - 1;
        }
        return prev + 1;
      });
    }, 750);
    return () => window.clearInterval(timer);
  }, [playing, totalFrames]);

  const activeFrame = data?.frames?.[Math.min(frameIdx, Math.max(0, totalFrames - 1))] ?? null;

  const yieldMetrics = useMemo(() => {
    if (!activeFrame || !data?.tenors) return null;
    const idx2 = data.tenors.indexOf("2Y");
    const idx10 = data.tenors.indexOf("10Y");
    const ust2 = activeFrame.ust[idx2] ?? null;
    const ust10 = activeFrame.ust[idx10] ?? null;
    const sbn2 = activeFrame.sbn[idx2] ?? null;
    const sbn10 = activeFrame.sbn[idx10] ?? null;

    const ustSlopeBps = ust10 !== null && ust2 !== null ? Math.round((ust10 - ust2) * 100) : null;
    const sbnSlopeBps = sbn10 !== null && sbn2 !== null ? Math.round((sbn10 - sbn2) * 100) : null;
    const spread10yBps = sbn10 !== null && ust10 !== null ? Math.round((sbn10 - ust10) * 100) : null;
    return { ust2, ust10, sbn2, sbn10, ustSlopeBps, sbnSlopeBps, spread10yBps };
  }, [activeFrame, data]);

  const yieldChartOption = useMemo<echarts.EChartsCoreOption | null>(() => {
    if (!activeFrame || !data?.tenors) return null;
    return {
      ...TERMINAL_CHART_BASE,
      legend: { top: 0, textStyle: { color: "#4A4640", fontSize: 11 } },
      tooltip: {
        ...TERMINAL_CHART_BASE.tooltip,
        trigger: "axis",
        valueFormatter: (v: unknown) => (typeof v === "number" ? `${v.toFixed(2)}%` : "—"),
      },
      grid: { top: 38, left: 42, right: 24, bottom: 28, containLabel: true },
      xAxis: {
        type: "category",
        data: data.tenors,
        axisLabel: { color: "#59554E", fontFamily: "IBM Plex Mono", fontSize: 10 },
      },
      yAxis: {
        type: "value",
        name: "Imbal Hasil (%)",
        min: (val: { min: number }) => Math.max(0, Math.floor((val.min - 0.5) * 2) / 2),
        splitLine: { lineStyle: { color: "#D6D1C7", type: "dashed" } },
      },
      series: [
        {
          name: "Kurva SBN Indonesia (%)",
          type: "line",
          smooth: 0.3,
          symbolSize: 7,
          data: activeFrame.sbn,
          lineStyle: { color: "#E3120B", width: 3 },
          itemStyle: { color: "#E3120B" },
          areaStyle: { color: "rgba(227,18,11,0.08)" },
        },
        {
          name: "Kurva US Treasury Live (%)",
          type: "line",
          smooth: 0.3,
          symbolSize: 7,
          data: activeFrame.ust,
          lineStyle: { color: "#006BA2", width: 2.5, type: "dashed" },
          itemStyle: { color: "#006BA2" },
          areaStyle: { color: "rgba(0,107,162,0.06)" },
        },
      ],
    };
  }, [activeFrame, data]);

  // Commodity trade balance & fiscal sensitivity computation
  const tradeSim = useMemo(() => {
    const base = data?.baselineCommodities ?? {
      brentUsd: 74,
      cpoUsd: 970,
      coalUsd: 122,
      nickelUsd: 16200,
      usdIdr: 15890,
    };
    const brentDelta = brentUsd - base.brentUsd;
    const cpoDelta = cpoUsd - base.cpoUsd;
    const nickelDelta = nickelUsd - base.nickelUsd;
    const coalDelta = coalUsd - base.coalUsd;
    const fxFactor = usdIdr / base.usdIdr;

    // Annual USD Billion trade balance impact sensitivities for Indonesia
    const cpoExportUsdB = (cpoDelta / 100) * 2.75;
    const coalExportUsdB = (coalDelta / 20) * 4.15;
    const nickelExportUsdB = (nickelDelta / 2000) * 2.15;
    const oilImportDragUsdB = -(brentDelta / 10) * 3.15;

    const netTradeDeltaUsdB = cpoExportUsdB + coalExportUsdB + nickelExportUsdB + oilImportDragUsdB;
    const baseTradeSurplusUsdB = 31.2;
    const projectedTradeUsdB = baseTradeSurplusUsdB + netTradeDeltaUsdB;
    // Current account % GDP (~$1.42T nominal GDP)
    const caDeltaPctGdp = (netTradeDeltaUsdB / 1420) * 100;
    const projectedCaPctGdp = -0.65 + caDeltaPctGdp;
    // Fuel subsidy APBN pressure (Rp Triliun): +$10/bbl Brent adds ~Rp 42T subsidy + FX weakens cost
    const subsidyPressureIdrT =
      (brentDelta / 10) * 42 * fxFactor + ((usdIdr - base.usdIdr) / 500) * 12;

    return {
      cpoExportUsdB,
      coalExportUsdB,
      nickelExportUsdB,
      oilImportDragUsdB,
      netTradeDeltaUsdB,
      projectedTradeUsdB,
      caDeltaPctGdp,
      projectedCaPctGdp,
      subsidyPressureIdrT,
    };
  }, [data, brentUsd, cpoUsd, nickelUsd, coalUsd, usdIdr]);

  const commodityChartOption = useMemo<echarts.EChartsCoreOption>(
    () => ({
      ...TERMINAL_CHART_BASE,
      tooltip: {
        ...TERMINAL_CHART_BASE.tooltip,
        trigger: "axis",
        axisPointer: { type: "shadow" },
        valueFormatter: (v: unknown) => (typeof v === "number" ? `${v >= 0 ? "+" : ""}${v.toFixed(2)} USD B` : "—"),
      },
      grid: { top: 22, left: 20, right: 32, bottom: 26, containLabel: true },
      xAxis: {
        type: "category",
        data: ["Ekspor CPO", "Ekspor Batu Bara", "Hilirisasi Nikel", "Impor BBM/Minyak", "Net Neraca Dagang"],
        axisLabel: { color: "#59554E", fontSize: 10 },
      },
      yAxis: {
        type: "value",
        name: "Delta USD Miliar / Thn",
        splitLine: { lineStyle: { color: "#D6D1C7", type: "dashed" } },
      },
      series: [
        {
          name: "Dampak Neraca Dagang",
          type: "bar",
          barMaxWidth: 36,
          data: [
            tradeSim.cpoExportUsdB,
            tradeSim.coalExportUsdB,
            tradeSim.nickelExportUsdB,
            tradeSim.oilImportDragUsdB,
            tradeSim.netTradeDeltaUsdB,
          ].map((val, idx) => ({
            value: Number(val.toFixed(2)),
            itemStyle: {
              color: idx === 4 ? (val >= 0 ? "#006BA2" : "#E3120B") : val >= 0 ? "#146C43" : "#E3120B",
              borderRadius: val >= 0 ? [3, 3, 0, 0] : [0, 0, 3, 3],
            },
          })),
          label: {
            show: true,
            position: "top",
            formatter: (p: any) => `${p.value >= 0 ? "+" : ""}${p.value}B`,
            color: "#121212",
            fontSize: 10,
            fontFamily: "IBM Plex Mono",
          },
        },
      ],
    }),
    [tradeSim]
  );

  if (loading && !data) return <LoadingSkeleton rows={5} />;

  if (section === "yield_curve") {
    return (
      <div className="space-y-4">
        {errorMsg && <ErrorState message={errorMsg} onRetry={loadData} />}

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <KpiCard
            title="Spread SBN–UST 10Y"
            value={yieldMetrics?.spread10yBps !== null && yieldMetrics?.spread10yBps !== undefined ? `${yieldMetrics.spread10yBps} bps` : "—"}
            meta={["Daya Tarik Carry", "10 Tahun"]}
          />
          <KpiCard
            title="Slope SBN (10Y–2Y)"
            value={yieldMetrics?.sbnSlopeBps !== null && yieldMetrics?.sbnSlopeBps !== undefined ? `${yieldMetrics.sbnSlopeBps >= 0 ? "+" : ""}${yieldMetrics.sbnSlopeBps} bps` : "—"}
            deltaTone={yieldMetrics?.sbnSlopeBps !== null && yieldMetrics?.sbnSlopeBps !== undefined && yieldMetrics.sbnSlopeBps < 0 ? "negative" : "positive"}
            deltaText={yieldMetrics?.sbnSlopeBps !== null && yieldMetrics?.sbnSlopeBps !== undefined && yieldMetrics.sbnSlopeBps < 0 ? "Kurva Inversi" : "Normal Steep"}
            meta={["Kurva Domestik"]}
          />
          <KpiCard
            title="Slope US Treasury (10Y–2Y)"
            value={yieldMetrics?.ustSlopeBps !== null && yieldMetrics?.ustSlopeBps !== undefined ? `${yieldMetrics.ustSlopeBps >= 0 ? "+" : ""}${yieldMetrics.ustSlopeBps} bps` : "—"}
            deltaTone={yieldMetrics?.ustSlopeBps !== null && yieldMetrics?.ustSlopeBps !== undefined && yieldMetrics.ustSlopeBps < 0 ? "negative" : "positive"}
            deltaText={yieldMetrics?.ustSlopeBps !== null && yieldMetrics?.ustSlopeBps !== undefined && yieldMetrics.ustSlopeBps < 0 ? "Sinyal Inversi" : "Positif"}
            meta={["US Treasury Live"]}
          />
          <KpiCard
            title="Periode Kurva Aktif"
            value={activeFrame?.date ?? "—"}
            meta={["Live US Treasury CSV", "SBN DB"]}
          />
        </div>

        <ChartContainer
          title="Animasi Kurva Imbal Hasil Obligasi: Indonesia SBN vs US Treasury (1M – 30Y)"
          subtitle={`${data?.ustSource ?? ""} · ${data?.sbnSource ?? ""}`}
          option={yieldChartOption}
          height={340}
        />

        <div className="glass-bento flex flex-wrap items-center gap-3 px-4 py-2.5">
          {totalFrames > 1 && (
            <>
              <button
                type="button"
                onClick={() => {
                  if (!playing && frameIdx >= totalFrames - 1) setFrameIdx(0);
                  setPlaying((p) => !p);
                }}
                className="btn-red-gradient inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold"
              >
                {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                {playing ? "Jeda Animasi" : "Putar Pergeseran Kurva 2026"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setPlaying(false);
                  setFrameIdx(0);
                }}
                title="Ulangi dari Januari"
                className="rounded border border-[#D6D1C7] bg-white p-1.5 text-[#59554E] hover:border-[#E3120B]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
              <input
                type="range"
                min={0}
                max={totalFrames - 1}
                value={frameIdx}
                onChange={(e) => {
                  setPlaying(false);
                  setFrameIdx(Number(e.target.value));
                }}
                className="ei-slider min-w-[160px] flex-1"
                aria-label="Timeline bulan kurva imbal hasil"
              />
              <span className="font-mono-tabular rounded border border-[#D6D1C7] bg-white px-2.5 py-0.5 text-xs font-bold text-[#121212]">
                {activeFrame?.date ?? "—"}
              </span>
            </>
          )}
          <button
            type="button"
            onClick={() => void loadData()}
            className="ml-auto inline-flex items-center gap-1 rounded border border-[#D6D1C7] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#121212] hover:border-[#006BA2]"
          >
            <RefreshCw className="h-3 w-3" /> Muat Ulang Live
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {errorMsg && <ErrorState message={errorMsg} onRetry={loadData} />}

      {/* Live & DB Commodity Spot Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
        {(data?.commodities ?? []).map((c) => (
          <div key={c.code} className="glass-bento p-3">
            <div className="flex items-center justify-between gap-1 text-[10px]">
              <span className="font-semibold text-[#59554E] truncate">{c.name}</span>
              {c.isLiveApi && <span className="anim-live-dot shrink-0" title="Live API" />}
            </div>
            <div className="font-mono-tabular mt-1 text-base font-bold text-[#121212]">
              {formatNumber(c.value, c.unit.includes("bbl") ? 2 : 0)}
            </div>
            <div className="mt-0.5 text-[10px] text-[#59554E] truncate">
              {c.unit} · {c.source}
            </div>
          </div>
        ))}
      </div>

      {/* Interactive Commodity Shock -> Trade Balance & APBN Simulator */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="glass-bento space-y-3 p-4 lg:col-span-5">
          <div className="flex items-center justify-between">
            <h3 className="font-serif text-sm font-bold text-[#121212]">
              Simulator Komoditas → Neraca Dagang &amp; APBN
            </h3>
            <button
              type="button"
              onClick={() => {
                if (data?.baselineCommodities) {
                  setBrentUsd(Math.round(data.baselineCommodities.brentUsd));
                  setCpoUsd(Math.round(data.baselineCommodities.cpoUsd));
                  setCoalUsd(Math.round(data.baselineCommodities.coalUsd));
                  setNickelUsd(Math.round(data.baselineCommodities.nickelUsd));
                  setUsdIdr(Math.round(data.baselineCommodities.usdIdr));
                }
              }}
              className="inline-flex items-center gap-1 rounded border border-[#D6D1C7] bg-white px-2 py-0.5 text-[10px] font-medium text-[#59554E] hover:border-[#E3120B]"
            >
              <RotateCcw className="h-3 w-3" /> Baseline
            </button>
          </div>

          {[
            { label: "Minyak Mentah Brent", val: brentUsd, set: setBrentUsd, min: 45, max: 130, step: 1, unit: "USD/bbl" },
            { label: "Crude Palm Oil (CPO)", val: cpoUsd, set: setCpoUsd, min: 650, max: 1450, step: 10, unit: "USD/MT" },
            { label: "Nikel LME / Hilirisasi", val: nickelUsd, set: setNickelUsd, min: 11000, max: 26000, step: 250, unit: "USD/MT" },
            { label: "Batu Bara Newcastle", val: coalUsd, set: setCoalUsd, min: 70, max: 240, step: 2, unit: "USD/MT" },
            { label: "Kurs USD/IDR", val: usdIdr, set: setUsdIdr, min: 14500, max: 17500, step: 50, unit: "IDR" },
          ].map((s) => (
            <div key={s.label} className="space-y-1">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-[#4A4640]">{s.label}</span>
                <span className="font-mono-tabular font-bold text-[#121212]">
                  {formatNumber(s.val, 0)} {s.unit}
                </span>
              </div>
              <input
                type="range"
                min={s.min}
                max={s.max}
                step={s.step}
                value={s.val}
                onChange={(e) => s.set(Number(e.target.value))}
                className="ei-slider w-full"
                aria-label={s.label}
              />
            </div>
          ))}
        </div>

        <div className="space-y-3 lg:col-span-7">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <KpiCard
              title="Delta Neraca Dagang"
              value={`${tradeSim.netTradeDeltaUsdB >= 0 ? "+" : ""}${tradeSim.netTradeDeltaUsdB.toFixed(2)}B`}
              deltaTone={tradeSim.netTradeDeltaUsdB >= 0 ? "positive" : "negative"}
              deltaText={`Surplus: $${tradeSim.projectedTradeUsdB.toFixed(1)}B`}
              meta={["USD Miliar / Thn"]}
            />
            <KpiCard
              title="Transaksi Berjalan (% PDB)"
              value={`${tradeSim.projectedCaPctGdp.toFixed(2)}%`}
              deltaTone={tradeSim.caDeltaPctGdp >= 0 ? "positive" : "negative"}
              deltaText={`${tradeSim.caDeltaPctGdp >= 0 ? "+" : ""}${tradeSim.caDeltaPctGdp.toFixed(2)} pp`}
              meta={["Current Account"]}
            />
            <KpiCard
              title="Tekanan Subsidi Energi"
              value={`${tradeSim.subsidyPressureIdrT >= 0 ? "+" : ""}${tradeSim.subsidyPressureIdrT.toFixed(1)}T`}
              deltaTone={tradeSim.subsidyPressureIdrT > 15 ? "negative" : "neutral"}
              deltaText="vs Baseline APBN"
              meta={["IDR Triliun (Est.)"]}
            />
          </div>

          <ChartContainer
            title="Dampak Komoditas Global ke Neraca Perdagangan Indonesia"
            subtitle="Keseimbangan windfall ekspor (CPO, Batu Bara, Nikel) terhadap beban impor BBM/Minyak Brent"
            option={commodityChartOption}
            height={265}
          />
        </div>
      </div>
    </div>
  );
}
