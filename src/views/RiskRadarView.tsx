import { useEffect, useState } from "react";
import { ErrorState, LoadingSkeleton, SectionHeader } from "../components/UiPrimitives";
import { apiFetch } from "../lib/apiClient";
import { formatCurrencyAmount } from "../lib/formatters";
import { useAppStore } from "../store/useAppStore";

interface AlertItem {
  id: string;
  indicatorCode: string;
  severity: string;
  title: string;
  message: string;
  isAcknowledged: boolean;
  createdAt: string;
}

interface RiskItem {
  id: string;
  riskCode: string;
  title: string;
  category: string;
  likelihoodScore: number;
  impactScore: number;
  estimatedEbitdaAtRiskIdr: string;
  mitigationPlan: string;
  ownerRole: string;
  status: string;
}

export function RiskRadarView({ onAlertsChanged }: { onAlertsChanged: () => void }) {
  const { activeCompanyId, currency } = useAppStore();
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [risks, setRisks] = useState<RiskItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [riskCode, setRiskCode] = useState("RISK-NEW-01");
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("fx");
  const [likelihood, setLikelihood] = useState(4);
  const [impact, setImpact] = useState(4);
  const [ebitdaAtRiskB, setEbitdaAtRiskB] = useState(50);
  const [mitigation, setMitigation] = useState("");
  const [ownerRole, setOwnerRole] = useState("Treasury");

  const loadRisk = async () => {
    if (!activeCompanyId) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await apiFetch<{ alerts: AlertItem[]; risks: RiskItem[] }>(
        `/api/v1/risk/overview?companyId=${activeCompanyId}`
      );
      setAlerts(res.alerts);
      setRisks(res.risks);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal memuat data risiko.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadRisk();
  }, [activeCompanyId]);

  const handleAcknowledge = async (id: string) => {
    try {
      await apiFetch(`/api/v1/risk/alerts/${id}/acknowledge`, { method: "POST" });
      await loadRisk();
      onAlertsChanged();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal mengakui peringatan.");
    }
  };

  const handleAddRisk = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCompanyId || !title || !mitigation) return;
    try {
      await apiFetch("/api/v1/risk/register", {
        method: "POST",
        body: JSON.stringify({
          companyId: activeCompanyId,
          riskCode,
          title,
          category,
          likelihoodScore: likelihood,
          impactScore: impact,
          estimatedEbitdaAtRiskIdr: ebitdaAtRiskB * 1e9,
          mitigationPlan: mitigation,
          ownerRole,
        }),
      });
      setTitle("");
      setMitigation("");
      await loadRisk();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal menambah item risk register.");
    }
  };

  if (loading && risks.length === 0) return <LoadingSkeleton rows={5} />;

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Economic Risk Radar & Register"
        subtitle="Pemantauan ambang batas makroekonomi, eskalasi risiko perusahaan, EBITDA-at-Risk, dan rencana mitigasi manajemen"
      />

      {errorMsg && <ErrorState message={errorMsg} />}

      {/* Active Alerts */}
      <div className="rounded-lg border border-[#2B3139] bg-[#1E2329] p-5">
        <h3 className="mb-3 text-sm font-semibold text-[#EAECEF]">Peringatan Makro Aktif ({alerts.length})</h3>
        <div className="space-y-3">
          {alerts.map((a) => (
            <div
              key={a.id}
              className="flex flex-wrap items-center justify-between gap-4 rounded border border-[#2B3139] bg-[#0B0E11]/60 p-3.5"
            >
              <div>
                <div className="flex items-center gap-2 text-xs">
                  <span
                    className={`font-semibold uppercase ${
                      a.severity === "high" || a.severity === "critical"
                        ? "text-[#F6465D]"
                        : a.severity === "warning"
                        ? "text-[#FCD535]"
                        : "text-[#FCD535]"
                    }`}
                  >
                    {a.severity}
                  </span>
                  <span className="text-[#929AA5]">·</span>
                  <span className="font-mono-tabular text-[#929AA5]">{a.indicatorCode}</span>
                </div>
                <div className="mt-1 text-sm font-medium text-[#EAECEF]">{a.title}</div>
                <p className="mt-0.5 text-xs text-[#929AA5]">{a.message}</p>
              </div>
              {a.isAcknowledged ? (
                <span className="text-xs text-[#0ECB81]">Diakui</span>
              ) : (
                <button
                  type="button"
                  onClick={() => handleAcknowledge(a.id)}
                  className="rounded border border-[#2B3139] bg-[#2B3139] px-3 py-1.5 text-xs font-medium text-[#EAECEF] hover:border-[#0ECB81] whitespace-nowrap"
                >
                  Tandai Dipantau
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Risk Register Table + Add Form */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="overflow-x-auto rounded-lg border border-[#2B3139] bg-[#1E2329] p-4 lg:col-span-8">
          <h3 className="mb-3 text-sm font-semibold text-[#EAECEF]">Corporate Macro Risk Register</h3>
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#2B3139] text-[#929AA5]">
              <tr>
                <th className="py-2 pr-3 font-medium">Kode</th>
                <th className="py-2 pr-3 font-medium">Risiko & Mitigasi</th>
                <th className="py-2 pr-3 text-center font-medium">Skor (L×I)</th>
                <th className="py-2 pr-3 text-right font-medium">EBITDA-at-Risk</th>
                <th className="py-2 font-medium">Pemilik</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#2B3139]/50">
              {risks.map((r) => (
                <tr key={r.id}>
                  <td className="font-mono-tabular py-2.5 pr-3 text-[#FCD535]">{r.riskCode}</td>
                  <td className="py-2.5 pr-3">
                    <div className="font-medium text-[#EAECEF]">{r.title}</div>
                    <div className="mt-0.5 text-[11px] text-[#929AA5]">{r.mitigationPlan}</div>
                  </td>
                  <td className="font-mono-tabular py-2.5 pr-3 text-center font-semibold text-[#FCD535]">
                    {r.likelihoodScore * r.impactScore} ({r.likelihoodScore}×{r.impactScore})
                  </td>
                  <td className="font-mono-tabular py-2.5 pr-3 text-right font-semibold text-[#F6465D]">
                    {formatCurrencyAmount(Number(r.estimatedEbitdaAtRiskIdr), currency)}
                  </td>
                  <td className="py-2.5 text-[#929AA5]">{r.ownerRole}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <form
          onSubmit={handleAddRisk}
          className="space-y-3 rounded-lg border border-[#2B3139] bg-[#1E2329] p-4 lg:col-span-4"
        >
          <h3 className="text-sm font-semibold text-[#EAECEF]">Tambah Risiko & Action Plan</h3>
          <input
            type="text"
            placeholder="Kode Risiko (mis. FX-03)"
            value={riskCode}
            onChange={(e) => setRiskCode(e.target.value)}
            required
            className="w-full rounded border border-[#2B3139] bg-[#0B0E11] px-3 py-2 text-xs text-[#EAECEF]"
          />
          <input
            type="text"
            placeholder="Judul Risiko Makro"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
            className="w-full rounded border border-[#2B3139] bg-[#0B0E11] px-3 py-2 text-xs text-[#EAECEF]"
          />
          <div className="grid grid-cols-2 gap-2">
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="rounded border border-[#2B3139] bg-[#0B0E11] px-2.5 py-2 text-xs text-[#EAECEF]"
            >
              <option value="fx">FX / Kurs</option>
              <option value="inflation">Inflasi</option>
              <option value="interest_rate">Suku Bunga</option>
              <option value="commodity">Komoditas</option>
              <option value="growth">Permintaan / GDP</option>
            </select>
            <input
              type="number"
              min={1}
              placeholder="EBITDA-at-Risk (Miliar)"
              value={ebitdaAtRiskB}
              onChange={(e) => setEbitdaAtRiskB(Number(e.target.value))}
              className="font-mono-tabular rounded border border-[#2B3139] bg-[#0B0E11] px-2.5 py-2 text-xs text-[#EAECEF]"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <label className="text-xs text-[#929AA5]">
              Likelihood (1-5)
              <input
                type="number"
                min={1}
                max={5}
                value={likelihood}
                onChange={(e) => setLikelihood(Number(e.target.value))}
                className="font-mono-tabular mt-1 w-full rounded border border-[#2B3139] bg-[#0B0E11] px-2.5 py-1.5 text-xs text-[#EAECEF]"
              />
            </label>
            <label className="text-xs text-[#929AA5]">
              Impact (1-5)
              <input
                type="number"
                min={1}
                max={5}
                value={impact}
                onChange={(e) => setImpact(Number(e.target.value))}
                className="font-mono-tabular mt-1 w-full rounded border border-[#2B3139] bg-[#0B0E11] px-2.5 py-1.5 text-xs text-[#EAECEF]"
              />
            </label>
          </div>
          <textarea
            rows={2}
            placeholder="Rencana mitigasi manajemen..."
            value={mitigation}
            onChange={(e) => setMitigation(e.target.value)}
            required
            className="w-full rounded border border-[#2B3139] bg-[#0B0E11] px-3 py-2 text-xs text-[#EAECEF]"
          />
          <input
            type="text"
            placeholder="Role Penanggung Jawab"
            value={ownerRole}
            onChange={(e) => setOwnerRole(e.target.value)}
            className="w-full rounded border border-[#2B3139] bg-[#0B0E11] px-3 py-2 text-xs text-[#EAECEF]"
          />
          <button
            type="submit"
            className="w-full rounded bg-[#FCD535] px-4 py-2 text-xs font-semibold text-[#181A20] hover:bg-[#F0B90B]"
          >
            Simpan ke Risk Register
          </button>
        </form>
      </div>
    </div>
  );
}
