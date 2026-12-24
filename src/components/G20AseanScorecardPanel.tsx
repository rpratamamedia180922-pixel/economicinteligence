import { useEffect, useMemo, useState } from "react";
import * as echarts from "echarts";
import { RefreshCw } from "lucide-react";
import { ChartContainer } from "./ChartContainer";
import { ErrorState, LoadingSkeleton } from "./UiPrimitives";
import { apiFetch } from "../lib/apiClient";

interface ScorecardRow {
  iso3: string;
  label: string;
  bloc: string;
  gdp: number | null;
  cpi: number | null;
  debt: number | null;
  ca: number | null;
  unemp: number | null;
  scores: {
    growth: number;
    price: number;
    fiscal: number;
    external: number;
    labor: number;
  };
  compositeScore: number;
}

interface ScorecardPayload {
  fetchedAt: string;
  cached: boolean;
  referenceYear: string;
  source: string;
  rows: ScorecardRow[];
}

export function G20AseanScorecardPanel() {
  const [data, setData] = useState<ScorecardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [blocFilter, setBlocFilter] = useState<"ALL" | "ASEAN" | "G20">("ALL");

  const loadScorecard = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await apiFetch<ScorecardPayload>("/api/v1/macro-os/g20-asean-scorecard");
      setData(res);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal memuat scorecard makro G20 & ASEAN.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadScorecard();
  }, []);

  const filteredRows = useMemo(() => {
    if (!data?.rows) return [];
    if (blocFilter === "ALL") return data.rows;
    return data.rows.filter((r) => r.bloc.includes(blocFilter));
  }, [data, blocFilter]);

  const heatmapOption = useMemo<echarts.EChartsCoreOption | null>(() => {
    if (!filteredRows.length) return null;
    const pillars = ["Pertumbuhan\nPDB", "Stabilitas\nInflasi", "Bantalan\nUtang Fiskal", "Neraca\nEksternal CA", "Resiliensi\nTenaga Kerja"];
    const ordered = [...filteredRows].reverse();
    const countryLabels = ordered.map((r) => `${r.iso3} (${r.compositeScore})`);
    const cells: Array<[number, number, number]> = [];

    ordered.forEach((r, yIdx) => {
      const vals = [r.scores.growth, r.scores.price, r.scores.fiscal, r.scores.external, r.scores.labor];
      vals.forEach((v, xIdx) => {
        cells.push([xIdx, yIdx, v]);
      });
    });

    return {
      backgroundColor: "transparent",
      tooltip: {
        position: "top",
        backgroundColor: "#FFFFFF",
        borderColor: "#121212",
        borderWidth: 1,
        textStyle: { color: "#121212", fontSize: 11 },
        formatter: (p: any) => {
          const [x, y, val] = p.data;
          const row = ordered[y];
          return `<b>${row.label} (${row.iso3})</b><br/>Pilar: ${pillars[x].replace("\n", " ")}<br/>Skor Kesehatan: <b>${val}/100</b> (Komposit: ${row.compositeScore})`;
        },
      },
      grid: { top: 20, bottom: 42, left: 105, right: 24 },
      xAxis: {
        type: "category",
        data: pillars,
        axisLabel: { color: "#59554E", fontSize: 10, interval: 0 },
        axisLine: { lineStyle: { color: "#D6D1C7" } },
      },
      yAxis: {
        type: "category",
        data: countryLabels,
        axisLabel: { color: "#121212", fontFamily: "IBM Plex Mono", fontSize: 10, fontWeight: 600 },
        axisLine: { lineStyle: { color: "#D6D1C7" } },
      },
      visualMap: {
        min: 15,
        max: 95,
        show: false,
        inRange: { color: ["#F3C2C0", "#FEF3C7", "#D1FAE5", "#006BA2"] },
      },
      series: [
        {
          type: "heatmap",
          data: cells,
          label: { show: true, color: "#121212", fontSize: 10.5, fontFamily: "IBM Plex Mono", fontWeight: 600 },
          itemStyle: { borderColor: "#FFFFFF", borderWidth: 2 },
        },
      ],
    };
  }, [filteredRows]);

  if (loading && !data) return <LoadingSkeleton rows={5} />;

  return (
    <div className="space-y-4">
      {errorMsg && <ErrorState message={errorMsg} onRetry={loadScorecard} />}

      {/* Controls */}
      <div className="glass-bento flex flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div>
          <h3 className="font-serif text-sm font-bold text-[#121212]">
            Heatmap Scorecard Kesehatan Makro G20 &amp; ASEAN ({data?.referenceYear ?? "2026"})
          </h3>
          <p className="text-xs text-[#59554E]">
            Skor 0–100 dihitung langsung dari data live IMF WEO (Pertumbuhan PDB, Inflasi, Utang Fiskal, Transaksi Berjalan, Pengangguran).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded border border-[#D6D1C7] bg-[#F4F1EA] p-0.5 text-[11px]">
            {(
              [
                { id: "ALL", label: "Semua (15)" },
                { id: "ASEAN", label: "ASEAN (6)" },
                { id: "G20", label: "G20 Peers (10)" },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setBlocFilter(f.id)}
                className={`rounded px-2.5 py-1 font-medium transition-colors ${
                  blocFilter === f.id ? "bg-white font-bold text-[#121212] shadow-sm" : "text-[#59554E]"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => void loadScorecard()}
            className="inline-flex items-center gap-1 rounded border border-[#D6D1C7] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#121212] hover:border-[#006BA2]"
          >
            <RefreshCw className="h-3 w-3" /> Sync IMF
          </button>
        </div>
      </div>

      <ChartContainer
        title="Peta Panas 5 Pilar Resiliensi Makroekonomi (0–100)"
        subtitle="Merah = rentan / deviasi tinggi · Biru/Hijau = stabil & kuat · Urutan berdasarkan skor komposit tertinggi"
        option={heatmapOption}
        height={Math.max(300, filteredRows.length * 29)}
        enableZoom={false}
      />

      {/* Full Quantitative Matrix Table */}
      <div className="glass-bento p-4">
        <div className="mb-2 flex items-center justify-between text-xs">
          <span className="font-serif font-bold text-[#121212]">Tabel Angka Fundamental IMF WEO {data?.referenceYear}</span>
          <span className="text-[11px] text-[#59554E]">{data?.source}</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#D6D1C7] text-[#59554E]">
              <tr>
                <th className="py-2 pr-3">Peringkat &amp; Negara</th>
                <th className="py-2 pr-3">Blok</th>
                <th className="py-2 pr-3 text-right">PDB YoY</th>
                <th className="py-2 pr-3 text-right">IHK / CPI</th>
                <th className="py-2 pr-3 text-right">Utang % PDB</th>
                <th className="py-2 pr-3 text-right">Transaksi Berjalan</th>
                <th className="py-2 pr-3 text-right">Pengangguran</th>
                <th className="py-2 text-right">Skor Komposit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EDE9E0]">
              {filteredRows.map((r, i) => {
                const isIdn = r.iso3 === "IDN";
                return (
                  <tr key={r.iso3} className={isIdn ? "bg-[#FEF2F2]/75 font-semibold" : "hover:bg-white/60"}>
                    <td className="py-2 pr-3 text-[#121212]">
                      <span className="font-mono-tabular mr-1.5 text-[10px] text-[#59554E]">#{i + 1}</span>
                      {r.label}
                      {isIdn && <span className="ml-1.5 text-[10px] font-bold text-[#E3120B]">(FOKUS RI)</span>}
                    </td>
                    <td className="font-mono-tabular py-2 pr-3 text-[10px] text-[#59554E]">{r.bloc}</td>
                    <td className="font-mono-tabular py-2 pr-3 text-right">{r.gdp !== null ? `${r.gdp.toFixed(1)}%` : "—"}</td>
                    <td className="font-mono-tabular py-2 pr-3 text-right">{r.cpi !== null ? `${r.cpi.toFixed(1)}%` : "—"}</td>
                    <td className="font-mono-tabular py-2 pr-3 text-right">{r.debt !== null ? `${r.debt.toFixed(1)}%` : "—"}</td>
                    <td className="font-mono-tabular py-2 pr-3 text-right">
                      {r.ca !== null ? `${r.ca >= 0 ? "+" : ""}${r.ca.toFixed(1)}%` : "—"}
                    </td>
                    <td className="font-mono-tabular py-2 pr-3 text-right">{r.unemp !== null ? `${r.unemp.toFixed(1)}%` : "—"}</td>
                    <td className="font-mono-tabular py-2 text-right font-bold text-[#006BA2]">{r.compositeScore}/100</td>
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
