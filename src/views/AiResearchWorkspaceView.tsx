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
      <form onSubmit={handleAnalyze} className="rounded-lg border border-[#273449] bg-[#111827] p-4">
        <div className="mb-2 flex flex-wrap gap-2">
          {PROMPT_PRESETS.map((p, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => setPrompt(p)}
              className="rounded border border-[#273449] bg-[#192235] px-2.5 py-1 text-[11px] text-[#929EB3] hover:border-[#6578FF] hover:text-[#F2F5FC]"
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
            className="flex-1 rounded border border-[#273449] bg-[#080D17] px-3 py-2 text-xs text-[#F2F5FC] outline-none focus:border-[#6578FF]"
          />
          <button
            type="submit"
            disabled={running || !activeCompanyId}
            className="rounded bg-[#6578FF] px-5 py-2 text-xs font-medium text-[#F2F5FC] hover:bg-[#5366ee] disabled:opacity-50 whitespace-nowrap"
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
            <div className="rounded-lg border border-[#273449] bg-[#111827] p-4">
              <h3 className="mb-3 text-sm font-semibold text-[#F2F5FC]">
                Pipeline Eksekusi 12 Agen
              </h3>
              <div className="space-y-2.5">
                {activeRun.agentTraceJson.map((step, i) => (
                  <div
                    key={i}
                    className="rounded border border-[#273449]/70 bg-[#080D17]/50 p-2.5 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#F2F5FC]">
                        {i + 1}. {step.agentName}
                      </span>
                      <span className="font-mono-tabular text-[11px] text-[#22C9A0]">
                        {step.status} · {step.durationMs}ms
                      </span>
                    </div>
                    <div className="mt-1 text-[11px] text-[#929EB3]">{step.summary}</div>
                  </div>
                ))}
              </div>
            </div>

            {runs.length > 1 && (
              <div className="rounded-lg border border-[#273449] bg-[#111827] p-4">
                <h3 className="mb-2 text-xs font-semibold text-[#929EB3]">Riwayat Analisis</h3>
                <div className="space-y-1.5">
                  {runs.map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => setActiveRun(r)}
                      className={`w-full rounded border px-2.5 py-2 text-left text-xs ${
                        activeRun.id === r.id
                          ? "border-[#6578FF] bg-[#192235]"
                          : "border-[#273449]/50 hover:bg-[#192235]/50"
                      }`}
                    >
                      <div className="truncate font-medium text-[#F2F5FC]">{r.userPrompt}</div>
                      <div className="mt-0.5 text-[10px] text-[#929EB3]">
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
              <div className="space-y-4 rounded-lg border border-[#273449] bg-[#111827] p-5">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#273449] pb-3">
                  <div>
                    <h3 className="text-base font-semibold text-[#F2F5FC]">
                      Laporan Intelijen Terstruktur (12 Bagian)
                    </h3>
                    <p className="text-xs text-[#929EB3]">
                      Status Governance: <strong className="text-[#F5B942]">{activeRun.approvalStatus}</strong> · Zero GL Auto-Posting
                    </p>
                  </div>
                  {canApprove && activeRun.approvalStatus === "pending_review" && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleApproval(activeRun.id, "approved")}
                        className="rounded bg-[#22C9A0] px-3 py-1.5 text-xs font-semibold text-[#080D17] hover:bg-[#1eb38e]"
                      >
                        Setujui Rekomendasi
                      </button>
                      <button
                        type="button"
                        onClick={() => handleApproval(activeRun.id, "rejected")}
                        className="rounded border border-[#F15B68] px-3 py-1.5 text-xs font-medium text-[#F15B68] hover:bg-[#F15B68]/10"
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
                    <h4 className="text-xs font-semibold text-[#6578FF]">{sec.title}</h4>
                    <p className="mt-1 text-xs leading-relaxed text-[#F2F5FC]">{sec.body}</p>
                  </div>
                ))}

                <div>
                  <h4 className="text-xs font-semibold text-[#6578FF]">3. What Changed</h4>
                  <ul className="mt-1 list-disc space-y-1 pl-4 text-xs text-[#F2F5FC]">
                    {activeRun.executiveReportJson.whatChanged.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                </div>

                <div>
                  <h4 className="text-xs font-semibold text-[#6578FF]">4. Supporting Evidence (Verified Database Provenance)</h4>
                  <div className="mt-1.5 overflow-x-auto rounded border border-[#273449]">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-[#192235] text-[#929EB3]">
                        <tr>
                          <th className="px-3 py-1.5 font-medium">Indikator</th>
                          <th className="px-3 py-1.5 font-medium">Periode</th>
                          <th className="px-3 py-1.5 font-medium">Nilai</th>
                          <th className="px-3 py-1.5 font-medium">Sumber</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#273449]/50">
                        {activeRun.executiveReportJson.supportingEvidence.map((ev, i) => (
                          <tr key={i}>
                            <td className="font-mono-tabular px-3 py-1.5 text-[#F2F5FC]">{ev.indicatorCode}</td>
                            <td className="font-mono-tabular px-3 py-1.5 text-[#929EB3]">{ev.period}</td>
                            <td className="font-mono-tabular px-3 py-1.5 text-[#22C9A0]">{ev.value}</td>
                            <td className="px-3 py-1.5 text-[#929EB3]">{ev.source}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div>
                  <h4 className="text-xs font-semibold text-[#6578FF]">9. Strategic Recommendations (Human Approval Required)</h4>
                  <div className="mt-1.5 space-y-2">
                    {activeRun.executiveReportJson.strategicRecommendations.map((rec, i) => (
                      <div key={i} className="rounded border border-[#273449] bg-[#080D17]/50 p-3 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-[#F2F5FC]">{rec.title}</span>
                          <span className="text-[11px] text-[#F5B942]">
                            {rec.priority.toUpperCase()} · Owner: {rec.ownerRole}
                          </span>
                        </div>
                        <div className="mt-1 text-[#929EB3]">Dampak yang diharapkan: {rec.expectedImpact}</div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 border-t border-[#273449] pt-3 text-xs sm:grid-cols-2">
                  <div>
                    <h4 className="font-semibold text-[#929EB3]">10. Sources & 11. Assumptions</h4>
                    <div className="mt-1 text-[#F2F5FC]">
                      Sumber: {activeRun.executiveReportJson.sources.join(", ")}
                    </div>
                    <ul className="mt-1 list-disc pl-4 text-[#929EB3]">
                      {activeRun.executiveReportJson.assumptions.map((a, i) => (
                        <li key={i}>{a}</li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <h4 className="font-semibold text-[#929EB3]">12. Confidence & Limitations</h4>
                    <p className="mt-1 text-[#929EB3]">
                      {activeRun.executiveReportJson.confidenceAndLimitations}
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              <div className="rounded-lg border border-[#F5B942]/40 bg-[#111827] p-5 text-xs text-[#F5B942]">
                Status: {activeRun.status}. Data belum mencukupi untuk menghasilkan rekomendasi penuh.
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="rounded-lg border border-[#273449] bg-[#111827] p-8 text-center text-xs text-[#929EB3]">
          Ajukan pertanyaan di atas untuk memulai analisis Multi-Agent AI berbasis data makro & finansial perusahaan Anda.
        </div>
      )}
    </div>
  );
}
