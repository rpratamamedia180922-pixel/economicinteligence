import { useMemo, useState } from "react";
import * as echarts from "echarts";
import { RotateCcw } from "lucide-react";
import { ChartContainer } from "./ChartContainer";
import { formatNumber } from "../lib/formatters";

interface BaselineMacro {
  gdpYoy: number;
  cpiYoy: number;
  biRate: number;
  usdIdr: number;
  sbn10y: number;
  debtGdp: number;
}

interface TransmissionEdge {
  source: string;
  target: string;
  correlation: number;
  bestLagMonths: number;
  sampleSize: number;
  direction: "positive" | "negative";
  interpretation: string;
}

interface PolicyNodeMeta {
  id: string;
  label: string;
  x: number;
  y: number;
  category: "policy" | "market" | "macro";
  baseText: string;
  shockedText: string;
  deltaText: string;
  lag: string;
  elasticityNote: string;
}

export function MonetaryTransmissionPanel({
  baselineMacro,
  transmission,
}: {
  baselineMacro: BaselineMacro;
  transmission: { disclaimer: string; edges: TransmissionEdge[] };
}) {
  const [biShockBps, setBiShockBps] = useState(50);
  const [fedShockBps, setFedShockBps] = useState(25);
  const [selectedNodeId, setSelectedNodeId] = useState<string>("BI Rate");

  const biDeltaPp = biShockBps / 100;
  const fedDeltaPp = fedShockBps / 100;

  // Coherent structural pass-through equations calibrated for Indonesia open-economy monetary transmission
  const sim = useMemo(() => {
    const newBi = baselineMacro.biRate + biDeltaPp;
    const newFed = 3.5 + fedDeltaPp; // current FOMC upper reference
    const spreadChangeBps = biShockBps - fedShockBps;
    // UST 10Y reacts ~0.48x Fed shock; SBN 10Y reacts ~0.45x BI + 0.28x Fed
    const ust10DeltaPp = fedDeltaPp * 0.48;
    const sbn10DeltaPp = biDeltaPp * 0.45 + fedDeltaPp * 0.28;
    const newSbn10 = baselineMacro.sbn10y + sbn10DeltaPp;
    // FX USD/IDR: +100bps spread widening strengthens IDR (~ -1.65%), Fed hike weakens IDR (~ +1.9%)
    const fxDeltaPct = (-biDeltaPp * 1.65 + fedDeltaPp * 1.9);
    const newUsdIdr = baselineMacro.usdIdr * (1 + fxDeltaPct / 100);
    // Lending & credit growth reacts negatively to BI Rate hikes (~ -1.85pp per +100bps BI)
    const creditDeltaPp = -biDeltaPp * 1.85;
    // CPI inflation absorbs FX pass-through (+0.11pp per +1% USD/IDR) minus demand dampening (-0.34pp per +100bps BI)
    const cpiDeltaPp = fxDeltaPct * 0.11 - biDeltaPp * 0.34;
    const newCpi = Math.max(0.2, baselineMacro.cpiYoy + cpiDeltaPp);
    // Real GDP lags 2-4 quarters: -0.28pp per +100bps BI hike - 0.12pp per +100bps Fed hike
    const gdpDeltaPp = -biDeltaPp * 0.28 - fedDeltaPp * 0.12;
    const newGdp = baselineMacro.gdpYoy + gdpDeltaPp;

    return {
      newBi,
      newFed,
      spreadChangeBps,
      ust10DeltaPp,
      sbn10DeltaPp,
      newSbn10,
      fxDeltaPct,
      newUsdIdr,
      creditDeltaPp,
      cpiDeltaPp,
      newCpi,
      gdpDeltaPp,
      newGdp,
    };
  }, [baselineMacro, biDeltaPp, fedDeltaPp, biShockBps, fedShockBps]);

  const nodesMeta = useMemo<PolicyNodeMeta[]>(
    () => [
      {
        id: "Fed Rate",
        label: "Fed Funds\nRate",
        x: 60,
        y: 90,
        category: "policy",
        baseText: "3.50%",
        shockedText: `${sim.newFed.toFixed(2)}%`,
        deltaText: `${fedShockBps >= 0 ? "+" : ""}${fedShockBps} bps`,
        lag: "T0 (Global Anchor)",
        elasticityNote: "Kenaikan Fed Rate mendorong yield UST 10Y dan memicu arus keluar modal jika spread SBN–UST menyempit.",
      },
      {
        id: "BI Rate",
        label: "BI-7DRR\n(BI Rate)",
        x: 60,
        y: 260,
        category: "policy",
        baseText: `${baselineMacro.biRate.toFixed(2)}%`,
        shockedText: `${sim.newBi.toFixed(2)}%`,
        deltaText: `${biShockBps >= 0 ? "+" : ""}${biShockBps} bps`,
        lag: "T0 (Rapat RDG)",
        elasticityNote: "Instrumen utama Bank Indonesia menjaga stabilitas Rupiah (FX channel) serta ekspektasi inflasi (rate channel).",
      },
      {
        id: "SBN 10Y",
        label: "Yield SBN\n10 Tahun",
        x: 250,
        y: 100,
        category: "market",
        baseText: `${baselineMacro.sbn10y.toFixed(2)}%`,
        shockedText: `${sim.newSbn10.toFixed(2)}%`,
        deltaText: `${sim.sbn10DeltaPp >= 0 ? "+" : ""}${(sim.sbn10DeltaPp * 100).toFixed(0)} bps`,
        lag: "0–1 Bulan",
        elasticityNote: "Elastisitas jangka panjang: +45 bps per +100 bps kenaikan BI Rate dan +28 bps per +100 bps kenaikan Fed Rate.",
      },
      {
        id: "USD/IDR",
        label: "Kurs Spot\nUSD/IDR",
        x: 250,
        y: 260,
        category: "market",
        baseText: formatNumber(baselineMacro.usdIdr, 0),
        shockedText: formatNumber(sim.newUsdIdr, 0),
        deltaText: `${sim.fxDeltaPct >= 0 ? "+" : ""}${sim.fxDeltaPct.toFixed(2)}%`,
        lag: "0–2 Minggu",
        elasticityNote: "Spread BI–Fed melebar (+100 bps) menopang Rupiah ~1.65%; sebaliknya kenaikan Fed tanpa respons BI melemahkan IDR ~1.9%.",
      },
      {
        id: "Kredit Bank",
        label: "Kredit &\nLikuiditas",
        x: 250,
        y: 390,
        category: "market",
        baseText: "+10.4% YoY",
        shockedText: `${(10.4 + sim.creditDeltaPp).toFixed(2)}% YoY`,
        deltaText: `${sim.creditDeltaPp >= 0 ? "+" : ""}${sim.creditDeltaPp.toFixed(2)} pp`,
        lag: "2–4 Kuartal",
        elasticityNote: "Transmisi suku bunga kredit perbankan menurunkan ekspansi modal kerja sekitar -1.85 pp per +100 bps pengetatan BI.",
      },
      {
        id: "Inflasi IHK",
        label: "Inflasi\nIHK (CPI)",
        x: 455,
        y: 165,
        category: "macro",
        baseText: `${baselineMacro.cpiYoy.toFixed(2)}%`,
        shockedText: `${sim.newCpi.toFixed(2)}%`,
        deltaText: `${sim.cpiDeltaPp >= 0 ? "+" : ""}${sim.cpiDeltaPp.toFixed(2)} pp`,
        lag: "1–3 Kuartal",
        elasticityNote: "Imported inflation dari pelemahan IDR (+0.11 pp per +1% USD/IDR) diredam oleh pendinginan permintaan agregat.",
      },
      {
        id: "PDB Riil",
        label: "Pertumbuhan\nPDB Riil",
        x: 455,
        y: 335,
        category: "macro",
        baseText: `${baselineMacro.gdpYoy.toFixed(2)}%`,
        shockedText: `${sim.newGdp.toFixed(2)}%`,
        deltaText: `${sim.gdpDeltaPp >= 0 ? "+" : ""}${sim.gdpDeltaPp.toFixed(2)} pp`,
        lag: "3–5 Kuartal",
        elasticityNote: "Dampak agregat pengetatan biaya pinjaman & investasi ke pertumbuhan PDB riil sekitar -0.28 pp per +100 bps BI Rate.",
      },
    ],
    [baselineMacro, sim, biShockBps, fedShockBps]
  );

  const selectedNode = nodesMeta.find((n) => n.id === selectedNodeId) ?? nodesMeta[1];

  const causalLinks = useMemo(
    () => [
      { source: "Fed Rate", target: "SBN 10Y", effect: "+0.28x", positive: true, label: "Global yield spillover" },
      { source: "Fed Rate", target: "USD/IDR", effect: "+1.9%/$", positive: false, label: "Dollar strength / outflows" },
      { source: "BI Rate", target: "SBN 10Y", effect: "+0.45x", positive: true, label: "Curve repricing" },
      { source: "BI Rate", target: "USD/IDR", effect: "-1.65%/$", positive: true, label: "Carry & FX defense" },
      { source: "BI Rate", target: "Kredit Bank", effect: "-1.85pp", positive: false, label: "Lending rate tightening" },
      { source: "USD/IDR", target: "Inflasi IHK", effect: "+0.11pp/%", positive: false, label: "Imported inflation" },
      { source: "BI Rate", target: "Inflasi IHK", effect: "-0.34pp", positive: true, label: "Demand anchoring" },
      { source: "SBN 10Y", target: "PDB Riil", effect: "CoF", positive: false, label: "Cost of fiscal & capex" },
      { source: "Kredit Bank", target: "PDB Riil", effect: "+Kredit", positive: true, label: "Investment & konsumsi" },
      { source: "Inflasi IHK", target: "PDB Riil", effect: "Daya beli", positive: false, label: "Real income erosion" },
    ],
    []
  );

  const graphOption = useMemo<echarts.EChartsCoreOption>(() => {
    const colorMap: Record<PolicyNodeMeta["category"], string> = {
      policy: "#E3120B",
      market: "#006BA2",
      macro: "#146C43",
    };

    return {
      backgroundColor: "transparent",
      tooltip: {
        backgroundColor: "#FFFFFF",
        borderColor: "#121212",
        borderWidth: 1,
        textStyle: { color: "#121212", fontSize: 11 },
        formatter: (p: any) => {
          if (p.dataType === "node") {
            const node = nodesMeta.find((n) => n.id === p.data.name);
            if (!node) return p.name;
            return `<b>${node.id}</b> (${node.lag})<br/>Base: ${node.baseText} → Shock: <b>${node.shockedText}</b> (${node.deltaText})`;
          }
          if (p.dataType === "edge") {
            return `<b>${p.data.source} → ${p.data.target}</b><br/>${p.data.channelLabel} (${p.data.effect})`;
          }
          return "";
        },
      },
      series: [
        {
          type: "graph",
          layout: "none",
          roam: false,
          left: "7%",
          right: "9%",
          top: "12%",
          bottom: "12%",
          edgeSymbol: ["none", "arrow"],
          edgeSymbolSize: [4, 9],
          data: nodesMeta.map((n) => {
            const isSelected = n.id === selectedNodeId;
            return {
              name: n.id,
              x: n.x,
              y: n.y,
              symbolSize: isSelected ? 64 : 52,
              itemStyle: {
                color: colorMap[n.category],
                borderColor: isSelected ? "#121212" : "#FFFFFF",
                borderWidth: isSelected ? 3.5 : 2,
                shadowBlur: isSelected ? 14 : 6,
                shadowColor: "rgba(18,18,18,0.18)",
              },
              label: {
                show: true,
                formatter: `${n.label}\n${n.shockedText}`,
                color: "#FFFFFF",
                fontSize: 9.5,
                fontWeight: 700,
                lineHeight: 12,
              },
            };
          }),
          links: causalLinks.map((l) => {
            const connected = l.source === selectedNodeId || l.target === selectedNodeId;
            return {
              source: l.source,
              target: l.target,
              channelLabel: l.label,
              effect: l.effect,
              lineStyle: {
                color: l.positive ? "#006BA2" : "#E3120B",
                width: connected ? 3.2 : 1.7,
                opacity: connected ? 0.95 : 0.45,
                curveness: l.source === "BI Rate" && l.target === "Inflasi IHK" ? -0.18 : 0.08,
              },
              label: {
                show: connected,
                formatter: l.effect,
                fontSize: 9,
                fontWeight: 700,
                color: l.positive ? "#006BA2" : "#B91C1C",
                backgroundColor: "rgba(255,255,255,0.85)",
                padding: [2, 4],
                borderRadius: 3,
              },
            };
          }),
        },
      ],
    };
  }, [nodesMeta, causalLinks, selectedNodeId]);

  return (
    <div className="space-y-4">
      {/* Interactive Policy Shock Sliders */}
      <div className="glass-bento p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-serif text-sm font-bold text-[#121212]">
              Peta Transmisi Kebijakan Moneter Interaktif (BI Rate &amp; Fed → Pasar → Ekonomi Riil)
            </h3>
            <p className="text-xs text-[#59554E]">
              Geser kejutan suku bunga di bawah untuk mensimulasikan propagasi lintas kanal secara real-time, atau klik simpul grafik untuk inspeksi lag &amp; elastisitas.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setBiShockBps(50);
              setFedShockBps(25);
            }}
            className="inline-flex items-center gap-1 rounded border border-[#D6D1C7] bg-white px-2.5 py-1 text-[11px] font-medium text-[#59554E] hover:border-[#E3120B] hover:text-[#121212]"
          >
            <RotateCcw className="h-3 w-3" /> Reset Shock
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-lg border border-[#D6D1C7]/80 bg-white/75 p-3">
            <div className="mb-1 flex items-center justify-between text-xs">
              <span className="font-semibold text-[#121212]">Kejutan BI Rate (RDG)</span>
              <span className={`font-mono-tabular font-bold ${biShockBps >= 0 ? "text-[#E3120B]" : "text-[#146C43]"}`}>
                {biShockBps >= 0 ? "+" : ""}{biShockBps} bps → {sim.newBi.toFixed(2)}%
              </span>
            </div>
            <input
              type="range"
              min={-150}
              max={150}
              step={25}
              value={biShockBps}
              onChange={(e) => setBiShockBps(Number(e.target.value))}
              className="ei-slider w-full"
              aria-label="Kejutan BI Rate dalam bps"
            />
          </div>

          <div className="rounded-lg border border-[#D6D1C7]/80 bg-white/75 p-3">
            <div className="mb-1 flex items-center justify-between text-xs">
              <span className="font-semibold text-[#121212]">Kejutan Fed Funds Rate (FOMC)</span>
              <span className={`font-mono-tabular font-bold ${fedShockBps >= 0 ? "text-[#006BA2]" : "text-[#146C43]"}`}>
                {fedShockBps >= 0 ? "+" : ""}{fedShockBps} bps → {sim.newFed.toFixed(2)}%
              </span>
            </div>
            <input
              type="range"
              min={-100}
              max={150}
              step={25}
              value={fedShockBps}
              onChange={(e) => setFedShockBps(Number(e.target.value))}
              className="ei-slider w-full"
              aria-label="Kejutan Fed Funds Rate dalam bps"
            />
          </div>
        </div>
      </div>

      {/* Directed Policy Transmission Map + Clicked Node Dossier */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <ChartContainer
            title="Diagram Jaringan Transmisi Moneter (Klik Simpul untuk Detail)"
            subtitle="Merah = Instrumen Kebijakan · Biru = Pasar Keuangan · Hijau = Output & Inflasi Riil"
            option={graphOption}
            height={400}
            enableZoom={false}
            onChartClick={(params) => {
              if (params?.dataType === "node" && typeof params?.name === "string") {
                setSelectedNodeId(params.name);
              }
            }}
          />
        </div>

        <div className="space-y-3 lg:col-span-5">
          {/* Selected Node Inspector */}
          <div className="glass-bento p-4">
            <div className="flex items-center justify-between gap-2 border-b border-[#D6D1C7] pb-2">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#E3120B]">
                  Inspektor Simpul Transmisi
                </div>
                <h4 className="font-serif text-base font-bold text-[#121212]">{selectedNode.id}</h4>
              </div>
              <span className="font-mono-tabular rounded border border-[#D6D1C7] bg-[#F4F1EA] px-2 py-0.5 text-[10px] font-semibold text-[#59554E]">
                Lag: {selectedNode.lag}
              </span>
            </div>

            <div className="mt-3 grid grid-cols-3 gap-2 text-center">
              <div className="rounded border border-[#D6D1C7]/70 bg-white/75 p-2">
                <div className="text-[10px] text-[#59554E]">Baseline</div>
                <div className="font-mono-tabular text-xs font-bold text-[#121212]">{selectedNode.baseText}</div>
              </div>
              <div className="rounded border border-[#D6D1C7]/70 bg-white/75 p-2">
                <div className="text-[10px] text-[#59554E]">Pasca-Shock</div>
                <div className="font-mono-tabular text-xs font-bold text-[#006BA2]">{selectedNode.shockedText}</div>
              </div>
              <div className="rounded border border-[#D6D1C7]/70 bg-white/75 p-2">
                <div className="text-[10px] text-[#59554E]">Delta</div>
                <div className="font-mono-tabular text-xs font-bold text-[#E3120B]">{selectedNode.deltaText}</div>
              </div>
            </div>

            <p className="mt-2.5 text-xs leading-relaxed text-[#3F3D39]">{selectedNode.elasticityNote}</p>
          </div>

          {/* Empirical DB Lead-Lag Correlations */}
          <div className="glass-bento p-4">
            <h4 className="font-serif text-sm font-bold text-[#121212]">
              Korelasi Lead–Lag Empiris (Data Historis DB)
            </h4>
            <p className="mt-0.5 text-[11px] text-[#59554E]">{transmission.disclaimer}</p>
            <div className="mt-2.5 max-h-[210px] space-y-1.5 overflow-y-auto pr-1">
              {transmission.edges.slice(0, 10).map((e, idx) => (
                <div key={idx} className="rounded border border-[#D6D1C7]/70 bg-white/70 p-2 text-[11px]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-tabular font-semibold text-[#121212]">
                      {e.source} → {e.target}
                    </span>
                    <span className={`font-mono-tabular font-bold ${e.direction === "positive" ? "text-[#006BA2]" : "text-[#E3120B]"}`}>
                      r={e.correlation > 0 ? "+" : ""}{e.correlation}
                    </span>
                  </div>
                  <div className="text-[10px] text-[#59554E]">
                    Lag {e.bestLagMonths} periode · n={e.sampleSize} · {e.interpretation}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
