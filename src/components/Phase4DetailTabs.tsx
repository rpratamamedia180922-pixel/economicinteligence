import { useState } from "react";
import ExcelJS from "exceljs";
import { jsPDF } from "jspdf";
import { ChartContainer } from "./ChartContainer";
import type * as echarts from "echarts";
import { useAppStore } from "../store/useAppStore";

export type DetailTabId =
  | "overview"
  | "data"
  | "analytics"
  | "visualization"
  | "narrative"
  | "methodology"
  | "research_notes"
  | "history"
  | "export";

const TABS: Array<{ id: DetailTabId; label: string }> = [
  { id: "overview", label: "Overview" },
  { id: "data", label: "Data" },
  { id: "analytics", label: "Analytics" },
  { id: "visualization", label: "Visualization" },
  { id: "narrative", label: "Narrative" },
  { id: "methodology", label: "Methodology" },
  { id: "research_notes", label: "Research Notes" },
  { id: "history", label: "History" },
  { id: "export", label: "Export" },
];

export interface FinancialLine16Row {
  lineItem: string;
  unit: "IDR" | "%";
  historicalActual: number;
  estimatedImpactDelta: number;
  forecastAnalytical: number;
  scenarioSimulationStress: number;
  macroDriverChannel: string;
}

export interface Phase4DetailTabsProps {
  moduleCode: string;
  moduleTitle: string;
  overviewContent: React.ReactNode;
  analyticsContent: React.ReactNode;
  dataRows: Array<Record<string, string | number | null | undefined>>;
  chartTitle: string;
  chartSubtitle: string;
  chartOption: echarts.EChartsCoreOption | null;
  narrativeData?: any;
  methodology?: {
    title: string;
    formula: string;
    assumptions: string[];
    limitations: string[];
    source: string;
    vintage: string;
    modelVersion: string;
  };
  financial16Lines?: FinancialLine16Row[];
  readOnlyNotice?: string;
  historyRows?: Array<{
    id: string;
    label: string;
    period?: string;
    metric?: string;
    status?: string;
    timestamp?: string;
  }>;
  onSaveResearchNote?: (payload: { title: string; content: string; stepNumber: number }) => Promise<void>;
  exportPayload: Record<string, unknown>;
}

export function Phase4DetailTabs({
  moduleCode,
  moduleTitle,
  overviewContent,
  analyticsContent,
  dataRows,
  chartTitle,
  chartSubtitle,
  chartOption,
  narrativeData,
  methodology,
  historyRows = [],
  onSaveResearchNote,
  exportPayload,
}: Phase4DetailTabsProps) {
  const { user } = useAppStore();
  const [activeTab, setActiveTab] = useState<DetailTabId>("overview");
  const [noteTitle, setNoteTitle] = useState("");
  const [noteContent, setNoteContent] = useState("");
  const [noteStep, setNoteStep] = useState(1);
  const [noteStatus, setNoteStatus] = useState<string | null>(null);
  const [exportStatus, setExportStatus] = useState<string | null>(null);

  const canExport = Boolean(user?.permissions.includes("generate_reports"));

  const handleSaveNote = async () => {
    if (!onSaveResearchNote) return;
    if (!noteTitle.trim() || !noteContent.trim()) {
      setNoteStatus("Judul dan isi catatan riset wajib diisi.");
      return;
    }
    try {
      await onSaveResearchNote({ title: noteTitle.trim(), content: noteContent.trim(), stepNumber: noteStep });
      setNoteTitle("");
      setNoteContent("");
      setNoteStatus("Catatan riset tersimpan permanen ke PostgreSQL Workspace.");
    } catch (err) {
      setNoteStatus(err instanceof Error ? err.message : "Gagal menyimpan catatan.");
    }
  };

  const handleExportPdf = () => {
    if (!canExport) return;
    const doc = new jsPDF({ unit: "pt", format: "a4" });
    doc.setFontSize(15);
    doc.text(`${moduleCode} — ${moduleTitle}`, 40, 48);
    doc.setFontSize(10);
    doc.text(`Laporan Riset Makroekonomi | Tanggal: ${new Date().toISOString().slice(0, 10)}`, 40, 68);
    doc.text(`Versi Model: ${methodology?.modelVersion ?? "4.0.0"} | Sumber: ${methodology?.source ?? "PostgreSQL Live"}`, 40, 84);

    let y = 115;
    if (narrativeData?.level1Descriptive?.narrative) {
      const blocks = [
        ["Level 1 (Descriptive)", narrativeData.level1Descriptive.narrative],
        ["Level 2 (Diagnostic)", narrativeData.level2Diagnostic?.narrative ?? ""],
        ["Level 3 (Causal)", narrativeData.level3Causal?.narrative ?? ""],
        ["Level 4 (Predictive)", narrativeData.level4Predictive?.narrative ?? ""],
        ["Level 5 (Prescriptive)", narrativeData.level5Prescriptive?.narrative ?? ""],
      ];
      for (const [hdr, txt] of blocks) {
        if (!txt) continue;
        doc.setFontSize(11);
        doc.text(hdr, 40, y);
        y += 15;
        doc.setFontSize(9);
        const lines = doc.splitTextToSize(String(txt), 515);
        doc.text(lines, 40, y);
        y += lines.length * 12 + 12;
        if (y > 740) {
          doc.addPage();
          y = 48;
        }
      }
    }

    if (dataRows.length > 0) {
      if (y > 680) {
        doc.addPage();
        y = 48;
      }
      doc.setFontSize(11);
      doc.text("Sampel Data Observasi / Hasil:", 40, y);
      y += 16;
      doc.setFontSize(8);
      for (const row of dataRows.slice(0, 18)) {
        const line = Object.entries(row)
          .slice(0, 5)
          .map(([k, v]) => `${k}: ${v ?? "-"}`)
          .join(" | ");
        doc.text(line.slice(0, 105), 40, y);
        y += 12;
        if (y > 760) {
          doc.addPage();
          y = 48;
        }
      }
    }

    doc.save(`${moduleCode}_${new Date().toISOString().slice(0, 10)}.pdf`);
    setExportStatus("Berkas PDF berhasil diunduh.");
  };

  const handleExportXlsx = async () => {
    if (!canExport) return;
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet("Data & Results");
    if (dataRows.length > 0) {
      const cols = Object.keys(dataRows[0]);
      ws.addRow(cols);
      for (const r of dataRows) {
        ws.addRow(cols.map((c) => r[c] ?? ""));
      }
    } else {
      ws.addRow(["Module", "Timestamp", "PayloadJSON"]);
      ws.addRow([moduleCode, new Date().toISOString(), JSON.stringify(exportPayload).slice(0, 5000)]);
    }

    const buf = await wb.xlsx.writeBuffer();
    const blob = new Blob([buf], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${moduleCode}_${new Date().toISOString().slice(0, 10)}.xlsx`;
    a.click();
    URL.revokeObjectURL(url);
    setExportStatus("Berkas XLSX berhasil diunduh.");
  };

  const dataCols = dataRows.length > 0 ? Object.keys(dataRows[0]) : [];

  return (
    <div className="mt-6 rounded-none border border-[#D6D1C7] bg-[#FFFFFF]">
      {/* 9-Tab Header Switcher */}
      <div className="flex items-center justify-between gap-2 overflow-x-auto border-b border-[#D6D1C7] px-3 py-2">
        <div className="flex items-center gap-1">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`whitespace-nowrap rounded px-3 py-1.5 text-xs font-medium transition-colors ${
                activeTab === t.id
                  ? "bg-[#E3120B] text-white"
                  : "text-[#59554E] hover:bg-[#FAF8F4] hover:text-[#121212]"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <span className="font-mono-tabular hidden text-[11px] text-[#59554E] xl:inline">
          {moduleCode} · v{methodology?.modelVersion ?? "4.0.0"}
        </span>
      </div>

      <div className="p-4">
        {activeTab === "overview" && overviewContent}

        {activeTab === "data" && (
          <div>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#59554E]">
              <span>
                Dataset Observasi & Output ({dataRows.length} baris) · Sumber:{" "}
                <strong className="text-[#121212]">{methodology?.source ?? "PostgreSQL Live"}</strong>
              </span>
              <span className="font-mono-tabular">Vintage: {methodology?.vintage ?? "latest"}</span>
            </div>
            {dataRows.length === 0 ? (
              <div className="rounded border border-[#D6D1C7] bg-[#F4F1EA] p-6 text-center text-xs text-[#59554E]">
                Jalankan analisis pada modul ini untuk menampilkan tabel observasi dan hasil perhitungan.
              </div>
            ) : (
              <div className="max-h-96 overflow-auto rounded border border-[#D6D1C7]">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 bg-[#F7F5F0] text-[#59554E]">
                    <tr>
                      {dataCols.map((c) => (
                        <th key={c} className="whitespace-nowrap px-3 py-2 font-medium">
                          {c}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#D6D1C7] bg-[#F4F1EA]">
                    {dataRows.slice(0, 60).map((row, idx) => (
                      <tr key={idx} className="hover:bg-[#FAF8F4]">
                        {dataCols.map((c) => (
                          <td key={c} className="font-mono-tabular whitespace-nowrap px-3 py-1.5 text-[#121212]">
                            {String(row[c] ?? "—")}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {activeTab === "analytics" && analyticsContent}

        {activeTab === "visualization" && (
          <ChartContainer title={chartTitle} subtitle={chartSubtitle} option={chartOption} height={340} />
        )}

        {activeTab === "narrative" && (
          <div className="space-y-4">
            {!narrativeData ? (
              <div className="rounded border border-[#D6D1C7] bg-[#F4F1EA] p-5 text-xs text-[#59554E]">
                Narasi 5-Level belum dimuat untuk konteks ini.
              </div>
            ) : (
              <>
                {[
                  { lvl: narrativeData.level1Descriptive, color: "border-[#006BA2]/50" },
                  { lvl: narrativeData.level2Diagnostic, color: "border-[#E3120B]/50" },
                  { lvl: narrativeData.level3Causal, color: "border-[#B45309]/50" },
                  { lvl: narrativeData.level4Predictive, color: "border-[#3EBCD2]/50" },
                  { lvl: narrativeData.level5Prescriptive, color: "border-[#B91C1C]/50" },
                ].map(
                  (item, idx) =>
                    item.lvl && (
                      <div key={idx} className={`rounded border-l-2 ${item.color} bg-[#F4F1EA] p-4`}>
                        <div className="text-xs font-semibold text-[#121212]">{item.lvl.title}</div>
                        <p className="mt-1.5 text-xs leading-relaxed text-[#D7E0F1]">{item.lvl.narrative}</p>
                        {item.lvl.recommendedActions && (
                          <div className="mt-3 space-y-2">
                            {item.lvl.recommendedActions.map((act: any, ai: number) => (
                              <div key={ai} className="rounded border border-[#D6D1C7] bg-[#FFFFFF] p-2.5 text-[11px]">
                                <div className="flex flex-wrap items-center justify-between gap-2 font-semibold text-[#121212]">
                                  <span>{act.action}</span>
                                  <span className="font-mono-tabular text-[#006BA2]">
                                    {act.priority} · {act.responsibleOwner} · {act.timeline}
                                  </span>
                                </div>
                                <div className="mt-1 text-[#59554E]">
                                  Dampak: {act.expectedImpact} | Biaya: {act.costOfAction}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )
                )}

                {narrativeData.epistemicBoundary && (
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                    <div className="rounded border border-[#D6D1C7] bg-[#F4F1EA] p-3 text-xs">
                      <div className="font-semibold text-[#006BA2]">Observed Facts (Data Aktual)</div>
                      <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[#59554E]">
                        {(narrativeData.epistemicBoundary.observedFacts ?? []).map((x: string, i: number) => (
                          <li key={i}>{x}</li>
                        ))}
                      </ul>
                    </div>
                    <div className="rounded border border-[#D6D1C7] bg-[#F4F1EA] p-3 text-xs">
                      <div className="font-semibold text-[#B45309]">Model Estimates & Hypotheses</div>
                      <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[#59554E]">
                        {[...(narrativeData.epistemicBoundary.modelEstimates ?? []), ...(narrativeData.epistemicBoundary.hypotheses ?? [])].map(
                          (x: string, i: number) => (
                            <li key={i}>{x}</li>
                          )
                        )}
                      </ul>
                    </div>
                    <div className="rounded border border-[#D6D1C7] bg-[#F4F1EA] p-3 text-xs">
                      <div className="font-semibold text-[#E3120B]">Forecasts & Recommendations</div>
                      <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[#59554E]">
                        {[...(narrativeData.epistemicBoundary.forecasts ?? []), ...(narrativeData.epistemicBoundary.recommendations ?? [])].map(
                          (x: string, i: number) => (
                            <li key={i}>{x}</li>
                          )
                        )}
                      </ul>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {activeTab === "methodology" && (
          <div className="space-y-3 text-xs">
            <div className="rounded border border-[#D6D1C7] bg-[#F4F1EA] p-4">
              <div className="font-semibold text-[#121212]">{methodology?.title ?? moduleTitle}</div>
              <div className="font-mono-tabular mt-2 rounded bg-[#FFFFFF] p-2.5 text-[#006BA2]">
                {methodology?.formula ?? "Formula ekonometrika terstandar."}
              </div>
            </div>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <div className="rounded border border-[#D6D1C7] bg-[#F4F1EA] p-4">
                <div className="font-semibold text-[#121212]">Asumsi Identifikasi</div>
                <ul className="mt-2 list-disc space-y-1 pl-4 text-[#59554E]">
                  {(methodology?.assumptions ?? ["Observasi selaras tanpa zero-filling"]).map((a, i) => (
                    <li key={i}>{a}</li>
                  ))}
                </ul>
              </div>
              <div className="rounded border border-[#D6D1C7] bg-[#F4F1EA] p-4">
                <div className="font-semibold text-[#B45309]">Keterbatasan & Caveats</div>
                <ul className="mt-2 list-disc space-y-1 pl-4 text-[#59554E]">
                  {(methodology?.limitations ?? ["Asosiasi historis tidak otomatis menjadi kausalitas tunggal"]).map((l, i) => (
                    <li key={i}>{l}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        )}

        {activeTab === "research_notes" && (
          <div className="space-y-3 text-xs">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <input
                type="text"
                value={noteTitle}
                onChange={(e) => setNoteTitle(e.target.value)}
                placeholder="Judul catatan analisis..."
                className="rounded border border-[#D6D1C7] bg-[#F4F1EA] px-3 py-2 text-[#121212] outline-none focus:border-[#E3120B] md:col-span-2"
              />
              <select
                value={noteStep}
                onChange={(e) => setNoteStep(Number(e.target.value))}
                className="rounded border border-[#D6D1C7] bg-[#F4F1EA] px-3 py-2 text-[#121212]"
              >
                {Array.from({ length: 12 }, (_, i) => i + 1).map((st) => (
                  <option key={st} value={st}>
                    Step {st} Riset Institusional
                  </option>
                ))}
              </select>
            </div>
            <textarea
              rows={3}
              value={noteContent}
              onChange={(e) => setNoteContent(e.target.value)}
              placeholder="Catat temuan ekonomi, hipotesis, bukti pendukung, dan keterbatasan identifikasi..."
              className="w-full rounded border border-[#D6D1C7] bg-[#F4F1EA] px-3 py-2 text-[#121212] outline-none focus:border-[#E3120B]"
            />
            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={handleSaveNote}
                className="rounded bg-[#E3120B] px-4 py-2 font-medium text-white hover:bg-[#C4100A]"
              >
                Simpan ke Research Workspace
              </button>
              {noteStatus && <span className="text-[#006BA2]">{noteStatus}</span>}
            </div>
          </div>
        )}

        {activeTab === "history" && (
          <div>
            {historyRows.length === 0 ? (
              <div className="rounded border border-[#D6D1C7] bg-[#F4F1EA] p-5 text-xs text-[#59554E]">
                Belum ada riwayat kalkulasi tersimpan untuk modul ini.
              </div>
            ) : (
              <div className="overflow-x-auto rounded border border-[#D6D1C7]">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F7F5F0] text-[#59554E]">
                    <tr>
                      <th className="px-3 py-2">Analisis / Metode</th>
                      <th className="px-3 py-2">Periode</th>
                      <th className="px-3 py-2">Ringkasan Hasil</th>
                      <th className="px-3 py-2">Status</th>
                      <th className="px-3 py-2">Waktu Eksekusi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#D6D1C7] bg-[#F4F1EA]">
                    {historyRows.map((h) => (
                      <tr key={h.id}>
                        <td className="px-3 py-2 font-medium text-[#121212]">{h.label}</td>
                        <td className="font-mono-tabular px-3 py-2 text-[#59554E]">{h.period ?? "latest"}</td>
                        <td className="font-mono-tabular px-3 py-2 text-[#006BA2]">{h.metric ?? "—"}</td>
                        <td className="px-3 py-2 text-[#B45309]">{h.status ?? "validated"}</td>
                        <td className="font-mono-tabular px-3 py-2 text-[#59554E]">
                          {h.timestamp ? h.timestamp.slice(0, 19).replace("T", " ") : "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {activeTab === "export" && (
          <div className="space-y-3 text-xs">
            <p className="text-[#59554E]">
              Ekspor hasil {moduleCode} ke format institusional PDF (ringkasan narasi & sampel tabel) atau XLSX (dataset observasi makroekonomi terstruktur).
            </p>
            {!canExport ? (
              <div className="rounded border border-[#B45309]/40 bg-[#F4F1EA] p-3 text-[#B45309]">
                Akses ekspor dibatasi. Peran Anda tidak memiliki izin generate_reports.
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={handleExportPdf}
                  className="rounded bg-[#E3120B] px-4 py-2 font-medium text-white hover:bg-[#C4100A]"
                >
                  Unduh Laporan PDF
                </button>
                <button
                  type="button"
                  onClick={handleExportXlsx}
                  className="rounded border border-[#006BA2]/60 bg-[#F4F1EA] px-4 py-2 font-medium text-[#006BA2] hover:bg-[#006BA2]/10"
                >
                  Unduh Workbook XLSX
                </button>
                {exportStatus && <span className="text-[#006BA2]">{exportStatus}</span>}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
