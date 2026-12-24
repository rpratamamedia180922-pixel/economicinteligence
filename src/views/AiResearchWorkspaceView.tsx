import { useEffect, useMemo, useState } from "react";
import * as echarts from "echarts";
import { ChartContainer, ECONOMIST_PALETTE, TERMINAL_CHART_BASE } from "../components/ChartContainer";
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
  "Bagaimana kondisi inflasi IHK, PPI, dan arah suku bunga BI Rate saat ini memengaruhi momentum pertumbuhan ekonomi Indonesia?",
  "Analisis dinamika kurs USD/IDR, volatilitas nilai tukar, serta diferensial kebijakan moneter BI Rate terhadap Fed Funds Rate.",
  "Evaluasi tren pertumbuhan PDB global (Amerika Serikat, Tiongkok) dan harga komoditas energi terhadap stabilitas ekonomi domestik.",
];

export function AiResearchWorkspaceView() {
  const { language, user } = useAppStore();
  const [runs, setRuns] = useState<AiRunRow[]>([]);
  const [activeRun, setActiveRun] = useState<AiRunRow | null>(null);
  const [prompt, setPrompt] = useState(PROMPT_PRESETS[0]);
  const [loading, setLoading] = useState(false);
  const [running, setRunning] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadRuns = async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ runs: AiRunRow[] }>("/api/v1/ai/runs");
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
  }, []);

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim()) return;
    setRunning(true);
    setErrorMsg(null);
    try {
      const res = await apiFetch<{ run: AiRunRow }>("/api/v1/ai/analyze", {
        method: "POST",
        body: JSON.stringify({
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

  const agentLatencyOption = useMemo<echarts.EChartsCoreOption | null>(() => {
    if (!activeRun?.agentTraceJson?.length) return null;
    const steps = [...activeRun.agentTraceJson].reverse();
    return {
      ...TERMINAL_CHART_BASE,
      tooltip: {
        ...TERMINAL_CHART_BASE.tooltip,
        trigger: "axis",
        axisPointer: { type: "shadow" },
        valueFormatter: (v: unknown) => (typeof v === "number" ? `${v} ms` : "—"),
      },
      grid: { top: 16, left: 16, right: 32, bottom: 24, containLabel: true },
      xAxis: {
        type: "value",
        name: "ms",
        nameTextStyle: { color: "#59554E", fontSize: 10 },
        splitLine: { lineStyle: { color: "#D6D1C7", type: "dashed" } },
        axisLabel: { color: "#59554E", fontSize: 10 },
      },
      yAxis: {
        type: "category",
        data: steps.map((s) => s.agentName),
        axisLine: { lineStyle: { color: "#D6D1C7" } },
        axisLabel: { color: "#121212", fontSize: 10 },
      },
      series: [
        {
          name: "Durasi Eksekusi",
          type: "bar",
          barMaxWidth: 16,
          data: steps.map((s) => ({
            value: s.durationMs ?? 0,
            itemStyle: {
              color:
                s.status === "failed" || s.status === "error"
                  ? "#B91C1C"
                  : s.status === "completed" || s.status === "success"
                  ? "#006BA2"
                  : "#E3120B",
              borderRadius: [0, 3, 3, 0],
            },
          })),
        },
      ],
    };
  }, [activeRun]);

  const runsBreakdownOption = useMemo<echarts.EChartsCoreOption | null>(() => {
    if (!runs.length) return null;
    const counts = new Map<string, number>();
    for (const r of runs) {
      const key = r.approvalStatus || r.status || "pending_review";
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    const labelMap: Record<string, string> = {
      approved: "Disetujui",
      rejected: "Ditolak",
      pending_review: "Menunggu Tinjauan",
    };
    const data = Array.from(counts.entries()).map(([k, v], idx) => ({
      name: labelMap[k] ?? k.replace(/_/g, " "),
      value: v,
      itemStyle: {
        color:
          k === "approved"
            ? "#146C43"
            : k === "rejected"
            ? "#B91C1C"
            : k === "pending_review"
            ? "#B45309"
            : ECONOMIST_PALETTE[idx % ECONOMIST_PALETTE.length],
      },
    }));
    return {
      backgroundColor: "transparent",
      tooltip: {
        trigger: "item",
        backgroundColor: "#FFFFFF",
        borderColor: "#121212",
        borderWidth: 1,
        textStyle: { color: "#121212", fontSize: 11 },
        formatter: "{b}: <b>{c}</b> run ({d}%)",
      },
      legend: {
        bottom: 0,
        textStyle: { color: "#4A4640", fontSize: 11 },
      },
      series: [
        {
          name: "Status Riset AI",
          type: "pie",
          radius: ["44%", "70%"],
          center: ["50%", "44%"],
          avoidLabelOverlap: true,
          label: { show: true, formatter: "{c}", color: "#121212", fontSize: 11, fontFamily: "IBM Plex Mono" },
          itemStyle: { borderColor: "#FFFFFF", borderWidth: 2 },
          data,
        },
      ],
    };
  }, [runs]);

  return (
    <div className="space-y-6">
      <SectionHeader
        title="AI Research Workspace — 12-Agent Economic Intelligence"
        subtitle="Orkestrasi 12 agen spesialis berbasis data PostgreSQL & kalkulasi deterministik (OpenUI Structured Report + Evidence + Human Approval Gate)"
      />

      {errorMsg && <ErrorState message={errorMsg} />}

      {/* Prompt Composer */}
      <form onSubmit={handleAnalyze} className="glass-bento p-4">
        <div className="mb-2 flex flex-wrap gap-2">
          {PROMPT_PRESETS.map((p, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => setPrompt(p)}
              className="rounded border border-[#D6D1C7] bg-[#F7F5F0] px-2.5 py-1 text-[11px] text-[#59554E] hover:border-[#E3120B] hover:text-[#121212]"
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
            placeholder="Ajukan pertanyaan riset ekonomi makro Indonesia atau global..."
            className="flex-1 rounded border border-[#D6D1C7] bg-[#F4F1EA] px-3 py-2 text-xs text-[#121212] outline-none focus:border-[#E3120B]"
          />
          <button
            type="submit"
            disabled={running}
            className="rounded-md btn-red-gradient px-5 py-2 text-xs font-medium disabled:opacity-50 whitespace-nowrap"
          >
            {running ? "Menjalankan Riset..." : "Jalankan Riset AI"}
          </button>
        </div>
      </form>

      {loading && !activeRun ? (
        <LoadingSkeleton rows={5} />
      ) : activeRun ? (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <ChartContainer
                title="Profil Latensi Pipeline 12 Agen"
                subtitle="Durasi eksekusi setiap agen spesialis (ms) · Klik toolbar untuk zoom, unduh PNG, atau layar penuh"
                option={agentLatencyOption}
                height={260}
              />
            </div>
            <div className="lg:col-span-5">
              <ChartContainer
                title="Distribusi Status Tinjauan Riset AI"
                subtitle={`Total ${runs.length} sesi riset tercatat di PostgreSQL`}
                option={runsBreakdownOption}
                height={260}
                enableZoom={false}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Left: 12-Agent Execution Trace + History */}
          <div className="space-y-4 lg:col-span-4">
            <div className="glass-bento p-4">
              <h3 className="mb-3 text-sm font-semibold text-[#121212]">
                Pipeline Eksekusi 12 Agen
              </h3>
              <div className="space-y-2.5">
                {activeRun.agentTraceJson.map((step, i) => (
                  <div
                    key={i}
                    className="rounded border border-[#D6D1C7]/70 bg-[#F4F1EA] p-2.5 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#121212]">
                        {i + 1}. {step.agentName}
                      </span>
                      <span className="font-mono-tabular text-[11px] text-[#006BA2]">
                        {step.status} · {step.durationMs}ms
                      </span>
                    </div>
                    <div className="mt-1 text-[11px] text-[#59554E]">{step.summary}</div>
                  </div>
                ))}
              </div>
            </div>

            {runs.length > 1 && (
              <div className="glass-bento p-4">
                <h3 className="mb-2 text-xs font-semibold text-[#59554E]">Riwayat Analisis</h3>
                <div className="space-y-1.5">
                  {runs.map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => setActiveRun(r)}
                      className={`w-full rounded border px-2.5 py-2 text-left text-xs ${
                        activeRun.id === r.id
                          ? "border-[#E3120B] bg-[#F7F5F0]"
                          : "border-[#D6D1C7]/50 hover:bg-[#FAF8F4]"
                      }`}
                    >
                      <div className="truncate font-medium text-[#121212]">{r.userPrompt}</div>
                      <div className="mt-0.5 text-[10px] text-[#59554E]">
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
              <div className="space-y-4 glass-bento p-5">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#D6D1C7] pb-3">
                  <div>
                    <h3 className="text-base font-semibold text-[#121212]">
                      Laporan Riset Makroekonomi Terstruktur
                    </h3>
                    <p className="text-xs text-[#59554E]">
                      Status Tinjauan: <strong className="text-[#B45309]">{activeRun.approvalStatus}</strong> · Berbasis Data Resmi
                    </p>
                  </div>
                  {canApprove && activeRun.approvalStatus === "pending_review" && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleApproval(activeRun.id, "approved")}
                        className="rounded bg-[#146C43] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0F5132]"
                      >
                        Setujui Rekomendasi
                      </button>
                      <button
                        type="button"
                        onClick={() => handleApproval(activeRun.id, "rejected")}
                        className="rounded border border-[#B91C1C] px-3 py-1.5 text-xs font-medium text-[#B91C1C] hover:bg-[#B91C1C]/10"
                      >
                        Tolak
                      </button>
                    </div>
                  )}
                </div>

                {[
                  { title: "1. Ringkasan Eksekutif Makro", body: activeRun.executiveReportJson.executiveSummary },
                  { title: "2. Kondisi Ekonomi Terkini", body: activeRun.executiveReportJson.economicConditions },
                  { title: "5. Analisis Skenario Makro", body: activeRun.executiveReportJson.scenarioAnalysis },
                  { title: "6. Penilaian Risiko Ekonomi", body: activeRun.executiveReportJson.riskAssessment },
                ].map((sec) => (
                  <div key={sec.title}>
                    <h4 className="text-xs font-semibold text-[#E3120B]">{sec.title}</h4>
                    <p className="mt-1 text-xs leading-relaxed text-[#121212]">{sec.body}</p>
                  </div>
                ))}

                <div>
                  <h4 className="text-xs font-semibold text-[#E3120B]">3. What Changed</h4>
                  <ul className="mt-1 list-disc space-y-1 pl-4 text-xs text-[#121212]">
                    {activeRun.executiveReportJson.whatChanged.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                </div>

                <div>
                  <h4 className="text-xs font-semibold text-[#E3120B]">4. Supporting Evidence (Verified Database Provenance)</h4>
                  <div className="mt-1.5 overflow-x-auto rounded border border-[#D6D1C7]">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-[#F7F5F0] text-[#59554E]">
                        <tr>
                          <th className="px-3 py-1.5 font-medium">Indikator</th>
                          <th className="px-3 py-1.5 font-medium">Periode</th>
                          <th className="px-3 py-1.5 font-medium">Nilai</th>
                          <th className="px-3 py-1.5 font-medium">Sumber</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#D6D1C7]/50">
                        {activeRun.executiveReportJson.supportingEvidence.map((ev, i) => (
                          <tr key={i}>
                            <td className="font-mono-tabular px-3 py-1.5 text-[#121212]">{ev.indicatorCode}</td>
                            <td className="font-mono-tabular px-3 py-1.5 text-[#59554E]">{ev.period}</td>
                            <td className="font-mono-tabular px-3 py-1.5 text-[#006BA2]">{ev.value}</td>
                            <td className="px-3 py-1.5 text-[#59554E]">{ev.source}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div>
                  <h4 className="text-xs font-semibold text-[#E3120B]">9. Strategic Recommendations (Human Approval Required)</h4>
                  <div className="mt-1.5 space-y-2">
                    {activeRun.executiveReportJson.strategicRecommendations.map((rec, i) => (
                      <div key={i} className="rounded border border-[#D6D1C7] bg-[#F4F1EA] p-3 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-[#121212]">{rec.title}</span>
                          <span className="text-[11px] text-[#B45309]">
                            {rec.priority.toUpperCase()} · Owner: {rec.ownerRole}
                          </span>
                        </div>
                        <div className="mt-1 text-[#59554E]">Dampak yang diharapkan: {rec.expectedImpact}</div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 border-t border-[#D6D1C7] pt-3 text-xs sm:grid-cols-2">
                  <div>
                    <h4 className="font-semibold text-[#59554E]">10. Sources & 11. Assumptions</h4>
                    <div className="mt-1 text-[#121212]">
                      Sumber: {activeRun.executiveReportJson.sources.join(", ")}
                    </div>
                    <ul className="mt-1 list-disc pl-4 text-[#59554E]">
                      {activeRun.executiveReportJson.assumptions.map((a, i) => (
                        <li key={i}>{a}</li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <h4 className="font-semibold text-[#59554E]">12. Confidence & Limitations</h4>
                    <p className="mt-1 text-[#59554E]">
                      {activeRun.executiveReportJson.confidenceAndLimitations}
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              <div className="glass-bento glass-bento-warn p-5 text-xs text-[#B45309]">
                Status: {activeRun.status}. Data belum mencukupi untuk menghasilkan rekomendasi penuh.
              </div>
            )}
          </div>
          </div>
        </div>
      ) : (
        <div className="glass-bento p-8 text-center text-xs text-[#59554E]">
          Ajukan pertanyaan di atas untuk memulai analisis Multi-Agent AI berbasis data makroekonomi Indonesia & Global.
        </div>
      )}
    </div>
  );
}
