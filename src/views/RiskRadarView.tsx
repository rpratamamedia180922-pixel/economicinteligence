import { useEffect, useState } from "react";
import { ErrorState, LoadingSkeleton, SectionHeader } from "../components/UiPrimitives";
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

  if (loading && alerts.length === 0) return <LoadingSkeleton rows={5} />;

  const unackCount = alerts.filter((a) => !a.isAcknowledged).length;
  const highCount = alerts.filter((a) => a.severity === "high" || a.severity === "critical").length;

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Economic Risk Radar & Alerts"
        subtitle="Pemantauan ambang batas dan anomali indikator makroekonomi Indonesia & Global"
      />

      {errorMsg && <ErrorState message={errorMsg} onRetry={loadRisk} />}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-none border border-[#D6D1C7] bg-[#FFFFFF] p-4">
          <div className="text-xs text-[#59554E]">Total Peringatan Makro</div>
          <div className="font-mono-tabular mt-1 text-2xl font-semibold text-[#121212]">{alerts.length}</div>
        </div>
        <div className="rounded-none border border-[#D6D1C7] bg-[#FFFFFF] p-4">
          <div className="text-xs text-[#59554E]">Belum Ditinjau</div>
          <div className="font-mono-tabular mt-1 text-2xl font-semibold text-[#B45309]">{unackCount}</div>
        </div>
        <div className="rounded-none border border-[#D6D1C7] bg-[#FFFFFF] p-4">
          <div className="text-xs text-[#59554E]">Tingkat Tinggi / Kritis</div>
          <div className="font-mono-tabular mt-1 text-2xl font-semibold text-[#B91C1C]">{highCount}</div>
        </div>
      </div>

      {/* Active Macro Alerts */}
      <div className="rounded-none border border-[#D6D1C7] bg-[#FFFFFF] p-5">
        <h3 className="mb-3 text-sm font-semibold text-[#121212]">
          Peringatan Indikator Makro Aktif ({alerts.length})
        </h3>
        {alerts.length === 0 ? (
          <p className="text-xs text-[#59554E]">Tidak ada peringatan makroekonomi aktif saat ini.</p>
        ) : (
          <div className="space-y-3">
            {alerts.map((a) => (
              <div
                key={a.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded border border-[#D6D1C7] bg-[#F4F1EA] p-3.5"
              >
                <div>
                  <div className="flex items-center gap-2 text-xs">
                    <span
                      className={`font-semibold uppercase ${
                        a.severity === "high" || a.severity === "critical"
                          ? "text-[#B91C1C]"
                          : a.severity === "warning"
                          ? "text-[#B45309]"
                          : "text-[#E3120B]"
                      }`}
                    >
                      {a.severity}
                    </span>
                    <span className="text-[#59554E]">·</span>
                    <span className="font-mono-tabular text-[#59554E]">{a.indicatorCode}</span>
                  </div>
                  <div className="mt-1 text-sm font-medium text-[#121212]">{a.title}</div>
                  <p className="mt-0.5 text-xs text-[#59554E]">{a.message}</p>
                </div>
                {a.isAcknowledged ? (
                  <span className="text-xs text-[#006BA2]">Sudah Ditinjau</span>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleAcknowledge(a.id)}
                    className="rounded border border-[#D6D1C7] bg-[#F7F5F0] px-3 py-1.5 text-xs font-medium text-[#121212] hover:border-[#006BA2] whitespace-nowrap"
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
