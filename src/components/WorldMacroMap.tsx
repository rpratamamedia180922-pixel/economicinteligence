import { useEffect, useMemo, useState } from "react";
import * as echarts from "echarts";
import { feature } from "topojson-client";
import type { Topology, GeometryCollection } from "topojson-specification";
import worldAtlas from "world-atlas/countries-110m.json";
import { ArrowLeftRight, Globe2, RefreshCw } from "lucide-react";
import { apiFetch } from "../lib/apiClient";
import { ChartContainer } from "./ChartContainer";

type MapMetric = "gdp" | "cpi" | "debt" | "unemployment";

interface MapCountryRow {
  iso3: string;
  name: string;
  labelId: string;
  region: string;
  value: number;
  year: string;
  unit: string;
}

interface WorldMapPayload {
  metric: MapMetric;
  wbIndicator: string;
  labelId: string;
  labelEn: string;
  unit: string;
  palette: string[];
  lastUpdated: string | null;
  fetchedAt: string;
  source: string;
  provenanceType: "official_live_api";
  countries: MapCountryRow[];
  cached: boolean;
}

let mapRegistered = false;
function ensureWorldMapRegistered() {
  if (mapRegistered) return;
  const topology = worldAtlas as unknown as Topology<{ countries: GeometryCollection }>;
  const geo = feature(topology, topology.objects.countries);
  echarts.registerMap("world", geo as any);
  mapRegistered = true;
}

const METRIC_TABS: Array<{ id: MapMetric; labelId: string; labelEn: string; shortId: string; shortEn: string }> = [
  { id: "gdp", labelId: "PDB Riil (YoY)", labelEn: "Real GDP", shortId: "PDB Riil", shortEn: "Real GDP" },
  { id: "cpi", labelId: "Inflasi IHK", labelEn: "CPI Inflation", shortId: "Inflasi IHK", shortEn: "Inflation" },
  { id: "debt", labelId: "Utang (% PDB)", labelEn: "Govt Debt", shortId: "Utang/PDB", shortEn: "Debt/GDP" },
  { id: "unemployment", labelId: "Pengangguran", labelEn: "Unemployment", shortId: "Pengangguran", shortEn: "Unemp." },
];

export function WorldMacroMap({
  language = "id",
}: {
  language?: "id" | "en";
}) {
  const [metric, setMetric] = useState<MapMetric>("gdp");
  const [metricsMap, setMetricsMap] = useState<Partial<Record<MapMetric, WorldMapPayload>>>({});
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [selectedIso3, setSelectedIso3] = useState<string>("USA");
  const [compareIso3, setCompareIso3] = useState<string>("IDN");

  useEffect(() => {
    ensureWorldMapRegistered();
  }, []);

  const loadAllMetrics = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const results = await Promise.all(
        METRIC_TABS.map((t) =>
          apiFetch<WorldMapPayload>(`/api/v1/macro-os/world-map?metric=${t.id}`).then((res) => [t.id, res] as const)
        )
      );
      const nextMap: Partial<Record<MapMetric, WorldMapPayload>> = {};
      for (const [key, payload] of results) {
        nextMap[key] = payload;
      }
      setMetricsMap(nextMap);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal memuat peta dunia makro.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAllMetrics();
  }, []);

  const data = metricsMap[metric] ?? null;

  const countryList = useMemo(() => {
    const byIso = new Map<string, { iso3: string; labelId: string; name: string; region: string }>();
    for (const tab of METRIC_TABS) {
      const payload = metricsMap[tab.id];
      if (!payload) continue;
      for (const c of payload.countries) {
        if (!byIso.has(c.iso3)) {
          byIso.set(c.iso3, { iso3: c.iso3, labelId: c.labelId, name: c.name, region: c.region });
        }
      }
    }
    return Array.from(byIso.values()).sort((a, b) => a.labelId.localeCompare(b.labelId));
  }, [metricsMap]);

  const handleSelectCountryIso = (iso3: string) => {
    setSelectedIso3(iso3);
    if (iso3 === "IDN" && compareIso3 === "IDN") {
      setCompareIso3("CHN");
    } else if (iso3 !== "IDN" && compareIso3 === iso3) {
      setCompareIso3("IDN");
    }
  };

  const selectedCountry = useMemo(() => {
    return data?.countries.find((c) => c.iso3 === selectedIso3) ?? data?.countries.find((c) => c.iso3 === "IDN") ?? data?.countries[0] ?? null;
  }, [data, selectedIso3]);

  const mapOption = useMemo<echarts.EChartsCoreOption | null>(() => {
    if (!data?.countries?.length) return null;
    ensureWorldMapRegistered();
    const values = data.countries.map((c) => c.value);
    const min = Math.floor(Math.min(...values));
    const max = Math.ceil(Math.max(...values));
    const byName = new Map(data.countries.map((c) => [c.name, c]));

    return {
      backgroundColor: "transparent",
      tooltip: {
        trigger: "item",
        backgroundColor: "#FFFFFF",
        borderColor: "#121212",
        borderWidth: 1,
        textStyle: { color: "#121212", fontSize: 11 },
        formatter: (params: any) => {
          const rec = byName.get(params.name);
          if (!rec) {
            return `<b>${params.name}</b><br/><span style="color:#59554E">Di luar cakupan seri live</span>`;
          }
          return `<b>${rec.labelId} (${rec.iso3})</b><br/>${data.labelId}: <b>${rec.value}${rec.unit}</b><br/>Tahun: ${rec.year} · ${rec.region}<br/><span style="color:#006BA2">Klik untuk bandingkan di Radar</span>`;
        },
      },
      visualMap: {
        min,
        max: max === min ? min + 1 : max,
        left: 10,
        bottom: 10,
        calculable: true,
        orient: "horizontal",
        itemWidth: 12,
        itemHeight: 110,
        text: [`${max}${data.unit}`, `${min}${data.unit}`],
        textStyle: { color: "#4A4640", fontSize: 10, fontFamily: "IBM Plex Mono" },
        inRange: {
          color: data.palette,
        },
      },
      series: [
        {
          name: data.labelId,
          type: "map",
          map: "world",
          roam: true,
          zoom: 1.18,
          selectedMode: "single",
          itemStyle: {
            areaColor: "#EAE5DA",
            borderColor: "#FFFFFF",
            borderWidth: 0.7,
          },
          emphasis: {
            label: { show: false },
            itemStyle: {
              areaColor: "#121212",
              borderColor: "#E3120B",
              borderWidth: 1.2,
            },
          },
          select: {
            label: { show: false },
            itemStyle: {
              areaColor: "#E3120B",
            },
          },
          data: data.countries.map((c) => ({
            name: c.name,
            value: c.value,
            iso3: c.iso3,
            selected: selectedIso3 === c.iso3,
          })),
        },
      ],
    };
  }, [data, selectedIso3]);

  // Cross-country 4-axis comparison rows + normalized Radar Chart
  const comparisonRows = useMemo(() => {
    return METRIC_TABS.map((t) => {
      const payload = metricsMap[t.id];
      const list = payload?.countries ?? [];
      const rowA = list.find((c) => c.iso3 === selectedIso3) ?? null;
      const rowB = list.find((c) => c.iso3 === compareIso3) ?? null;
      const vals = list.map((c) => c.value);
      const minV = vals.length ? Math.min(...vals) : 0;
      const maxV = vals.length ? Math.max(...vals) : 100;
      const span = maxV - minV || 1;
      const norm = (v: number | null) => (v === null ? 0 : Math.round(((v - minV) / span) * 100));
      return {
        id: t.id,
        label: language === "en" ? t.shortEn : t.shortId,
        unit: payload?.unit ?? "%",
        valA: rowA?.value ?? null,
        valB: rowB?.value ?? null,
        yearA: rowA?.year ?? "—",
        yearB: rowB?.year ?? "—",
        normA: norm(rowA?.value ?? null),
        normB: norm(rowB?.value ?? null),
        delta: rowA && rowB ? Number((rowA.value - rowB.value).toFixed(2)) : null,
      };
    });
  }, [metricsMap, selectedIso3, compareIso3, language]);

  const metaA = countryList.find((c) => c.iso3 === selectedIso3);
  const metaB = countryList.find((c) => c.iso3 === compareIso3);

  const radarOption = useMemo<echarts.EChartsCoreOption | null>(() => {
    if (!metaA || !metaB || comparisonRows.every((r) => r.valA === null && r.valB === null)) return null;
    const rawLookupA = comparisonRows.map((r) => (r.valA !== null ? `${r.valA}${r.unit}` : "—"));
    const rawLookupB = comparisonRows.map((r) => (r.valB !== null ? `${r.valB}${r.unit}` : "—"));

    return {
      backgroundColor: "transparent",
      legend: {
        top: 0,
        textStyle: { color: "#121212", fontSize: 11, fontWeight: 600 },
        data: [`${metaA.labelId} (${metaA.iso3})`, `${metaB.labelId} (${metaB.iso3})`],
      },
      tooltip: {
        trigger: "item",
        backgroundColor: "#FFFFFF",
        borderColor: "#121212",
        borderWidth: 1,
        textStyle: { color: "#121212", fontSize: 11 },
        formatter: (params: any) => {
          const isA = params.dataIndex === 0;
          const label = isA ? `${metaA.labelId} (${metaA.iso3})` : `${metaB.labelId} (${metaB.iso3})`;
          const lines = comparisonRows.map((r, i) => `${r.label}: <b>${isA ? rawLookupA[i] : rawLookupB[i]}</b>`);
          return `<b>${label}</b><br/>${lines.join("<br/>")}<br/><span style="color:#59554E;font-size:10px">Skala radar dinormalisasi 0–100 antar 32 ekonomi</span>`;
        },
      },
      radar: {
        center: ["50%", "56%"],
        radius: "66%",
        indicator: comparisonRows.map((r) => ({ name: r.label, max: 100 })),
        splitNumber: 4,
        axisName: {
          color: "#121212",
          fontSize: 11,
          fontWeight: 600,
        },
        splitLine: { lineStyle: { color: "rgba(214,209,199,0.9)" } },
        splitArea: { areaStyle: { color: ["rgba(244,241,234,0.55)", "rgba(255,255,255,0.65)"] } },
        axisLine: { lineStyle: { color: "#C9C3B8" } },
      },
      series: [
        {
          type: "radar",
          symbol: "circle",
          symbolSize: 6,
          data: [
            {
              value: comparisonRows.map((r) => r.normA),
              name: `${metaA.labelId} (${metaA.iso3})`,
              lineStyle: { color: "#E3120B", width: 2.2 },
              itemStyle: { color: "#E3120B" },
              areaStyle: { color: "rgba(227, 18, 11, 0.22)" },
            },
            {
              value: comparisonRows.map((r) => r.normB),
              name: `${metaB.labelId} (${metaB.iso3})`,
              lineStyle: { color: "#006BA2", width: 2.2 },
              itemStyle: { color: "#006BA2" },
              areaStyle: { color: "rgba(0, 107, 162, 0.20)" },
            },
          ],
        },
      ],
    };
  }, [metaA, metaB, comparisonRows]);

  const ranked = data?.countries ?? [];
  const topFive = ranked.slice(0, 5);
  const bottomFive = ranked.slice(-5).reverse();

  return (
    <section id="world-macro-map-section" className="space-y-3.5">
      <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-8">
          <ChartContainer
            title={
              language === "en"
                ? `Global Macroeconomic Map — ${data?.labelEn ?? "Loading..."}`
                : `Peta Dunia Makroekonomi — ${data?.labelId ?? "Memuat..."}`
            }
            subtitle={
              data
                ? `Sumber Live: World Bank API v2 (${data.wbIndicator}) · ${data.countries.length} negara utama · Klik negara untuk bandingkan langsung dengan Indonesia`
                : "Menarik data global langsung dari World Bank Open Data API v2..."
            }
            option={mapOption}
            height={330}
            loading={loading}
            error={errorMsg}
            onChartClick={(params) => {
              const matched = data?.countries.find((c) => c.name === params?.name);
              if (matched) handleSelectCountryIso(matched.iso3);
            }}
            rightSlot={
              <div className="flex flex-wrap items-center gap-1">
                {METRIC_TABS.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setMetric(t.id)}
                    className={`rounded-md px-2 py-1 text-[11px] font-medium transition-all ${
                      metric === t.id
                        ? "btn-red-gradient font-semibold"
                        : "border border-[#D6D1C7] bg-white/80 text-[#4A4640] hover:border-[#E3120B] hover:text-[#121212]"
                    }`}
                  >
                    {language === "en" ? t.labelEn : t.labelId}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => void loadAllMetrics()}
                  title="Muat ulang semua metrik peta live"
                  aria-label="Muat ulang data peta"
                  className="rounded border border-[#D6D1C7] bg-white/80 p-1 text-[#59554E] hover:border-[#006BA2] hover:text-[#006BA2]"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
                </button>
              </div>
            }
          />
        </div>

        <div className="glass-bento flex flex-col justify-between p-4 lg:col-span-4">
          <div>
            <div className="flex items-center justify-between gap-2 border-b border-[#EDE9E0] pb-2.5">
              <span className="inline-flex items-center gap-1.5 font-serif text-sm font-bold text-[#121212]">
                <Globe2 className="h-4 w-4 text-[#E3120B]" />
                Sorotan Negara
              </span>
              <span className="font-mono-tabular inline-flex items-center gap-1 rounded border border-[#146C43]/35 bg-[#ECFDF5] px-1.5 py-0.5 text-[10px] font-semibold text-[#146C43]">
                <span className="anim-live-dot" aria-hidden="true" />
                LIVE API
              </span>
            </div>

            {selectedCountry ? (
              <div key={`${selectedCountry.iso3}-${metric}`} className="anim-badge-pop mt-3 rounded-lg border border-[#D6D1C7]/80 bg-white/75 p-3">
                <div className="flex items-baseline justify-between gap-2">
                  <div>
                    <div className="font-serif text-base font-bold text-[#121212]">
                      {selectedCountry.labelId}
                    </div>
                    <div className="text-[11px] text-[#59554E]">
                      {selectedCountry.iso3} · {selectedCountry.region} · Tahun {selectedCountry.year}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-mono-tabular text-2xl font-bold text-[#E3120B]">
                      {selectedCountry.value}
                      <span className="text-xs font-semibold text-[#59554E]"> {selectedCountry.unit}</span>
                    </div>
                    <div className="font-mono-tabular text-[10px] text-[#59554E]">
                      Peringkat #{ranked.findIndex((c) => c.iso3 === selectedCountry.iso3) + 1} / {ranked.length}
                    </div>
                  </div>
                </div>
              </div>
            ) : null}

            <div className="mt-3 grid grid-cols-2 gap-2.5 text-[11px]">
              <div>
                <div className="mb-1 text-[10px] font-bold tracking-wide text-[#006BA2] uppercase">
                  5 Tertinggi
                </div>
                <div className="space-y-1">
                  {topFive.map((c) => (
                    <button
                      key={c.iso3}
                      type="button"
                      onClick={() => handleSelectCountryIso(c.iso3)}
                      className={`flex w-full items-center justify-between rounded px-1.5 py-1 text-left transition-colors ${
                        selectedIso3 === c.iso3 ? "bg-[#E3120B]/10 font-semibold" : "hover:bg-[#F7F5F0]"
                      }`}
                    >
                      <span className="truncate text-[#121212]">{c.labelId}</span>
                      <span className="font-mono-tabular font-semibold text-[#006BA2]">
                        {c.value}%
                      </span>
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <div className="mb-1 text-[10px] font-bold tracking-wide text-[#B91C1C] uppercase">
                  5 Terendah
                </div>
                <div className="space-y-1">
                  {bottomFive.map((c) => (
                    <button
                      key={c.iso3}
                      type="button"
                      onClick={() => handleSelectCountryIso(c.iso3)}
                      className={`flex w-full items-center justify-between rounded px-1.5 py-1 text-left transition-colors ${
                        selectedIso3 === c.iso3 ? "bg-[#E3120B]/10 font-semibold" : "hover:bg-[#F7F5F0]"
                      }`}
                    >
                      <span className="truncate text-[#121212]">{c.labelId}</span>
                      <span className="font-mono-tabular font-semibold text-[#B91C1C]">
                        {c.value}%
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="mt-3 flex items-center justify-between border-t border-[#EDE9E0] pt-2 text-[10px] text-[#59554E]">
            <span>Revisi WB: {data?.lastUpdated ?? "—"}</span>
            <span>{data?.cached ? "Cache 6j" : "Live fetch"}</span>
          </div>
        </div>
      </div>

      {/* Head-to-Head Cross-Country Comparison + Multi-Dimensional Radar Chart */}
      <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-6">
          <ChartContainer
            title={
              language === "en"
                ? `Macro Radar Comparison: ${metaA?.labelId ?? selectedIso3} vs ${metaB?.labelId ?? compareIso3}`
                : `Radar Multi-Dimensi: ${metaA?.labelId ?? selectedIso3} vs ${metaB?.labelId ?? compareIso3}`
            }
            subtitle="Normalisasi relatif 0–100 lintas 32 ekonomi utama (PDB, Inflasi, Utang, Pengangguran)"
            option={radarOption}
            height={270}
            loading={loading}
            enableZoom={false}
          />
        </div>

        <div className="glass-bento flex flex-col justify-between p-4 lg:col-span-6">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EDE9E0] pb-2.5">
              <h3 className="font-serif text-sm font-bold text-[#121212]">
                {language === "en" ? "Head-to-Head Macro Scorecard" : "Perbandingan Langsung Antar Negara"}
              </h3>
              <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                <select
                  value={selectedIso3}
                  onChange={(e) => handleSelectCountryIso(e.target.value)}
                  aria-label="Negara A"
                  className="rounded border border-[#E3120B]/50 bg-white px-2 py-1 font-medium text-[#121212]"
                >
                  {countryList.map((c) => (
                    <option key={c.iso3} value={c.iso3}>
                      {c.labelId} ({c.iso3})
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => {
                    const tmp = selectedIso3;
                    setSelectedIso3(compareIso3);
                    setCompareIso3(tmp);
                  }}
                  title="Tukar posisi negara"
                  aria-label="Tukar posisi negara"
                  className="rounded border border-[#D6D1C7] bg-white p-1 text-[#59554E] hover:border-[#E3120B] hover:text-[#E3120B]"
                >
                  <ArrowLeftRight className="h-3.5 w-3.5" />
                </button>
                <select
                  value={compareIso3}
                  onChange={(e) => setCompareIso3(e.target.value)}
                  aria-label="Negara B"
                  className="rounded border border-[#006BA2]/50 bg-white px-2 py-1 font-medium text-[#121212]"
                >
                  {countryList.map((c) => (
                    <option key={c.iso3} value={c.iso3}>
                      {c.labelId} ({c.iso3})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#D6D1C7] text-[#59554E]">
                  <tr>
                    <th className="py-2 pr-2">Dimensi Makro</th>
                    <th className="py-2 px-2 text-right text-[#E3120B]">{metaA?.iso3 ?? selectedIso3}</th>
                    <th className="py-2 px-2 text-right text-[#006BA2]">{metaB?.iso3 ?? compareIso3}</th>
                    <th className="py-2 pl-2 text-right">Selisih (A−B)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDE9E0]">
                  {comparisonRows.map((row) => (
                    <tr key={row.id} className="hover:bg-white/60">
                      <td className="py-2.5 pr-2 font-medium text-[#121212]">{row.label}</td>
                      <td className="font-mono-tabular py-2.5 px-2 text-right font-bold text-[#121212]">
                        {row.valA !== null ? `${row.valA}${row.unit}` : "—"}
                      </td>
                      <td className="font-mono-tabular py-2.5 px-2 text-right font-semibold text-[#006BA2]">
                        {row.valB !== null ? `${row.valB}${row.unit}` : "—"}
                      </td>
                      <td
                        className={`font-mono-tabular py-2.5 pl-2 text-right font-semibold ${
                          row.delta === null
                            ? "text-[#59554E]"
                            : row.delta >= 0
                            ? "text-[#146C43]"
                            : "text-[#B91C1C]"
                        }`}
                      >
                        {row.delta !== null ? `${row.delta >= 0 ? "+" : ""}${row.delta} pp` : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#EDE9E0] pt-2 text-[10px] text-[#59554E]">
            <span>Tip: Klik negara manapun di peta dunia untuk langsung membandingkannya dengan Indonesia.</span>
            {compareIso3 !== "IDN" && selectedIso3 !== "IDN" && (
              <button
                type="button"
                onClick={() => setCompareIso3("IDN")}
                className="font-semibold text-[#E3120B] hover:underline"
              >
                Bandingkan dgn Indonesia →
              </button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
