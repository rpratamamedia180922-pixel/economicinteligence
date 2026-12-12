import { useEffect, useState } from "react";
import { ErrorState, LoadingSkeleton, SectionHeader } from "../components/UiPrimitives";
import { apiFetch } from "../lib/apiClient";
import { useAppStore } from "../store/useAppStore";

interface AgentTrace {
  agentName: string;
  role: string;
  status: string;
  durationMs: number;
  summary: string;
  toolsUsed: string[];
}

interface AiRunRow {
  id: string;
  userPrompt: string;
  intent: string;
  status: string;
  approvalStatus: string;
  modelUsed: string;
  createdAt: string;
  agentTraceJson: AgentTrace[];
  evidenceJson: Array<{ indicatorCode: string; period: string; value: string; source: string }>;
  executiveReportJson: {
    executiveSummary: string;
    economicConditions: string;
    whatChanged: string[];
    supportingEvidence: Array<{ indicatorCode: string; period: string; value: string; source: string }>;
    companyExposure: string;
    financialImpact: string;
    scenarioAnalysis: string;
    riskAssessment: string;
    strategicRecommendations: Array<{
      title: string;
      ownerRole: string;
      priority: string;
      expectedImpact: string;
      requiresHumanApproval: boolean;
    }>;
    sources: string[];
    assumptions: string[];
    confidenceAndLimitations: string;
  } | null;
}

const PROMPT_PRESETS = [
  "Bagaimana kondisi makroekonomi Indonesia dan global saat ini memengaruhi COGS, EBITDA, dan arus kas perusahaan kami, serta strategi lindung nilai apa yang paling efektif?",
  "Analisis sensitivitas pelemahan kurs USD/IDR terhadap biaya impor dan utang valas perusahaan, beserta rekomendasi hedging kuartal depan.",
  "Evaluasi arah suku bunga BI Rate & inflasi terhadap beban bunga pinjaman dan daya beli konsumen sektor kami.",
];

export function AiResearchWorkspaceView() {
  const { activeCompanyId, language, user } = useAppStore();
  const [runs, setRuns] = useState<AiRunRow[]>([]);
  const [activeRun, setActiveRun] = useState<AiRunRow | null>(null);
  const [prompt, setPrompt] = useState(PROMPT_PRESETS[0]);
  const [loading, setLoading] = useState(false);
  const [running, setRunning] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadRuns = async () => {
    if (!activeCompanyId) return;
    setLoading(true);
    try {
      const res = await apiFetch<{ runs: AiRunRow[] }>(`/api/v1/ai/runs?companyId=${activeCompanyId}`);
      setRuns(res.runs);
      if (res.runs.length > 0 && !activeRun) {
        setActiveRun(res.runs[0]);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal memuat riwayat riset AI.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setActiveRun(null);
    void loadRuns();
  }, [activeCompanyId]);

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCompanyId || !prompt.trim()) return;
    setRunning(true);
    setErrorMsg(null);
    try {
      const res = await apiFetch<{ run: AiRunRow }>("/api/v1/ai/analyze", {
        method: "POST",
        body: JSON.stringify({
          companyId: activeCompanyId,
          prompt,
          language,
        }),
      });
      setActiveRun(res.run);
      await loadRuns();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Eksekusi AI Multi-Agent gagal.");
    } finally {
      setRunning(false);
    }
  };

  const handleApproval = async (id: string, decision: "approved" | "rejected") => {
    try {
      const res = await apiFetch<{ run: AiRunRow }>(`/api/v1/ai/runs/${id}/approve`, {
        method: "POST",
        body: JSON.stringify({ decision }),
      });
      setActiveRun(res.run);
      await loadRuns();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal memperbarui persetujuan rekomendasi.");
    }
  };

  const canApprove = user?.permissions.includes("approve_ai_recommendation") ?? false;

  return (
    <div className="space-y-6">
      <SectionHeader
        title="AI Research Workspace — 12-Agent Economic Intelligence"
        subtitle="Orkestrasi 12 agen spesialis berbasis data PostgreSQL & kalkulasi deterministik (OpenUI Structured Report + Evidence + Human Approval Gate)"
      />

      {errorMsg && <ErrorState message={errorMsg} />}

      {/* Prompt Composer */}
      <form onSubmit={handleAnalyze} className="rounded-lg border border-[#2B3139] bg-[#1E2329] p-4">
        <div className="mb-2 flex flex-wrap gap-2">
          {PROMPT_PRESETS.map((p, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => setPrompt(p)}
              className="rounded border border-[#2B3139] bg-[#2B3139] px-2.5 py-1 text-[11px] text-[#929AA5] hover:border-[#FCD535] hover:text-[#EAECEF]"
            >
              Template Pertanyaan {idx + 1}
            </button>
          ))}
        </div>
        <div className="flex flex-col gap-3 sm:flex-row">
          <textarea
            rows={2}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Ajukan pertanyaan riset ekonomi makro dan dampaknya ke finansial perusahaan..."
            className="flex-1 rounded border border-[#2B3139] bg-[#0B0E11] px-3 py-2 text-xs text-[#EAECEF] outline-none focus:border-[#FCD535]"
          />
          <button
            type="submit"
            disabled={running || !activeCompanyId}
            className="rounded bg-[#FCD535] px-5 py-2 text-xs font-semibold text-[#181A20] hover:bg-[#F0B90B] disabled:opacity-50 whitespace-nowrap"
          >
            {running ? "Menjalankan 12 Agen..." : "Jalankan Riset 12 Agen"}
          </button>
        </div>
      </form>

      {loading && !activeRun ? (
        <LoadingSkeleton rows={5} />
      ) : activeRun ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Left: 12-Agent Execution Trace + History */}
          <div className="space-y-4 lg:col-span-4">
            <div className="rounded-lg border border-[#2B3139] bg-[#1E2329] p-4">
              <h3 className="mb-3 text-sm font-semibold text-[#EAECEF]">
                Pipeline Eksekusi 12 Agen
              </h3>
              <div className="space-y-2.5">
                {activeRun.agentTraceJson.map((step, i) => (
                  <div
                    key={i}
                    className="rounded border border-[#2B3139]/70 bg-[#0B0E11]/50 p-2.5 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#EAECEF]">
                        {i + 1}. {step.agentName}
                      </span>
                      <span className="font-mono-tabular text-[11px] text-[#0ECB81]">
                        {step.status} · {step.durationMs}ms
                      </span>
                    </div>
                    <div className="mt-1 text-[11px] text-[#929AA5]">{step.summary}</div>
                  </div>
                ))}
              </div>
            </div>

            {runs.length > 1 && (
              <div className="rounded-lg border border-[#2B3139] bg-[#1E2329] p-4">
                <h3 className="mb-2 text-xs font-semibold text-[#929AA5]">Riwayat Analisis</h3>
                <div className="space-y-1.5">
                  {runs.map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => setActiveRun(r)}
                      className={`w-full rounded border px-2.5 py-2 text-left text-xs ${
                        activeRun.id === r.id
                          ? "border-[#FCD535] bg-[#2B3139]"
                          : "border-[#2B3139]/50 hover:bg-[#2B3139]/50"
                      }`}
                    >
                      <div className="truncate font-medium text-[#EAECEF]">{r.userPrompt}</div>
                      <div className="mt-0.5 text-[10px] text-[#929AA5]">
                        {r.intent} · {r.approvalStatus}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Right: 12-Section OpenUI Structured Institutional Report */}
          <div className="space-y-4 lg:col-span-8">
            {activeRun.executiveReportJson ? (
              <div className="space-y-4 rounded-lg border border-[#2B3139] bg-[#1E2329] p-5">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#2B3139] pb-3">
                  <div>
                    <h3 className="text-base font-semibold text-[#EAECEF]">
                      Laporan Intelijen Terstruktur (12 Bagian)
                    </h3>
                    <p className="text-xs text-[#929AA5]">
                      Status Governance: <strong className="text-[#FCD535]">{activeRun.approvalStatus}</strong> · Zero GL Auto-Posting
                    </p>
                  </div>
                  {canApprove && activeRun.approvalStatus === "pending_review" && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleApproval(activeRun.id, "approved")}
                        className="rounded bg-[#0ECB81] px-3 py-1.5 text-xs font-semibold text-[#181A20] hover:bg-[#0CA96B]"
                      >
                        Setujui Rekomendasi
                      </button>
                      <button
                        type="button"
                        onClick={() => handleApproval(activeRun.id, "rejected")}
                        className="rounded border border-[#F6465D] px-3 py-1.5 text-xs font-medium text-[#F6465D] hover:bg-[#F6465D]/10"
                      >
                        Tolak
                      </button>
                    </div>
                  )}
                </div>

                {[
                  { title: "1. Executive Summary", body: activeRun.executiveReportJson.executiveSummary },
                  { title: "2. Economic Conditions", body: activeRun.executiveReportJson.economicConditions },
                  { title: "5. Company Exposure", body: activeRun.executiveReportJson.companyExposure },
                  { title: "6. Financial Impact", body: activeRun.executiveReportJson.financialImpact },
                  { title: "7. Scenario Analysis", body: activeRun.executiveReportJson.scenarioAnalysis },
                  { title: "8. Risk Assessment", body: activeRun.executiveReportJson.riskAssessment },
                ].map((sec) => (
                  <div key={sec.title}>
                    <h4 className="text-xs font-semibold text-[#FCD535]">{sec.title}</h4>
                    <p className="mt-1 text-xs leading-relaxed text-[#EAECEF]">{sec.body}</p>
                  </div>
                ))}

                <div>
                  <h4 className="text-xs font-semibold text-[#FCD535]">3. What Changed</h4>
                  <ul className="mt-1 list-disc space-y-1 pl-4 text-xs text-[#EAECEF]">
                    {activeRun.executiveReportJson.whatChanged.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                </div>

                <div>
                  <h4 className="text-xs font-semibold text-[#FCD535]">4. Supporting Evidence (Verified Database Provenance)</h4>
                  <div className="mt-1.5 overflow-x-auto rounded border border-[#2B3139]">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-[#2B3139] text-[#929AA5]">
                        <tr>
                          <th className="px-3 py-1.5 font-medium">Indikator</th>
                          <th className="px-3 py-1.5 font-medium">Periode</th>
                          <th className="px-3 py-1.5 font-medium">Nilai</th>
                          <th className="px-3 py-1.5 font-medium">Sumber</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#2B3139]/50">
                        {activeRun.executiveReportJson.supportingEvidence.map((ev, i) => (
                          <tr key={i}>
                            <td className="font-mono-tabular px-3 py-1.5 text-[#EAECEF]">{ev.indicatorCode}</td>
                            <td className="font-mono-tabular px-3 py-1.5 text-[#929AA5]">{ev.period}</td>
                            <td className="font-mono-tabular px-3 py-1.5 text-[#0ECB81]">{ev.value}</td>
                            <td className="px-3 py-1.5 text-[#929AA5]">{ev.source}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div>
                  <h4 className="text-xs font-semibold text-[#FCD535]">9. Strategic Recommendations (Human Approval Required)</h4>
                  <div className="mt-1.5 space-y-2">
                    {activeRun.executiveReportJson.strategicRecommendations.map((rec, i) => (
                      <div key={i} className="rounded border border-[#2B3139] bg-[#0B0E11]/50 p-3 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-[#EAECEF]">{rec.title}</span>
                          <span className="text-[11px] text-[#FCD535]">
                            {rec.priority.toUpperCase()} · Owner: {rec.ownerRole}
                          </span>
                        </div>
                        <div className="mt-1 text-[#929AA5]">Dampak yang diharapkan: {rec.expectedImpact}</div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 border-t border-[#2B3139] pt-3 text-xs sm:grid-cols-2">
                  <div>
                    <h4 className="font-semibold text-[#929AA5]">10. Sources & 11. Assumptions</h4>
                    <div className="mt-1 text-[#EAECEF]">
                      Sumber: {activeRun.executiveReportJson.sources.join(", ")}
                    </div>
                    <ul className="mt-1 list-disc pl-4 text-[#929AA5]">
                      {activeRun.executiveReportJson.assumptions.map((a, i) => (
                        <li key={i}>{a}</li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <h4 className="font-semibold text-[#929AA5]">12. Confidence & Limitations</h4>
                    <p className="mt-1 text-[#929AA5]">
                      {activeRun.executiveReportJson.confidenceAndLimitations}
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              <div className="rounded-lg border border-[#FCD535]/40 bg-[#1E2329] p-5 text-xs text-[#FCD535]">
                Status: {activeRun.status}. Data belum mencukupi untuk menghasilkan rekomendasi penuh.
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="rounded-lg border border-[#2B3139] bg-[#1E2329] p-8 text-center text-xs text-[#929AA5]">
          Ajukan pertanyaan di atas untuk memulai analisis Multi-Agent AI berbasis data makro & finansial perusahaan Anda.
        </div>
      )}
    </div>
  );
}
