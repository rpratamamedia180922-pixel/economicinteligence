import { useEffect, useState } from "react";
import ExcelJS from "exceljs";
import { jsPDF } from "jspdf";
import { ErrorState, SectionHeader } from "../components/UiPrimitives";
import { apiFetch } from "../lib/apiClient";
import { formatNumber } from "../lib/formatters";
import { flushOfflineQueue, getPendingQueueCount, syncIncrementalFromServer } from "../lib/localIndex";
import { ROLES } from "../lib/rbac";
import { useAppStore } from "../store/useAppStore";

const REPORT_TEMPLATES = [
  { code: "daily_macro_brief", label: "Daily Macro Brief" },
  { code: "weekly_economic_monitor", label: "Weekly Economic Monitor" },
  { code: "monthly_indonesia_outlook", label: "Monthly Indonesia Outlook" },
  { code: "global_economic_outlook", label: "Global Economic Outlook" },
  { code: "industry_economic_report", label: "Industry Economic Report" },
  { code: "commodity_risk_report", label: "Commodity Risk Report" },
  { code: "forecast_report", label: "Macro Forecast Report" },
];

export function ReportsAdminView({ mode = "reports" }: { mode?: "reports" | "administration" }) {
  const { indicators, user, idToken, syncStatus, pendingSyncCount, lastSyncedAt, setSyncMeta, setBootstrap } =
    useAppStore();

  const [reports, setReports] = useState<Array<{ id: string; reportType: string; title: string; period: string; createdAt: string }>>([]);
  const [auditLogs, setAuditLogs] = useState<Array<{ id: string; actorRole: string; action: string; entityType: string; createdAt: string }>>([]);
  const [selectedTemplate, setSelectedTemplate] = useState(REPORT_TEMPLATES[2].code);
  const [reportPeriod, setReportPeriod] = useState("2026-12");
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [selectedRole, setSelectedRole] = useState(user?.role ?? "CFO");

  const loadReportsAndLogs = async () => {
    try {
      const res = await apiFetch<{
        reports: Array<{ id: string; reportType: string; title: string; period: string; createdAt: string }>;
        auditLogs: Array<{ id: string; actorRole: string; action: string; entityType: string; createdAt: string }>;
      }>("/api/v1/reports");
      setReports(res.reports);
      setAuditLogs(res.auditLogs);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal memuat laporan & audit log.");
    }
  };

  useEffect(() => {
    void loadReportsAndLogs();
  }, []);

  const handleGenerateAndSave = async () => {
    setErrorMsg(null);
    setStatusMsg(null);
    const tpl = REPORT_TEMPLATES.find((t) => t.code === selectedTemplate);
    const title = `${tpl?.label ?? selectedTemplate} — ${reportPeriod}`;
    try {
      await apiFetch("/api/v1/reports/generate", {
        method: "POST",
        body: JSON.stringify({
          reportType: selectedTemplate,
          title,
          period: reportPeriod,
          contentJson: {
            scope: "macroeconomic_only",
            indicatorCount: indicators.length,
            snapshotIndicators: indicators.slice(0, 10).map((i) => ({
              code: i.code,
              name: i.name,
              value: i.latestValue,
              unit: i.unit,
            })),
          },
        }),
      });
      setStatusMsg(`Laporan "${title}" berhasil disimpan ke database.`);
      await loadReportsAndLogs();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal membuat laporan.");
    }
  };

  const handleExportPdf = () => {
    const tpl = REPORT_TEMPLATES.find((t) => t.code === selectedTemplate);
    const doc = new jsPDF();
    doc.setFontSize(14);
    doc.text("Economic Intelligence & Macro Analysis OS", 14, 18);
    doc.setFontSize(11);
    doc.text(`${tpl?.label ?? selectedTemplate} (${reportPeriod})`, 14, 26);
    doc.setFontSize(9);
    doc.text(`Cakupan: Indikator Makroekonomi Indonesia & Global`, 14, 33);
    doc.line(14, 36, 196, 36);

    let y = 44;
    for (const ind of indicators.slice(0, 18)) {
      doc.text(
        `${ind.code.padEnd(18)} | ${ind.name.slice(0, 36).padEnd(36)} | ${formatNumber(ind.latestValue)} ${ind.unit}`,
        14,
        y
      );
      y += 6;
      if (y > 275) {
        doc.addPage();
        y = 20;
      }
    }
    doc.save(`${selectedTemplate}_${reportPeriod}.pdf`);
  };

  const handleExportXlsx = async () => {
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet("Macro Intelligence");
    ws.addRow(["Code", "Indicator", "Country", "Latest Date", "Latest Value", "Unit", "Source"]);
    for (const ind of indicators) {
      ws.addRow([
        ind.code,
        ind.name,
        ind.countryCode,
        ind.latestDate ?? "",
        ind.latestValue ?? "",
        ind.unit,
        ind.sourceCode,
      ]);
    }
    const buf = await wb.xlsx.writeBuffer();
    const blob = new Blob([buf], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${selectedTemplate}_${reportPeriod}.xlsx`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportCsv = () => {
    const lines = ["Code,Indicator,Country,Date,Value,Unit,Source"];
    for (const ind of indicators) {
      lines.push(
        `"${ind.code}","${ind.name}","${ind.countryCode}","${ind.latestDate ?? ""}",${ind.latestValue ?? ""},"${ind.unit}","${ind.sourceCode}"`
      );
    }
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${selectedTemplate}_${reportPeriod}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleManualResync = async () => {
    if (!idToken) return;
    setSyncMeta({ status: "syncing" });
    try {
      const flushed = await flushOfflineQueue(idToken);
      const synced = await syncIncrementalFromServer(idToken);
      const pending = await getPendingQueueCount();
      setSyncMeta({
        status: "online",
        pendingCount: pending,
        lastSyncedAt: new Date().toISOString(),
      });
      setStatusMsg(
        `Sinkronisasi IndexedDB selesai (${synced.syncedIndicators} indikator, ${synced.syncedObservations} observasi, ${flushed.processed} antrean offline diproses).`
      );
    } catch (err) {
      setSyncMeta({ status: "failed" });
      setErrorMsg(err instanceof Error ? err.message : "Sinkronisasi manual gagal.");
    }
  };

  const handleSwitchRole = async () => {
    try {
      const updated = await apiFetch<{ role: string; permissions: string[] }>("/api/v1/auth/context", {
        method: "PATCH",
        body: JSON.stringify({ role: selectedRole }),
      });
      if (user) {
        setBootstrap({
          user: { ...user, role: updated.role, permissions: updated.permissions as typeof user.permissions },
          watchlistCodes: useAppStore.getState().watchlistCodes,
        });
      }
      setStatusMsg(`Role RBAC diperbarui ke ${updated.role}.`);
      await loadReportsAndLogs();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal mengubah role RBAC.");
    }
  };

  if (mode === "administration") {
    return (
      <div className="space-y-6">
        <SectionHeader
          title="Administration, RBAC & Local Index Synchronization"
          subtitle="Manajemen 12-role RBAC, status sinkronisasi IndexedDB, dan Audit Trail lengkap"
        />
        {errorMsg && <ErrorState message={errorMsg} />}
        {statusMsg && (
          <div className="rounded-none border border-[#006BA2]/40 bg-[#FFFFFF] px-4 py-3 text-xs text-[#006BA2]">
            {statusMsg}
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="rounded-none border border-[#D6D1C7] bg-[#FFFFFF] p-5">
            <h3 className="text-sm font-semibold text-[#121212]">Role-Based Access Control (12 Roles)</h3>
            <p className="mt-1 text-xs text-[#59554E]">
              Pengguna aktif: {user?.email} · Role saat ini: <strong className="text-[#006BA2]">{user?.role}</strong>
            </p>
            <div className="mt-4 flex gap-2">
              <select
                value={selectedRole}
                onChange={(e) => setSelectedRole(e.target.value)}
                className="flex-1 rounded border border-[#D6D1C7] bg-[#F4F1EA] px-3 py-2 text-xs text-[#121212]"
              >
                {ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={handleSwitchRole}
                className="rounded bg-[#E3120B] px-4 py-2 text-xs font-medium text-white hover:bg-[#C4100A] whitespace-nowrap"
              >
                Terapkan Role
              </button>
            </div>
          </div>

          <div className="rounded-none border border-[#D6D1C7] bg-[#FFFFFF] p-5">
            <h3 className="text-sm font-semibold text-[#121212]">Local Index (IndexedDB) & Sinkronisasi</h3>
            <div className="mt-3 space-y-1.5 text-xs text-[#59554E]">
              <div>
                Status Sinkronisasi: <strong className="text-[#121212]">{syncStatus}</strong>
              </div>
              <div>
                Perubahan Tertunda (Offline Queue):{" "}
                <strong className="font-mono-tabular text-[#121212]">{pendingSyncCount}</strong>
              </div>
              <div>
                Sinkron Terakhir:{" "}
                <strong className="font-mono-tabular text-[#121212]">
                  {lastSyncedAt ? new Date(lastSyncedAt).toLocaleString("id-ID") : "Belum disinkronkan"}
                </strong>
              </div>
            </div>
            <button
              type="button"
              onClick={handleManualResync}
              className="mt-4 rounded border border-[#D6D1C7] bg-[#F7F5F0] px-4 py-2 text-xs font-medium text-[#121212] hover:border-[#006BA2]"
            >
              Manual Resync & Proses Antrean
            </button>
          </div>
        </div>

        <div className="rounded-none border border-[#D6D1C7] bg-[#FFFFFF] p-4">
          <h3 className="mb-3 text-sm font-semibold text-[#121212]">Audit Trail Sistem</h3>
          <div className="max-h-80 overflow-y-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#D6D1C7] text-[#59554E]">
                <tr>
                  <th className="py-2 pr-3 font-medium">Waktu (UTC)</th>
                  <th className="py-2 pr-3 font-medium">Role</th>
                  <th className="py-2 pr-3 font-medium">Aksi</th>
                  <th className="py-2 font-medium">Entitas</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D6D1C7]/50">
                {auditLogs.map((log) => (
                  <tr key={log.id}>
                    <td className="font-mono-tabular py-2 pr-3 text-[#59554E]">
                      {new Date(log.createdAt).toISOString()}
                    </td>
                    <td className="py-2 pr-3 text-[#121212]">{log.actorRole}</td>
                    <td className="font-mono-tabular py-2 pr-3 text-[#E3120B]">{log.action}</td>
                    <td className="py-2 text-[#59554E]">{log.entityType}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Reports & Publications Engine"
        subtitle="7 Template Laporan Makroekonomi dengan Ekspor PDF, XLSX, dan CSV serta Arsip Database"
      />
      {errorMsg && <ErrorState message={errorMsg} />}
      {statusMsg && (
        <div className="rounded-none border border-[#006BA2]/40 bg-[#FFFFFF] px-4 py-3 text-xs text-[#006BA2]">
          {statusMsg}
        </div>
      )}

      <div className="rounded-none border border-[#D6D1C7] bg-[#FFFFFF] p-5">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <select
            value={selectedTemplate}
            onChange={(e) => setSelectedTemplate(e.target.value)}
            className="rounded border border-[#D6D1C7] bg-[#F4F1EA] px-3 py-2 text-xs text-[#121212]"
          >
            {REPORT_TEMPLATES.map((t) => (
              <option key={t.code} value={t.code}>
                {t.label}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={reportPeriod}
            onChange={(e) => setReportPeriod(e.target.value)}
            className="font-mono-tabular rounded border border-[#D6D1C7] bg-[#F4F1EA] px-3 py-2 text-xs text-[#121212]"
            placeholder="Periode (mis. 2026-12)"
          />
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleGenerateAndSave}
              className="rounded bg-[#E3120B] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#C4100A] whitespace-nowrap"
            >
              Simpan Laporan
            </button>
            <button
              type="button"
              onClick={handleExportPdf}
              className="rounded border border-[#D6D1C7] bg-[#F7F5F0] px-3 py-2 text-xs font-medium text-[#121212] hover:border-[#006BA2]"
            >
              PDF
            </button>
            <button
              type="button"
              onClick={handleExportXlsx}
              className="rounded border border-[#D6D1C7] bg-[#F7F5F0] px-3 py-2 text-xs font-medium text-[#121212] hover:border-[#006BA2]"
            >
              XLSX
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              className="rounded border border-[#D6D1C7] bg-[#F7F5F0] px-3 py-2 text-xs font-medium text-[#121212] hover:border-[#006BA2]"
            >
              CSV
            </button>
          </div>
        </div>
      </div>

      <div className="rounded-none border border-[#D6D1C7] bg-[#FFFFFF] p-4">
        <h3 className="mb-3 text-sm font-semibold text-[#121212]">Arsip Laporan Tersimpan ({reports.length})</h3>
        {reports.length === 0 ? (
          <p className="text-xs text-[#59554E]">Belum ada laporan makroekonomi tersimpan. Klik "Simpan Laporan" di atas.</p>
        ) : (
          <div className="divide-y divide-[#D6D1C7]/50 text-xs">
            {reports.map((r) => (
              <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <div>
                  <div className="font-medium text-[#121212]">{r.title}</div>
                  <div className="text-[11px] text-[#59554E]">
                    {r.reportType} · Periode {r.period}
                  </div>
                </div>
                <span className="font-mono-tabular text-[#59554E]">
                  {new Date(r.createdAt).toLocaleString("id-ID")}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
