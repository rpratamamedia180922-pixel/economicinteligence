import { useEffect, useMemo, useState } from "react";
import * as echarts from "echarts";
import { RefreshCw, ShieldCheck } from "lucide-react";
import { ChartContainer, TERMINAL_CHART_BASE } from "./ChartContainer";
import { ErrorState, KpiCard, LoadingSkeleton } from "./UiPrimitives";
import { apiFetch } from "../lib/apiClient";
import { formatNumber } from "../lib/formatters";

interface ExternalFlowTimelineRow {
  period: string;
  reservesUsdB: number;
  usdIdr: number;
  tradeBalUsdB: number;
  spread10yBps: number;
  rateSpreadBps: number;
  portfolioFlowProxyUsdB: number;
}

interface ExternalFlowPayload {
  generatedAt: string;
  provenanceNote: string;
  summary: {
    reservesUsdB: number;
    importCoverMonths: number;
    currentAccountPctGdp: number;
    fdiPctGdp: number;
    basicBalancePctGdp: number;
    spread10yBps: number;
    rateSpreadBps: number;
    cumulativeFlow6M: number;
    vulnerabilityScore: number;
    vulnerabilityBand: "Resilient" | "Moderate" | "Elevated";
  };
  timeline: ExternalFlowTimelineRow[];
}

export function ExternalCapitalFlowPanel() {
  const [data, setData] = useState<ExternalFlowPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadData = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await apiFetch<ExternalFlowPayload>("/api/v1/macro-os/external-capital-flow");
      setData(res);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal memuat panel arus modal & kerentanan eksternal.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  const flowAndReservesOption = useMemo<echarts.EChartsCoreOption | null>(() => {
    if (!data?.timeline?.length) return null;
    const rows = data.timeline;
    return {
      ...TERMINAL_CHART_BASE,
      legend: { top: 0, textStyle: { color: "#4A4640", fontSize: 11 } },
      tooltip: {
        ...TERMINAL_CHART_BASE.tooltip,
        trigger: "axis",
      },
      grid: { top: 38, left: 48, right: 56, bottom: 26, containLabel: true },
      xAxis: {
        type: "category",
        data: rows.map((r) => r.period),
        axisLabel: { color: "#59554E", fontSize: 10 },
      },
      yAxis: [
        {
          type: "value",
          name: "Arus Modal (USD B)",
          splitLine: { lineStyle: { color: "#D6D1C7", type: "dashed" } },
          axisLabel: { color: "#59554E", fontSize: 10 },
        },
        {
          type: "value",
          name: "Cadangan Devisa (USD B)",
          min: (v: { min: number }) => Math.floor(v.min - 8),
          splitLine: { show: false },
          axisLabel: { color: "#006BA2", fontSize: 10 },
        },
      ],
      series: [
        {
          name: "Proxy Arus Portofolio (USD B)",
          type: "bar",
          barMaxWidth: 20,
          data: rows.map((r) => ({
            value: r.portfolioFlowProxyUsdB,
            itemStyle: {
              color: r.portfolioFlowProxyUsdB >= 0 ? "#146C43" : "#E3120B",
              borderRadius: r.portfolioFlowProxyUsdB >= 0 ? [3, 3, 0, 0] : [0, 0, 3, 3],
            },
          })),
        },
        {
          name: "Cadangan Devisa BI (USD B)",
          type: "line",
          yAxisIndex: 1,
          smooth: 0.25,
          data: rows.map((r) => r.reservesUsdB),
          lineStyle: { color: "#006BA2", width: 2.5 },
          itemStyle: { color: "#006BA2" },
          areaStyle: { color: "rgba(0,107,162,0.08)" },
        },
      ],
    };
  }, [data]);

  const fxVsSpreadOption = useMemo<echarts.EChartsCoreOption | null>(() => {
    if (!data?.timeline?.length) return null;
    const rows = data.timeline;
    return {
      ...TERMINAL_CHART_BASE,
      legend: { top: 0, textStyle: { color: "#4A4640", fontSize: 11 } },
      tooltip: {
        ...TERMINAL_CHART_BASE.tooltip,
        trigger: "axis",
      },
      grid: { top: 38, left: 54, right: 48, bottom: 26, containLabel: true },
      xAxis: {
        type: "category",
        data: rows.map((r) => r.period),
        axisLabel: { color: "#59554E", fontSize: 10 },
      },
      yAxis: [
        {
          type: "value",
          name: "USD/IDR",
          scale: true,
          splitLine: { lineStyle: { color: "#D6D1C7", type: "dashed" } },
          axisLabel: { color: "#E3120B", fontSize: 10 },
        },
        {
          type: "value",
          name: "Spread 10Y (bps)",
          scale: true,
          splitLine: { show: false },
          axisLabel: { color: "#006BA2", fontSize: 10 },
        },
      ],
      series: [
        {
          name: "Kurs Spot USD/IDR",
          type: "line",
          smooth: 0.25,
          data: rows.map((r) => r.usdIdr),
          lineStyle: { color: "#E3120B", width: 2.5 },
          itemStyle: { color: "#E3120B" },
        },
        {
          name: "Spread SBN–UST 10Y (bps)",
          type: "line",
          yAxisIndex: 1,
          smooth: 0.25,
          data: rows.map((r) => r.spread10yBps),
          lineStyle: { color: "#006BA2", width: 2.2, type: "dashed" },
          itemStyle: { color: "#006BA2" },
        },
      ],
    };
  }, [data]);

  if (loading && !data) return <LoadingSkeleton rows={5} />;

  const s = data?.summary;
  const bandColor =
    s?.vulnerabilityBand === "Elevated"
      ? "negative"
      : s?.vulnerabilityBand === "Moderate"
      ? "warning"
      : "positive";

  return (
    <div className="space-y-4">
      {errorMsg && <ErrorState message={errorMsg} onRetry={loadData} />}

      <div className="glass-bento glass-bento-info flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs text-[#006BA2]">
        <span>
          <strong>Metodologi &amp; Provenance:</strong> {data?.provenanceNote}
        </span>
        <button
          type="button"
          onClick={() => void loadData()}
          className="inline-flex items-center gap-1 rounded border border-[#D6D1C7] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#121212] hover:border-[#006BA2]"
        >
          <RefreshCw className="h-3 w-3" /> Perbarui
        </button>
      </div>

      {/* Key External Buffer Metrics */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <KpiCard
          title="Cadangan Devisa RI"
          value={s ? `$${s.reservesUsdB.toFixed(1)}B` : "—"}
          deltaTone={s && s.importCoverMonths >= 6 ? "positive" : "warning"}
          deltaText={s ? `Cover ${s.importCoverMonths} bln impor` : ""}
          meta={["Ambang Aman > 3 Bln"]}
        />
        <KpiCard
          title="Basic Balance (CA + FDI)"
          value={s ? `${s.basicBalancePctGdp >= 0 ? "+" : ""}${s.basicBalancePctGdp.toFixed(2)}%` : "—"}
          deltaTone={s && s.basicBalancePctGdp >= 0 ? "positive" : "warning"}
          deltaText={s ? `CA ${s.currentAccountPctGdp}% · FDI +${s.fdiPctGdp}%` : ""}
          meta={["% PDB"]}
        />
        <KpiCard
          title="Arus Portofolio 6M (Proxy)"
          value={s ? `${s.cumulativeFlow6M >= 0 ? "+" : ""}$${s.cumulativeFlow6M.toFixed(2)}B` : "—"}
          deltaTone={s && s.cumulativeFlow6M >= 0 ? "positive" : "negative"}
          deltaText={s && s.cumulativeFlow6M >= 0 ? "Net Inflow" : "Net Outflow"}
          meta={["Kumulatif 6 Bulan"]}
        />
        <KpiCard
          title="Spread Imbal Hasil 10Y"
          value={s ? `${s.spread10yBps} bps` : "—"}
          deltaTone={s && s.spread10yBps >= 220 ? "positive" : "warning"}
          deltaText={s ? `Spread Kebijakan ${s.rateSpreadBps} bps` : ""}
          meta={["SBN vs US Treasury"]}
        />
        <KpiCard
          title="Indeks Kerentanan Eksternal"
          value={s ? `${s.vulnerabilityScore}/100` : "—"}
          deltaTone={bandColor}
          deltaText={s?.vulnerabilityBand ?? "—"}
          meta={["Komposit Eksternal"]}
        />
      </div>

      {/* Dual Charts: Capital Flow vs Reserves + USD/IDR vs Yield Spread */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <ChartContainer
          title="Arus Modal Portofolio (Proxy) vs Cadangan Devisa BI"
          subtitle="Batang hijau/merah = proxy aliran masuk/keluar portofolio bulanan · Area biru = cadangan devisa"
          option={flowAndReservesOption}
          height={310}
        />
        <ChartContainer
          title="Sensitivitas Kurs USD/IDR terhadap Spread Imbal Hasil SBN–UST"
          subtitle="Penyempitan spread 10Y biasanya memicu tekanan volatilitas Rupiah"
          option={fxVsSpreadOption}
          height={310}
        />
      </div>

      {/* External Resilience Checklist */}
      <div className="glass-bento p-4">
        <h4 className="flex items-center gap-1.5 font-serif text-sm font-bold text-[#121212]">
          <ShieldCheck className="h-4 w-4 text-[#146C43]" />
          Penyangga Ketahanan Eksternal Indonesia (Stress Snapshot)
        </h4>
        <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-3 text-xs">
          <div className="rounded-lg border border-[#D6D1C7]/75 bg-white/75 p-3">
            <div className="font-semibold text-[#121212]">Kecukupan Cadangan Impor &amp; ULN</div>
            <div className="font-mono-tabular mt-1 text-base font-bold text-[#146C43]">
              {s?.importCoverMonths ?? "—"} Bulan
            </div>
            <p className="mt-1 text-[11px] text-[#59554E]">
              Jauh melampaui standar kecukupan internasional (3 bulan impor &amp; pembayaran utang jangka pendek).
            </p>
          </div>
          <div className="rounded-lg border border-[#D6D1C7]/75 bg-white/75 p-3">
            <div className="font-semibold text-[#121212]">Penopang FDI Jangka Panjang</div>
            <div className="font-mono-tabular mt-1 text-base font-bold text-[#006BA2]">
              +{formatNumber(s?.fdiPctGdp ?? 0)}% PDB
            </div>
            <p className="mt-1 text-[11px] text-[#59554E]">
              Arus investasi langsung (hilirisasi &amp; manufaktur) menutup penuh defisit transaksi berjalan ({s?.currentAccountPctGdp}% PDB).
            </p>
          </div>
          <div className="rounded-lg border border-[#D6D1C7]/75 bg-white/75 p-3">
            <div className="font-semibold text-[#121212]">Bantalan Carry Suku Bunga &amp; Obligasi</div>
            <div className="font-mono-tabular mt-1 text-base font-bold text-[#121212]">
              +{s?.spread10yBps ?? "—"} bps (10Y)
            </div>
            <p className="mt-1 text-[11px] text-[#59554E]">
              Selisih imbal hasil SBN 10Y di atas US Treasury menjaga daya tarik lelang DJPPR dan arus portofolio asing.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
