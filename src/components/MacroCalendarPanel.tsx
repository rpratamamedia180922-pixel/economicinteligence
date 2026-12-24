import { useMemo, useState } from "react";
import * as echarts from "echarts";
import { BellRing, CalendarDays, Clock, Globe2, ListFilter } from "lucide-react";
import { ChartContainer, TERMINAL_CHART_BASE } from "./ChartContainer";

interface CalendarEvent {
  id: string;
  title: string;
  institution: string;
  country: "IDN" | "USA" | "EUR" | "CHN" | "JPN";
  impact: "high" | "medium" | "low";
  category: "Moneter" | "Inflasi" | "Pertumbuhan" | "Tenaga Kerja" | "Fiskal";
  daysFromNow: number;
  dateIso: string;
  timeWib: string;
  previousReading: string;
  watchFocus: string;
  indicatorCode?: string;
}

function buildUpcomingSchedule(): CalendarEvent[] {
  const now = new Date();
  const addDays = (offset: number) => {
    const d = new Date(now.getTime() + offset * 86_400_000);
    return d.toISOString().slice(0, 10);
  };

  const raw: Array<Omit<CalendarEvent, "dateIso">> = [
    {
      id: "bps-cpi-next",
      title: "Rilis Inflasi IHK Nasional (CPI YoY / MoM)",
      institution: "BPS Indonesia",
      country: "IDN",
      impact: "high",
      category: "Inflasi",
      daysFromNow: 1,
      timeWib: "11:00 WIB",
      previousReading: "2.76% YoY",
      watchFocus: "Harga pangan bergejolak & inflasi inti",
      indicatorCode: "IDN_CPI_YOY",
    },
    {
      id: "bi-rdg-next",
      title: "Keputusan Suku Bunga BI Rate (RDG Bulanan)",
      institution: "Bank Indonesia",
      country: "IDN",
      impact: "high",
      category: "Moneter",
      daysFromNow: 4,
      timeWib: "14:20 WIB",
      previousReading: "5.75%",
      watchFocus: "Stabilitas Rupiah, SRBI & guidance suku bunga",
      indicatorCode: "IDN_BI_RATE",
    },
    {
      id: "us-nfp-next",
      title: "US Non-Farm Payrolls & Tingkat Pengangguran",
      institution: "US BLS",
      country: "USA",
      impact: "high",
      category: "Tenaga Kerja",
      daysFromNow: 6,
      timeWib: "20:30 WIB",
      previousReading: "4.1% Unemp.",
      watchFocus: "Momentum pasar tenaga kerja AS & ekspektasi Fed",
    },
    {
      id: "idn-sbn-auction",
      title: "Lelang Surat Berharga Negara (SUN / SBN)",
      institution: "DJPPR Kemenkeu",
      country: "IDN",
      impact: "medium",
      category: "Fiskal",
      daysFromNow: 8,
      timeWib: "11:00 WIB",
      previousReading: "6.46% (10Y)",
      watchFocus: "Bid-to-cover ratio & minat investor asing",
      indicatorCode: "IDN_SBN_10Y",
    },
    {
      id: "us-cpi-next",
      title: "US Consumer Price Index (CPI & Core CPI)",
      institution: "US BLS",
      country: "USA",
      impact: "high",
      category: "Inflasi",
      daysFromNow: 11,
      timeWib: "20:30 WIB",
      previousReading: "2.70% YoY",
      watchFocus: "Shelter inflation & dampak ke yield UST 10Y",
      indicatorCode: "USA_CPI_YOY",
    },
    {
      id: "fomc-decision",
      title: "FOMC Policy Rate Decision & Statement",
      institution: "Federal Reserve",
      country: "USA",
      impact: "high",
      category: "Moneter",
      daysFromNow: 14,
      timeWib: "02:00 WIB",
      previousReading: "4.50%",
      watchFocus: "Dot plot, nada hawkish/dovish & selisih imbal hasil",
      indicatorCode: "USA_FED_RATE",
    },
    {
      id: "chn-pmi-nbs",
      title: "China Official NBS Manufacturing & Services PMI",
      institution: "NBS China",
      country: "CHN",
      impact: "medium",
      category: "Pertumbuhan",
      daysFromNow: 16,
      timeWib: "08:30 WIB",
      previousReading: "50.1",
      watchFocus: "Permintaan ekspor komoditas RI (batu bara & nikel)",
    },
    {
      id: "ecb-rate-next",
      title: "ECB Monetary Policy Rate Decision",
      institution: "European Central Bank",
      country: "EUR",
      impact: "high",
      category: "Moneter",
      daysFromNow: 19,
      timeWib: "20:15 WIB",
      previousReading: "3.00%",
      watchFocus: "Arah pelonggaran zona euro & kurs EUR/USD",
    },
    {
      id: "boj-policy-next",
      title: "Bank of Japan Policy Statement & Rate",
      institution: "Bank of Japan",
      country: "JPN",
      impact: "medium",
      category: "Moneter",
      daysFromNow: 22,
      timeWib: "10:00 WIB",
      previousReading: "0.50%",
      watchFocus: "Risiko unwinding yen carry trade global",
    },
    {
      id: "bps-gdp-next",
      title: "Rilis Pertumbuhan Ekonomi / PDB Indonesia (YoY)",
      institution: "BPS Indonesia",
      country: "IDN",
      impact: "high",
      category: "Pertumbuhan",
      daysFromNow: 26,
      timeWib: "11:00 WIB",
      previousReading: "5.11% YoY",
      watchFocus: "Konsumsi rumah tangga, PMTB & net ekspor",
      indicatorCode: "IDN_GDP_YOY",
    },
    {
      id: "chn-gdp-next",
      title: "China Quarterly Real GDP Release",
      institution: "NBS China",
      country: "CHN",
      impact: "high",
      category: "Pertumbuhan",
      daysFromNow: 29,
      timeWib: "09:00 WIB",
      previousReading: "4.8% YoY",
      watchFocus: "Stimulus fiskal & permintaan energi Asia",
      indicatorCode: "CHN_GDP_YOY",
    },
    {
      id: "idn-trade-next",
      title: "Neraca Perdagangan & Ekspor-Impor RI",
      institution: "BPS Indonesia",
      country: "IDN",
      impact: "medium",
      category: "Pertumbuhan",
      daysFromNow: 31,
      timeWib: "11:00 WIB",
      previousReading: "+USD 2.48M",
      watchFocus: "Surplus CPO/minerba & impor bahan baku industri",
      indicatorCode: "IDN_TRADE_BALANCE_USD",
    },
  ];

  return raw.map((ev) => ({
    ...ev,
    dateIso: addDays(ev.daysFromNow),
  }));
}

export function MacroCalendarPanel() {
  const [countryFilter, setCountryFilter] = useState<string>("ALL");
  const [impactFilter, setImpactFilter] = useState<string>("ALL");
  const [viewMode, setViewMode] = useState<"timeline" | "table">("timeline");
  const [watchedIds, setWatchedIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem("ei_calendar_watch_v1");
      return saved ? (JSON.parse(saved) as string[]) : ["bps-cpi-next", "bi-rdg-next", "fomc-decision"];
    } catch {
      return ["bps-cpi-next", "bi-rdg-next", "fomc-decision"];
    }
  });

  const events = useMemo(() => buildUpcomingSchedule(), []);

  const filtered = useMemo(() => {
    return events.filter((ev) => {
      if (countryFilter !== "ALL" && ev.country !== countryFilter) return false;
      if (impactFilter !== "ALL" && ev.impact !== impactFilter) return false;
      return true;
    });
  }, [events, countryFilter, impactFilter]);

  const toggleWatch = (id: string) => {
    setWatchedIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      try {
        localStorage.setItem("ei_calendar_watch_v1", JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const timelineChartOption = useMemo<echarts.EChartsCoreOption | null>(() => {
    const byWeek = [
      { label: "0–7 Hari", high: 0, medium: 0 },
      { label: "8–14 Hari", high: 0, medium: 0 },
      { label: "15–21 Hari", high: 0, medium: 0 },
      { label: "22–32 Hari", high: 0, medium: 0 },
    ];
    for (const ev of filtered) {
      const bucket = ev.daysFromNow <= 7 ? 0 : ev.daysFromNow <= 14 ? 1 : ev.daysFromNow <= 21 ? 2 : 3;
      if (ev.impact === "high") byWeek[bucket].high += 1;
      else byWeek[bucket].medium += 1;
    }
    return {
      ...TERMINAL_CHART_BASE,
      legend: { top: 0, textStyle: { color: "#59554E", fontSize: 11 } },
      grid: { top: 32, left: 28, right: 16, bottom: 24, containLabel: true },
      xAxis: { type: "category", data: byWeek.map((b) => b.label), axisLabel: { color: "#59554E", fontSize: 10 } },
      yAxis: { type: "value", minInterval: 1, splitLine: { lineStyle: { color: "#D6D1C7", type: "dashed" } } },
      series: [
        { name: "Dampak Tinggi", type: "bar", stack: "cnt", data: byWeek.map((b) => b.high), itemStyle: { color: "#E3120B", borderRadius: [0, 0, 0, 0] }, barMaxWidth: 34 },
        { name: "Dampak Sedang", type: "bar", stack: "cnt", data: byWeek.map((b) => b.medium), itemStyle: { color: "#006BA2", borderRadius: [3, 3, 0, 0] }, barMaxWidth: 34 },
      ],
    };
  }, [filtered]);

  const highImpactCount = events.filter((e) => e.impact === "high" && e.daysFromNow <= 14).length;

  return (
    <section className="space-y-3.5">
      <div className="glass-bento p-5">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#EDE9E0] pb-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <CalendarDays className="h-4 w-4 text-[#E3120B]" />
              <h3 className="font-serif text-base font-bold text-[#121212]">
                Kalender Rilis Makroekonomi &amp; Jadwal Kebijakan
              </h3>
              <span className="font-mono-tabular rounded border border-[#B45309]/35 bg-[#FFFBEB] px-1.5 py-0.5 text-[10px] font-semibold text-[#B45309]">
                JADWAL REFERENSI
              </span>
            </div>
            <p className="mt-1 text-xs text-[#59554E]">
              Agenda rilis utama 30 hari ke depan (BI Rate, FOMC, IHK, PDB, NFP, SBN) dengan{" "}
              <strong className="text-[#E3120B]">{highImpactCount} event dampak tinggi</strong> dalam 14 hari mendatang.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            <select
              value={countryFilter}
              onChange={(e) => setCountryFilter(e.target.value)}
              aria-label="Filter negara kalender"
              className="rounded-md border border-[#D6D1C7] bg-white px-2.5 py-1.5 text-[#121212]"
            >
              <option value="ALL">Semua Negara</option>
              <option value="IDN">Indonesia (IDN)</option>
              <option value="USA">Amerika Serikat (USA)</option>
              <option value="CHN">Tiongkok (CHN)</option>
              <option value="EUR">Zona Euro (EUR)</option>
              <option value="JPN">Jepang (JPN)</option>
            </select>
            <select
              value={impactFilter}
              onChange={(e) => setImpactFilter(e.target.value)}
              aria-label="Filter dampak kalender"
              className="rounded-md border border-[#D6D1C7] bg-white px-2.5 py-1.5 text-[#121212]"
            >
              <option value="ALL">Semua Dampak</option>
              <option value="high">Tinggi</option>
              <option value="medium">Sedang</option>
            </select>
            <div className="inline-flex overflow-hidden rounded-md border border-[#D6D1C7]">
              <button
                type="button"
                onClick={() => setViewMode("timeline")}
                className={`px-2.5 py-1.5 font-medium ${viewMode === "timeline" ? "btn-red-gradient" : "bg-white text-[#59554E]"}`}
              >
                Timeline
              </button>
              <button
                type="button"
                onClick={() => setViewMode("table")}
                className={`px-2.5 py-1.5 font-medium ${viewMode === "table" ? "btn-red-gradient" : "bg-white text-[#59554E]"}`}
              >
                Tabel
              </button>
            </div>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="lg:col-span-8">
            {viewMode === "timeline" ? (
              <div className="space-y-2.5 max-h-[380px] overflow-y-auto pr-1">
                {filtered.map((ev) => {
                  const watched = watchedIds.includes(ev.id);
                  return (
                    <div
                      key={ev.id}
                      className={`flex flex-wrap items-start justify-between gap-3 rounded-lg border p-3 transition-all ${
                        ev.impact === "high"
                          ? "border-[#E3120B]/30 bg-white/85"
                          : "border-[#D6D1C7]/80 bg-[#F7F5F0]/70"
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2 text-[10px]">
                          <span
                            className={`font-mono-tabular rounded px-1.5 py-0.5 font-bold uppercase ${
                              ev.impact === "high"
                                ? "bg-[#E3120B] text-white"
                                : "bg-[#006BA2]/15 text-[#006BA2]"
                            }`}
                          >
                            {ev.impact === "high" ? "HIGH" : "MED"}
                          </span>
                          <span className="font-mono-tabular font-bold text-[#121212] inline-flex items-center gap-1">
                            <Globe2 className="h-3 w-3 text-[#59554E]" />
                            {ev.country}
                          </span>
                          <span className="text-[#59554E]">{ev.category}</span>
                          <span className="font-mono-tabular text-[#59554E] inline-flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            {ev.dateIso} · {ev.timeWib}
                          </span>
                        </div>
                        <div className="mt-1 font-serif text-sm font-bold text-[#121212]">
                          {ev.title}
                        </div>
                        <div className="mt-0.5 text-[11px] text-[#59554E]">
                          {ev.institution} · Sebelumnya: <strong className="font-mono-tabular text-[#121212]">{ev.previousReading}</strong> · Fokus: {ev.watchFocus}
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <span className="font-mono-tabular rounded border border-[#D6D1C7] bg-[#F4F1EA] px-2 py-1 text-[11px] font-bold text-[#E3120B]">
                          H−{ev.daysFromNow}
                        </span>
                        <button
                          type="button"
                          onClick={() => toggleWatch(ev.id)}
                          aria-pressed={watched}
                          title={watched ? "Hapus pengingat lokal" : "Ingatkan event ini"}
                          className={`rounded-md border p-1.5 transition-colors ${
                            watched
                              ? "border-[#E3120B] bg-[#FEF2F2] text-[#E3120B]"
                              : "border-[#D6D1C7] bg-white text-[#59554E] hover:border-[#E3120B]"
                          }`}
                        >
                          <BellRing className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
                {filtered.length === 0 && (
                  <p className="py-6 text-center text-xs text-[#59554E]">Tidak ada jadwal pada filter ini.</p>
                )}
              </div>
            ) : (
              <div className="max-h-[380px] overflow-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#D6D1C7] text-[10px] uppercase tracking-wide text-[#59554E]">
                    <tr>
                      <th className="py-2 pr-2">Tanggal</th>
                      <th className="py-2 pr-2">Negara</th>
                      <th className="py-2 pr-2">Rilis Indikator</th>
                      <th className="py-2 pr-2">Sebelumnya</th>
                      <th className="py-2 text-right">Hitung Mundur</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EDE9E0]">
                    {filtered.map((ev) => (
                      <tr key={ev.id} className="hover:bg-white/60">
                        <td className="font-mono-tabular py-2 pr-2 whitespace-nowrap text-[#59554E]">{ev.dateIso}</td>
                        <td className="font-mono-tabular py-2 pr-2 font-bold text-[#121212]">{ev.country}</td>
                        <td className="py-2 pr-2">
                          <div className="font-semibold text-[#121212]">{ev.title}</div>
                          <div className="text-[10px] text-[#59554E]">{ev.institution} · {ev.watchFocus}</div>
                        </td>
                        <td className="font-mono-tabular py-2 pr-2 whitespace-nowrap text-[#121212]">{ev.previousReading}</td>
                        <td className="font-mono-tabular py-2 text-right font-bold text-[#E3120B]">H−{ev.daysFromNow}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="space-y-3 lg:col-span-4">
            <ChartContainer
              title="Kepadatan Rilis 30 Hari"
              subtitle="Jumlah jadwal dampak tinggi vs sedang per minggu"
              option={timelineChartOption}
              height={220}
              enableZoom={false}
            />
            <div className="rounded-lg border border-[#D6D1C7] bg-[#F4F1EA]/70 p-3 text-[11px] text-[#59554E]">
              <div className="flex items-center gap-1.5 font-semibold text-[#121212]">
                <ListFilter className="h-3.5 w-3.5 text-[#E3120B]" />
                Event Dipantau ({watchedIds.length})
              </div>
              <p className="mt-1">
                Klik ikon lonceng pada agenda untuk menyematkan pengingat rilis di peramban Anda (disimpan lokal).
                Tanggal mengikuti siklus publikasi berkala BI, BPS, The Fed, BLS, NBS, ECB &amp; BoJ.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
