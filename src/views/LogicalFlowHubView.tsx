import { KeyboardEvent, useMemo, useRef, useState } from "react";
import type * as echarts from "echarts";
import {
  ArrowRight,
  CheckCircle2,
  Compass,
  GitMerge,
  Layers,
  Palette,
  Sparkles,
  Workflow,
} from "lucide-react";
import { ChartContainer } from "../components/ChartContainer";
import { SectionHeader } from "../components/UiPrimitives";
import { DESIGN_TOKENS, UiDensity } from "../lib/designTokens";
import {
  CONSOLIDATION_LEDGER,
  getHubById,
  LOGICAL_FLOW_STAGES,
  UNIFIED_HUBS,
} from "../lib/moduleCatalog";
import { NavSectionId, useAppStore } from "../store/useAppStore";

type FlowViewTab = "diagram" | "catalog" | "tokens";

interface LogicalFlowHubViewProps {
  onNavigate: (nav: NavSectionId) => void;
}

export function LogicalFlowHubView({ onNavigate }: LogicalFlowHubViewProps) {
  const { language, uiDensity, setUiDensity } = useAppStore();
  const isEn = language === "en";

  const [activeTab, setActiveTab] = useState<FlowViewTab>("diagram");
  const [selectedStageStep, setSelectedStageStep] = useState<number>(1);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const tabs: Array<{ id: FlowViewTab; labelId: string; labelEn: string; icon: typeof Workflow }> = [
    { id: "diagram", labelId: "Diagram Alur Berpikir & Sankey", labelEn: "Logical Thinking & Sankey Flow", icon: Workflow },
    { id: "catalog", labelId: "Peta 10 Modul & Anti-Duplikasi", labelEn: "10-Hub Guide & Consolidation", icon: GitMerge },
    { id: "tokens", labelId: "DESIGN.md · Binance Terminal Tokens", labelEn: "DESIGN.md · Binance Terminal Tokens", icon: Palette },
  ];

  const handleTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    let nextIdx: number | null = null;
    if (event.key === "ArrowRight") nextIdx = (index + 1) % tabs.length;
    else if (event.key === "ArrowLeft") nextIdx = (index - 1 + tabs.length) % tabs.length;
    else if (event.key === "Home") nextIdx = 0;
    else if (event.key === "End") nextIdx = tabs.length - 1;
    if (nextIdx !== null) {
      event.preventDefault();
      tabRefs.current[nextIdx]?.focus();
      setActiveTab(tabs[nextIdx].id);
    }
  };

  const activeStage =
    LOGICAL_FLOW_STAGES.find((s) => s.step === selectedStageStep) ?? LOGICAL_FLOW_STAGES[0];

  const sankeyOption = useMemo<echarts.EChartsCoreOption>(() => {
    const n = (idLabel: string, enLabel: string) => (isEn ? enLabel : idLabel);
    const nodes = [
      { name: n("API Resmi\n(BI/BPS/WB)", "Official APIs\n(BI/BPS/WB)"), itemStyle: { color: "#0ECB81" } },
      { name: n("Upload CSV\n& Manual", "CSV & Manual\nUploads"), itemStyle: { color: "#2DBDB6" } },
      { name: n("GL Aktual &\nEksposur", "Actual GL &\nExposures"), itemStyle: { color: "#3B82F6" } },

      { name: n("Pusat Data &\nKualitas", "Data &\nQuality Hub"), itemStyle: { color: "#0ECB81" } },
      { name: n("8 Sektor\nMakro", "8-Sector\nMacro"), itemStyle: { color: "#FCD535" } },
      { name: n("Lab Analitik\nEkonometrika", "Analytics &\nEconometrics"), itemStyle: { color: "#3B82F6" } },
      { name: n("Forecasting\n& Model", "Forecasting\n& Models"), itemStyle: { color: "#FCD535" } },

      { name: n("Skenario &\nDampak P&L", "Scenarios &\nP&L Impact"), itemStyle: { color: "#F0B90B" } },
      { name: n("Radar Risiko\nEkonomi", "Economic\nRisk Radar"), itemStyle: { color: "#F6465D" } },
      { name: n("Riset AI &\nNarasi", "AI Research\n& Narrative"), itemStyle: { color: "#2DBDB6" } },

      { name: n("Laporan\nPDF / XLSX", "Reports\nPDF / XLSX"), itemStyle: { color: "#3B82F6" } },
      { name: n("Keputusan &\nPIN Aman", "Decisions &\nPIN Security"), itemStyle: { color: "#FCD535" } },
    ];

    const links = [
      { source: nodes[0].name, target: nodes[3].name, value: 36 },
      { source: nodes[1].name, target: nodes[3].name, value: 14 },
      { source: nodes[3].name, target: nodes[4].name, value: 22 },
      { source: nodes[3].name, target: nodes[5].name, value: 16 },
      { source: nodes[3].name, target: nodes[6].name, value: 12 },

      { source: nodes[4].name, target: nodes[5].name, value: 10 },
      { source: nodes[4].name, target: nodes[7].name, value: 12 },
      { source: nodes[4].name, target: nodes[8].name, value: 8 },
      { source: nodes[5].name, target: nodes[6].name, value: 12 },
      { source: nodes[5].name, target: nodes[9].name, value: 10 },

      { source: nodes[2].name, target: nodes[7].name, value: 26 },
      { source: nodes[6].name, target: nodes[7].name, value: 16 },
      { source: nodes[6].name, target: nodes[10].name, value: 8 },

      { source: nodes[7].name, target: nodes[8].name, value: 16 },
      { source: nodes[7].name, target: nodes[9].name, value: 18 },
      { source: nodes[7].name, target: nodes[10].name, value: 16 },

      { source: nodes[8].name, target: nodes[9].name, value: 12 },
      { source: nodes[8].name, target: nodes[11].name, value: 12 },
      { source: nodes[9].name, target: nodes[10].name, value: 20 },
      { source: nodes[9].name, target: nodes[11].name, value: 16 },
      { source: nodes[10].name, target: nodes[11].name, value: 18 },
    ];

    return {
      backgroundColor: "transparent",
      tooltip: {
        trigger: "item",
        backgroundColor: "#1E2329",
        borderColor: "#2B3139",
        borderWidth: 1,
        textStyle: { color: "#EAECEF", fontSize: 12 },
      },
      series: [
        {
          type: "sankey",
          left: 16,
          right: 120,
          top: 18,
          bottom: 18,
          nodeWidth: 14,
          nodeGap: 20,
          layoutIterations: 32,
          emphasis: { focus: "adjacency" },
          lineStyle: { color: "gradient", curveness: 0.48, opacity: 0.42 },
          label: {
            color: "#EAECEF",
            fontSize: 10.5,
            lineHeight: 13,
            fontFamily: "Inter, system-ui, sans-serif",
          },
          data: nodes,
          links,
        },
      ],
    };
  }, [isEn]);

  return (
    <div className="space-y-6">
      <SectionHeader
        title={isEn ? "System Logical Thinking Flow & DESIGN.md Blueprint" : "Alur Berpikir Logis, Peta Modul & DESIGN.md"}
        subtitle={
          isEn
            ? "How official macro feeds transform step-by-step into corporate P&L stress tests, risk alerts, and executive reports—with zero duplicate modules."
            : "Bagaimana data makro resmi mengalir selangkah demi selangkah menjadi simulasi P&L, radar risiko, dan laporan eksekutif—tanpa modul ganda."
        }
        actions={
          <div className="flex items-center gap-2">
            <span className="font-mono-tabular rounded-[4px] border border-[#0ECB81]/40 bg-[#0ECB81]/10 px-3 py-1 text-[11px] font-semibold text-[#0ECB81]">
              {isEn ? "34 Legacy Menus → 10 Unified Hubs" : "34 Menu Lama → 10 Hub Terpadu"}
            </span>
          </div>
        }
      />

      {/* Single-Row Accessible Tabs */}
      <div className="hub-tablist-wrap">
        <div
          role="tablist"
          aria-label={isEn ? "Logical flow sections" : "Bagian alur logika sistem"}
          className="hub-tablist"
        >
          {tabs.map((t, idx) => {
            const Icon = t.icon;
            const selected = activeTab === t.id;
            return (
              <button
                key={t.id}
                ref={(el) => {
                  tabRefs.current[idx] = el;
                }}
                type="button"
                role="tab"
                aria-selected={selected}
                tabIndex={selected ? 0 : -1}
                onClick={() => setActiveTab(t.id)}
                onKeyDown={(e) => handleTabKeyDown(e, idx)}
                className="hub-tab"
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isEn ? t.labelEn : t.labelId}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* TAB 1: INTERACTIVE LOGICAL THINKING FLOW DIAGRAM + SANKEY */}
      {activeTab === "diagram" && (
        <div className="space-y-6">
          {/* Interactive 6-Stage Flowchart */}
          <section className="chart-panel rounded-xl border border-[#2B3139] bg-[#1E2329]">
            <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-white">
                  {isEn
                    ? "Interactive 6-Stage Logical Thinking Flowchart"
                    : "Diagram Alur Berpikir Logis 6 Tahap (Klik Setiap Tahap)"}
                </h3>
                <p className="mt-0.5 text-xs text-[#848E9C]">
                  {isEn
                    ? "Click any stage below to inspect the core business question, plain-language logic, and jump straight to its workspace."
                    : "Klik salah satu tahap di bawah untuk membaca pertanyaan bisnis inti, alur logikanya, dan langsung melompat ke modul terkait."}
                </p>
              </div>
              <span className="font-mono-tabular rounded-[4px] bg-[#FCD535] px-2.5 py-1 text-[11px] font-bold text-[#181A20]">
                {isEn ? `Stage 0${activeStage.step} / 06` : `Tahap Aktif: 0${activeStage.step} / 06`}
              </span>
            </div>

            {/* Responsive Precision Flowchart Grid with Visual Connectors */}
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-6">
              {LOGICAL_FLOW_STAGES.map((stage, idx) => {
                const isSelected = stage.step === selectedStageStep;
                return (
                  <button
                    key={stage.step}
                    type="button"
                    data-active={isSelected}
                    onClick={() => setSelectedStageStep(stage.step)}
                    aria-pressed={isSelected}
                    className="flow-stage-card group flex flex-col justify-between text-left"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className="font-mono-tabular inline-flex h-6 w-6 items-center justify-center rounded-[4px] text-xs font-bold"
                          style={{
                            backgroundColor: isSelected ? "#FCD535" : `${stage.accentHex}20`,
                            color: isSelected ? "#181A20" : stage.accentHex,
                            border: `1px solid ${isSelected ? "#FCD535" : `${stage.accentHex}55`}`,
                          }}
                        >
                          0{stage.step}
                        </span>
                        {idx < LOGICAL_FLOW_STAGES.length - 1 && (
                          <ArrowRight
                            className="hidden h-4 w-4 text-[#848E9C] transition-transform group-hover:translate-x-0.5 xl:block"
                            aria-hidden="true"
                          />
                        )}
                      </div>
                      <div className="mt-3 text-xs font-bold leading-snug text-white">
                        {isEn ? stage.titleEn : stage.titleId}
                      </div>
                      <p className="mt-1.5 text-[11px] leading-relaxed text-[#929AA5]">
                        “{isEn ? stage.questionEn : stage.questionId}”
                      </p>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-1 border-t border-[#2B3139] pt-2">
                      {stage.hubIds.map((hid) => {
                        const hub = getHubById(hid);
                        return (
                          <span
                            key={hid}
                            className="rounded-[4px] bg-[#1E2329] px-1.5 py-0.5 text-[10px] font-medium text-[#EAECEF]"
                          >
                            {isEn ? hub.titleEn : hub.titleId}
                          </span>
                        );
                      })}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Active Stage Deep Narrative & Action Card (Flat Color Block per DESIGN.md) */}
            <div className="mt-4 rounded-lg border border-[#2B3139] bg-[#0B0E11] p-4 sm:p-5">
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                <div className="space-y-2 lg:col-span-8">
                  <div
                    className="font-mono-tabular text-[11px] font-semibold uppercase tracking-wider"
                    style={{ color: activeStage.accentHex }}
                  >
                    {activeStage.code}
                  </div>
                  <h4 className="text-base font-bold text-white">
                    {isEn ? activeStage.titleEn : activeStage.titleId}
                  </h4>
                  <p className="text-xs font-medium text-[#FCD535]">
                    {isEn ? "Guiding question: " : "Pertanyaan utama: "}“
                    {isEn ? activeStage.questionEn : activeStage.questionId}”
                  </p>
                  <p className="text-sm leading-relaxed text-[#EAECEF]">
                    {isEn ? activeStage.explanationEn : activeStage.explanationId}
                  </p>
                </div>

                <div className="flex flex-col justify-between gap-3 rounded-lg border border-[#2B3139] bg-[#1E2329] p-3.5 lg:col-span-4">
                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-[#848E9C]">
                      {isEn ? "Key Outputs Produced" : "Keluaran Utama Tahap Ini"}
                    </div>
                    <ul className="mt-2 space-y-1.5 text-xs text-[#EAECEF]">
                      {(isEn ? activeStage.outputsEn : activeStage.outputsId).map((out) => (
                        <li key={out} className="flex items-start gap-2">
                          <CheckCircle2
                            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0ECB81]"
                            aria-hidden="true"
                          />
                          <span>{out}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="flex flex-wrap gap-2 border-t border-[#2B3139] pt-3">
                    {activeStage.hubIds.map((hid) => {
                      const hub = getHubById(hid);
                      return (
                        <button
                          key={hid}
                          type="button"
                          onClick={() => onNavigate(hid)}
                          className="btn-binance-primary text-xs"
                        >
                          <span>{isEn ? `Open ${hub.titleEn}` : `Buka ${hub.titleId}`}</span>
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Expert ECharts Sankey Flow Visualization */}
          <ChartContainer
            title={
              isEn
                ? "End-to-End Data-to-Decision Sankey Flow Diagram"
                : "Diagram Sankey Aliran Data Menuju Keputusan Eksekutif"
            }
            subtitle={
              isEn
                ? "Hover any node or band to trace how official macro feeds and corporate GL data flow across engines into reports & governance."
                : "Arahkan kursor ke simpul atau jalur mana saja untuk melihat bagaimana data resmi dan GL aktual mengalir menuju laporan dan keputusan."
            }
            option={sankeyOption}
            height={380}
          />
        </div>
      )}

      {/* TAB 2: PERSUASIVE MODULE CATALOG & ANTI-DUPLICATION CONSOLIDATION TABLE */}
      {activeTab === "catalog" && (
        <div className="space-y-6">
          {/* Persuasive Cards for all 10 Unified Hubs */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {UNIFIED_HUBS.map((hub) => (
              <article
                key={hub.id}
                className="company-panel flex flex-col justify-between rounded-xl border border-[#2B3139] bg-[#1E2329]"
              >
                <div>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <span
                        className="font-mono-tabular text-[10px] font-semibold uppercase tracking-wider"
                        style={{ color: hub.accentHex }}
                      >
                        {isEn ? hub.groupEn : hub.groupId}
                      </span>
                      <h3 className="mt-0.5 text-base font-bold text-white">
                        {isEn ? hub.titleEn : hub.titleId}
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => onNavigate(hub.id)}
                      className="inline-flex items-center gap-1 rounded-md bg-[#FCD535] px-2.5 py-1 text-xs font-semibold text-[#181A20] hover:bg-[#F0B90B]"
                    >
                      <span>{isEn ? "Open" : "Buka"}</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>

                  <p className="mt-2.5 text-xs leading-relaxed text-[#EAECEF]">
                    {isEn ? hub.persuasiveStoryEn : hub.persuasiveStoryId}
                  </p>

                  <div className="mt-3 flex items-start gap-2 rounded-lg border border-[#0ECB81]/30 bg-[#0B0E11] px-3 py-2 text-xs text-[#0ECB81]">
                    <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0ECB81]" aria-hidden="true" />
                    <span>{isEn ? hub.businessValueEn : hub.businessValueId}</span>
                  </div>
                </div>

                {/* Sub-modules inside this Hub */}
                <div className="mt-4 border-t border-[#2B3139] pt-3">
                  <div className="mb-2 flex items-center justify-between text-[11px] font-semibold text-[#848E9C]">
                    <span className="inline-flex items-center gap-1.5">
                      <Layers className="h-3.5 w-3.5 text-[#FCD535]" aria-hidden="true" />
                      {isEn
                        ? `Sub-modules (${hub.subModules.length})`
                        : `Sub-Modul di Dalamnya (${hub.subModules.length})`}
                    </span>
                    {hub.mergedCountNoteId && (
                      <span className="text-[10px] font-semibold text-[#0ECB81]">
                        {isEn ? "Deduplicated" : "Sudah Digabung"}
                      </span>
                    )}
                  </div>
                  <div className="space-y-1.5">
                    {hub.subModules.map((sub) => (
                      <button
                        key={sub.id}
                        type="button"
                        onClick={() => onNavigate(sub.id)}
                        className="flex w-full items-start justify-between gap-2 rounded-lg border border-[#2B3139] bg-[#0B0E11] px-3 py-2 text-left transition-colors hover:border-[#FCD535] hover:bg-[#2B3139]/50"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-white">
                            {isEn ? sub.labelEn : sub.labelId}
                          </div>
                          <div className="mt-0.5 text-[11px] leading-snug text-[#929AA5]">
                            {isEn ? sub.taglineEn : sub.taglineId}
                          </div>
                        </div>
                        <ArrowRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#848E9C]" aria-hidden="true" />
                      </button>
                    ))}
                  </div>
                </div>
              </article>
            ))}
          </div>

          {/* Explicit Deduplication & Consolidation Ledger Table */}
          <section className="company-panel rounded-xl border border-[#2B3139] bg-[#1E2329]">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-white">
                  {isEn
                    ? "Module Consolidation & Deduplication Matrix (34 → 10)"
                    : "Matriks Penggabungan & Penghapusan Modul Ganda (34 Menu → 10 Hub)"}
                </h3>
                <p className="mt-0.5 text-xs text-[#848E9C]">
                  {isEn
                    ? "Every overlapping legacy view was merged cleanly into a single tabbed hub without removing a single engine or calculation."
                    : "Seluruh modul dan sub-modul yang sebelumnya tumpang tindih telah digabung rapi ke dalam tab terpadu tanpa menghilangkan satu pun fitur analitik."}
                </p>
              </div>
              <Compass className="h-5 w-5 text-[#FCD535]" aria-hidden="true" />
            </div>

            <div
              tabIndex={0}
              role="region"
              aria-label={isEn ? "Module consolidation matrix" : "Tabel matriks penggabungan modul"}
              className="table-wrapper"
            >
              <table className="w-full min-w-[680px] text-left text-xs">
                <thead className="border-b border-[#2B3139] bg-[#0B0E11] text-[#848E9C]">
                  <tr>
                    <th scope="col" className="px-3 py-2.5 font-semibold">{isEn ? "Unified Hub" : "Hub Terpadu Baru"}</th>
                    <th scope="col" className="px-3 py-2.5 font-semibold">{isEn ? "Merged Legacy Modules" : "Modul / Sub-Modul Lama yang Digabung"}</th>
                    <th scope="col" className="px-3 py-2.5 font-semibold">{isEn ? "Logical Rationale" : "Alasan Penggabungan"}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#2B3139]">
                  {CONSOLIDATION_LEDGER.map((row) => (
                    <tr key={row.unifiedHubId} className="hover:bg-[#2B3139]/40">
                      <td className="px-3 py-3 align-top">
                        <button
                          type="button"
                          onClick={() => onNavigate(row.unifiedHubId)}
                          className="text-left font-semibold text-[#FCD535] hover:underline"
                        >
                          {isEn ? row.unifiedHubNameEn : row.unifiedHubNameId}
                        </button>
                      </td>
                      <td className="px-3 py-3 align-top">
                        <div className="flex flex-wrap gap-1.5">
                          {row.legacyModules.map((m) => (
                            <span
                              key={m}
                              className="rounded-[4px] border border-[#2B3139] bg-[#0B0E11] px-2 py-0.5 text-[11px] text-[#EAECEF]"
                            >
                              {m}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="px-3 py-3 align-top leading-relaxed text-[#929AA5]">
                        {isEn ? row.reasonEn : row.reasonId}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* TAB 3: LIVE BINANCE FINANCIAL TERMINAL DESIGN.MD SYSTEM */}
      {activeTab === "tokens" && (
        <div className="space-y-6">
          {/* Header & Live Density Switcher */}
          <section className="company-panel rounded-xl border border-[#2B3139] bg-[#1E2329]">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <span className="font-mono-tabular text-[11px] font-semibold uppercase tracking-wider text-[#FCD535]">
                  {DESIGN_TOKENS.meta.name} · v{DESIGN_TOKENS.meta.version} · {DESIGN_TOKENS.meta.specSource}
                </span>
                <h3 className="mt-1 text-base font-bold text-white">
                  {isEn
                    ? "Binance Financial Terminal Design System (DESIGN.md)"
                    : "Sistem Desain Terminal Keuangan Binance (DESIGN.md)"}
                </h3>
                <p className="mt-1 max-w-2xl text-xs leading-relaxed text-[#929AA5]">
                  {isEn
                    ? "Adopted directly from root DESIGN.md (awesome-design-md/binance): flat carbon-black surfaces (#0B0E11 / #1E2329), single high-voltage Binance Yellow (#FCD535 + #181A20 ink) CTAs, Trading Up/Down signals (#0ECB81 / #F6465D), and offline Inter + IBM Plex Mono typography."
                    : "Diterapkan langsung dari berkas DESIGN.md di root proyek (awesome-design-md/binance): kontras blok warna karbon datar (#0B0E11 / #1E2329), aksen tunggal Binance Yellow (#FCD535 + teks hitam tinta #181A20), sinyal Trading Up/Down (#0ECB81 / #F6465D), serta tipografi offline Inter + IBM Plex Mono."}
                </p>
              </div>

              <div className="flex items-center gap-2 rounded-md border border-[#2B3139] bg-[#0B0E11] p-1">
                {(["comfortable", "compact"] as UiDensity[]).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setUiDensity(mode)}
                    aria-pressed={uiDensity === mode}
                    className={`rounded-[4px] px-3 py-1.5 text-xs font-semibold transition-colors ${
                      uiDensity === mode
                        ? "bg-[#FCD535] text-[#181A20]"
                        : "text-[#929AA5] hover:text-white"
                    }`}
                  >
                    {mode === "comfortable"
                      ? isEn ? "Comfortable Density" : "Kerapatan Nyaman"
                      : isEn ? "Compact Terminal" : "Terminal Padat"}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
              {DESIGN_TOKENS.meta.principles.map((p, idx) => (
                <div
                  key={idx}
                  className="rounded-lg border border-[#2B3139] bg-[#0B0E11] p-3 text-xs leading-relaxed text-[#EAECEF]"
                >
                  <span className="font-mono-tabular mb-1 block text-[10px] font-bold text-[#FCD535]">
                    PRINSIP 0{idx + 1}
                  </span>
                  {p}
                </div>
              ))}
            </div>
          </section>

          {/* Surface & Telemetry Color Tokens */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <section className="company-panel rounded-xl border border-[#2B3139] bg-[#1E2329]">
              <h4 className="text-sm font-bold text-white">
                {isEn ? "Flat Carbon Surface & Hairline Hierarchy" : "Token Permukaan Karbon Datar & Hairline (DESIGN.md)"}
              </h4>
              <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {[
                  { name: "canvas-dark", hex: DESIGN_TOKENS.colors.surface.canvas, desc: "Kanvas utama #0B0E11" },
                  { name: "bg-rail", hex: DESIGN_TOKENS.colors.surface.rail, desc: "Sidebar navigasi #12161C" },
                  { name: "surface-card-dark", hex: DESIGN_TOKENS.colors.surface.card, desc: "Kartu datar #1E2329" },
                  { name: "surface-elevated", hex: DESIGN_TOKENS.colors.surface.elevated, desc: "Hover & Hairline #2B3139" },
                  { name: "border-strong", hex: DESIGN_TOKENS.colors.border.strong, desc: "Batas fokus #474D57" },
                  { name: "ink / on-primary", hex: DESIGN_TOKENS.colors.text.onPrimary, desc: "Teks hitam di atas kuning" },
                ].map((swatch) => (
                  <div
                    key={swatch.name}
                    className="rounded-lg border border-[#2B3139] bg-[#0B0E11] p-2.5"
                  >
                    <div
                      className="h-10 w-full rounded-md border border-white/10"
                      style={{ backgroundColor: swatch.hex }}
                    />
                    <div className="font-mono-tabular mt-2 text-[11px] font-semibold text-white">
                      {swatch.hex}
                    </div>
                    <div className="font-mono-tabular truncate text-[10px] text-[#FCD535]">
                      {swatch.name}
                    </div>
                    <div className="text-[10px] text-[#848E9C]">{swatch.desc}</div>
                  </div>
                ))}
              </div>
            </section>

            <section className="company-panel rounded-xl border border-[#2B3139] bg-[#1E2329]">
              <h4 className="text-sm font-bold text-white">
                {isEn ? "Brand Voltage & Trading Signal Tokens" : "Token Aksen Binance Yellow & Sinyal Trading"}
              </h4>
              <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {[
                  { name: "colors.primary", hex: DESIGN_TOKENS.colors.brand.primary, desc: "Binance Yellow CTA" },
                  { name: "primary-active", hex: DESIGN_TOKENS.colors.brand.primaryHover, desc: "Hover / Active Gold" },
                  { name: "trading-up", hex: DESIGN_TOKENS.colors.signal.positive, desc: "Ekspansi / Naik" },
                  { name: "trading-down", hex: DESIGN_TOKENS.colors.signal.negative, desc: "Kontraksi / Risiko" },
                  { name: "colors.info", hex: DESIGN_TOKENS.colors.signal.info, desc: "Info & Focus Ring" },
                  { name: "accent-turquoise", hex: DESIGN_TOKENS.colors.signal.turquoise, desc: "Seri Sekunder Grafik" },
                ].map((swatch) => (
                  <div
                    key={swatch.name}
                    className="rounded-lg border border-[#2B3139] bg-[#0B0E11] p-2.5"
                  >
                    <div
                      className="h-10 w-full rounded-md"
                      style={{ backgroundColor: swatch.hex }}
                    />
                    <div className="font-mono-tabular mt-2 text-[11px] font-semibold text-white">
                      {swatch.hex}
                    </div>
                    <div className="font-mono-tabular truncate text-[10px] text-[#EAECEF]">
                      {swatch.name}
                    </div>
                    <div className="text-[10px] text-[#848E9C]">{swatch.desc}</div>
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* Typography & Indonesian Rupiah Dot-Separator Standard */}
          <section className="company-panel rounded-xl border border-[#2B3139] bg-[#1E2329]">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h4 className="text-sm font-bold text-white">
                  {isEn
                    ? "Dual-Voice Offline Typography & Indonesian Rupiah (Rp + Dot) Standard"
                    : "Tipografi Dua-Suara Offline (Inter + IBM Plex Mono) & Standar Nominal Rp Bertitik"}
                </h4>
                <p className="mt-1 max-w-3xl text-xs leading-relaxed text-[#929AA5]">
                  {isEn
                    ? "Following DESIGN.md font substitution rules: Inter serves the BinanceNova editorial voice and IBM Plex Mono (tabular-nums lining-nums slashed-zero) serves the BinancePlex numerical voice—100% offline with strict Rp + dot thousand separators."
                    : "Sesuai aturan tipografi DESIGN.md: Inter berperan sebagai suara editorial (padanan BinanceNova) dan IBM Plex Mono (tabular-nums, lining-nums, slashed-zero) berperan sebagai suara seluruh angka keuangan (padanan BinancePlex)—dibundel 100% offline dengan format wajib Rp + tanda titik pemisah ribuan."}
                </p>
              </div>
              <span className="font-mono-tabular rounded-[4px] border border-[#0ECB81]/35 bg-[#0ECB81]/10 px-2.5 py-1 text-[10px] font-semibold text-[#0ECB81]">
                {DESIGN_TOKENS.typography.bundling}
              </span>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-5">
              {DESIGN_TOKENS.typography.scale.map((item) => (
                <div
                  key={item.token}
                  className="rounded-lg border border-[#2B3139] bg-[#0B0E11] p-3"
                >
                  <div className="font-mono-tabular text-[10px] text-[#FCD535]">{item.token}</div>
                  <div className="mt-1 text-xs font-semibold text-white">{item.label}</div>
                  <div className="font-mono-tabular mt-1 text-[11px] text-[#0ECB81]">{item.size}</div>
                  <div className="mt-1 text-[10px] text-[#848E9C]">{item.family}</div>
                </div>
              ))}
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {DESIGN_TOKENS.numberFormat.specimens.map((spec) => (
                <div
                  key={spec.label}
                  className="rounded-lg border border-[#2B3139] bg-[#0B0E11] p-3"
                >
                  <div className="text-[10px] font-medium text-[#848E9C]">{spec.label}</div>
                  <div className="font-mono-tabular mt-1.5 text-sm font-bold text-white">
                    {spec.example}
                  </div>
                  <div className="mt-1 text-[10px] leading-snug text-[#929AA5]">{spec.note}</div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
