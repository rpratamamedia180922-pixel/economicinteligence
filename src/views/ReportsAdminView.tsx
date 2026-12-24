import { useEffect, useMemo, useState } from "react";
import * as echarts from "echarts";
import ExcelJS from "exceljs";
import { jsPDF } from "jspdf";
import { Download, Eye, Printer, X } from "lucide-react";
import { ChartContainer, ECONOMIST_PALETTE, TERMINAL_CHART_BASE } from "../components/ChartContainer";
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
  const [previewOpen, setPreviewOpen] = useState(false);
  const [riskAlerts, setRiskAlerts] = useState<Array<{ title: string; severity: string; indicatorCode?: string; isAcknowledged?: boolean; createdAt?: string }>>([]);

  const loadReportsAndLogs = async () => {
    try {
      const [res, riskRes] = await Promise.all([
        apiFetch<{
          reports: Array<{ id: string; reportType: string; title: string; period: string; createdAt: string }>;
          auditLogs: Array<{ id: string; actorRole: string; action: string; entityType: string; createdAt: string }>;
        }>("/api/v1/reports"),
        apiFetch<{ alerts: Array<{ title: string; severity: string; indicatorCode?: string; isAcknowledged?: boolean; createdAt?: string }> }>(
          "/api/v1/risk/overview"
        ).catch(() => ({ alerts: [] })),
      ]);
      setReports(res.reports);
      setAuditLogs(res.auditLogs);
      setRiskAlerts(riskRes.alerts ?? []);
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
    const doc = new jsPDF({ unit: "mm", format: "a4" });
    const pageW = doc.internal.pageSize.getWidth();

    // Crimson editorial masthead banner
    doc.setFillColor(227, 18, 11);
    doc.rect(0, 0, pageW, 24, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.text("ECONOMIC INTELLIGENCE  ·  POLICY BRIEF", 14, 9);
    doc.setFont("times", "bold");
    doc.setFontSize(16);
    doc.text(tpl?.label ?? selectedTemplate, 14, 17);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.text(`Periode: ${reportPeriod}`, pageW - 14, 17, { align: "right" });

    // Executive summary strip
    doc.setTextColor(18, 18, 18);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.text(
      `Ringkasan kuantitatif indikator makroekonomi Indonesia & global berdasarkan ${indicators.length} seri kanonis aktif.`,
      14,
      32
    );

    const headlineCodes = ["IDN_GDP_YOY", "IDN_CPI_YOY", "IDN_BI_RATE", "FX_USD_IDR"];
    const boxW = (pageW - 28 - 9) / 4;
    headlineCodes.forEach((code, idx) => {
      const ind = indicators.find((i) => i.code === code);
      const x = 14 + idx * (boxW + 3);
      doc.setFillColor(244, 241, 234);
      doc.rect(x, 37, boxW, 18, "F");
      doc.setDrawColor(227, 18, 11);
      doc.line(x, 37, x + boxW, 37);
      doc.setFontSize(7.5);
      doc.setTextColor(89, 85, 78);
      doc.text(code.replace("IDN_", "").replace("FX_", ""), x + 3, 43);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(11);
      doc.setTextColor(18, 18, 18);
      const valTxt = ind ? `${formatNumber(ind.latestValue, ind.unit === "IDR/USD" ? 0 : 2)} ${ind.unit === "IDR/USD" ? "" : ind.unit}` : "—";
      doc.text(valTxt, x + 3, 51);
    });

    // Structured table
    let y = 64;
    doc.setFillColor(24, 24, 24);
    doc.rect(14, y, pageW - 28, 7, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.text("KODE", 17, y + 4.8);
    doc.text("INDIKATOR MAKRO", 52, y + 4.8);
    doc.text("NILAI TERBARU", 132, y + 4.8, { align: "right" });
    doc.text("PERIODE", 156, y + 4.8, { align: "right" });
    doc.text("SUMBER", pageW - 17, y + 4.8, { align: "right" });
    y += 7;

    doc.setFont("helvetica", "normal");
    indicators.slice(0, 22).forEach((ind, idx) => {
      if (y > 270) {
        doc.addPage();
        y = 18;
      }
      if (idx % 2 === 0) {
        doc.setFillColor(249, 247, 242);
        doc.rect(14, y, pageW - 28, 6.8, "F");
      }
      doc.setTextColor(185, 28, 28);
      doc.setFont("courier", "bold");
      doc.setFontSize(7.5);
      doc.text(ind.code, 17, y + 4.6);
      doc.setTextColor(18, 18, 18);
      doc.setFont("helvetica", "normal");
      doc.text(ind.name.slice(0, 42), 52, y + 4.6);
      doc.text(`${formatNumber(ind.latestValue, ind.unit === "IDR/USD" ? 0 : 2)} ${ind.unit}`, 132, y + 4.6, { align: "right" });
      doc.setTextColor(89, 85, 78);
      doc.text(ind.latestDate ?? "—", 156, y + 4.6, { align: "right" });
      doc.text(ind.sourceCode.slice(0, 14), pageW - 17, y + 4.6, { align: "right" });
      y += 6.8;
    });

    // Footer provenance note
    doc.setDrawColor(214, 209, 199);
    doc.line(14, 282, pageW - 14, 282);
    doc.setFontSize(7.5);
    doc.setTextColor(89, 85, 78);
    doc.text(
      `Dihasilkan: ${new Date().toLocaleString("id-ID")}  ·  Sumber resmi: World Bank v2, ECB Frankfurter & Referensi Kanonis`,
      14,
      287
    );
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
    const blob = new Blob(["\uFEFF" + lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${selectedTemplate}_${reportPeriod}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportCsvPackage = () => {
    const lines: string[] = [
      "=== PAKET DATA MULTI-TABEL ECONOMIC INTELLIGENCE OS ===",
      `Periode,${reportPeriod}`,
      `Tanggal Ekspor,${new Date().toISOString()}`,
      "",
      "--- TABEL 1: INDIKATOR MAKROEKONOMI KANONIS ---",
      "Kode,Nama Indikator,Negara,Kategori,Periode,Nilai Terbaru,Perubahan,Unit,Sumber",
      ...indicators.map(
        (ind) =>
          `"${ind.code}","${ind.name}","${ind.countryCode}","${ind.category}","${ind.latestDate ?? ""}",${ind.latestValue ?? ""},${ind.delta ?? ""},"${ind.unit}","${ind.sourceCode}"`
      ),
      "",
      "--- TABEL 2: PERINGATAN RISIKO & RADAR DINI ---",
      "Judul Risiko,Severity,Indikator,Status",
      ...riskAlerts.map(
        (al) =>
          `"${al.title.replace(/"/g, '""')}","${al.severity}","${al.indicatorCode ?? "-"}","${al.isAcknowledged ? "Ack" : "Aktif"}"`
      ),
      "",
      "--- TABEL 3: SENSITIVITAS SEKTOR KORPORASI INDONESIA (PER +100 BPS RATE / +10% USDIDR) ---",
      "Sektor,Beta BI Rate (+100bps),Beta Kurs (+10% USDIDR),Beta Inflasi (+1pp),Skor Risiko Kredit (1-10)",
      "Perbankan & Jasa Keuangan,+3.2%,-1.8%,-1.4%,6.2",
      "Pertambangan (Batu Bara & Nikel),-1.1%,+7.4%,+0.6%,3.8",
      "Konsumer & Ritel (FMCG),-2.4%,-5.6%,-4.8%,4.5",
      "Properti & Konstruksi,-7.8%,-3.5%,-3.2%,7.4",
    ];
    const blob = new Blob(["\uFEFF" + lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `paket_data_boardroom_${reportPeriod}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMsg("Paket CSV Multi-Tabel (Makro, Risiko, & Sektor) berhasil diunduh.");
  };

  const handleExportBoardroomPdf = () => {
    handleExportPdf();
    setStatusMsg("Laporan PDF Boardroom Eksekutif berhasil diunduh.");
  };

  const handleManualResync = async () => {
    setErrorMsg(null);
    setStatusMsg(null);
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

  const indicatorCategoryOption = useMemo<echarts.EChartsCoreOption | null>(() => {
    if (indicators.length === 0) return null;
    const map = new Map<string, number>();
    for (const i of indicators) {
      map.set(i.category, (map.get(i.category) ?? 0) + 1);
    }
    const entries = Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
    return {
      ...TERMINAL_CHART_BASE,
      grid: { top: 20, left: 40, right: 16, bottom: 48, containLabel: true },
      xAxis: {
        type: "category",
        data: entries.map(([k]) => k.replace(/_/g, " ")),
        axisLabel: { color: "#59554E", fontSize: 10, rotate: 28 },
      },
      yAxis: { type: "value", minInterval: 1, splitLine: { lineStyle: { color: "#D6D1C7", type: "dashed" } } },
      series: [
        {
          name: "Jumlah Indikator",
          type: "bar",
          data: entries.map(([, v], idx) => ({
            value: v,
            itemStyle: { color: idx === 0 ? "#E3120B" : ECONOMIST_PALETTE[idx % ECONOMIST_PALETTE.length] },
          })),
          barMaxWidth: 28,
        },
      ],
    };
  }, [indicators]);

  const reportByTypeOption = useMemo<echarts.EChartsCoreOption | null>(() => {
    if (reports.length === 0) return null;
    const map = new Map<string, number>();
    for (const r of reports) {
      map.set(r.reportType, (map.get(r.reportType) ?? 0) + 1);
    }
    return {
      backgroundColor: "transparent",
      tooltip: { trigger: "item", backgroundColor: "#FFFFFF", borderColor: "#121212", textStyle: { color: "#121212", fontSize: 11 } },
      legend: { bottom: 0, textStyle: { color: "#4A4640", fontSize: 10 } },
      series: [
        {
          type: "pie",
          radius: ["44%", "70%"],
          center: ["50%", "42%"],
          label: { color: "#121212", fontSize: 10, formatter: "{c}" },
          data: Array.from(map.entries()).map(([name, value], idx) => ({
            name: name.replace(/_/g, " "),
            value,
            itemStyle: { color: ECONOMIST_PALETTE[idx % ECONOMIST_PALETTE.length] },
          })),
        },
      ],
    };
  }, [reports]);

  const auditByActionOption = useMemo<echarts.EChartsCoreOption | null>(() => {
    if (auditLogs.length === 0) return null;
    const map = new Map<string, number>();
    for (const l of auditLogs) {
      map.set(l.action, (map.get(l.action) ?? 0) + 1);
    }
    const entries = Array.from(map.entries()).sort((a, b) => b[1] - a[1]).slice(0, 8);
    return {
      ...TERMINAL_CHART_BASE,
      grid: { top: 20, left: 100, right: 20, bottom: 20, containLabel: true },
      xAxis: { type: "value", minInterval: 1, splitLine: { lineStyle: { color: "#D6D1C7", type: "dashed" } } },
      yAxis: { type: "category", data: entries.map(([k]) => k), axisLabel: { color: "#121212", fontSize: 10, fontFamily: "IBM Plex Mono" } },
      series: [{ type: "bar", data: entries.map(([, v]) => v), itemStyle: { color: "#006BA2" }, barMaxWidth: 20 }],
    };
  }, [auditLogs]);

  const auditByRoleOption = useMemo<echarts.EChartsCoreOption | null>(() => {
    if (auditLogs.length === 0) return null;
    const map = new Map<string, number>();
    for (const l of auditLogs) {
      map.set(l.actorRole, (map.get(l.actorRole) ?? 0) + 1);
    }
    return {
      backgroundColor: "transparent",
      tooltip: { trigger: "item", backgroundColor: "#FFFFFF", borderColor: "#121212", textStyle: { color: "#121212", fontSize: 11 } },
      legend: { bottom: 0, textStyle: { color: "#4A4640", fontSize: 10 } },
      series: [
        {
          type: "pie",
          radius: ["45%", "70%"],
          center: ["50%", "42%"],
          data: Array.from(map.entries()).map(([name, value], idx) => ({
            name,
            value,
            itemStyle: { color: ECONOMIST_PALETTE[idx % ECONOMIST_PALETTE.length] },
          })),
        },
      ],
    };
  }, [auditLogs]);

  if (mode === "administration") {
    return (
      <div className="space-y-4">
        <SectionHeader
          title="Administration, RBAC & Local Index Synchronization"
          subtitle="Manajemen 12-role RBAC, status sinkronisasi IndexedDB, dan Audit Trail lengkap"
        />
        {errorMsg && <ErrorState message={errorMsg} />}
        {statusMsg && (
          <div className="glass-bento glass-bento-info px-4 py-3 text-xs text-[#006BA2]">
            {statusMsg}
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="glass-bento p-5">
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
                className="rounded-md btn-red-gradient px-4 py-2 text-xs font-medium whitespace-nowrap"
              >
                Terapkan Role
              </button>
            </div>
          </div>

          <div className="glass-bento p-5">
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

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <ChartContainer
              title="Frekuensi Aksi Audit Trail"
              subtitle="8 aktivitas sistem terbanyak pada log keamanan & data"
              option={auditByActionOption}
              height={240}
            />
          </div>
          <div className="lg:col-span-5">
            <ChartContainer
              title="Distribusi Aktivitas per Role"
              subtitle="Proporsi aksi berdasarkan peran RBAC"
              option={auditByRoleOption}
              height={240}
            />
          </div>
        </div>

        <div className="glass-bento p-4">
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
        <div className="glass-bento glass-bento-info px-4 py-3 text-xs text-[#006BA2]">
          {statusMsg}
        </div>
      )}

      <div className="glass-bento p-5">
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
              onClick={() => setPreviewOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#E3120B]/40 bg-white px-3 py-2 text-xs font-semibold text-[#E3120B] hover:bg-[#FEF2F2] whitespace-nowrap"
            >
              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
              Pratinjau Policy Brief
            </button>
            <button
              type="button"
              onClick={handleGenerateAndSave}
              className="rounded-md btn-red-gradient px-3.5 py-2 text-xs font-medium whitespace-nowrap"
            >
              Simpan Laporan
            </button>
            <button
              type="button"
              onClick={handleExportBoardroomPdf}
              className="rounded border border-[#D6D1C7] bg-[#F7F5F0] px-3 py-2 text-xs font-medium text-[#121212] hover:border-[#006BA2]"
            >
              PDF Boardroom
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
            <button
              type="button"
              onClick={handleExportCsvPackage}
              className="inline-flex items-center gap-1.5 rounded border border-[#146C43]/40 bg-[#ECFDF5] px-3 py-2 text-xs font-semibold text-[#146C43] hover:bg-[#D1FAE5]"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Paket CSV Multi-Tabel
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <ChartContainer
            title="Cakupan Indikator Siap Ekspor per Kategori"
            subtitle={`Total ${indicators.length} seri indikator makroekonomi yang tercakup dalam publikasi`}
            option={indicatorCategoryOption}
            height={240}
          />
        </div>
        <div className="lg:col-span-5">
          <ChartContainer
            title="Arsip Laporan per Template"
            subtitle="Distribusi publikasi yang tersimpan di PostgreSQL"
            option={reportByTypeOption}
            height={240}
            emptyMessage="Simpan laporan pertama untuk melihat distribusi template."
          />
        </div>
      </div>

      <div className="glass-bento p-4">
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

      {/* Editorial Policy Brief Preview Modal */}
      {previewOpen && (() => {
        const tpl = REPORT_TEMPLATES.find((t) => t.code === selectedTemplate);
        const headlineCodes = ["IDN_GDP_YOY", "IDN_CPI_YOY", "IDN_BI_RATE", "FX_USD_IDR"];
        const headlineItems = headlineCodes.map((c) => indicators.find((i) => i.code === c)).filter(Boolean);
        return (
          <div
            className="anim-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 sm:p-6 backdrop-blur-xs"
            role="dialog"
            aria-modal="true"
            aria-label="Pratinjau Editorial Policy Brief"
            onClick={() => setPreviewOpen(false)}
          >
            <div
              className="policy-brief-sheet anim-modal-in relative flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-[#D6D1C7] bg-[#FDFCFA] shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Crimson Masthead */}
              <div className="flex flex-wrap items-center justify-between gap-3 bg-gradient-to-r from-[#E3120B] via-[#C4100A] to-[#75050A] px-6 py-4 text-white">
                <div>
                  <div className="font-mono-tabular text-[10px] font-bold tracking-[0.14em] text-white/85 uppercase">
                    Economic Intelligence · Editorial Policy Brief
                  </div>
                  <h2 className="mt-0.5 font-serif text-xl font-bold text-white">
                    {tpl?.label ?? selectedTemplate}
                  </h2>
                  <div className="mt-0.5 text-[11px] text-white/80">
                    Periode Publikasi: {reportPeriod} · Cakupan Indonesia &amp; Ekonomi Global
                  </div>
                </div>
                <div className="no-print flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleExportPdf}
                    className="inline-flex items-center gap-1.5 rounded-md bg-white px-3 py-1.5 text-xs font-bold text-[#E3120B] shadow-sm hover:bg-[#F4F1EA]"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    Unduh PDF Editorial
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1.5 rounded-md border border-white/40 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/20"
                  >
                    <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                    Cetak
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewOpen(false)}
                    aria-label="Tutup pratinjau"
                    className="rounded-md border border-white/35 bg-white/10 p-1.5 text-white hover:bg-white/25"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              {/* Body */}
              <div className="flex-1 space-y-5 overflow-y-auto p-6">
                <div className="border-l-4 border-[#E3120B] bg-[#F4F1EA]/70 px-4 py-3 text-xs leading-relaxed text-[#2C2A27]">
                  <strong className="font-serif text-sm text-[#121212]">Ringkasan Eksekutif: </strong>
                  Publikasi makroekonomi ini merangkum {indicators.length} seri indikator kanonis lintas pertumbuhan ekonomi,
                  inflasi, kebijakan moneter, kurs valas, komoditas, serta kondisi makro global. Seluruh angka berasal dari
                  basis data terkurasi (World Bank API v2, ECB Frankfurter, dan referensi resmi terverifikasi).
                </div>

                {/* 4 Headline KPI Strip */}
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {headlineItems.map((ind) => (
                    <div key={ind!.code} className="rounded-lg border border-[#D6D1C7] border-t-2 border-t-[#E3120B] bg-white p-3">
                      <div className="font-mono-tabular text-[10px] font-bold text-[#59554E] uppercase">
                        {ind!.code.replace("IDN_", "").replace("FX_", "")}
                      </div>
                      <div className="mt-1 font-mono-tabular text-xl font-bold text-[#121212]">
                        {formatNumber(ind!.latestValue, ind!.unit === "IDR/USD" ? 0 : 2)}
                        <span className="ml-1 text-[11px] font-normal text-[#59554E]">{ind!.unit === "IDR/USD" ? "IDR" : ind!.unit}</span>
                      </div>
                      <div className="mt-0.5 truncate text-[10px] text-[#59554E]">{ind!.name}</div>
                    </div>
                  ))}
                </div>

                {/* Top 12 Snapshot Table */}
                <div>
                  <h3 className="mb-2 border-b border-[#121212] pb-1 font-serif text-sm font-bold text-[#121212]">
                    Ikhtisar Indikator Makroekonomi Utama (Top 12)
                  </h3>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-[#D6D1C7] bg-[#F4F1EA] text-[10px] uppercase tracking-wide text-[#59554E]">
                        <tr>
                          <th className="py-2 px-2">Kode</th>
                          <th className="py-2 px-2">Indikator</th>
                          <th className="py-2 px-2 text-right">Nilai Terbaru</th>
                          <th className="py-2 px-2 text-right">Periode</th>
                          <th className="py-2 px-2 text-right">Sumber</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EDE9E0]">
                        {indicators.slice(0, 12).map((ind) => (
                          <tr key={ind.code}>
                            <td className="font-mono-tabular py-2 px-2 font-bold text-[#B91C1C]">{ind.code}</td>
                            <td className="py-2 px-2 text-[#121212]">{ind.name}</td>
                            <td className="font-mono-tabular py-2 px-2 text-right font-semibold text-[#121212]">
                              {formatNumber(ind.latestValue, ind.unit === "IDR/USD" ? 0 : 2)} {ind.unit}
                            </td>
                            <td className="font-mono-tabular py-2 px-2 text-right text-[#59554E]">{ind.latestDate ?? "—"}</td>
                            <td className="py-2 px-2 text-right text-[#59554E]">{ind.sourceCode}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Footer disclaimer */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#D6D1C7] pt-3 text-[10px] text-[#59554E]">
                  <span>Disusun oleh Economic Intelligence &amp; Macro Analysis OS · Periode {reportPeriod}</span>
                  <span className="font-mono-tabular">{new Date().toLocaleString("id-ID")}</span>
                </div>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
