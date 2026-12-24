import React, { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ClipboardList,
  Clock,
  FileText,
  FlaskConical,
  GitBranch,
  Play,
  RefreshCw,
  Search,
  ShieldCheck,
  Terminal,
  X,
} from "lucide-react";
import * as echarts from "echarts";
import { ChartContainer, TERMINAL_CHART_BASE } from "../components/ChartContainer";
import { ErrorState, KpiCard, LoadingSkeleton, SectionHeader } from "../components/UiPrimitives";
import { apiFetch } from "../lib/apiClient";
import { ModuleStatus } from "../lib/moduleRegistryMath";

interface AcceptanceItem {
  criterion: string;
  met: boolean;
}

interface TestSummary {
  passed: number;
  failed: number;
  skipped: number;
  notRun: number;
  lastRunAt: string | null;
}

interface RegistryModule {
  id: string;
  moduleId: string;
  phaseId: number;
  phaseName: string;
  moduleName: string;
  moduleDescription: string;
  priority: string;
  dependencies: string[];
  implementationStatus: ModuleStatus;
  dbStatus: ModuleStatus;
  backendStatus: ModuleStatus;
  apiStatus: ModuleStatus;
  frontendStatus: ModuleStatus;
  businessLogicStatus: ModuleStatus;
  integrationStatus: ModuleStatus;
  testingStatus: ModuleStatus;
  documentationStatus: ModuleStatus;
  completionPercentage: string;
  featureList: string[];
  dbTables: string[];
  apiEndpoints: string[];
  frontendComponents: string[];
  businessLogicFiles: string[];
  fileReferences: string[];
  acceptanceCriteria: AcceptanceItem[];
  blockingIssues: string[];
  testSummary: TestSummary;
  assignedOwner: string;
  lastUpdated: string;
}

interface RegistrySubmodule {
  id: string;
  moduleId: string;
  submoduleCode: string;
  name: string;
  description: string;
  status: ModuleStatus;
  completionPercentage: string;
  evidenceFiles: string[];
  missingItems: string[];
  updatedAt: string;
}

interface ModuleAuditLog {
  id: string;
  moduleId: string | null;
  eventType: string;
  previousStatus: string | null;
  newStatus: string | null;
  evidenceSummary: string;
  errorLogs: string[];
  actorUid: string;
  createdAt: string;
}

interface RegistrySummary {
  totalPhases: number;
  totalModules: number;
  totalSubmodules: number;
  completedModules: number;
  inProgressModules: number;
  partialModules: number;
  notStartedModules: number;
  blockedModules: number;
  needsReviewModules: number;
  overallProgress: number;
  failedTestsCount: number;
  pendingCriteriaCount: number;
}

interface RegistryPayload {
  summary: RegistrySummary;
  modules: RegistryModule[];
  submodules: RegistrySubmodule[];
  auditLogs: ModuleAuditLog[];
}

interface SectionMReport {
  generatedAt: string;
  phase: string;
  modules: Array<{ moduleId: string; phaseId: number; name: string; status: string; completionPct: number }>;
  completed: string[];
  partial: Array<{ moduleId: string; completionPct: number; blockingIssues: string[] }>;
  notStarted: string[];
  blocked: Array<{ moduleId: string; blockingIssues: string[] }>;
  needsReview: string[];
  database: { tablesCount: number; tables: string[]; schemaFile: string };
  api: { endpointsCount: number; endpoints: string[] };
  frontend: { componentsCount: number; components: string[] };
  testing: { passed: number; failed: number; skipped: number; notRun: number };
  security: string;
  dependencies: Array<{ moduleId: string; dependsOn: string[]; status: string }>;
  filesChanged: string[];
  nextAction: string;
}

type DevCenterTab = "overview" | "timeline" | "table" | "console";

const QUICK_COMMANDS = [
  "AUDIT ALL",
  "AUDIT PHASE 0",
  "CHECK MODULES",
  "CHECK INCOMPLETE",
  "CHECK BLOCKED",
  "RUN TESTS",
  "NEXT PHASE",
  "RECONCILE STATUS",
  "GENERATE REPORT",
];

function statusTextColor(status: string): string {
  switch (status) {
    case "COMPLETED":
    case "PASSED":
      return "text-[#006BA2]";
    case "PARTIAL":
    case "IN_PROGRESS":
    case "NEEDS_REVIEW":
      return "text-[#B45309]";
    case "BLOCKED":
    case "FAILED":
      return "text-[#B91C1C]";
    default:
      return "text-[#59554E]";
  }
}

export function DevelopmentCenterView() {
  const [data, setData] = useState<RegistryPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Filters (Section H)
  const [activeTab, setActiveTab] = useState<DevCenterTab>("overview");
  const [phaseFilter, setPhaseFilter] = useState<string>("ALL");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [priorityFilter, setPriorityFilter] = useState<string>("ALL");
  const [ownerFilter, setOwnerFilter] = useState<string>("ALL");
  const [completionBand, setCompletionBand] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [onlyMissingFilter, setOnlyMissingFilter] = useState(false);
  const [onlyFailedTestsFilter, setOnlyFailedTestsFilter] = useState(false);

  // Selected module for Submodule Detail Drawer (Section I)
  const [selectedModuleId, setSelectedModuleId] = useState<string | null>(null);

  // Command Console & Section M Report
  const [commandInput, setCommandInput] = useState("AUDIT PHASE 0");
  const [commandOutput, setCommandOutput] = useState<string | null>(null);
  const [report, setReport] = useState<SectionMReport | null>(null);

  const loadRegistry = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<RegistryPayload>("/api/v1/dev-center/registry");
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat Module Registry.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRegistry();
  }, []);

  const handleReconcile = async () => {
    setBusyAction("reconcile");
    setError(null);
    setFeedback(null);
    try {
      const res = await apiFetch<RegistryPayload>("/api/v1/dev-center/reconcile", {
        method: "POST",
      });
      setData(res);
      setFeedback(
        `Status modul direkonsiliasi dari repository, PostgreSQL schema, dan API routes (${res.summary.overallProgress}%).`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal melakukan rekonsiliasi status.");
    } finally {
      setBusyAction(null);
    }
  };

  const handleRunModuleAudit = async (moduleId: string) => {
    setBusyAction(`audit:${moduleId}`);
    setError(null);
    setFeedback(null);
    try {
      const res = await apiFetch<{
        audit: { module: RegistryModule };
        registry: RegistryPayload;
      }>(`/api/v1/dev-center/audit/${encodeURIComponent(moduleId)}`, {
        method: "POST",
      });
      setData(res.registry);
      setFeedback(
        `Audit modul ${res.audit.module.moduleId} selesai: ${res.audit.module.implementationStatus} (${res.audit.module.completionPercentage}%).`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menjalankan audit modul.");
    } finally {
      setBusyAction(null);
    }
  };

  const handleRunPhaseTests = async () => {
    setBusyAction("tests");
    setError(null);
    setFeedback(null);
    try {
      const res = await apiFetch<{
        testResult: { passed: number; failed: number; skipped: number };
        registry: RegistryPayload;
      }>("/api/v1/dev-center/run-tests", {
        method: "POST",
      });
      setData(res.registry);
      setFeedback(
        `Vitest real execution selesai: ${res.testResult.passed} passed, ${res.testResult.failed} failed, ${res.testResult.skipped} skipped.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menjalankan Vitest suite.");
    } finally {
      setBusyAction(null);
    }
  };

  const handleGenerateReport = async (phaseParam?: string) => {
    setBusyAction("report");
    setError(null);
    try {
      const qs =
        phaseParam && phaseParam !== "ALL"
          ? `?phase=${encodeURIComponent(phaseParam)}`
          : "";
      const res = await apiFetch<{ report: SectionMReport }>(
        `/api/v1/dev-center/report${qs}`
      );
      setReport(res.report);
      setActiveTab("console");
      setFeedback(`Development Report (Section M) untuk ${res.report.phase} berhasil dibuat.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal membuat laporan perkembangan.");
    } finally {
      setBusyAction(null);
    }
  };

  const handleExecuteCommand = async (cmdOverride?: string) => {
    const cmd = (cmdOverride ?? commandInput).trim();
    if (!cmd) return;
    setBusyAction("command");
    setError(null);
    try {
      const res = await apiFetch<{
        command: string;
        summary: string;
        report?: SectionMReport;
        data?: RegistryPayload;
        incompleteModules?: unknown[];
        blockedModules?: unknown[];
      }>("/api/v1/dev-center/command", {
        method: "POST",
        body: JSON.stringify({ command: cmd }),
      });
      if (res.data) setData(res.data);
      if (res.report) setReport(res.report);
      setCommandOutput(JSON.stringify(res, null, 2));
      setFeedback(res.summary);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengeksekusi perintah.");
    } finally {
      setBusyAction(null);
    }
  };

  const owners = useMemo(() => {
    if (!data) return [];
    return Array.from(new Set(data.modules.map((m) => m.assignedOwner)));
  }, [data]);

  const filteredModules = useMemo(() => {
    if (!data) return [];
    return data.modules.filter((m) => {
      if (phaseFilter !== "ALL" && String(m.phaseId) !== phaseFilter) return false;
      if (statusFilter !== "ALL" && m.implementationStatus !== statusFilter) return false;
      if (priorityFilter !== "ALL" && m.priority !== priorityFilter) return false;
      if (ownerFilter !== "ALL" && m.assignedOwner !== ownerFilter) return false;
      const pct = Number(m.completionPercentage);
      if (completionBand === "0" && pct > 0) return false;
      if (completionBand === "1-99" && (pct <= 0 || pct >= 99.9)) return false;
      if (completionBand === "100" && pct < 99.9) return false;
      if (onlyMissingFilter && m.implementationStatus === "COMPLETED") return false;
      if (onlyFailedTestsFilter && (m.testSummary?.failed ?? 0) === 0) return false;
      if (searchQuery.trim() !== "") {
        const q = searchQuery.toLowerCase();
        const hay = `${m.moduleId} ${m.phaseName} ${m.moduleName} ${m.moduleDescription}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    data,
    phaseFilter,
    statusFilter,
    priorityFilter,
    ownerFilter,
    completionBand,
    onlyMissingFilter,
    onlyFailedTestsFilter,
    searchQuery,
  ]);

  const selectedModule = useMemo(
    () => data?.modules.find((m) => m.moduleId === selectedModuleId) ?? null,
    [data, selectedModuleId]
  );

  const selectedModuleSubs = useMemo(
    () => data?.submodules.filter((s) => s.moduleId === selectedModuleId) ?? [],
    [data, selectedModuleId]
  );

  const selectedModuleLogs = useMemo(
    () =>
      data?.auditLogs.filter(
        (l) => l.moduleId === selectedModuleId || l.moduleId === null
      ) ?? [],
    [data, selectedModuleId]
  );

  const phaseProgressOption = useMemo<echarts.EChartsCoreOption | null>(() => {
    if (!data?.modules?.length) return null;
    const byPhase = new Map<number, { name: string; total: number; count: number }>();
    for (const m of data.modules) {
      const prev = byPhase.get(m.phaseId) ?? { name: `Phase ${m.phaseId}`, total: 0, count: 0 };
      prev.total += Number(m.completionPercentage) || 0;
      prev.count += 1;
      byPhase.set(m.phaseId, prev);
    }
    const entries = Array.from(byPhase.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([phaseId, v]) => ({
        phaseId,
        label: v.name,
        avg: Number((v.total / Math.max(1, v.count)).toFixed(1)),
      }));
    return {
      ...TERMINAL_CHART_BASE,
      tooltip: {
        ...TERMINAL_CHART_BASE.tooltip,
        trigger: "axis",
        axisPointer: { type: "shadow" },
        valueFormatter: (v: unknown) => (typeof v === "number" ? `${v}% selesai` : "—"),
      },
      grid: { top: 16, left: 16, right: 28, bottom: 26, containLabel: true },
      xAxis: {
        type: "category",
        data: entries.map((e) => e.label),
        axisLine: { lineStyle: { color: "#D6D1C7" } },
        axisLabel: { color: "#59554E", fontSize: 10 },
      },
      yAxis: {
        type: "value",
        min: 0,
        max: 100,
        name: "%",
        nameTextStyle: { color: "#59554E", fontSize: 10 },
        splitLine: { lineStyle: { color: "#D6D1C7", type: "dashed" } },
        axisLabel: { color: "#59554E", fontSize: 10 },
      },
      series: [
        {
          name: "Progres Rata-rata",
          type: "bar",
          barMaxWidth: 28,
          data: entries.map((e) => ({
            value: e.avg,
            phaseId: e.phaseId,
            itemStyle: {
              color:
                String(e.phaseId) === phaseFilter
                  ? "#121212"
                  : e.avg >= 95
                  ? "#006BA2"
                  : e.avg >= 50
                  ? "#E3120B"
                  : "#B45309",
              borderRadius: [3, 3, 0, 0],
            },
          })),
          label: {
            show: true,
            position: "top",
            formatter: "{c}%",
            color: "#121212",
            fontSize: 10,
            fontFamily: "IBM Plex Mono",
          },
        },
      ],
    };
  }, [data, phaseFilter]);

  const layerReadinessOption = useMemo<echarts.EChartsCoreOption | null>(() => {
    if (!data?.modules?.length) return null;
    const layers = [
      { key: "dbStatus" as const, label: "DB" },
      { key: "backendStatus" as const, label: "Backend" },
      { key: "apiStatus" as const, label: "API" },
      { key: "frontendStatus" as const, label: "UI" },
      { key: "integrationStatus" as const, label: "Integration" },
      { key: "testingStatus" as const, label: "Testing" },
    ];
    const countStatus = (key: (typeof layers)[number]["key"], target: string[]) =>
      data.modules.filter((m) => target.includes(m[key])).length;

    return {
      ...TERMINAL_CHART_BASE,
      legend: { top: 0, textStyle: { color: "#4A4640", fontSize: 11 } },
      tooltip: {
        ...TERMINAL_CHART_BASE.tooltip,
        trigger: "axis",
        axisPointer: { type: "shadow" },
      },
      grid: { top: 34, left: 16, right: 20, bottom: 24, containLabel: true },
      xAxis: {
        type: "category",
        data: layers.map((l) => l.label),
        axisLine: { lineStyle: { color: "#D6D1C7" } },
        axisLabel: { color: "#59554E", fontSize: 11 },
      },
      yAxis: {
        type: "value",
        splitLine: { lineStyle: { color: "#D6D1C7", type: "dashed" } },
        axisLabel: { color: "#59554E", fontSize: 10 },
      },
      series: [
        {
          name: "Completed",
          type: "bar",
          stack: "layer",
          barMaxWidth: 34,
          itemStyle: { color: "#006BA2" },
          data: layers.map((l) => countStatus(l.key, ["COMPLETED", "PASSED"])),
        },
        {
          name: "In Progress / Partial",
          type: "bar",
          stack: "layer",
          barMaxWidth: 34,
          itemStyle: { color: "#B45309" },
          data: layers.map((l) => countStatus(l.key, ["IN_PROGRESS", "PARTIAL", "NEEDS_REVIEW"])),
        },
        {
          name: "Blocked / Not Started",
          type: "bar",
          stack: "layer",
          barMaxWidth: 34,
          itemStyle: { color: "#E3120B" },
          data: layers.map((l) => countStatus(l.key, ["BLOCKED", "FAILED", "NOT_STARTED"])),
        },
      ],
    };
  }, [data]);

  if (loading && !data) {
    return <LoadingSkeleton rows={8} />;
  }

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Development Center & Dynamic Module Registry"
        subtitle="Pusat governance fase 0–10 berbasis evidence nyata · DB 15% + API 20% + Logic 20% + UI 15% + Integration 15% + Testing 15%"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={handleReconcile}
              className="inline-flex items-center gap-1.5 rounded-md btn-red-gradient px-3 py-1.5 text-xs font-medium disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${busyAction === "reconcile" ? "animate-spin" : ""}`} />
              Refresh Module Status
            </button>
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() => handleRunModuleAudit(selectedModuleId ?? filteredModules[0]?.moduleId ?? "PH0-AUDIT")}
              className="inline-flex items-center gap-1.5 rounded-[2px] border border-[#D6D1C7] bg-[#FFFFFF] px-3 py-1.5 text-xs font-medium text-[#121212] hover:bg-[#FAF8F4] disabled:opacity-50"
            >
              <ShieldCheck className="h-3.5 w-3.5 text-[#006BA2]" />
              Run Module Audit
            </button>
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={handleRunPhaseTests}
              className="inline-flex items-center gap-1.5 rounded-[2px] border border-[#D6D1C7] bg-[#FFFFFF] px-3 py-1.5 text-xs font-medium text-[#121212] hover:bg-[#FAF8F4] disabled:opacity-50"
            >
              <FlaskConical className="h-3.5 w-3.5 text-[#B45309]" />
              {busyAction === "tests" ? "Running Vitest..." : "Run Phase Tests"}
            </button>
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() => handleGenerateReport(phaseFilter)}
              className="inline-flex items-center gap-1.5 rounded-[2px] border border-[#D6D1C7] bg-[#FFFFFF] px-3 py-1.5 text-xs font-medium text-[#121212] hover:bg-[#FAF8F4] disabled:opacity-50"
            >
              <FileText className="h-3.5 w-3.5 text-[#E3120B]" />
              Generate Development Report
            </button>
          </div>
        }
      />

      {error && <ErrorState message={error} onRetry={loadRegistry} />}
      {feedback && (
        <div className="glass-bento glass-bento-info px-4 py-3 text-xs text-[#006BA2]">
          {feedback}
        </div>
      )}

      {/* Executive Summary KPI Grid (Section H Items 1–15) */}
      {data && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <KpiCard
            title="Total Phases"
            value={String(data.summary.totalPhases)}
            meta={["Phase 0 s/d 10", `${data.summary.totalModules} Modul`]}
          />
          <KpiCard
            title="Overall Progress"
            value={`${data.summary.overallProgress.toFixed(1)}%`}
            deltaText={`${data.summary.totalSubmodules} Submodul`}
            deltaTone={data.summary.overallProgress >= 80 ? "positive" : "warning"}
            meta={["Weighted Formula"]}
          />
          <KpiCard
            title="Completed"
            value={String(data.summary.completedModules)}
            deltaText={`of ${data.summary.totalModules}`}
            deltaTone="positive"
            meta={[`In Progress: ${data.summary.inProgressModules}`]}
          />
          <KpiCard
            title="Partial"
            value={String(data.summary.partialModules)}
            deltaText="Gap teridentifikasi"
            deltaTone={data.summary.partialModules > 0 ? "warning" : "positive"}
            meta={[`Not Started: ${data.summary.notStartedModules}`]}
          />
          <KpiCard
            title="Blocked / Review"
            value={`${data.summary.blockedModules} / ${data.summary.needsReviewModules}`}
            deltaTone={data.summary.blockedModules > 0 ? "negative" : "neutral"}
            meta={["Dependency & Gate"]}
          />
          <KpiCard
            title="Tests & Criteria"
            value={`${data.summary.failedTestsCount} Failed`}
            deltaText={`${data.summary.pendingCriteriaCount} Criteria Open`}
            deltaTone={data.summary.failedTestsCount > 0 ? "negative" : "warning"}
            meta={["Acceptance Tracker"]}
          />
        </div>
      )}

      {data && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <ChartContainer
              title="Progres Penyelesaian per Fase (Klik Batang untuk Filter)"
              subtitle={
                phaseFilter === "ALL"
                  ? "Rata-rata completion percentage seluruh modul pada Phase 0–10"
                  : `Filter aktif: Phase ${phaseFilter} — klik batang yang sama atau tombol reset`
              }
              option={phaseProgressOption}
              height={250}
              onChartClick={(params) => {
                const pid = params?.data?.phaseId;
                if (pid !== undefined && pid !== null) {
                  setPhaseFilter((prev) => (prev === String(pid) ? "ALL" : String(pid)));
                }
              }}
              rightSlot={
                phaseFilter !== "ALL" ? (
                  <button
                    type="button"
                    onClick={() => setPhaseFilter("ALL")}
                    className="rounded border border-[#D6D1C7] bg-white/80 px-2 py-1 text-[11px] font-medium text-[#59554E] hover:border-[#E3120B] hover:text-[#E3120B]"
                  >
                    Reset Fase
                  </button>
                ) : undefined
              }
            />
          </div>
          <div className="lg:col-span-5">
            <ChartContainer
              title="Kesiapan Arsitektur per Layer"
              subtitle="Jumlah modul Completed vs Partial vs Blocked/Not Started"
              option={layerReadinessOption}
              height={250}
            />
          </div>
        </div>
      )}

      {/* Filter & Quick Audit Toggles (Section H + J) */}
      <div className="glass-bento p-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative min-w-[200px] flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-[#59554E]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari module ID, nama phase, atau fitur..."
              className="w-full rounded border border-[#D6D1C7] bg-[#F4F1EA] py-1.5 pl-8 pr-3 text-xs text-[#121212] placeholder-[#59554E] outline-none focus:border-[#E3120B]"
            />
          </div>

          <select
            value={phaseFilter}
            onChange={(e) => setPhaseFilter(e.target.value)}
            aria-label="Filter by Phase"
            className="rounded border border-[#D6D1C7] bg-[#F4F1EA] px-2.5 py-1.5 text-xs text-[#121212]"
          >
            <option value="ALL">All Phases (0–10)</option>
            {Array.from({ length: 11 }, (_, i) => (
              <option key={i} value={String(i)}>
                Phase {i}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by Status"
            className="rounded border border-[#D6D1C7] bg-[#F4F1EA] px-2.5 py-1.5 text-xs text-[#121212]"
          >
            <option value="ALL">All Statuses</option>
            <option value="COMPLETED">COMPLETED</option>
            <option value="PARTIAL">PARTIAL</option>
            <option value="IN_PROGRESS">IN_PROGRESS</option>
            <option value="NOT_STARTED">NOT_STARTED</option>
            <option value="BLOCKED">BLOCKED</option>
            <option value="NEEDS_REVIEW">NEEDS_REVIEW</option>
          </select>

          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            aria-label="Filter by Priority"
            className="rounded border border-[#D6D1C7] bg-[#F4F1EA] px-2.5 py-1.5 text-xs text-[#121212]"
          >
            <option value="ALL">All Priorities</option>
            <option value="critical">Critical</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
          </select>

          <select
            value={ownerFilter}
            onChange={(e) => setOwnerFilter(e.target.value)}
            aria-label="Filter by Owner"
            className="rounded border border-[#D6D1C7] bg-[#F4F1EA] px-2.5 py-1.5 text-xs text-[#121212]"
          >
            <option value="ALL">All Owners</option>
            {owners.map((ow) => (
              <option key={ow} value={ow}>
                {ow}
              </option>
            ))}
          </select>

          <select
            value={completionBand}
            onChange={(e) => setCompletionBand(e.target.value)}
            aria-label="Filter by Completion"
            className="rounded border border-[#D6D1C7] bg-[#F4F1EA] px-2.5 py-1.5 text-xs text-[#121212]"
          >
            <option value="ALL">All Progress %</option>
            <option value="100">100% Complete</option>
            <option value="1-99">1–99% Partial</option>
            <option value="0">0% Not Started</option>
          </select>

          <button
            type="button"
            onClick={() => setOnlyMissingFilter((v) => !v)}
            className={`rounded border px-2.5 py-1.5 text-xs font-medium transition-colors ${
              onlyMissingFilter
                ? "border-[#B45309] bg-[#F7F5F0] text-[#B45309]"
                : "border-[#D6D1C7] bg-[#F4F1EA] text-[#59554E] hover:text-[#121212]"
            }`}
          >
            View Missing Features
          </button>

          <button
            type="button"
            onClick={() => setOnlyFailedTestsFilter((v) => !v)}
            className={`rounded border px-2.5 py-1.5 text-xs font-medium transition-colors ${
              onlyFailedTestsFilter
                ? "border-[#B91C1C] bg-[#F7F5F0] text-[#B91C1C]"
                : "border-[#D6D1C7] bg-[#F4F1EA] text-[#59554E] hover:text-[#121212]"
            }`}
          >
            View Failed Tests
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="mt-4 flex flex-wrap gap-2 border-t border-[#D6D1C7] pt-3">
          {(
            [
              { id: "overview", label: "Executive Progress & Module Cards" },
              { id: "timeline", label: "Phase Timeline & Dependency Map" },
              { id: "table", label: "Module Table & Acceptance Tracker" },
              { id: "console", label: "Audit Log, Commands & Section M Report" },
            ] as Array<{ id: DevCenterTab; label: string }>
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`rounded px-3 py-1.5 text-xs font-medium transition-colors ${
                activeTab === t.id
                  ? "btn-red-gradient"
                  : "bg-[#F4F1EA] text-[#59554E] hover:text-[#121212]"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* TAB 1: Executive Progress & Module Cards */}
      {activeTab === "overview" && data && (
        <div key="dc-overview" className="anim-view-enter space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {filteredModules.map((mod) => {
              const pct = Number(mod.completionPercentage);
              const subCount = data.submodules.filter((s) => s.moduleId === mod.moduleId).length;
              const unmetCount = (mod.blockingIssues ?? []).length;
              return (
                <div
                  key={mod.moduleId}
                  onClick={() => setSelectedModuleId(mod.moduleId)}
                  className="cursor-pointer glass-bento p-4 transition-colors hover:border-[#E3120B]/70 hover:bg-[#FAF8F4]"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#59554E]">
                        <span className="font-mono-tabular font-semibold text-[#E3120B]">
                          {mod.moduleId}
                        </span>
                        <span>·</span>
                        <span>{mod.phaseName}</span>
                        <span>·</span>
                        <span className="capitalize">{mod.priority}</span>
                      </div>
                      <h3 className="mt-1 text-sm font-semibold text-[#121212]">
                        {mod.moduleName}
                      </h3>
                    </div>
                    <div className="text-right">
                      <div className={`font-mono-tabular text-xs font-semibold ${statusTextColor(mod.implementationStatus)}`}>
                        {mod.implementationStatus}
                      </div>
                      <div className="font-mono-tabular mt-0.5 text-base font-bold text-[#121212]">
                        {pct.toFixed(1)}%
                      </div>
                    </div>
                  </div>

                  <p className="mt-2 line-clamp-2 text-xs text-[#59554E]">
                    {mod.moduleDescription}
                  </p>

                  {/* Progress Bar */}
                  <div className="mt-3 h-1.5 w-full overflow-hidden rounded bg-[#F4F1EA]">
                    <div
                      className={`h-full transition-all duration-700 ease-out ${
                        mod.implementationStatus === "COMPLETED"
                          ? "bg-[#006BA2]"
                          : mod.implementationStatus === "BLOCKED"
                          ? "bg-[#B91C1C]"
                          : "bg-gradient-to-r from-[#E3120B] to-[#9E0B06]"
                      }`}
                      style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
                    />
                  </div>

                  {/* 6-Layer Status Strip */}
                  <div className="mt-3 grid grid-cols-3 gap-1.5 border-t border-[#D6D1C7]/70 pt-2.5 text-[11px] sm:grid-cols-6">
                    <div>
                      <span className="text-[#59554E]">DB: </span>
                      <span className={statusTextColor(mod.dbStatus)}>{mod.dbStatus}</span>
                    </div>
                    <div>
                      <span className="text-[#59554E]">API: </span>
                      <span className={statusTextColor(mod.apiStatus)}>{mod.apiStatus}</span>
                    </div>
                    <div>
                      <span className="text-[#59554E]">Logic: </span>
                      <span className={statusTextColor(mod.businessLogicStatus)}>{mod.businessLogicStatus}</span>
                    </div>
                    <div>
                      <span className="text-[#59554E]">UI: </span>
                      <span className={statusTextColor(mod.frontendStatus)}>{mod.frontendStatus}</span>
                    </div>
                    <div>
                      <span className="text-[#59554E]">Int: </span>
                      <span className={statusTextColor(mod.integrationStatus)}>{mod.integrationStatus}</span>
                    </div>
                    <div>
                      <span className="text-[#59554E]">Test: </span>
                      <span className={statusTextColor(mod.testingStatus)}>{mod.testingStatus}</span>
                    </div>
                  </div>

                  <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#59554E]">
                    <span>
                      Owner: {mod.assignedOwner} · {subCount} Submodul
                    </span>
                    <span className={unmetCount > 0 ? "text-[#B45309]" : "text-[#006BA2]"}>
                      {unmetCount > 0 ? `${unmetCount} gap/blocker` : "Seluruh kriteria terpenuhi"}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 2: Phase Timeline & Dependency Map */}
      {activeTab === "timeline" && data && (
        <div key="dc-timeline" className="anim-view-enter grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="glass-bento p-5">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-[#121212]">
              <Clock className="h-4 w-4 text-[#E3120B]" />
              Phase Completion Timeline (Phase 0 – Phase 10)
            </h3>
            <div className="mt-4 space-y-3">
              {data.modules.map((m) => {
                const pct = Number(m.completionPercentage);
                return (
                  <button
                    key={m.moduleId}
                    type="button"
                    onClick={() => setSelectedModuleId(m.moduleId)}
                    className="w-full rounded border border-[#D6D1C7] bg-[#F4F1EA] p-3 text-left hover:border-[#E3120B]/60"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-[#121212]">{m.phaseName}</span>
                      <span className={`font-mono-tabular font-semibold ${statusTextColor(m.implementationStatus)}`}>
                        {m.implementationStatus} · {pct.toFixed(1)}%
                      </span>
                    </div>
                    <div className="mt-2 h-1.5 w-full rounded bg-[#FFFFFF]">
                      <div
                        className={`h-full rounded ${
                          m.implementationStatus === "COMPLETED" ? "bg-[#006BA2]" : "bg-gradient-to-r from-[#E3120B] to-[#9E0B06]"
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="glass-bento p-5">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-[#121212]">
              <GitBranch className="h-4 w-4 text-[#006BA2]" />
              Dependency Graph & Readiness Gate
            </h3>
            <div className="mt-4 space-y-3">
              {data.modules.map((m) => {
                const deps = m.dependencies ?? [];
                const depDetails = deps.map((dId) => {
                  const target = data.modules.find((x) => x.moduleId === dId);
                  return {
                    id: dId,
                    status: target?.implementationStatus ?? "UNKNOWN",
                  };
                });
                return (
                  <div
                    key={m.moduleId}
                    className="rounded border border-[#D6D1C7] bg-[#F4F1EA] p-3 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono-tabular font-semibold text-[#121212]">
                        {m.moduleId}
                      </span>
                      <span className={statusTextColor(m.implementationStatus)}>
                        {m.implementationStatus}
                      </span>
                    </div>
                    <div className="mt-1.5 text-[11px] text-[#59554E]">
                      {depDetails.length === 0 ? (
                        <span>Root Phase (tanpa upstream dependency)</span>
                      ) : (
                        <div className="flex flex-wrap gap-2">
                          <span>Depends on:</span>
                          {depDetails.map((d) => (
                            <span
                              key={d.id}
                              className={`font-mono-tabular ${statusTextColor(d.status)}`}
                            >
                              {d.id} ({d.status})
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: Module Table & Acceptance Criteria Tracker */}
      {activeTab === "table" && data && (
        <div key="dc-table" className="anim-view-enter space-y-6">
          <div className="overflow-x-auto glass-bento">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#D6D1C7] bg-[#F4F1EA] text-[#59554E]">
                <tr>
                  <th className="px-4 py-3 font-medium">Module ID</th>
                  <th className="px-4 py-3 font-medium">Phase</th>
                  <th className="px-4 py-3 font-medium">Module Name</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 text-right font-medium">Progress %</th>
                  <th className="px-4 py-3 font-medium">Acceptance</th>
                  <th className="px-4 py-3 font-medium">Tests (P/F/NR)</th>
                  <th className="px-4 py-3 font-medium">Owner</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D6D1C7]/60">
                {filteredModules.map((m) => {
                  const metCount = (m.acceptanceCriteria ?? []).filter((c) => c.met).length;
                  const totalCrit = (m.acceptanceCriteria ?? []).length;
                  return (
                    <tr
                      key={m.moduleId}
                      onClick={() => setSelectedModuleId(m.moduleId)}
                      className="cursor-pointer hover:bg-[#FAF8F4]"
                    >
                      <td className="font-mono-tabular px-4 py-3 font-semibold text-[#E3120B]">
                        {m.moduleId}
                      </td>
                      <td className="font-mono-tabular px-4 py-3 text-[#59554E]">
                        Phase {m.phaseId}
                      </td>
                      <td className="px-4 py-3 font-medium text-[#121212]">{m.moduleName}</td>
                      <td className={`font-mono-tabular px-4 py-3 font-semibold ${statusTextColor(m.implementationStatus)}`}>
                        {m.implementationStatus}
                      </td>
                      <td className="font-mono-tabular px-4 py-3 text-right text-[#121212]">
                        {Number(m.completionPercentage).toFixed(1)}%
                      </td>
                      <td className="font-mono-tabular px-4 py-3 text-[#59554E]">
                        {metCount}/{totalCrit}
                      </td>
                      <td className="font-mono-tabular px-4 py-3 text-[#59554E]">
                        {m.testSummary?.passed ?? 0}/{m.testSummary?.failed ?? 0}/{m.testSummary?.notRun ?? 0}
                      </td>
                      <td className="px-4 py-3 text-[#59554E]">{m.assignedOwner}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Acceptance Criteria & Failed Test Monitor */}
          <div className="glass-bento p-5">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-[#121212]">
              <ClipboardList className="h-4 w-4 text-[#B45309]" />
              Pending Acceptance Criteria & Missing Components Monitor
            </h3>
            <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
              {filteredModules
                .filter((m) => (m.blockingIssues ?? []).length > 0)
                .map((m) => (
                  <div
                    key={m.moduleId}
                    className="rounded border border-[#D6D1C7] bg-[#F4F1EA] p-3 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono-tabular font-semibold text-[#B45309]">
                        {m.moduleId}
                      </span>
                      <button
                        type="button"
                        onClick={() => setSelectedModuleId(m.moduleId)}
                        className="text-[11px] text-[#E3120B] hover:underline"
                      >
                        Detail
                      </button>
                    </div>
                    <ul className="mt-2 list-disc space-y-1 pl-4 text-[11px] text-[#59554E]">
                      {(m.blockingIssues ?? []).map((issue, idx) => (
                        <li key={idx}>{issue}</li>
                      ))}
                    </ul>
                  </div>
                ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: Audit Log, Execution Commands & Section M Report */}
      {activeTab === "console" && data && (
        <div key="dc-console" className="anim-view-enter space-y-6">
          <div className="glass-bento p-5">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-[#121212]">
              <Terminal className="h-4 w-4 text-[#E3120B]" />
              Governance Execution Command Console (Section O)
            </h3>
            <div className="mt-3 flex flex-wrap gap-2">
              {QUICK_COMMANDS.map((cmd) => (
                <button
                  key={cmd}
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() => {
                    setCommandInput(cmd);
                    handleExecuteCommand(cmd);
                  }}
                  className="font-mono-tabular rounded border border-[#D6D1C7] bg-[#F4F1EA] px-2.5 py-1 text-[11px] text-[#59554E] hover:border-[#E3120B] hover:text-[#121212]"
                >
                  {cmd}
                </button>
              ))}
            </div>
            <div className="mt-3 flex gap-2">
              <input
                type="text"
                value={commandInput}
                onChange={(e) => setCommandInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleExecuteCommand();
                }}
                placeholder="Ketik perintah (misal: AUDIT PHASE 0, CHECK INCOMPLETE, NEXT PHASE)..."
                className="font-mono-tabular flex-1 rounded border border-[#D6D1C7] bg-[#F4F1EA] px-3 py-2 text-xs text-[#121212] outline-none focus:border-[#E3120B]"
              />
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() => handleExecuteCommand()}
                className="inline-flex items-center gap-1.5 rounded-md btn-red-gradient px-4 py-2 text-xs font-medium disabled:opacity-50"
              >
                <Play className="h-3.5 w-3.5" />
                Execute
              </button>
            </div>
            {commandOutput && (
              <pre className="font-mono-tabular mt-4 max-h-64 overflow-auto rounded border border-[#D6D1C7] bg-[#F4F1EA] p-3 text-[11px] text-[#006BA2]">
                {commandOutput}
              </pre>
            )}
          </div>

          {report && (
            <div className="glass-bento p-5">
              <div className="flex items-center justify-between border-b border-[#D6D1C7] pb-3">
                <h3 className="text-sm font-semibold text-[#121212]">
                  Section M Development Report — {report.phase}
                </h3>
                <span className="font-mono-tabular text-[11px] text-[#59554E]">
                  {new Date(report.generatedAt).toLocaleString()}
                </span>
              </div>
              <div className="mt-4 grid grid-cols-1 gap-4 text-xs md:grid-cols-2">
                <div>
                  <div className="font-semibold text-[#006BA2]">
                    COMPLETED ({report.completed.length})
                  </div>
                  <div className="font-mono-tabular mt-1 text-[#59554E]">
                    {report.completed.length > 0 ? report.completed.join(", ") : "Belum ada"}
                  </div>
                </div>
                <div>
                  <div className="font-semibold text-[#B45309]">
                    PARTIAL ({report.partial.length})
                  </div>
                  <ul className="mt-1 space-y-1 text-[#59554E]">
                    {report.partial.map((p) => (
                      <li key={p.moduleId} className="font-mono-tabular">
                        {p.moduleId} ({p.completionPct.toFixed(1)}%) — {p.blockingIssues[0] ?? ""}
                      </li>
                    ))}
                  </ul>
                </div>
                <div>
                  <div className="font-semibold text-[#121212]">
                    DATABASE / API / FRONTEND
                  </div>
                  <div className="mt-1 text-[#59554E]">
                    {report.database.tablesCount} PostgreSQL Tables · {report.api.endpointsCount} API Endpoints · {report.frontend.componentsCount} Frontend Views
                  </div>
                </div>
                <div>
                  <div className="font-semibold text-[#121212]">TESTING & SECURITY</div>
                  <div className="mt-1 text-[#59554E]">
                    Passed: {report.testing.passed} · Failed: {report.testing.failed} · Not Run: {report.testing.notRun}
                  </div>
                  <div className="mt-1 text-[#006BA2]">{report.security}</div>
                </div>
              </div>
              <div className="mt-4 border-t border-[#D6D1C7] pt-3 text-xs">
                <span className="font-semibold text-[#E3120B]">NEXT ACTION: </span>
                <span className="text-[#121212]">{report.nextAction}</span>
              </div>
            </div>
          )}

          {/* Development Activity / Audit Log */}
          <div className="glass-bento p-5">
            <h3 className="text-sm font-semibold text-[#121212]">
              Latest Development Activity & Reconciliation Audit Logs
            </h3>
            <div className="mt-3 space-y-2">
              {data.auditLogs.map((log) => (
                <div
                  key={log.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded border border-[#D6D1C7]/70 bg-[#F4F1EA] px-3 py-2 text-xs"
                >
                  <div>
                    <span className="font-mono-tabular font-semibold text-[#E3120B]">
                      {log.eventType}
                    </span>
                    {log.moduleId && (
                      <span className="font-mono-tabular ml-2 text-[#121212]">
                        {log.moduleId}
                      </span>
                    )}
                    <div className="mt-0.5 text-[11px] text-[#59554E]">
                      {log.evidenceSummary}
                    </div>
                  </div>
                  <div className="text-right text-[11px] text-[#59554E]">
                    <div className={statusTextColor(log.newStatus ?? "")}>
                      {log.previousStatus ? `${log.previousStatus} → ${log.newStatus}` : log.newStatus}
                    </div>
                    <div className="font-mono-tabular">
                      {new Date(log.createdAt).toLocaleString()}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* SUBMODULE DETAIL DRAWER (Section I — All 15 Required Sections) */}
      {selectedModule && (
        <div className="fixed inset-0 z-50 flex justify-end bg-[#121212]/40">
          <div className="h-full w-full max-w-3xl overflow-y-auto border-l border-[#D6D1C7] bg-[#F4F1EA] p-6">
            <div className="flex items-start justify-between gap-4 border-b border-[#D6D1C7] pb-4">
              <div>
                <div className="font-mono-tabular text-xs font-semibold text-[#E3120B]">
                  {selectedModule.moduleId} · {selectedModule.phaseName}
                </div>
                <h2 className="mt-1 text-lg font-bold text-[#121212]">
                  {selectedModule.moduleName}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedModuleId(null)}
                className="rounded border border-[#D6D1C7] p-1.5 text-[#59554E] hover:text-[#121212]"
                aria-label="Close module detail"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 space-y-5 text-xs">
              {/* 1. Module Overview */}
              <div className="grid grid-cols-2 gap-3 glass-bento p-4 sm:grid-cols-4">
                <div>
                  <div className="text-[#59554E]">1. Status</div>
                  <div className={`font-mono-tabular mt-1 font-bold ${statusTextColor(selectedModule.implementationStatus)}`}>
                    {selectedModule.implementationStatus}
                  </div>
                </div>
                <div>
                  <div className="text-[#59554E]">Completion</div>
                  <div className="font-mono-tabular mt-1 font-bold text-[#121212]">
                    {Number(selectedModule.completionPercentage).toFixed(2)}%
                  </div>
                </div>
                <div>
                  <div className="text-[#59554E]">Priority</div>
                  <div className="mt-1 font-medium capitalize text-[#121212]">
                    {selectedModule.priority}
                  </div>
                </div>
                <div>
                  <div className="text-[#59554E]">Owner</div>
                  <div className="mt-1 font-medium text-[#121212]">
                    {selectedModule.assignedOwner}
                  </div>
                </div>
              </div>

              {/* 2. Module Description */}
              <div className="glass-bento p-4">
                <div className="font-semibold text-[#121212]">2. Module Description</div>
                <p className="mt-1.5 leading-relaxed text-[#59554E]">
                  {selectedModule.moduleDescription}
                </p>
              </div>

              {/* 3. Feature List */}
              <div className="glass-bento p-4">
                <div className="font-semibold text-[#121212]">3. Feature List</div>
                <ul className="mt-2 list-disc space-y-1 pl-4 text-[#59554E]">
                  {(selectedModule.featureList ?? []).map((f, i) => (
                    <li key={i}>{f}</li>
                  ))}
                </ul>
              </div>

              {/* 4. Submodule List */}
              <div className="glass-bento p-4">
                <div className="font-semibold text-[#121212]">
                  4. Submodule List ({selectedModuleSubs.length})
                </div>
                <div className="mt-3 space-y-2.5">
                  {selectedModuleSubs.map((sub) => (
                    <div
                      key={sub.submoduleCode}
                      className="rounded border border-[#D6D1C7] bg-[#F4F1EA] p-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono-tabular font-semibold text-[#121212]">
                          {sub.submoduleCode} · {sub.name}
                        </span>
                        <span className={`font-mono-tabular font-semibold ${statusTextColor(sub.status)}`}>
                          {sub.status} ({Number(sub.completionPercentage).toFixed(0)}%)
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] text-[#59554E]">{sub.description}</p>
                      {(sub.missingItems ?? []).length > 0 && (
                        <div className="mt-2 text-[11px] text-[#B45309]">
                          Missing: {(sub.missingItems ?? []).join(" · ")}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* 5–9. Architecture Mapping */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="glass-bento p-4">
                  <div className="font-semibold text-[#121212]">
                    5. Database Tables ({selectedModule.dbStatus})
                  </div>
                  <div className="font-mono-tabular mt-1.5 text-[11px] text-[#59554E]">
                    {(selectedModule.dbTables ?? []).join(", ") || "None"}
                  </div>
                </div>
                <div className="glass-bento p-4">
                  <div className="font-semibold text-[#121212]">
                    6. API Endpoints ({selectedModule.apiStatus})
                  </div>
                  <div className="font-mono-tabular mt-1.5 text-[11px] text-[#59554E]">
                    {(selectedModule.apiEndpoints ?? []).join(", ") || "None"}
                  </div>
                </div>
                <div className="glass-bento p-4">
                  <div className="font-semibold text-[#121212]">
                    7. Frontend Components ({selectedModule.frontendStatus})
                  </div>
                  <div className="font-mono-tabular mt-1.5 text-[11px] text-[#59554E]">
                    {(selectedModule.frontendComponents ?? []).join(", ") || "None"}
                  </div>
                </div>
                <div className="glass-bento p-4">
                  <div className="font-semibold text-[#121212]">
                    8. Business Logic ({selectedModule.businessLogicStatus})
                  </div>
                  <div className="font-mono-tabular mt-1.5 text-[11px] text-[#59554E]">
                    {(selectedModule.businessLogicFiles ?? []).join(", ") || "Pending"}
                  </div>
                </div>
              </div>

              <div className="glass-bento p-4">
                <div className="font-semibold text-[#121212]">
                  9. Integration Mapping ({selectedModule.integrationStatus})
                </div>
                <div className="mt-1.5 text-[11px] text-[#59554E]">
                  Seluruh submodul wajib berstatus COMPLETED dan terhubung ke database PostgreSQL, Express API, dan RBAC middleware.
                </div>
              </div>

              {/* 10 & 11. Testing Results & Acceptance Criteria */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="glass-bento p-4">
                  <div className="font-semibold text-[#121212]">
                    10. Testing Results ({selectedModule.testingStatus})
                  </div>
                  <div className="font-mono-tabular mt-2 space-y-1 text-[11px] text-[#59554E]">
                    <div>Passed: {selectedModule.testSummary?.passed ?? 0}</div>
                    <div>Failed: {selectedModule.testSummary?.failed ?? 0}</div>
                    <div>Skipped: {selectedModule.testSummary?.skipped ?? 0}</div>
                    <div>Not Run: {selectedModule.testSummary?.notRun ?? 0}</div>
                  </div>
                </div>
                <div className="glass-bento p-4">
                  <div className="font-semibold text-[#121212]">11. Acceptance Criteria</div>
                  <ul className="mt-2 space-y-1.5">
                    {(selectedModule.acceptanceCriteria ?? []).map((ac, idx) => (
                      <li key={idx} className="flex items-center gap-2 text-[11px]">
                        {ac.met ? (
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#006BA2]" />
                        ) : (
                          <AlertCircle className="h-3.5 w-3.5 shrink-0 text-[#B45309]" />
                        )}
                        <span className={ac.met ? "text-[#121212]" : "text-[#59554E]"}>
                          {ac.criterion}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* 12–15. Dependency, Error Logs, File Paths, Development History */}
              <div className="glass-bento p-4">
                <div className="font-semibold text-[#121212]">12. Dependency</div>
                <div className="font-mono-tabular mt-1 text-[11px] text-[#59554E]">
                  {(selectedModule.dependencies ?? []).join(", ") || "Tidak ada dependency (Phase 0)"}
                </div>
              </div>

              <div className="glass-bento p-4">
                <div className="font-semibold text-[#121212]">13. Error & Blocking Logs</div>
                <div className="mt-1.5 text-[11px] text-[#B45309]">
                  {(selectedModule.blockingIssues ?? []).length > 0
                    ? (selectedModule.blockingIssues ?? []).join(" · ")
                    : "Tidak ada blocking issue."}
                </div>
              </div>

              <div className="glass-bento p-4">
                <div className="font-semibold text-[#121212]">14. Implementation File Paths</div>
                <div className="font-mono-tabular mt-1.5 text-[11px] text-[#59554E]">
                  {(selectedModule.fileReferences ?? []).join(" · ") || "Belum ada file"}
                </div>
              </div>

              <div className="glass-bento p-4">
                <div className="font-semibold text-[#121212]">15. Development History</div>
                <div className="mt-2 space-y-1.5">
                  {selectedModuleLogs.slice(0, 8).map((l) => (
                    <div key={l.id} className="text-[11px] text-[#59554E]">
                      <span className="font-mono-tabular text-[#E3120B]">{l.eventType}</span> ·{" "}
                      {l.evidenceSummary} ({new Date(l.createdAt).toLocaleString()})
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
