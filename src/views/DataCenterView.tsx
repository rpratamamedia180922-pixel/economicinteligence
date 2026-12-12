import { useEffect, useMemo, useState } from "react";
import * as echarts from "echarts";
import ExcelJS from "exceljs";
import { Download, RefreshCw } from "lucide-react";
import { ChartContainer, TERMINAL_CHART_BASE } from "../components/ChartContainer";
import { ModuleIntelligencePanel } from "../components/ModuleIntelligencePanel";
import { ErrorState, KpiCard, LoadingSkeleton, SectionHeader } from "../components/UiPrimitives";
import { apiFetch } from "../lib/apiClient";
import { formatNumber } from "../lib/formatters";
import { useAppStore } from "../store/useAppStore";

interface ObservationRow {
  id: string;
  observationDate: string;
  publicationDate?: string | null;
  vintageDate?: string | null;
  revisionNumber?: number;
  validationStatus?: string;
  value: number;
  consensusValue: number | null;
  previousValue: number | null;
  isRevised: boolean;
  qualityStatus: string;
  sourceAttribution: string;
}

interface SourceRow {
  id: string;
  code: string;
  name: string;
  providerType: string;
  jurisdiction: string;
  licenseType: string;
  refreshSchedule: string;
  status: string;
  providerStatus?: string;
  enabled?: boolean;
  dataQualityRating?: string;
  lastErrorMessage?: string | null;
  lastSyncedAt: string | null;
}

interface SyncLogRow {
  id: string;
  sourceCode: string;
  status: string;
  recordsIngested: number;
  recordsUpdated: number;
  errorMessage: string | null;
  startedAt: string;
}

interface QualityRecord {
  id: string;
  indicatorCode: string;
  indicatorName: string;
  frequency: string;
  sourceCode: string;
  completenessPct: string;
  accuracyEvidenceScore: string;
  timelinessScore: string;
  consistencyScore: string;
  validityScore: string;
  uniquenessScore: string;
  sourceReliabilityScore: string;
  overallQualityScore: string;
  missingPeriodsCount: number;
  duplicateCount: number;
  outlierCount: number;
  staleFlag: boolean;
  evaluatedAt: string;
}

interface IngestionJobRow {
  id: string;
  sourceCode: string;
  jobType: string;
  status: string;
  recordsFetched: number;
  recordsInserted: number;
  recordsUpdated: number;
  recordsRejected: number;
  errorCount: number;
  retryCount: number;
  executionLogs: string[];
  startedAt: string;
}

interface VintageRow {
  id: string;
  vintageLabel: string;
  sourceCode: string;
  capturedAt: string;
  notes: string | null;
}

interface RevisionRow {
  id: string;
  observationDate: string;
  oldValue: string;
  newValue: string;
  reason: string;
  revisedByUid: string;
  revisedAt: string;
}

interface MasterOverviewPayload {
  countries: Array<{
    countryCode: string;
    iso2Code: string;
    name: string;
    region: string;
    currencyCode: string;
    classification: string;
    timezone: string;
  }>;
  currencies: Array<{
    currencyCode: string;
    name: string;
    symbol: string;
    decimalPrecision: number;
    fxQuoteConvention: string;
  }>;
  units: Array<{
    unitCode: string;
    unitName: string;
    dimension: string;
    baseUnitCode: string;
    conversionFactorToBase: string;
  }>;
  classifications: Array<{ code: string; label: string; description: string }>;
}

type DataCenterTab = "explorer" | "quality" | "jobs_vintages" | "master_data";

function providerStatusColor(st?: string): string {
  switch (st) {
    case "connected":
      return "text-[#0ECB81]";
    case "auth_required":
    case "rate_limited":
    case "not_configured":
      return "text-[#FCD535]";
    case "error":
    case "disconnected":
      return "text-[#F6465D]";
    default:
      return "text-[#929AA5]";
  }
}

export function DataCenterView({
  mode = "data_center",
  onRefreshIndicators,
}: {
  mode?: "data_center" | "data_sources";
  onRefreshIndicators: () => Promise<void>;
}) {
  const { indicators, globalSearch } = useAppStore();
  const [activeTab, setActiveTab] = useState<DataCenterTab>("explorer");
  const [selectedCode, setSelectedCode] = useState<string>(indicators[0]?.code ?? "IDN_CPI_YOY");
  const [freqFilter, setFreqFilter] = useState<string>("ALL");
  const [countryFilterLocal, setCountryFilterLocal] = useState<string>("ALL");

  const [observations, setObservations] = useState<ObservationRow[]>([]);
  const [obsLoading, setObsLoading] = useState(false);
  const [sources, setSources] = useState<SourceRow[]>([]);
  const [syncLogs, setSyncLogs] = useState<SyncLogRow[]>([]);
  const [syncingCode, setSyncingCode] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // Quality, Jobs, Vintages, Master Data
  const [qualitySummary, setQualitySummary] = useState<{
    evaluatedIndicators: number;
    averageQualityScore: number;
    totalMissingPeriods: number;
    totalOutliers: number;
    staleIndicators: number;
  } | null>(null);
  const [qualityRecords, setQualityRecords] = useState<QualityRecord[]>([]);
  const [jobs, setJobs] = useState<IngestionJobRow[]>([]);
  const [vintages, setVintages] = useState<VintageRow[]>([]);
  const [revisions, setRevisions] = useState<RevisionRow[]>([]);
  const [masterData, setMasterData] = useState<MasterOverviewPayload | null>(null);

  // Manual observation entry form
  const [manualDate, setManualDate] = useState("2026-12-01");
  const [manualValue, setManualValue] = useState("");
  const [manualReason, setManualReason] = useState("Pembaruan rilis resmi terbaru");
  const [submitting, setSubmitting] = useState(false);

  // Unit & FX Converter state
  const [convMode, setConvMode] = useState<"fx" | "unit">("fx");
  const [convAmount, setConvAmount] = useState("1000");
  const [fromCur, setFromCur] = useState("USD");
  const [toCur, setToCur] = useState("IDR");
  const [fromUnit, setFromUnit] = useState("MWh");
  const [toUnit, setToUnit] = useState("kWh");
  const [convOutput, setConvOutput] = useState<string | null>(null);

  // Custom indicator creator
  const [customCode, setCustomCode] = useState("");
  const [customName, setCustomName] = useState("");
  const [customCategory, setCustomCategory] = useState("inflation");
  const [customUnit, setCustomUnit] = useState("% YoY");

  const loadObservations = async (code: string) => {
    setObsLoading(true);
    setErrorMsg(null);
    try {
      const res = await apiFetch<{ observations: ObservationRow[] }>(`/api/v1/indicators/${code}/observations`);
      setObservations(res.observations);
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : "Gagal memuat observasi.");
    } finally {
      setObsLoading(false);
    }
  };

  const loadSourcesAndWarehouse = async () => {
    try {
      const [srcRes, dqRes, jobsRes, vinRes, masRes] = await Promise.all([
        apiFetch<{ sources: SourceRow[]; logs: SyncLogRow[] }>("/api/v1/sources"),
        apiFetch<{ summary: typeof qualitySummary; records: QualityRecord[] }>("/api/v1/data-quality"),
        apiFetch<{ jobs: IngestionJobRow[] }>("/api/v1/ingestion/jobs"),
        apiFetch<{ vintages: VintageRow[]; revisions: RevisionRow[] }>("/api/v1/vintages"),
        apiFetch<MasterOverviewPayload>("/api/v1/master/overview"),
      ]);
      setSources(srcRes.sources);
      setSyncLogs(srcRes.logs);
      setQualitySummary(dqRes.summary);
      setQualityRecords(dqRes.records);
      setJobs(jobsRes.jobs);
      setVintages(vinRes.vintages);
      setRevisions(vinRes.revisions);
      setMasterData(masRes);
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : "Gagal memuat data warehouse.");
    }
  };

  useEffect(() => {
    if (selectedCode) void loadObservations(selectedCode);
  }, [selectedCode]);

  useEffect(() => {
    void loadSourcesAndWarehouse();
  }, []);

  const handleSyncSource = async (code: string) => {
    setSyncingCode(code);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await apiFetch<{
        status: string;
        providerStatus: string;
        recordsIngested: number;
        recordsUpdated: number;
        recordsRejected: number;
        retryCount: number;
        details: string[];
        errorMessage?: string;
      }>(`/api/v1/sources/${code}/sync`, { method: "POST" });
      if (res.status === "failed") {
        setErrorMsg(res.errorMessage ?? "Sinkronisasi sumber gagal.");
      } else {
        setStatusMsg(
          `Sinkronisasi ${code} [${res.providerStatus}] selesai (+${res.recordsIngested} baru, ${res.recordsUpdated} update, ${res.recordsRejected} ditolak, retry: ${res.retryCount}). ${res.details[0] ?? ""}`
        );
      }
      await loadSourcesAndWarehouse();
      await onRefreshIndicators();
      if (selectedCode) await loadObservations(selectedCode);
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : "Gagal sinkronisasi sumber.");
    } finally {
      setSyncingCode(null);
    }
  };

  const handleToggleSourceEnabled = async (src: SourceRow) => {
    try {
      await apiFetch(`/api/v1/sources/${src.code}`, {
        method: "PATCH",
        body: JSON.stringify({ enabled: !(src.enabled ?? true) }),
      });
      await loadSourcesAndWarehouse();
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : "Gagal mengubah status provider.");
    }
  };

  const handleRetryJob = async (jobId: string) => {
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await apiFetch<{ retryResult: { sourceCode: string; status: string } }>(
        `/api/v1/ingestion/jobs/${jobId}/retry`,
        { method: "POST" }
      );
      setStatusMsg(`Retry job ${res.retryResult.sourceCode}: ${res.retryResult.status}`);
      await loadSourcesAndWarehouse();
      await onRefreshIndicators();
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : "Retry ingestion job gagal.");
    }
  };

  const handleEvaluateQuality = async () => {
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await apiFetch<{ summary: typeof qualitySummary; records: QualityRecord[] }>(
        "/api/v1/data-quality/evaluate",
        { method: "POST", body: JSON.stringify({}) }
      );
      setQualitySummary(res.summary);
      setQualityRecords(res.records);
      setStatusMsg(
        `Evaluasi kualitas 7-dimensi selesai untuk ${res.summary?.evaluatedIndicators ?? 0} indikator (Skor rata-rata: ${res.summary?.averageQualityScore ?? 0}%).`
      );
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : "Evaluasi kualitas data gagal.");
    }
  };

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numVal = Number(manualValue);
    if (!Number.isFinite(numVal)) {
      setErrorMsg("Nilai observasi harus berupa angka valid.");
      return;
    }
    setSubmitting(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await apiFetch<{
        insertedCount: number;
        revisedCount: number;
        rejectedCount: number;
        outlierCount: number;
      }>(
        "/api/v1/observations/ingest",
        {
          method: "POST",
          body: JSON.stringify({
            indicatorCode: selectedCode,
            jobType: "manual",
            rows: [
              {
                observationDate: manualDate,
                value: numVal,
                sourceAttribution: "Verified Manual Entry",
                reason: manualReason,
              },
            ],
          }),
        },
        true
      );
      setStatusMsg(
        `Tersimpan (${res.insertedCount} baru, ${res.revisedCount} revisi, ${res.outlierCount} outlier NEEDS_REVIEW, ${res.rejectedCount} ditolak).`
      );
      setManualValue("");
      await loadObservations(selectedCode);
      await loadSourcesAndWarehouse();
      await onRefreshIndicators();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal menyimpan observasi.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const rowsToIngest: Array<{ observationDate: string; value: number; sourceAttribution: string }> = [];
      let jobType: "csv_import" | "xlsx_import" = "csv_import";
      if (file.name.endsWith(".csv")) {
        const text = await file.text();
        const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
        for (const line of lines.slice(1)) {
          const [dateStr, valStr] = line.split(",").map((s) => s.trim());
          const val = Number(valStr);
          if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr) && Number.isFinite(val)) {
            rowsToIngest.push({
              observationDate: dateStr,
              value: val,
              sourceAttribution: `CSV Import (${file.name})`,
            });
          }
        }
      } else if (file.name.endsWith(".xlsx")) {
        jobType = "xlsx_import";
        const wb = new ExcelJS.Workbook();
        const buf = await file.arrayBuffer();
        await wb.xlsx.load(buf);
        const ws = wb.worksheets[0];
        ws?.eachRow((row, rowNumber) => {
          if (rowNumber === 1) return;
          const dateCell = String(row.getCell(1).value ?? "").trim().slice(0, 10);
          const val = Number(row.getCell(2).value);
          if (/^\d{4}-\d{2}-\d{2}$/.test(dateCell) && Number.isFinite(val)) {
            rowsToIngest.push({
              observationDate: dateCell,
              value: val,
              sourceAttribution: `XLSX Import (${file.name})`,
            });
          }
        });
      }

      if (rowsToIngest.length === 0) {
        setErrorMsg("Format file tidak memiliki baris valid (kolom 1: YYYY-MM-DD, kolom 2: angka).");
        return;
      }

      const res = await apiFetch<{
        insertedCount: number;
        revisedCount: number;
        rejectedCount: number;
        outlierCount: number;
      }>("/api/v1/observations/ingest", {
        method: "POST",
        body: JSON.stringify({ indicatorCode: selectedCode, jobType, rows: rowsToIngest }),
      });
      setStatusMsg(
        `Upload ${file.name} selesai (${res.insertedCount} baru, ${res.revisedCount} revisi, ${res.outlierCount} outlier NEEDS_REVIEW, ${res.rejectedCount} ditolak).`
      );
      await loadObservations(selectedCode);
      await loadSourcesAndWarehouse();
      await onRefreshIndicators();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal memproses file.");
    } finally {
      e.target.value = "";
    }
  };

  const handleExportSeriesCsv = () => {
    if (observations.length === 0) return;
    const header = "observation_date,value,consensus_value,validation_status,is_revised,source_attribution\n";
    const body = observations
      .map(
        (o) =>
          `${o.observationDate},${o.value},${o.consensusValue ?? ""},${o.validationStatus ?? "VALID"},${o.isRevised},"${o.sourceAttribution.replace(/"/g, '""')}"`
      )
      .join("\n");
    const blob = new Blob([header + body], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${selectedCode}-timeseries.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleRunConversion = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setConvOutput(null);
    try {
      const val = Number(convAmount);
      if (convMode === "fx") {
        const res = await apiFetch<{
          result: { convertedAmount: number; effectiveRate: number; convention: string };
          ratesSource: string;
        }>("/api/v1/master/convert", {
          method: "POST",
          body: JSON.stringify({
            mode: "fx",
            amount: val,
            fromCurrency: fromCur,
            toCurrency: toCur,
          }),
        });
        setConvOutput(
          `${formatNumber(val)} ${fromCur} = ${formatNumber(res.result.convertedAmount)} ${toCur} (${res.result.convention} · ${res.ratesSource})`
        );
      } else {
        const res = await apiFetch<{
          result: { convertedValue: number; fromUnit: string; toUnit: string; dimension: string };
        }>("/api/v1/master/convert", {
          method: "POST",
          body: JSON.stringify({
            mode: "unit",
            value: val,
            fromUnit,
            toUnit,
          }),
        });
        setConvOutput(
          `${formatNumber(val)} ${res.result.fromUnit} = ${formatNumber(res.result.convertedValue)} ${res.result.toUnit} (Dimension: ${res.result.dimension})`
        );
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Konversi gagal.");
    }
  };

  const handleCreateCustomIndicator = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      await apiFetch("/api/v1/master/indicators", {
        method: "POST",
        body: JSON.stringify({
          code: customCode.trim().toUpperCase(),
          name: customName.trim(),
          nameEn: customName.trim(),
          category: customCategory,
          unit: customUnit,
          countryCode: "IDN",
          frequency: "monthly",
          sourceCode: "BPS_IDN",
        }),
      });
      setStatusMsg(`Indikator kustom ${customCode.toUpperCase()} berhasil dibuat.`);
      setCustomCode("");
      setCustomName("");
      await onRefreshIndicators();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal membuat indikator kustom.");
    }
  };

  const filteredIndicators = useMemo(() => {
    return indicators.filter((ind) => {
      if (freqFilter !== "ALL" && ind.frequency !== freqFilter) return false;
      if (countryFilterLocal !== "ALL" && ind.countryCode !== countryFilterLocal) return false;
      if (!globalSearch) return true;
      const q = globalSearch.toLowerCase();
      return (
        ind.code.toLowerCase().includes(q) ||
        ind.name.toLowerCase().includes(q) ||
        ind.category.toLowerCase().includes(q)
      );
    });
  }, [indicators, freqFilter, countryFilterLocal, globalSearch]);

  const obsChartOption: echarts.EChartsCoreOption | null =
    observations.length > 0
      ? {
          ...TERMINAL_CHART_BASE,
          xAxis: {
            type: "category",
            data: observations.map((o) => o.observationDate),
            axisLabel: { color: "#929AA5", fontSize: 11 },
            axisLine: { lineStyle: { color: "#2B3139" } },
          },
          yAxis: {
            type: "value",
            scale: true,
            splitLine: { lineStyle: { color: "#2B3139", type: "dashed" } },
            axisLabel: { color: "#929AA5", fontSize: 11 },
          },
          series: [
            {
              name: "Aktual",
              type: "line",
              data: observations.map((o) => o.value),
              lineStyle: { color: "#0ECB81", width: 2 },
              itemStyle: { color: "#0ECB81" },
            },
            {
              name: "Konsensus",
              type: "line",
              data: observations.map((o) => o.consensusValue),
              lineStyle: { color: "#929AA5", width: 1.5, type: "dashed" },
              itemStyle: { color: "#929AA5" },
            },
          ],
        }
      : null;

  if (mode === "data_sources") {
    return (
      <div className="space-y-6">
        <SectionHeader
          title="Registry Sumber Data & Konektor Resmi"
          subtitle="Konektor API resmi (World Bank, ECB Frankfurter FX, FRED, BI, BPS, Kemenkeu, OJK) dengan status autentikasi jujur, toggle aktif/nonaktif, dan retry/backoff"
        />
        {errorMsg && <ErrorState message={errorMsg} />}
        {statusMsg && (
          <div className="rounded-lg border border-[#0ECB81]/40 bg-[#1E2329] px-4 py-3 text-xs text-[#0ECB81]">
            {statusMsg}
          </div>
        )}

        <div className="overflow-x-auto rounded-lg border border-[#2B3139] bg-[#1E2329]">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#2B3139] bg-[#2B3139] text-[#929AA5]">
              <tr>
                <th className="px-4 py-3 font-medium">Kode</th>
                <th className="px-4 py-3 font-medium">Penyedia</th>
                <th className="px-4 py-3 font-medium">Status Provider</th>
                <th className="px-4 py-3 font-medium">Lisensi</th>
                <th className="px-4 py-3 font-medium">Jadwal</th>
                <th className="px-4 py-3 font-medium">Aktif</th>
                <th className="px-4 py-3 text-right font-medium">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#2B3139]/60">
              {sources.map((s) => (
                <tr key={s.id} className="hover:bg-[#2B3139]/50">
                  <td className="font-mono-tabular px-4 py-3 font-medium text-[#FCD535]">{s.code}</td>
                  <td className="px-4 py-3 text-[#EAECEF]">
                    <div>{s.name}</div>
                    <div className="text-[11px] text-[#929AA5]">{s.jurisdiction}</div>
                  </td>
                  <td className={`font-mono-tabular px-4 py-3 font-semibold ${providerStatusColor(s.providerStatus)}`}>
                    {(s.providerStatus ?? "connected").toUpperCase()}
                  </td>
                  <td className="px-4 py-3 text-[#929AA5]">{s.licenseType}</td>
                  <td className="px-4 py-3 text-[#929AA5]">{s.refreshSchedule}</td>
                  <td className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => handleToggleSourceEnabled(s)}
                      className={`font-mono-tabular rounded border px-2 py-1 text-[11px] ${
                        s.enabled !== false
                          ? "border-[#0ECB81]/50 text-[#0ECB81]"
                          : "border-[#F6465D]/50 text-[#F6465D]"
                      }`}
                    >
                      {s.enabled !== false ? "ENABLED" : "DISABLED"}
                    </button>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      disabled={syncingCode === s.code || s.enabled === false}
                      onClick={() => handleSyncSource(s.code)}
                      className="rounded border border-[#2B3139] bg-[#2B3139] px-3 py-1.5 text-xs font-medium text-[#EAECEF] hover:border-[#FCD535] disabled:opacity-50 whitespace-nowrap"
                    >
                      {syncingCode === s.code ? "Menyinkronkan..." : "Sinkron Sekarang"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="rounded-lg border border-[#2B3139] bg-[#1E2329] p-4">
          <h3 className="mb-3 text-sm font-semibold text-[#EAECEF]">Riwayat Sinkronisasi Konektor</h3>
          {syncLogs.length === 0 ? (
            <p className="text-xs text-[#929AA5]">Belum ada riwayat sinkronisasi manual di sesi ini.</p>
          ) : (
            <div className="space-y-2 text-xs">
              {syncLogs.map((log) => (
                <div
                  key={log.id}
                  className="flex flex-wrap items-center justify-between gap-2 border-b border-[#2B3139]/50 pb-2"
                >
                  <span className="font-mono-tabular text-[#EAECEF]">
                    {log.sourceCode} · {log.status}
                  </span>
                  <span className="font-mono-tabular text-[#929AA5]">
                    +{log.recordsIngested} baru / {log.recordsUpdated} update · {new Date(log.startedAt).toLocaleString("id-ID")}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  const activeSourcesCount = sources.filter((s) => s.enabled !== false).length;
  const failedJobsCount = jobs.filter((j) => j.status === "failed").length;

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Economic Data Center & Master Foundation"
        subtitle="Time-Series Warehouse, Validasi & Kualitas 7-Dimensi, Vintage/Revisi, Ingestion Jobs, dan Master Negara/Unit/FX"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: "explorer", label: "Time Series & Ingestion" },
                { id: "quality", label: "Data Quality Monitor" },
                { id: "jobs_vintages", label: "Ingestion Jobs & Vintages" },
                { id: "master_data", label: "Master Data & Unit/FX Converter" },
              ] as Array<{ id: DataCenterTab; label: string }>
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`rounded px-3 py-1.5 text-xs font-medium transition-colors ${
                  activeTab === t.id
                    ? "bg-[#FCD535] text-[#181A20]"
                    : "border border-[#2B3139] bg-[#1E2329] text-[#929AA5] hover:text-[#EAECEF]"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        }
      />

      {/* Warehouse KPI Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <KpiCard title="Total Indikator" value={String(indicators.length)} meta={["Indonesia & Global"]} />
        <KpiCard
          title="Negara & Sumber"
          value={`${masterData?.countries.length ?? 8} / ${activeSourcesCount}`}
          meta={[`${sources.length} Source Terdaftar`]}
        />
        <KpiCard
          title="Skor Kualitas Data"
          value={`${formatNumber(qualitySummary?.averageQualityScore ?? 0, 1)}%`}
          deltaTone={(qualitySummary?.averageQualityScore ?? 0) >= 85 ? "positive" : "warning"}
          meta={[`Outliers: ${qualitySummary?.totalOutliers ?? 0}`]}
        />
        <KpiCard
          title="Missing Periods"
          value={String(qualitySummary?.totalMissingPeriods ?? 0)}
          deltaTone={(qualitySummary?.totalMissingPeriods ?? 0) === 0 ? "positive" : "warning"}
          meta={[`Stale Series: ${qualitySummary?.staleIndicators ?? 0}`]}
        />
        <KpiCard
          title="Ingestion Jobs"
          value={`${jobs.length} Run`}
          deltaText={`${failedJobsCount} Failed`}
          deltaTone={failedJobsCount > 0 ? "negative" : "positive"}
          meta={[`Vintages: ${vintages.length}`]}
        />
      </div>

      {errorMsg && <ErrorState message={errorMsg} />}
      {statusMsg && (
        <div className="rounded-lg border border-[#0ECB81]/40 bg-[#1E2329] px-4 py-3 text-xs text-[#0ECB81]">
          {statusMsg}
        </div>
      )}

      {/* TAB 1: Time Series Explorer & Ingestion */}
      {activeTab === "explorer" && (
        <>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            {/* Left: Master Indicator List with Country & Frequency Filters */}
            <div className="rounded-lg border border-[#2B3139] bg-[#1E2329] p-4 lg:col-span-5">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-[#EAECEF]">
                  Master Indikator ({filteredIndicators.length})
                </h3>
                <div className="flex gap-1.5">
                  <select
                    value={countryFilterLocal}
                    onChange={(e) => setCountryFilterLocal(e.target.value)}
                    className="rounded border border-[#2B3139] bg-[#0B0E11] px-2 py-1 text-[11px] text-[#EAECEF]"
                  >
                    <option value="ALL">Semua Negara</option>
                    <option value="IDN">IDN</option>
                    <option value="USA">USA</option>
                    <option value="CHN">CHN</option>
                    <option value="GLB">GLB</option>
                  </select>
                  <select
                    value={freqFilter}
                    onChange={(e) => setFreqFilter(e.target.value)}
                    className="rounded border border-[#2B3139] bg-[#0B0E11] px-2 py-1 text-[11px] text-[#EAECEF]"
                  >
                    <option value="ALL">Semua Frekuensi</option>
                    <option value="monthly">Monthly</option>
                    <option value="quarterly">Quarterly</option>
                    <option value="daily">Daily</option>
                  </select>
                </div>
              </div>
              <div className="max-h-[440px] space-y-1.5 overflow-y-auto pr-1">
                {filteredIndicators.map((ind) => (
                  <button
                    key={ind.code}
                    type="button"
                    onClick={() => setSelectedCode(ind.code)}
                    className={`flex w-full items-center justify-between rounded border px-3 py-2.5 text-left transition-colors ${
                      selectedCode === ind.code
                        ? "border-[#FCD535] bg-[#2B3139]"
                        : "border-[#2B3139]/60 bg-[#0B0E11]/40 hover:bg-[#2B3139]/60"
                    }`}
                  >
                    <div className="min-w-0 pr-2">
                      <div className="truncate text-xs font-semibold text-[#EAECEF]">{ind.name}</div>
                      <div className="mt-0.5 text-[11px] text-[#929AA5]">
                        {ind.code} · {ind.countryCode} · {ind.frequency}
                      </div>
                    </div>
                    <div className="font-mono-tabular shrink-0 text-right text-xs font-semibold text-[#0ECB81]">
                      {ind.latestValue !== null ? formatNumber(ind.latestValue) : "—"}
                      <div className="text-[10px] font-normal text-[#929AA5]">{ind.unit}</div>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Right: Observation Time-Series + Ingestion */}
            <div className="space-y-4 lg:col-span-7">
              <ChartContainer
                title={`Time-Series Explorer: ${selectedCode}`}
                subtitle="Aktual vs Konsensus Pasar (dengan Export CSV)"
                option={obsChartOption}
                loading={obsLoading}
                height={250}
                rightSlot={
                  <button
                    type="button"
                    onClick={handleExportSeriesCsv}
                    className="inline-flex items-center gap-1 rounded border border-[#2B3139] bg-[#2B3139] px-2.5 py-1 text-[11px] text-[#EAECEF] hover:border-[#FCD535]"
                  >
                    <Download className="h-3 w-3" />
                    Export CSV
                  </button>
                }
              />

              <div className="rounded-lg border border-[#2B3139] bg-[#1E2329] p-4">
                <h3 className="mb-3 text-sm font-semibold text-[#EAECEF]">
                  Entri Manual / Revisi Data & Unggah CSV/XLSX Tervalidasi
                </h3>
                <form onSubmit={handleManualSubmit} className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                  <input
                    type="date"
                    value={manualDate}
                    onChange={(e) => setManualDate(e.target.value)}
                    required
                    className="rounded border border-[#2B3139] bg-[#0B0E11] px-3 py-2 text-xs text-[#EAECEF] outline-none focus:border-[#FCD535]"
                  />
                  <input
                    type="number"
                    step="any"
                    placeholder="Nilai baru..."
                    value={manualValue}
                    onChange={(e) => setManualValue(e.target.value)}
                    required
                    className="font-mono-tabular rounded border border-[#2B3139] bg-[#0B0E11] px-3 py-2 text-xs text-[#EAECEF] outline-none focus:border-[#FCD535]"
                  />
                  <input
                    type="text"
                    placeholder="Alasan revisi / catatan"
                    value={manualReason}
                    onChange={(e) => setManualReason(e.target.value)}
                    className="rounded border border-[#2B3139] bg-[#0B0E11] px-3 py-2 text-xs text-[#EAECEF] outline-none focus:border-[#FCD535]"
                  />
                  <button
                    type="submit"
                    disabled={submitting}
                    className="rounded bg-[#FCD535] px-4 py-2 text-xs font-semibold text-[#181A20] hover:bg-[#F0B90B] disabled:opacity-50 whitespace-nowrap"
                  >
                    {submitting ? "Memvalidasi..." : "Simpan Observasi"}
                  </button>
                </form>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-[#2B3139]/60 pt-3">
                  <span className="text-xs text-[#929AA5]">
                    Impor batch CSV/XLSX (Kolom 1: YYYY-MM-DD, Kolom 2: Nilai numerik):
                  </span>
                  <label className="cursor-pointer rounded border border-[#2B3139] bg-[#2B3139] px-3 py-1.5 text-xs font-medium text-[#EAECEF] hover:border-[#FCD535]">
                    Pilih File CSV / XLSX
                    <input type="file" accept=".csv,.xlsx" onChange={handleFileUpload} className="hidden" />
                  </label>
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-lg border border-[#2B3139] bg-[#1E2329] p-4">
            <h3 className="mb-3 text-sm font-semibold text-[#EAECEF]">
              Tabel Observasi & Status Validasi ({selectedCode})
            </h3>
            {obsLoading ? (
              <LoadingSkeleton rows={5} />
            ) : (
              <div className="max-h-72 overflow-y-auto">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 border-b border-[#2B3139] bg-[#2B3139] text-[#929AA5]">
                    <tr>
                      <th className="px-3 py-2.5 font-medium">Tanggal</th>
                      <th className="px-3 py-2.5 text-right font-medium">Nilai</th>
                      <th className="px-3 py-2.5 text-right font-medium">Konsensus</th>
                      <th className="px-3 py-2.5 font-medium">Validasi</th>
                      <th className="px-3 py-2.5 font-medium">Revisi</th>
                      <th className="px-3 py-2.5 font-medium">Sumber Atribusi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#2B3139]/50">
                    {[...observations].reverse().map((o) => (
                      <tr key={o.id} className="hover:bg-[#2B3139]/40">
                        <td className="font-mono-tabular px-3 py-2 text-[#EAECEF]">{o.observationDate}</td>
                        <td className="font-mono-tabular px-3 py-2 text-right font-medium text-[#0ECB81]">
                          {formatNumber(o.value)}
                        </td>
                        <td className="font-mono-tabular px-3 py-2 text-right text-[#929AA5]">
                          {o.consensusValue !== null ? formatNumber(o.consensusValue) : "—"}
                        </td>
                        <td
                          className={`font-mono-tabular px-3 py-2 font-medium ${
                            o.validationStatus === "NEEDS_REVIEW"
                              ? "text-[#FCD535]"
                              : o.validationStatus === "REJECTED"
                              ? "text-[#F6465D]"
                              : "text-[#0ECB81]"
                          }`}
                        >
                          {o.validationStatus ?? "VALID"}
                        </td>
                        <td className="font-mono-tabular px-3 py-2 text-[#929AA5]">
                          {o.isRevised ? `Rev #${o.revisionNumber ?? 1}` : "Awal"}
                        </td>
                        <td className="px-3 py-2 text-[#929AA5]">{o.sourceAttribution}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      {/* TAB 2: Data Quality Monitor */}
      {activeTab === "quality" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#2B3139] bg-[#1E2329] p-4">
            <div className="text-xs text-[#929AA5]">
              Skor dihitung dari 7 dimensi (Completeness, Accuracy Evidence, Timeliness, Consistency, Validity, Uniqueness, Source Reliability).
            </div>
            <button
              type="button"
              onClick={handleEvaluateQuality}
              className="inline-flex items-center gap-1.5 rounded bg-[#FCD535] px-3 py-1.5 text-xs font-semibold text-[#181A20] hover:bg-[#F0B90B]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Evaluasi Ulang Kualitas Data
            </button>
          </div>
          <div className="overflow-x-auto rounded-lg border border-[#2B3139] bg-[#1E2329]">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#2B3139] bg-[#2B3139] text-[#929AA5]">
                <tr>
                  <th className="px-3 py-3 font-medium">Indikator</th>
                  <th className="px-3 py-3 text-right font-medium">Overall %</th>
                  <th className="px-3 py-3 text-right font-medium">Completeness</th>
                  <th className="px-3 py-3 text-right font-medium">Timeliness</th>
                  <th className="px-3 py-3 text-right font-medium">Validity</th>
                  <th className="px-3 py-3 text-right font-medium">Missing</th>
                  <th className="px-3 py-3 text-right font-medium">Outliers</th>
                  <th className="px-3 py-3 font-medium">Stale</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#2B3139]/60">
                {qualityRecords.map((q) => (
                  <tr key={q.id} className="hover:bg-[#2B3139]/40">
                    <td className="px-3 py-2.5">
                      <div className="font-mono-tabular font-semibold text-[#FCD535]">{q.indicatorCode}</div>
                      <div className="text-[11px] text-[#929AA5]">{q.indicatorName}</div>
                    </td>
                    <td className="font-mono-tabular px-3 py-2.5 text-right font-semibold text-[#0ECB81]">
                      {formatNumber(Number(q.overallQualityScore), 1)}%
                    </td>
                    <td className="font-mono-tabular px-3 py-2.5 text-right text-[#EAECEF]">
                      {formatNumber(Number(q.completenessPct), 0)}%
                    </td>
                    <td className="font-mono-tabular px-3 py-2.5 text-right text-[#EAECEF]">
                      {formatNumber(Number(q.timelinessScore), 0)}%
                    </td>
                    <td className="font-mono-tabular px-3 py-2.5 text-right text-[#EAECEF]">
                      {formatNumber(Number(q.validityScore), 0)}%
                    </td>
                    <td className="font-mono-tabular px-3 py-2.5 text-right text-[#FCD535]">
                      {q.missingPeriodsCount}
                    </td>
                    <td className="font-mono-tabular px-3 py-2.5 text-right text-[#FCD535]">
                      {q.outlierCount}
                    </td>
                    <td className="font-mono-tabular px-3 py-2.5 text-[#929AA5]">
                      {q.staleFlag ? "STALE" : "FRESH"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: Ingestion Jobs & Vintages */}
      {activeTab === "jobs_vintages" && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="rounded-lg border border-[#2B3139] bg-[#1E2329] p-4">
            <h3 className="mb-3 text-sm font-semibold text-[#EAECEF]">
              Pipeline Ingestion Jobs & Retry Queue ({jobs.length})
            </h3>
            <div className="max-h-96 space-y-2.5 overflow-y-auto">
              {jobs.length === 0 ? (
                <p className="text-xs text-[#929AA5]">Belum ada job ingestion tercatat. Jalankan sinkronisasi sumber atau unggah CSV/XLSX.</p>
              ) : (
                jobs.map((j) => (
                  <div key={j.id} className="rounded border border-[#2B3139] bg-[#0B0E11] p-3 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono-tabular font-semibold text-[#FCD535]">
                        {j.sourceCode} · {j.jobType}
                      </span>
                      <div className="flex items-center gap-2">
                        <span
                          className={`font-mono-tabular font-semibold ${
                            j.status === "completed"
                              ? "text-[#0ECB81]"
                              : j.status === "failed"
                              ? "text-[#F6465D]"
                              : "text-[#FCD535]"
                          }`}
                        >
                          {j.status.toUpperCase()}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleRetryJob(j.id)}
                          className="rounded border border-[#2B3139] px-2 py-0.5 text-[11px] text-[#EAECEF] hover:border-[#FCD535]"
                        >
                          Retry
                        </button>
                      </div>
                    </div>
                    <div className="font-mono-tabular mt-1 text-[11px] text-[#929AA5]">
                      Fetched: {j.recordsFetched} · Inserted: {j.recordsInserted} · Updated: {j.recordsUpdated} · Rejected: {j.recordsRejected} · Retries: {j.retryCount}
                    </div>
                    {(j.executionLogs ?? []).slice(-2).map((l, idx) => (
                      <div key={idx} className="mt-1 text-[11px] text-[#929AA5]">
                        {l}
                      </div>
                    ))}
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="rounded-lg border border-[#2B3139] bg-[#1E2329] p-4">
            <h3 className="mb-3 text-sm font-semibold text-[#EAECEF]">
              Revision History & Vintage Snapshots
            </h3>
            <div className="max-h-96 space-y-2.5 overflow-y-auto">
              {revisions.length === 0 ? (
                <p className="text-xs text-[#929AA5]">Belum ada revisi nilai observasi. Nilai awal tetap tersimpan terpisah saat dilakukan revisi.</p>
              ) : (
                revisions.map((r) => (
                  <div key={r.id} className="rounded border border-[#2B3139] bg-[#0B0E11] p-3 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-mono-tabular font-semibold text-[#EAECEF]">
                        Obs Date: {r.observationDate}
                      </span>
                      <span className="font-mono-tabular text-[#0ECB81]">
                        {formatNumber(Number(r.oldValue))} → {formatNumber(Number(r.newValue))}
                      </span>
                    </div>
                    <div className="mt-1 text-[11px] text-[#929AA5]">
                      Alasan: {r.reason} · {new Date(r.revisedAt).toLocaleString("id-ID")}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: Economic Master Data & Unit/FX Converter */}
      {activeTab === "master_data" && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="space-y-4">
            <div className="rounded-lg border border-[#2B3139] bg-[#1E2329] p-4">
              <h3 className="mb-3 text-sm font-semibold text-[#EAECEF]">
                Konverter Unit Dimensional & Konvensi FX (Server Validated)
              </h3>
              <div className="mb-3 flex gap-2">
                <button
                  type="button"
                  onClick={() => setConvMode("fx")}
                  className={`rounded px-3 py-1 text-xs ${
                    convMode === "fx" ? "bg-[#FCD535] text-[#181A20]" : "bg-[#0B0E11] text-[#929AA5]"
                  }`}
                >
                  FX Currency Convention
                </button>
                <button
                  type="button"
                  onClick={() => setConvMode("unit")}
                  className={`rounded px-3 py-1 text-xs ${
                    convMode === "unit" ? "bg-[#FCD535] text-[#181A20]" : "bg-[#0B0E11] text-[#929AA5]"
                  }`}
                >
                  Measurement Unit
                </button>
              </div>
              <form onSubmit={handleRunConversion} className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                <input
                  type="number"
                  step="any"
                  value={convAmount}
                  onChange={(e) => setConvAmount(e.target.value)}
                  className="font-mono-tabular rounded border border-[#2B3139] bg-[#0B0E11] px-2.5 py-2 text-xs text-[#EAECEF]"
                />
                {convMode === "fx" ? (
                  <>
                    <select
                      value={fromCur}
                      onChange={(e) => setFromCur(e.target.value)}
                      className="rounded border border-[#2B3139] bg-[#0B0E11] px-2.5 py-2 text-xs text-[#EAECEF]"
                    >
                      {(masterData?.currencies ?? []).map((c) => (
                        <option key={c.currencyCode} value={c.currencyCode}>
                          {c.currencyCode}
                        </option>
                      ))}
                    </select>
                    <select
                      value={toCur}
                      onChange={(e) => setToCur(e.target.value)}
                      className="rounded border border-[#2B3139] bg-[#0B0E11] px-2.5 py-2 text-xs text-[#EAECEF]"
                    >
                      {(masterData?.currencies ?? []).map((c) => (
                        <option key={c.currencyCode} value={c.currencyCode}>
                          {c.currencyCode}
                        </option>
                      ))}
                    </select>
                  </>
                ) : (
                  <>
                    <select
                      value={fromUnit}
                      onChange={(e) => setFromUnit(e.target.value)}
                      className="rounded border border-[#2B3139] bg-[#0B0E11] px-2.5 py-2 text-xs text-[#EAECEF]"
                    >
                      {(masterData?.units ?? []).map((u) => (
                        <option key={u.unitCode} value={u.unitCode}>
                          {u.unitCode}
                        </option>
                      ))}
                    </select>
                    <select
                      value={toUnit}
                      onChange={(e) => setToUnit(e.target.value)}
                      className="rounded border border-[#2B3139] bg-[#0B0E11] px-2.5 py-2 text-xs text-[#EAECEF]"
                    >
                      {(masterData?.units ?? []).map((u) => (
                        <option key={u.unitCode} value={u.unitCode}>
                          {u.unitCode}
                        </option>
                      ))}
                    </select>
                  </>
                )}
                <button
                  type="submit"
                  className="rounded bg-[#0ECB81] px-3 py-2 text-xs font-semibold text-[#181A20]"
                >
                  Konversi
                </button>
              </form>
              {convOutput && (
                <div className="font-mono-tabular mt-3 rounded border border-[#0ECB81]/40 bg-[#0B0E11] p-2.5 text-xs text-[#0ECB81]">
                  {convOutput}
                </div>
              )}
            </div>

            <div className="rounded-lg border border-[#2B3139] bg-[#1E2329] p-4">
              <h3 className="mb-3 text-sm font-semibold text-[#EAECEF]">
                Tambah Indikator Kustom (15 Klasifikasi Makro)
              </h3>
              <form onSubmit={handleCreateCustomIndicator} className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <input
                  type="text"
                  placeholder="Kode (cth: IDN_RETAIL_SALES)"
                  value={customCode}
                  onChange={(e) => setCustomCode(e.target.value)}
                  required
                  className="font-mono-tabular rounded border border-[#2B3139] bg-[#0B0E11] px-3 py-2 text-xs text-[#EAECEF]"
                />
                <input
                  type="text"
                  placeholder="Nama Indikator"
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  required
                  className="rounded border border-[#2B3139] bg-[#0B0E11] px-3 py-2 text-xs text-[#EAECEF]"
                />
                <select
                  value={customCategory}
                  onChange={(e) => setCustomCategory(e.target.value)}
                  className="rounded border border-[#2B3139] bg-[#0B0E11] px-3 py-2 text-xs text-[#EAECEF]"
                >
                  {(masterData?.classifications ?? []).map((cl) => (
                    <option key={cl.code} value={cl.code}>
                      {cl.label}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  placeholder="Satuan (cth: % YoY, Index)"
                  value={customUnit}
                  onChange={(e) => setCustomUnit(e.target.value)}
                  required
                  className="rounded border border-[#2B3139] bg-[#0B0E11] px-3 py-2 text-xs text-[#EAECEF]"
                />
                <button
                  type="submit"
                  className="rounded bg-[#FCD535] px-4 py-2 text-xs font-semibold text-[#181A20] sm:col-span-2"
                >
                  Simpan Indikator Kustom
                </button>
              </form>
            </div>
          </div>

          <div className="space-y-4">
            <div className="rounded-lg border border-[#2B3139] bg-[#1E2329] p-4">
              <h3 className="mb-3 text-sm font-semibold text-[#EAECEF]">
                Country Master ({masterData?.countries.length ?? 0}) & Currency Conventions
              </h3>
              <div className="max-h-56 overflow-y-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#2B3139] bg-[#0B0E11] text-[#929AA5]">
                    <tr>
                      <th className="px-3 py-2 font-medium">ISO</th>
                      <th className="px-3 py-2 font-medium">Negara</th>
                      <th className="px-3 py-2 font-medium">Region</th>
                      <th className="px-3 py-2 font-medium">Mata Uang</th>
                      <th className="px-3 py-2 font-medium">Klasifikasi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#2B3139]/50">
                    {(masterData?.countries ?? []).map((c) => (
                      <tr key={c.countryCode}>
                        <td className="font-mono-tabular px-3 py-2 text-[#FCD535]">{c.countryCode}</td>
                        <td className="px-3 py-2 text-[#EAECEF]">{c.name}</td>
                        <td className="px-3 py-2 text-[#929AA5]">{c.region}</td>
                        <td className="font-mono-tabular px-3 py-2 text-[#0ECB81]">{c.currencyCode}</td>
                        <td className="px-3 py-2 text-[#929AA5]">{c.classification}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="rounded-lg border border-[#2B3139] bg-[#1E2329] p-4">
              <h3 className="mb-2 text-sm font-semibold text-[#EAECEF]">
                15 Taksonomi Klasifikasi Indikator Ekonomi
              </h3>
              <div className="grid grid-cols-2 gap-1.5 text-[11px] sm:grid-cols-3">
                {(masterData?.classifications ?? []).map((cl) => (
                  <div key={cl.code} className="rounded border border-[#2B3139]/60 bg-[#0B0E11] px-2.5 py-1.5 text-[#929AA5]">
                    <div className="font-medium text-[#EAECEF]">{cl.label}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      <ModuleIntelligencePanel moduleId="P3.01" />
    </div>
  );
}
