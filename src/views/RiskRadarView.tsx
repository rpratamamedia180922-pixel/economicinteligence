import { useEffect, useMemo, useState } from "react";
import * as echarts from "echarts";
import { CentralBankRssPanel } from "../components/CentralBankRssPanel";
import { ChartContainer, TERMINAL_CHART_BASE } from "../components/ChartContainer";
import { CustomAlertRuleBuilder } from "../components/CustomAlertRuleBuilder";
import { MacroCalendarPanel } from "../components/MacroCalendarPanel";
import { ErrorState, KpiCard, LoadingSkeleton, SectionHeader } from "../components/UiPrimitives";
import { apiFetch } from "../lib/apiClient";

interface AlertItem {
  id: string;
  indicatorCode: string;
  severity: string;
  title: string;
  message: string;
  isAcknowledged: boolean;
  createdAt: string;
}

export function RiskRadarView({ onAlertsChanged }: { onAlertsChanged: () => void }) {
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [severityFilter, setSeverityFilter] = useState<string>("ALL");

  const loadRisk = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await apiFetch<{ alerts: AlertItem[] }>("/api/v1/risk/overview");
      setAlerts(res.alerts ?? []);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal memuat peringatan risiko ekonomi.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadRisk();
  }, []);

  const handleAcknowledge = async (id: string) => {
    try {
      await apiFetch(`/api/v1/risk/alerts/${id}/acknowledge`, { method: "POST" });
      await loadRisk();
      onAlertsChanged();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal mengakui peringatan.");
    }
  };

  const severityOption = useMemo<echarts.EChartsCoreOption | null>(() => {
    if (alerts.length === 0) return null;
    const counts: Record<string, number> = { critical: 0, high: 0, warning: 0, info: 0 };
    for (const a of alerts) {
      counts[a.severity] = (counts[a.severity] ?? 0) + 1;
    }
    const items = [
      { name: "critical", value: counts.critical, itemStyle: { color: "#75050A" } },
      { name: "high", value: counts.high, itemStyle: { color: "#E3120B" } },
      { name: "warning", value: counts.warning, itemStyle: { color: "#B45309" } },
      { name: "info", value: counts.info, itemStyle: { color: "#006BA2" } },
    ].filter((x) => x.value > 0);
    return {
      backgroundColor: "transparent",
      tooltip: { trigger: "item", backgroundColor: "#FFFFFF", borderColor: "#121212", textStyle: { color: "#121212", fontSize: 11 } },
      legend: { bottom: 0, textStyle: { color: "#4A4640", fontSize: 11 } },
      series: [
        {
          name: "Severity",
          type: "pie",
          radius: ["45%", "72%"],
          center: ["50%", "44%"],
          label: { color: "#121212", fontSize: 11, formatter: "{b}: {c}" },
          data: items,
        },
      ],
    };
  }, [alerts]);

  const byIndicatorOption = useMemo<echarts.EChartsCoreOption | null>(() => {
    if (alerts.length === 0) return null;
    const map = new Map<string, { open: number; ack: number }>();
    for (const a of alerts) {
      const cur = map.get(a.indicatorCode) ?? { open: 0, ack: 0 };
      if (a.isAcknowledged) cur.ack++;
      else cur.open++;
      map.set(a.indicatorCode, cur);
    }
    const codes = Array.from(map.keys());
    return {
      ...TERMINAL_CHART_BASE,
      legend: { top: 0, textStyle: { color: "#4A4640", fontSize: 11 } },
      grid: { top: 32, left: 100, right: 20, bottom: 20, containLabel: true },
      xAxis: { type: "value", minInterval: 1, splitLine: { lineStyle: { color: "#D6D1C7", type: "dashed" } } },
      yAxis: { type: "category", data: codes, axisLabel: { color: "#121212", fontFamily: "IBM Plex Mono", fontSize: 10 } },
      series: [
        { name: "Belum Ditinjau", type: "bar", stack: "s", data: codes.map((c) => map.get(c)!.open), itemStyle: { color: "#E3120B" } },
        { name: "Sudah Ditinjau", type: "bar", stack: "s", data: codes.map((c) => map.get(c)!.ack), itemStyle: { color: "#006BA2" } },
      ],
    };
  }, [alerts]);

  if (loading && alerts.length === 0) return <LoadingSkeleton rows={5} />;

  const unackCount = alerts.filter((a) => !a.isAcknowledged).length;
  const highCount = alerts.filter((a) => a.severity === "high" || a.severity === "critical").length;
  const filteredAlerts =
    severityFilter === "ALL" ? alerts : alerts.filter((a) => a.severity === severityFilter);

  return (
    <div className="space-y-4">
      <SectionHeader
        title="Economic Risk Radar & Alerts"
        subtitle="Pemantauan ambang batas, visualisasi distribusi risiko, dan anomali indikator makroekonomi Indonesia & Global"
      />

      {errorMsg && <ErrorState message={errorMsg} onRetry={loadRisk} />}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <KpiCard title="Total Peringatan Makro" value={String(alerts.length)} meta={["Lintas Indikator", "Otomatis"]} />
        <KpiCard
          title="Belum Ditinjau"
          value={String(unackCount)}
          deltaTone={unackCount > 0 ? "warning" : "positive"}
          deltaText={unackCount > 0 ? "Perlu pantauan" : "Bersih"}
          meta={["Antrean Tinjauan"]}
        />
        <KpiCard
          title="Tingkat Tinggi / Kritis"
          value={String(highCount)}
          deltaTone={highCount > 0 ? "negative" : "positive"}
          deltaText={highCount > 0 ? "Prioritas" : "Aman"}
          meta={["Threshold Makro"]}
        />
      </div>

      {/* Interactive Risk Charts */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <ChartContainer
            title="Distribusi Tingkat Risiko (Klik untuk Filter)"
            subtitle="Klik segmen donat untuk menyaring daftar peringatan"
            option={severityOption}
            height={250}
            onChartClick={(p) => {
              if (p?.name) {
                setSeverityFilter((cur) => (cur === p.name ? "ALL" : String(p.name)));
              }
            }}
          />
        </div>
        <div className="lg:col-span-7">
          <ChartContainer
            title="Konsentrasi Peringatan per Indikator"
            subtitle="Status peninjauan peringatan aktif pada tiap seri makro"
            option={byIndicatorOption}
            height={250}
          />
        </div>
      </div>

      {/* Interactive Macro Release Calendar */}
      <MacroCalendarPanel />

      {/* Custom Threshold Early-Warning Rule Builder */}
      <CustomAlertRuleBuilder />

      {/* Live Central Bank Official Policy RSS Feed */}
      <CentralBankRssPanel />

      {/* Active Macro Alerts */}
      <div className="glass-bento p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-[#121212]">
            Peringatan Indikator Makro Aktif ({filteredAlerts.length})
          </h3>
          {severityFilter !== "ALL" && (
            <button
              type="button"
              onClick={() => setSeverityFilter("ALL")}
              className="rounded-md border border-[#E3120B]/40 bg-[#FEF2F2] px-2.5 py-1 text-[11px] font-semibold text-[#B91C1C]"
            >
              Filter: {severityFilter.toUpperCase()} × Reset
            </button>
          )}
        </div>
        {filteredAlerts.length === 0 ? (
          <p className="text-xs text-[#59554E]">Tidak ada peringatan makroekonomi pada filter ini.</p>
        ) : (
          <div key={severityFilter} className="anim-view-enter space-y-3">
            {filteredAlerts.map((a) => (
              <div
                key={a.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-[#D6D1C7] bg-[#F4F1EA]/80 p-3.5 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#E3120B]/40 hover:bg-white hover:shadow-sm"
              >
                <div>
                  <div className="flex items-center gap-2 text-xs">
                    <span
                      className={`inline-flex items-center gap-1.5 font-semibold uppercase ${
                        a.severity === "high" || a.severity === "critical"
                          ? "text-[#B91C1C]"
                          : a.severity === "warning"
                          ? "text-[#B45309]"
                          : "text-[#006BA2]"
                      }`}
                    >
                      {!a.isAcknowledged && (a.severity === "high" || a.severity === "critical") && (
                        <span className="anim-live-dot" aria-hidden="true" />
                      )}
                      {a.severity}
                    </span>
                    <span className="text-[#59554E]">·</span>
                    <span className="font-mono-tabular text-[#59554E]">{a.indicatorCode}</span>
                  </div>
                  <div className="mt-1 text-sm font-medium text-[#121212]">{a.title}</div>
                  <p className="mt-0.5 text-xs text-[#59554E]">{a.message}</p>
                </div>
                {a.isAcknowledged ? (
                  <span className="text-xs font-medium text-[#006BA2]">Sudah Ditinjau</span>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleAcknowledge(a.id)}
                    className="rounded-md border border-[#D6D1C7] bg-white px-3 py-1.5 text-xs font-medium text-[#121212] hover:border-[#006BA2] whitespace-nowrap"
                  >
                    Tandai Dipantau
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
