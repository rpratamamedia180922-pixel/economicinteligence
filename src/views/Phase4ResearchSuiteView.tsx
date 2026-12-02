import { useEffect, useState } from "react";
import type * as echarts from "echarts";
import { ChartContainer, TERMINAL_CHART_BASE } from "../components/ChartContainer";
import { Phase4DetailTabs } from "../components/Phase4DetailTabs";
import { ErrorState, KpiCard, LoadingSkeleton, SectionHeader } from "../components/UiPrimitives";
import { apiFetch } from "../lib/apiClient";
import { formatCurrencyIdr } from "../lib/formatters";
import { NavSectionId, useAppStore } from "../store/useAppStore";

interface Props {
  mode: NavSectionId;
  overview: any;
  onSaveResearchNote: (p: { title: string; content: string; stepNumber: number }) => Promise<void>;
  onNavigate: (nav: NavSectionId) => void;
}

export function Phase4ResearchSuiteView({ mode, overview, onSaveResearchNote, onNavigate }: Props) {
  const { activeCompanyId, indicators, user } = useAppStore();
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // P4.06 Event Study
  const [eventsList, setEventsList] = useState<any[]>([]);
  const [studiesHist, setStudiesHist] = useState<any[]>([]);
  const [selectedEventId, setSelectedEventId] = useState("");
  const [eventIndCode, setEventIndCode] = useState("FX_USD_IDR");
  const [eventBenchCode, setEventBenchCode] = useState("IDN_CPI_YOY");
  const [eventMethod, setEventMethod] = useState("interrupted_time_series");
  const [preW, setPreW] = useState(4);
  const [postW, setPostW] = useState(4);
  const [eventResult, setEventResult] = useState<any>(null);
  const [newEventTitle, setNewEventTitle] = useState("");
  const [newEventDate, setNewEventDate] = useState("2026-06-01");
  const [newEventType, setNewEventType] = useState("monetary_policy");

  // P4.07 Country Comparison
  const [countryBasis, setCountryBasis] = useState<"nominal" | "ppp">("nominal");
  const [countryReport, setCountryReport] = useState<any>(null);

  // P4.08 Industry Research
  const [sectorCode, setSectorCode] = useState("MANUFACTURING");
  const [industryReport, setIndustryReport] = useState<any>(null);

  // P4.09 Research Workspace
  const [projects, setProjects] = useState<any[]>([]);
  const [selectedProjId, setSelectedProjId] = useState("");
  const [projTitle, setProjTitle] = useState("");
  const [projFolder, setProjFolder] = useState("Cost & Margin Intelligence");
  const [projQuestion, setProjQuestion] = useState("");
  const [hypText, setHypText] = useState("");
  const [noteTitle, setNoteTitle] = useState("");
  const [noteBody, setNoteBody] = useState("");

  // P4.10 Custom Indicator Builder
  const [customList, setCustomList] = useState<any[]>([]);
  const [ciCode, setCiCode] = useState("IDN_COST_PRESSURE_IDX");
  const [ciName, setCiName] = useState("Indeks Tekanan Biaya Produksi Domestik");
  const [ciDef, setCiDef] = useState("Indeks komposit tekanan biaya impor, inflasi produsen, dan harga energi.");
  const [ciNorm, setCiNorm] = useState<"zscore" | "minmax" | "rebase_100" | "none">("rebase_100");
  const [ciComponents, setCiComponents] = useState<Array<{ indicatorCode: string; weight: number; lagPeriods: number; rollingWindow: number }>>([
    { indicatorCode: "FX_USD_IDR", weight: 0.4, lagPeriods: 1, rollingWindow: 3 },
    { indicatorCode: "IDN_PPI_YOY", weight: 0.35, lagPeriods: 0, rollingWindow: 1 },
    { indicatorCode: "CMDTY_BRENT", weight: 0.25, lagPeriods: 1, rollingWindow: 3 },
  ]);
  const [ciResult, setCiResult] = useState<any>(null);

  // Narrative Generator
  const [narIndicator, setNarIndicator] = useState("IDN_CPI_YOY");
  const [narModule, setNarModule] = useState("P4.OVERALL");
  const [narDriver, setNarDriver] = useState("fluktuasi harga pangan bergejolak, kurs USD/IDR, dan biaya energi");
  const [narOutput, setNarOutput] = useState<any>(overview?.fiveLevelNarrative ?? null);

  useEffect(() => {
    setErrorMsg(null);
    setStatusMsg(null);
    if (mode === "p4_event_study") void loadEventsAndAnalyze();
    if (mode === "p4_country_compare") void loadCountries(countryBasis);
    if (mode === "p4_industry_research") void loadIndustry(sectorCode);
    if (mode === "p4_research_workspace") void loadProjects();
    if (mode === "p4_custom_indicator") void loadCustomIndicators();
    if (mode === "p4_narrative" && !narOutput && overview?.fiveLevelNarrative) {
      setNarOutput(overview.fiveLevelNarrative);
    }
  }, [mode, activeCompanyId]);

  const loadEventsAndAnalyze = async () => {
    setLoading(true);
    try {
      const ev = await apiFetch<{ events: any[]; studies: any[] }>("/api/v1/economic-analytics/events");
      setEventsList(ev.events);
      setStudiesHist(ev.studies);
      const targetEvId = selectedEventId || ev.events[0]?.id;
      if (targetEvId) {
        setSelectedEventId(targetEvId);
        const run = await apiFetch<any>("/api/v1/economic-analytics/events/analyze", {
          method: "POST",
          body: JSON.stringify({
            eventId: targetEvId,
            indicatorCode: eventIndCode,
            benchmarkCode: eventBenchCode || undefined,
            methodology: eventMethod,
            preWindowPeriods: preW,
            postWindowPeriods: postW,
            companyId: activeCompanyId ?? undefined,
          }),
        });
        setEventResult(run.result);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal memuat event study.");
    } finally {
      setLoading(false);
    }
  };

  const handleRunEventStudy = async (createNew = false) => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const payload: Record<string, unknown> = {
        indicatorCode: eventIndCode,
        benchmarkCode: eventBenchCode || undefined,
        methodology: eventMethod,
        preWindowPeriods: preW,
        postWindowPeriods: postW,
        companyId: activeCompanyId ?? undefined,
      };
      if (createNew && newEventTitle.trim().length >= 3) {
        payload.newEvent = {
          title: newEventTitle.trim(),
          eventType: newEventType,
          eventDate: newEventDate,
          countryCode: "IDN",
          description: "Event ekonomi yang ditambahkan analis melalui Event Study Workbench.",
          sourceReference: "Internal Research Log / Bank Indonesia",
        };
      } else if (selectedEventId) {
        payload.eventId = selectedEventId;
      }
      const res = await apiFetch<any>("/api/v1/economic-analytics/events/analyze", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      setEventResult(res.result);
      setNewEventTitle("");
      const ev = await apiFetch<{ events: any[]; studies: any[] }>("/api/v1/economic-analytics/events");
      setEventsList(ev.events);
      setStudiesHist(ev.studies);
      if (res.event?.id) setSelectedEventId(res.event.id);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal mengeksekusi Event Study.");
    } finally {
      setLoading(false);
    }
  };

  const loadCountries = async (basis: "nominal" | "ppp") => {
    setLoading(true);
    try {
      const res = await apiFetch<any>(`/api/v1/economic-analytics/countries/compare?basis=${basis}`);
      setCountryReport(res);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal memuat perbandingan negara.");
    } finally {
      setLoading(false);
    }
  };

  const loadIndustry = async (sec: string) => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ sectorCode: sec });
      if (activeCompanyId) qs.set("companyId", activeCompanyId);
      const res = await apiFetch<any>(`/api/v1/economic-analytics/industries?${qs.toString()}`);
      setIndustryReport(res);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal memuat riset industri.");
    } finally {
      setLoading(false);
    }
  };

  const loadProjects = async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ projects: any[] }>("/api/v1/economic-analytics/research/projects");
      setProjects(res.projects);
      if (!selectedProjId && res.projects[0]?.id) setSelectedProjId(res.projects[0].id);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal memuat workspace riset.");
    } finally {
      setLoading(false);
    }
  };

  const handleCreateProject = async () => {
    if (projTitle.trim().length < 3 || projQuestion.trim().length < 5) {
      setErrorMsg("Judul proyek dan pertanyaan riset wajib diisi.");
      return;
    }
    try {
      const res = await apiFetch<{ project: any }>("/api/v1/economic-analytics/research/create", {
        method: "POST",
        body: JSON.stringify({
          title: projTitle.trim(),
          folderName: projFolder,
          researchQuestion: projQuestion.trim(),
          analyticalMethod: "Pearson/OLS + Bai-Perron Structural Break",
          selectedIndicators: ["IDN_CPI_YOY", "FX_USD_IDR", "IDN_PPI_YOY"],
          companyId: activeCompanyId ?? undefined,
        }),
      });
      setProjTitle("");
      setProjQuestion("");
      setSelectedProjId(res.project.id);
      setStatusMsg("Proyek riset baru tersimpan di PostgreSQL.");
      await loadProjects();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal membuat proyek.");
    }
  };

  const handleResearchAction = async (action: "add_hypothesis" | "add_note" | "publish_report") => {
    if (!selectedProjId) return;
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      await apiFetch("/api/v1/economic-analytics/research/analyze", {
        method: "POST",
        body: JSON.stringify({
          projectId: selectedProjId,
          action,
          hypothesisStatement: action === "add_hypothesis" ? hypText : undefined,
          noteTitle: action === "add_note" ? noteTitle : undefined,
          noteContent: action === "add_note" ? noteBody : undefined,
          stepNumber: 2,
          exportFormat: "pdf",
        }),
      });
      if (action === "add_hypothesis") setHypText("");
      if (action === "add_note") {
        setNoteTitle("");
        setNoteBody("");
      }
      setStatusMsg(
        action === "publish_report"
          ? "Snapshot riset berversi resmi dipublikasikan."
          : "Artefak riset berhasil ditautkan ke proyek."
      );
      await loadProjects();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Aksi workspace gagal.");
    }
  };

  const loadCustomIndicators = async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ customIndicators: any[] }>("/api/v1/economic-analytics/custom-indicators");
      setCustomList(res.customIndicators);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal memuat custom indicators.");
    } finally {
      setLoading(false);
    }
  };

  const handleBuildCustomIndicator = async () => {
    setLoading(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await apiFetch<any>("/api/v1/economic-analytics/custom-indicators", {
        method: "POST",
        body: JSON.stringify({
          code: ciCode.toUpperCase().replace(/[^A-Z0-9_]/g, "_"),
          name: ciName,
          definition: ciDef,
          normalizationMethod: ciNorm,
          basePeriod: "2025-01-01",
          components: ciComponents,
        }),
      });
      setCiResult(res.computed);
      setStatusMsg(`Custom indicator ${res.computed.code} v${res.version} berhasil dihitung, diuji & disimpan.`);
      await loadCustomIndicators();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal menyimpan custom indicator.");
    } finally {
      setLoading(false);
    }
  };

  const handleGenerateNarrative = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await apiFetch<{ narrative: any }>("/api/v1/economic-analytics/narratives/generate", {
        method: "POST",
        body: JSON.stringify({
          moduleCode: narModule,
          indicatorCode: narIndicator,
          companyId: activeCompanyId ?? undefined,
          driverHint: narDriver,
        }),
      });
      setNarOutput(res.narrative);
      setStatusMsg("Narasi 5-Level berbasis fakta PostgreSQL berhasil disusun & dicatat.");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal menghasilkan narasi.");
    } finally {
      setLoading(false);
    }
  };

  const indicatorCodes = indicators.length > 0 ? indicators.map((i) => i.code) : ["FX_USD_IDR", "IDN_CPI_YOY", "IDN_PPI_YOY", "IDN_BI_RATE", "CMDTY_BRENT", "IDN_GDP_YOY", "IDN_PMI_MFG"];

  // ============================================================================
  // P4.06 ECONOMIC EVENT STUDY
  // ============================================================================
  if (mode === "p4_event_study") {
    const evChartOption: echarts.EChartsCoreOption | null = eventResult?.windowSeries
      ? {
          ...TERMINAL_CHART_BASE,
          legend: { data: ["Aktual Terobservasi", "Counterfactual (Pre-Trend)"], textStyle: { color: "#929EB3", fontSize: 11 }, top: 0 },
          xAxis: { type: "category", data: eventResult.windowSeries.map((p: any) => `${p.date} (${p.relPeriod >= 0 ? "+" : ""}${p.relPeriod})`), axisLabel: { color: "#929EB3", fontSize: 10 } },
          yAxis: { type: "value", scale: true, splitLine: { lineStyle: { color: "#273449" } }, axisLabel: { color: "#929EB3", fontSize: 10 } },
          series: [
            { name: "Aktual Terobservasi", type: "line", data: eventResult.windowSeries.map((p: any) => p.actual), lineStyle: { color: "#6578FF", width: 2.5 }, symbolSize: 6 },
            { name: "Counterfactual (Pre-Trend)", type: "line", data: eventResult.windowSeries.map((p: any) => p.counterfactual), lineStyle: { color: "#F5B942", width: 2, type: "dashed" }, symbol: "none" },
          ],
        }
      : null;

    return (
      <div>
        <SectionHeader
          title="P4.06 Economic Event Study"
          subtitle="Evaluasi dampak kebijakan moneter, guncangan FX, rilis inflasi & shock komoditas dengan kontrol counterfactual dan confounding."
          actions={
            <button type="button" onClick={() => onNavigate("analytics_overview")} className="rounded border border-[#273449] bg-[#111827] px-3 py-1.5 text-xs text-[#929EB3] hover:text-[#F2F5FC]">
              Analytics Overview
            </button>
          }
        />
        {errorMsg && <ErrorState message={errorMsg} />}

        <div className="mb-4 grid grid-cols-1 gap-3 rounded-lg border border-[#273449] bg-[#111827] p-4 md:grid-cols-6">
          <div className="md:col-span-2">
            <label className="mb-1 block text-[11px] text-[#929EB3]">Event Ekonomi Terdaftar</label>
            <select value={selectedEventId} onChange={(e) => setSelectedEventId(e.target.value)} className="w-full rounded border border-[#273449] bg-[#080D17] px-2.5 py-1.5 text-xs text-[#F2F5FC]">
              {eventsList.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.eventDate} · {e.title}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[11px] text-[#929EB3]">Indikator Terpapar</label>
            <select value={eventIndCode} onChange={(e) => setEventIndCode(e.target.value)} className="w-full rounded border border-[#273449] bg-[#080D17] px-2.5 py-1.5 text-xs text-[#F2F5FC]">
              {indicatorCodes.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[11px] text-[#929EB3]">Benchmark Kontrol</label>
            <select value={eventBenchCode} onChange={(e) => setEventBenchCode(e.target.value)} className="w-full rounded border border-[#273449] bg-[#080D17] px-2.5 py-1.5 text-xs text-[#F2F5FC]">
              <option value="">Tanpa Benchmark</option>
              {indicatorCodes.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[11px] text-[#929EB3]">Metodologi</label>
            <select value={eventMethod} onChange={(e) => setEventMethod(e.target.value)} className="w-full rounded border border-[#273449] bg-[#080D17] px-2.5 py-1.5 text-xs text-[#F2F5FC]">
              <option value="interrupted_time_series">Interrupted Time Series</option>
              <option value="diff_in_diff">Difference-in-Differences</option>
              <option value="synthetic_control">Synthetic Counterfactual</option>
              <option value="before_after">Before-After Comparison</option>
              <option value="abnormal_return">Abnormal Return</option>
            </select>
          </div>
          <div className="flex items-end">
            <button type="button" onClick={() => handleRunEventStudy(false)} disabled={loading} className="w-full rounded bg-[#6578FF] px-3 py-1.5 text-xs font-semibold text-[#F2F5FC] hover:bg-[#5366ee]">
              {loading ? "Menghitung..." : "Jalankan Event Study"}
            </button>
          </div>
        </div>

        <div className="mb-4 grid grid-cols-1 gap-3 rounded-lg border border-[#273449] bg-[#111827] p-4 md:grid-cols-5">
          <input type="text" value={newEventTitle} onChange={(e) => setNewEventTitle(e.target.value)} placeholder="Tambah event baru (mis. Kenaikan Cukai / Tarif Ekspor)..." className="rounded border border-[#273449] bg-[#080D17] px-3 py-1.5 text-xs text-[#F2F5FC] md:col-span-2" />
          <input type="date" value={newEventDate} onChange={(e) => setNewEventDate(e.target.value)} className="rounded border border-[#273449] bg-[#080D17] px-3 py-1.5 text-xs text-[#F2F5FC]" />
          <select value={newEventType} onChange={(e) => setNewEventType(e.target.value)} className="rounded border border-[#273449] bg-[#080D17] px-3 py-1.5 text-xs text-[#F2F5FC]">
            <option value="monetary_policy">Monetary Policy</option>
            <option value="fiscal_policy">Fiscal Policy</option>
            <option value="fx_shock">FX Shock</option>
            <option value="commodity_shock">Commodity Shock</option>
            <option value="inflation_release">Inflation Release</option>
          </select>
          <button type="button" onClick={() => handleRunEventStudy(true)} className="rounded border border-[#22C9A0]/60 bg-[#080D17] px-3 py-1.5 text-xs font-medium text-[#22C9A0] hover:bg-[#22C9A0]/10">
            Simpan & Uji Event Baru
          </button>
        </div>

        <Phase4DetailTabs
          moduleCode="P4.06"
          moduleTitle="Economic Event Study"
          overviewContent={
            eventResult ? (
              <div className="space-y-4">
                <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
                  <KpiCard title="Estimated Counterfactual Effect" value={`${eventResult.estimatedEffect >= 0 ? "+" : ""}${eventResult.estimatedEffect}`} deltaText={`p = ${eventResult.pValue}`} deltaTone={eventResult.pValue < 0.05 ? "positive" : "neutral"} />
                  <KpiCard title="Pre-Event Mean" value={String(eventResult.preMean)} meta={[`Window -${eventResult.preWindowPeriods}`]} />
                  <KpiCard title="Post-Event Mean" value={String(eventResult.postMean)} deltaText={`Raw: ${eventResult.rawChange >= 0 ? "+" : ""}${eventResult.rawChange}`} />
                  <KpiCard title="Sifat Persistensi" value={eventResult.persistenceType === "persistent" ? "Persisten" : "Sementara"} deltaTone={eventResult.persistenceType === "persistent" ? "warning" : "positive"} />
                </div>
                <ChartContainer title={`Event Window: ${eventResult.eventTitle}`} subtitle={`Metode ${eventResult.methodology} · Tanggal Event ${eventResult.eventDate}`} option={evChartOption} height={280} />
                <p className="rounded border border-[#273449] bg-[#080D17] p-3 text-xs text-[#D7E0F1]">{eventResult.narrative}</p>
              </div>
            ) : <LoadingSkeleton rows={4} />
          }
          analyticsContent={
            <div className="space-y-2 text-xs">
              <div className="font-semibold text-[#F5B942]">Faktor Konfounding & Kontrol Metodologis</div>
              <ul className="list-disc space-y-1 pl-4 text-[#929EB3]">
                {(eventResult?.confoundingFactors ?? []).map((f: string, idx: number) => <li key={idx}>{f}</li>)}
              </ul>
            </div>
          }
          dataRows={eventResult?.windowSeries ?? []}
          chartTitle={`Counterfactual Analysis — ${eventResult?.indicatorCode ?? ""}`}
          chartSubtitle={`Pre-window -${preW} / Post-window +${postW}`}
          chartOption={evChartOption}
          narrativeData={overview?.fiveLevelNarrative}
          methodology={{
            title: "Interrupted Time Series & Difference-in-Differences",
            formula: "tau_hat = (Y_post - PreTrend_Counterfactual) [- Benchmark_Shift]",
            assumptions: ["Parallel trend antara seri utama dan benchmark kontrol pada periode pra-event"],
            limitations: ["Guncangan makro bersamaan tidak dapat sepenuhnya diisolasi pada data frekuensi bulanan"],
            source: "PostgreSQL Event Catalog & Official Series",
            vintage: "latest",
            modelVersion: "4.0.0",
          }}
          financial16Lines={overview?.financial16?.lines ?? []}
          readOnlyNotice={overview?.financial16?.readOnlyAccountingNotice}
          historyRows={studiesHist.map((s) => ({ id: s.id, label: `${s.methodology} · ${s.indicatorCode}`, period: `-${s.preWindowPeriods}/+${s.postWindowPeriods}`, metric: `Effect: ${s.estimatedEffect} (${s.persistenceType})`, status: s.validationStatus, timestamp: s.createdAt }))}
          onSaveResearchNote={onSaveResearchNote}
          exportPayload={eventResult ?? {}}
        />
      </div>
    );
  }

  // ============================================================================
  // P4.07 CROSS-COUNTRY ECONOMIC COMPARISON
  // ============================================================================
  if (mode === "p4_country_compare") {
    const rankings = countryReport?.rankings ?? [];
    const barOption: echarts.EChartsCoreOption | null = rankings.length > 0
      ? {
          ...TERMINAL_CHART_BASE,
          legend: { data: ["GDP Growth (%)", "CPI Inflation (%)", "Real Policy Rate (%)"], textStyle: { color: "#929EB3", fontSize: 11 }, top: 0 },
          xAxis: { type: "category", data: rankings.map((r: any) => r.countryCode), axisLabel: { color: "#929EB3", fontSize: 11 } },
          yAxis: { type: "value", splitLine: { lineStyle: { color: "#273449" } }, axisLabel: { color: "#929EB3", fontSize: 10 } },
          series: [
            { name: "GDP Growth (%)", type: "bar", data: rankings.map((r: any) => r.gdpGrowthPct), itemStyle: { color: "#22C9A0" } },
            { name: "CPI Inflation (%)", type: "bar", data: rankings.map((r: any) => r.cpiInflationPct), itemStyle: { color: "#F5B942" } },
            { name: "Real Policy Rate (%)", type: "bar", data: rankings.map((r: any) => r.realRatePct), itemStyle: { color: "#6578FF" } },
          ],
        }
      : null;

    return (
      <div>
        <SectionHeader
          title="P4.07 Cross-Country Economic Comparison"
          subtitle="Pembandingan terstandarisasi lintas negara (IDN, USA, CHN, SGP, MYS, JPN, EUR) dengan toggle Nominal vs PPP."
          actions={
            <div className="flex gap-2">
              <button type="button" onClick={() => { setCountryBasis("nominal"); void loadCountries("nominal"); }} className={`rounded px-3 py-1.5 text-xs font-medium ${countryBasis === "nominal" ? "bg-[#6578FF] text-[#F2F5FC]" : "border border-[#273449] bg-[#111827] text-[#929EB3]"}`}>
                Basis Nominal
              </button>
              <button type="button" onClick={() => { setCountryBasis("ppp"); void loadCountries("ppp"); }} className={`rounded px-3 py-1.5 text-xs font-medium ${countryBasis === "ppp" ? "bg-[#6578FF] text-[#F2F5FC]" : "border border-[#273449] bg-[#111827] text-[#929EB3]"}`}>
                Basis PPP-Adjusted
              </button>
            </div>
          }
        />
        {errorMsg && <ErrorState message={errorMsg} />}

        <Phase4DetailTabs
          moduleCode="P4.07"
          moduleTitle="Cross-Country Economic Comparison"
          overviewContent={
            countryReport ? (
              <div className="space-y-4">
                <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
                  <KpiCard title="Peringkat Komposit Indonesia" value={`#${countryReport.indonesiaPosition?.rank ?? 1} / ${rankings.length}`} deltaText={`Skor ${countryReport.indonesiaPosition?.compositeMacroScore}`} deltaTone="positive" />
                  <KpiCard title="Pertumbuhan PDB IDN" value={`${countryReport.indonesiaPosition?.gdpGrowthPct}%`} meta={[countryReport.indonesiaPosition?.cluster]} />
                  <KpiCard title="Utang Pemerintah IDN" value={`${countryReport.indonesiaPosition?.govDebtPctGdp}% PDB`} deltaTone="positive" deltaText="Konservatif" />
                  <KpiCard title="Real Policy Rate IDN" value={`${countryReport.indonesiaPosition?.realRatePct}%`} meta={[`Basis ${countryBasis.toUpperCase()}`]} />
                </div>
                <ChartContainer title="Perbandingan Pertumbuhan, Inflasi & Suku Bunga Riil Lintas Negara" subtitle={countryReport.normalizationNotes} option={barOption} height={300} />
                <p className="rounded border border-[#273449] bg-[#080D17] p-3 text-xs text-[#D7E0F1]">{countryReport.narrative}</p>
              </div>
            ) : <LoadingSkeleton rows={4} />
          }
          analyticsContent={
            <div className="overflow-x-auto rounded border border-[#273449]">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#192235] text-[#929EB3]">
                  <tr>
                    <th className="px-3 py-2">Rank</th>
                    <th className="px-3 py-2">Negara</th>
                    <th className="px-3 py-2">Cluster</th>
                    <th className="px-3 py-2 text-right">PDB (%)</th>
                    <th className="px-3 py-2 text-right">IHK (%)</th>
                    <th className="px-3 py-2 text-right">Real Rate (%)</th>
                    <th className="px-3 py-2 text-right">Debt/GDP</th>
                    <th className="px-3 py-2 text-right">Skor Komposit</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#273449] bg-[#080D17]">
                  {rankings.map((r: any) => (
                    <tr key={r.countryCode} className={r.countryCode === "IDN" ? "bg-[#6578FF]/10" : ""}>
                      <td className="font-mono-tabular px-3 py-2 font-bold text-[#22C9A0]">#{r.rank}</td>
                      <td className="px-3 py-2 font-medium text-[#F2F5FC]">{r.countryCode} · {r.countryName}</td>
                      <td className="px-3 py-2 text-[#929EB3]">{r.cluster}</td>
                      <td className="font-mono-tabular px-3 py-2 text-right text-[#F2F5FC]">{r.gdpGrowthPct}%</td>
                      <td className="font-mono-tabular px-3 py-2 text-right text-[#F2F5FC]">{r.cpiInflationPct}%</td>
                      <td className="font-mono-tabular px-3 py-2 text-right text-[#F2F5FC]">{r.realRatePct}%</td>
                      <td className="font-mono-tabular px-3 py-2 text-right text-[#F2F5FC]">{r.govDebtPctGdp}%</td>
                      <td className="font-mono-tabular px-3 py-2 text-right font-semibold text-[#6578FF]">{r.compositeMacroScore}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          }
          dataRows={rankings}
          chartTitle="Cross-Country Macro Scorecard"
          chartSubtitle={`Basis ${countryBasis.toUpperCase()}`}
          chartOption={barOption}
          narrativeData={overview?.fiveLevelNarrative}
          methodology={{
            title: "Z-Weighted Multi-Country Normalization",
            formula: "Composite = w_g*GDP + w_inf*(5-|CPI-2.5|) + w_debt*(100-0.45*Debt/GDP) + w_fx*FXScore",
            assumptions: [countryReport?.normalizationNotes ?? "Periode dan satuan diselaraskan sebelum pemeringkatan."],
            limitations: ["Definisi fiskal lokal dan struktur komoditas antar negara berbeda."],
            source: "BPS, BI, FRED, World Bank, IMF WEO",
            vintage: "latest",
            modelVersion: "4.0.0",
          }}
          financial16Lines={overview?.financial16?.lines ?? []}
          readOnlyNotice={overview?.financial16?.readOnlyAccountingNotice}
          onSaveResearchNote={onSaveResearchNote}
          exportPayload={countryReport ?? {}}
        />
      </div>
    );
  }

  // ============================================================================
  // P4.08 INDUSTRY ECONOMIC RESEARCH (18 SECTORS)
  // ============================================================================
  if (mode === "p4_industry_research") {
    const allSectors = industryReport?.allSectors ?? [];
    const sel = industryReport?.selectedSector;
    const riskCols = ["FX Risk", "Inflation Risk", "Rate Risk", "Commodity Risk", "Demand Risk", "Reg Risk"];
    const heatData: Array<[number, number, number]> = [];
    allSectors.forEach((s: any, yIdx: number) => {
      [s.fxRisk, s.infRisk, s.irRisk, s.cmdRisk, s.demRisk, s.regRisk].forEach((val, xIdx) => {
        heatData.push([xIdx, yIdx, val]);
      });
    });

    const heatOption: echarts.EChartsCoreOption | null = allSectors.length > 0
      ? {
          ...TERMINAL_CHART_BASE,
          tooltip: { position: "top", trigger: "item", backgroundColor: "#192235", borderColor: "#273449", textStyle: { color: "#F2F5FC" } },
          grid: { top: 20, left: 130, right: 40, bottom: 35 },
          xAxis: { type: "category", data: riskCols, axisLabel: { color: "#929EB3", fontSize: 10 } },
          yAxis: { type: "category", data: allSectors.map((s: any) => s.sectorName), axisLabel: { color: "#929EB3", fontSize: 10 } },
          visualMap: { min: 20, max: 95, calculable: false, orient: "horizontal", left: "center", bottom: 0, inRange: { color: ["#192235", "#6578FF", "#F5B942", "#F15B68"] }, textStyle: { color: "#929EB3", fontSize: 10 } },
          series: [{ name: "Risk Score", type: "heatmap", data: heatData, label: { show: true, fontSize: 9, color: "#F2F5FC" } }],
        }
      : null;

    return (
      <div>
        <SectionHeader
          title="P4.08 Industry Economic Research (18 Sectors)"
          subtitle="Analisis struktur biaya, pricing power, sensitivitas 6-risiko & pemisahan ketat Data Resmi vs Aktual GL vs Estimasi Model vs Asumsi."
          actions={
            <select value={sectorCode} onChange={(e) => { setSectorCode(e.target.value); void loadIndustry(e.target.value); }} className="rounded border border-[#273449] bg-[#111827] px-3 py-1.5 text-xs text-[#F2F5FC]">
              {allSectors.map((s: any) => <option key={s.sectorCode} value={s.sectorCode}>{s.sectorName}</option>)}
            </select>
          }
        />
        {errorMsg && <ErrorState message={errorMsg} />}

        <Phase4DetailTabs
          moduleCode="P4.08"
          moduleTitle={`Industry Economic Research — ${sel?.sectorName ?? sectorCode}`}
          overviewContent={
            industryReport ? (
              <div className="space-y-4">
                <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
                  <KpiCard title="Benchmark Pertumbuhan Sektor" value={`${sel.growth}% YoY`} meta={[`Pricing: ${sel.pricing}`]} />
                  <KpiCard title="Benchmark Margin EBITDA" value={`${sel.margin}%`} meta={[`Elastisitas ${sel.elasticity}x`]} />
                  <KpiCard title="Intensitas Impor & Energi" value={`${sel.importInt} / ${sel.energy}`} deltaText="Skor 0–100" />
                  <KpiCard title="Risiko Dominan Sektor" value={`FX ${sel.fxRisk} · Inf ${sel.infRisk}`} deltaTone="warning" />
                </div>

                {/* 4-Tier Provenance Separation */}
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  <div className="rounded border border-[#22C9A0]/40 bg-[#080D17] p-3 text-xs">
                    <div className="font-semibold text-[#22C9A0]">1. Official Macroeconomic Data</div>
                    {industryReport.provenanceSeparation.officialData.map((d: any, i: number) => (
                      <div key={i} className="mt-1.5 flex justify-between border-b border-[#273449]/40 pb-1">
                        <span className="text-[#929EB3]">{d.label} ({d.source})</span>
                        <span className="font-mono-tabular font-semibold text-[#F2F5FC]">{d.value}</span>
                      </div>
                    ))}
                  </div>
                  <div className="rounded border border-[#6578FF]/40 bg-[#080D17] p-3 text-xs">
                    <div className="font-semibold text-[#6578FF]">2. Actual Company Financial Data</div>
                    {industryReport.provenanceSeparation.companyActual.map((d: any, i: number) => (
                      <div key={i} className="mt-1.5 flex justify-between border-b border-[#273449]/40 pb-1">
                        <span className="text-[#929EB3]">{d.label} ({d.source})</span>
                        <span className="font-mono-tabular font-semibold text-[#F2F5FC]">{d.value}</span>
                      </div>
                    ))}
                  </div>
                  <div className="rounded border border-[#F5B942]/40 bg-[#080D17] p-3 text-xs">
                    <div className="font-semibold text-[#F5B942]">3. Model Estimates (ESTIMASI SEMENTARA)</div>
                    {industryReport.provenanceSeparation.modelEstimates.map((d: any, i: number) => (
                      <div key={i} className="mt-1.5 flex justify-between border-b border-[#273449]/40 pb-1">
                        <span className="text-[#929EB3]">{d.label}</span>
                        <span className="font-mono-tabular font-semibold text-[#F5B942]">{d.value}</span>
                      </div>
                    ))}
                  </div>
                  <div className="rounded border border-[#273449] bg-[#080D17] p-3 text-xs">
                    <div className="font-semibold text-[#F2F5FC]">4. Explicit Assumptions</div>
                    <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[#929EB3]">
                      {industryReport.provenanceSeparation.assumptions.map((a: string, i: number) => <li key={i}>{a}</li>)}
                    </ul>
                  </div>
                </div>
                <p className="rounded border border-[#273449] bg-[#080D17] p-3 text-xs text-[#D7E0F1]">{industryReport.narrative}</p>
              </div>
            ) : <LoadingSkeleton rows={4} />
          }
          analyticsContent={<ChartContainer title="18-Sector 6-Risk Sensitivity Heatmap" subtitle="Skor kerentanan struktural (0–100) lintas 18 sektor" option={heatOption} height={460} />}
          dataRows={allSectors}
          chartTitle="18-Sector Macro Sensitivity Matrix"
          chartSubtitle="FX, Inflation, Interest Rate, Commodity, Demand & Regulatory Risk"
          chartOption={heatOption}
          narrativeData={overview?.fiveLevelNarrative}
          methodology={{
            title: "18-Sector Structural Sensitivity & Margin Transmission",
            formula: "Margin_est = BaseMargin - (PPI - CPI)*0.45 + (PMI - 50)*0.15",
            assumptions: industryReport?.provenanceSeparation?.assumptions ?? [],
            limitations: ["Struktur kontrak spesifik per perusahaan dapat menyimpang dari rata-rata benchmark sektoral."],
            source: "BPS Statistik Industri & Company Exposure Profile",
            vintage: "latest",
            modelVersion: "4.0.0",
          }}
          financial16Lines={overview?.financial16?.lines ?? []}
          readOnlyNotice={overview?.financial16?.readOnlyAccountingNotice}
          onSaveResearchNote={onSaveResearchNote}
          exportPayload={industryReport ?? {}}
        />
      </div>
    );
  }

  // ============================================================================
  // P4.09 ECONOMIC RESEARCH WORKSPACE
  // ============================================================================
  if (mode === "p4_research_workspace") {
    const activeProj = projects.find((p) => p.id === selectedProjId) ?? projects[0];
    return (
      <div>
        <SectionHeader title="P4.09 Institutional Economic Research Workspace" subtitle="Manajemen proyek riset ekonomi, hipotesis, catatan langkah 1–12, bukti observasi & publikasi versi teraudit." />
        {errorMsg && <ErrorState message={errorMsg} />}
        {statusMsg && <div className="mb-4 rounded border border-[#22C9A0]/40 bg-[#111827] px-4 py-2 text-xs text-[#22C9A0]">{statusMsg}</div>}

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {/* Left: Create & Select Projects */}
          <div className="space-y-4">
            <div className="rounded-lg border border-[#273449] bg-[#111827] p-4 space-y-2.5 text-xs">
              <div className="font-semibold text-[#F2F5FC]">Buat Proyek Riset Baru</div>
              <input type="text" value={projTitle} onChange={(e) => setProjTitle(e.target.value)} placeholder="Judul proyek riset..." className="w-full rounded border border-[#273449] bg-[#080D17] px-3 py-1.5 text-[#F2F5FC]" />
              <input type="text" value={projFolder} onChange={(e) => setProjFolder(e.target.value)} placeholder="Folder..." className="w-full rounded border border-[#273449] bg-[#080D17] px-3 py-1.5 text-[#F2F5FC]" />
              <textarea rows={2} value={projQuestion} onChange={(e) => setProjQuestion(e.target.value)} placeholder="Pertanyaan riset utama..." className="w-full rounded border border-[#273449] bg-[#080D17] px-3 py-1.5 text-[#F2F5FC]" />
              <button type="button" onClick={handleCreateProject} className="w-full rounded bg-[#6578FF] py-2 font-semibold text-[#F2F5FC] hover:bg-[#5366ee]">
                Buat Proyek Riset
              </button>
            </div>

            <div className="rounded-lg border border-[#273449] bg-[#111827] p-4 space-y-2 text-xs">
              <div className="font-semibold text-[#F2F5FC]">Daftar Proyek Organisasi ({projects.length})</div>
              {projects.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setSelectedProjId(p.id)}
                  className={`w-full rounded border p-2.5 text-left transition-colors ${activeProj?.id === p.id ? "border-[#6578FF] bg-[#192235]" : "border-[#273449] bg-[#080D17] hover:bg-[#192235]/60"}`}
                >
                  <div className="font-semibold text-[#F2F5FC]">{p.title}</div>
                  <div className="mt-1 flex justify-between text-[11px] text-[#929EB3]">
                    <span>{p.folderName}</span>
                    <span className="font-mono-tabular text-[#22C9A0]">v{p.versionNumber} · {p.status}</span>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Right: Active Project Details */}
          <div className="lg:col-span-2">
            {activeProj ? (
              <div className="space-y-4 rounded-lg border border-[#273449] bg-[#111827] p-4 text-xs">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#273449] pb-3">
                  <div>
                    <div className="text-[11px] text-[#22C9A0]">{activeProj.folderName} · Versi v{activeProj.versionNumber} ({activeProj.status})</div>
                    <h3 className="mt-1 text-base font-bold text-[#F2F5FC]">{activeProj.title}</h3>
                    <p className="mt-1 text-[#929EB3]">{activeProj.researchQuestion}</p>
                  </div>
                  {user?.permissions.includes("generate_reports") && (
                    <button type="button" onClick={() => handleResearchAction("publish_report")} className="rounded bg-[#22C9A0] px-3 py-1.5 font-semibold text-[#080D17] hover:bg-[#1db38d]">
                      Publikasikan Versi Snapshot
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div className="space-y-2 rounded border border-[#273449] bg-[#080D17] p-3">
                    <div className="font-semibold text-[#F2F5FC]">Hipotesis Ekonomi ({activeProj.hypotheses?.length ?? 0})</div>
                    {(activeProj.hypotheses ?? []).map((h: any) => (
                      <div key={h.id} className="rounded border border-[#273449]/60 bg-[#111827] p-2">
                        <div className="text-[#F2F5FC]">{h.statement}</div>
                        <div className="mt-1 text-[11px] text-[#22C9A0]">Status: {h.testStatus} · {h.identificationMethod}</div>
                      </div>
                    ))}
                    <div className="flex gap-2 pt-1">
                      <input type="text" value={hypText} onChange={(e) => setHypText(e.target.value)} placeholder="Tambah hipotesis..." className="flex-1 rounded border border-[#273449] bg-[#111827] px-2.5 py-1 text-[#F2F5FC]" />
                      <button type="button" onClick={() => handleResearchAction("add_hypothesis")} className="rounded bg-[#6578FF] px-2.5 py-1 font-medium text-[#F2F5FC]">Tambah</button>
                    </div>
                  </div>

                  <div className="space-y-2 rounded border border-[#273449] bg-[#080D17] p-3">
                    <div className="font-semibold text-[#F2F5FC]">Catatan Analis ({activeProj.notes?.length ?? 0})</div>
                    {(activeProj.notes ?? []).map((n: any) => (
                      <div key={n.id} className="rounded border border-[#273449]/60 bg-[#111827] p-2">
                        <div className="font-semibold text-[#F2F5FC]">Step {n.stepNumber}: {n.title}</div>
                        <div className="mt-0.5 text-[#929EB3]">{n.content}</div>
                      </div>
                    ))}
                    <input type="text" value={noteTitle} onChange={(e) => setNoteTitle(e.target.value)} placeholder="Judul catatan..." className="w-full rounded border border-[#273449] bg-[#111827] px-2.5 py-1 text-[#F2F5FC]" />
                    <textarea rows={2} value={noteBody} onChange={(e) => setNoteBody(e.target.value)} placeholder="Isi catatan metodologi / temuan..." className="w-full rounded border border-[#273449] bg-[#111827] px-2.5 py-1 text-[#F2F5FC]" />
                    <button type="button" onClick={() => handleResearchAction("add_note")} className="w-full rounded border border-[#6578FF]/60 py-1 font-medium text-[#6578FF] hover:bg-[#6578FF]/10">Simpan Catatan Step</button>
                  </div>
                </div>

                {(activeProj.reports?.length ?? 0) > 0 && (
                  <div className="rounded border border-[#273449] bg-[#080D17] p-3">
                    <div className="mb-2 font-semibold text-[#22C9A0]">Publikasi Berversi ({activeProj.reports.length})</div>
                    <div className="space-y-1">
                      {activeProj.reports.map((r: any) => (
                        <div key={r.id} className="flex justify-between border-b border-[#273449]/50 py-1 text-[11px]">
                          <span className="text-[#F2F5FC]">Snapshot v{r.versionNumber} · {r.methodologySnapshot}</span>
                          <span className="font-mono-tabular text-[#929EB3]">{String(r.publishedAt).slice(0, 19).replace("T", " ")}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : <LoadingSkeleton rows={5} />}
          </div>
        </div>
      </div>
    );
  }

  // ============================================================================
  // P4.10 CUSTOM ECONOMIC INDICATOR BUILDER
  // ============================================================================
  if (mode === "p4_custom_indicator") {
    const activeSeries = ciResult?.series ?? customList[0]?.series ?? [];
    const ciChartOption: echarts.EChartsCoreOption | null = activeSeries.length > 0
      ? {
          ...TERMINAL_CHART_BASE,
          xAxis: { type: "category", data: activeSeries.map((s: any) => s.date), axisLabel: { color: "#929EB3", fontSize: 10 } },
          yAxis: { type: "value", scale: true, splitLine: { lineStyle: { color: "#273449" } }, axisLabel: { color: "#929EB3", fontSize: 10 } },
          series: [{ name: ciResult?.name ?? customList[0]?.name ?? "Custom Composite", type: "line", data: activeSeries.map((s: any) => s.value), lineStyle: { color: "#22C9A0", width: 2.5 }, smooth: true }],
        }
      : null;

    return (
      <div>
        <SectionHeader title="P4.10 Custom Economic Indicator Builder" subtitle="Konstruktor indeks komposit terstandarisasi Z-score/MinMax/Rebase tanpa eksekusi kode liar, dengan versioning & backtest." />
        {errorMsg && <ErrorState message={errorMsg} />}
        {statusMsg && <div className="mb-4 rounded border border-[#22C9A0]/40 bg-[#111827] px-4 py-2 text-xs text-[#22C9A0]">{statusMsg}</div>}

        <div className="mb-4 rounded border border-[#F5B942]/50 bg-[#111827] px-4 py-2 text-xs text-[#F5B942]">
          Label Klasifikasi Wajib: <strong>CUSTOM_INTERNAL_NON_OFFICIAL</strong> — Indeks ini merupakan kalkulasi komposit internal perusahaan dan bukan publikasi resmi pemerintah.
        </div>

        <div className="mb-4 grid grid-cols-1 gap-3 rounded-lg border border-[#273449] bg-[#111827] p-4 text-xs md:grid-cols-4">
          <div>
            <label className="mb-1 block text-[11px] text-[#929EB3]">Kode Indikator (UPPERCASE)</label>
            <input type="text" value={ciCode} onChange={(e) => setCiCode(e.target.value)} className="font-mono-tabular w-full rounded border border-[#273449] bg-[#080D17] px-2.5 py-1.5 text-[#F2F5FC]" />
          </div>
          <div className="md:col-span-2">
            <label className="mb-1 block text-[11px] text-[#929EB3]">Nama Indeks Komposit</label>
            <input type="text" value={ciName} onChange={(e) => setCiName(e.target.value)} className="w-full rounded border border-[#273449] bg-[#080D17] px-2.5 py-1.5 text-[#F2F5FC]" />
          </div>
          <div>
            <label className="mb-1 block text-[11px] text-[#929EB3]">Metode Normalisasi Output</label>
            <select value={ciNorm} onChange={(e) => setCiNorm(e.target.value as any)} className="w-full rounded border border-[#273449] bg-[#080D17] px-2.5 py-1.5 text-[#F2F5FC]">
              <option value="rebase_100">Rebase Base=100</option>
              <option value="zscore">Z-Score (SD)</option>
              <option value="minmax">Min-Max (0–100)</option>
              <option value="none">Raw Weighted Z</option>
            </select>
          </div>
          <div className="md:col-span-4">
            <label className="mb-1 block text-[11px] text-[#929EB3]">Definisi & Tujuan Analitis</label>
            <input type="text" value={ciDef} onChange={(e) => setCiDef(e.target.value)} className="w-full rounded border border-[#273449] bg-[#080D17] px-2.5 py-1.5 text-[#F2F5FC]" />
          </div>

          <div className="md:col-span-4 space-y-2 border-t border-[#273449] pt-3">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-[#F2F5FC]">Komponen Indikator & Pembobotan</span>
              <button type="button" onClick={() => setCiComponents((prev) => [...prev, { indicatorCode: indicatorCodes[0], weight: 0.2, lagPeriods: 0, rollingWindow: 1 }])} className="rounded border border-[#273449] px-2.5 py-1 text-[11px] text-[#22C9A0] hover:bg-[#192235]">
                + Tambah Komponen
              </button>
            </div>
            {ciComponents.map((comp, idx) => (
              <div key={idx} className="grid grid-cols-2 gap-2 md:grid-cols-5">
                <select value={comp.indicatorCode} onChange={(e) => setCiComponents((prev) => prev.map((c, i) => i === idx ? { ...c, indicatorCode: e.target.value } : c))} className="rounded border border-[#273449] bg-[#080D17] px-2 py-1 text-[#F2F5FC] md:col-span-2">
                  {indicatorCodes.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
                <input type="number" step="0.05" value={comp.weight} onChange={(e) => setCiComponents((prev) => prev.map((c, i) => i === idx ? { ...c, weight: Number(e.target.value) } : c))} placeholder="Bobot" className="font-mono-tabular rounded border border-[#273449] bg-[#080D17] px-2 py-1 text-[#F2F5FC]" />
                <input type="number" min={-6} max={6} value={comp.lagPeriods} onChange={(e) => setCiComponents((prev) => prev.map((c, i) => i === idx ? { ...c, lagPeriods: Number(e.target.value) } : c))} placeholder="Lag" className="font-mono-tabular rounded border border-[#273449] bg-[#080D17] px-2 py-1 text-[#F2F5FC]" />
                <div className="flex gap-1">
                  <input type="number" min={1} max={12} value={comp.rollingWindow} onChange={(e) => setCiComponents((prev) => prev.map((c, i) => i === idx ? { ...c, rollingWindow: Number(e.target.value) } : c))} placeholder="MA" className="font-mono-tabular w-full rounded border border-[#273449] bg-[#080D17] px-2 py-1 text-[#F2F5FC]" />
                  {ciComponents.length > 1 && (
                    <button type="button" onClick={() => setCiComponents((prev) => prev.filter((_, i) => i !== idx))} className="rounded border border-[#F15B68]/40 px-2 text-[#F15B68]">×</button>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="md:col-span-4 flex justify-end">
            <button type="button" onClick={handleBuildCustomIndicator} disabled={loading || !user?.permissions.includes("manage_scenarios")} className="rounded bg-[#6578FF] px-4 py-2 font-semibold text-[#F2F5FC] hover:bg-[#5366ee] disabled:opacity-50">
              {loading ? "Menghitung..." : "Komputasi, Backtest & Simpan Versi"}
            </button>
          </div>
        </div>

        <Phase4DetailTabs
          moduleCode="P4.10"
          moduleTitle="Custom Economic Indicator Builder"
          overviewContent={
            <div className="space-y-4">
              {ciResult && (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
                  <KpiCard title="Nilai Indeks Terkini" value={String(ciResult.latestValue)} deltaText={`Delta ${ciResult.delta >= 0 ? "+" : ""}${ciResult.delta}`} />
                  <KpiCard title="Klasifikasi" value="NON-OFFICIAL" meta={[ciResult.isUnofficialLabel]} />
                  <KpiCard title="Backtest Corr vs Utama" value={`r = ${ciResult.validationMetrics.correlationWithPrimaryComponent}`} meta={[ciResult.validationMetrics.stabilityStatus]} />
                  <KpiCard title="Periode Terselaraskan" value={`${ciResult.validationMetrics.sampleSize} bln`} meta={[ciResult.periodRange]} />
                </div>
              )}
              <ChartContainer title={ciResult?.name ?? customList[0]?.name ?? "Custom Composite Index"} subtitle={`Formula AST Tervalidasi: ${ciResult?.formulaExpression ?? customList[0]?.formulaExpression ?? "—"}`} option={ciChartOption} height={290} />
            </div>
          }
          analyticsContent={
            <div className="space-y-2 text-xs">
              <div className="font-semibold text-[#F2F5FC]">Daftar Custom Indicator Tersimpan ({customList.length})</div>
              {customList.map((ci) => (
                <div key={ci.id} className="rounded border border-[#273449] bg-[#080D17] p-3">
                  <div className="flex justify-between font-semibold text-[#F2F5FC]">
                    <span>{ci.code} — {ci.name}</span>
                    <span className="font-mono-tabular text-[#F5B942]">v{ci.version} · {ci.isUnofficialLabel}</span>
                  </div>
                  <div className="font-mono-tabular mt-1 text-[11px] text-[#22C9A0]">{ci.formulaExpression}</div>
                </div>
              ))}
            </div>
          }
          dataRows={activeSeries}
          chartTitle="Custom Composite Index"
          chartSubtitle={ciResult?.formulaExpression ?? "Standardized Weighted Composite"}
          chartOption={ciChartOption}
          narrativeData={overview?.fiveLevelNarrative}
          methodology={{
            title: "Safe Weighted Composite Index (Zero-Eval Evaluator)",
            formula: ciResult?.formulaExpression ?? "I_t = Normalize(Sum w_i * Z(X_{i,t-lag}, MA_k))",
            assumptions: ["Setiap komponen distandardisasi Z-score sebelum agregasi agar satuan berbeda kompatibel."],
            limitations: ["CUSTOM_INTERNAL_NON_OFFICIAL — hanya digunakan untuk riset internal perusahaan."],
            source: "PostgreSQL Component Series",
            vintage: "latest",
            modelVersion: "4.0.0",
          }}
          financial16Lines={overview?.financial16?.lines ?? []}
          readOnlyNotice={overview?.financial16?.readOnlyAccountingNotice}
          historyRows={customList.map((c) => ({ id: c.id, label: `${c.code} (${c.name})`, period: c.basePeriod, metric: `v${c.version}`, status: c.isUnofficialLabel, timestamp: c.updatedAt }))}
          onSaveResearchNote={onSaveResearchNote}
          exportPayload={ciResult ?? { customList }}
        />
      </div>
    );
  }

  // ============================================================================
  // 12. NARRATIVE INTELLIGENCE (5-LEVEL INDONESIAN FRAMEWORK)
  // ============================================================================
  if (mode === "p4_narrative") {
    return (
      <div>
        <SectionHeader title="Narrative Intelligence (5-Level Indonesian Engine)" subtitle="Terjemahan temuan kuantitatif menjadi Level 1 Descriptive hingga Level 5 Prescriptive dengan pemisahan Fakta vs Estimasi vs Asumsi." />
        {errorMsg && <ErrorState message={errorMsg} />}
        {statusMsg && <div className="mb-4 rounded border border-[#22C9A0]/40 bg-[#111827] px-4 py-2 text-xs text-[#22C9A0]">{statusMsg}</div>}

        <div className="mb-4 grid grid-cols-1 gap-3 rounded-lg border border-[#273449] bg-[#111827] p-4 text-xs md:grid-cols-5">
          <div>
            <label className="mb-1 block text-[11px] text-[#929EB3]">Indikator</label>
            <select value={narIndicator} onChange={(e) => setNarIndicator(e.target.value)} className="w-full rounded border border-[#273449] bg-[#080D17] px-2.5 py-1.5 text-[#F2F5FC]">
              {indicatorCodes.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[11px] text-[#929EB3]">Konteks Modul</label>
            <select value={narModule} onChange={(e) => setNarModule(e.target.value)} className="w-full rounded border border-[#273449] bg-[#080D17] px-2.5 py-1.5 text-[#F2F5FC]">
              {["P4.OVERALL", "P4.01", "P4.02", "P4.03", "P4.04", "P4.05", "P4.06", "P4.07", "P4.08", "P4.09", "P4.10"].map((m) => <option key={m} value={m}>{m}</option>)}
            </select>
          </div>
          <div className="md:col-span-2">
            <label className="mb-1 block text-[11px] text-[#929EB3]">Hipotesis Driver Utama</label>
            <input type="text" value={narDriver} onChange={(e) => setNarDriver(e.target.value)} className="w-full rounded border border-[#273449] bg-[#080D17] px-2.5 py-1.5 text-[#F2F5FC]" />
          </div>
          <div className="flex items-end">
            <button type="button" onClick={handleGenerateNarrative} disabled={loading} className="w-full rounded bg-[#6578FF] px-3 py-1.5 font-semibold text-[#F2F5FC] hover:bg-[#5366ee]">
              {loading ? "Menyusun..." : "Susun Narasi 5-Level"}
            </button>
          </div>
        </div>

        <Phase4DetailTabs
          moduleCode={narModule}
          moduleTitle="5-Level Indonesian Narrative Intelligence"
          overviewContent={
            narOutput ? (
              <div className="space-y-3 text-xs">
                {[narOutput.level1Descriptive, narOutput.level2Diagnostic, narOutput.level3Causal, narOutput.level4Predictive, narOutput.level5Prescriptive].map((l: any, idx: number) => l && (
                  <div key={idx} className="rounded border border-[#273449] bg-[#080D17] p-4">
                    <div className="font-semibold text-[#6578FF]">{l.title}</div>
                    <p className="mt-1.5 leading-relaxed text-[#F2F5FC]">{l.narrative}</p>
                  </div>
                ))}
              </div>
            ) : <LoadingSkeleton rows={4} />
          }
          analyticsContent={<div className="text-xs text-[#929EB3]">Gunakan tab Narrative untuk melihat aksi preskriptif detail beserta penanggung jawab dan epistemic boundary.</div>}
          dataRows={[]}
          chartTitle="Narrative Provenance Matrix"
          chartSubtitle="Silakan gunakan tab Narrative atau Overview untuk membaca 5 tingkat analisis."
          chartOption={null}
          narrativeData={narOutput}
          financial16Lines={overview?.financial16?.lines ?? []}
          readOnlyNotice={overview?.financial16?.readOnlyAccountingNotice}
          onSaveResearchNote={onSaveResearchNote}
          exportPayload={narOutput ?? {}}
        />
      </div>
    );
  }

  // ============================================================================
  // 13. FINANCIAL TRANSMISSION (16 LINE ITEMS READ-ONLY)
  // ============================================================================
  const finLines = overview?.financial16?.lines ?? [];
  const finBarOption: echarts.EChartsCoreOption | null = finLines.length > 0
    ? {
        ...TERMINAL_CHART_BASE,
        legend: { data: ["Historical Actual", "Forecast Analytical", "Scenario Stress"], textStyle: { color: "#929EB3", fontSize: 11 }, top: 0 },
        xAxis: { type: "category", data: finLines.filter((l: any) => l.unit === "IDR").slice(0, 8).map((l: any) => l.lineItem), axisLabel: { color: "#929EB3", fontSize: 10, rotate: 18 } },
        yAxis: { type: "value", splitLine: { lineStyle: { color: "#273449" } }, axisLabel: { color: "#929EB3", fontSize: 10 } },
        series: [
          { name: "Historical Actual", type: "bar", data: finLines.filter((l: any) => l.unit === "IDR").slice(0, 8).map((l: any) => l.historicalActual), itemStyle: { color: "#22C9A0" } },
          { name: "Forecast Analytical", type: "bar", data: finLines.filter((l: any) => l.unit === "IDR").slice(0, 8).map((l: any) => l.forecastAnalytical), itemStyle: { color: "#6578FF" } },
          { name: "Scenario Stress", type: "bar", data: finLines.filter((l: any) => l.unit === "IDR").slice(0, 8).map((l: any) => l.scenarioSimulationStress), itemStyle: { color: "#F15B68" } },
        ],
      }
    : null;

  return (
    <div>
      <SectionHeader title="Macro-to-Financial Transmission (16 Line Items · Read-Only GL)" subtitle="Pemetaan terkalibrasi dari indikator makro & eksposur perusahaan ke 16 pos P&L, Neraca & Arus Kas tanpa memodifikasi actual GL." />
      {overview?.financial16?.readOnlyAccountingNotice && (
        <div className="mb-4 rounded border border-[#22C9A0]/40 bg-[#111827] px-4 py-2 text-xs text-[#22C9A0]">
          {overview.financial16.readOnlyAccountingNotice}
        </div>
      )}
      <div className="mb-5 grid grid-cols-1 gap-4 md:grid-cols-4">
        {finLines.slice(0, 4).map((l: any) => (
          <KpiCard
            key={l.lineItem}
            title={l.lineItem}
            value={l.unit === "%" ? `${l.forecastAnalytical}%` : formatCurrencyIdr(l.forecastAnalytical)}
            deltaText={`Delta ${l.estimatedImpactDelta >= 0 ? "+" : ""}${l.unit === "%" ? `${l.estimatedImpactDelta}%` : formatCurrencyIdr(l.estimatedImpactDelta)}`}
            deltaTone={l.estimatedImpactDelta < 0 ? "negative" : "positive"}
            meta={[l.macroDriverChannel]}
          />
        ))}
      </div>
      <ChartContainer title="Perbandingan Historical Actual vs Forecast Analytical vs Scenario Stress (IDR)" subtitle="8 Pos Utama P&L dan Arus Kas Operasional" option={finBarOption} height={310} />
      <Phase4DetailTabs
        moduleCode="P4.FIN"
        moduleTitle="16-Line-Item Macro-to-Financial Output"
        overviewContent={
          <div className="overflow-x-auto rounded border border-[#273449]">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#192235] text-[#929EB3]">
                <tr>
                  <th className="px-3 py-2">Pos Finansial</th>
                  <th className="px-3 py-2 text-right">Historical Actual</th>
                  <th className="px-3 py-2 text-right">Estimated Impact</th>
                  <th className="px-3 py-2 text-right">Forecast Analytical</th>
                  <th className="px-3 py-2 text-right">Scenario Stress</th>
                  <th className="px-3 py-2">Jalur Transmisi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#273449] bg-[#080D17]">
                {finLines.map((row: any) => (
                  <tr key={row.lineItem}>
                    <td className="px-3 py-2 font-semibold text-[#F2F5FC]">{row.lineItem}</td>
                    <td className="font-mono-tabular px-3 py-2 text-right text-[#F2F5FC]">{row.unit === "%" ? `${row.historicalActual}%` : formatCurrencyIdr(row.historicalActual)}</td>
                    <td className={`font-mono-tabular px-3 py-2 text-right ${row.estimatedImpactDelta < 0 ? "text-[#F15B68]" : "text-[#22C9A0]"}`}>
                      {row.estimatedImpactDelta >= 0 ? "+" : ""}{row.unit === "%" ? `${row.estimatedImpactDelta}%` : formatCurrencyIdr(row.estimatedImpactDelta)}
                    </td>
                    <td className="font-mono-tabular px-3 py-2 text-right text-[#D7E0F1]">{row.unit === "%" ? `${row.forecastAnalytical}%` : formatCurrencyIdr(row.forecastAnalytical)}</td>
                    <td className="font-mono-tabular px-3 py-2 text-right text-[#F5B942]">{row.unit === "%" ? `${row.scenarioSimulationStress}%` : formatCurrencyIdr(row.scenarioSimulationStress)}</td>
                    <td className="px-3 py-2 text-[#929EB3]">{row.macroDriverChannel}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        }
        analyticsContent={<div className="text-xs text-[#929EB3]">Transmisi dihitung menggunakan elastisitas permintaan, rasio biaya impor, porsi hedging FX, utang mengambang, dan share energi/logistik aktual perusahaan.</div>}
        dataRows={finLines}
        chartTitle="Financial Transmission Comparison"
        chartSubtitle="Historical vs Forecast vs Stress"
        chartOption={finBarOption}
        narrativeData={overview?.fiveLevelNarrative}
        financial16Lines={finLines}
        readOnlyNotice={overview?.financial16?.readOnlyAccountingNotice}
        onSaveResearchNote={onSaveResearchNote}
        exportPayload={overview?.financial16 ?? {}}
      />
    </div>
  );
}
